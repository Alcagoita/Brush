import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseSearch, PlaceSearch } from '../placeSearch';

const row = { place_id: '1', class: 'place', type: 'town', display_place: 'Faro', display_address: 'Portugal', lat: '37', lon: '-8' };
const town = { kind: 'destination', text: 'Faro' } as const;
const request = vi.fn();
const stored = new Map<string, unknown>();
const object = () => new PlaceSearch({
  storage: { kv: { get: (k: string) => stored.get(k), put: (k: string, v: unknown) => stored.set(k, v) } },
} as unknown as DurableObjectState, { LOCATIONIQ_API_KEY: 'test' });

beforeEach(() => {
  stored.clear();
  request.mockReset().mockImplementation(async () => Response.json([row]));
  vi.stubGlobal('fetch', request);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-30T12:00Z'));
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('submitted searches', () => {
  it('refuses blank, oversized and invalid inputs', () => {
    for (const body of [null, {}, { ...town, text: ' ' }, { ...town, text: 'x'.repeat(201) },
      { ...town, kind: 'all' }, { ...town, near: { lat: 99, lng: 0 } }]) expect(parseSearch(body)).toBeNull();
    const maximum = { ...town, text: 'x'.repeat(200) };
    expect(parseSearch(maximum)).toEqual(maximum);
    expect(parseSearch({ ...town, text: ' Faro ', uid: 'ignored' })).toEqual(town);
  });

  it('restricts destinations to cities and towns, retaining streets for addresses', async () => {
    const search = object();
    const road = { ...row, place_id: '2', class: 'highway', type: 'residential', display_place: 'Rua de Belém' };
    request.mockImplementation(async () => Response.json([road, row, { ...row, place_id: '3' }, { ...row, type: 'village', place_id: '4' }]));
    const result = await search.search({ ...town, near: { lat: 38, lng: -9 } });
    expect(await result.json()).toEqual({ results: [{ placeId: 'locationiq:1', name: 'Faro', address: 'Portugal', lat: 37, lng: -8 }] });
    const params = new URL(request.mock.calls[0][0]).searchParams;
    expect(params.get('tag')).toBe('place:city,place:town');
    expect(params.get('viewbox')).toBe('-9.5,37.5,-8.5,38.5');
    const address = await search.search({ ...town, kind: 'address' });
    expect((await address.json<{ results: { name: string }[] }>()).results[0].name).toBe('Rua de Belém');
    expect(new URL(request.mock.calls[1][0]).searchParams.has('tag')).toBe(false);
  });

  it('asks in a way the Workers runtime accepts, and follows no redirect', async () => {
    // The real fetch throws on redirect: 'error', which a mock does not show.
    request.mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: 'https://elsewhere.test' } }));
    expect((await object().search(town)).status).toBe(503);
    expect(request.mock.calls[0][1].redirect).toBe('manual');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('leaves the postal code out, and one street with two codes is one result', async () => {
    const street = { ...row, class: 'highway', type: 'residential', display_place: 'Rua Augusta' };
    request.mockResolvedValueOnce(Response.json([
      { ...street, display_address: 'Baixa, Lisbon, 1100-050, Portugal', address: { postcode: '1100-050' } },
      { ...street, place_id: '2', display_address: 'Baixa, Lisbon, 1100-150, Portugal', address: { postcode: '1100-150' } },
      { ...street, place_id: '3', display_address: '10, Downing Street, London, SW1A 2AA, United Kingdom', address: { postcode: 'SW1A 2AA' } },
      { ...street, place_id: '4', display_address: 'Faro, Portugal' },
    ]));
    const found = await (await object().search({ ...town, kind: 'address' })).json<{ results: { address: string }[] }>();
    expect(found.results.map(r => r.address)).toEqual([
      'Baixa, Lisbon, Portugal', '10, Downing Street, London, United Kingdom', 'Faro, Portugal',
    ]);
  });

  it('caps at five and caches in memory without persisting the text', async () => {
    request.mockResolvedValueOnce(Response.json(Array.from({ length: 7 }, (_, i) => ({ ...row, place_id: String(i), display_place: `Faro ${i}` }))));
    const search = object();
    const q = { ...town, kind: 'address' } as const;
    expect((await (await search.search(q)).json<{ results: unknown[] }>()).results).toHaveLength(5);
    await search.search(q);
    expect(request).toHaveBeenCalledTimes(1);
    expect(JSON.stringify([...stored])).not.toContain('Faro');
    vi.setSystemTime(Date.now() + 601000);
    await search.search(q);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('only treats a genuine no-match response as empty', async () => {
    request.mockResolvedValueOnce(Response.json({ error: 'Unable to geocode' }, { status: 404 }))
      .mockRejectedValueOnce(new Error('private text'));
    const search = object();
    expect(await (await search.search(town)).json()).toEqual({ results: [] });
    const error = await search.search({ ...town, text: 'private text' });
    expect(error.status).toBe(503);
    expect(await error.text()).toBe('');
  });

  it.each([Response.json({}, { status: 404 }), Response.json({}, { status: 429 }), Response.json([{ ...row, lat: 'bad' }])])(
    'reports invalid responses as unavailable', async response => {
      request.mockResolvedValueOnce(response);
      expect((await object().search(town)).status).toBe(503);
      expect(request).toHaveBeenCalledTimes(1);
    });

  it('reserves the second, minute and day budgets across concurrent requests and restarts', async () => {
    const send = () => object().search(town);
    expect((await Promise.all([send(), send(), send()])).map(r => r.status)).toEqual([200, 200, 429]);
    vi.setSystemTime(Date.now() + 1000);
    expect((await send()).status).toBe(200);
    stored.set('budget', { day: '2026-12-30', count: 60, recent: Array(60).fill(Date.now() - 3000) });
    expect((await send()).status).toBe(429);
    stored.set('budget', { day: '2026-12-30', count: 5000, recent: [] });
    expect((await send()).status).toBe(429);
    vi.setSystemTime(Date.now() + 86400000);
    expect((await send()).status).toBe(200);
  });
});
