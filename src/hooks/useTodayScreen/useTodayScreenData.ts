/**
 * useTodayScreenData — KAN-59 / KAN-214
 *
 * Owns the one-shot Firestore fetch (or SplashScreen boot-data fast path),
 * loading/error state, and the derived data (tasks, categories, points,
 * inbox/social counts) consumed by the rest of the Today screen.
 *
 * Data strategy: one-shot fetch on mount (no real-time subscriptions).
 * Pull-to-refresh or onTaskAdded re-runs the full fetch. Writes update local
 * state immediately and persist to Firestore in the background; on failure,
 * local state reverts (see useTaskCompletion).
 */

import { setWifiOnlyDownloads } from '../../services/habitatCache';
import { setBatterySaverEnabled } from '../../services/battery';
import {
  highAccuracyGeneration, resetHighAccuracyWindow, restoreHighAccuracyWindow,
} from '../../services/highAccuracy';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  getCategories,
  ensureCurrentDay,
  getSavedActiveTasks,
  getSavedUserPreferences,
  getSavedUser,
  getUserPreferences,
  getPoiPreferencesMap,
  getUser,
  getTotalPoints,
  getTrips,
  filterActiveTasksForDate,
} from '../../services/firestore';
import { getMallSnapshot } from '../../services/mallSnapshots';
import { getRequests } from '../../services/friends';
import { onSharedTaskRead, readPaintedTask } from '../../services/sharedTasks';
import { onListsChanged } from '../../services/taskMutationSignal';
import { useOwnPhotoStore } from '../../store/ownPhotoStore';
import { setHomeLocation } from '../../services/home';
import { updateNotifNearbyEnabled, updateProximityPoiPreferences, setActiveTrips, setMallSnapshot as setProximityMallSnapshot } from '../../services/proximity';
import { brushing, onBrushedFromNotification, onTaskListChanged } from '../../services/brushSignal';
import { deletedOnWatch } from '../../services/watchDelete';
import { onWatchChange } from '../../services/wearSync';
import type { Category, FriendRequest, MallSnapshot, Task, Trip } from '../../types';
import { todayISO } from '../../utils/date';
import { useAppStore } from '../../store/appStore';
import { reportHandledError } from '../../services/crashlytics';

