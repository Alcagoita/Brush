import type { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: vi.fn() }),
  Container: class {},
}));

import worker, { type Env } from '../index';
import { areaCellPrefixes, encodeGeohash, geohashPrefixBounds, haversineMeters } from '../geohash';
import { d1Binding, schemaDb } from './d1TestDb';

/**
 * KAN-600 — POST /poi/area serves the places inside a circle from the same
 * three tables, corrections and twin rule as the nearby search, a few geohash
 * cells at a time. Run against real SQLite and the project's own schema.
 */
const ROOT = join(__dirname, '..', '..');
const CTX = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const LISBON = { lat: 38.72, lng: -9.14 };

function overture(database: DatabaseSync, id: string, type: string, lat: number, lng: number, extra: { retired?: boolean; brand?: string } = {}) {
  database.prepare(
    `INSERT INTO overture_poi (overture_id, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, imported_at, updated_at, retired_in_release)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 't', 't', ?)`,
  ).run(id, `Place ${id}`, `place ${id}`, lat, lng, encodeGeohash(lat, lng, 7), type, extra.brand ?? null, extra.retired ? 'r1' : null);
  database.prepare('INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES (?, ?, 0)').run(id, type);
}

function curated(database: DatabaseSync, id: string, type: string, lat: number, lng: number) {
  database.prepare(
    `INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, status, created_at, created_by, updated_at, updated_by)
     VALUES (?, 'manual', ?, ?, ?, ?, ?, ?, 'active', 't', 'x', 't', 'x')`,
  ).run(id, `Curated ${id}`, `curated ${id}`, lat, lng, encodeGeohash(lat, lng, 7), type);
}

function atm(database: DatabaseSync, id: string, lat: number, lng: number) {
  database.prepare(
    `INSERT INTO multibanco_poi (source_id, name, dedupe_name, lat, lng, geohash, primary_poi_type, address, source_url, raw_payload_json, fetched_at, imported_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'atm', 'Rua', 'u', '{}', 't', 't', 't')`,
  ).run(id, `ATM ${id}`, `atm ${id}`, lat, lng, encodeGeohash(lat, lng, 7));
}

/** A point `metres` due north or east of Lisbon. */
function at(northMetres: number, eastMetres: number) {
  return {
    lat: LISBON.lat + northMetres / 111_195,
    lng: LISBON.lng + eastMetres / (111_195 * Math.cos((LISBON.lat * Math.PI) / 180)),
  };
}

function fixtures(): DatabaseSync {
  const database = schemaDb();
  for (const file of ['poi_type_schema.sql', 'poi_attribute_schema.sql', 'type_relation_schema.sql']) {
    database.exec(readFileSync(join(ROOT, file), 'utf8'));
  }
  return database;
}

