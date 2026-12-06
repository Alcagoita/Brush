import { haversineMeters } from './geohash';

/**
 * KAN-529 — POST /poi/areas. Which areas near a point hold the chosen place types
 * close to each other. An area is an `area` row (KAN-568); `area_type` says which
 * types it holds. No rating, popularity, review, price, sponsor or ranking field
 * exists here, now or later: `AreaAnswer` is the whole response shape.
 */
export const AREAS_MIN_REACH_M = 1000;
export const AREAS_MAX_REACH_M = 50000;
export const AREAS_MAX_TYPES = 8;
export const AREAS_MAX_LIMIT = 5;
export const AREAS_DEFAULT_LIMIT = 3;
export const AREAS_MAX_EXCLUDE = 50;

/** `exclude`: ids of areas already shown, so "other areas" never repeats one. */
export interface AreasRequest {
  lat: number; lng: number; reach: number; types: string[]; limit: number; exclude: string[];
  /** Areas closer than this many metres are left out (a "further" band); 0 leaves nothing out. */
  minDistance: number;
}

export interface AreaAnswer {
  /** Stable id of the area (its Overture division id), to send back in `exclude`. */
  id: string;
  name: string;
  /** The municipality the area belongs to ("Lisboa" for Arroios); the area's own name for a town; null where unknown. */
  city: string | null;
  lat: number;
  lng: number;
  distance: number;
  found: string[];
  missing: string[];
  span: number;
}

export interface AreaTypeRow {
  area_id: string; name: string; city: string | null; area_lat: number; area_lng: number;
  poi_type: string; type_lat: number; type_lng: number;
}

const TYPE_PATTERN = /^[a-z0-9_]{1,64}$/;
const AREA_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;

/** A validation message, or the request. `reach` above the maximum is clamped. */
export function parseAreasBody(body: unknown): AreasRequest | string {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'body must be an object';
  const data = body as Record<string, unknown>;
  const { lat, lng, reach } = data;
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    return 'lat must be a finite number between -90 and 90';
  }
  if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return 'lng must be a finite number between -180 and 180';
  }
  if (typeof reach !== 'number' || !Number.isFinite(reach) || reach < AREAS_MIN_REACH_M) {
    return `reach must be a finite number of at least ${AREAS_MIN_REACH_M} metres`;
  }
  if (!Array.isArray(data.types) || data.types.some(type => typeof type !== 'string' || !TYPE_PATTERN.test(type))) {
    return 'types must be an array of place type names';
  }
  const types = [...new Set(data.types as string[])];
  if (types.length === 0 || types.length > AREAS_MAX_TYPES) {
    return `types must contain between 1 and ${AREAS_MAX_TYPES} distinct values`;
  }
  const limit = data.limit === undefined ? AREAS_DEFAULT_LIMIT : data.limit;
  if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > AREAS_MAX_LIMIT) {
    return `limit must be an integer between 1 and ${AREAS_MAX_LIMIT}`;
  }
  const rawExclude = data.exclude === undefined ? [] : data.exclude;
  if (!Array.isArray(rawExclude) || rawExclude.length > AREAS_MAX_EXCLUDE
    || rawExclude.some(id => typeof id !== 'string' || !AREA_ID_PATTERN.test(id))) {
    return `exclude must be an array of at most ${AREAS_MAX_EXCLUDE} area ids`;
  }
  const rawMin = data.minDistance === undefined ? 0 : data.minDistance;
  if (typeof rawMin !== 'number' || !Number.isFinite(rawMin) || rawMin < 0) {
    return 'minDistance must be a finite number of metres, 0 or more';
  }
  const reachM = Math.min(reach, AREAS_MAX_REACH_M);
  return { lat, lng, reach: reachM, types, limit, exclude: [...new Set(rawExclude as string[])], minDistance: Math.min(rawMin, reachM) };
}

/**
 * The lat/lng box that holds every point within `reach` metres under
 * `haversineMeters`. Deliberately a little larger than needed: a degree of latitude
 * is at least 110 km, and a degree of longitude shrinks towards the poles, so the
 * width uses the cosine at the box's own highest latitude, not the request's. The
 * exact distance check in `buildAreaAnswers` drops the excess.
 */
export function reachBox(lat: number, lng: number, reach: number) {
  const dLat = reach / 110_000;
  const edgeLat = Math.min(Math.abs(lat) + dLat, 89);
  const dLng = Math.min(reach / (110_000 * Math.cos((edgeLat * Math.PI) / 180)), 180);
  return { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng };
}

export async function queryAreaTypes(db: D1Database, request: AreasRequest): Promise<AreaTypeRow[]> {
  const box = reachBox(request.lat, request.lng, request.reach);
  const marks = request.types.map((_, index) => `?${index + 5}`).join(',');
  const { results } = await db.prepare(
    `SELECT area.area_id, area.name, area.city, area.lat AS area_lat, area.lng AS area_lng,
            area_type.poi_type, area_type.lat AS type_lat, area_type.lng AS type_lng
       FROM area
       JOIN area_type ON area_type.area_id = area.area_id
      WHERE area.lat BETWEEN ?1 AND ?2 AND area.lng BETWEEN ?3 AND ?4
        AND area_type.poi_type IN (${marks})`,
  ).bind(box.minLat, box.maxLat, box.minLng, box.maxLng, ...request.types).all<AreaTypeRow>();
  return results;
}

