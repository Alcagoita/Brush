import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { d1Binding, schemaDb } from './d1TestDb';
vi.mock('@cloudflare/containers', () => ({ getContainer: () => ({ start: vi.fn() }), Container: class {} }));

import worker, { type Env } from '../index';
import { encodeGeohash } from '../geohash';
import { findVenue, listVenues } from '../venueInventory';
import { pageVenues, stepLabel, townFrom } from '../placesAdmin';

/** KAN-610. The owner's places page data and the town emails. */

const keys = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
) as CryptoKeyPair;
const b64 = (value: string) => Buffer.from(value).toString('base64url');

async function assertion(email = 'owner@brushaway.app') {
  const now = Math.floor(Date.now() / 1_000);
  const input = [
    b64(JSON.stringify({ alg: 'RS256', kid: 'k' })),
    b64(JSON.stringify({ aud: ['review-audience'], email, exp: now + 600, nbf: now - 10 })),
  ].join('.');
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(input));
  return `${input}.${Buffer.from(signature).toString('base64url')}`;
}

const AMOREIRAS = findVenue('amoreiras-shopping-center')!;
const [CLAT, CLNG] = AMOREIRAS.centroid;
const SEEN = '2026-12-01T00:00:00.000Z';

function registry() {
  const db = schemaDb();
  for (const file of ['build_log_schema.sql', 'poi_type_schema.sql', 'poi_attribute_schema.sql']) {
    db.exec(readFileSync(join(__dirname, '..', '..', file), 'utf8'));
  }
  db.exec(readFileSync(join(__dirname, '..', '..', 'migrations', '0136_kan609_town_steps.sql'), 'utf8'));
  db.exec(`INSERT INTO admin_setting (key, value) VALUES ('towns_seen_at', '${SEEN}'), ('big_centre_min', '20')`);
  db.exec(`INSERT INTO country (country_code, name, status, completed_at) VALUES ('PT', 'Portugal', 'mapped', '2026-12-13T00:00:00.000Z')`);
  db.exec(`INSERT INTO country (country_code, name, status) VALUES ('ES', 'Spain', 'none')`);
  return db;
}

type Db = ReturnType<typeof registry>;

function overture(db: Db, id: string, lat: number, lng: number, country: string, extra: { retired?: boolean; hidden?: boolean; untyped?: boolean } = {}) {
  db.prepare(
    `INSERT INTO overture_poi (overture_id, name, dedupe_name, lat, lng, geohash, primary_poi_type, imported_at, updated_at, country_code, retired_in_release)
     VALUES (?, ?, ?, ?, ?, ?, 'cafe', 't', 't', ?, ?)`,
  ).run(id, `Shop ${id}`, `shop ${id}`, lat, lng, encodeGeohash(lat, lng, 9), country, extra.retired ? '2026-11' : null);
  if (!extra.untyped) db.prepare("INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES (?, 'cafe', 0)").run(id);
  if (extra.hidden) {
    db.prepare("INSERT INTO poi_source_correction (source, source_id, visible, review_note) VALUES ('overture', ?, 0, 'test')").run(id);
  }
}

function curated(db: Db, id: string, lat: number, lng: number, country: string, status = 'active', origin: string | null = null) {
  db.prepare(
    `INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, status, created_at, created_by, updated_at, updated_by, country_code, origin_source)
     VALUES (?, 'manual', ?, ?, ?, ?, ?, 'cafe', ?, 't', 't', 't', 't', ?, ?)`,
  ).run(id, `Ours ${id}`, `ours ${id}`, lat, lng, encodeGeohash(lat, lng, 9), status, country, origin);
}

/** A town around the Amoreiras centre, built by its own Overture build. */
function lisbonTown(db: Db, mappedAt: string, rows = 3200) {
  db.prepare(
    `INSERT INTO place (place_id, country_code, name, status, build_id, mapped_at, min_lat, max_lat, min_lng, max_lng)
     VALUES ('osm-relation-1', 'PT', 'Lisboa', 'mapped', 'b1', ?, 38.69, 38.80, -9.23, -9.09)`,
  ).run(mappedAt);
  db.prepare(
    `INSERT INTO build_log (build_id, place_id, started_at, finished_at, status, rows_loaded, pipeline_version, source)
     VALUES ('b1', 'osm-relation-1', ?, ?, 'ready', ?, 'v', 'overture_places')`,
  ).run(mappedAt, mappedAt, rows);
}

