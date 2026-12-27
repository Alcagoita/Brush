import { beforeEach, describe, expect, it, vi } from 'vitest';

/** KAN-682 — a route that needs a newer app refuses an older one before any work, and only there. */
const { mockVerify } = vi.hoisted(() => ({ mockVerify: vi.fn() }));
vi.mock('../firebaseAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../firebaseAuth')>();
  return { ...actual, verifyFirebaseIdToken: mockVerify };
});
vi.mock('@cloudflare/containers', () => ({ getContainer: () => ({ start: vi.fn() }), Container: class {} }));
vi.mock('../../../src/constants/minimumVersions.json', () => ({
  default: { places: { '/coverage/request': '0.27.0', '/venues': '0.27.0', '/export': '0.27.0' }, friends: {} },
}));

import worker, { type Env } from '../index';

const API_KEY = 'key';
const limit = vi.fn(async () => ({ success: true }));
const prepare = vi.fn(() => {
  const answers = { first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) };
  return { ...answers, bind: () => answers };
});
const env = {
  REGISTRY_DB: { prepare }, POI_EXPORTS: {}, API_KEY, FIREBASE_PROJECT_ID: 'brush-away', LOOKUP_ONLY: 'on',
  POI_RATE_LIMITER: { limit }, COVERAGE_REQUEST_RATE_LIMITER: { limit },
} as unknown as Env;

function ask(path: string, version?: string, headers: Record<string, string> = { Authorization: 'Bearer t' }) {
  const post = path === '/coverage/request';
  return worker.fetch(new Request(`https://poi-api.brushaway.app${path}`, {
    method: post ? 'POST' : 'GET',
    headers: { ...headers, ...(version ? { 'X-Brush-Version': version } : {}) },
    ...(post ? { body: JSON.stringify({ lat: 48.8, lng: 2.3 }) } : {}),
  }), env);
}

beforeEach(() => {
  vi.clearAllMocks();
  mockVerify.mockResolvedValue('uid-1');
});

describe('an app that is too old', () => {
  it.each(['/coverage/request', '/venues', '/venues/ubbo/units', '/export/lisboa'])('is refused at %s, with nothing read or counted', async path => {
    const response = await ask(path, '0.26.0');
    expect(response.status).toBe(426);
    expect(await response.json()).toEqual({ error: 'update needed' });
    expect(prepare).not.toHaveBeenCalled();
    expect(limit).not.toHaveBeenCalled();
  });

  it('is the one that does not say its version, too', async () => {
    expect((await ask('/venues')).status).toBe(426);
  });

  it('still gets the routes that ask for nothing', async () => {
    expect((await ask('/coverage?lat=38.7&lng=-9.1', '0.26.0')).status).toBe(200);
    expect((await ask('/coverage?lat=38.7&lng=-9.1')).status).toBe(200);
  });
});

it.each(['0.27.0', '0.28.0', '1.0.0'])('%s is answered', async version => {
  expect((await ask('/venues', version)).status).toBe(200);
});

it('our own key is not an app', async () => {
  expect((await ask('/venues', undefined, { 'X-Api-Key': API_KEY })).status).toBe(200);
});

it('someone not signed in learns nothing about versions', async () => {
  mockVerify.mockResolvedValue(null);
  expect((await ask('/venues', '0.26.0')).status).toBe(401);
});
