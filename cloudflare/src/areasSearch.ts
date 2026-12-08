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
/**
 * The widest spread, in metres, between the chosen kinds' places that still counts as "close
 * together" (park once, walk). An area whose tightest group is wider than this does not get
 * those kinds as found: the kind that spreads the group most is left out and named as missing.
 */
export const AREAS_WALK_LIMIT_M = 1000;
/** Areas read place by place per request, nearest and fullest first. */
export const AREAS_EVALUATE_MAX = 30;
/** An area is bigger than a point: its centre may sit this far outside the reach while its group sits inside. */
export const AREAS_CENTRE_SLACK_M = 3000;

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
  const box = reachBox(request.lat, request.lng, request.reach + AREAS_CENTRE_SLACK_M);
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
 * First pass, from the `area_type` summary alone: the areas that could answer, fewest
 * missing kinds first, nearest first. `found` here only says a kind exists somewhere in
 * the area; `answerAreas` then looks at the places themselves.
 */
export function shortlistAreas(rows: AreaTypeRow[], request: AreasRequest): AreaAnswer[] {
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
    if (distance > request.reach + AREAS_CENTRE_SLACK_M || distance < request.minDistance - AREAS_CENTRE_SLACK_M) continue;
    const present = new Set(members.map(member => member.poi_type));
    answers.push({
      id,
      name,
      city,
      lat,
      lng,
      distance: Math.round(distance),
      found: request.types.filter(type => present.has(type)),
      missing: request.types.filter(type => !present.has(type)),
      span: 0,
    });
  }
  answers.sort((a, b) => a.missing.length - b.missing.length || a.distance - b.distance);
  return answers;
}

export interface AreaPoint { poi_type: string; lat: number; lng: number }

interface Group { points: AreaPoint[]; spread: number }

function spreadOf(points: AreaPoint[]): number {
  let spread = 0;
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      spread = Math.max(spread, haversineMeters(points[i].lat, points[i].lng, points[j].lat, points[j].lng));
    }
  }
  return spread;
}

/**
 * The tightest group holding one place of each kind. Anchored on the kind with the fewest
 * places: for each of its places, the nearest place of every other kind, and the group
 * whose widest gap is smallest wins. An approximation (a group not built around an anchor
 * place can be missed), never one that claims a tighter group than exists.
 */
function tightestOf(byKind: Map<string, AreaPoint[]>, kinds: string[]): Group {
  const anchorKind = kinds.reduce((best, kind) => (byKind.get(kind)!.length < byKind.get(best)!.length ? kind : best));
  let best: Group | null = null;
  for (const anchor of byKind.get(anchorKind)!) {
    const points = [anchor];
    for (const kind of kinds) {
      if (kind === anchorKind) continue;
      let nearest = byKind.get(kind)![0];
      let nearestDistance = Infinity;
      for (const candidate of byKind.get(kind)!) {
        const distance = haversineMeters(anchor.lat, anchor.lng, candidate.lat, candidate.lng);
        if (distance < nearestDistance) { nearest = candidate; nearestDistance = distance; }
      }
      points.push(nearest);
    }
    const spread = spreadOf(points);
    if (!best || spread < best.spread) best = { points, spread };
  }
  return best!;
}

/**
 * The kinds of an area that sit close together, and where. All the kinds the area holds if
 * their tightest group is within `limit`; otherwise the kind that spreads the group most is
 * left out, again and again, until the rest fit. One kind alone is its place nearest the
 * area's centre. `kinds` is in the order the user asked, which breaks ties and nothing else.
 */
export function tightestGroup(
  points: AreaPoint[], kinds: string[], limit: number, centre: { lat: number; lng: number },
): { kinds: string[]; spread: number; lat: number; lng: number } | null {
  const byKind = new Map<string, AreaPoint[]>();
  for (const point of points) {
    const list = byKind.get(point.poi_type);
    if (list) list.push(point); else byKind.set(point.poi_type, [point]);
  }
  let left = kinds.filter(kind => byKind.has(kind));
  if (left.length === 0) return null;
  while (left.length > 1) {
    const group = tightestOf(byKind, left);
    if (group.spread <= limit) {
      return {
        kinds: left,
        spread: group.spread,
        lat: group.points.reduce((sum, point) => sum + point.lat, 0) / group.points.length,
        lng: group.points.reduce((sum, point) => sum + point.lng, 0) / group.points.length,
      };
    }
    let drop = left[left.length - 1];
    let dropSpread = Infinity;
    for (const kind of left) {
      const rest = left.filter(other => other !== kind);
      const spread = rest.length === 1 ? 0 : tightestOf(byKind, rest).spread;
      if (spread < dropSpread || (spread === dropSpread && left.indexOf(kind) > left.indexOf(drop))) { drop = kind; dropSpread = spread; }
    }
    left = left.filter(kind => kind !== drop);
  }
  const only = byKind.get(left[0])!;
  const nearest = only.reduce((best, point) => (
    haversineMeters(centre.lat, centre.lng, point.lat, point.lng) < haversineMeters(centre.lat, centre.lng, best.lat, best.lng) ? point : best
  ));
  return { kinds: left, spread: 0, lat: nearest.lat, lng: nearest.lng };
}

/**
 * The served places of the given kinds in the given areas: the same set `area_type_build.sql` counts.
 * KAN-578: a place with the Historic second type (`heritage_landmark`) is not a `historical_landmark` here.
 */
