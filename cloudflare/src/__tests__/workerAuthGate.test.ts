import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * KAN-367 — the request-level half of direct Firebase auth: which
 * credentials get past the gate, and that rate limiting is keyed on the
 * VERIFIED uid rather than anything the client asserts. Token verification
 * itself is covered end-to-end (real RS256 signatures) in
 * firebaseAuth.test.ts; it is mocked here so these tests stay about routing.
 */
const { mockVerify } = vi.hoisted(() => ({ mockVerify: vi.fn() }));
vi.mock('../firebaseAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../firebaseAuth')>();
  return { ...actual, verifyFirebaseIdToken: mockVerify };
});
vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: vi.fn() }),
  Container: class {},
}));

import worker, { type Env } from '../index';

const API_KEY = 'test-api-key';

/** Minimal D1 stand-in: /coverage issues one findPlace query and reads first(). */
function fakeDb() {
  return {
    prepare: () => ({
      bind: () => ({
        first: async () => null,
        all: async () => ({ results: [] }),
        run: async () => ({}),
      }),
      first: async () => null,
      all: async () => ({ results: [] }),
      run: async () => ({}),
    }),
  } as unknown as D1Database;
}

let limitCalls: Array<{ key: string }>;
let limitAllows: boolean;

function makeEnv(overrides: Partial<Env> = {}): Env {
  limitCalls = [];
  const limiter = {
    limit: async (options: { key: string }) => {
      limitCalls.push(options);
      return { success: limitAllows };
    },
  };
  return {
    REGISTRY_DB: fakeDb(),
    POI_EXPORTS: {} as R2Bucket,
    API_KEY,
    FIREBASE_PROJECT_ID: 'brush-away',
    POI_RATE_LIMITER: limiter,
    COVERAGE_REQUEST_RATE_LIMITER: limiter,
    EXTRACTION_CONTAINER: {} as Env['EXTRACTION_CONTAINER'],
    ...overrides,
  } as Env;
}

function coverageRequest(headers: Record<string, string> = {}): Request {
  return new Request('https://poi-api.brushaway.app/coverage?lat=38.7&lng=-9.1', { headers });
}

beforeEach(() => {
  limitAllows = true;
  mockVerify.mockReset();
});

describe('worker auth gate', () => {
  it('rejects an unauthenticated request', async () => {
    const response = await worker.fetch(coverageRequest(), makeEnv());
    expect(response.status).toBe(401);
    expect(mockVerify).not.toHaveBeenCalled();
  });

  it('accepts a verified Firebase ID token', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    const response = await worker.fetch(coverageRequest({ Authorization: 'Bearer good.token' }), makeEnv());
    expect(response.status).toBe(200);
    expect(mockVerify).toHaveBeenCalledWith('good.token', 'brush-away', expect.any(Number), expect.any(Function));
  });

  it('rejects an invalid or expired token with 401', async () => {
    mockVerify.mockResolvedValue(null);
    const response = await worker.fetch(coverageRequest({ Authorization: 'Bearer bad.token' }), makeEnv());
    expect(response.status).toBe(401);
  });

  it('does not fall back to the API key when a bearer token fails verification', async () => {
    mockVerify.mockResolvedValue(null);
    const response = await worker.fetch(
      coverageRequest({ Authorization: 'Bearer bad.token', 'X-Api-Key': API_KEY }),
      makeEnv(),
    );
    expect(response.status).toBe(401);
  });

  it('still accepts the API key, so the Firebase proxy remains a rollback path', async () => {
    const response = await worker.fetch(coverageRequest({ 'X-Api-Key': API_KEY }), makeEnv());
    expect(response.status).toBe(200);
    expect(mockVerify).not.toHaveBeenCalled();
  });

  it('rejects a wrong API key', async () => {
    const response = await worker.fetch(coverageRequest({ 'X-Api-Key': 'nope' }), makeEnv());
    expect(response.status).toBe(401);
  });
});

