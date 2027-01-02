import { DurableObject } from 'cloudflare:workers';

type Query = { kind: 'address' | 'destination'; text: string; near?: { lat: number; lng: number } };
type Match = { placeId: string; name: string; address: string; lat: number; lng: number };
type Budget = { day: string; count: number; recent: number[] };

function validPoint(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

// Allow room for 200 JSON-escaped characters and optional coordinates.
export async function readSearchBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(2048);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > bytes.length) {
        void reader.cancel().catch(() => {});
        return new Response(null, { status: 413 });
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function parseSearch(body: unknown): Query | null {
  if (!body || typeof body !== 'object') return null;
  const { text, kind, near } = body as Query;
  if (typeof text !== 'string' || !text.trim() || text.length > 200) return null;
  if (kind !== 'address' && kind !== 'destination') return null;
  if (near === undefined) return { text: text.trim(), kind };
  if (kind !== 'destination' || !near || !validPoint(near.lat, near.lng)) return null;
  return { text: text.trim(), kind, near: { lat: near.lat, lng: near.lng } };
}

function matches(raw: unknown, kind: Query['kind']): Match[] | null {
  if (!Array.isArray(raw)) return null;
  const results: Match[] = [];
  for (const row of raw) {
    if (!row || typeof row.display_place !== 'string' || !row.display_place.trim() || !row.place_id
      || typeof row.lat !== 'string' || !row.lat.trim() || typeof row.lon !== 'string' || !row.lon.trim()
      || !validPoint(Number(row.lat), Number(row.lon))) return null;
    if (kind === 'destination' && (row.class !== 'place' || !['city', 'town'].includes(row.type))) continue;
    const name = row.display_place;
    // The postal code is the street segment's, not the user's door, so it only misleads.
    const postcode = row.address?.postcode;
    const address = typeof row.display_address === 'string'
      ? row.display_address.split(', ').filter((part: string) => part !== postcode).join(', ') : '';
    const placeId = 'locationiq:' + row.place_id;
    if (results.some(m => m.placeId === placeId || (m.name === name && m.address === address))) continue;
    results.push({ placeId, name, address, lat: Number(row.lat), lng: Number(row.lon) });
    if (results.length === 5) break;
  }
  return results;
}

/** One object for the provider account. Only rate counters reach durable storage. */
export class PlaceSearch extends DurableObject<{ LOCATIONIQ_API_KEY?: string }> {
  private cache = new Map<string, { until: number; results: Match[] }>();

  async search(query: Query): Promise<Response> {
    const key = this.env.LOCATIONIQ_API_KEY;
    const unavailable = () => new Response(null, { status: 503 });
    if (!key) return unavailable();
    const now = Date.now();
    const cacheKey = JSON.stringify(query);
    for (const [id, entry] of this.cache) if (entry.until <= now) this.cache.delete(id);
    const cached = this.cache.get(cacheKey);
    if (cached) return Response.json({ results: cached.results });

    // Synchronous reservation across callers, including concurrent requests.
    const kv = this.ctx.storage.kv;
    const day = new Date(now).toISOString().slice(0, 10);
    const budget = kv.get<Budget>('budget') ?? { day, count: 0, recent: [] };
    const recent = budget.recent.filter(at => now - at < 60_000);
    const count = budget.day === day ? budget.count : 0;
    if (count >= 5000 || recent.length >= 60 || recent.filter(at => now - at < 1000).length >= 2) {
      return new Response(null, { status: 429 });
    }
    kv.put('budget', { day, count: count + 1, recent: [...recent, now] });

    const params = new URLSearchParams({ key, q: query.text, limit: '5' });
    if (query.kind === 'destination') params.set('tag', 'place:city,place:town');
    if (query.near) {
      const { lat, lng } = query.near;
      params.set('viewbox', [Math.max(-180, lng - .5), Math.max(-90, lat - .5),
        Math.min(180, lng + .5), Math.min(90, lat + .5)].join(','));
    }
    try {
      const response = await fetch('https://api.locationiq.com/v1/autocomplete?' + params, {
        // Workers throw on 'error'. With 'manual' a redirect is a 3xx, refused below, and the key goes nowhere else.
        redirect: 'manual', signal: AbortSignal.timeout(6000),
      });
      if (!response.ok && response.status !== 404) return unavailable();
      const raw = await response.json<{ error?: string }>();
      const results = response.status === 404 && raw?.error === 'Unable to geocode'
        ? [] : response.ok ? matches(raw, query.kind) : null;
      if (!results) return unavailable();
      // Short-lived memory only, well below the free plan's 48-hour limit.
      this.cache.set(cacheKey, { until: now + 600_000, results });
      return Response.json({ results });
    } catch {
      // The upstream URL and error may contain both the address and the token.
      return unavailable();
    }
  }
}
