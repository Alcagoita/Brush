import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: vi.fn() }),
  Container: class {},
}));

const mockVerify = vi.hoisted(() => vi.fn());
vi.mock('../firebaseAuth', async original => ({
  ...await original<typeof import('../firebaseAuth')>(),
  verifyFirebaseIdToken: mockVerify,
}));

import worker, { type Env } from '../index';
import { encodeGeohash } from '../geohash';
import { findMallByOsm, findVenue, insideRings, listVenues } from '../venueInventory';
import { d1Binding, schemaDb } from './d1TestDb';

/**
 * KAN-668 — one shopping centre and what the user's tasks need: a yes or no
 * for each, from the places we hold inside its outline and nothing else.
 */
const ROOT = join(__dirname, '..', '..');
const CTX = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const STRADA = findVenue('strada-outlet')!;
const INSIDE = STRADA.centroid;
const OUTSIDE = [INSIDE[0] + 0.01, INSIDE[1]] as const;

const SUSHI = { key: 'restaurant:food_cuisine:sushi', type: 'restaurant', attribute: { dimension: 'food_cuisine', values: ['sushi'] } };
const CLOTHING = { key: 'store:store_kind:clothing', type: 'store', attribute: { dimension: 'store_kind', values: ['clothing'] } };
const ATM = { key: 'atm', type: 'atm' };
const ZARA = { key: 'store:brand:Zara', type: 'store', brand: 'Zara' };

function db(): DatabaseSync {
  const database = schemaDb();
  for (const file of ['poi_type_schema.sql', 'poi_attribute_schema.sql', 'type_relation_schema.sql', 'migrations/0136_kan609_town_steps.sql']) {
    database.exec(readFileSync(join(ROOT, file), 'utf8'));
  }
  return database;
}

function place(database: DatabaseSync, id: string, type: string, at: readonly [number, number], options: {
  brand?: string; attribute?: [string, string]; hidden?: boolean;
} = {}) {
  database.prepare(
    `INSERT INTO overture_poi (overture_id, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, imported_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 't', 't')`,
  ).run(id, id, id, at[0], at[1], encodeGeohash(at[0], at[1], 7), type, options.brand ?? null);
  database.prepare('INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES (?, ?, 0)').run(id, type);
  if (options.attribute) {
    database.prepare('INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES (?, ?, ?)').run(id, ...options.attribute);
  }
  if (options.hidden) {
    database.prepare("INSERT INTO poi_source_correction (source, source_id, visible, review_note) VALUES ('overture', ?, 0, 'test')").run(id);
  }
}

function ask(database: DatabaseSync, requests: unknown, osm: unknown = STRADA.osm, extra: Partial<Env> = {}, headers: Record<string, string> = { 'X-Api-Key': 'test-key' }) {
  const env = { API_KEY: 'test-key', TURNSTILE_SECRET: 'test-secret', REGISTRY_DB: d1Binding(database), ...extra } as unknown as Env;
  return worker.fetch(new Request('https://poi-api.test/malls/known', { method: 'POST', headers, body: JSON.stringify({ osm, requests }) }), env, CTX);
}

async function known(database: DatabaseSync, requests: unknown, osm: unknown = STRADA.osm) {
  const response = await ask(database, requests, osm);
  expect(response.status).toBe(200);
  return response.json();
}

