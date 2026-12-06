import type { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: vi.fn() }),
  Container: class {},
}));

import worker, { type Env } from '../index';
import { encodeGeohash } from '../geohash';
import { d1Binding, schemaDb } from './d1TestDb';

/**
 * KAN-529 — POST /poi/areas answers from the `area_type` summary, which is built
 * here by running the real build script over real rows.
 */
const ROOT = join(__dirname, '..', '..');
const CTX = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const HERE = { lat: 38.72, lng: -9.14 };

interface Answer { id: string; name: string; city: string | null; lat: number; lng: number; distance: number; found: string[]; missing: string[]; span: number }

function addArea(database: DatabaseSync, id: string, name: string, lat: number, lng: number, city: string | null = 'Lisboa') {
  database.prepare(
    "INSERT INTO area (area_id, name, level, lat, lng, country_code, source_release, city) VALUES (?, ?, 'locality', ?, ?, 'PT', 'r', ?)",
  ).run(id, name, lat, lng, city);
}

function place(database: DatabaseSync, id: string, areaId: string, type: string, lat: number, lng: number) {
  database.prepare(
    `INSERT INTO overture_poi (overture_id, name, dedupe_name, lat, lng, geohash, primary_poi_type, area_id, imported_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 't', 't')`,
  ).run(id, id, id, lat, lng, encodeGeohash(lat, lng, 7), type, areaId);
  database.prepare("INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES (?, ?, 0)").run(id, type);
}

function fixtures(): DatabaseSync {
  const database = schemaDb();
  for (const file of ['poi_type_schema.sql', 'poi_attribute_schema.sql', 'type_relation_schema.sql']) {
    database.exec(readFileSync(join(ROOT, file), 'utf8'));
  }
  // A complete, compact area (about 6 km away): all three types within a street.
  addArea(database, 'belem', 'Belém', 38.697, -9.206);
  place(database, 'b1', 'belem', 'cafe', 38.6970, -9.2060);
  place(database, 'b2', 'belem', 'playground', 38.6974, -9.2064);
  place(database, 'b3', 'belem', 'historical_landmark', 38.6976, -9.2058);
  // A complete area whose types sit about 3 km apart.
  addArea(database, 'sintra', 'Sintra', 38.80, -9.25, 'Sintra');
  place(database, 's1', 'sintra', 'cafe', 38.80, -9.25);
  place(database, 's2', 'sintra', 'playground', 38.80, -9.215);
  place(database, 's3', 'sintra', 'historical_landmark', 38.80, -9.25);
  // A partial area: only the café.
  addArea(database, 'baixa', 'Baixa', 38.71, -9.14);
  place(database, 'x1', 'baixa', 'cafe', 38.71, -9.14);
  // An area with none of the requested types, and one far out of reach.
  addArea(database, 'empty', 'Alvalade', 38.75, -9.15);
  place(database, 'e1', 'empty', 'pharmacy', 38.75, -9.15);
  addArea(database, 'porto', 'Porto', 41.15, -8.61, 'Porto');
  place(database, 'p1', 'porto', 'cafe', 41.15, -8.61);
  database.exec(readFileSync(join(ROOT, 'area_type_build.sql'), 'utf8'));
  return database;
}