describe('a sign-in from the test project (KAN-645)', () => {
  const testToken = async (_token: string, project: string) => (project === 'brush-away-dev' ? 'uid-test' : null);
  const headers = { Authorization: 'Bearer test.token', 'Content-Type': 'application/json' };

  it('looks places up, with no App Check token even when it is enforced', async () => {
    mockVerify.mockImplementation(testToken);
    const response = await worker.fetch(
      coverageRequest(headers), makeEnv({ FIREBASE_TEST_PROJECT_ID: 'brush-away-dev', APP_CHECK: 'enforce' }),
    );
    expect(response.status).toBe(200);
    expect(limitCalls).toEqual([{ key: 'uid-test:coverage' }]);
  });

  it('is refused when the Worker names no test project', async () => {
    mockVerify.mockImplementation(testToken);
    expect((await worker.fetch(coverageRequest(headers), makeEnv())).status).toBe(401);
  });

  it.each([
    ['a test sign-in', { Authorization: 'Bearer test.token' }, 0],
    ["the test project's functions", { 'X-Api-Key': API_KEY, 'X-Brush-Lookup-Only': '1' }, 0],
    ['our own key', { 'X-Api-Key': API_KEY }, 1],
  ])('a nearby search in an imported area, from %s', async (_who, auth, starts) => {
    mockVerify.mockImplementation(testToken);
    const waitUntil = vi.fn();
    const response = await worker.fetch(
      new Request('https://poi-api.brushaway.app/poi/nearby', {
        method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' } as Record<string, string>,
        body: JSON.stringify({ lat: 38.7, lng: -9.1, radius: 200, requests: [{ key: 'cafe', type: 'cafe' }], limitPerRequest: 20 }),
      }),
      makeEnv({ FIREBASE_TEST_PROJECT_ID: 'brush-away-dev', AREA_IMPORT: 'on' }),
      { waitUntil } as unknown as ExecutionContext,
    );
    expect(response.status).toBe(200);
    expect(waitUntil).toHaveBeenCalledTimes(starts);
  });

  it('starts no town and asks Google nothing', async () => {
    mockVerify.mockImplementation(testToken);
    const resolve = vi.fn();
    const forTypes = vi.fn();
    const response = await worker.fetch(
      new Request('https://poi-api.brushaway.app/coverage/request', {
        method: 'POST', headers, body: JSON.stringify({ lat: 48.8, lng: 2.3, types: ['cafe'], phone: '9774d56d682e549c' }),
      }),
      makeEnv({
        FIREBASE_TEST_PROJECT_ID: 'brush-away-dev',
        NOMINATIM_RESOLVER: { getByName: () => ({ resolve }) } as unknown as Env['NOMINATIM_RESOLVER'],
        TOWN_PLACES: { getByName: () => ({ forTypes }) } as unknown as Env['TOWN_PLACES'],
      }),
    );
    expect(await response.json()).toEqual({ coverageStatus: 'none', placeId: null });
    expect(resolve).not.toHaveBeenCalled();
    expect(forTypes).not.toHaveBeenCalled();
  });
});

describe('per-uid rate limiting', () => {
  it('keys the limiter on the verified uid, not on request content', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    const request = new Request('https://poi-api.brushaway.app/coverage?lat=38.7&lng=-9.1&uid=uid-spoofed', {
      headers: { Authorization: 'Bearer good.token', 'X-Uid': 'uid-spoofed' },
    });
    await worker.fetch(request, makeEnv());
    expect(limitCalls).toEqual([{ key: 'uid-abc:coverage' }]);
  });

  it('returns 429 once the limiter denies', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    limitAllows = false;
    const response = await worker.fetch(coverageRequest({ Authorization: 'Bearer good.token' }), makeEnv());
    expect(response.status).toBe(429);
  });

  it('uses the tighter coverage-demand limiter for POST /coverage/request', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    limitAllows = false;
    const response = await worker.fetch(
      new Request('https://poi-api.brushaway.app/coverage/request', {
        method: 'POST',
        headers: { Authorization: 'Bearer good.token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 38.7, lng: -9.1 }),
      }),
      makeEnv(),
    );
    expect(response.status).toBe(429);
    expect(limitCalls).toEqual([{ key: 'uid-abc:requestCoverage' }]);
  });

  it('limits POST /poi/nearby before parsing the body', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    limitAllows = false;
    const response = await worker.fetch(
      new Request('https://poi-api.brushaway.app/poi/nearby', {
        method: 'POST',
        headers: { Authorization: 'Bearer good.token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 38.7, lng: -9.1, radius: 1_000, requests: [{ key: 'cafe', type: 'cafe' }], limitPerRequest: 20 }),
      }),
      makeEnv(),
    );
    expect(response.status).toBe(429);
    expect(limitCalls).toEqual([{ key: 'uid-abc:poiAll' }]);
  });

  it('limits /export on the tighter budget — each hit streams megabytes', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    limitAllows = false;
    const response = await worker.fetch(
      new Request('https://poi-api.brushaway.app/export/lisboa', { headers: { Authorization: 'Bearer good.token' } }),
      makeEnv(),
    );
    expect(response.status).toBe(429);
    expect(limitCalls).toEqual([{ key: 'uid-abc:export' }]);
  });

  it('does not rate-limit key-authenticated callers — there is no user to key on', async () => {
    await worker.fetch(coverageRequest({ 'X-Api-Key': API_KEY }), makeEnv());
    expect(limitCalls).toEqual([]);
  });

  it('counts a trip area\'s pages on their own budget, leaving the search budget alone (KAN-600)', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    const searchCalls: Array<{ key: string }> = [];
    const areaCalls: Array<{ key: string }> = [];
    const env = makeEnv({
      POI_RATE_LIMITER: { limit: async (o: { key: string }) => { searchCalls.push(o); return { success: false }; } },
      POI_AREA_RATE_LIMITER: { limit: async (o: { key: string }) => { areaCalls.push(o); return { success: true }; } },
    });
    const response = await worker.fetch(new Request('https://poi-api.brushaway.app/poi/area', {
      method: 'POST',
      headers: { Authorization: 'Bearer good.token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: 38.7, lng: -9.1, radius: 5000, types: ['cafe'], cursor: 0 }),
    }), env);
    expect(response.status).toBe(200);
    expect(areaCalls).toEqual([{ key: 'uid-abc:poiArea' }]);
    expect(searchCalls).toEqual([]);
  });

  it('turns a caller away with 429 once the area budget is spent (KAN-600)', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    const env = makeEnv({ POI_AREA_RATE_LIMITER: { limit: async () => ({ success: false }) } });
    const response = await worker.fetch(new Request('https://poi-api.brushaway.app/poi/area', {
      method: 'POST',
      headers: { Authorization: 'Bearer good.token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: 38.7, lng: -9.1, radius: 5000, types: ['cafe'], cursor: 0 }),
    }), env);
    expect(response.status).toBe(429);
  });

  it('serves the request when no limiter binding is configured', async () => {
    mockVerify.mockResolvedValue('uid-abc');
    const env = makeEnv({ POI_RATE_LIMITER: undefined });
    const response = await worker.fetch(coverageRequest({ Authorization: 'Bearer good.token' }), env);
    expect(response.status).toBe(200);
  });
});

