import { describe, it, expect, vi } from 'vitest';
import { rankTypes, typeOrderFor, TYPE_ORDER_TTL_MS, type KindCount } from '../typeOrder';

vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: vi.fn() }),
  Container: class {},
}));

import worker from '../index';

const OFFERED = {
  food_cuisine: ['sushi', 'portuguese', 'mediterranean', 'gluten_free'],
  store_kind: ['books', 'clothing', 'shoes'],
};
const GROUPS = { mediterranean: ['mediterranean', 'portuguese'] };
const food = (value: string, n: number): KindCount => ({ dimension: 'food_cuisine', value, n });
const shop = (value: string, n: number): KindCount => ({ dimension: 'store_kind', value, n });
const COUNTS = [
  food('portuguese', 500), food('mediterranean', 40), food('sushi', 90),
  shop('shoes', 80), shop('womens_clothing', 100), shop('books', 10),
];

describe('KAN-647 type order per country', () => {
  it('ranks by the places a search would find', () => {
    const order = rankTypes('ES', COUNTS, OFFERED, GROUPS);
    expect(order.food_cuisine).toEqual(['mediterranean', 'portuguese', 'sushi', 'gluten_free']);
    expect(order.store_kind).toEqual(['clothing', 'shoes', 'books']);
  });

  it('leads with the country\'s own cooking', () => {
    expect(rankTypes('PT', COUNTS, OFFERED, GROUPS).food_cuisine)
      .toEqual(['portuguese', 'mediterranean', 'sushi', 'gluten_free']);
  });

  it('gives no order for a country with hardly any places', () => {
    expect(rankTypes('ES', [food('sushi', 3)], OFFERED, GROUPS)).toEqual({ food_cuisine: [], store_kind: [] });
  });

  function env(stored: unknown) {
    const put = vi.fn().mockResolvedValue(undefined);
    const all = vi.fn().mockResolvedValue({ results: COUNTS });
    return {
      put, all,
      env: {
        REGISTRY_DB: { prepare: () => ({ bind: () => ({ all }) }) } as unknown as D1Database,
        POI_EXPORTS: {
          get: vi.fn().mockResolvedValue(stored ? { json: async () => stored } : null),
          put,
        } as unknown as R2Bucket,
      },
    };
  }
  const ctx = () => ({ waitUntil: vi.fn() } as unknown as ExecutionContext);

  it('counts once and keeps the answer', async () => {
    const fake = env(null);
    const order = await typeOrderFor(fake.env, ctx(), 'ES', OFFERED, GROUPS, 1000);
    expect(order.store_kind).toEqual(['clothing', 'shoes', 'books']);
    expect(fake.put).toHaveBeenCalledWith('type-order/ES.json', expect.stringContaining('"computedAt":1000'));
  });

  it('serves a kept answer without counting, and renews an old one behind the request', async () => {
    const fresh = env({ food_cuisine: ['sushi'], store_kind: ['books'], computedAt: 0 });
    const context = ctx();
    expect(await typeOrderFor(fresh.env, context, 'ES', OFFERED, GROUPS, 1000))
      .toEqual({ food_cuisine: ['sushi'], store_kind: ['books'] });
    expect(fresh.all).not.toHaveBeenCalled();

    expect((await typeOrderFor(fresh.env, context, 'ES', OFFERED, GROUPS, TYPE_ORDER_TTL_MS + 1)).food_cuisine)
      .toEqual(['sushi']);
    expect(context.waitUntil).toHaveBeenCalledTimes(1);
  });
});

describe('GET /poi/type-order', () => {
  const env = {
    API_KEY: 'test-key',
    REGISTRY_DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) },
  } as never;
  const ask = (query: string) => worker.fetch(
    new Request(`https://api.test/poi/type-order${query}`, { headers: { 'X-Api-Key': 'test-key' } }), env,
  );

  it('refuses a missing or impossible position', async () => {
    for (const query of ['', '?lat=38.7', '?lat=abc&lng=1', '?lat=95&lng=1']) {
      expect((await ask(query)).status).toBe(400);
    }
  });

  it('gives no order where no country is known', async () => {
    const res = await ask('?lat=0&lng=0');
    expect(await res.json()).toEqual({ countryCode: null, food_cuisine: [], store_kind: [] });
  });
});