export async function queryAreaPoints(db: D1Database, areaIds: string[], types: string[]): Promise<Array<AreaPoint & { area_id: string }>> {
  if (areaIds.length === 0) return [];
  const areas = areaIds.map((_, index) => `?${index + 1}`).join(',');
  const kinds = types.map((_, index) => `?${areaIds.length + index + 1}`).join(',');
  const { results } = await db.prepare(
    `SELECT area_id, poi_type, lat, lng FROM (
       SELECT p.area_id, t.poi_type, p.lat, p.lng
         FROM overture_poi p
         JOIN overture_poi_type t ON t.overture_id = p.overture_id
         LEFT JOIN poi_source_correction c ON c.source = 'overture' AND c.source_id = p.overture_id
        WHERE p.area_id IN (${areas}) AND p.retired_in_release IS NULL
          AND (c.visible IS NULL OR c.visible <> 0) AND t.poi_type IN (${kinds})
          AND NOT (t.poi_type = 'historical_landmark' AND EXISTS (SELECT 1 FROM overture_poi_type h WHERE h.overture_id = p.overture_id AND h.poi_type = 'heritage_landmark'))
       UNION ALL
       SELECT area_id, primary_poi_type, lat, lng
         FROM curated_poi
        WHERE status = 'active' AND area_id IN (${areas}) AND poi_id NOT LIKE 'multibanco:%'
          AND primary_poi_type IN (${kinds})
          AND NOT (primary_poi_type = 'historical_landmark' AND EXISTS (SELECT 1 FROM curated_poi_attribute h WHERE h.poi_id = curated_poi.poi_id AND h.dimension = 'poi_type' AND h.value = 'heritage_landmark'))
       UNION ALL
       SELECT p.area_id, x.value, p.lat, p.lng
         FROM curated_poi p
         JOIN curated_poi_attribute x ON x.poi_id = p.poi_id AND x.dimension = 'poi_type'
        WHERE p.status = 'active' AND p.area_id IN (${areas}) AND p.poi_id NOT LIKE 'multibanco:%'
          AND x.value <> p.primary_poi_type AND x.value IN (${kinds})
          AND NOT (x.value = 'historical_landmark' AND EXISTS (SELECT 1 FROM curated_poi_attribute h WHERE h.poi_id = p.poi_id AND h.dimension = 'poi_type' AND h.value = 'heritage_landmark'))
       UNION ALL
       SELECT area_id, primary_poi_type, lat, lng
         FROM multibanco_poi
        WHERE area_id IN (${areas}) AND primary_poi_type IN (${kinds})
     )`,
  ).bind(...areaIds, ...types).all<AreaPoint & { area_id: string }>();
  return results;
}

/**
 * The answer. The shortlist says which areas could hold the kinds; the places themselves
 * say whether they sit close together. Each area is answered with the kinds that do, where
 * that group is (its centre, the distance to it, its widest gap), and what is missing.
 * Fewest missing first, nearest first. The group's centre is a straight-line point, never
 * a road fact; the app shows the area's name only.
 */
export async function answerAreas(db: D1Database, rows: AreaTypeRow[], request: AreasRequest): Promise<{ areas: AreaAnswer[]; hasMore: boolean }> {
  const candidates = shortlistAreas(rows, request);
  const batch = candidates.slice(0, AREAS_EVALUATE_MAX);
  const points = await queryAreaPoints(db, batch.map(area => area.id), request.types);
  const byArea = new Map<string, AreaPoint[]>();
  for (const point of points) {
    const list = byArea.get(point.area_id);
    if (list) list.push(point); else byArea.set(point.area_id, [point]);
  }
  const answers: AreaAnswer[] = [];
  for (const area of batch) {
    const group = tightestGroup(byArea.get(area.id) ?? [], request.types, AREAS_WALK_LIMIT_M, area);
    if (!group) continue;
    const distance = haversineMeters(request.lat, request.lng, group.lat, group.lng);
    if (distance > request.reach || distance < request.minDistance) continue;
    answers.push({
      ...area,
      lat: group.lat,
      lng: group.lng,
      distance: Math.round(distance),
      found: request.types.filter(type => group.kinds.includes(type)),
      missing: request.types.filter(type => !group.kinds.includes(type)),
      span: Math.round(group.spread),
    });
  }
  answers.sort((a, b) => a.missing.length - b.missing.length || a.distance - b.distance);
  // Areas past the evaluated ones are unknown: say there may be more.
  return { areas: answers.slice(0, request.limit), hasMore: answers.length > request.limit || candidates.length > batch.length };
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
       AND NOT (t.poi_type = 'historical_landmark' AND EXISTS (SELECT 1 FROM overture_poi_type h WHERE h.overture_id = p.overture_id AND h.poi_type = 'heritage_landmark'))
    UNION ALL
    SELECT area_id, primary_poi_type, lat, lng
      FROM curated_poi
     WHERE status = 'active' AND area_id = ?1 AND poi_id NOT LIKE 'multibanco:%'
       AND NOT (primary_poi_type = 'historical_landmark' AND EXISTS (SELECT 1 FROM curated_poi_attribute h WHERE h.poi_id = curated_poi.poi_id AND h.dimension = 'poi_type' AND h.value = 'heritage_landmark'))
    UNION ALL
    SELECT p.area_id, x.value, p.lat, p.lng
      FROM curated_poi p
      JOIN curated_poi_attribute x ON x.poi_id = p.poi_id AND x.dimension = 'poi_type'
     WHERE p.status = 'active' AND p.area_id = ?1 AND p.poi_id NOT LIKE 'multibanco:%'
       AND x.value <> p.primary_poi_type
       AND NOT (x.value = 'historical_landmark' AND EXISTS (SELECT 1 FROM curated_poi_attribute h WHERE h.poi_id = p.poi_id AND h.dimension = 'poi_type' AND h.value = 'heritage_landmark'))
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