async function post(database: DatabaseSync, path: string, body: unknown): Promise<Response> {
  const env = { API_KEY: 'test-key', TURNSTILE_SECRET: 'test-secret', REGISTRY_DB: d1Binding(database) } as unknown as Env;
  return worker.fetch(new Request(`https://poi-api.test${path}`, {
    method: 'POST',
    headers: { 'X-Api-Key': 'test-key', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }), env, CTX);
}

interface Poi { poi_id: string; source: string; name: string }
interface Page { results: Record<string, Poi[]>; nextCursor: number | null }

/** Reads every page of an area, the way the app does, and returns them all. */
async function wholeArea(database: DatabaseSync, radius: number, types: string[]): Promise<{ pages: Page[]; ids: Record<string, string[]>; pois: Record<string, Poi[]> }> {
  const pages: Page[] = [];
  let cursor: number | null = 0;
  while (cursor !== null) {
    const response = await post(database, '/poi/area', { ...LISBON, radius, types, cursor });
    expect(response.status).toBe(200);
    const page = await response.json() as Page;
    pages.push(page);
    cursor = page.nextCursor;
    expect(pages.length).toBeLessThan(200);
  }
  const ids: Record<string, string[]> = Object.fromEntries(types.map(type => [type, []]));
  const pois: Record<string, Poi[]> = Object.fromEntries(types.map(type => [type, []]));
  for (const page of pages) {
    for (const type of types) {
      pois[type].push(...(page.results[type] ?? []));
      ids[type].push(...(page.results[type] ?? []).map(poi => poi.poi_id));
    }
  }
  return { pages, ids, pois };
}

describe('areaCellPrefixes', () => {
  it('wraps a circle that crosses the antimeridian onto both sides (KAN-600 review)', () => {
    const cells = areaCellPrefixes(0, 179.99, 10_000);
    const bounds = cells.map(geohashPrefixBounds);
    expect(bounds.some(cell => cell.lngMin >= 179)).toBe(true);
    expect(bounds.some(cell => cell.lngMax <= -179)).toBe(true);
    // The ordinary case keeps its cells: nothing wraps, nothing is added.
    const lisbon = areaCellPrefixes(LISBON.lat, LISBON.lng, 15_000);
    expect(geohashPrefixBounds(lisbon[0]).lngMax).toBeLessThan(0);
  });

  it('lists each cell once, in a fixed order, and covers every point of the circle', () => {
    const cells = areaCellPrefixes(LISBON.lat, LISBON.lng, 15_000);
    expect(new Set(cells).size).toBe(cells.length);
    expect(cells).toEqual([...cells].sort());
    expect(areaCellPrefixes(LISBON.lat, LISBON.lng, 15_000)).toEqual(cells);
    for (let bearing = 0; bearing < 360; bearing += 15) {
      for (const distance of [0, 4_000, 9_000, 14_900]) {
        const radians = (bearing * Math.PI) / 180;
        const point = at(distance * Math.cos(radians), distance * Math.sin(radians));
        expect(cells).toContain(encodeGeohash(point.lat, point.lng, 5));
      }
    }
  });

  it('is a few cells for the town size and many more for the wider one', () => {
    const town = areaCellPrefixes(LISBON.lat, LISBON.lng, 5_000);
    const around = areaCellPrefixes(LISBON.lat, LISBON.lng, 15_000);
    expect(town.length).toBeGreaterThanOrEqual(2);
    expect(town.length).toBeLessThan(around.length);
    expect(around.length).toBeLessThan(80);
  });
});

describe('POST /poi/area', () => {
  it('serves the places inside the circle, every one once, across pages', async () => {
    const database = fixtures();
    const inside = [at(0, 0), at(6_000, 2_000), at(-9_000, -3_000), at(1_000, 12_000), at(-13_000, 5_000)];
    inside.forEach((point, index) => overture(database, `in${index}`, 'cafe', point.lat, point.lng));
    const outside = at(0, 17_000);
    overture(database, 'far', 'cafe', outside.lat, outside.lng);

    const { pages, ids } = await wholeArea(database, 15_000, ['cafe']);
    expect(pages.length).toBeGreaterThan(1);
    expect(ids.cafe.sort()).toEqual(['in0', 'in1', 'in2', 'in3', 'in4']);
    expect(pages[pages.length - 1].nextCursor).toBeNull();
  });

  it('serves each place under every requested type it matches, and only those types', async () => {
    const database = fixtures();
    overture(database, 'c1', 'cafe', LISBON.lat, LISBON.lng);
    overture(database, 'p1', 'pharmacy', LISBON.lat + 0.001, LISBON.lng);
    overture(database, 'b1', 'bank', LISBON.lat + 0.002, LISBON.lng);
    const { ids } = await wholeArea(database, 5_000, ['cafe', 'pharmacy']);
    expect(ids.cafe).toEqual(['c1']);
    expect(ids.pharmacy).toEqual(['p1']);
  });

  it('leaves out a retired place and one the corrections hide, and renames one they rename', async () => {
    const database = fixtures();
    overture(database, 'ok', 'cafe', LISBON.lat, LISBON.lng);
    overture(database, 'gone', 'cafe', LISBON.lat + 0.001, LISBON.lng, { retired: true });
    overture(database, 'hidden', 'cafe', LISBON.lat + 0.002, LISBON.lng);
    overture(database, 'renamed', 'cafe', LISBON.lat + 0.003, LISBON.lng);
    database.prepare("INSERT INTO poi_source_correction (source, source_id, visible, review_note) VALUES ('overture', 'hidden', 0, 'twin')").run();
    database.prepare("INSERT INTO poi_source_correction (source, source_id, visible, name_override, review_note) VALUES ('overture', 'renamed', 1, 'Current name', 'rebrand')").run();
    const bucket = (await wholeArea(database, 5_000, ['cafe'])).pois.cafe;
    expect(bucket.map(poi => poi.poi_id).sort()).toEqual(['ok', 'renamed']);
    expect(bucket.find(poi => poi.poi_id === 'renamed')?.name).toBe('Current name');
  });

  it('serves curated places and official ATMs beside Overture ones, under their own source', async () => {
    const database = fixtures();
    overture(database, 'o1', 'cafe', LISBON.lat, LISBON.lng);
    curated(database, 'c1', 'cafe', LISBON.lat + 0.001, LISBON.lng);
    atm(database, 'm1', LISBON.lat + 0.002, LISBON.lng);
    const { pois: results } = await wholeArea(database, 5_000, ['cafe', 'atm']);
    expect(results.cafe.map(poi => [poi.poi_id, poi.source]).sort()).toEqual([['c1', 'community'], ['o1', 'overture']]);
    expect(results.atm.map(poi => [poi.poi_id, poi.source])).toEqual([['m1', 'multibanco']]);
  });

  it('answers a circle the same way POST /poi/nearby does', async () => {
    const database = fixtures();
    for (let index = 0; index < 12; index++) {
      const point = at((index - 6) * 400, (index % 4) * 500 - 700);
      overture(database, `n${index}`, index % 2 ? 'cafe' : 'pharmacy', point.lat, point.lng);
    }
    const area = await wholeArea(database, 3_000, ['cafe', 'pharmacy']);
    const nearby = await post(database, '/poi/nearby', {
      ...LISBON, radius: 3_000, limitPerRequest: 50,
      requests: [{ key: 'cafe', type: 'cafe' }, { key: 'pharmacy', type: 'pharmacy' }],
    });
    const served = (await nearby.json() as { results: Record<string, Poi[]> }).results;
    expect(area.ids.cafe.sort()).toEqual(served.cafe.map(poi => poi.poi_id).sort());
    expect(area.ids.pharmacy.sort()).toEqual(served.pharmacy.map(poi => poi.poi_id).sort());
    expect(served.cafe.length + served.pharmacy.length).toBe(12);
  });

  it('ends a page after a dense cell instead of piling more cells onto it', async () => {
    const database = fixtures();
    const cells = areaCellPrefixes(LISBON.lat, LISBON.lng, 15_000);
    const dense = encodeGeohash(LISBON.lat, LISBON.lng, 5);
    // 1,600 places inside the cell that holds the centre.
    database.exec('BEGIN');
    let placed = 0;
    for (let index = 0; placed < 1_600 && index < 40_000; index++) {
      const point = at(((index % 200) - 100) * 15, (Math.floor(index / 200) - 100) * 15);
      if (encodeGeohash(point.lat, point.lng, 5) !== dense) continue;
      overture(database, `d${placed}`, 'cafe', point.lat, point.lng);
      placed++;
    }
    database.exec('COMMIT');
    expect(placed).toBe(1_600);

    const index = cells.indexOf(dense);
    const page = await (await post(database, '/poi/area', { ...LISBON, radius: 15_000, types: ['cafe'], cursor: index })).json() as Page;
    expect(page.results.cafe).toHaveLength(1_600);
    expect(page.nextCursor).toBe(index + 1);
  });

  it('judges a twin pair split by a cell edge the same on every page (KAN-600 review)', async () => {
    const database = fixtures();
    const cells = areaCellPrefixes(LISBON.lat, LISBON.lng, 15_000);
    const home = encodeGeohash(LISBON.lat, LISBON.lng, 5);
    const edge = geohashPrefixBounds(home).lngMax;
    const lat = LISBON.lat + 0.001;
    const metresToLng = 1 / (111_195 * Math.cos((lat * Math.PI) / 180));
    // The same shop held twice, 10 m apart, one row on each side of the edge.
    overture(database, 'twin-west', 'cafe', lat, edge - 5 * metresToLng);
    curated(database, 'twin-east', 'cafe', lat, edge + 5 * metresToLng);
    database.exec("UPDATE overture_poi SET dedupe_name = 'same shop'; UPDATE curated_poi SET dedupe_name = 'same shop'");
    const westCell = encodeGeohash(lat, edge - 5 * metresToLng, 5);
    const eastCell = encodeGeohash(lat, edge + 5 * metresToLng, 5);
    expect(westCell).not.toBe(eastCell);

    const everything = await wholeArea(database, 15_000, ['cafe']);
    expect(everything.ids.cafe).toEqual(['twin-east']);

    // Whatever page starts at the west cell, the hidden twin stays hidden.
    const fromWest = await (await post(database, '/poi/area', { ...LISBON, radius: 15_000, types: ['cafe'], cursor: cells.indexOf(westCell) })).json() as Page;
    expect(fromWest.results.cafe.map(poi => poi.poi_id)).not.toContain('twin-west');
    const fromEast = await (await post(database, '/poi/area', { ...LISBON, radius: 15_000, types: ['cafe'], cursor: cells.indexOf(eastCell) })).json() as Page;
    expect(fromEast.results.cafe.map(poi => poi.poi_id)).toContain('twin-east');
  });

  it('lets only requested types take part in the twin rule (KAN-600 review)', async () => {
    const database = fixtures();
    const point = at(100, 100);
    overture(database, 'cafe-1', 'cafe', point.lat, point.lng);
    curated(database, 'pharmacy-1', 'pharmacy', point.lat, point.lng);
    database.exec("UPDATE overture_poi SET dedupe_name = 'same shop'; UPDATE curated_poi SET dedupe_name = 'same shop'");

    const cafesOnly = await wholeArea(database, 5_000, ['cafe']);
    expect(cafesOnly.ids.cafe).toEqual(['cafe-1']);
    // Asked for both, the twin rule applies as it does for nearby.
    const both = await wholeArea(database, 5_000, ['cafe', 'pharmacy']);
    expect(both.ids.cafe).toEqual([]);
    expect(both.ids.pharmacy).toEqual(['pharmacy-1']);
  });

  it('keeps every place within the radius it was asked for', async () => {
    const database = fixtures();
    const edge = at(4_900, 0);
    const beyond = at(5_100, 0);
    overture(database, 'edge', 'cafe', edge.lat, edge.lng);
    overture(database, 'beyond', 'cafe', beyond.lat, beyond.lng);
    const { ids } = await wholeArea(database, 5_000, ['cafe']);
    expect(ids.cafe).toEqual(['edge']);
    expect(haversineMeters(LISBON.lat, LISBON.lng, edge.lat, edge.lng)).toBeLessThanOrEqual(5_000);
  });

  it('rejects a body that cannot be answered', async () => {
    const database = fixtures();
    const bad = async (patch: Record<string, unknown>) => (await post(database, '/poi/area', { ...LISBON, radius: 5_000, types: ['cafe'], ...patch })).status;
    expect(await bad({ radius: 15_001 })).toBe(400);
    expect(await bad({ radius: 15_000 })).toBe(200);
    expect(await bad({ radius: 0 })).toBe(400);
    expect(await bad({ types: [] })).toBe(400);
    expect(await bad({ types: [''] })).toBe(400);
    expect(await bad({ cursor: -1 })).toBe(400);
    expect(await bad({ lat: 91 })).toBe(400);
    expect(await bad({})).toBe(200);
  });

  it('answers a cursor past the last page with nothing and no next page', async () => {
    const database = fixtures();
    overture(database, 'o1', 'cafe', LISBON.lat, LISBON.lng);
    const response = await post(database, '/poi/area', { ...LISBON, radius: 5_000, types: ['cafe'], cursor: 500 });
    expect(await response.json()).toEqual({ results: { cafe: [] }, nextCursor: null });
  });
});