/** `count` distinct shops inside the centre's outline. */
function shopsInCentre(db: Db, count: number) {
  for (let i = 0; i < count; i++) overture(db, `m${i}`, CLAT + i * 1e-6, CLNG + i * 1e-6, 'PT');
}

function envFor(db: Db, extra: Partial<Env> = {}) {
  return {
    API_KEY: 'x', ACCESS_TEAM_DOMAIN: 'brushaway.cloudflareaccess.com', ACCESS_REVIEW_AUD: 'review-audience',
    MANUAL_POI_ADMIN_EMAILS: 'owner@brushaway.app', BUILD_TRIGGER_SECRET: 'internal', REGISTRY_DB: d1Binding(db),
    ...extra,
  } as unknown as Env;
}

async function admin(env: Env, path: string, init: RequestInit = {}, email?: string) {
  return worker.fetch(new Request(`https://brushaway.app/places-admin/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'Cf-Access-Jwt-Assertion': await assertion(email) },
  }), env);
}

async function summary(env: Env) {
  const response = await admin(env, '/summary');
  expect(response.status).toBe(200);
  return response.json() as Promise<any>;
}

function internal(env: Env, path: string, body: unknown) {
  return worker.fetch(new Request(`https://poi-api.brushaway.app${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Build-Secret': 'internal' },
    body: JSON.stringify(body),
  }), env);
}

beforeEach(async () => {
  const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(
    new Response(JSON.stringify({ keys: [{ ...jwk, kid: 'k', kty: 'RSA', alg: 'RS256' }] })),
  )));
});
afterEach(() => vi.unstubAllGlobals());

describe('KAN-610 access', () => {
  it('refuses a request without the Cloudflare login', async () => {
    const response = await worker.fetch(new Request('https://brushaway.app/places-admin/api/summary'), envFor(registry()));
    expect(response.status).toBe(403);
  });

  it('refuses a signed-in email that is not on the admin list', async () => {
    expect((await admin(envFor(registry()), '/summary', {}, 'someone@example.com')).status).toBe(403);
  });

  it('refuses the changes too without the login', async () => {
    const db = registry();
    const response = await worker.fetch(new Request('https://brushaway.app/places-admin/api/towns/osm-relation-1/seen', { method: 'POST' }), envFor(db));
    expect(response.status).toBe(403);
    expect(db.prepare("SELECT value FROM admin_setting WHERE key = 'towns_seen_at'").get()).toEqual({ value: SEEN });
  });

  it('answers the signed-in admin', async () => {
    expect((await admin(envFor(registry()), '/summary')).status).toBe(200);
  });
});