async function ask(database: DatabaseSync, body: unknown): Promise<Response> {
  const env = { API_KEY: 'test-key', TURNSTILE_SECRET: 'test-secret', REGISTRY_DB: d1Binding(database) } as unknown as Env;
  return worker.fetch(new Request('https://poi-api.test/poi/areas', {
    method: 'POST',
    headers: { 'X-Api-Key': 'test-key', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }), env, CTX);
}

const TYPES = ['cafe', 'playground', 'historical_landmark'];

async function areas(database: DatabaseSync, extra: Record<string, unknown> = {}): Promise<Answer[]> {
  const response = await ask(database, { ...HERE, reach: 20000, types: TYPES, ...extra });
  expect(response.status).toBe(200);
  return (await response.json() as { areas: Answer[] }).areas;
}

describe('POST /poi/areas', () => {
  it('names a complete compact area, a complete spread one and a partial one, fewest missing first', async () => {
    const result = await areas(fixtures());
    expect(result.map(area => area.name)).toEqual(['Belém', 'Sintra', 'Baixa']);
    const [belem, sintra, baixa] = result;
    expect(belem.missing).toEqual([]);
    expect(belem.found).toEqual(TYPES);
    expect(belem.span).toBeLessThan(100);
    expect(belem.distance).toBeGreaterThan(5000);
    expect(belem.distance).toBeLessThan(7000);
    expect(sintra.missing).toEqual([]);
    expect(sintra.span).toBeGreaterThan(2500);
    expect(baixa.found).toEqual(['cafe']);
    expect(baixa.missing).toEqual(['playground', 'historical_landmark']);
    expect(baixa.span).toBe(0);
  });

  it('names the municipality of a district, and a town as itself', async () => {
    const result = await areas(fixtures());
    expect(Object.fromEntries(result.map(area => [area.name, area.city]))).toEqual({ 'Belém': 'Lisboa', Sintra: 'Sintra', Baixa: 'Lisboa' });
  });

  it('never returns an area with none of the types, or one beyond reach', async () => {
    const names = (await areas(fixtures())).map(area => area.name);
    expect(names).not.toContain('Alvalade');
    expect(names).not.toContain('Porto');
  });

  it('returns an empty list, not an error, for a point with no data', async () => {
    const database = fixtures();
    const response = await ask(database, { lat: 28.0, lng: -16.7, reach: 20000, types: TYPES });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ areas: [], hasMore: false });
  });

  it('reports a type the registry does not hold as missing, not an error', async () => {
    const result = await areas(fixtures(), { types: ['cafe', 'unicorn_stable'] });
    expect(result.length).toBeGreaterThan(0);
    for (const area of result) expect(area.missing).toEqual(['unicorn_stable']);
  });

  it('honours limit and clamps reach to 50 km', async () => {
    const database = fixtures();
    expect(await areas(database, { limit: 1 })).toHaveLength(1);
    const far = await areas(database, { reach: 900000, limit: 5 });
    expect(far.map(area => area.name)).not.toContain('Porto');
  });

  it('refuses bad input', async () => {
    const database = fixtures();
    const bad: unknown[] = [
      { ...HERE, reach: 500, types: TYPES },
      { ...HERE, reach: 5000, types: [] },
      { ...HERE, reach: 5000, types: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] },
      { ...HERE, reach: 5000, types: ['Cafe; DROP'] },
      { ...HERE, reach: 5000, types: TYPES, limit: 6 },
      { lat: 120, lng: 0, reach: 5000, types: TYPES },
      'nope',
    ];
    for (const body of bad) expect((await ask(database, body)).status).toBe(400);
  });

  it('answers with exactly the documented fields and nothing commercial', async () => {
    const [first] = await areas(fixtures());
    expect(Object.keys(first).sort()).toEqual(['city', 'distance', 'found', 'id', 'lat', 'lng', 'missing', 'name', 'span']);
    const response = await ask(fixtures(), { ...HERE, reach: 20000, types: TYPES });
    expect(Object.keys(await response.json() as object).sort()).toEqual(['areas', 'hasMore']);
  });

  it('leaves a hidden or retired place out of the summary', async () => {
    const database = fixtures();
    database.prepare("UPDATE overture_poi SET retired_in_release = 'old' WHERE overture_id = 'b2'").run();
    database.exec(readFileSync(join(ROOT, 'area_type_build.sql'), 'utf8'));
    const belem = (await areas(database)).find(area => area.name === 'Belém');
    expect(belem?.missing).toEqual(['playground']);
  });
});

describe('asking for other areas', () => {
  it('leaves out the areas already shown and never repeats one', async () => {
    const database = fixtures();
    const first = await areas(database, { limit: 2 });
    expect(first.map(area => area.name)).toEqual(['Belém', 'Sintra']);
    const next = await areas(database, { limit: 2, exclude: first.map(area => area.id) });
    expect(next.map(area => area.name)).toEqual(['Baixa']);
  });

  it('says whether more areas exist', async () => {
    const database = fixtures();
    const more = await (await ask(database, { ...HERE, reach: 20000, types: TYPES, limit: 2 })).json() as { hasMore: boolean };
    expect(more.hasMore).toBe(true);
    const done = await (await ask(database, { ...HERE, reach: 20000, types: TYPES, limit: 3 })).json() as { hasMore: boolean };
    expect(done.hasMore).toBe(false);
    const none = await (await ask(database, { ...HERE, reach: 20000, types: TYPES, exclude: ['belem', 'sintra', 'baixa'] })).json();
    expect(none).toEqual({ areas: [], hasMore: false });
  });

  it('refuses a bad exclude list', async () => {
    const database = fixtures();
    for (const exclude of ['belem', [1], ['has space'], Array.from({ length: 51 }, (_, i) => `a${i}`)]) {
      expect((await ask(database, { ...HERE, reach: 5000, types: TYPES, exclude })).status).toBe(400);
    }
  });
});

