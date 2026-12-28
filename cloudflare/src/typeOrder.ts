/**
 * KAN-647. The order the app offers cuisines and shop kinds in, per country:
 * the ones with most places first, counted the way a search would find them.
 * A full-country count is heavy, so the cron does it, one country per tick and
 * each country weekly. A request only reads what is kept in R2.
 */
import { STORE_KIND_GROUPS } from './storeKinds';
import { reportFailure, type FailureEnv } from './failureAlert';

export type TypeOrder = { food_cuisine: string[]; store_kind: string[] };
/** Places sharing one set of tags, e.g. 'food_cuisine:asian,food_cuisine:sushi'. */
export type KindCount = { kinds: string; n: number };
type OrderEnv = FailureEnv & { REGISTRY_DB: D1Database; POI_EXPORTS: R2Bucket };

export const TYPE_ORDER_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const TYPE_ORDER_RETRY_MS = 24 * 60 * 60 * 1000;
/** Below this many tagged places a country's counts say nothing yet. */
export const MIN_TAGGED_PLACES = 500;

/** A country's own cooking leads, ahead of the wider groups that contain it. */
const OWN_CUISINE: Record<string, string> = {
  BR: 'brazilian', IN: 'indian', IT: 'italian', MX: 'mexican', PT: 'portuguese', TH: 'thai',
};

const orderKey = (countryCode: string) => `type-order/${countryCode}.json`;

export function rankTypes(
  countryCode: string,
  counts: KindCount[],
  offered: TypeOrder,
  cuisineGroups: Record<string, readonly string[]>,
): TypeOrder {
  const total = counts.reduce((sum, row) => sum + row.n, 0);
  if (total < MIN_TAGGED_PLACES) return { food_cuisine: [], store_kind: [] };
  const rows = counts.map(row => ({ kinds: new Set(row.kinds.split(',')), n: row.n }));
  const rank = (dimension: keyof TypeOrder, groups: Record<string, readonly string[]>, first?: string) => {
    // A place tagged with two kinds of one group counts once.
    const found = new Map(offered[dimension].map(value => {
      const covered = (groups[value] ?? [value]).map(kind => `${dimension}:${kind}`);
      const places = rows.reduce((sum, row) => (covered.some(kind => row.kinds.has(kind)) ? sum + row.n : sum), 0);
      return [value, places];
    }));
    // A stable sort: equal counts keep the offered order.
    const ranked = [...offered[dimension]].sort((a, b) => found.get(b)! - found.get(a)!);
    return first && found.get(first)! > 0 ? [first, ...ranked.filter(value => value !== first)] : ranked;
  };
  return {
    food_cuisine: rank('food_cuisine', cuisineGroups, OWN_CUISINE[countryCode]),
    store_kind: rank('store_kind', STORE_KIND_GROUPS),
  };
}

/**
 * One row per set of tags, each place counted once. Many curated rows carry no
 * country of their own, so theirs is read from the area they sit in.
 */
export async function countKinds(db: D1Database, countryCode: string): Promise<KindCount[]> {
  const { results } = await db.prepare(
    `SELECT kinds, COUNT(*) AS n FROM (
       SELECT GROUP_CONCAT(a.dimension || ':' || a.value) AS kinds
         FROM overture_poi p
         JOIN overture_poi_attribute a ON a.overture_id = p.overture_id
         LEFT JOIN poi_source_correction c ON c.source = 'overture' AND c.source_id = p.overture_id
        WHERE p.country_code = ?1 AND p.retired_in_release IS NULL
          AND (c.visible IS NULL OR c.visible <> 0)
          AND a.dimension IN ('food_cuisine', 'store_kind')
        GROUP BY p.overture_id
       UNION ALL
       SELECT GROUP_CONCAT(a.dimension || ':' || a.value)
         FROM curated_poi p
         JOIN curated_poi_attribute a ON a.poi_id = p.poi_id
         LEFT JOIN area ar ON ar.area_id = p.area_id
        WHERE COALESCE(p.country_code, ar.country_code) = ?1 AND p.status = 'active'
          AND a.dimension IN ('food_cuisine', 'store_kind')
        GROUP BY p.poi_id
     ) GROUP BY kinds`,
  ).bind(countryCode).all<KindCount>();
  return results;
}

/** The kept order, or empty lists (the app then uses its own). */
export async function readTypeOrder(bucket: R2Bucket, countryCode: string): Promise<TypeOrder> {
  const object = await bucket.get(orderKey(countryCode));
  const held = object ? await object.json<TypeOrder>().catch(() => null) : null;
  return { food_cuisine: held?.food_cuisine ?? [], store_kind: held?.store_kind ?? [] };
}

/** Counts at most one country that is due. Called from the cron only. */
export async function refreshTypeOrders(
  env: OrderEnv,
  offered: TypeOrder,
  cuisineGroups: Record<string, readonly string[]>,
  now: number,
): Promise<void> {
  const { results } = await env.REGISTRY_DB.prepare(
    'SELECT DISTINCT country_code FROM place WHERE country_code IS NOT NULL',
  ).all<{ country_code: string }>();
  for (const { country_code: countryCode } of results) {
    const head = await env.POI_EXPORTS.head(orderKey(countryCode));
    if (Number(head?.customMetadata?.nextAt ?? 0) > now) continue;
    let order: TypeOrder;
    let nextAt = now + TYPE_ORDER_TTL_MS;
    try {
      order = rankTypes(countryCode, await countKinds(env.REGISTRY_DB, countryCode), offered, cuisineGroups);
    } catch (error) {
      // Kept as it was, and left alone for a day so it cannot starve the others.
      await reportFailure(env, 'Counting the type order of a country', error);
      order = await readTypeOrder(env.POI_EXPORTS, countryCode);
      nextAt = now + TYPE_ORDER_RETRY_MS;
    }
    await env.POI_EXPORTS.put(orderKey(countryCode), JSON.stringify(order), {
      customMetadata: { nextAt: String(nextAt) },
    });
    return;
  }
}