describe('KAN-610 counts', () => {
  it('counts what the registry serves, by country, split into Overture and ours', async () => {
    const db = registry();
    overture(db, 'o1', 38.7, -9.1, 'PT');
    overture(db, 'o2', 38.7, -9.1, 'PT');
    overture(db, 'o3', 38.7, -9.1, 'PT', { retired: true });
    overture(db, 'o4', 38.7, -9.1, 'PT', { hidden: true });
    overture(db, 'o5', 38.7, -9.1, 'PT', { untyped: true });
    overture(db, 'e1', 40.4, -3.7, 'ES');
    curated(db, 'c1', 38.7, -9.1, 'PT');
    curated(db, 'c2', 38.7, -9.1, 'PT', 'removed');
    curated(db, 'multibanco:1', 38.7, -9.1, 'PT');
    db.prepare(
      `INSERT INTO multibanco_poi (source_id, name, dedupe_name, lat, lng, geohash, primary_poi_type, address, source_url, raw_payload_json, fetched_at, imported_at, updated_at)
       VALUES ('mb1', 'Multibanco', 'multibanco', 38.7, -9.1, ?, 'atm', 'Rua', 'u', '{}', 't', 't', 't')`,
    ).run(encodeGeohash(38.7, -9.1, 9));

    const data = await summary(envFor(db));
    const pt = data.countries.find((c: any) => c.code === 'PT');
    const es = data.countries.find((c: any) => c.code === 'ES');
    expect(pt).toMatchObject({ overture: 2, ours: 2, places: 4 });
    expect(es).toMatchObject({ overture: 1, ours: 0, places: 1 });
    expect(data.totals.places).toBe(5);
    expect(data.totals.countries).toBe(2);
  });

  it('shows each country as done or not from country.completed_at', async () => {
    const data = await summary(envFor(registry()));
    expect(data.countries.find((c: any) => c.code === 'PT').doneAt).toBe('2026-12-13T00:00:00.000Z');
    expect(data.countries.find((c: any) => c.code === 'ES').doneAt).toBeNull();
  });

  it('reads a town left half-made in a done country as its country build, and one elsewhere as building', async () => {
    const db = registry();
    db.exec(`INSERT INTO place (place_id, country_code, name, status, request_count) VALUES
             ('osm-relation-3', 'PT', 'Nordestinho', 'mapping', 0),
             ('osm-relation-4', 'ES', 'Soria', 'mapping', 1)`);
    const towns = (await summary(envFor(db))).towns;
    expect(towns.find((t: any) => t.name === 'Nordestinho').steps).toMatchObject({ state: 'ready', label: 'Country build' });
    expect(towns.find((t: any) => t.name === 'Soria').steps).toMatchObject({ state: 'building', label: 'Building' });
  });

  it('gives Google calls this month, in all and by town', async () => {
    const db = registry();
    lisbonTown(db, '2026-11-01T00:00:00.000Z');
    const usage = vi.fn(async () => ({ month: '2026-12', calls: 1236, townsToday: 2, byTown: { 'osm-relation-1': 14 } }));
    const env = envFor(db, { TOWN_PLACES: { getByName: () => ({ usage }) } } as unknown as Partial<Env>);
    const data = await summary(env);
    expect(data.totals.google).toMatchObject({ calls: 1236, monthlyCap: 4500, townsToday: 2, dailyTownCap: 10 });
    expect(data.towns[0].googleCalls).toBe(14);
  });
});