describe('a further band (minDistance)', () => {
  it('leaves out the areas closer than the floor, keeping the rest in order', async () => {
    const database = fixtures();
    const all = await areas(database, { reach: 20000, limit: 5 });
    expect(all.map(area => area.name)).toEqual(['Belém', 'Sintra', 'Baixa']);
    // Baixa is about 1.1 km away, Belém 6.3 km, Sintra 13 km.
    const band = await areas(database, { reach: 20000, limit: 5, minDistance: 5000 });
    expect(band.map(area => area.name)).toEqual(['Belém', 'Sintra']);
  });

  it('returns an empty answer when nothing lies beyond the floor', async () => {
    const response = await ask(fixtures(), { ...HERE, reach: 20000, types: TYPES, minDistance: 20000 });
    expect(await response.json()).toEqual({ areas: [], hasMore: false });
  });

  it('refuses a bad floor', async () => {
    for (const minDistance of [-1, 'far', null]) {
      expect((await ask(fixtures(), { ...HERE, reach: 5000, types: TYPES, minDistance })).status).toBe(400);
    }
  });
});

describe('the reach box', () => {
  it('holds every point within reach, at any bearing and latitude', async () => {
    const { reachBox } = await import('../areasSearch');
    const { haversineMeters } = await import('../geohash');
    for (const lat of [0, 38.72, 41.15, 60, 80]) {
      for (const reach of [1000, 15000, 50000]) {
        const box = reachBox(lat, -9.14, reach);
        for (let degrees = 0; degrees < 360; degrees += 5) {
          const rad = (degrees * Math.PI) / 180;
          // Walk out from the centre until the haversine distance is just under reach.
          let low = 0; let high = 3;
          for (let step = 0; step < 40; step += 1) {
            const mid = (low + high) / 2;
            const dLat = mid * Math.cos(rad); const dLng = mid * Math.sin(rad);
            if (haversineMeters(lat, -9.14, lat + dLat, -9.14 + dLng) <= reach) low = mid; else high = mid;
          }
          const pLat = lat + low * Math.cos(rad); const pLng = -9.14 + low * Math.sin(rad);
          expect(pLat).toBeGreaterThanOrEqual(box.minLat);
          expect(pLat).toBeLessThanOrEqual(box.maxLat);
          expect(pLng).toBeGreaterThanOrEqual(box.minLng);
          expect(pLng).toBeLessThanOrEqual(box.maxLng);
        }
      }
    }
  });
});

describe('refreshAreaTypes', () => {
  function summary(database: DatabaseSync) {
    return database.prepare('SELECT area_id, poi_type, members, lat, lng FROM area_type ORDER BY area_id, poi_type').all();
  }

  it('gives the same rows as the bulk build, area by area', async () => {
    const { refreshAreaTypes } = await import('../areasSearch');
    const database = fixtures();
    const bulk = summary(database);
    database.exec('DELETE FROM area_type');
    await refreshAreaTypes(d1Binding(database), ['belem', 'sintra', 'baixa', 'empty', 'porto']);
    expect(summary(database)).toEqual(bulk);
  });

  it('drops a type with no served member left and keeps the others', async () => {
    const { refreshAreaTypes } = await import('../areasSearch');
    const database = fixtures();
    database.prepare("UPDATE overture_poi SET retired_in_release = 'old' WHERE overture_id = 'b2'").run();
    await refreshAreaTypes(d1Binding(database), ['belem']);
    const types = database.prepare("SELECT poi_type FROM area_type WHERE area_id = 'belem' ORDER BY poi_type").all();
    expect(types).toEqual([{ poi_type: 'cafe' }, { poi_type: 'historical_landmark' }]);
  });

  it('updates the count and the representative when one of several members goes', async () => {
    const { refreshAreaTypes } = await import('../areasSearch');
    const database = fixtures();
    place(database, 'b4', 'belem', 'cafe', 38.70, -9.20);
    await refreshAreaTypes(d1Binding(database), ['belem']);
    expect(database.prepare("SELECT members FROM area_type WHERE area_id='belem' AND poi_type='cafe'").get()).toEqual({ members: 2 });
    database.prepare("UPDATE overture_poi SET retired_in_release = 'old' WHERE overture_id = 'b1'").run();
    await refreshAreaTypes(d1Binding(database), ['belem']);
    expect(database.prepare("SELECT members, lat FROM area_type WHERE area_id='belem' AND poi_type='cafe'").get()).toEqual({ members: 1, lat: 38.70 });
  });
});
