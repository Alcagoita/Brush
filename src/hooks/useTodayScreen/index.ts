/**
 * useTodayScreen — KAN-59 / KAN-214
 *
 * ViewModel-layer hook for TodayScreen. Composes four focused sub-hooks:
 *   - useTodayScreenData    — Firestore fetch, loading/error, task/points state
 *   - useProximityEngine    — location permission, proximity search
 *   - useTaskCompletion     — task-done toggle + achievements/challenges
 *   - useFavouritePlaces    — the user's picked favourites, fed into the
 *                             proximity engine (KAN-627)
 *
 * Also feeds the user's custom category place types into the proximity
 * engine's habitat-cache prefetch (KAN-238) — the built-in 16 types don't
 * need wiring here (proximity.ts already knows ALL_POI_TYPES), only the
 * per-user custom ones, which live in Firestore via useTodayScreenData.
 *
 * No JSX — independently testable with renderHook.
 */

import { useEffect, useMemo, useRef } from 'react';
import { finishPaintedList } from '../../services/leaveList';
import { reportHandledError } from '../../services/crashlytics';
import type { NearbyPlace } from '../../services/maps';
import { setFavouritePlaces } from '../../services/proximity';
import type { PlacesMap, PlaceContext } from '../../services/proximity';

import type { TaughtPlace } from '../../services/firestore/taughtPlaces';
import type { Category, FriendRequest, Task, Trip } from '../../types';
import { useTodayScreenData } from './useTodayScreenData';
import { useProximityEngine } from './useProximityEngine';
import { useTaskCompletion } from './useTaskCompletion';
import { useFavouritePlaces } from './useFavouritePlaces';
import { useErrandBundle } from '../useErrandBundle';
import type { ErrandBundle } from '../../services/errandBundles';
import type { ClusterLeisureSuggestion } from '../../services/clusterLeisure';
import { useFirstSessionState, type FirstSessionState } from './useFirstSessionGate';
import { useTripSuggestion } from './useTripSuggestion';
import type { CalendarSuggestion } from '../../services/tripSuggestions';
import { useOffGridWelcomeBack } from '../useOffGridWelcomeBack';
import { DEBUG_DISABLE_BACKGROUND } from './debugFlags';
import { syncTasksToWatch } from '../../services/wearSync';
import { shareEarlierMarks } from '../../services/seenMarks';
import { watchTasks } from '../../services/watchTasks';

