/**
 * geolocation.ts — Foreground location tracking service (KAN-22 / KAN-162 / KAN-209).
 *
 * Library: expo-location (replaces react-native-geolocation-service, KAN-162).
 *
 * Permissions requested:
 *   Android: FOREGROUND only (ACCESS_FINE_LOCATION / ACCESS_COARSE_LOCATION)
 *   iOS:     When In Use (NSLocationWhenInUseUsageDescription)
 *
 * Proximity works while the app is alive (foreground + backgrounded), stops on kill.
 * No background location permission needed — matches the Google Maps model (KAN-209).
 *
 * KAN-637 — two sources, never both. On Android with Nearby nudges on, a
 * location service keeps looking when the app leaves the screen; it needs only
 * "while using the app" and shows a quiet notification. Otherwise a watcher
 * looks while the app is on screen.
 */

import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';
import { showDialog } from './dialog';
import { COPY } from '../constants/copy';
import { formatClockTime } from '../utils/date';
import { reportHandledError } from './crashlytics';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Coordinates {
  lat: number;
  lng: number;
  /** Accuracy radius in metres. */
  accuracy: number;
  /** Unix timestamp (ms). */
  timestamp: number;
}

/** A returned promise is waited for off screen, so the work it starts can finish. */
export type LocationCallback = (coords: Coordinates) => unknown;
export type LocationErrorCallback = (error: Error) => void;

export type PermissionStatus = 'granted' | 'denied' | 'blocked' | 'unavailable';

// ─── Permission helpers ───────────────────────────────────────────────────────

/**
 * Checks and requests foreground location permission ("While using the app").
 *
 * Returns:
 *   'granted'     — foreground location granted
 *   'denied'      — user denied; can ask again
 *   'blocked'     — permanently denied; user must open Settings
 *   'unavailable' — device does not support location
 */
export async function requestLocationPermission(): Promise<PermissionStatus> {
  try {
    const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();

    if (status === 'granted') return 'granted';

    if (status === 'denied' && !canAskAgain) {
      showBlockedAlert();
      return 'blocked';
    }

    return 'denied';
  } catch (err) {
    reportHandledError('[geolocation] asking for permission failed', err);
    return 'unavailable';
  }
}

function showBlockedAlert(): void {
  showDialog({
    title: COPY.locationBlocked.title,
    body: COPY.locationBlocked.body,
    actions: [
      { label: COPY.locationBlocked.notNow },
      { label: COPY.locationBlocked.openSettings, kind: 'primary', onPress: () => Linking.openSettings() },
    ],
  });
}

// ─── Adaptive accuracy (KAN-55) ───────────────────────────────────────────────

/**
 * Two-tier accuracy model:
 *
 * coarse — cell/WiFi triangulation. Used when all known POIs are > 500 m away.
 *          Low power draw; sufficient to detect when the user is approaching.
 *
 * fine   — GPS. Used when at least one cached POI is ≤ 500 m away.
 *          Higher power draw; required for 50–75 m geofence precision.
 */
export type AccuracyMode = 'coarse' | 'fine';

const FINE_ACCURACY_OPTIONS: Location.LocationOptions = {
  accuracy:       Location.Accuracy.High,
  distanceInterval: 25,
  timeInterval:   8_000,
};

const COARSE_ACCURACY_OPTIONS: Location.LocationOptions = {
  accuracy:       Location.Accuracy.Balanced,
  distanceInterval: 100,
  timeInterval:   30_000,
};

/**
 * KAN-516 — the light watcher of the low-battery saver. Replaces coarse; the
 * user's open high-accuracy window (`fine`) wins over it (KAN-521).
 */
const SAVER_ACCURACY_OPTIONS: Location.LocationOptions = {
  accuracy:       Location.Accuracy.Low,
  distanceInterval: 200,
  timeInterval:   60_000,
};

/** Currently active accuracy mode — module-level to avoid unnecessary restarts. */
let currentAccuracyMode: AccuracyMode = 'coarse';

let batterySaver = false;

/** When the open high-accuracy window ends, for the service notification. */
let windowEnd: number | null = null;

/** Active location callback — stored so we can restart tracking on mode switch. */
let currentLocationCallback: LocationCallback | null = null;
let currentErrorCallback: LocationErrorCallback = defaultErrorHandler;

// ─── Tracking ─────────────────────────────────────────────────────────────────

let watchSubscription: Location.LocationSubscription | null = null;

