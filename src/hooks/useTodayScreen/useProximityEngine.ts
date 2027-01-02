/**
 * useProximityEngine — KAN-59 / KAN-214
 *
 * Owns every location-driven engine on the Today screen: location permission,
 * refresh on foreground, outdoor proximity search (KAN-24/53), and the
 * resulting "nearby" state (poiType/place/places).
 *
 * The KAN-73/74/75 indoor engine (indoor detection, Store fine tuning, 15 s
 * store polling) was retired by KAN-515: shopping centres are handled by
 * footprint detection and the mall Nearby card (KAN-513/514).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import {
  startTracking, stopTracking, pauseTrackingOffScreen, setTrackingBatterySaver, isWatchingInBackground,
} from '../../services/geolocation';
import { checkLocationAllowed, useLocationAccess } from '../../services/locationAccess';
import { useBatterySaverActive, watchPower } from '../../services/battery';
import {
  proximitySearchSettled,
  takeReconnectCheck,
  isSearchOwed,
  runProximitySearch,
  setLeisurePlacesListener,
  runProximitySearchOrReuseSnapshot,
  getLastSearchCoords,
  setPlaceContextTap,
  setNavigateToTripPlanner,
  clearFirstPlacesState,
} from '../../services/proximity';
import type { PlacesMap, PlaceContext, ProximityCallback, SearchOutcome } from '../../services/proximity';
import { buildNearbySearchRequests } from '../../services/nearbySearchRequests';
import { navigateTo } from '../../navigation/navigationRef';
import { getDistanceMeters } from '../../services/maps';
import type { NearbyPlace } from '../../services/maps';
import type { Task } from '../../types';
import { DEBUG_DISABLE_BACKGROUND } from './debugFlags';
import { reportHandledError } from '../../services/crashlytics';

/**
 * How far the user must move before the nearby list is recomputed (KAN-377).
 *
 * The trigger is distance and nothing else — no timer. Standing still costs
 * nothing; walking is what changes the answer.
 */
export const SEARCH_MOVE_M = 200;

const NONE_ANSWERED: ReadonlySet<string> = new Set();

type Search = (tasks: Task[], onUpdate: ProximityCallback) => Promise<SearchOutcome | void>;

function isOpenPlaceTask(task: Task): boolean {
  return !task.done && !!task.poi;
}

/** What a task asks a search for: its kind of place, with its brand or subtype. */
function askedFor(task: Task): string {
  return buildNearbySearchRequests([task]).map(request => request.key).join(',');
}

export interface ProximityEngine {
  /** Brush can see where the user is: permission given, and the phone's location on. */
  permissionGranted:  boolean;
  /** A search is running, or about to. */
  looking:            boolean;
  /** The last search could not get an answer (KAN-720). Stays until one does. */
  noAnswer:           boolean;
  /** Open tasks no search has answered for yet. Nothing may be said about where
   *  their place is, not even "Far": {} before an answer is not "nothing close by". */
  unansweredIds:      ReadonlySet<string>;
  nearbyPoiType:      string | null;
  /** Mirror of nearbyPoiType for stable callbacks (e.g. useTaskCompletion). */
  nearbyPoiTypeRef:   React.RefObject<string | null>;
  nearbyPlace:        NearbyPlace | null;
  /** Mirror of nearbyPlace for stable callbacks (e.g. useTaskCompletion, KAN-226). */
  nearbyPlaceRef:     React.RefObject<NearbyPlace | null>;
  poiPlaces:          PlacesMap;
  /** KAN-418: leisure places held around the last fix, apart from poiPlaces. */
  leisurePlaces:      PlacesMap;
  /** Mall/trip context for the last position fix (KAN-242) — feeds the header ContextChip / Lantern. */
  placeContext:       PlaceContext;
  /** Last settled-search position (KAN-301) — feeds the Lantern's home/outside
   *  resolution while a moving user has open POI tasks. Updated whenever the
   *  foreground watcher sees SEARCH_MOVE_M of movement (KAN-377). Null when no
   *  search has run (e.g. no POI tasks); useLanternState takes its own one-shot
   *  fix in that case. */
  coords:             { lat: number; lng: number } | null;
  locationUnavailable: boolean;
  refreshProximity:   () => Promise<boolean>;
}

