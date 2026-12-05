import { haversineMeters } from './geohash';

/**
 * KAN-529 — POST /poi/areas. Which areas near a point hold the chosen place types
 * close to each other. An area is an `area` row (KAN-568); `area_type` says which
 * types it holds. No rating, popularity, review, price, sponsor or ranking field
 * exists here, now or later: `AreaAnswer` is the whole response shape.
 */
export const AREAS_MIN_REACH_M = 1000;
export const AREAS_MAX_REACH_M = 50000;
export const AREAS_MAX_TYPES = 8;
export const AREAS_MAX_LIMIT = 5;
export const AREAS_DEFAULT_LIMIT = 3;

export interface AreasRequest { lat: number; lng: number; reach: number; types: string[]; limit: number }

export interface AreaAnswer {
  name: string;
  lat: number;
  lng: number;
  distance: number;
  found: string[];
  missing: string[];
  span: number;
}

export interface AreaTypeRow {
  area_id: string; name: string; area_lat: number; area_lng: number;
  poi_type: string; type_lat: number; type_lng: number;
}

const TYPE_PATTERN = /^[a-z0-9_]{1,64}$/;

/** A validation message, or the request. `reach` above the maximum is clamped. */
export function parseAreasBody(body: unknown): AreasRequest | string {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'body must be an object';
  const data = body as Record<string, unknown>;
  const { lat, lng, reach } = data;
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    return 'lat must be a finite number between -90 and 90';
  }
  if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return 'lng must be a finite number between -180 and 180';
  }
  if (typeof reach !== 'number' || !Number.isFinite(reach) || reach < AREAS_MIN_REACH_M) {
    return `reach must be a finite number of at least ${AREAS_MIN_REACH_M} metres`;
  }
  if (!Array.isArray(data.types) || data.types.some(type => typeof type !== 'string' || !TYPE_PATTERN.test(type))) {
    return 'types must be an array of place type names';
  }
  const types = [...new Set(data.types as string[])];
  if (types.length === 0 || types.length > AREAS_MAX_TYPES) {
    return `types must contain between 1 and ${AREAS_MAX_TYPES} distinct values`;
  }
  const limit = data.limit === undefined ? AREAS_DEFAULT_LIMIT : data.limit;
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > AREAS_MAX_LIMIT) {
    return `limit must be an integer between 1 and ${AREAS_MAX_LIMIT}`;
  }
  return { lat, lng, reach: Math.min(reach, AREAS_MAX_REACH_M), types, limit };
}

/** The lat/lng box that holds every point within `reach` metres. */
export function reachBox(lat: number, lng: number, reach: number) {
  const dLat = reach / 111_320;
  const dLng = reach / (111_320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  return { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng };
}

export async function queryAreaTypes(db: D1Database, request: AreasRequest): Promise<AreaTypeRow[]> {
  const box = reachBox(request.lat, request.lng, request.reach);
  const marks = request.types.map((_, index) => `?${index + 5}`).join(',');
  const { results } = await db.prepare(
    `SELECT area.area_id, area.name, area.lat AS area_lat, area.lng AS area_lng,
            area_type.poi_type, area_type.lat AS type_lat, area_type.lng AS type_lng
       FROM area
       JOIN area_type ON area_type.area_id = area.area_id
      WHERE area.lat BETWEEN ?1 AND ?2 AND area.lng BETWEEN ?3 AND ?4
        AND area_type.poi_type IN (${marks})`,
  ).bind(box.minLat, box.maxLat, box.minLng, box.maxLng, ...request.types).all<AreaTypeRow>();
  return results;
}

/**
 * Groups the rows into areas inside `reach`, then keeps the `limit` that miss the
 * fewest types, nearest first. An area with none of the types never appears (the
 * join cannot return it). `span` is the largest distance between the chosen
 * types' representative members in the area, 0 when only one type is found.
 */
export function buildAreaAnswers(rows: AreaTypeRow[], request: AreasRequest): AreaAnswer[] {
  const byArea = new Map<string, AreaTypeRow[]>();
  for (const row of rows) {
    const list = byArea.get(row.area_id);
    if (list) list.push(row); else byArea.set(row.area_id, [row]);
  }
  const answers: AreaAnswer[] = [];
  for (const members of byArea.values()) {
    const { name, area_lat: lat, area_lng: lng } = members[0];
    const distance = haversineMeters(request.lat, request.lng, lat, lng);
    if (distance > request.reach) continue;
    const present = new Set(members.map(member => member.poi_type));
    let span = 0;
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) {
        span = Math.max(span, haversineMeters(members[i].type_lat, members[i].type_lng, members[j].type_lat, members[j].type_lng));
      }
    }
    answers.push({
      name,
      lat,
      lng,
      distance: Math.round(distance),
      found: request.types.filter(type => present.has(type)),
      missing: request.types.filter(type => !present.has(type)),
      span: Math.round(span),
    });
  }
  answers.sort((a, b) => a.missing.length - b.missing.length || a.distance - b.distance);
  return answers.slice(0, request.limit);
}
