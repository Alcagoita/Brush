/**
 * destinationResolver.ts — KAN-281 shared destination resolution.
 *
 * KAN-279 originally specced "reuse the KAN-279 resolver" but that resolver
 * doesn't exist — KAN-279 shipped simpler (a plain Maps search, no picked
 * destination). This module builds the real per-task resolver KAN-281 needs
 * to order stops and build a multi-stop directions URL.
 *
 * Resolution order per task, first match wins:
 *   1. Favourite brand for the task's POI type (KAN-304) — "your"
 *      place wins even if another candidate is closer.
 *   2. Nearest match in the offline habitat cache, within ROUTE_MAX_RADIUS_M.
 *   3. A pre-fetched live-search result for this POI type, if one was
 *      provided (the live search itself is NOT called from here — see
 *      resolveTripDestinations, which batches all unresolved types into at
 *      most one Places API call for the whole trip).
 *
 * `resolveTaskDestination` never calls the network for step 4 — it only
 * reads whatever `liveResults` the orchestrator already fetched. This keeps
 * it fixture-testable per branch without mocking a live API call inside it.
 */

import { queryHabitatCache } from './habitatCache';
import { getFavouriteForPoiType, type FavouriteBrand } from './favouritePlaces';
import { financialServiceTaskMatchesPlace } from './financialServiceKinds';
import { restaurantPlacesForTask } from './restaurantFoodTypes';
import { storePlacesForTask } from './storeSubtypes';
import type { NearbyPlace } from './maps';
import { unseenPlaces } from './asYouGo';
import type { PlacesMap } from './proximity';
import type { Task } from '../types';

/** Route search limit, shared by cache and live results; the POI API rejects larger radii. */
export const ROUTE_MAX_RADIUS_M = 4_500;

export type DestinationSource = 'favourite' | 'cache' | 'live';

export interface ResolvedPlace {
  /** Google Place ID (pinned/live) or the internal habitat cross-source id (learned/cache). */
  internalId: string;
  name: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  source: DestinationSource;
}

/**
 * Keeps only venues compatible with a task's optional subtype constraint.
 *
 * The same filtering is shared by the initial cache/live resolver and
 * KAN-291's local refresh cycle, so neither path can suggest the wrong
 * Store, Restaurant, or Financial Service subtype.
 */
export function filterRoutePlacesForTask(task: Task, places: NearbyPlace[]): NearbyPlace[] {
  const storeMatches = storePlacesForTask(task, places);
  const restaurantMatches = restaurantPlacesForTask(task, storeMatches);
  return unseenPlaces(task, restaurantMatches).filter(place => financialServiceTaskMatchesPlace(task, place));
}

/** Resolves one task to a matching favourite, cached, or pre-fetched live destination. */
export async function resolveTaskDestination(
  task: Task,
  coords: { lat: number; lng: number },
  favourites: FavouriteBrand[],
  liveResults: PlacesMap = {},
): Promise<ResolvedPlace | null> {
  if (!task.poi) { return null; }

  // The offline habitat candidates for this type, nearest first — shared by
  // the favourite-brand match (1) and the plain nearest fallback (3). Uncapped
  // (maxResultsPerType: null): a branch of the favourite brand could sit past the
  // default per-type cap and would otherwise be missed by the name match below.
  const candidates = filterRoutePlacesForTask(task, queryHabitatCache(
    coords.lat, coords.lng, [task.poi], ROUTE_MAX_RADIUS_M, { maxResultsPerType: null },
  )[task.poi] ?? []);

  // 1. Favourite — the brand the user picked for this type wins even if a
  // same-type stranger is closer (KAN-304: match by brand name, not place id).
  // Falls through if no branch of that brand is currently in range.
  const favourite = getFavouriteForPoiType(favourites, task.poi);
  if (favourite) {
    const match = candidates.find(c => c.name === favourite.name);
    if (match) {
      return {
        internalId:     match.placeId,
        name:           match.name,
        lat:            match.lat,
        lng:            match.lng,
        distanceMeters: match.distanceMeters,
        source:         'favourite',
      };
    }
  }

  // 2. Nearest matching place from the offline habitat cache.
  const cached = candidates[0];
  if (cached) {
    return {
      internalId:     cached.placeId,
      name:           cached.name,
      lat:            cached.lat,
      lng:            cached.lng,
      distanceMeters: cached.distanceMeters,
      source:         'cache',
    };
  }

  // 3. A pre-fetched live-search result for this type, if the orchestrator
  // supplied one (respects the same radius cap).
  const live = filterRoutePlacesForTask(task, liveResults[task.poi] ?? [])[0];
  if (live && live.distanceMeters <= ROUTE_MAX_RADIUS_M) {
    return {
      internalId:     live.placeId,
      name:           live.name,
      lat:            live.lat,
      lng:            live.lng,
      distanceMeters: live.distanceMeters,
      source:         'live',
    };
  }

  // 4. Nothing resolved anywhere within the cap.
  return null;
}
