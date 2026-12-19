/**
 * nearbyContent.ts — what the Nearby card can show for a task, from one scan.
 * Shared by NearbyCard and Today (KAN-504), so both decide from the same scan
 * in the same render.
 */

import type { NearbyPlace } from './maps';
import type { PlacesMap } from './proximity';
import type { Task } from '../types';
import { restaurantPlacesForTask, restaurantTaskMatchesAnyPlace } from './restaurantFoodTypes';
import { storePlacesForTask, storeTaskMatchesAnyPlace } from './storeSubtypes';
import { financialServiceTaskMatchesPlace } from './financialServiceKinds';

/** The places of a task's type that fit its food type or store subtype. */
export function placesForTask(task: Task, places: NearbyPlace[]): NearbyPlace[] {
  if (task.poi === 'restaurant') { return restaurantPlacesForTask(task, places); }
  if (task.poi === 'store') { return storePlacesForTask(task, places); }
  return places;
}

export function taskMatchesAnyPlace(task: Task, places: NearbyPlace[]): boolean {
  if (task.poi === 'restaurant') { return restaurantTaskMatchesAnyPlace(task, places); }
  if (task.poi === 'store') { return storeTaskMatchesAnyPlace(task, places); }
  return true;
}

/** The Nearby card has something to show: an open task with a matching place in the scan. */
export function nearbyCardHasContent(tasks: Task[], poiPlaces: PlacesMap): boolean {
  return tasks.some(t => {
    if (t.done || !t.poi) { return false; }
    const places = placesForTask(t, poiPlaces[t.poi] ?? []);
    return places.length > 0 && taskMatchesAnyPlace(t, places);
  });
}

/** A task is nearby only when a nearby place matches its selected kind. */
export function taskHasNearbyPlace(task: Task, places: PlacesMap): boolean {
  if (!task.poi) { return false; }
  const nearbyPlaces = places[task.poi];
  return !!nearbyPlaces?.length
    && restaurantTaskMatchesAnyPlace(task, nearbyPlaces)
    && storeTaskMatchesAnyPlace(task, nearbyPlaces)
    && nearbyPlaces.some(place => financialServiceTaskMatchesPlace(task, place));
}