const DATA_FETCH_TIMEOUT_MS = 5_000;
const TASKS_LOAD_ERROR = 'Could not load tasks. Check your connection.';

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} fetch timed out`)), DATA_FETCH_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * KAN-611: a server answer replaces the list, except the rows the user changed
 * while it was on its way (the answer was read before the change).
 */
function keepLocalChanges(server: Task[], current: Task[], shown: Map<string, Task>, unsaved: Set<string>): Task[] {
  const changed = new Map(
    current.filter(t => shown.has(t.id) && (shown.get(t.id) !== t || unsaved.has(t.id))).map(t => [t.id, t]),
  );
  if (changed.size === 0) { return server; }
  const inServer = new Set(server.map(t => t.id));
  return [
    ...server.map(t => changed.get(t.id) ?? t),
    ...[...changed.values()].filter(t => !inServer.has(t.id)),
  ].sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
}

const byId = (tasks: Task[]) => new Map(tasks.map(t => [t.id, t]));

function logFetchFailure(label: string, result: PromiseSettledResult<unknown>) {
  if (result.status === 'rejected') {
    reportHandledError(`[useTodayScreenData] ${label} fetch failed`, result.reason);
  }
}

export interface TodayScreenData {
  tasks:             Task[];
  setTasks:          React.Dispatch<React.SetStateAction<Task[]>>;
  isLoading:         boolean;
  isRefreshing:      boolean;
  error:             string | null;
  /** Re-runs the full fetch. Returns the in-flight promise so callers that
   *  need to know when the data has actually landed can await it — firing and
   *  forgetting made a refresh look instantaneous. */
  refresh:           () => Promise<void>;
  /** Refreshes the active list only when the local calendar day changes. */
  ensureCurrentDay:  () => Promise<void>;
  customCategories:  Category[];
  totalPoints:       number;
  /** Shared to-dos waiting for an answer (KAN-505), one read: the bell counts them. */
  requests:          FriendRequest[];
  /** Active trip areas + current mall snapshot (KAN-237) — fed into the
   *  proximity engine's cache-first check. Refetched on every load (boot
   *  fast path, initial non-boot fetch, and refresh) so cache-first coverage
   *  doesn't go stale after the boot path is consumed. */
  trips:               Trip[];
  mallSnapshot:        MallSnapshot | null;
  /** Always-current tasks array, readable from stable callbacks without
   *  needing `tasks` in their dependency array (avoids identity churn). */
  latestTasksRef:    React.RefObject<Task[]>;
  /** The local day the list was read for; moves at midnight and on foreground (KAN-506). */
  currentDay:        string;
}

export function useTodayScreenData(uid: string | undefined): TodayScreenData {
  const [tasks,           setTasks]           = useState<Task[]>([]);
  const [isLoading,       setIsLoading]       = useState(() => {
    if (!uid) { return false; }
    const { bootData } = useAppStore.getState();
    return !(bootData !== null && bootData.ownerUid === uid);
  });
  const [isRefreshing,    setIsRefreshing]    = useState(false);
  const [error,           setError]           = useState<string | null>(null);
  const [customCategories, setCustomCategories] = useState<Category[]>([]);
  const [totalPoints,     setTotalPoints]     = useState(0);
  const [requests,        setRequests]        = useState<FriendRequest[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [mallSnapshot, setMallSnapshot] = useState<MallSnapshot | null>(null);

  const latestTasksRef = useRef<Task[]>([]);
  // KAN-583: whether the user's settings and preferences were ever installed this session.
  const settingsKnownRef = useRef({ user: false, prefs: false });
  const currentDayRef = useRef(todayISO());
  const [currentDay, setCurrentDay] = useState(currentDayRef.current);
  useEffect(() => { latestTasksRef.current = tasks; }, [tasks]);

  const latestDataRef = useRef({
    customCategories: [] as Category[],
    totalPoints: 0,
    requests: [] as FriendRequest[],
    trips: [] as Trip[],
    mallSnapshot: null as MallSnapshot | null,
  });
  useEffect(() => {
    latestDataRef.current = {
      customCategories,
      totalPoints,
      requests,
      trips,
      mallSnapshot,
    };
  }, [
    customCategories,
    totalPoints,
    requests,
    trips,
    mallSnapshot,
  ]);

  // ── One-shot data fetch ────────────────────────────────────────────────────
  //
  // No background watchers. Called once on mount and again on error retry,
  // focus refresh, or when onTaskAdded fires after a new task is created.
  //
  // requestIdRef guards against overlapping calls (e.g. a fast refocus refresh
  // firing while the initial fetch is still in flight) — only the most recent
  // call is allowed to commit state.

  const requestIdRef = useRef(0);
  // Deleted since the last read began: its answer may still have them.
  const goneRef = useRef(new Set<string>());

  const loadData = useCallback(async (isRefresh: boolean = false): Promise<boolean> => {
    const myRequestId = ++requestIdRef.current;
    const isStale = () => requestIdRef.current !== myRequestId;
    goneRef.current.clear();
    const isThere = (task: Task) => !goneRef.current.has(task.id);

    if (!uid) {
      setTasks([]);
      setCustomCategories([]);
      setTotalPoints(0);
      setRequests([]);
      setBatterySaverEnabled(false);
      resetHighAccuracyWindow();
      setTrips([]);
      setMallSnapshot(null);
      setActiveTrips(null);
      setProximityMallSnapshot(null);
      setHomeLocation(null);
      setIsLoading(false);
      return false;
    }

    // Fast path — use data pre-loaded by SplashScreen (initial mount only).
    if (!isRefresh) {
      const { bootData, clearBootData } = useAppStore.getState();
      if (bootData && bootData.ownerUid !== uid) {
        clearBootData();
      } else if (bootData) {
        if (!isStale()) {
          // Splash data may have been fetched before midnight. Revalidate it
          // against a fresh local day before showing it as the active list.
          const bootToday = todayISO();
          currentDayRef.current = bootToday;
          setCurrentDay(bootToday);
          setTasks(filterActiveTasksForDate(bootData.tasks, bootToday));
          setCustomCategories(bootData.customCategories.filter(c => !c.isBuiltIn));
          setTotalPoints(bootData.totalPoints);
          setRequests(bootData.requests);
          if (bootData.userData) {
            setBatterySaverEnabled(bootData.userData.poiPreferences?.lowBatteryPause ?? false);
            setWifiOnlyDownloads(bootData.userData.poiPreferences?.wifiOnlyDownloads ?? false);
            settingsKnownRef.current.user = true;
            // KAN-521 — an open high-accuracy window, restored at start. Skipped
            // if the user changed it since the app started (the notification's
            // button), which is newer than the pre-loaded value.
            if (highAccuracyGeneration() === 0) {
              restoreHighAccuracyWindow(uid, bootData.userData.poiPreferences?.highAccuracyUntil);
            }
          }
          setTrips(bootData.trips);
          setMallSnapshot(bootData.mallSnapshot);
          // Feed the proximity engine synchronously here (not via a separate
          // effect in useTodayScreen/index.ts) so cache-first coverage is
          // installed before useProximityEngine's own effect runs its first
          // search — avoids one extra live API call at startup (KAN-237
          // review fix).
          setActiveTrips(bootData.trips);
          setProximityMallSnapshot(bootData.mallSnapshot);
          if (bootData.userData) {
            setHomeLocation(bootData.userData.home ?? null);
            useOwnPhotoStore.getState().seed(uid, bootData.userData.photoURL);
          } else {
            // The splash could not read the user: the phone's copy knows the home
            // (KAN-678). Until something does, no saved place is dropped.
            getSavedUser(uid)
              .then(saved => { if (!isStale()) { setHomeLocation(saved?.home ?? null); } })
              .catch(() => {}); // no saved copy is an answer
          }
          updateNotifNearbyEnabled(bootData.userPrefs.notif_nearby_enabled ?? true);
          updateProximityPoiPreferences(bootData.poiPrefsMap);
          setIsLoading(false);
        }
        clearBootData();
        return false;
      }
    }

    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    const accuracyGeneration = highAccuracyGeneration();

    try {
      // KAN-611: with nothing on screen, show the phone's copy without waiting
      // for the server, so a weak signal never leaves the list empty.
      let serverAnswered = false;
      // The rows as last shown: one that differs later was changed by the user.
      let shown = byId(latestTasksRef.current);
      // Brushed on leaving a list, right as Today comes back: maybe not on the phone yet.
      const unsaved = new Set(brushing.keys());
      const applyServerTasks = (server: Task[]) => {
        serverAnswered = true;
        setTasks(prev => keepLocalChanges(server.filter(isThere), prev, shown, unsaved));
      };
      if (latestTasksRef.current.length === 0) {
        getSavedActiveTasks(uid, currentDayRef.current)
          .then(async found => {
            if (isStale() || serverAnswered || found.length === 0) { return; }
            // No saved copy is an answer.
            const prefs = await getSavedUserPreferences(uid).catch(() => null);
            if (isStale() || serverAnswered) { return; }
            const saved = found.filter(isThere);
            // Before the tasks reach the proximity engine, so a switched-off
            // notification stays off. With no saved copy, hold both until the
            // server answers.
            updateNotifNearbyEnabled(prefs ? prefs.notif_nearby_enabled ?? true : false);
            if (prefs) { settingsKnownRef.current.prefs = true; }
            shown = byId(saved);
            latestTasksRef.current = saved;
            setTasks(saved);
            setError(null);
            setIsLoading(false);
          })
          .catch(err => reportHandledError('[useTodayScreenData] saved tasks read failed', err));
      }

      const tasksRead = ensureCurrentDay(uid, currentDayRef.current);
      const [
        fetchedTasksResult,
        userDataResult,
        userPrefsResult,
        poiPrefsMapResult,
        categoriesResult,
        pointsResult,
        requestsResult,
        fetchedTripsResult,
        fetchedMallSnapshotResult,
      ] = await Promise.allSettled([
        withTimeout(tasksRead, 'tasks'),
        withTimeout(getUser(uid), 'user'),
        withTimeout(getUserPreferences(uid), 'userPrefs'),
        withTimeout(getPoiPreferencesMap(uid), 'poiPrefs'),
        withTimeout(getCategories(uid), 'categories'),
        withTimeout(getTotalPoints(uid), 'points'),
        withTimeout(getRequests(uid), 'requests'),
        withTimeout(getTrips(uid), 'trips'),
        withTimeout(getMallSnapshot(uid), 'mallSnapshot'),
      ]);

      if (isStale()) { return false; }

      logFetchFailure('tasks', fetchedTasksResult);
      logFetchFailure('user', userDataResult);
      logFetchFailure('userPrefs', userPrefsResult);
      logFetchFailure('poiPrefs', poiPrefsMapResult);
      logFetchFailure('categories', categoriesResult);
      logFetchFailure('points', pointsResult);
      logFetchFailure('requests', requestsResult);
      logFetchFailure('trips', fetchedTripsResult);
      logFetchFailure('mallSnapshot', fetchedMallSnapshotResult);

      // KAN-550: a failed read (offline, timeout) never replaces tasks already
      // on screen, the phone's copy read above included (KAN-611).
      if (fetchedTasksResult.status === 'fulfilled') {
        applyServerTasks(fetchedTasksResult.value.tasks);
      } else {
        if (latestTasksRef.current.length === 0) {
          setError(TASKS_LOAD_ERROR);
        }
        // Timed out, not given up: a late answer still replaces what is shown.
        tasksRead.then(late => {
          if (isStale()) { return; }
          applyServerTasks(late.tasks);
          setError(null);
        }).catch(err => reportHandledError('[useTodayScreenData] late tasks failed', err));
      }

      const categories = categoriesResult.status === 'fulfilled'
        ? categoriesResult.value
        : latestDataRef.current.customCategories;
      setCustomCategories(categories.filter(c => !c.isBuiltIn));

      setTotalPoints(
        pointsResult.status === 'fulfilled'
          ? pointsResult.value
          : latestDataRef.current.totalPoints,
      );
      setRequests(
        requestsResult.status === 'fulfilled'
          ? requestsResult.value
          : latestDataRef.current.requests,
      );

      const fetchedTrips = fetchedTripsResult.status === 'fulfilled'
        ? fetchedTripsResult.value
        : latestDataRef.current.trips;
      setTrips(fetchedTrips);
      setActiveTrips(fetchedTrips);

      const fetchedMallSnapshot = fetchedMallSnapshotResult.status === 'fulfilled'
        ? fetchedMallSnapshotResult.value
        : latestDataRef.current.mallSnapshot;
      setMallSnapshot(fetchedMallSnapshot);
      setProximityMallSnapshot(fetchedMallSnapshot);

      // KAN-583: with no server answer, the phone's copy; with none at all, the
      // settings stay as last known, and until one is known Brush holds back:
      // no download on cellular, no nearby alert.
      const userData = userDataResult.status === 'fulfilled'
        ? userDataResult.value
        : await getSavedUser(uid).catch(() => undefined); // no saved copy is an answer
      const userPrefs = userPrefsResult.status === 'fulfilled'
        ? userPrefsResult.value
        : await getSavedUserPreferences(uid).catch(() => undefined); // no saved copy is an answer
      if (isStale()) { return false; }
      if (userData === undefined && !settingsKnownRef.current.user) { setWifiOnlyDownloads(true); }
      if (userPrefs === undefined && !settingsKnownRef.current.prefs) {
        updateNotifNearbyEnabled(false);
      }

      if (userData !== undefined) {
        settingsKnownRef.current.user = true;
        setHomeLocation(userData?.home ?? null);
        if (userData) { useOwnPhotoStore.getState().seed(uid, userData.photoURL); }
        setBatterySaverEnabled(userData?.poiPreferences?.lowBatteryPause ?? false);
        setWifiOnlyDownloads(userData?.poiPreferences?.wifiOnlyDownloads ?? false);
        // Skipped when the user flipped the switch after this fetch began:
        // what was read here is older than their choice.
        if (highAccuracyGeneration() === accuracyGeneration) {
          restoreHighAccuracyWindow(uid, userData?.poiPreferences?.highAccuracyUntil);
        }
      }

      if (userPrefs !== undefined) {
        settingsKnownRef.current.prefs = true;
        updateNotifNearbyEnabled(userPrefs.notif_nearby_enabled ?? true);
      }

      if (poiPrefsMapResult.status === 'fulfilled') {
        updateProximityPoiPreferences(poiPrefsMapResult.value);
      }
      return fetchedTasksResult.status === 'fulfilled';
    } catch (err) {
      if (!isStale()) {
        reportHandledError('[useTodayScreenData] loadData failed', err);
        setError(TASKS_LOAD_ERROR);
      }
      return false;
    } finally {
      if (!isStale()) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [uid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const refresh = useCallback(async () => { await loadData(true); }, [loadData]);

  const ensureCurrentDayForLifecycle = useCallback(async () => {
    const today = todayISO();
    if (today === currentDayRef.current) { return; }
    currentDayRef.current = today;
    setCurrentDay(today);
    // KAN-646: yesterday's rows leave now, whether or not the read below answers.
    latestTasksRef.current = filterActiveTasksForDate(latestTasksRef.current, today);
    setTasks(prev => filterActiveTasksForDate(prev, today));
    await loadData(true);
  }, [loadData]);

  // A foreground session can cross midnight without navigating away. Refresh
  // just after the local boundary so selected-date tasks leave the active list.
  useEffect(() => {
    if (!uid) { return; }
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The midnight refresh is a full loadData now (KAN-550), so it can still be
    // in flight when this effect is cleaned up. Never reschedule after that.
    let disposed = false;
    const scheduleNextMidnight = () => {
      if (disposed) { return; }
      const now = new Date();
      const next = new Date(now);
      next.setHours(24, 0, 1, 0);
      timer = setTimeout(() => {
        ensureCurrentDayForLifecycle().finally(scheduleNextMidnight);
      }, next.getTime() - now.getTime());
    };
    scheduleNextMidnight();
    return () => {
      disposed = true;
      if (timer) { clearTimeout(timer); }
    };
  }, [uid, ensureCurrentDayForLifecycle]);

  useEffect(() => {
    if (!uid) { return; }
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        ensureCurrentDayForLifecycle();
      }
    });
    return () => subscription.remove();
  }, [uid, ensureCurrentDayForLifecycle]);

  // KAN-648 — a task marked done from its notification is done here too.
  useEffect(() => onBrushedFromNotification(taskId => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, done: true } : t));
  }), []);

  // KAN-706 — a line written or painted on the list screen.
  useEffect(() => onTaskListChanged(patch => {
    setTasks(prev => prev.map(t => t.id === patch.id ? { ...t, ...patch } : t));
  }), []);

  // KAN-650: a friend answered, brushed or took something back while Today is open.
  useEffect(() => onListsChanged(() => { refresh(); }), [refresh]);

  // KAN-711: one shared task changed, so one row does.
  useEffect(() => onSharedTaskRead((taskId, task) => {
    if (task) { goneRef.current.delete(taskId); } else { goneRef.current.add(taskId); }
    const isHere = latestTasksRef.current.some(t => t.id === taskId);
    if (!isHere) {
      if (task && filterActiveTasksForDate([task], currentDayRef.current).length > 0) { refresh(); }
      return;
    }
    // Being brushed right now: the screen knows more than the phone's copy.
    if (brushing.has(taskId)) { return; }
    const withRead = (rows: Task[]) => (task ? rows.map(t => (t.id === taskId ? task : t)) : rows.filter(t => t.id !== taskId));
    // KAN-722: now, not on the next render: a list read starting before it would
    // take this row for the user's own change.
    latestTasksRef.current = withRead(latestTasksRef.current);
    setTasks(withRead);
  }), [refresh]);

  useEffect(() => onWatchChange(
    uid, () => loadData(true), taskId => readPaintedTask(uid!, taskId), task => deletedOnWatch(uid!, task),
  ), [uid, loadData]);

  return {
    tasks,
    setTasks,
    isLoading,
    isRefreshing,
    error,
    refresh,
    ensureCurrentDay: ensureCurrentDayForLifecycle,
    customCategories,
    totalPoints,
    requests,
    trips,
    mallSnapshot,
    latestTasksRef,
    currentDay,
  };
}