describe('KAN-610 needs you', () => {
  it('shows a new town with its big shopping centre, by name', async () => {
    const db = registry();
    lisbonTown(db, '2026-12-13T22:00:00.000Z');
    shopsInCentre(db, 21);
    const data = await summary(envFor(db));
    expect(data.needsYou.newTowns).toHaveLength(1);
    expect(data.needsYou.newTowns[0]).toMatchObject({ name: 'Lisboa', places: 3200 });
    expect(data.needsYou.newTowns[0].centres).toEqual([{ id: AMOREIRAS.id, name: AMOREIRAS.name, places: 21 }]);
  });

  it('leaves out a centre under the number, and takes the number the owner set', async () => {
    const db = registry();
    lisbonTown(db, '2026-12-13T22:00:00.000Z');
    shopsInCentre(db, 12);
    const env = envFor(db);
    expect((await summary(env)).needsYou.newTowns[0].centres).toEqual([]);
    expect((await admin(env, '/big-centre-min', { method: 'POST', body: JSON.stringify({ value: 10 }) })).status).toBe(200);
    expect((await summary(env)).needsYou.newTowns[0].centres).toHaveLength(1);
    expect((await admin(env, '/big-centre-min', { method: 'POST', body: JSON.stringify({ value: 0 }) })).status).toBe(400);
  });

  it('drops a centre the owner marked done, and one whose store list was added', async () => {
    const db = registry();
    lisbonTown(db, '2026-12-13T22:00:00.000Z');
    shopsInCentre(db, 21);
    const env = envFor(db);
    expect((await admin(env, `/centres/${AMOREIRAS.id}/done`, { method: 'POST' })).status).toBe(200);
    expect((await summary(env)).needsYou.newTowns[0].centres).toEqual([]);
    expect((await admin(env, '/centres/no-such-centre/done', { method: 'POST' })).status).toBe(404);

    db.exec('DELETE FROM centre_review');
    curated(db, 'list1', CLAT, CLNG, 'PT', 'active', 'operator_list');
    expect((await summary(env)).needsYou.newTowns[0].centres).toEqual([]);
  });

  it('keeps older towns out, and removes one new town at a time', async () => {
    const db = registry();
    lisbonTown(db, '2026-11-01T00:00:00.000Z');
    const env = envFor(db);
    expect((await summary(env)).needsYou.newTowns).toEqual([]);
    db.exec("UPDATE place SET mapped_at = '2026-12-13T22:00:00.000Z'");
    expect((await summary(env)).needsYou.newTowns).toHaveLength(1);
    expect((await admin(env, '/towns/osm-relation-1/seen', { method: 'POST' })).status).toBe(200);
    expect((await summary(env)).needsYou.newTowns).toEqual([]);
    expect((await admin(env, '/towns/no-such-town/seen', { method: 'POST' })).status).toBe(404);
  });

  it('does not let a town with an open centre be removed (KAN-618)', async () => {
    const db = registry();
    lisbonTown(db, '2026-12-13T22:00:00.000Z');
    shopsInCentre(db, 21);
    const env = envFor(db);
    expect((await admin(env, '/towns/osm-relation-1/seen', { method: 'POST' })).status).toBe(409);
    const data = await summary(env);
    expect(data.needsYou.newTowns).toHaveLength(1);
    expect(data.towns[0].centres).toHaveLength(1);
  });

  it('lists a town whose build stopped, with its step, until it builds', async () => {
    const db = registry();
    db.exec("INSERT INTO place (place_id, country_code, name, status) VALUES ('osm-relation-2', 'ES', 'Burgos', 'mapping')");
    const env = envFor(db);
    await internal(env, '/internal/place-failed', { cityId: 'osm-relation-2', stage: 'overture_extract_5km', error: 'TimeoutError' });
    const stopped = (await summary(env)).needsYou.stopped;
    expect(stopped).toHaveLength(1);
    expect(stopped[0]).toMatchObject({ name: 'Burgos' });
    expect(stopped[0].steps).toMatchObject({ state: 'stopped', label: 'Overture', stoppedAt: 'overture_extract_5km', error: 'TimeoutError' });
  });
});

