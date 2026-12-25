/**
 * oneTripForAll.ts — KAN-281 "One trip for all of these".
 *
 * Orchestrates destinationResolver.ts across a whole trip, then orders the
 * resolved stops. Two hard rules (decided 2026-07-16):
 *
 *   - The legacy `resolveTripDestinations` flow makes at most one Places API
 *     call. The far-task itinerary below instead uses one lookup for anchors
 *     and one bounded lookup for companions around the chosen anchor.
 *   - We never compute routes — Google does. Ordering here is a trivial
 *     client-side greedy nearest-neighbor pass over straight-line distance,
 *     purely to pick a sensible stop sequence before handing off.
 *
 * KAN-282 note (2026-07-19): mall discovery for the "All in one place" card
 * is NOT done here and adds no call of its own. After a long detour that
 * tried piggybacking `shopping_mall` onto (or beside) this Google call, mall
 * detection moved entirely onto OSM data — the offline habitat cache, which
 * proximity's background refresh and trip-area downloads already populate
 * with `shop=mall` way/relation footprints (including their area, for the
 * big-vs-small filter). Google's Nearby Search was both a noise source
 * (individual stores mistagged `shopping_mall`, with no geometry to tell a
 * real mall's footprint from a point) and a 20-result-cap liability, so it
 * no longer participates in mall discovery at all. See mallRoute.ts.
 */

import NetInfo from '@react-native-community/netinfo';
import { searchNearbyPlaces, getDistanceMeters, type NearbyPlace } from './maps';
import { orderStopsNearestFirst } from './routeHandoff';
import { getTaughtPlaces } from './firestore';
import { queryHabitatCache } from './habitatCache';
import { filterRoutePlacesForTask, resolveTaskDestination, ROUTE_MAX_RADIUS_M, type ResolvedPlace } from './destinationResolver';
import { buildNearbySearchRequests } from './nearbySearchRequests';
import type { PlacesMap } from './proximity';
import { ROUTE_CLUSTER_RADIUS_M, type Task } from '../types';
import { reportHandledError } from './crashlytics';

/** Google Maps' directions URL supports ~9 waypoints total. */
export const MAX_WAYPOINTS = 9;
/** Bounds local route enumeration so a large cache cannot stall refresh. */
export const MAX_LOCAL_ALTERNATIVES = 100;
/** Maximum distance between the chosen far-away anchor and the companion stops. */
export { ROUTE_CLUSTER_RADIUS_M };
/** The POI API rejects radii above 4.5 km, even though legacy resolution allows 5 km. */
const ROUTE_SEARCH_RADIUS_M = Math.min(ROUTE_MAX_RADIUS_M, 4_500);
/** The POI API's maximum per-request result count; a full bucket is not exhaustive. */
const MAX_ANCHOR_RESULTS_PER_REQUEST = 50;
/** Keeps local combination search responsive while still considering a useful local neighbourhood. */
const MAX_CANDIDATES_PER_REQUIREMENT = 5;
const MAX_ROUTE_EVALUATIONS = 10_000;

/** Stop awaiting an in-flight lookup when its screen closes; do not start more lookups. */
function awaitUnlessAborted<T>(request: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) { return request; }
  if (signal.aborted) { return Promise.reject(new Error('Trip search cancelled')); }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      reject(new Error('Trip search cancelled'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    request.then(
      value => { signal.removeEventListener('abort', onAbort); resolve(value); },
      error => { signal.removeEventListener('abort', onAbort); reject(error); },
    );
  });
}

export interface TripStop {
  task: Task;
  place: ResolvedPlace;
}

export interface TripPlan {
  /** Ordered, capped at MAX_WAYPOINTS, nearest-first greedy path from `origin`. */
  stops: TripStop[];
  /** Eligible tasks that resolved to nowhere, or were cut by the waypoint cap. */
  excludedCount: number;
  /** Sum of straight-line legs (origin -> stop1 -> stop2 -> ... -> last), meters. */
  totalDistanceMeters: number;
  /** True only when every known far anchor was checked without a qualifying route. */
  searchExhausted?: boolean;
}