export interface TodayScreenState {
  /** Today's tasks. Empty while loading. */
  tasks:            Task[];
  /** True while the initial data fetch is in-flight. */
  isLoading:        boolean;
  /** True while an explicit data refresh is in-flight. */
  isRefreshing:     boolean;
  /** Non-null when the fetch failed. Cleared on next successful fetch. */
  error:            string | null;
  /** Call to re-run the full data fetch (error retry, focus refresh, or after task creation). Awaitable. */
  refresh:          () => Promise<void>;
  /** Ensures the displayed task day advances after a local midnight. */
  ensureCurrentDay: () => Promise<void>;
  /** The local day the list was read for (KAN-506). */
  currentDay: string;
  /** The first-session read, shared with the Lantern's first-days hint (KAN-508). */
  firstSession: FirstSessionState;
  /** The trips already loaded for the Lantern and suggestions (KAN-507 reads them too). */
  trips: Trip[];
  /** Active nearby POI type from the proximity engine. Null when none nearby. */
  nearbyPoiType:    string | null;
  nearbyPlace:      NearbyPlace | null;
  /** Nearest known place per POI type — drives NearbyCard "Also close" rows. */
  poiPlaces:        PlacesMap;
  /** KAN-418: leisure places held around the last fix, apart from poiPlaces. */
  leisurePlaces:    PlacesMap;
  /** Mall/trip context for the last position fix (KAN-242) — feeds the Lantern. */
  placeContext:     PlaceContext;
  /** The user's picked favourites: ordering and the Lantern's call (KAN-514, KAN-620). */
  placesKnown:      { favourites: TaughtPlace[]; loaded: boolean };
  /** KAN-509 — re-reads the favourites (after they change elsewhere). */
  refreshPlacesKnown: () => Promise<void>;
  /** Last settled-search position (KAN-301) — feeds the Lantern's home/outside resolution. Null before any fix. */
  coords:           { lat: number; lng: number } | null;
  /** Custom categories from Firestore — passed to NewTaskSheet. */
  customCategories: Category[];
  totalTasks:   number;
  doneTasks:    number;
  progress:     number;
  nearbyCount:  number;
  /** Total gamification points for the header badge. */
  totalPoints:  number;
  /** Invites and tasks waiting for an answer: they light the bell. */
  inboxCount:   number;
  /** The same, for the friend row (KAN-505). */
  requests:     FriendRequest[];
  /** Task-done toggle — updates local state immediately, persists to Firestore.
   *  Resolves true once saved, false when the write failed and the row was put back. */
  handleToggle: (taskId: string, done: boolean, onRefused?: () => void) => Promise<boolean>;
  /** True when location permission has been granted. */
  permissionGranted: boolean;
  /** KAN-720 — see ProximityEngine. Anything that says where a task's place is,
   *  or that there is none, must leave out `unansweredIds`. */
  looking: boolean;
  noAnswer: boolean;
  unansweredIds: ReadonlySet<string>;
  /** Re-runs the proximity search immediately — useful for a manual "refresh location" tap. */
  refreshProximity: () => Promise<boolean>;
  /** True when the last proximity search failed because the device GPS toggle is off. */
  locationUnavailable: boolean;
  /** Top-ranked errand bundle (KAN-235), or null when none exists / all are dismissed for today. */
  errandBundle: ErrandBundle | null;
  /** KAN-293 — a leisure place among the current bundle's stops, or null. */
  errandBundleLeisure: ClusterLeisureSuggestion | null;
  /** Hides the current errandBundle for the rest of the day. */
  dismissErrandBundle: () => void;
  /** Contextual trip suggestion (KAN-245 calendar signal), or null when none qualifies / already dismissed / first session. */
  tripSuggestion: CalendarSuggestion | null;
  /** Permanently dismisses the current tripSuggestion. */
  dismissTripSuggestion: () => void;
}

