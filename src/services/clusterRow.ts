/**
 * clusterRow.ts — KAN-504: when Nearby is silent, say so, and offer the next
 * true thing out there. Pure rules, no I/O.
 *
 * Two outputs from one resolver:
 *   • `sentence` — the Lantern's "Nothing on your list close by." line.
 *   • `row` — the quiet cluster row: two or more tasks whose places sit close
 *     together (cluster form), else the single nearest place (nearest form).
 *
 * The places come from the habitat cache the caller already holds (a SQLite
 * read, never a request), filtered exactly as Nearby filters them
 * (servablePlaces). Nothing within NEARBY_RADIUS is ever offered: that is
 * Nearby's job, and when Nearby is silent it found nothing there.
 */

import type { NearbyPlace } from './maps';
import { getDistanceMeters } from './maps';
import type { PlacesMap } from './proximity';
import type { LanternStateKind } from '../utils/lantern';
import { CLUSTER_REACH_M, NEARBY_RADIUS, ROUTE_CLUSTER_RADIUS_M, type Task } from '../types';
import { computeErrandBundles } from './errandBundles';
import { servablePlaces, servablePlacesAnyHours } from './servablePlaces';
import { isOpenNow } from './openingHours';
import { getFavouriteForPoiType, type FavouriteBrand } from './favouritePlaces';
import { brandTaskMatchesPlace } from './brandDictionary';
import { restaurantTaskMatchesPlaceName } from './restaurantFoodTypes';
import { storeTaskMatchesPlaceName } from './storeSubtypes';
import { financialServiceTaskMatchesPlace } from './financialServiceKinds';

export type ClusterRow =
  | { kind: 'cluster'; tasks: Task[]; distanceM: number }
  | { kind: 'nearest'; task: Task; place: NearbyPlace; distanceM: number };

export interface ClusterRowResult {
  sentence: boolean;
  row: ClusterRow | null;
}

export interface ClusterRowInput {
  /** The engine's settled search position (getLastSearchCoords). */
  coords: { lat: number; lng: number } | null;
  /** The engine finished a search for this position. */
  nearbyReady: boolean;
  lantern: LanternStateKind;
  /** The Lantern is explaining a building or degraded area (KAN-349). */
  areaNotice: boolean;
  tasks: Task[];
  /** Nearby shows nothing: no Nearby card content and no errand bundle card. */
  nearbySilent: boolean;
  /** Cache places of the open tasks' kinds within CLUSTER_REACH_M. */
  inReach: Record<string, NearbyPlace[]>;
  /** The user's favourite brands (KAN-304): one outranks a nearer place of its type. */
  favourites: FavouriteBrand[];
  now?: Date;
}

const NOTHING: ClusterRowResult = { sentence: false, row: null };

/**
 * Places kept per kind once they are filtered: the nearest ones that can
 * solve a task. The cache is read uncapped, so a far branch of the brand a
 * task asks for is not crowded out by nearer places of the same type.
 */
export const CLUSTER_PLACES_PER_KIND = 50;

/** Open tasks tied to a place kind; birthdays are never errands. */
export function clusterRowTasks(tasks: Task[]): Task[] {
  return tasks.filter(task => !task.done && !!task.poi && task.kind !== 'birthday');
}

/** The kinds worth looking up in the cache. */
export function clusterRowKinds(tasks: Task[]): string[] {
  return [...new Set(clusterRowTasks(tasks).map(task => task.poi!))];
}

function gatesPass(input: ClusterRowInput, openTasks: Task[]): boolean {
  return input.coords != null
    && input.nearbyReady
    && (input.lantern === 'home' || input.lantern === 'outside' || input.lantern === 'trip'
      // No home set yet: a new user (KAN-641).
      || input.lantern === 'unset')
    && !input.areaNotice
    && openTasks.length > 0
    && input.nearbySilent;
}

/** Same task-to-place match the engine uses before it notifies (proximity.ts). */
function placeServesTask(task: Task, place: NearbyPlace): boolean {
  return restaurantTaskMatchesPlaceName(task, place)
    && storeTaskMatchesPlaceName(task, place)
    && financialServiceTaskMatchesPlace(task, place)
    && brandTaskMatchesPlace(task, place);
}

/**
 * A favourite brand represents its type when a branch of it is in reach (KAN-304:
 * by brand name, never a place id). Food-type and store-subtype favourites are
 * kinds, not brands, and are left alone here.
 */
function preferFavourite(poiType: string, places: NearbyPlace[], favourites: FavouriteBrand[]): NearbyPlace[] {
  const favourite = getFavouriteForPoiType(favourites, poiType);
  if (!favourite || favourite.name.startsWith('__')) { return places; }
  const index = places.findIndex(place => place.name === favourite.name);
  if (index <= 0) { return places; }
  return [places[index], ...places.slice(0, index), ...places.slice(index + 1)];
}

/**
 * KAN-616 — the open tasks whose place is close by (within Nearby's radius)
 * but closed now: a place that would serve the task if it were open. Read
 * from the same cache places as the row, nothing new.
 */