/**
 * Checks far-task POIs nearest-first within each task type, stopping at the
 * first 200 m cluster that covers at least 80% of eligible tasks.
 */
export async function planTripAroundFarTask(
  tasks: Task[],
  origin: { lat: number; lng: number },
  farTaskIds: readonly string[],
  signal?: AbortSignal,
): Promise<TripPlan> {
  const eligible = tasks.filter(task => !task.done && task.kind !== 'birthday' && task.poi);
  if (signal?.aborted) { return emptyTrip(eligible.length); }
  const farTasks = eligible.filter(task => farTaskIds.includes(task.id));
  if (farTasks.length === 0) { return emptyTrip(eligible.length, true); }

  const farTypes = [...new Set(farTasks.map(task => task.poi as string))];
  const farRequests = buildNearbySearchRequests(farTasks);
  const liveAnchorSearch = await awaitUnlessAborted(searchNearbyPlaces(
    origin.lat, origin.lng, farTypes, ROUTE_SEARCH_RADIUS_M, farRequests, MAX_ANCHOR_RESULTS_PER_REQUEST,
  ), signal).catch(err => {
    if (!signal?.aborted) { reportHandledError('[oneTripForAll] search failed', err); }
    return null;
  });
  if (signal?.aborted) { return emptyTrip(eligible.length); }
  const liveAnchors = liveAnchorSearch?.results ?? {} as PlacesMap;
  const cachedAnchors = queryHabitatCache(origin.lat, origin.lng, farTypes, ROUTE_SEARCH_RADIUS_M, { maxResultsPerType: null });
  let searchComplete = (liveAnchorSearch?.source === 'cloudflare' || liveAnchorSearch?.cloudflareSettledEmpty === true)
    && farTypes.every(type => (liveAnchors[type] ?? []).length < MAX_ANCHOR_RESULTS_PER_REQUEST);
  let canSearchLiveCompanions = true;
  const seenPlaceIds = new Set<string>();
  const candidatesByTask = farTasks.map(task => ({
    task,
    places: [...filterRoutePlacesForTask(task, liveAnchors[task.poi as string] ?? []), ...cachedPlacesForTask(task, cachedAnchors)]
      .filter(place => place.distanceMeters > ROUTE_CLUSTER_RADIUS_M)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, MAX_ANCHOR_RESULTS_PER_REQUEST),
  })).sort((a, b) => (a.places[0]?.distanceMeters ?? Infinity) - (b.places[0]?.distanceMeters ?? Infinity));

  for (const { task: anchorTask, places } of candidatesByTask) {
    for (const anchor of places) {
      if (signal?.aborted) { return emptyTrip(eligible.length); }
      if (seenPlaceIds.has(anchor.placeId)) { continue; }
      seenPlaceIds.add(anchor.placeId);
      const companionTasks = eligible.filter(task => task.id !== anchorTask.id);
      const companionTypes = [...new Set(companionTasks.map(task => task.poi as string))];
      const cachedCompanions = queryHabitatCache(
        anchor.lat, anchor.lng, companionTypes, ROUTE_CLUSTER_RADIUS_M, { maxResultsPerType: null },
      );
      const cachedPlan = planAroundAnchor(eligible, origin, anchorTask, anchor, task => cachedPlacesForTask(task, cachedCompanions));
      if (cachedPlan.stops.length > 0) { return cachedPlan; }

      let liveCompanionSearch: Awaited<ReturnType<typeof searchNearbyPlaces>> | null = null;
      if (canSearchLiveCompanions) {
        try {
          liveCompanionSearch = await awaitUnlessAborted(searchNearbyPlaces(
            anchor.lat, anchor.lng, companionTypes, ROUTE_CLUSTER_RADIUS_M,
            buildNearbySearchRequests(companionTasks),
          ), signal);
        } catch (err) {
          if (!signal?.aborted) { reportHandledError('[oneTripForAll] search failed', err); }
          canSearchLiveCompanions = false;
        }
        if (signal?.aborted) { return emptyTrip(eligible.length); }
        if (liveCompanionSearch?.source !== 'cloudflare' && liveCompanionSearch?.cloudflareSettledEmpty !== true) {
          searchComplete = false;
        }
      }
      const liveCompanions = liveCompanionSearch?.results ?? {} as PlacesMap;
      const plan = planAroundAnchor(eligible, origin, anchorTask, anchor, task => [
        ...filterRoutePlacesForTask(task, liveCompanions[task.poi as string] ?? []),
        ...cachedPlacesForTask(task, cachedCompanions),
      ]);
      if (plan.stops.length > 0) { return plan; }
    }
  }
  return emptyTrip(eligible.length, searchComplete);
}

