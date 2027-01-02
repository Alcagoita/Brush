import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** KAN-681 — the Dev Worker shares PROD's places database, so it may only look places up. */
const { mockVerify, mockStart } = vi.hoisted(() => ({ mockVerify: vi.fn(), mockStart: vi.fn() }));
vi.mock('../firebaseAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../firebaseAuth')>();
  return { ...actual, verifyFirebaseIdToken: mockVerify };
});
vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: mockStart }),
  Container: class {},
}));

import worker, { type Env } from '../index';

const API_KEY = 'dev-key';
const BUILD_SECRET = 'build-secret';
let statements: string[];

/** An empty database that notes every statement it is given. */
function database() {
  const answers = { first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) };
  return {
    prepare: (sql: string) => { statements.push(sql); return { ...answers, bind: () => answers }; },
    batch: async () => [],
  } as unknown as D1Database;
}

/** Everything is bound, even what the real Dev Worker lacks: the guard must hold by itself. */
function devEnv(overrides: Partial<Env> = {}): Env {
  return {
    LOOKUP_ONLY: 'on',
    REGISTRY_DB: database(),
    POI_EXPORTS: { get: async () => null, head: async () => null } as unknown as R2Bucket,
    API_KEY,
    BUILD_TRIGGER_SECRET: BUILD_SECRET,
    FIREBASE_PROJECT_ID: 'brush-away-dev',
    AREA_IMPORT: 'on',
    EXTRACTION_CONTAINER: {} as Env['EXTRACTION_CONTAINER'],
    ...overrides,
  } as Env;
}