/**
 * Groups the rows into areas inside `reach` (and not closer than `minDistance`), leaves out the excluded ones, then keeps
 * the `limit` that miss the fewest types, nearest first. `hasMore` says whether more
 * qualify after those. An area with none of the types never appears (the
 * join cannot return it). `span` is the largest distance between the chosen
 * types' representative members in the area, 0 when only one type is found.
 */
export function buildAreaAnswers(rows: AreaTypeRow[], request: AreasRequest): { areas: AreaAnswer[]; hasMore: boolean } {
  const byArea = new Map<string, AreaTypeRow[]>();
  for (const row of rows) {
    const list = byArea.get(row.area_id);
    if (list) list.push(row); else byArea.set(row.area_id, [row]);
  }
  const answers: AreaAnswer[] = [];
  for (const [id, members] of byArea) {
    if (request.exclude.includes(id)) continue;
    const { name, city, area_lat: lat, area_lng: lng } = members[0];
    const distance = haversineMeters(request.lat, request.lng, lat, lng);
    if (distance > request.reach || distance < request.minDistance) continue;
    const present = new Set(members.map(member => member.poi_type));
    let span = 0;
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) {
        span = Math.max(span, haversineMeters(members[i].type_lat, members[i].type_lng, members[j].type_lat, members[j].type_lng));
      }
    }
    answers.push({
      id,
      name,
      city,
      lat,
      lng,
      distance: Math.round(distance),
      found: request.types.filter(type => present.has(type)),
      missing: request.types.filter(type => !present.has(type)),
      span: Math.round(span),
    });
  }
  answers.sort((a, b) => a.missing.length - b.missing.length || a.distance - b.distance);
  return { areas: answers.slice(0, request.limit), hasMore: answers.length > request.limit };
}

/**
 * The same rows `area_type_build.sql` writes, for one area (`?1`). Kept in step with
 * that file by a test that refreshes every area and compares with the bulk build.
 */
const AREA_TYPE_ONE_AREA_INSERT = `
INSERT INTO area_type (area_id, poi_type, members, lat, lng)
SELECT area_id, poi_type, members, lat, lng FROM (
  SELECT m.area_id, m.poi_type, m.lat, m.lng,
         COUNT(*) OVER (PARTITION BY m.area_id, m.poi_type) AS members,
         ROW_NUMBER() OVER (
           PARTITION BY m.area_id, m.poi_type
           ORDER BY (m.lat - a.lat) * (m.lat - a.lat)
                  + (m.lng - a.lng) * (m.lng - a.lng) * 0.6
         ) AS rn
  FROM (
    SELECT p.area_id, t.poi_type, p.lat, p.lng
      FROM overture_poi p
      JOIN overture_poi_type t ON t.overture_id = p.overture_id
      LEFT JOIN poi_source_correction c ON c.source = 'overture' AND c.source_id = p.overture_id
     WHERE p.area_id = ?1 AND p.retired_in_release IS NULL
       AND (c.visible IS NULL OR c.visible <> 0)
    UNION ALL
    SELECT area_id, primary_poi_type, lat, lng
      FROM curated_poi
     WHERE status = 'active' AND area_id = ?1 AND poi_id NOT LIKE 'multibanco:%'
    UNION ALL
    SELECT p.area_id, x.value, p.lat, p.lng
      FROM curated_poi p
      JOIN curated_poi_attribute x ON x.poi_id = p.poi_id AND x.dimension = 'poi_type'
     WHERE p.status = 'active' AND p.area_id = ?1 AND p.poi_id NOT LIKE 'multibanco:%'
       AND x.value <> p.primary_poi_type
    UNION ALL
    SELECT area_id, primary_poi_type, lat, lng
      FROM multibanco_poi
     WHERE area_id = ?1
  ) m
  JOIN area a ON a.area_id = m.area_id
)
WHERE rn = 1`;

/**
 * Rebuilds `area_type` for the areas whose served places just changed (a place
 * added or removed one at a time). Types with no served member left disappear,
 * the others get a fresh count and representative. Bulk changes (an import, a
 * cleanup job) re-run `area_type_build.sql` instead.
 */
export async function refreshAreaTypes(db: D1Database, areaIds: Array<string | null | undefined>): Promise<void> {
  const ids = [...new Set(areaIds.filter((id): id is string => typeof id === 'string' && id !== ''))];
  if (ids.length === 0) return;
  await db.batch(ids.flatMap(id => [
    db.prepare('DELETE FROM area_type WHERE area_id = ?1').bind(id),
    db.prepare(AREA_TYPE_ONE_AREA_INSERT).bind(id),
  ]));
}