export function useTodayScreen(uid: string | undefined): TodayScreenState {
  const data = useTodayScreenData(uid);
  const proximity = useProximityEngine(
    uid,
    data.tasks,
    data.latestTasksRef,
  );
  const { handleToggle } = useTaskCompletion(
    uid,
    data.setTasks,
    data.latestTasksRef,
    proximity.nearbyPoiTypeRef,
    proximity.nearbyPlaceRef,
  );

  // KAN-706: once per opening, when the tasks were read. There may be none: a
  // task whose day has passed is not on Today.
  const finished = useRef(false);
  useEffect(() => {
    if (!uid || data.isLoading || finished.current) { return; }
    finished.current = true;
    finishPaintedList(uid).catch(err => reportHandledError('[useTodayScreen] finishing a list failed', err));
  }, [uid, data.isLoading]);

  const { favourites, loaded: placesLoaded, refresh: refreshPlacesKnown } = useFavouritePlaces(uid);
  const placesKnown = useMemo(() => ({ favourites, loaded: placesLoaded }), [favourites, placesLoaded]);

  const firstSession = useFirstSessionState(uid);
  const isFirstSession = firstSession.isFirstSession;
  const { suggestion: tripSuggestion, dismiss: dismissTripSuggestion } =
    useTripSuggestion(isFirstSession, data.trips, data.mallSnapshot);

  // KAN-246 — "welcome back" payoff moment + auto-expiry cleanup, checked
  // on every Today mount/refresh (the trips list is already loaded here).
  useOffGridWelcomeBack(uid, data.tasks, data.trips);

  // Pure computation over data useProximityEngine already holds each tick
  // (KAN-235) — no new timer, no new location subscription.
  const {
    bundle: errandBundle,
    leisure: errandBundleLeisure,
    dismiss: dismissErrandBundle,
  } = useErrandBundle(data.tasks, proximity.poiPlaces);

  useEffect(() => {
    setFavouritePlaces(favourites);
  }, [favourites]);

  // ── Wear OS sync (KAN-35, KAN-661) ─────────────────────────────────────────
  const { poiPlaces, placeContext, locationUnavailable } = proximity;
  const placesFound = useMemo(() => ({ poiPlaces, foundAt: Date.now() }), [poiPlaces]);
  // An unread list is not an empty one: the watch would say nothing is waiting.
  const listUnread = data.tasks.length === 0 && (data.isLoading || data.error !== null);
  useEffect(() => {
    if (DEBUG_DISABLE_BACKGROUND || listUnread) { return; }
    syncTasksToWatch(watchTasks(data.tasks, { ...placesFound, placeContext, locationUnavailable }), uid);
  }, [data.tasks, uid, placesFound, placeContext, locationUnavailable, listUnread]);

  // KAN-708: marks made before the friend said yes reach their list.
  const sharedWalks = useRef<{ uid: string; walks: Map<string, string> } | null>(null);
  useEffect(() => {
    const previous = sharedWalks.current;
    sharedWalks.current = uid ? {
      uid, walks: shareEarlierMarks(uid, data.tasks, previous?.uid === uid ? previous.walks : undefined),
    } : null;
  }, [uid, data.tasks]);

  // setActiveTrips/setMallSnapshot (KAN-237) are fed synchronously from
  // useTodayScreenData's loadData, not from an effect here — see that file
  // for why (ordering vs. useProximityEngine's own effect below).

  // Birthday tasks (KAN-248) are unscored — excluded from the ring/progress
  // count entirely so they can never affect day-state, only shown in the
  // task list itself.
  const scorableTasks = data.tasks.filter(t => t.kind !== 'birthday');
  const totalTasks  = scorableTasks.length;
  const doneTasks   = scorableTasks.filter(t => t.done).length;
  const progress    = totalTasks > 0 ? doneTasks / totalTasks : 0;
  // KAN-287 — "N Nearby" in the ring caption counts tasks the user could
  // actually act on right now: still open, AND their POI type resolved at
  // least one place this tick. It previously counted every task carrying a
  // POI type, done or not, resolved or not — so for a user whose tasks are
  // all location-tagged it simply mirrored the total.
  //
  // The `poiPlaces[...]` test is deliberately the same one TaskRow uses for
  // its `isFar` flag, so the caption can never disagree with the rows
  // underneath it: a task counted here is exactly a task not shown as far.
  const nearbyCount = data.tasks.filter(
    t => !t.done && !!t.poi && (proximity.poiPlaces[t.poi]?.length ?? 0) > 0,
  ).length;

  return {
    tasks: data.tasks,
    isLoading: data.isLoading,
    isRefreshing: data.isRefreshing,
    error: data.error,
    refresh: data.refresh,
    ensureCurrentDay: data.ensureCurrentDay,
    currentDay: data.currentDay,
    trips: data.trips,
    firstSession,
    nearbyPoiType: proximity.nearbyPoiType,
    nearbyPlace: proximity.nearbyPlace,
    poiPlaces: proximity.poiPlaces,
    leisurePlaces: proximity.leisurePlaces,
    placeContext: proximity.placeContext,
    placesKnown,
    refreshPlacesKnown,
    coords: proximity.coords,
    customCategories: data.customCategories,
    totalTasks,
    doneTasks,
    progress,
    nearbyCount,
    totalPoints: data.totalPoints,
    inboxCount: data.requests.length,
    requests: data.requests,
    handleToggle,
    permissionGranted: proximity.permissionGranted,
    looking: proximity.looking,
    noAnswer: proximity.noAnswer,
    unansweredIds: proximity.unansweredIds,
    refreshProximity: proximity.refreshProximity,
    locationUnavailable: proximity.locationUnavailable,
    errandBundle,
    errandBundleLeisure,
    dismissErrandBundle,
    tripSuggestion,
    dismissTripSuggestion,
  };
}