describe('KAN-610 emails', () => {
  function mailer() {
    const send = vi.fn(async () => ({}));
    return { send, extra: { EMAIL: { send }, OWNER_EMAIL: 'owner@example.com' } as unknown as Partial<Env> };
  }

  function buildingTown(db: Db) {
    db.exec(`INSERT INTO place (place_id, country_code, name, status, min_lat, max_lat, min_lng, max_lng)
             VALUES ('osm-relation-1', 'PT', 'Lisboa', 'mapping', 38.69, 38.80, -9.23, -9.09)`);
    db.exec(`INSERT INTO build_log (build_id, place_id, started_at, status, pipeline_version, source)
             VALUES ('b1', 'osm-relation-1', 't', 'building', 'v', 'overture_places')`);
  }

  it('sends one email when a town is ready, with its places and big centres, and none on a retry', async () => {
    const db = registry();
    buildingTown(db);
    shopsInCentre(db, 21);
    const { send, extra } = mailer();
    const env = envFor(db, extra);
    const ready = { cityId: 'osm-relation-1', buildId: 'b1', rowsLoaded: 3200, status: 'ready' };
    expect((await internal(env, '/internal/build-complete', ready)).status).toBe(200);
    await internal(env, '/internal/build-complete', ready);
    expect(send).toHaveBeenCalledTimes(1);
    const message = (send.mock.calls[0] as unknown[])[0] as { to: string; subject: string; text: string };
    expect(message.to).toBe('owner@example.com');
    expect(message.subject).toBe('Lisboa is ready');
    expect(message.text).toContain('Places: 3200.');
    expect(message.text).toContain(`${AMOREIRAS.name} (21)`);
    expect(message.text).toContain('https://brushaway.app/places-admin');
    const html = (message as unknown as { html: string }).html;
    expect(html).toContain('<div style="font-size:26px;font-weight:600;line-height:1.2">Lisboa is ready</div>');
    expect(html).toContain('https://brushaway.app/brand/brush-icon.png');
    expect(html).toContain('https://brushaway.app/brand/email-stroke.png');
    expect(html).toContain('Not completed: 1 shopping centre needs its store list.');
    expect(html).toContain(`${AMOREIRAS.name} (21)`);
    expect(html).toContain('>Open your places page</a>');
  });

  it('says none were found, with the country by name and the places with a separator', async () => {
    const db = registry();
    buildingTown(db);
    db.exec("INSERT INTO country (country_code, name, status) VALUES ('PT', 'Portugal', 'mapped')");
    const { send, extra } = mailer();
    await internal(envFor(db, extra), '/internal/build-complete', { cityId: 'osm-relation-1', buildId: 'b1', rowsLoaded: 15610, status: 'ready' });
    const html = ((send.mock.calls[0] as unknown[])[0] as { html: string }).html;
    expect(html).toContain('>Portugal<');
    expect(html).toContain('>15,610<');
    expect(html).toContain('>None found<');
    expect(html).toContain('People there now see our own places.');
  });

  it('never puts a name from outside into the HTML as markup', async () => {
    const db = registry();
    buildingTown(db);
    db.exec(`UPDATE place SET name = '<img src=x onerror=alert(1)>' WHERE place_id = 'osm-relation-1'`);
    const { send, extra } = mailer();
    await internal(envFor(db, extra), '/internal/place-failed', { cityId: 'osm-relation-1', stage: 'promote_town', error: 'x' });
    const html = ((send.mock.calls[0] as unknown[])[0] as { html: string }).html;
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('sends one email when a build fails, naming the town and the step', async () => {
    const db = registry();
    buildingTown(db);
    const { send, extra } = mailer();
    const env = envFor(db, extra);
    const failed = { cityId: 'osm-relation-1', stage: 'promote_town', error: 'D1Error' };
    await internal(env, '/internal/place-failed', failed);
    await internal(env, '/internal/place-failed', failed);
    expect(send).toHaveBeenCalledTimes(1);
    const message = (send.mock.calls[0] as unknown[])[0] as { subject: string; text: string };
    expect(message.subject).toBe('Lisboa stopped at Overture');
    expect(message.text).toContain('promote_town');
    const html = (message as unknown as { html: string }).html;
    expect(html).toContain('The town is not ready yet.');
    expect(html).toContain('Overture (promote_town)');
  });

  it('tells the owner a failed step leaves the town ready and is tried again', async () => {
    const db = registry();
    buildingTown(db);
    db.exec("UPDATE place SET status = 'mapped' WHERE place_id = 'osm-relation-1'");
    const { send, extra } = mailer();
    await internal(envFor(db, extra), '/internal/place-failed', { cityId: 'osm-relation-1', stage: 'step_cafes_bakeries', error: 'x' });
    const html = ((send.mock.calls[0] as unknown[])[0] as { html: string }).html;
    expect(html).toContain('The town stays ready. I will try the step again by myself.');
  });

  describe('KAN-609 the steps publish a new version of the town', () => {
    function stepsEnv(db: Db) {
      const deleted: string[] = [];
      const { send, extra } = mailer();
      const env = envFor(db, { ...extra, POI_EXPORTS: { delete: async (key: string) => { deleted.push(key); } } } as never);
      return { env, deleted, send };
    }
    const owed = (db: Db) => db.prepare("SELECT 1 AS owed FROM town_event WHERE event_id = 'steps-owed:osm-relation-1'").get();
    const pointer = (db: Db) => db.prepare("SELECT build_id FROM place WHERE place_id = 'osm-relation-1'").get();

    it('owes the steps from the moment the town is ready, then moves the town to their export', async () => {
      const db = registry();
      buildingTown(db);
      const { env, deleted, send } = stepsEnv(db);
      await internal(env, '/internal/build-complete', { cityId: 'osm-relation-1', buildId: 'b1', rowsLoaded: 10, status: 'ready' });
      expect(owed(db)).toEqual({ owed: 1 });
      db.exec(`INSERT INTO build_log (build_id, place_id, started_at, status, pipeline_version, source)
               VALUES ('b2', 'osm-relation-1', 't', 'building', 'v', 'overture_places')`);
      const res = await internal(env, '/internal/build-complete',
        { cityId: 'osm-relation-1', buildId: 'b2', basedOn: 'b1', stepsDone: true, rowsLoaded: 12, status: 'ready' });
      expect(await res.json()).toEqual({ ok: true });
      expect(pointer(db)).toEqual({ build_id: 'b2' });
      expect(owed(db)).toBeUndefined();
      expect(deleted).toEqual(['exports/osm-relation-1/b1.sqlite']);
      expect(send).toHaveBeenCalledTimes(1);   // ready once, not again for the steps
    });

    it('never moves the town back from a newer build', async () => {
      const db = registry();
      buildingTown(db);
      const { env, deleted } = stepsEnv(db);
      await internal(env, '/internal/build-complete', { cityId: 'osm-relation-1', buildId: 'b1', rowsLoaded: 10, status: 'ready' });
      db.exec("UPDATE place SET build_id = 'b3' WHERE place_id = 'osm-relation-1'");
      const res = await internal(env, '/internal/build-complete',
        { cityId: 'osm-relation-1', buildId: 'b2', basedOn: 'b1', stepsDone: true, rowsLoaded: 12, status: 'ready' });
      expect(await res.json()).toEqual({ ok: true, superseded: true });
      expect(pointer(db)).toEqual({ build_id: 'b3' });
      expect(deleted).toEqual(['exports/osm-relation-1/b2.sqlite']);
      expect(owed(db)).toEqual({ owed: 1 });   // run again on b3
    });
  });

  it('clears the stopped step when the town builds', async () => {
    const db = registry();
    buildingTown(db);
    const env = envFor(db, mailer().extra);
    await internal(env, '/internal/place-failed', { cityId: 'osm-relation-1', stage: 'export' });
    await internal(env, '/internal/build-complete', { cityId: 'osm-relation-1', buildId: 'b1', rowsLoaded: 10, status: 'ready' });
    expect(db.prepare("SELECT last_failed_at FROM place WHERE place_id = 'osm-relation-1'").get()).toEqual({ last_failed_at: null });
  });

  it('sends nothing for a place built with its country, nor for reading the page', async () => {
    const db = registry();
    db.exec("INSERT INTO place (place_id, country_code, name, status) VALUES ('p1', 'PT', 'Odivelas', 'mapping')");
    db.exec(`INSERT INTO build_log (build_id, place_id, started_at, status, pipeline_version, source)
             VALUES ('f1', 'p1', 't', 'building', 'v', 'foursquare_os_places')`);
    const { send, extra } = mailer();
    const env = envFor(db, extra);
    await internal(env, '/internal/build-complete', { cityId: 'p1', buildId: 'f1', rowsLoaded: 10, status: 'ready' });
    await summary(env);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('KAN-610 step names', () => {
  it('puts every stage of the Overture build under the Overture step', () => {
    for (const stage of ['resolve_place_bounds', 'overture_release', 'overture_extract_500m', 'promote_town', 'export', 'build_complete_callback']) {
      expect(stepLabel(stage)).toBe('Overture');
    }
    expect(stepLabel('osm_cafes')).toBe('osm_cafes');
  });
});

describe('KAN-609 town steps on the places page', () => {
  const row = {
    place_id: 'osm-relation-1', name: 'Almagro', country_code: 'ES', status: 'mapped', mapped_at: '2026-12-15T10:00:00Z',
    last_failure_stage: null, last_failure_error: null, last_failed_at: null, rows_loaded: 2627, source: 'overture_places',
  };
  const done = new Map([
    ['cafes_bakeries', { at: '2026-12-15T09:00:00Z', note: null }],
    ['atms_banks', { at: '2026-12-15T09:01:00Z', note: null }],
  ]);

  it('names the step a town stopped at and the last one that finished', () => {
    expect(stepLabel('step_atms_banks')).toBe('ATMs and banks');
    const stopped = townFrom({ ...row, status: 'none', mapped_at: null, last_failure_stage: 'step_landmarks', last_failed_at: '2026-12-15T09:02:00Z' } as never, 0, done);
    expect(stopped.steps.label).toBe('3 of 8 · Landmarks');
    expect(townFrom({ ...row, status: 'mapping', mapped_at: null } as never, 0, done).steps.label).toBe('2 of 8 · ATMs and banks');
    const ready = townFrom(row as never, 0, done);
    expect(ready.steps.label).toBe('Ready');
    expect(ready.steps.finished.map(s => s.name)).toEqual(['Cafés and bakeries', 'ATMs and banks']);
  });

  it('adds a new town\'s shopping centre outlines to the page, not to the app\'s list', async () => {
    const db = registry();
    db.prepare('INSERT INTO town_venue (venue_id, place_id, name, osm, lat, lng, rings_json) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('osm-way-9', 'osm-relation-1', 'El Centro', 'way/9', 38.9, -3.7, '[[[38.9,-3.7],[38.9,-3.6],[39,-3.6],[38.9,-3.7]]]');
    const ids = (await pageVenues(d1Binding(db))).map(v => v.id);
    expect(ids).toContain('osm-way-9');
    expect(listVenues().map(v => v.id)).not.toContain('osm-way-9');
  });
});

describe('KAN-609 a stopped town', () => {
  it('waits an hour before a search starts its build again', async () => {
    const db = registry();
    db.prepare("INSERT INTO place (place_id, country_code, name, status, last_failed_at) VALUES ('osm-relation-7', 'ES', 'Almagro', 'none', ?)")
      .run(new Date().toISOString());
    const env = envFor(db);
    const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext;
    env.NOMINATIM_RESOLVER = { getByName: () => ({ resolve: async () => ({ placeId: 'osm-relation-7', placeKind: 'town', name: 'Almagro', countryCode: 'ES' }) }) } as never;
    await worker.fetch(new Request('https://x.test/coverage/request', {
      method: 'POST', headers: { 'X-Api-Key': env.API_KEY }, body: JSON.stringify({ lat: 38.88, lng: -3.71 }),
    }), env, ctx);
    expect(db.prepare("SELECT status FROM place WHERE place_id = 'osm-relation-7'").get()).toEqual({ status: 'none' });
  });
});

describe('KAN-609 a search inside an imported area', () => {
  async function search(db: Db) {
    const waiting: Promise<unknown>[] = [];
    db.exec(readFileSync(join(__dirname, '..', '..', 'type_relation_schema.sql'), 'utf8'));
    const env = envFor(db);
    env.AREA_IMPORT = 'on';
    env.NOMINATIM_RESOLVER = { getByName: () => ({ resolve: async () => ({ placeId: 'osm-relation-8', placeKind: 'town', name: 'Daimiel', countryCode: 'ES', countryName: 'Spain' }) }) } as never;
    const ctx = { waitUntil: (p: Promise<unknown>) => { waiting.push(p); }, passThroughOnException: () => {} } as unknown as ExecutionContext;
    const res = await worker.fetch(new Request('https://x.test/poi/nearby', {
      method: 'POST', headers: { 'X-Api-Key': env.API_KEY },
      body: JSON.stringify({ lat: 39.07, lng: -3.61, radius: 500, requests: [{ key: 'cafe', type: 'cafe' }], limitPerRequest: 5 }),
    }), env, ctx);
    await Promise.all(waiting);
    expect(res.status).toBe(200);
    return db.prepare("SELECT status FROM place WHERE place_id = 'osm-relation-8'").get();
  }

  it('starts that town without the app asking', async () => {
    const db = registry();
    db.exec(`INSERT INTO area_import (scope_key, country_code, place_id, status, min_lat, max_lat, min_lng, max_lng, updated_at)
             VALUES ('ES', 'ES', 'osm-relation-1', 'done', 36, 44, -10, 4, 't')`);
    expect(await search(db)).toEqual({ status: 'mapping' });
  });

  it('starts nothing from an import that stopped (the database is full)', async () => {
    const db = registry();
    db.exec(`INSERT INTO area_import (scope_key, country_code, place_id, status, min_lat, max_lat, min_lng, max_lng, updated_at)
             VALUES ('ES', 'ES', 'osm-relation-1', 'stopped', 36, 44, -10, 4, 't')`);
    expect(await search(db)).toBeUndefined();
  });

  it('does nothing outside an imported area', async () => {
    expect(await search(registry())).toBeUndefined();
  });
});