/** True from startTracking until an explicit stop or a failed start — including
 *  while watchPositionAsync is still pending and there is no subscription yet. */
let trackingWanted = false;

/** False from the moment the app leaves the screen: no watcher runs there. */
let onScreen = true;

/**
 * Guard incremented every time the watcher is started or stopped. The .then()
 * handler captures the value at call time and discards the subscription if the
 * watcher was stopped while watchPositionAsync was still pending.
 */
let _trackingGeneration = 0;

function watchOptions(): Location.LocationOptions {
  return currentAccuracyMode === 'fine'
    ? FINE_ACCURACY_OPTIONS
    : batterySaver ? SAVER_ACCURACY_OPTIONS : COARSE_ACCURACY_OPTIONS;
}

function toCoordinates(position: Location.LocationObject): Coordinates {
  return {
    lat:       position.coords.latitude,
    lng:       position.coords.longitude,
    accuracy:  position.coords.accuracy ?? 999,
    timestamp: position.timestamp,
  };
}

function startWatcher(): void {
  const generation = ++_trackingGeneration;
  Location.watchPositionAsync(watchOptions(), (position) => {
    currentLocationCallback?.(toCoordinates(position));
  }).then((sub) => {
    if (generation !== _trackingGeneration) {
      // The watcher was stopped while the promise was in-flight; discard.
      sub.remove();
      return;
    }
    watchSubscription = sub;
  }).catch(error => {
    if (generation === _trackingGeneration) { trackingWanted = false; }
    reportHandledError('[geolocation] watcher failed', error);
    currentErrorCallback(error);
  });
}

function stopWatcher(): void {
  _trackingGeneration++; // invalidates any in-flight watchPositionAsync promise
  if (watchSubscription !== null) {
    watchSubscription.remove();
    watchSubscription = null;
  }
}

// ─── Location service (KAN-637) ───────────────────────────────────────────────

export const BACKGROUND_WATCH_TASK = 'brush-watch';

/** Set from the Nearby nudges setting: with nudges off there is nothing to look for off screen. */
let keptInBackground = false;

/** What the service was last given; null when this run of the app has none running. */
let serviceKey: string | null = null;

/** True from asking Android to start the service until it confirms a stop. */
let serviceMayRun = false;

/** Starts and stops run one after another: they are slow and must not cross. */
let serviceQueue: Promise<void> = Promise.resolve();

const watchChangeListeners = new Set<() => void>();

function usesService(): boolean {
  return keptInBackground && Platform.OS === 'android';
}

/** True while the location service is the source, and so its notification is up. */
export function isWatchingInBackground(): boolean {
  return serviceKey !== null;
}

/** Told when the service starts or stops. */
export function onBackgroundWatchChange(listener: () => void): () => void {
  watchChangeListeners.add(listener);
  return () => { watchChangeListeners.delete(listener); };
}

function setServiceKey(key: string | null): void {
  const changed = (key === null) !== (serviceKey === null);
  serviceKey = key;
  if (changed) { watchChangeListeners.forEach(listener => listener()); }
}

/**
 * A high-accuracy window is an extra request with its own end, kept by Android:
 * app timers stop off screen, so nothing here can be relied on to close it.
 */
function serviceOptions(): Location.LocationTaskOptions {
  const boost = currentAccuracyMode === 'fine' && windowEnd != null;
  const base = !boost
    ? watchOptions()
    : batterySaver ? SAVER_ACCURACY_OPTIONS : COARSE_ACCURACY_OPTIONS;
  return {
    ...base,
    // Read by our patch of expo-location; not part of its types.
    ...(boost ? {
      brushBoostUntil:    windowEnd,
      brushBoostAccuracy: FINE_ACCURACY_OPTIONS.accuracy,
      brushBoostDistance: FINE_ACCURACY_OPTIONS.distanceInterval,
      brushBoostInterval: FINE_ACCURACY_OPTIONS.timeInterval,
    } : null),
    foregroundService: {
      notificationTitle: COPY.backgroundWatch.title,
      // Says when it ends: the text is not rewritten while the app is off screen.
      notificationBody: boost ? COPY.backgroundWatch.closelyUntil(formatClockTime(windowEnd as number)) : '',
      // Swiping the app away stops the watching.
      killServiceOnDestroy: true,
    },
  };
}

/**
 * Starts the service, or hands it new options. Android only lets it start from
 * the screen; the same options are not sent twice, so a notification the user
 * swiped away stays away.
 */