export function useProximityEngine(
  uid: string | undefined,
  tasks: Task[],
  latestTasksRef: React.RefObject<Task[]>,
): ProximityEngine {
  // KAN-641: only checked here, never asked.
  const { allowed, permitted } = useLocationAccess();
  const permissionGranted = permitted === true;
  const permissionGrantedRef = useRef(false);
  useEffect(() => { permissionGrantedRef.current = permissionGranted; }, [permissionGranted]);
  // Location is off: nothing found before it went off is shown or gone by.
  const blind = allowed === false;
  const blindRef = useRef(blind);
  useEffect(() => { blindRef.current = blind; }, [blind]);
  /** A search was held back, or its answer thrown away, while blind. */
  const searchOwedRef = useRef(false);
  /** Starts the tracking, or does nothing when it already runs. Null while none is wanted. */
  const watchRef = useRef<(() => void) | null>(null);

  // Mirrors for the AppState handler below (empty-deps effect — can't close
  // over current values directly). KAN-285 follow-up: app foreground/resume
  // (including an emulator/OS process restart after a low-memory kill, which
  // looks identical to a normal background→foreground transition) must go
  // through the same 500m/POI-type-set gate as every other automatic check,
  // not call the raw unconditional search.
  const uidRef               = useRef<string | undefined>(uid);
  const hasPOITasksRef       = useRef(false);
  useEffect(() => { uidRef.current = uid; }, [uid]);

  // ── What the searches have answered (KAN-720) ──────────────────────────────
  const [looking,  setLooking]  = useState(false);
  const [noAnswer, setNoAnswer] = useState(false);
  const [answered, setAnswered] = useState<ReadonlySet<string>>(NONE_ANSWERED);
  const answeredRef   = useRef(answered);
  const answeredAtRef = useRef<{ lat: number; lng: number } | null>(null);
  const runningRef    = useRef(0);
  /** What the searches of this round asked for, answered or not. */
  const askedRef      = useRef(new Set<string>());
  const mountedRef    = useRef(true);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

  const keepAnswered = useCallback((next: ReadonlySet<string>, at: { lat: number; lng: number } | null) => {
    answeredRef.current = next;
    answeredAtRef.current = at;
    setAnswered(next);
  }, []);
  /** An answer is about where it was asked: it does not follow the user to another street. */
  const dropAnswersLeftBehind = useCallback((at: { lat: number; lng: number } | null) => {
    const from = answeredAtRef.current;
    if (at && from && getDistanceMeters(at.lat, at.lng, from.lat, from.lng) >= SEARCH_MOVE_M) {
      keepAnswered(NONE_ANSWERED, null);
    }
  }, [keepAnswered]);

  const [nearbyPoiType,       setNearbyPoiType]       = useState<string | null>(null);
  const nearbyPoiTypeRef = useRef<string | null>(null);
  const [nearbyPlace,         setNearbyPlace]         = useState<NearbyPlace | null>(null);
  const nearbyPlaceRef = useRef<NearbyPlace | null>(null);
  const [poiPlaces,           setPoiPlaces]           = useState<PlacesMap>({});
  const [leisurePlaces,       setLeisurePlaces]       = useState<PlacesMap>({});
  const [placeContext,        setPlaceContext]        = useState<PlaceContext>(null);
  const [coords,              setCoords]              = useState<{ lat: number; lng: number } | null>(null);
  const [locationUnavailable, setLocationUnavailable] = useState(false);

  // ── Battery saver (KAN-516) ────────────────────────────────────────────────

  const batterySaver = useBatterySaverActive();
  useEffect(() => { setTrackingBatterySaver(batterySaver); }, [batterySaver]);
  useEffect(() => {
    if (DEBUG_DISABLE_BACKGROUND) { return; }
    return watchPower();
  }, []);

  // ── Location permission (KAN-53, KAN-641) ─────────────────────────────────

  useEffect(() => {
    if (DEBUG_DISABLE_BACKGROUND) { return; }
    if (uid) { void checkLocationAllowed(); }
  }, [uid]);

  // ── Place context + trip planner taps (KAN-242) ───────────────────────────

  useEffect(() => {
    if (!uid || !permissionGranted) { return; }

    setPlaceContextTap(context => { if (!blindRef.current) { setPlaceContext(context); } });
    setNavigateToTripPlanner(() => navigateTo('TripPlanner'));

    return () => {
      setPlaceContextTap(null);
      setNavigateToTripPlanner(null);
    };
  }, [uid, permissionGranted]);

  // ── Derived: are there any undone POI tasks? ───────────────────────────────

  const hasPOITasks = useMemo(
    () => tasks.some(t => !t.done && t.poi),
    [tasks],
  );
  useEffect(() => { hasPOITasksRef.current = hasPOITasks; }, [hasPOITasks]);

  // ── Stable onUpdate callback ───────────────────────────────────────────────

  const onNearbyUpdate = useCallback(
    (poiType: string | null, place: NearbyPlace | null, allPlaces: PlacesMap) => {
      nearbyPoiTypeRef.current = poiType;
      setNearbyPoiType(poiType);
      nearbyPlaceRef.current = place;
      setNearbyPlace(place);
      setPoiPlaces(allPlaces);
      setLocationUnavailable(false);
      // KAN-301 — capture the position this scan ran against for the Lantern's
      // home/outside resolution. getLastSearchCoords() is set by the search
      // that just fired this callback, so it's the fresh fix.
      const searchCoords = getLastSearchCoords();
      if (searchCoords) { setCoords(searchCoords); }
    },
    [],
  );
  // KAN-418: the leisure places each tick holds, kept apart from poiPlaces.
  useEffect(() => {
    setLeisurePlacesListener(places => { if (!blindRef.current) { setLeisurePlaces(places); } });
    return () => setLeisurePlacesListener(null);
  }, []);

  // ── One way to search (KAN-720) ────────────────────────────────────────────
  // Every search ends here, with an answer or without one. A task added while
  // one runs is not in it, so the last to end looks again for what none of them
  // asked. A search that failed is not repeated by itself.
  const check = useCallback(async (start: Search): Promise<boolean> => {
    const list = latestTasksRef.current;
    runningRef.current += 1;
    setLooking(true);
    try {
      const outcome = await start(list, (poiType, place, allPlaces, isAnswer = true) => {
        if (blindRef.current) { return; }
        onNearbyUpdate(poiType, place, allPlaces);
        if (!isAnswer) { dropAnswersLeftBehind(getLastSearchCoords()); return; }
        setNoAnswer(false);
        const next = new Set(list.filter(isOpenPlaceTask).map(askedFor));
        // An answer this one replaces is gone, so its task may be asked for again.
        answeredRef.current.forEach(key => { if (!next.has(key)) { askedRef.current.delete(key); } });
        keepAnswered(next, getLastSearchCoords());
      });
      if (outcome?.kind === 'busy') {
        await proximitySearchSettled();
        return true;
      }
      list.filter(isOpenPlaceTask).forEach(task => askedRef.current.add(askedFor(task)));
      if (outcome?.kind === 'noAnswer') {
        dropAnswersLeftBehind(outcome.at);
        setNoAnswer(true);
        // Refresh says "Failed" when the search did. Offline, the distances are new.
        return !isSearchOwed();
      }
      return true;
    } catch (err) {
      reportHandledError('[useTodayScreen] search failed', err);
      list.filter(isOpenPlaceTask).forEach(task => askedRef.current.add(askedFor(task)));
      setLocationUnavailable(true);
      setNoAnswer(true);
      return false;
    } finally {
      runningRef.current -= 1;
      if (runningRef.current === 0 && mountedRef.current) {
        const uidNow = uidRef.current;
        const missing = latestTasksRef.current.some(task => (
          isOpenPlaceTask(task) && !answeredRef.current.has(askedFor(task)) && !askedRef.current.has(askedFor(task))
        ));
        if (missing && uidNow && permissionGrantedRef.current && !blindRef.current) {
          void checkRef.current?.((tasksNow, onUpdate) => runProximitySearchOrReuseSnapshot(uidNow, tasksNow, onUpdate));
        } else {
          askedRef.current.clear();
          setLooking(false);
        }
      }
    }
  }, [latestTasksRef, onNearbyUpdate, keepAnswered, dropAnswersLeftBehind]);
  const checkRef = useRef<typeof check | null>(null);
  checkRef.current = check;

  // ── Foreground re-check ────────────────────────────────────────────────────

  useEffect(() => {
    if (DEBUG_DISABLE_BACKGROUND) { return; }
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        if (permissionGrantedRef.current) {
          // Foregrounding (including an OS-level process resume after a
          // low-memory kill, which fires this exact same 'active' event —
          // not a fresh cold start the snapshot-reuse gate wouldn't see)
          // must go through the same gate as every other automatic check:
          // reuse the persisted snapshot unless the position moved >500m or
          // the POI-type set changed. The user's own "refresh location" tap
          // (NearbyCard's onRefreshLocation, wired straight to the
          // refreshProximity this hook returns) is unaffected — that's an
          // explicit request, always real, never routed through this gate.
          const uidNow = uidRef.current;
          if (uidNow && hasPOITasksRef.current && !blindRef.current) {
            void check((list, onUpdate) => runProximitySearchOrReuseSnapshot(uidNow, list, onUpdate));
          }
        }
        // The user may come from the phone's settings.
        void checkLocationAllowed();
      }
    });
    // Android: location can be switched in the shade, without leaving the app.
    const focus = AppState.addEventListener('focus', () => { void checkLocationAllowed(); });
    return () => { sub.remove(); focus.remove(); };
  }, [check]);

  const clearNearby = useCallback(() => {
    nearbyPoiTypeRef.current = null;
    setNearbyPoiType(null);
    nearbyPlaceRef.current = null;
    setNearbyPlace(null);
    setPoiPlaces({});
    setLeisurePlaces({});
    // Otherwise the header ContextChip keeps showing a mall/trip context
    // from the last tick before the engine stopped searching (KAN-242
    // review fix) — e.g. the user's last POI task got completed while
    // inside a mall, and the chip would freeze there indefinitely.
    setPlaceContext(null);
    keepAnswered(NONE_ANSWERED, null);
    setNoAnswer(false);
  }, [keepAnswered]);

  // ── Outdoor proximity lifecycle (KAN-24 / KAN-53) ─────────────────────────

  useEffect(() => {
    if (!uid || !permissionGranted || !hasPOITasks) {
      // Also ends a location service left over from an earlier run (KAN-637).
      stopTracking();
      if (!hasPOITasks) {
        clearNearby();
        clearFirstPlacesState();
      }
      return;
    }

    // The automatic entry point (mount / permission just granted / POI tasks
    // just appeared) — KAN-285: reuse a persisted snapshot instead of
    // re-hitting the Places API when the position hasn't moved and the POI
    // type set hasn't changed since the last time this ran.
    searchOwedRef.current = blindRef.current;
    if (!blindRef.current) {
      void check((list, onUpdate) => runProximitySearchOrReuseSnapshot(uid, list, onUpdate));
    }

    // ── Distance, not time (KAN-377) ────────────────────────────────────────
    // This used to be a 3-minute setInterval that took a fix and compared it to
    // the last search position. Time was never the thing we cared about: a user
    // sitting still for an hour needs no search, and one walking past three
    // shops in ninety seconds needs three. Worse, offline it read as the app
    // having stopped — the nearby distance is the clearest proof it hasn't, and
    // it could sit stale for up to three minutes.
    //
    // The watcher does the sampling now, and movement alone triggers the
    // search. Accuracy is untouched (KAN-55 coarse — AC8); this changes WHEN we
    // search, never how precisely we look. It runs while the app is running, on
    // screen or not (KAN-637), and never needs "always" permission.
    const watch = () => startTracking(
      fix => {
        // A fix means the phone's location is back.
        if (blindRef.current) { void checkLocationAllowed(); }
        const last = getLastSearchCoords();
        if (!last || isSearchOwed() || getDistanceMeters(fix.lat, fix.lng, last.lat, last.lng) >= SEARCH_MOVE_M) {
          // The watcher's own fix: asking for another one here was a second
          // location read per search (KAN-516).
          return check((list, onUpdate) => runProximitySearch(uid, list, onUpdate, fix));
        }
      },
      // A watcher error is the OS refusing to look (permission pulled, location
      // services off) — not the same as a search failing, and not something to
      // retry into. The last resolved nearby state stays on screen.
      () => setLocationUnavailable(true),
    );
    watchRef.current = watch;
    watch();

    // KAN-555: the phone already answered offline. Check the current tasks once
    // when internet access returns, even if the user hasn't moved.
    let disconnected = false;
    let disposed = false;
    const unsubscribe = NetInfo.addEventListener(state => {
      if (state.isConnected === false || state.isInternetReachable === false) {
        disconnected = true;
      } else if (disconnected && state.isConnected && state.isInternetReachable) {
        disconnected = false;
        proximitySearchSettled().then(() => {
          if (disposed || disconnected || blindRef.current) { return; }
          // With on-screen tracking only, the foreground check will do this.
          if (AppState.currentState === 'background' && !isWatchingInBackground()) { return; }
          if (!takeReconnectCheck(uid)) { return; }
          return check((list, onUpdate) => runProximitySearch(uid, list, onUpdate));
        }).catch(err => reportHandledError('[useTodayScreen] search on reconnect failed', err));
      }
    });

    // Off screen, geolocation decides: the location service carries on, the
    // plain watcher stops. Back on screen, a stopped source is started again.
    const appStateSub = AppState.addEventListener('change', next => {
      if (next === 'active') { watch(); } else { pauseTrackingOffScreen(); }
    });

    return () => {
      disposed = true;
      unsubscribe();
      appStateSub.remove();
      watchRef.current = null;
      stopTracking();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, permissionGranted, hasPOITasks, check]);

  // ── Location off, and back (KAN-641) ──────────────────────────────────────
  // The tracking above is left alone: it carries on by itself when the phone's
  // location comes back, also off screen.
  useEffect(() => {
    if (blind) {
      clearNearby();
      setCoords(null);
      searchOwedRef.current = true;
      return;
    }
    if (!searchOwedRef.current || !uid || !permissionGranted || !hasPOITasks) { return; }
    searchOwedRef.current = false;
    // The location service cannot start while location is off, nor off screen.
    if (AppState.currentState !== 'background') { watchRef.current?.(); }
    void check((list, onUpdate) => runProximitySearchOrReuseSnapshot(uid, list, onUpdate));
  }, [blind, uid, permissionGranted, hasPOITasks, clearNearby, check]);

  // ── Re-check when tasks actually change (KAN-285 follow-up) ────────────────
  //
  // `tasks` only gets a new array reference when TodayScreen's focus effect
  // decided a real mutation happened somewhere (taskMutationSignal) and
  // called refresh() — reacting to its identity here is a reliable "did
  // something change" signal, not a guess, and it fires for ANY kind of
  // change (added, removed, completed, or a task's POI type edited — e.g.
  // on CalendarScreen), not just a count increase.
  //
  // Delegates the "is a real Places API call actually needed" decision to
  // runProximitySearchOrReuseSnapshot's own POI-type-set/500m gate rather
  // than re-deriving that here — a previous version of this effect only
  // compared undone-POI counts, which missed a same-count POI-type swap
  // entirely (e.g. changing a task's category from pharmacy to cafe left
  // the Nearby zone searching for the wrong type until the next unrelated
  // recheck).
  const isFirstTasksIdentityRef = useRef(true);
  useEffect(() => {
    if (isFirstTasksIdentityRef.current) { isFirstTasksIdentityRef.current = false; return; }
    if (!uid || !permissionGranted || !hasPOITasks || blindRef.current) { return; }
    void check((list, onUpdate) => runProximitySearchOrReuseSnapshot(uid, list, onUpdate));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks]);

  // ── Manual proximity refresh ────────────────────────────────────────────────

  const refreshProximity = useCallback(async (): Promise<boolean> => {
    if (!uid || !permissionGranted || !hasPOITasks || blindRef.current) { return false; }
    return check((list, onUpdate) => runProximitySearch(uid, list, onUpdate, undefined, true));
  }, [uid, permissionGranted, hasPOITasks, check]);

  const unansweredIds = useMemo(
    () => new Set(tasks.filter(task => isOpenPlaceTask(task) && !answered.has(askedFor(task))).map(task => task.id)),
    [tasks, answered],
  );

  return {
    permissionGranted: allowed === true,
    looking,
    noAnswer,
    unansweredIds,
    nearbyPoiType,
    nearbyPoiTypeRef,
    nearbyPlace,
    nearbyPlaceRef,
    poiPlaces,
    leisurePlaces,
    placeContext,
    coords,
    locationUnavailable,
    refreshProximity,
  };
}
