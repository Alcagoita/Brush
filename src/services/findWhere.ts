/**
 * findWhere — KAN-528
 *
 * The pure rules behind "Not sure where?": which kinds the chips offer, how an
 * area the route found is worded, and which of the user's limits is allowed.
 * The screen only renders what these return; the request itself lives in
 * useFindWhere. Straight-line distances are always worded "About" — never a
 * route. Nothing here reads a rating, a popularity or anything commercial: the
 * route carries no such field.
 */

import { COPY } from '../constants/copy';
import type { CloudflareArea } from './cloudflarePoiFunctions';

/** The areas shown at a time. */
export const FIND_PAGE_SIZE = 3;
/** The Worker takes at most this many ids to leave out (`AREAS_MAX_EXCLUDE`), so paging stops there: nothing repeats, nothing fails. */
export const FIND_MAX_SHOWN = 50;
/** The Worker takes at most this many kinds in one question (`AREAS_MAX_TYPES`). */
export const FIND_MAX_KINDS = 8;
/** "A short walk apart": every chosen kind within this many metres of the others. */
export const AREA_COMPACT_M = 600;

/** How far the app looks, in metres. Snapped, never continuous: the answer is straight-line and "about". */
export const FIND_REACH_STEPS_M: readonly number[] = [2_000, 5_000, 10_000, 15_000, 25_000, 50_000];
export const FIND_REACH_DEFAULT_M = 5_000;
/** Up to this far a stop is a plain limit; past it, a stop is a band that starts at the stop before it. */
export const FIND_NEAR_LIMIT_M = 5_000;
export const FIND_REACH_MAX_M = 50_000;

/** The chips shown first, then the ones behind "More". Mandatory: playground and historical_landmark; heritage_landmark (castles, forts, palaces, monasteries) sits beside it (KAN-578). */
export const FIND_BASE_KINDS: readonly string[] = ['cafe', 'playground', 'historical_landmark', 'heritage_landmark', 'bakery', 'park', 'pharmacy'];
export const FIND_MORE_KINDS: readonly string[] = ['supermarket', 'restaurant', 'museum', 'beach', 'atm'];
/** KAN-602: the same two rows for a trip, which is a holiday rather than a day out. */
export const TRIP_BASE_KINDS: readonly string[] = ['beach', 'water_park', 'historical_landmark', 'heritage_landmark', 'museum', 'restaurant', 'luggage_storage', 'pharmacy'];
export const TRIP_MORE_KINDS: readonly string[] = ['zoo', 'aquarium', 'amusement_park', 'viewpoint', 'supermarket', 'currency_exchange', 'car_rental', 'atm'];

/** The nearest allowed step to a value (a stored or moved reach). */
export function snapReach(meters: number): number {
  return FIND_REACH_STEPS_M.reduce((best, step) => (Math.abs(step - meters) < Math.abs(best - meters) ? step : best));
}

/** One step further or closer; stays at the ends. */
export function stepReach(meters: number, direction: 1 | -1): number {
  const index = FIND_REACH_STEPS_M.indexOf(snapReach(meters)) + direction;
  return FIND_REACH_STEPS_M[Math.min(Math.max(index, 0), FIND_REACH_STEPS_M.length - 1)];
}

/**
 * Where a stop's band starts: 0 up to the near limit (everything inside the reach),
 * otherwise the stop before it, so "further" shows places further than the last stop.
 */
export function reachFloor(meters: number): number {
  const stop = snapReach(meters);
  if (stop <= FIND_NEAR_LIMIT_M) { return 0; }
  return FIND_REACH_STEPS_M[FIND_REACH_STEPS_M.indexOf(stop) - 1];
}

/** "Up to about 5 km from here", or "Between about 5 and 10 km from here" (or from the day's place). */
export function reachLine(meters: number, from: string | null, floorMeters = reachFloor(meters)): string {
  return COPY.goOut.find.reachLine(Math.round(meters / 1000), Math.round(floorMeters / 1000), from, meters >= FIND_REACH_MAX_M);
}

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
}

/** Combined name and city longer than this: the city goes first on the quiet line instead of beside the name. */
const CITY_BESIDE_NAME_MAX_CHARS = 24;

export type CityPlacement = 'none' | 'afterName' | 'firstOnLine';

/**
 * Where the municipality shows. None when it is unknown or is the area itself
 * (a town: "Alcobaça"), compared without accents or case. Beside the name when
 * the pair is short; otherwise first on the quiet line, so a long name never
 * wraps because of its city.
 */
export function cityPlacement(name: string, city: string | null): CityPlacement {
  if (!city || fold(city) === fold(name)) { return 'none'; }
  return `${name}, ${city}`.length > CITY_BESIDE_NAME_MAX_CHARS ? 'firstOnLine' : 'afterName';
}

export interface AreaRowModel {
  id: string;
  name: string;
  /** Printed after the name, in a muted weight, when it fits. */
  cityAfterName: string | null;
  /** The quiet line: what is there and how far (the city leads it when it did not fit beside the name). */
  line: string;
  area: CloudflareArea;
}

/**
 * The sentence under an area. Every chosen kind there and close together: a
 * short walk apart. Every kind there but spread: spread out. Otherwise what is
 * there, and the first kind that is not. `label` turns a kind into the word the
 * sentence uses.
 */
export function areaLine(area: CloudflareArea, chosenCount: number, label: (kind: string) => string): string {
  const find = COPY.goOut.find;
  const distance = find.about(area.distance);
  if (area.missing.length === 0) {
    if (chosenCount === 1) { return find.one(distance); }
    return find.complete(chosenCount, area.span <= AREA_COMPACT_M, distance);
  }
  return find.partial(area.found.map(label).join(', '), label(area.missing[0]), distance);
}

export function areaRow(area: CloudflareArea, chosenCount: number, label: (kind: string) => string): AreaRowModel {
  const placement = cityPlacement(area.name, area.city);
  const line = areaLine(area, chosenCount, label);
  return {
    id: area.id,
    name: area.name,
    cityAfterName: placement === 'afterName' ? area.city : null,
    line: placement === 'firstOnLine' && area.city ? COPY.goOut.find.cityFirst(area.city, line) : line,
    area,
  };
}
