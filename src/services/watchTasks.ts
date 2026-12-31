/**
 * watchTasks.ts — what the watch is told about the list (KAN-661).
 *
 * Open tasks only. The ones with a place close by come first, nearest first,
 * with the places and distances the Nearby card shows on the phone.
 */

import { resolvePoiIconType } from '../components/AppIcon/poi';
import { HERO_RADIUS_M, poiSearchFamily, type Task } from '../types';
import { financialServiceTaskMatchesPlace } from './financialServiceKinds';
import { formatDistance, type NearbyPlace } from './maps';
import { placesForTask, taskMatchesAnyPlace } from './nearbyContent';
import { displayPlaceName } from './poiName';
import type { PlaceContext, PlacesMap } from './proximity';
import { listLines } from './taskList';

const MAX_PLACES = 5;
/**
 * Characters of lists in one message. The watch takes 100 KB at most and would get
 * nothing at all past that, so the furthest tasks go without theirs: they still work
 * as tasks.
 */
const LISTS_MAX = 25_000;

export interface WatchLine { id: string; text: string; painted?: boolean; paintedAt?: number }

export interface WatchTask {
  id:     string;
  title:  string;
  done:   boolean;
  /** Which of the app's icons to draw. Absent for a task without a place. */
  icon?:  string;
  /** Its kind of place, so the watch never offers a second quick task of the same kind (KAN-702). */
  kind?:  string;
  /** Places close by that fit it, nearest first, with the distance as the phone writes it. */
  places?: { name: string; distance: string }[];
  /** The nearest one is at the user's feet: the phone's hero, not its "also close". */
  near?: boolean;
  /** When those places were found. The watch stops showing them once this is old. */
  nearAt?: number;
  lastWatchBrushAt?: number;
  /** The things on it, in the order they were written (KAN-710). */
  list?: WatchLine[];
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

function placesCloseBy(task: Task, near: WatchNearby): NearbyPlace[] {
  const inCentre = near.placeContext?.kind === 'centre' || near.placeContext?.kind === 'mall';
  // A centre goes by floors, which the watch doesn't show yet.
  if (!task.poi || inCentre || near.locationUnavailable) { return []; }
  const places = placesForTask(task, near.poiPlaces[task.poi] ?? [])
    .filter(place => isOurs(place) && financialServiceTaskMatchesPlace(task, place));
  return taskMatchesAnyPlace(task, places) ? places : [];
}

export function watchTasks(tasks: readonly Task[], near: WatchNearby): WatchTask[] {
  const rows = tasks.filter(task => !task.done).map(task => ({ task, places: placesCloseBy(task, near) }));
  let room = LISTS_MAX;
  const listOf = (task: Task): WatchLine[] | undefined => {
    const list = listLines(task).map(({ id, text, painted, paintedAt }) => ({ id, text, painted, paintedAt }));
    const size = JSON.stringify(list).length;
    if (list.length === 0 || size > room) { return undefined; }
    room -= size;
    return list;
  };
  const distance = (row: typeof rows[number]) => row.places[0]?.distanceMeters ?? Number.MAX_VALUE;
  return rows
    .sort((a, b) => distance(a) - distance(b))
    .map(({ task, places }) => ({
      id: task.id,
      title: task.title,
      done: task.done,
      icon: task.poi ? resolvePoiIconType(task.poi) : undefined,
      kind: task.poi ? poiSearchFamily(task.poi) : undefined,
      ...(places.length > 0 && {
        places: places
          .map(place => ({ name: displayPlaceName(place), distance: formatDistance(place.distanceMeters) }))
          .filter(({ name }, i, all) => all.findIndex(other => other.name === name) === i)
          .slice(0, MAX_PLACES),
        near: places[0].distanceMeters < HERO_RADIUS_M,
        nearAt: near.foundAt,
      }),
      lastWatchBrushAt: task.lastWatchBrushAt,
      list: listOf(task),
    }));
}