/** Deduplicates and bounds far-task venues for the cached alternative cycle. */
function listFarAnchors(
  eligible: Task[],
  farTaskIds: readonly string[],
  candidatesForTask: (task: Task) => NearbyPlace[],
): Array<{ task: Task; place: NearbyPlace }> {
  const seenPlaceIds = new Set<string>();
  return eligible
    .filter(task => farTaskIds.includes(task.id))
    .flatMap(task => candidatesForTask(task)
      .filter(place => place.distanceMeters > ROUTE_CLUSTER_RADIUS_M)
      .map(place => ({ task, place })))
    .sort((a, b) => a.place.distanceMeters - b.place.distanceMeters)
    .filter(anchor => {
      if (seenPlaceIds.has(anchor.place.placeId)) { return false; }
      seenPlaceIds.add(anchor.place.placeId);
      return true;
    })
    .slice(0, MAX_LOCAL_ALTERNATIVES);
}

/** Resolve companions near one far anchor, accepting only a capped 80%-coverage trip. */
function planAroundAnchor(
  eligible: Task[],
  origin: { lat: number; lng: number },
  anchorTask: Task,
  anchor: NearbyPlace,
  candidatesForTask: (task: Task) => NearbyPlace[],
  alternativeIndex = 0,
): TripPlan {
  const resolved: TripStop[] = [];
  for (const task of eligible) {
    const candidates = task.id === anchorTask.id
      ? [anchor]
      : candidatesForTask(task).filter(place =>
        getDistanceMeters(anchor.lat, anchor.lng, place.lat, place.lng) <= ROUTE_CLUSTER_RADIUS_M,
      );
    const place = candidates[alternativeIndex % candidates.length];
    if (!place) { continue; }
    resolved.push({ task, place: { internalId: place.placeId, name: place.name, lat: place.lat, lng: place.lng, distanceMeters: getDistanceMeters(origin.lat, origin.lng, place.lat, place.lng), source: 'cache' } });
  }
  const minimumStops = Math.ceil(Math.min(eligible.length, MAX_WAYPOINTS) * 0.8);
  if (resolved.length < minimumStops) { return emptyTrip(eligible.length); }
  const plan = planTrip(origin, resolved, eligible.length - resolved.length);
  return plan.stops.length >= minimumStops ? plan : emptyTrip(eligible.length);
}

/** No qualifying anchored itinerary exists for these eligible tasks. */
function emptyTrip(excludedCount: number, searchExhausted = false): TripPlan {
  return { stops: [], excludedCount, totalDistanceMeters: 0, searchExhausted };
}

/**
 * Finds the shortest straight-line walk through one locally cached candidate
 * for every requested task. Candidate choice and stop order are optimized
 * together; no network or persisted itinerary state is involved.
 */