const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = { 'X-Api-Key': API_KEY }) =>
  new Request(`https://poi-api-dev.brushaway.app${path}`, {
    method,
    headers: { 'X-Build-Secret': BUILD_SECRET, 'Content-Type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const writes = () => statements.filter(sql => !/^\s*(SELECT|WITH)\b/i.test(sql));

beforeEach(() => {
  statements = [];
  mockStart.mockReset();
  mockVerify.mockReset();
  mockVerify.mockImplementation(async (_token: string, project: string) => (project === 'brush-away-dev' ? 'uid-dev' : null));
});

describe('what is refused on the Dev Worker', () => {
  it.each([
    ['POST', '/internal/build-complete'],
    ['POST', '/internal/place/ensure'],
    ['POST', '/internal/overture-country/queue'],
    ['POST', '/internal/country/queue'],
    ['POST', '/internal/landmark-cleanup/start'],
    ['GET', '/internal/r2/list'],
    ['POST', '/manual-poi/submissions'],
    ['POST', '/manual-poi/removals'],
    ['GET', '/manual-poi/admin/submissions'],
    ['GET', '/manual-poi/review/api/submissions'],
    ['POST', '/a-route-nobody-allowed-yet'],
    ['POST', '/poi/nearby/../../internal/country/queue'],
    ['POST', '//internal/country/queue'],
  ])('%s %s, with every key right', async (method, path) => {
    const response = await worker.fetch(call(method, path, method === 'POST' ? { countryCode: 'PT' } : undefined), devEnv());
    expect(response.status).toBe(403);
    expect(statements).toEqual([]);
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('a sign-in from PROD', async () => {
    mockVerify.mockImplementation(async (_token: string, project: string) => (project === 'brush-away' ? 'uid-prod' : null));
    const response = await worker.fetch(
      call('GET', '/coverage?lat=38.7&lng=-9.1', undefined, { Authorization: 'Bearer prod.token' }), devEnv(),
    );
    expect(response.status).toBe(401);
  });

  it('the 5-minute job, even if a cron were set', async () => {
    await worker.scheduled({} as ScheduledController, devEnv(), {} as ExecutionContext);
    expect(statements).toEqual([]);
  });
});

describe('what the Dev Worker answers', () => {
  const callers: Array<[string, Record<string, string>]> = [
    ['a Dev sign-in', { Authorization: 'Bearer dev.token' }],
    ['the Dev functions, without their mark', { 'X-Api-Key': API_KEY }],
  ];

  it.each(callers)('a search, starting no build, from %s', async (_who, headers) => {
    const waitUntil = vi.fn();
    const body = { lat: 48.8, lng: 2.3, radius: 200, requests: [{ key: 'cafe', type: 'cafe' }], limitPerRequest: 20 };
    const response = await worker.fetch(call('POST', '/poi/nearby', body, headers), devEnv(), { waitUntil } as unknown as ExecutionContext);
    expect(response.status).toBe(200);
    expect(waitUntil).not.toHaveBeenCalled();
    expect(writes()).toEqual([]);
  });

  it.each(callers)('a town we do not hold, with no demand noted and no Google call, from %s', async (_who, headers) => {
    const resolve = vi.fn();
    const forTypes = vi.fn();
    const response = await worker.fetch(
      call('POST', '/coverage/request', { lat: 48.8, lng: 2.3, types: ['cafe'], phone: '9774d56d682e549c' }, headers),
      devEnv({
        NOMINATIM_RESOLVER: { getByName: () => ({ resolve }) } as unknown as Env['NOMINATIM_RESOLVER'],
        TOWN_PLACES: { getByName: () => ({ forTypes }) } as unknown as Env['TOWN_PLACES'],
      }),
    );
    expect(await response.json()).toEqual({ coverageStatus: 'none', placeId: null });
    expect(resolve).not.toHaveBeenCalled();
    expect(forTypes).not.toHaveBeenCalled();
    expect(mockStart).not.toHaveBeenCalled();
    expect(writes()).toEqual([]);
  });

  it.each([
    ['GET', '/poi/name-languages?countryCode=PT', undefined, 200],
    ['GET', '/poi/type-order?lat=38.7&lng=-9.1', undefined, 200],
    ['POST', '/poi/area', {}, 400],
    ['POST', '/poi/areas', {}, 400],
    ['GET', '/venues', undefined, 200],
    ['GET', '/venues/no-such-centre/units', undefined, 404],
    ['POST', '/malls/known', {}, 400],
    ['GET', '/coverage?lat=38.7&lng=-9.1', undefined, 200],
    ['GET', '/export/osm%3Arelation%3A1', undefined, 404],
  ])('%s %s reaches its own route', async (method, path, body, status) => {
    const response = await worker.fetch(call(method, path, body), devEnv());
    expect(response.status).toBe(status);
    expect(writes()).toEqual([]);
  });
});

describe('wrangler.jsonc', () => {
  const file = join(dirname(fileURLToPath(import.meta.url)), '../../wrangler.jsonc');
  const { config } = ts.parseConfigFileTextToJson(file, readFileSync(file, 'utf8'));
  const { dev } = config.env;

  it('Dev only looks places up, on PROD\'s own places, with no jobs or Google places', () => {
    expect(dev.name).toBe('brush-poi-backend-dev');
    expect(dev.vars).toEqual({ FIREBASE_PROJECT_ID: 'brush-away-dev', LOOKUP_ONLY: 'on', SEARCH_PROVIDER: 'locationiq',
      PICTURE_CALLS_A_DAY: '14', PICTURES_A_DAY: '10' });
    expect(dev.triggers.crons).toEqual([]);
    expect(dev.durable_objects.bindings).toEqual([
      { name: 'PLACE_SEARCH', class_name: 'PlaceSearch' }, { name: 'PAINTING_BUDGET', class_name: 'PaintingBudget' },
    ]);
    expect(dev.migrations).toEqual([
      { tag: 'dev-search-v1', new_sqlite_classes: ['PlaceSearch'] },
      { tag: 'dev-painting-v1', new_sqlite_classes: ['PaintingBudget'] },
    ]);
    expect(dev.d1_databases).toEqual(config.d1_databases);
    const limits = (env: { ratelimits: Array<{ namespace_id: string }> }) => env.ratelimits.map(limit => limit.namespace_id);
    expect(limits(dev).filter(id => limits(config).includes(id))).toEqual([]);
  });

  it('PROD is not limited to lookups', () => {
    expect(config.name).toBe('brush-poi-backend');
    expect(config.vars.LOOKUP_ONLY).toBeUndefined();
    expect(config.triggers.crons).toEqual(['*/5 * * * *']);
  });
});
