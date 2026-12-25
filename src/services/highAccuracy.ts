/**
 * highAccuracy — KAN-515 / KAN-521. The high-accuracy window.
 *
 * Not a setting: a window the user opens from Profile, for streets where shops
 * are packed together. It is stored as the moment it ENDS, lasts
 * HIGH_ACCURACY_WINDOW_MIN, and ends by itself. While it is open the location
 * watcher runs at fine accuracy (over the battery saver's light watcher: the
 * user asked for it) and a sticky notification says so.
 *
 * Only the Profile row opens it. The app never opens, suggests or extends it.
 *
 * Module-level state, so Profile, Today's header and the notification button
 * read and change the same answer. The one timer below is not a watcher or a
 * poll: it fires once, at the end.
 *
 * The generation counter: anything that read the stored end time before a
 * change compares the counter before applying what it read, so an older read
 * never undoes a newer choice.
 */

import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { setTrackingAccuracy, isWatchingInBackground, onBackgroundWatchChange } from './geolocation';
import { setHighAccuracyUntilPref } from './firestore';
import {
  HIGH_ACCURACY_ACTION_OFF,
  cancelHighAccuracyNotification,
  isHighAccuracyNotificationShown,
  showHighAccuracyNotification,
} from './highAccuracyNotification';
import { reportHandledError } from './crashlytics';

export const HIGH_ACCURACY_WINDOW_MIN = 60;
const WINDOW_MS = HIGH_ACCURACY_WINDOW_MIN * 60_000;

/**
 * The one rule: on while `now < until`. No end time (including the legacy
 * boolean `highAccuracy`) is off. Never more than one window from now, so a
 * clock set back cannot stretch it.
 */
export function highAccuracyState(until: unknown, now = Date.now()): { on: boolean; remainingMs: number } {
  const left = typeof until === 'number' && Number.isFinite(until) ? until - now : 0;
  const remainingMs = Math.max(0, Math.min(left, WINDOW_MS));
  return { on: remainingMs > 0, remainingMs };
}

let generation = 0;
let openUntil: number | null = null;
let openUid: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** The user has already answered about battery for this window. */
let batteryAnswered = false;
const listeners = new Set<() => void>();

export function highAccuracyGeneration(): number {
  return generation;
}

export function getHighAccuracyUntil(): number | null {
  return openUntil;
}

export function subscribeHighAccuracy(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The end of the open window, or null when none is open. */
export function useHighAccuracyUntil(): number | null {
  return useSyncExternalStore(subscribeHighAccuracy, getHighAccuracyUntil);
}

export function isBatteryAnswered(): boolean {
  return batteryAnswered;
}

export function markBatteryAnswered(): void {
  batteryAnswered = true;
}

/** Set once the location service's starts and stops are being followed. */
let followingWatch = false;

/**
 * Posts the notification for the window that is open now, and only while it
 * still is. While the location service runs, its own notification says it
 * instead (KAN-637): never two permanent ones.
 */
function showForOpenWindow(): Promise<void> {
  const uid = openUid;
  const until = openUntil;
  if (!uid || until == null) { return Promise.resolve(); }
  if (isWatchingInBackground?.()) { return cancelHighAccuracyNotification(); }
  // Asked again around the post: the service may start while it is in flight.
  return showHighAccuracyNotification(
    uid, until, () => openUntil === until && openUid === uid && !isWatchingInBackground?.(),
  );
}

/** Puts the app in the state `until` describes. Storage and notification are the callers'. */
function apply(uid: string | null, until: number | null): void {
  if (timer) { clearTimeout(timer); timer = null; }
  const { on, remainingMs } = highAccuracyState(until);
  openUid = on ? uid : null;
  // The end that was applied: never more than one window from now.
  openUntil = on ? Math.min(until as number, Date.now() + WINDOW_MS) : null;
  if (!on) { batteryAnswered = false; }
  if (!followingWatch && onBackgroundWatchChange) {
    followingWatch = true;
    onBackgroundWatchChange(() => { void showForOpenWindow(); });
  }
  if (on) { setTrackingAccuracy('fine', openUntil); } else { setTrackingAccuracy('coarse'); }
  if (on) {
    timer = setTimeout(() => { void closeHighAccuracyWindow(uid); }, remainingMs);
  }
  listeners.forEach(listener => listener());
}

function save(uid: string, until: number | null): void {
  // Not awaited: offline, the write resolves only on reconnect.
  setHighAccuracyUntilPref(uid, until).catch(err => reportHandledError('[highAccuracy] save failed', err));
}

/**
 * Open the window, or restart its hour. `batteryWarned` says the user was told
 * the battery is low and chose to go ahead.
 */
export function openHighAccuracyWindow(uid: string, { batteryWarned = false } = {}): void {
  generation += 1;
  const until = Date.now() + WINDOW_MS;
  batteryAnswered = batteryWarned;
  apply(uid, until);
  save(uid, until);
  void showForOpenWindow();
}

/**
 * End the window: the switch, the notification's button, or the time running
 * out. Takes effect at once; the promise settles when the notification is gone.
 */
export function closeHighAccuracyWindow(uid: string | null = openUid): Promise<void> {
  generation += 1;
  apply(uid, null);
  if (uid) { save(uid, null); }
  return cancelHighAccuracyNotification();
}

/** At start-up, from the stored end time. An ended window is cleared, never restored. */
export function restoreHighAccuracyWindow(uid: string, until: number | null | undefined): void {
  if (!highAccuracyState(until).on) {
    apply(uid, null);
    void cancelHighAccuracyNotification();
    if (until != null) { save(uid, null); }
    return;
  }
  apply(uid, until as number);
  // The end that was applied, not the stored one: they differ if the clock moved.
  void showForOpenWindow();
}

/** Sign-out: forget the window on this phone without writing to the account. */
export function resetHighAccuracyWindow(): void {
  generation += 1;
  apply(null, null);
  void cancelHighAccuracyNotification();
}

/**
 * On return to the app: a window that ended while it slept is closed, and an
 * Android notification the user swiped away is put back.
 */
export async function checkHighAccuracyOnForeground(): Promise<void> {
  const until = openUntil;
  const uid = openUid;
  if (until == null || !uid) { return; }
  if (!highAccuracyState(until).on) { await closeHighAccuracyWindow(uid); return; }
  if (Platform.OS === 'android' && !(await isHighAccuracyNotificationShown()) && openUntil === until) {
    await showForOpenWindow();
  }
}

/**
 * The notification's "Turn it off", from either notifee handler. Works after a
 * cold start: the account is taken from the notification when sign-in has not
 * been restored yet. Returns whether the action was this one.
 */
export async function handleHighAccuracyAction(
  actionId: string | undefined,
  notificationUid: unknown,
  signedInUid: string | undefined,
): Promise<boolean> {
  if (actionId !== HIGH_ACCURACY_ACTION_OFF) { return false; }
  const owner = typeof notificationUid === 'string' ? notificationUid : null;
  // Another account is signed in now: take the notification down, write nothing.
  const uid = signedInUid && owner && signedInUid !== owner ? null : signedInUid ?? owner;
  // Awaited: the background task must outlive the notification it removes.
  await closeHighAccuracyWindow(uid);
  return true;
}

/** Test-only. */
export function __resetHighAccuracyForTests(): void {
  if (timer) { clearTimeout(timer); }
  timer = null;
  generation = 0;
  openUntil = null;
  openUid = null;
  batteryAnswered = false;
  followingWatch = false;
  listeners.clear();
}
