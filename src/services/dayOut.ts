/**
 * dayOut.ts — what the app knows about the place of a day out (KAN-414).
 *
 * The app answers "where", never "what": for each kind of place on the card,
 * how many of that kind it knows around the chosen place. A count and a
 * place name only — no shop names, no distances. Nothing found here is
 * stored: no habitat-cache writes, no area downloads.
 */

import type { Task } from '../types';
import { cloudflarePoiAllProxy, type CloudflareNearbyRequest } from './cloudflarePoiFunctions';
import { HABITAT_RADIUS_M, queryHabitatCache } from './habitatCache';
import { getDistanceMeters } from './geoDistance';
import { poiTypeRequiresBrand } from './brandDictionary';
import { reportHandledError } from './crashlytics';

/** How far around the chosen place a day's things are looked for. */
export const DAY_AREA_RADIUS_M = 1_500;

/** Places asked for per kind: enough to count, small enough to stay light. */
export const LOOKUP_LIMIT_PER_KIND = 20;

/**
 * KAN-573: a count at the lookup cap may be cut short, and the phone's own
 * store counts past it, so the same place could read 20 one time and 34 the
 * next. At or above the cap the app says "plenty" and never shows a number.
 */
export function isPlenty(n: number): boolean {
  return n >= LOOKUP_LIMIT_PER_KIND;
}

export interface Coords { lat: number; lng: number }

/** A kind of place on the card: its type, and the brand when the type needs one to match. */
export interface PlaceKind { poi: string; poiBrand?: string }

/** Known places per kind key; `null` means no answer (offline, error), which says nothing. */
export type KnownCounts = Record<string, number | null>;

/** Bank needs its brand to match; every other type is looked up by type alone. */
export function placeKindKey(kind: PlaceKind): string {
  return kind.poiBrand && (poiTypeRequiresBrand(kind.poi) || kind.poi === 'gym')
    ? `${kind.poi}:${kind.poiBrand}`
    : kind.poi;
}

/** Is the user already at the chosen place? No fix means no. */
export function isAtPlace(position: Coords | null, place: Coords): boolean {
  return position != null
    && getDistanceMeters(position.lat, position.lng, place.lat, place.lng) <= DAY_AREA_RADIUS_M;
}

/** The whole day's area sits inside what the phone already learned around the user. */
function insideHeldArea(position: Coords | null, place: Coords): boolean {
  return position != null
    && getDistanceMeters(position.lat, position.lng, place.lat, place.lng) + DAY_AREA_RADIUS_M <= HABITAT_RADIUS_M;
}

/**
 * Counts known places for each kind around `place`. The phone's own store
 * answers first when the area is inside it; a kind it holds none of is asked
 * of Brush's own source in one request, because an empty local answer cannot
 * be stood behind as "none". A failed request leaves those kinds `null`.
 */
export async function lookupKnownCounts(
  place: Coords,
  kinds: PlaceKind[],
  position: Coords | null,
): Promise<KnownCounts> {
  const byKey = new Map<string, PlaceKind>();
  for (const kind of kinds) { byKey.set(placeKindKey(kind), kind); }
  const counts: KnownCounts = {};
  if (byKey.size === 0) { return counts; }

  const toAsk: PlaceKind[] = [];
  if (insideHeldArea(position, place)) {
    const plain = [...byKey.entries()].filter(([key, kind]) => key === kind.poi).map(([, kind]) => kind.poi);
    const held = queryHabitatCache(place.lat, place.lng, plain, DAY_AREA_RADIUS_M, { maxResultsPerType: null });
    for (const [key, kind] of byKey) {
      const n = key === kind.poi ? held[kind.poi]?.length ?? 0 : 0;
      if (n > 0) { counts[key] = n; } else { toAsk.push(kind); }
    }
  } else {
    toAsk.push(...byKey.values());
  }

  if (toAsk.length === 0) { return counts; }

  const requests: CloudflareNearbyRequest[] = toAsk.map(kind => ({
    key: placeKindKey(kind),
    type: kind.poi,
    ...(placeKindKey(kind) !== kind.poi ? { brand: kind.poiBrand } : {}),
  }));
  try {
    const response = await cloudflarePoiAllProxy(place.lat, place.lng, DAY_AREA_RADIUS_M, requests, LOOKUP_LIMIT_PER_KIND);
    for (const request of requests) {
      const rows = response.results?.[request.key];
      counts[request.key] = Array.isArray(rows) ? rows.length : null;
    }
  } catch (err) {
    reportHandledError('[dayOut] counting places failed', err);
    for (const request of requests) { counts[request.key] = null; }
  }
  return counts;
}

/**
 * The user's own open tasks a day out could carry: a place type, no other
 * day, and nothing the lookup cannot check (a cuisine, a store kind or brand,
 * a typed gym name). Checking less would claim more than the app knows.
 */
export function bringAlongCandidates(tasks: Task[]): Task[] {
  return tasks.filter(task =>
    !task.done
    && !!task.poi
    && !task.outingId
    && !task.kind
    && !task.restaurantFoodType
    && !task.financialServiceKind
    && !task.storeSubtype
    && !task.poiNameQuery
    && !(task.poi === 'store' && task.poiBrand),
  );
}

/** Of the candidates, those the place serves — a kind with at least one known place. */
export function tasksThePlaceServes(candidates: Task[], counts: KnownCounts): Task[] {
  return candidates.filter(task => {
    const n = counts[placeKindKey({ poi: task.poi!, poiBrand: task.poiBrand })];
    return typeof n === 'number' && n > 0;
  });
}