function startService(): void {
  serviceQueue = serviceQueue.then(async () => {
    if (!trackingWanted || !usesService()) { return; }
    const options = serviceOptions();
    const key = JSON.stringify(options);
    if (key === serviceKey || (serviceKey === null && !onScreen)) { return; }
    // With location off the library registers the task but asks for nothing:
    // don't count it, so the next return to the screen tries again.
    if (!(await Location.hasServicesEnabledAsync())) { throw new Error('location is off'); }
    serviceMayRun = true;
    await Location.startLocationUpdatesAsync(BACKGROUND_WATCH_TASK, options);
    setServiceKey(key);
  }).catch(error => {
    reportHandledError('[geolocation] location service failed', error);
    // Without it, still look while on screen. The watcher also reports location being off.
    if (serviceKey === null && trackingWanted && onScreen) { stopWatcher(); startWatcher(); }
  });
}

function stopService(): void {
  if (Platform.OS !== 'android') { return; }
  serviceQueue = serviceQueue.then(async () => {
    if (trackingWanted && usesService()) { return; } // wanted again meanwhile
    // Asked of Android, not of us: an earlier run of the app may have left it on.
    if (await Location.hasStartedLocationUpdatesAsync(BACKGROUND_WATCH_TASK)) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_WATCH_TASK);
    }
    // Only once Android has stopped it: until then its notification is still up.
    serviceMayRun = false;
    setServiceKey(null);
  }).catch(error => reportHandledError('[geolocation] location service stop failed', error));
}

/** Starts the watcher once any service stop asked for before it has finished. */
function startWatcherAfterService(): void {
  if (!serviceMayRun) { startWatcher(); return; }
  // Any later start or stop moves the generation on and cancels this one.
  const generation = _trackingGeneration;
  serviceQueue = serviceQueue.then(() => {
    if (generation === _trackingGeneration && trackingWanted && onScreen) { startWatcher(); }
  });
}

/** Makes the running source match what is wanted. */
function applySource(): void {
  if (usesService()) {
    stopWatcher();
    startService();
  } else {
    stopWatcher();
    stopService();
    if (onScreen) { startWatcherAfterService(); }
  }
}

/** A location from the service (see backgroundWatchTask.ts). */
export async function deliverBackgroundFix(
  positions: Location.LocationObject[] | undefined,
  error?: { message: string } | null,
): Promise<void> {
  // Nobody to tell (the app was closed and only the service came back), or a
  // service that should be gone: drop the fix and ask for the stop again.
  if (!trackingWanted || !currentLocationCallback || !usesService()) { stopService(); return; }
  if (error) {
    const failure = new Error(error.message);
    reportHandledError('[geolocation] location service error', failure);
    currentErrorCallback(failure);
    return;
  }
  const position = positions?.[positions.length - 1];
  if (position) { await currentLocationCallback(toCoordinates(position)); }
}

/**
 * Starts continuous location tracking.
 *
 * Calls `onLocation` each time the device moves beyond the active distanceInterval.
 * Calls `onError` on any error (permission revoked, GPS off, etc.).
 *
 * Safe to call multiple times — a running watcher is replaced, a running service
 * is kept.
 * Bootstraps in coarse mode (KAN-55); call setTrackingAccuracy() to switch.
 */
export function startTracking(
  onLocation: LocationCallback,
  onError: LocationErrorCallback = defaultErrorHandler,
): void {
  currentLocationCallback = onLocation;
  currentErrorCallback    = onError;
  trackingWanted = true;
  onScreen = true;
  applySource();
}

/**
 * Stops continuous location tracking, the service included.
 * Safe to call when nothing is running.
 */
export function stopTracking(): void {
  trackingWanted = false;
  stopWatcher();
  stopService();
}

/** The app left the screen: the watcher stops, the service carries on. */
export function pauseTrackingOffScreen(): void {
  onScreen = false;
  if (!usesService()) { stopTracking(); return; }
  stopWatcher(); // the one that stands in when the service could not start
}

/** KAN-637 — whether to keep looking off screen (Nearby nudges). */
export function setTrackingKeptInBackground(on: boolean): void {
  if (on === keptInBackground) { return; }
  keptInBackground = on;
  restartTracking();
}

/**
 * Switches the GPS accuracy mode and restarts the source if needed (KAN-55).
 * `until` is when a high-accuracy window ends.
 *
 * No-op if nothing changes — avoids restarting on every location tick.
 */