export function planBestLocalTrip(
  tasks: Task[],
  coords: { lat: number; lng: number },
): TripPlan {
  const eligible = tasks.filter(t => !t.done && t.kind !== 'birthday' && t.poi).slice(0, MAX_WAYPOINTS);
  const excludedByCap = tasks.filter(t => !t.done && t.kind !== 'birthday' && t.poi).length - eligible.length;
  const types = [...new Set(eligible.map(task => task.poi as string))];
  const cached = queryHabitatCache(coords.lat, coords.lng, types, ROUTE_MAX_RADIUS_M, { maxResultsPerType: null });
  const candidatesByTask = eligible.map(task => cachedPlacesForTask(task, cached).slice(0, MAX_CANDIDATES_PER_REQUIREMENT));

  if (eligible.length === 0 || candidatesByTask.some(candidates => candidates.length === 0)) {
    return { stops: [], excludedCount: eligible.length + excludedByCap, totalDistanceMeters: 0 };
  }

  let best: TripPlan | null = null;
  let evaluations = 0;
  const chosen: TripStop[] = [];
  const consider = () => {
    const permutations = permute(chosen);
    for (const ordered of permutations) {
      if (evaluations++ >= MAX_ROUTE_EVALUATIONS) { return; }
      const totalDistanceMeters = routeDistance(coords, ordered);
      if (!best || totalDistanceMeters < best.totalDistanceMeters) {
        best = { stops: ordered, excludedCount: excludedByCap, totalDistanceMeters };
      }
    }
  };
  const choose = (taskIndex: number) => {
    if (evaluations >= MAX_ROUTE_EVALUATIONS) { return; }
    if (taskIndex === eligible.length) { consider(); return; }
    for (const candidate of candidatesByTask[taskIndex]) {
      chosen.push({
        task: eligible[taskIndex],
        place: { internalId: candidate.placeId, name: candidate.name, lat: candidate.lat, lng: candidate.lng, distanceMeters: candidate.distanceMeters, source: 'cache' },
      });
      choose(taskIndex + 1);
      chosen.pop();
      if (evaluations >= MAX_ROUTE_EVALUATIONS) { return; }
    }
  };
  choose(0);
  return best ?? { stops: [], excludedCount: eligible.length + excludedByCap, totalDistanceMeters: 0 };
}

/** Calculates the straight-line length of an already ordered local itinerary. */
function routeDistance(origin: { lat: number; lng: number }, stops: readonly TripStop[]): number {
  let total = 0;
  let previous = origin;
  for (const stop of stops) {
    total += getDistanceMeters(previous.lat, previous.lng, stop.place.lat, stop.place.lng);
    previous = stop.place;
  }
  return total;
}

/** Returns every visit order for the small, waypoint-capped stop set. */
function permute<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) { return [Array.from(items)]; }
  const result: T[][] = [];
  for (let index = 0; index < items.length; index++) {
    const remaining = [...items.slice(0, index), ...items.slice(index + 1)];
    for (const suffix of permute(remaining)) { result.push([items[index], ...suffix]); }
  }
  return result;
}

/**
 * Raw local-cycle indices for distinct, valid route variants.
 *
 * Each POI type advances through its nearby cached places in lockstep, just
 * like Nearby's "Try another place" cycle. The least common multiple makes
 * the sequence return to its first combination only after every type is back
 * at its first place. This is deliberately in-memory UI state only; nothing
 * about a route suggestion is persisted.
 */
