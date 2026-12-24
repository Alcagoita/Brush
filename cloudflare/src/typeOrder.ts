/**
 * KAN-647. The order the app offers cuisines and shop kinds in, per country:
 * the ones with most places first, counted the way a search would find them.
 * A full-country count is heavy, so each country's answer is kept in R2 for a
 * week and renewed behind the request that finds it old.
 */
import { STORE_KIND_GROUPS } from './storeKinds';

export type TypeOrder = { food_cuisine: string[]; store_kind: string[] };
type StoredOrder = TypeOrder & { computedAt: number };
export type KindCount = { dimension: string; value: string; n: number };

export const TYPE_ORDER_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Below this many tagged places a country's counts say nothing yet. */
export const MIN_TAGGED_PLACES = 500;

/** A country's own cooking leads, ahead of the wider groups that contain it. */
const OWN_CUISINE: Record<string, string> = {
  BR: 'brazilian', IN: 'indian', IT: 'italian', MX: 'mexican', PT: 'portuguese', TH: 'thai',
};

export function rankTypes(
  countryCode: string,
  counts: KindCount[],
  offered: TypeOrder,
  cuisineGroups: Record<string, readonly string[]>,
): TypeOrder {
  const total = counts.reduce((sum, row) => sum + row.n, 0);
  if (total < MIN_TAGGED_PLACES) return { food_cuisine: [], store_kind: [] };
  const rank = (dimension: keyof TypeOrder, groups: Record<string, readonly string[]>, first?: string) => {
    const held = new Map<string, number>();
    for (const row of counts) {
      if (row.dimension === dimension) held.set(row.value, (held.get(row.value) ?? 0) + row.n);
    }
    const found = (value: string) => (groups[value] ?? [value]).reduce((sum, kind) => sum + (held.get(kind) ?? 0), 0);
    // A stable sort: equal counts keep the offered order.
    const ranked = [...offered[dimension]].sort((a, b) => found(b) - found(a));
    return first && found(first) > 0 ? [first, ...ranked.filter(value => value !== first)] : ranked;
  };
  return {
    food_cuisine: rank('food_cuisine', cuisineGroups, OWN_CUISINE[countryCode]),
    store_kind: rank('store_kind', STORE_KIND_GROUPS),
  };
}

async function countKinds(db: D1Database, countryCode: string): Promise<KindCount[]> {
  const { results } = await db.prepare(
    `SELECT a.dimension AS dimension, a.value AS value, COUNT(*) AS n
       FROM overture_poi p
       JOIN overture_poi_attribute a ON a.overture_id = p.overture_id
       LEFT JOIN poi_source_correction c ON c.source = 'overture' AND c.source_id = p.overture_id
      WHERE p.country_code = ?1 AND p.retired_in_release IS NULL
        AND (c.visible IS NULL OR c.visible <> 0)
        AND a.dimension IN ('food_cuisine', 'store_kind')
      GROUP BY a.dimension, a.value
     UNION ALL
     SELECT a.dimension, a.value, COUNT(*)
       FROM curated_poi p
       JOIN curated_poi_attribute a ON a.poi_id = p.poi_id
      WHERE p.country_code = ?1 AND p.status = 'active'
        AND a.dimension IN ('food_cuisine', 'store_kind')
      GROUP BY a.dimension, a.value`,
  ).bind(countryCode).all<KindCount>();
  return results;
}

export async function typeOrderFor(
  env: { REGISTRY_DB: D1Database; POI_EXPORTS: R2Bucket },
  ctx: ExecutionContext | undefined,
  countryCode: string,
  offered: TypeOrder,
  cuisineGroups: Record<string, readonly string[]>,
  now: number = Date.now(),
): Promise<TypeOrder> {
  const key = `type-order/${countryCode}.json`;
  const compute = async (): Promise<StoredOrder> => {
    const order = rankTypes(countryCode, await countKinds(env.REGISTRY_DB, countryCode), offered, cuisineGroups);
    const stored = { ...order, computedAt: now };
    await env.POI_EXPORTS.put(key, JSON.stringify(stored));
    return stored;
  };

  const object = await env.POI_EXPORTS.get(key);
  const held = object ? await object.json<StoredOrder>().catch(() => null) : null;
  if (!held) {
    const { computedAt: _, ...order } = await compute();
    return order;
  }
  if (now - held.computedAt > TYPE_ORDER_TTL_MS) {
    ctx?.waitUntil(compute().catch(error => console.warn('[type-order] refresh failed', error)));
  }
  return { food_cuisine: held.food_cuisine, store_kind: held.store_kind };
}
