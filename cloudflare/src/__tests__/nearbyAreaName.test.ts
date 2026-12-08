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
 * KAN-569 — every served place carries the name of its smallest area (KAN-568),
 * from all three tables, or null when it has none. The app shows it as given.
 */
const ROOT = join(__dirname, '..', '..');
const LAT = 38.6979;
const LNG = -9.2067;
const CTX = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const HASH = encodeGeohash(LAT, LNG, 7);

interface Served { poi_id: string; area_name: string | null }

function db(): DatabaseSync {
  const database = schemaDb();
  for (const file of ['poi_type_schema.sql', 'poi_attribute_schema.sql', 'type_relation_schema.sql']) {
    database.exec(readFileSync(join(ROOT, file), 'utf8'));
  }
  database.prepare(
    "INSERT INTO area (area_id, name, level, lat, lng, country_code, source_release) VALUES ('belem', 'Belém', 'locality', 38.69, -9.21, 'PT', 'r')",
  ).run();
  return database;
}

function overture(database: DatabaseSync, id: string, areaId: string | null) {
  database.prepare(
    `INSERT INTO overture_poi (overture_id, name, dedupe_name, lat, lng, geohash, primary_poi_type, area_id, imported_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pharmacy', ?, 't', 't')`,
  ).run(id, id, id, LAT, LNG, HASH, areaId);
  database.prepare("INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES (?, 'pharmacy', 0)").run(id);
}

function curated(database: DatabaseSync, id: string, areaId: string | null) {
  database.prepare(
    `INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, status, area_id,
                              created_at, created_by, updated_at, updated_by)
     VALUES (?, 'manual', ?, ?, ?, ?, ?, 'pharmacy', 'active', ?, 't', 'test', 't', 'test')`,
  ).run(id, id, id, LAT + 0.0003, LNG, HASH, areaId);
}

function multibanco(database: DatabaseSync, id: string, areaId: string | null) {
  database.prepare(
    `INSERT INTO multibanco_poi (source_id, name, dedupe_name, lat, lng, geohash, primary_poi_type, address, source_url,
                                 raw_payload_json, fetched_at, imported_at, updated_at, area_id)
     VALUES (?, ?, ?, ?, ?, ?, 'atm', 'Rua A', 'https://example.test', '{}', 't', 't', 't', ?)`,
  ).run(id, id, id, LAT - 0.0003, LNG, HASH, areaId);
}

async function nearby(database: DatabaseSync, types: string[]): Promise<Record<string, Served[]>> {
  const env = { API_KEY: 'test-key', TURNSTILE_SECRET: 'test-secret', REGISTRY_DB: d1Binding(database) } as unknown as Env;
  const response = await worker.fetch(new Request('https://poi-api.test/poi/nearby', {
    method: 'POST',
    headers: { 'X-Api-Key': 'test-key', 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat: LAT, lng: LNG, radius: 200, limitPerRequest: 20, requests: types.map(type => ({ key: type, type })) }),
  }), env, CTX);
  expect(response.status).toBe(200);
  return (await response.json() as { results: Record<string, Served[]> }).results;
}

describe('the area name on a served place', () => {
  it('rides along from the Overture, curated and MULTIBANCO tables', async () => {
    const database = db();
    overture(database, 'ov-in', 'belem');
    curated(database, 'cur-in', 'belem');
    multibanco(database, 'atm-in', 'belem');
    const results = await nearby(database, ['pharmacy', 'atm']);
    const names = Object.fromEntries([...results.pharmacy, ...results.atm].map(poi => [poi.poi_id, poi.area_name]));
    expect(names).toEqual({ 'ov-in': 'Belém', 'cur-in': 'Belém', 'atm-in': 'Belém' });
  });

  it('is null, not invented, where a place has no area', async () => {
    const database = db();
    overture(database, 'ov-none', null);
    curated(database, 'cur-none', null);
    multibanco(database, 'atm-none', null);
    const results = await nearby(database, ['pharmacy', 'atm']);
    for (const poi of [...results.pharmacy, ...results.atm]) expect(poi.area_name).toBeNull();
    expect(results.pharmacy).toHaveLength(2);
  });

  it('does not repeat a place that matches two types', async () => {
    const database = db();
    overture(database, 'ov-two', 'belem');
    database.prepare("INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ov-two', 'store', 1)").run();
    const results = await nearby(database, ['pharmacy', 'store']);
    expect(results.pharmacy.map(poi => poi.area_name)).toEqual(['Belém']);
    expect(results.store.map(poi => poi.area_name)).toEqual(['Belém']);
  });
});