export function getLocalTripAlternativeCount(
  tasks: Task[],
  coords: { lat: number; lng: number },
  farTaskIds: readonly string[],
): number[] {
  const eligibleTypes = [...new Set(tasks
    .filter(t => !t.done && t.kind !== 'birthday' && t.poi)
    .map(t => t.poi as string))];
  if (eligibleTypes.length === 0) { return []; }

  const cached = queryHabitatCache(
    coords.lat, coords.lng, eligibleTypes, ROUTE_SEARCH_RADIUS_M, { maxResultsPerType: null },
  );
  const eligible = tasks.filter(t => !t.done && t.kind !== 'birthday' && t.poi);
  const anchors = listFarAnchors(eligible, farTaskIds, task => cachedPlacesForTask(task, cached));
  if (anchors.length === 0) { return []; }
  const cycleLength = [anchors.length, ...eligible
    .map(task => cachedPlacesForTask(task, cached).length)
    .filter(count => count > 0)];
  for (const anchor of anchors) {
    for (const task of eligible) {
      if (task.id === anchor.task.id) { continue; }
      const count = cachedPlacesForTask(task, cached).filter(place =>
        getDistanceMeters(anchor.place.lat, anchor.place.lng, place.lat, place.lng) <= ROUTE_CLUSTER_RADIUS_M,
      ).length;
      if (count > 0) { cycleLength.push(count); }
    }
  }

  const rawCycleLength = cycleLength.reduce(
    (total, count) => boundedLeastCommonMultiple(total, count, MAX_LOCAL_ALTERNATIVES),
    1,
  );
  const visibleRoutes = new Set<string>();
  const indices: number[] = [];
  for (let index = 0; index < rawCycleLength; index++) {
    const plan = planCachedTripAlternative(eligible, coords, cached, farTaskIds, index);
    if (plan.stops.length === 0) { continue; }
    const signature = placeIdSetSignature(plan);
    if (visibleRoutes.has(signature)) { continue; }
    visibleRoutes.add(signature);
    indices.push(index);
  }
  return indices;
}

/**
 * Rebuild one alternative using only the POIs already in the habitat cache.
 * It never reads favourites or makes a Places request, so refresh remains
 * a fully local operation even while offline.
 */
export function planLocalTripAlternative(
  tasks: Task[],
  coords: { lat: number; lng: number },
  farTaskIds: readonly string[],
  alternativeIndex: number,
): TripPlan {
  const eligible = tasks.filter(t => !t.done && t.kind !== 'birthday' && t.poi);
  const eligibleTypes = [...new Set(eligible.map(t => t.poi as string))];
  const cached = queryHabitatCache(
    coords.lat, coords.lng, eligibleTypes, ROUTE_SEARCH_RADIUS_M, { maxResultsPerType: null },
  );

  return planCachedTripAlternative(eligible, coords, cached, farTaskIds, alternativeIndex);
}

/** Builds one capped route from a previously read local cache snapshot. */
function planCachedTripAlternative(
  eligible: Task[],
  coords: { lat: number; lng: number },
  cached: PlacesMap,
  farTaskIds: readonly string[],
  alternativeIndex: number,
): TripPlan {
  const anchors = listFarAnchors(eligible, farTaskIds, task => cachedPlacesForTask(task, cached));
  if (anchors.length === 0) { return emptyTrip(eligible.length); }
  const anchor = anchors[alternativeIndex % anchors.length];
  return planAroundAnchor(
    eligible, coords, anchor.task, anchor.place,
    task => cachedPlacesForTask(task, cached), alternativeIndex,
  );
}

/** Applies each task's optional subtype constraint to cached candidates. */
function cachedPlacesForTask(task: Task, cached: PlacesMap) {
  return filterRoutePlacesForTask(task, uniqueCachedPlaces(cached[task.poi as string]));
}

/** Stable identity for the visible venue set; stop ordering alone is not a new route. */
function placeIdSetSignature(plan: TripPlan): string {
  return [...new Set(plan.stops.map(stop => stop.place.internalId))].sort().join('\u0000');
}

/** Same place under two cached rows still counts as one venue in a route. */
function uniqueCachedPlaces<T extends { placeId: string }>(places: T[] | undefined): T[] {
  const byPlaceId = new Map<string, T>();
  for (const place of places ?? []) {
    if (!byPlaceId.has(place.placeId)) { byPlaceId.set(place.placeId, place); }
  }
  return [...byPlaceId.values()];
}

