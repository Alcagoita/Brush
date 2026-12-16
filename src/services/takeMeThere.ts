/**
 * takeMeThere.ts — KAN-279 "Take me there".
 *
 * The only in-app logic: is this task's POI type NOT in the Nearby list
 * right now (the same hero+grey set NearbyCard renders)? If so, it's far —
 * show the action. Reuses proximity.ts's own nearby state, so there's no
 * separate distance computation to get wrong or fall out of sync.
 *
 * No destination resolution/ranking — tapping opens a Maps text search
 * anchored at the current position; Maps finds the nearest match itself. The
 * search asks for what the task asks for: its brand, else its kind of shop or
 * food, else the place type.
 * Shared here so the edit-screen header action and each Today row's icon
 * stay in sync (same label, same a11y phrasing, same tap behavior).
 */

import { isCatalogPoiType, poiCatalogLabel } from '../types';
import { localPoiLabel } from './poiTypeCache';
import { getPositionLowAccuracy } from './geolocation';
import { openMapsSearch } from './maps';
import { getNearbyPlacesOfType } from './proximity';
import { taskHasNearbyPlace } from './nearbyContent';
import { COPY, getCopyLanguage } from '../constants/copy';
import { storeTaskSubtype } from './storeSubtypes';
import { restaurantTaskFoodType, restaurantFoodTypeDisplayLabel } from './restaurantFoodTypes';
import { financialServiceTaskKind, financialServiceKindDisplayLabel } from './financialServiceKinds';
import type { Task } from '../types';

type MapsTask = Pick<Task, 'poi' | 'title' | 'poiBrand' | 'storeSubtype' | 'restaurantFoodType' | 'financialServiceKind'>;

/** The same question the Today list asks: is a place that solves this task nearby? */
export function isTaskFarAway(task: Task): boolean {
  return !!task.poi && !taskHasNearbyPlace(task, { [task.poi]: getNearbyPlacesOfType(task.poi) });
}

/** Human label for a POI type — catalog label for the 16 built-ins, the
 *  localized custom-category label otherwise. Used both as the Maps search
 *  query text and in the a11y phrasing below. */
export function getPoiSearchLabel(poiType: string): string {
  return isCatalogPoiType(poiType) ? poiCatalogLabel(poiType) : localPoiLabel(poiType);
}

export function getTakeMeThereA11yLabel(poiType: string): string {
  // A sentence about one place: the singular of a landmark kind, never its chip plural (KAN-578).
  return COPY.takeMeThere.a11yFor(COPY.poiCatalogSingular[poiType] ?? getPoiSearchLabel(poiType));
}

/** What Maps is asked for: a bookshop task must not search for any store. */
export function getTaskSearchLabel(task: MapsTask): string {
  if (task.poiBrand) { return task.poiBrand; }
  const language = getCopyLanguage();
  const storeKind = storeTaskSubtype(task);
  if (storeKind && COPY.takeMeThere.storeSearch[storeKind]) { return COPY.takeMeThere.storeSearch[storeKind]; }
  const food = task.poi === 'restaurant' ? restaurantTaskFoodType(task) : null;
  if (food) { return COPY.takeMeThere.restaurantSearch(restaurantFoodTypeDisplayLabel(food, language)); }
  const service = financialServiceTaskKind(task);
  if (service) { return financialServiceKindDisplayLabel(service, language); }
  return getPoiSearchLabel(task.poi!);
}

/**
 * Fetches the current position and opens a Maps search for what `task` needs —
 * shared by the edit-screen header action and each Today row's icon.
 */
export async function openTakeMeThereMaps(task: MapsTask): Promise<void> {
  if (!task.poi) { return; }
  const coords = await getPositionLowAccuracy();
  await openMapsSearch(coords.lat, coords.lng, getTaskSearchLabel(task));
}
