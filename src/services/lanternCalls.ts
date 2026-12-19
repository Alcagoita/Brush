/**
 * lanternCalls.ts — KAN-509: the Lantern calls when it has news. Pure rules,
 * no I/O.
 *
 * The dot means "I learned or noticed something about a place". It is never
 * a reminder, never a count, never about tasks. Two things qualify:
 *
 *   1. A starred favourite brand is close by: outside or on a trip, within
 *      Nearby's 400 m, open now, not already shown by Nearby, once per
 *      favourite per local day.
 *   2. A brand just became one of the user's usuals: found by difference
 *      against the usuals already told, seeded silently on first run, shown
 *      until the light is tapped or the next local day ends.
 */

import type { NearbyPlace } from './maps';
import type { PlacesMap } from './proximity';
import type { AreaNotice, LanternStateKind } from '../utils/lantern';
import type { LanternUsualsState } from '../types';
import { NEARBY_RADIUS } from '../types';
import { brandKey } from './places';
import { isOpenNow } from './openingHours';
import { parseRestaurantFoodTypeFavouriteName } from './restaurantFoodTypes';
import { parseStoreSubtypeFavouriteName } from './storeSubtypes';
import { addLocalDays } from '../utils/date';

// ─── 1. A favourite close by ────────────────────────────────────────────────

export interface Brand { poiType: string; name: string }

/** Brand favourites only: a food type or a store type is a kind, not a place. */
export function brandFavourites(favourites: Brand[]): Brand[] {
  return favourites.filter(f =>
    parseRestaurantFoodTypeFavouriteName(f.name) == null
    && parseStoreSubtypeFavouriteName(f.name) == null
    && !f.name.startsWith('__'));
}

export interface FavouriteGateInput {
  lantern: LanternStateKind;
  areaNotice: AreaNotice | null;
  favourites: Brand[];
}

/** Outside or on a trip, with the area known: only then is the cache read. */
function favouriteGatesPass({ lantern, areaNotice }: FavouriteGateInput): boolean {
  return (lantern === 'outside' || lantern === 'trip') && areaNotice == null;
}

/** The kinds to look up in the cache, or none when the call cannot show. */
export function favouriteKinds(input: FavouriteGateInput): string[] {
  if (!favouriteGatesPass(input)) { return []; }
  return [...new Set(brandFavourites(input.favourites).map(f => f.poiType))];
}

export interface FavouriteNear {
  key: string;
  name: string;
  poiType: string;
  /** KAN-620 — the branch found close by: where "Show me the way" goes. Never stored. */
  lat: number;
  lng: number;
  /** The branch's closing minute (local), or null when always open: the call is checked again then. */
  closeMin: number | null;
}

export interface FavouriteNearInput extends FavouriteGateInput {
  /** The cache's places of the favourites' kinds around the settled position. */
  inReach: Record<string, NearbyPlace[]>;
  /** The engine's Nearby places (what Nearby already shows). */
  nearby: PlacesMap;
  /** Favourite key → the last local day its call showed. */
  shownOn: Record<string, string>;
  /** The call showing now, which keeps showing while it still holds. */
  activeKey: string | null;
  today: string;
  now: Date;
}

/**
 * A served place is a branch of this favourite: by the brand the API sent
 * when it sent one, by the name only for rows with no brand. Nothing is
 * derived from the name.
 */
export function placeIsFavourite(place: Pick<NearbyPlace, 'name' | 'brand'>, fav: Brand): boolean {
  return place.brand ? place.brand === fav.name : place.name === fav.name;
}

/** The closest favourite worth calling about, or null. */
export function resolveFavouriteNear(input: FavouriteNearInput): FavouriteNear | null {
  if (!favouriteGatesPass(input)) { return null; }
  let best: { fav: FavouriteNear; distance: number } | null = null;
  for (const fav of brandFavourites(input.favourites)) {
    const key = brandKey(fav.poiType, fav.name);
    if (input.shownOn[key] === input.today && key !== input.activeKey) { continue; }
    if ((input.nearby[fav.poiType] ?? []).some(place => placeIsFavourite(place, fav))) { continue; }
    for (const place of input.inReach[fav.poiType] ?? []) {
      if (!placeIsFavourite(place, fav)) { continue; }
      if (place.distanceMeters > NEARBY_RADIUS) { continue; }
      if (!isOpenNow(place, input.now, fav.poiType)) { continue; }
      if (!best || place.distanceMeters < best.distance) {
        best = { fav: { key, name: fav.name, poiType: fav.poiType, lat: place.lat, lng: place.lng, closeMin: place.closeMin ?? null }, distance: place.distanceMeters };
      }
    }
  }
  return best?.fav ?? null;
}

// ─── 2. A place that became your usual ──────────────────────────────────────

export interface UsualNewsResult {
  state: LanternUsualsState;
  /** The state differs from what was stored: write it. */
  changed: boolean;
}

/**
 * Folds the current usuals into what the user has been told. First run (no
 * stored state) records them all without a word. Otherwise anything new is
 * recorded as told at once, and the most recent one, the brand of the last
 * brush when it is among them, becomes the call. A call ends after the next
 * local day, or when its brand stops being a usual.
 */
export function foldUsualNews(
  stored: LanternUsualsState | undefined,
  usuals: Brand[],
  today: string,
  lastBrushedKey: string | null,
): UsualNewsResult {
  const current = usuals.map(u => ({ ...u, key: brandKey(u.poiType, u.name) }));
  if (!stored) {
    return { state: { told: [...new Set(current.map(u => u.key))], pending: null }, changed: true };
  }
  let changed = false;
  let pending = stored.pending ?? null;
  if (pending && (!usualCallLive(pending.since, today) || !current.some(u => u.key === pending!.key))) {
    pending = null;
    changed = true;
  }
  const told = new Set(stored.told);
  const fresh = current.filter(u => !told.has(u.key));
  if (fresh.length > 0) {
    for (const u of fresh) { told.add(u.key); }
    const chosen = fresh.find(u => u.key === lastBrushedKey) ?? fresh[0];
    pending = { key: chosen.key, poiType: chosen.poiType, name: chosen.name, since: today };
    changed = true;
  }
  return { state: changed ? { told: [...told], pending } : stored, changed };
}

/** Shown from the day it was found to the end of the next local day. */
export function usualCallLive(since: string, today: string): boolean {
  const last = addLocalDays(since, 1);
  return last != null && today <= last;
}

/** Tapped: the call is heard. */
export function usualNewsTapped(state: LanternUsualsState): LanternUsualsState {
  return { ...state, pending: null };
}
