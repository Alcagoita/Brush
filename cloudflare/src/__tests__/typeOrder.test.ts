import { describe, it, expect, vi } from 'vitest';
import {
  countKinds, rankTypes, readTypeOrder, refreshTypeOrders, TYPE_ORDER_RETRY_MS, TYPE_ORDER_TTL_MS,
  type KindCount,
} from '../typeOrder';
import { d1Binding, schemaDb } from './d1TestDb';

vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: vi.fn() }),
  Container: class {},
}));

import worker from '../index';

const OFFERED = {
  food_cuisine: ['sushi', 'portuguese', 'asian', 'mediterranean', 'gluten_free'],
  store_kind: ['books', 'clothing', 'shoes'],
};
const GROUPS = { mediterranean: ['mediterranean', 'portuguese'], asian: ['asian', 'sushi'] };
const food = (value: string, n: number): KindCount => ({ kinds: `food_cuisine:${value}`, n });
const shop = (value: string, n: number): KindCount => ({ kinds: `store_kind:${value}`, n });
const COUNTS = [
  food('portuguese', 500), food('mediterranean', 40), food('sushi', 90),
  shop('shoes', 80), shop('womens_clothing', 100), shop('books', 10),
];

describe('KAN-647 type order per country', () => {
  it('ranks by the places a search would find', () => {
    const order = rankTypes('ES', COUNTS, OFFERED, GROUPS);
    expect(order.food_cuisine).toEqual(['mediterranean', 'portuguese', 'sushi', 'asian', 'gluten_free']);
    expect(order.store_kind).toEqual(['clothing', 'shoes', 'books']);
  });

  it('counts a place tagged twice in one group once', () => {
    const counts = [
      { kinds: 'food_cuisine:asian,food_cuisine:sushi', n: 300 },
      food('portuguese', 500),
    ];
    const ranked = rankTypes('ES', counts, OFFERED, GROUPS).food_cuisine;
    expect(ranked.indexOf('portuguese')).toBeLessThan(ranked.indexOf('asian'));
  });

  it('leads with the country\'s own cooking', () => {
    expect(rankTypes('PT', COUNTS, OFFERED, GROUPS).food_cuisine[0]).toBe('portuguese');
  });

  it('gives no order for a country with hardly any places', () => {
    const counts = [{ kinds: 'food_cuisine:asian,food_cuisine:sushi', n: 300 }];
    expect(rankTypes('ES', counts, OFFERED, GROUPS)).toEqual({ food_cuisine: [], store_kind: [] });
  });
});

describe('countKinds', () => {
  it('counts each served place once, reading a curated row\'s country from its area', async () => {
    const db = schemaDb();
    // The community submissions behind the curated rows are not under test.
    db.exec('PRAGMA foreign_keys = OFF');
    db.exec(`
      INSERT INTO overture_poi (overture_id, name, dedupe_name, lat, lng, geohash, primary_poi_type,
                                imported_at, updated_at, retired_in_release, country_code)
        VALUES ('o1', 'C', 'c', 40.4, -3.7, 'ezjmgtw', 'store', 't', 't', NULL, 'ES'),
               ('o2', 'D', 'd', 40.4, -3.7, 'ezjmgtw', 'store', 't', 't', 'r2', 'ES'),
               ('o3', 'E', 'e', 40.4, -3.7, 'ezjmgtw', 'store', 't', 't', NULL, 'ES'),
               ('o4', 'F', 'f', 38.7, -9.1, 'eycs0p0', 'store', 't', 't', NULL, 'PT');
      INSERT INTO overture_poi_attribute (overture_id, dimension, value)
        VALUES ('o1', 'store_kind', 'shoes'), ('o2', 'store_kind', 'shoes'),
               ('o3', 'store_kind', 'shoes'), ('o4', 'store_kind', 'shoes');
      INSERT INTO poi_source_correction (source, source_id, visible, review_note) VALUES ('overture', 'o3', 0, 'closed');
      INSERT INTO area (area_id, name, level, lat, lng, country_code, source_release)
        VALUES ('a-es', 'Sol', 'neighborhood', 40.4, -3.7, 'ES', 'r1');
      INSERT INTO curated_poi (poi_id, source, source_submission_id, name, dedupe_name, lat, lng, geohash,
                               primary_poi_type, status, created_at, created_by, updated_at, updated_by, area_id)
        VALUES ('c1', 'community', 's1', 'A', 'a', 40.4, -3.7, 'ezjmgtw', 'restaurant', 'active', 't', 'u', 't', 'u', 'a-es'),
               ('c2', 'community', 's2', 'B', 'b', 40.4, -3.7, 'ezjmgtw', 'restaurant', 'active', 't', 'u', 't', 'u', NULL);
      INSERT INTO curated_poi_attribute (poi_id, dimension, value)
        VALUES ('c1', 'food_cuisine', 'asian'), ('c1', 'food_cuisine', 'sushi'), ('c2', 'food_cuisine', 'sushi');
    `);

    const counts = await countKinds(d1Binding(db), 'ES');

    expect(counts.map(row => [row.kinds.split(',').sort().join(), row.n]).sort()).toEqual([
      ['food_cuisine:asian,food_cuisine:sushi', 1],
      ['store_kind:shoes', 1],
    ]);
  });
});

