/**
 * servablePlaces.ts — the places of one type that can serve the open tasks
 * right now: the task's food type, store subtype, financial kind and brand
 * respected, closed places out (KAN-318).
 *
 * Lifted out of proximity.ts's tick so the cluster row (KAN-504) applies
 * exactly the filters Nearby applies, without a runtime import from the
 * engine (which pulls notifee into Jest).
 */

import type { NearbyPlace } from './maps';
import type { Task } from '../types';
import { isOpenNow } from './openingHours';
import { filterBrandPlacesForTasks } from './brandDictionary';
import { filterFinancialServicePlacesForTasks } from './financialServiceKinds';
import {
  filterRestaurantPlacesForTasks,
  groupRestaurantPlaceCandidates,
  mergeRestaurantPlaceCandidates,
} from './restaurantFoodTypes';
import {
  filterStorePlacesForTasks,
  groupStorePlaceCandidates,
  mergeStorePlaceCandidates,
} from './storeSubtypes';

export interface ServablePlaces {
  /** Open places that serve at least one of the tasks, nearest first. */
  places: NearbyPlace[];
  /** Per food type, for the hero's candidate lists (restaurant only). */
  restaurantGroups: Array<{ places: NearbyPlace[] }>;
  /** Per store subtype, for the hero's candidate lists (store only). */
  storeGroups: Array<{ places: NearbyPlace[] }>;
}

/**
 * The places of one type that serve the open tasks, open or not (KAN-616):
 * every filter Nearby applies except the hours.
 */
export function servablePlacesAnyHours(
  poiType: string,
  rawPlaces: NearbyPlace[],
  undonePoiTasks: Task[],
): ServablePlaces {
  const restaurantGroups = groupRestaurantPlaceCandidates(poiType, rawPlaces, undonePoiTasks);
  const storeGroups = groupStorePlaceCandidates(poiType, rawPlaces, undonePoiTasks);
  const typedPlaces = poiType === 'restaurant'
    ? mergeRestaurantPlaceCandidates(restaurantGroups)
    : poiType === 'store'
      ? mergeStorePlaceCandidates(storeGroups)
      : filterFinancialServicePlacesForTasks(
        poiType,
        filterStorePlacesForTasks(poiType, filterRestaurantPlacesForTasks(poiType, rawPlaces, undonePoiTasks), undonePoiTasks),
        undonePoiTasks,
      );
  const places = filterBrandPlacesForTasks(poiType, typedPlaces, undonePoiTasks);
  return { places, restaurantGroups, storeGroups };
}

export function servablePlaces(
  poiType: string,
  rawPlaces: NearbyPlace[],
  undonePoiTasks: Task[],
  now: Date = new Date(),
): ServablePlaces {
  const { places, restaurantGroups, storeGroups } = servablePlacesAnyHours(poiType, rawPlaces, undonePoiTasks);
  // KAN-318: never surface a place that is closed right now. A place with no
  // known hours is always kept — closed is only ever asserted on a real
  // window. `poiType` is the searched type: an ATM search also returns bank
  // branches, whose 24h ATMs must not be hidden on the bank's closing time.
  return { places: places.filter(place => isOpenNow(place, now, poiType)), restaurantGroups, storeGroups };
}