it('allows only signed-in app searches, subject to the switch and user limits', async () => {
  const search = vi.fn(async () => Response.json({ results: [] }));
  const env = makeEnv({ LOOKUP_ONLY: 'on', SEARCH_PROVIDER: 'locationiq', LOCATIONIQ_API_KEY: 'test',
    PLACE_SEARCH: { getByName: () => ({ search }) } as unknown as Env['PLACE_SEARCH'] });
  const call = (headers: Record<string, string>) => worker.fetch(new Request('https://example.org/search', {
    method: 'POST', headers, body: JSON.stringify({ text: 'Faro', kind: 'destination' }),
  }), env);
  expect((await call({})).status).toBe(401);
  expect((await call({ 'X-Api-Key': API_KEY })).status).toBe(401);
  mockVerify.mockResolvedValue('uid');
  const auth = { Authorization: 'Bearer good.token' };
  expect((await call(auth)).status).toBe(200);
  env.SEARCH_PROVIDER = 'off';
  expect((await call(auth)).status).toBe(503);
  limitAllows = false;
  expect((await call(auth)).status).toBe(429);
  expect(search).toHaveBeenCalledTimes(1);
});

it('bounds streamed search bytes before parsing or spending provider quota', async () => {
  mockVerify.mockResolvedValue('uid');
  const search = vi.fn(async () => Response.json({ results: [] }));
  const env = makeEnv({ LOOKUP_ONLY: 'on', SEARCH_PROVIDER: 'locationiq', LOCATIONIQ_API_KEY: 'test',
    PLACE_SEARCH: { getByName: () => ({ search }) } as unknown as Env['PLACE_SEARCH'] });
  const call = (body: string | ReadableStream<Uint8Array>) => worker.fetch(new Request('https://example.org/search', {
    method: 'POST', headers: { Authorization: 'Bearer good.token' }, body, duplex: 'half',
  } as RequestInit), env);
  const cancel = vi.fn();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('á'.repeat(1024)));
      controller.enqueue(new Uint8Array([1]));
    },
    cancel,
  });
  expect((await call(stream)).status).toBe(413);
  expect(cancel).toHaveBeenCalled();
  expect((await call('{')).status).toBe(400);
  expect((await call(JSON.stringify({ kind: 'address', text: 'a'.repeat(201) }))).status).toBe(400);
  expect(search).not.toHaveBeenCalled();
  expect((await call(JSON.stringify({ kind: 'address', text: 'a'.repeat(200) }).padEnd(2048))).status).toBe(200);
});