describe('POST /malls/known', () => {
  it('answers a yes or no for each need, and nothing else', async () => {
    const database = db();
    place(database, 'grill', 'restaurant', INSIDE, { attribute: ['food_cuisine', 'portuguese'] });
    place(database, 'shirts', 'store', INSIDE, { attribute: ['store_kind', 'clothing'] });
    place(database, 'cash', 'atm', INSIDE);
    expect(await known(database, [SUSHI, CLOTHING, ATM])).toEqual({
      known: { [SUSHI.key]: false, [CLOTHING.key]: true, [ATM.key]: true },
    });
  });

  it('counts only what stands inside the outline, and only what is served', async () => {
    const database = db();
    place(database, 'street-cash', 'atm', OUTSIDE);
    place(database, 'hidden-shirts', 'store', INSIDE, { attribute: ['store_kind', 'clothing'], hidden: true });
    expect(await known(database, [ATM, CLOTHING])).toEqual({ known: { [ATM.key]: false, [CLOTHING.key]: false } });
  });

  it('says yes to a brand or a kind only when a place matches it', async () => {
    const database = db();
    place(database, 'books', 'store', INSIDE, { brand: 'FNAC', attribute: ['store_kind', 'books'] });
    const store = { key: 'store', type: 'store' };
    expect(await known(database, [store, CLOTHING, ZARA])).toEqual({
      known: { store: true, [CLOTHING.key]: false, [ZARA.key]: false },
    });
    place(database, 'zara', 'store', INSIDE, { brand: 'Zara' });
    expect(await known(database, [ZARA])).toEqual({ known: { [ZARA.key]: true } });
  });

  it('reads related types as the nearby search does: a bakery answers a café', async () => {
    const database = db();
    place(database, 'bread', 'bakery', INSIDE);
    expect(await known(database, [{ key: 'cafe', type: 'cafe' }])).toEqual({ known: { cafe: true } });
  });

  it('answers for a centre whose store list we do not keep, from its outline', async () => {
    const database = db();
    const mall = (await findMallByOsm(d1Binding(database), 'way/271541563'))!;
    expect(listVenues().some(venue => venue.osm === mall.osm)).toBe(false);
    const [lat, lng] = mall.centroid;
    expect(insideRings(lat, lng, mall.rings)).toBe(true);
    place(database, 'cash', 'atm', [lat, lng]);
    expect(await known(database, [ATM], 'way/271541563')).toEqual({ known: { [ATM.key]: true } });
  });

  it('uses an outline a new town brought', async () => {
    const database = db();
    const ring = [[40, -3], [40, -2.99], [40.01, -2.99], [40.01, -3], [40, -3]];
    database.prepare('INSERT INTO town_venue (venue_id, place_id, name, osm, lat, lng, rings_json) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('osm-way-9', 'p', 'Plaza', 'way/9', 40.004, -2.996, JSON.stringify([ring]));
    place(database, 'cash', 'atm', [40.005, -2.995]);
    expect(await known(database, [ATM], 'way/9')).toEqual({ known: { [ATM.key]: true } });
  });

  it('says it holds no outline for a centre, which is not the same as knowing nothing there', async () => {
    expect(await known(db(), [ATM], 'way/1')).toEqual({ known: null });
  });

  it('matches the gym the user named by every word, not any gym', async () => {
    const database = db();
    place(database, 'Sol Gym Lisboa', 'gym', INSIDE);
    const named = (name: string) => ({ key: name, type: 'gym', name });
    expect(await known(database, [named('sol gym'), named('Lua Gym'), named('So')])).toEqual({
      known: { 'sol gym': true, 'Lua Gym': false, So: false },
    });
  });

  it('refuses needs it cannot read', async () => {
    const database = db();
    for (const requests of [undefined, [], [{ key: 'a' }], [ATM, ATM], [{ ...ZARA, brand: 'Nobody' }],
      [{ ...ATM, name: 'x' }], [{ key: 'gym', type: 'gym', name: '!' }], [{ key: 'gym', type: 'gym', name: 'x'.repeat(61) }]]) {
      expect((await ask(database, requests)).status).toBe(400);
    }
    for (const osm of [undefined, 1, 'node/1', 'way/1/2', "way/1' OR 1=1"]) {
      expect((await ask(database, [ATM], osm ?? null)).status).toBe(400);
    }
  });

  it('spends its own request budget, not the nearby search\'s', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    const calls: string[] = [];
    const limiter = (success: boolean) => ({ POI_RATE_LIMITER: { limit: async ({ key }: { key: string }) => { calls.push(key); return { success }; } } });
    const headers = { Authorization: 'Bearer good.token' };
    expect((await ask(db(), [ATM], STRADA.osm, limiter(true), headers)).status).toBe(200);
    expect((await ask(db(), [ATM], STRADA.osm, limiter(false), headers)).status).toBe(429);
    expect(calls).toEqual(['uid-abc:mallKnown', 'uid-abc:mallKnown']);
  });
});
