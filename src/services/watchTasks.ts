/**
 * watchTasks.ts — what the watch is told about the list (KAN-661).
 *
 * Open tasks only. The ones the user can solve right now come first, nearest
 * first, with the names of the places that fit them.
 */

import { resolvePoiIconType } from '../components/AppIcon/poi';
import { HERO_RADIUS_M, type Task } from '../types';
import { financialServiceTaskMatchesPlace } from './financialServiceKinds';
import type { NearbyPlace } from './maps';
import { placesForTask, taskMatchesAnyPlace } from './nearbyContent';
import { displayPlaceName } from './poiName';
import type { PlaceContext, PlacesMap } from './proximity';

const MAX_PLACES = 5;

export interface WatchTask {
  id:     string;
  title:  string;
  done:   boolean;
  /** Which of the app's icons to draw. Absent for a task without a place. */
  icon?:  string;
  /** Place names, nearest first, only when the nearest is at the user's feet. */
  places?: string[];
  /** When those places were found. The watch stops showing them once this is old. */
  nearAt?: number;
  lastWatchBrushAt?: number;
}

export interface WatchNearby {
  poiPlaces: PlacesMap;
  placeContext: PlaceContext;
  /** The last search failed, so the places held say nothing about now. */
  locationUnavailable: boolean;
  foundAt: number;
}

/** A place we only borrow from Google for a new town never leaves the phone (KAN-605). */
const isOurs = (place: NearbyPlace) => !place.placeId.startsWith('google:');

function placesNow(task: Task, near: WatchNearby): NearbyPlace[] {
  const inCentre = near.placeContext?.kind === 'centre' || near.placeContext?.kind === 'mall';
  // A centre goes by floors, which the watch doesn't show yet.
  if (!task.poi || inCentre || near.locationUnavailable) { return []; }
  const places = placesForTask(task, near.poiPlaces[task.poi] ?? [])
    .filter(place => isOurs(place) && financialServiceTaskMatchesPlace(task, place));
  if (!places.length || places[0].distanceMeters >= HERO_RADIUS_M) { return []; }
  return taskMatchesAnyPlace(task, places) ? places : [];
}

export function watchTasks(tasks: readonly Task[], near: WatchNearby): WatchTask[] {
  const rows = tasks.filter(task => !task.done).map(task => ({ task, places: placesNow(task, near) }));
  const distance = (row: typeof rows[number]) => row.places[0]?.distanceMeters ?? Number.MAX_VALUE;
  return rows
    .sort((a, b) => distance(a) - distance(b))
    .map(({ task, places }) => ({
      id: task.id,
      title: task.title,
      done: task.done,
      icon: task.poi ? resolvePoiIconType(task.poi) : undefined,
      ...(places.length > 0 && {
        places: [...new Set(places.map(displayPlaceName))].slice(0, MAX_PLACES),
        nearAt: near.foundAt,
      }),
      lastWatchBrushAt: task.lastWatchBrushAt,
    }));
}