export function closedNearTaskIds(
  tasks: Task[],
  inReach: Record<string, NearbyPlace[]>,
  now: Date = new Date(),
): Set<string> {
  const openTasks = clusterRowTasks(tasks);
  const ids = new Set<string>();
  for (const kind of clusterRowKinds(openTasks)) {
    const raw = (inReach[kind] ?? []).filter(place => place.distanceMeters < NEARBY_RADIUS);
    if (raw.length === 0) { continue; }
    const closed = servablePlacesAnyHours(kind, raw, openTasks).places
      .filter(place => !isOpenNow(place, now, kind));
    if (closed.length === 0) { continue; }
    for (const task of openTasks) {
      if (task.poi === kind && closed.some(place => placeServesTask(task, place))) { ids.add(task.id); }
    }
  }
  return ids;
}

/**
 * KAN-616 — when the next place close by for an open task opens or closes,
 * so closedNearTaskIds can be read again then. Null when no window applies.
 */
export function nextHoursChange(
  tasks: Task[],
  inReach: Record<string, NearbyPlace[]>,
  now: Date = new Date(),
): Date | null {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let today: number | null = null;
  let tomorrow: number | null = null;
  for (const kind of clusterRowKinds(tasks)) {
    for (const place of inReach[kind] ?? []) {
      if (place.distanceMeters >= NEARBY_RADIUS) { continue; }
      const { openMin, closeMin } = place;
      if (openMin == null || closeMin == null || !Number.isFinite(openMin) || !Number.isFinite(closeMin) || closeMin <= openMin) { continue; }
      for (const m of [openMin, closeMin]) {
        if (m > nowMin && (today == null || m < today)) { today = m; }
      }
      if (tomorrow == null || openMin < tomorrow) { tomorrow = openMin; }
    }
  }
  const at = new Date(now);
  if (today != null) { at.setHours(0, today, 0, 0); return at; }
  if (tomorrow == null) { return null; }
  at.setDate(at.getDate() + 1);
  at.setHours(0, tomorrow, 0, 0);
  return at;
}

export function resolveClusterRow(input: ClusterRowInput): ClusterRowResult {
  const openTasks = clusterRowTasks(input.tasks);
  if (!gatesPass(input, openTasks)) { return NOTHING; }
  const { lat, lng } = input.coords!;
  const now = input.now ?? new Date();

  // Out there only: beyond Nearby's ruler, within the reach of an offer.
  const placesMap: PlacesMap = {};
  for (const kind of clusterRowKinds(openTasks)) {
    const raw = (input.inReach[kind] ?? [])
      .filter(place => place.distanceMeters >= NEARBY_RADIUS && place.distanceMeters <= CLUSTER_REACH_M)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
    const kindTasks = openTasks.filter(task => task.poi === kind);
    const places = servablePlaces(kind, raw, openTasks, now).places
      .filter(place => kindTasks.some(task => placeServesTask(task, place)))
      .slice(0, CLUSTER_PLACES_PER_KIND);
    if (places.length > 0) { placesMap[kind] = preferFavourite(kind, places, input.favourites); }
  }

  // Counted with One trip's own ruler (KAN-281), each task by a place that
  // solves it, so the trip the row opens can be planned.
  const top = computeErrandBundles(openTasks, placesMap, {
    radiusM: ROUTE_CLUSTER_RADIUS_M,
    serves: placeServesTask,
  })[0];
  if (top) {
    return {
      sentence: true,
      row: {
        kind: 'cluster',
        tasks: top.entries.map(entry => entry.task),
        distanceM: getDistanceMeters(lat, lng, top.anchor.lat, top.anchor.lng),
      },
    };
  }

  // The type is decided on true distance; a favourite brand only decides which
  // place stands for it (the hero's rule, KAN-230).
  let nearest: { task: Task; place: NearbyPlace } | null = null;
  let nearestDistance = Infinity;
  for (const [kind, places] of Object.entries(placesMap)) {
    if (!places?.length) { continue; }
    const trueNearest = Math.min(...places.map(place => place.distanceMeters));
    if (trueNearest >= nearestDistance) { continue; }
    const place = places[0];
    const task = openTasks.find(t => t.poi === kind && placeServesTask(t, place));
    if (!task) { continue; }
    nearest = { task, place };
    nearestDistance = trueNearest;
  }
  if (!nearest) { return { sentence: true, row: null }; }
  return { sentence: true, row: { kind: 'nearest', ...nearest, distanceM: nearest.place.distanceMeters } };
}

/**
 * The footer "One trip for all of these" (KAN-281) steps aside only when the
 * cluster row offers exactly its tasks: the same offer twice. Covering more
 * tasks, the footer is a different offer and stays.
 */
export function clusterRowCoversFooter(row: ClusterRow | null, footerTasks: Task[]): boolean {
  if (row?.kind !== 'cluster' || row.tasks.length !== footerTasks.length) { return false; }
  const ids = new Set(row.tasks.map(task => task.id));
  return footerTasks.every(task => ids.has(task.id));
}
