/**
 * lanternCalls.ts — KAN-509: the Lantern calls when it has news. Pure rules,
 * no I/O.
 *
 * The dot means "there is something about a place here you can act on". It is
 * never a reminder, never a count, never about tasks. One thing qualifies: a
 * favourite brand is close by, outside or on a trip, within Nearby's 400 m,
 * open now, not already shown by Nearby, once per favourite per local day.
 */

import type { NearbyPlace } from './maps';
import type { PlacesMap } from './proximity';
import type { AreaNotice, LanternStateKind } from '../utils/lantern';
import { NEARBY_RADIUS, type Task } from '../types';
import { placeIsFavourite } from './favouritePlaces';
import { nearbyCardRows, placesForTask } from './nearbyContent';
import { brandKey } from './places';
import { isOpenNow } from './openingHours';
import { parseRestaurantFoodTypeFavouriteName } from './restaurantFoodTypes';
import { parseStoreSubtypeFavouriteName } from './storeSubtypes';

// ─── A favourite close by ────────────────────────────────────────────────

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
  /** The engine's Nearby places. */
  nearby: PlacesMap;
  /** Decides which of them Nearby puts on screen. */
  tasks: readonly Task[];
  /** Favourite key → the last local day its call showed. */
  shownOn: Record<string, string>;
  /** The call showing now, which keeps showing while it still holds. */
  activeKey: string | null;
  today: string;
  now: Date;
}

/** The places of a kind the Nearby card puts on screen: hero slides and grey rows. */
function shownByNearby(tasks: readonly Task[], nearby: PlacesMap, poiType: string): NearbyPlace[] {
  const { heroEntries, greyTasks } = nearbyCardRows(tasks, nearby);
  return [
    ...heroEntries.filter(entry => entry.poiType === poiType).map(entry => entry.places[0]),
    ...greyTasks.filter(task => task.poi === poiType).map(task => placesForTask(task, nearby[poiType] ?? [])[0]),
  ];
}

/** The closest favourite worth calling about, or null. */
export function resolveFavouriteNear(input: FavouriteNearInput): FavouriteNear | null {
  if (!favouriteGatesPass(input)) { return null; }
  let best: { fav: FavouriteNear; distance: number } | null = null;
  for (const fav of brandFavourites(input.favourites)) {
    const key = brandKey(fav.poiType, fav.name);
    if (input.shownOn[key] === input.today && key !== input.activeKey) { continue; }
    // KAN-628 — quiet only when the user can already see it on Nearby.
    if (shownByNearby(input.tasks, input.nearby, fav.poiType).some(place => placeIsFavourite(place, fav))) { continue; }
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