/** Euclidean greatest-common-divisor calculation for route-cycle lengths. */
function greatestCommonDivisor(a: number, b: number): number {
  while (b !== 0) { [a, b] = [b, a % b]; }
  return a;
}

/**
 * Cycle length at which two cached POI lists return to their first pairing,
 * saturated at the local enumeration limit before multiplication can overflow.
 */
function boundedLeastCommonMultiple(a: number, b: number, limit: number): number {
  const factor = b / greatestCommonDivisor(a, b);
  const safeLimit = Math.min(limit, Number.MAX_SAFE_INTEGER);
  return a > Math.floor(safeLimit / factor) ? safeLimit : a * factor;
}

async function isOnline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected !== false && state.isInternetReachable !== false;
  } catch {
    // Unknown connection: plan from what the phone holds.
    return false;
  }
}

/**
 * Resolves a destination for every eligible task (undone, not birthday, has
 * a poi), batching at most one live search for whatever's left unresolved
 * after the local-only pass. Never throws — a failed live search just means
 * fewer tasks resolve, same as no candidate existing at all.
 */
export async function resolveTripDestinations(
  tasks: Task[],
  coords: { lat: number; lng: number },
  uid: string,
): Promise<{ resolved: TripStop[]; excludedCount: number }> {
  const eligible = tasks.filter(t => !t.done && t.kind !== 'birthday' && t.poi);

  const favourites = await getTaughtPlaces(uid).catch(err => {
    reportHandledError('[oneTripForAll] favourites failed', err);
    return [];
  });

  const localPass = await Promise.all(eligible.map(async task => ({
    task,
    place: await resolveTaskDestination(task, coords, favourites),
  })));

  const unresolvedTypes = [...new Set(
    localPass.filter(r => r.place === null).map(r => r.task.poi as string),
  )];

  // The one live search: only for POI types that failed to resolve locally
  // (KAN-281's "at most one call"). Mall discovery is NOT here — it's
  // OSM/habitat-cache-based, see the header note and mallRoute.ts.
  let liveResults: PlacesMap = {};
  if (unresolvedTypes.length > 0 && await isOnline()) {
    liveResults = await searchNearbyPlaces(coords.lat, coords.lng, unresolvedTypes, ROUTE_MAX_RADIUS_M)
      .then(r => r.results)
      .catch(err => {
        reportHandledError('[oneTripForAll] search failed', err);
        return {} as PlacesMap;
      });
  }

  const finalPass = await Promise.all(localPass.map(async (r) => {
    if (r.place) { return r; }
    return { task: r.task, place: await resolveTaskDestination(r.task, coords, favourites, liveResults) };
  }));

  const resolved = finalPass.filter((r): r is TripStop => r.place !== null);
  return { resolved, excludedCount: eligible.length - resolved.length };
}

/**
 * Greedy nearest-neighbor ordering from `origin`, capped at MAX_WAYPOINTS.
 * Trivial client-side pass — no TSP heroics, no Directions/Distance Matrix
 * API calls (Google recalculates real routing once Maps opens anyway).
 *
 * The ordering itself lives in routeHandoff.ts (KAN-283), shared with the
 * Nearby cluster box — it's pure geometry with no notion of scale. The
 * waypoint cap, total distance and exclusion counting below are trip
 * concerns and stay here.
 */
export function planTrip(
  origin: { lat: number; lng: number },
  resolved: TripStop[],
  priorExcludedCount = 0,
): TripPlan {
  const ordered = orderStopsNearestFirst(origin, resolved, stop => stop.place);

  const stops = ordered.slice(0, MAX_WAYPOINTS);
  const cappedCount = ordered.length - stops.length;

  let totalDistanceMeters = 0;
  let leg = origin;
  for (const stop of stops) {
    totalDistanceMeters += getDistanceMeters(leg.lat, leg.lng, stop.place.lat, stop.place.lng);
    leg = stop.place;
  }

  return { stops, excludedCount: priorExcludedCount + cappedCount, totalDistanceMeters };
}