/** R2 and D1 as far as the order needs them. */
function fakeEnv(countries: string[], kept: Record<string, { body: object; nextAt: number }> = {}) {
  const all = vi.fn().mockResolvedValue({ results: COUNTS });
  const put = vi.fn(async (key: string, body: string, options: { customMetadata: { nextAt: string } }) => {
    kept[key] = { body: JSON.parse(body), nextAt: Number(options.customMetadata.nextAt) };
  });
  const env = {
    REGISTRY_DB: {
      prepare: (sql: string) => sql.includes('FROM place')
        ? { all: async () => ({ results: countries.map(country_code => ({ country_code })) }) }
        : { bind: () => ({ all }) },
    } as unknown as D1Database,
    POI_EXPORTS: {
      head: async (key: string) => kept[key] ? { customMetadata: { nextAt: String(kept[key].nextAt) } } : null,
      get: async (key: string) => kept[key] ? { json: async () => kept[key].body } : null,
      put,
    } as unknown as R2Bucket,
  };
  return { env, all, put, kept };
}

describe('refreshTypeOrders', () => {
  it('counts one due country at a time and leaves the fresh ones', async () => {
    const fake = fakeEnv(['ES', 'FR']);
    await refreshTypeOrders(fake.env, OFFERED, GROUPS, 1000);
    expect(Object.keys(fake.kept)).toEqual(['type-order/ES.json']);
    expect(fake.kept['type-order/ES.json'].nextAt).toBe(1000 + TYPE_ORDER_TTL_MS);

    await refreshTypeOrders(fake.env, OFFERED, GROUPS, 2000);
    expect(Object.keys(fake.kept)).toEqual(['type-order/ES.json', 'type-order/FR.json']);

    await refreshTypeOrders(fake.env, OFFERED, GROUPS, 3000);
    expect(fake.all).toHaveBeenCalledTimes(2);
  });

  it('keeps the old order and waits a day when the count fails', async () => {
    const held = { food_cuisine: ['sushi'], store_kind: ['books'] };
    const fake = fakeEnv(['ES'], { 'type-order/ES.json': { body: held, nextAt: 0 } });
    fake.all.mockRejectedValue(new Error('too slow'));

    await refreshTypeOrders(fake.env, OFFERED, GROUPS, 1000);

    expect(fake.kept['type-order/ES.json']).toEqual({ body: held, nextAt: 1000 + TYPE_ORDER_RETRY_MS });
  });

  it('reads empty lists for a country not counted yet', async () => {
    expect(await readTypeOrder(fakeEnv([]).env.POI_EXPORTS, 'ES')).toEqual({ food_cuisine: [], store_kind: [] });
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
