import { afterEach, describe, expect, it, vi } from 'vitest';

import { d1Binding, schemaDb } from './d1TestDb';
vi.mock('@cloudflare/containers', () => ({ getContainer: () => ({ start: vi.fn() }), Container: class {} }));

import worker, { type Env } from '../index';
import { encodeGeohash } from '../geohash';

/** KAN-568. A community place approved one at a time takes its area from the cell it sits in. */

const keys = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
) as CryptoKeyPair;
const b64 = (value: ArrayBuffer | string) => Buffer.from(value as string).toString('base64url');

async function assertion() {
  const now = Math.floor(Date.now() / 1_000);
  const input = [
    b64(JSON.stringify({ alg: 'RS256', kid: 'k' })),
    b64(JSON.stringify({ aud: ['review-audience'], email: 'reviewer@brushaway.app', exp: now + 600, nbf: now - 10 })),
  ].join('.');
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(input));
  return `${input}.${Buffer.from(signature).toString('base64url')}`;
}

const CTX = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const BELEM = { lat: 38.6979, lng: -9.2062 };

async function approve(lat: number, lng: number, withCell: boolean, name = 'Padaria Nova', poiType = 'bakery', country = 'PT') {
  const db = schemaDb();
  if (withCell) {
    db.prepare("INSERT INTO area (area_id, name, level, lat, lng, country_code, source_release) VALUES ('belem', 'Belém', 'locality', 38.7, -9.21, ?, 'r')").run(country);
    db.prepare('INSERT INTO area_cell (cell, area_id) VALUES (?, ?)').run(encodeGeohash(BELEM.lat, BELEM.lng, 6), 'belem');
  }
  db.prepare(
    `INSERT INTO manual_poi_submission (submission_id, idempotency_key, name, dedupe_name, lat, lng, poi_type, attributes_json, ip_hash, status, submitted_at)
     VALUES ('s1', 'k1', ?, ?, ?, ?, ?, '[]', 'h', 'pending', '2026-12-05T00:00:00.000Z')`,
  ).run(name, name.toLowerCase(), lat, lng, poiType);
  const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(
    new Response(JSON.stringify({ keys: [{ ...jwk, kid: 'k', kty: 'RSA', alg: 'RS256' }] })),
  )));
  const env = {
    API_KEY: 'x', ACCESS_TEAM_DOMAIN: 'brushaway.cloudflareaccess.com', ACCESS_REVIEW_AUD: 'review-audience',
    MANUAL_POI_ADMIN_EMAILS: 'reviewer@brushaway.app', REGISTRY_DB: d1Binding(db),
  } as unknown as Env;
  const response = await worker.fetch(new Request('https://brushaway.app/manual-poi/review/api/submissions/s1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Cf-Access-Jwt-Assertion': await assertion() },
    body: JSON.stringify({ action: 'approve' }),
  }), env, CTX);
  const row = db.prepare("SELECT area_id, brand FROM curated_poi WHERE source = 'community'").get() as { area_id: string | null; brand: string | null } | undefined;
  return { status: response.status, row };
}

describe('KAN-568 area on an approved community place', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('takes the area of the geohash-6 cell it sits in', async () => {
    const { status, row } = await approve(BELEM.lat, BELEM.lng, true);
    expect(status).toBe(200);
    expect(row?.area_id).toBe('belem');
  });

  it('is left without an area when the cell is not known', async () => {
    const { status, row } = await approve(41.15, -8.61, true);
    expect(status).toBe(200);
    expect(row).toBeDefined();
    expect(row?.area_id).toBeNull();
  });
});

describe('KAN-553 a retired name on an approved community place', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('takes the brand it trades as now, in Portugal', async () => {
    const { row } = await approve(BELEM.lat, BELEM.lng, true, 'BES Belém', 'bank');
    expect(row?.brand).toBe('Novo Banco');
  });

  it('takes no brand from that name in another country, or with no known area', async () => {
    expect((await approve(BELEM.lat, BELEM.lng, true, 'BES Belém', 'bank', 'ES')).row?.brand).toBeNull();
    expect((await approve(BELEM.lat, BELEM.lng, false, 'BES Belém', 'bank')).row?.brand).toBeNull();
  });
});