export function setTrackingAccuracy(mode: AccuracyMode, until: number | null = null): void {
  if (mode === currentAccuracyMode && until === windowEnd) { return; }
  currentAccuracyMode = mode;
  windowEnd = until;
  restartTracking();
}

/** Re-opens a wanted source with the current options. A stopped one stays stopped. */
function restartTracking(): void {
  if (trackingWanted) { applySource(); }
}

/** KAN-516 — puts the watcher on, or takes it off, the light battery-saver setting. */
export function setTrackingBatterySaver(on: boolean): void {
  if (on === batterySaver) { return; }
  batterySaver = on;
  restartTracking();
}

/**
 * One-shot current position query (high accuracy — GPS).
 * Resolves with the device's current coordinates or rejects with a GeoError.
 * Use only when GPS-level accuracy is required (e.g. turn-by-turn).
 */
export function getCurrentPosition(): Promise<Coordinates> {
  return Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  }).then((position) => ({
    lat:       position.coords.latitude,
    lng:       position.coords.longitude,
    accuracy:  position.coords.accuracy ?? 999,
    timestamp: position.timestamp,
  }));
}

/**
 * Return a current fix when foreground permission is already granted.
 * A settings lookup or GPS request that stalls is treated as unavailable.
 */
export async function getCurrentPositionIfPermitted(timeoutMs = 8_000): Promise<Coordinates | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return null;
    return await new Promise<Coordinates | null>(resolve => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout>;
      const finish = (value: Coordinates | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      };
      timer = setTimeout(() => {
        settled = true;
        resolve(null);
      }, timeoutMs);
      // No position now is an answer; the watcher reports what is broken.
      getCurrentPosition().then(finish).catch(() => finish(null));
    });
  } catch (err) {
    reportHandledError('[geolocation] one-off position failed', err);
    return null;
  }
}

/**
 * How old a cached OS fix may be before we stop trusting it (KAN-377).
 *
 * Sized for the questions we ask of it — which area am I in, which places are
 * around me — not for turn-by-turn. Five minutes of walking is ~400 m, inside
 * the Lantern's 1000/1200 m home hysteresis and comparable to the movement
 * that triggers a search anyway. Anything older is thrown away rather than
 * shown: a fix from this morning's commute would name the wrong place with
 * total confidence.
 */
export const LAST_KNOWN_MAX_AGE_MS = 5 * 60_000;

/**
 * The OS's own cached fix, or null if there isn't a recent enough one.
 *
 * Costs no radio, no satellites and no network — it's a read of what the
 * platform already had. That makes it the one position source that answers
 * instantly while offline, which is the whole point: a cold GNSS fix with no
 * assistance data takes 30–60 s, and for most of that time the phone is
 * holding a perfectly good answer from minutes ago.
 *
 * Never throws — no cached fix is an ordinary answer, not an error.
 */
export async function getLastKnownPosition(
  maxAgeMs: number = LAST_KNOWN_MAX_AGE_MS,
): Promise<Coordinates | null> {
  try {
    const position = await Location.getLastKnownPositionAsync({ maxAge: maxAgeMs });
    if (!position) { return null; }
    return {
      lat:       position.coords.latitude,
      lng:       position.coords.longitude,
      accuracy:  position.coords.accuracy ?? 999,
      timestamp: position.timestamp,
    };
  } catch {
    // No cached fix is an ordinary answer (see above).
    return null;
  }
}

/**
 * One-shot position query using network/cell location when available.
 *
 * Tries Balanced accuracy (WiFi/cell, low power) first. If network-based
 * positioning is unavailable (e.g. device is offline), falls back to GPS
 * so proximity checks continue working with no internet connection.
 *
 * Use this for all background proximity checks.
 */
export async function getPositionLowAccuracy(): Promise<Coordinates> {
  const toCoords = (position: Location.LocationObject): Coordinates => ({
    lat:       position.coords.latitude,
    lng:       position.coords.longitude,
    accuracy:  position.coords.accuracy ?? 999,
    timestamp: position.timestamp,
  });

  try {
    const position = await Location.getCurrentPositionAsync({
      accuracy:    Location.Accuracy.Balanced,
      timeInterval: 3_000,
      mayShowUserSettingsDialog: false,
    });
    return toCoords(position);
  } catch {
    // Network-based positioning failed (offline) — fall back to GPS.
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
      mayShowUserSettingsDialog: false,
    });
    return toCoords(position);
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function defaultErrorHandler(error: Error): void {
  reportHandledError('[geolocation] error', error);
}
