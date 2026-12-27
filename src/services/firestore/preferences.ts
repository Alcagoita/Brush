/**
 * Feature-flag style user preferences stored on the root user document.
 *
 * Low-battery pause (KAN-52) lives under `poiPreferences` on /users/{uid} to
 * keep user-controlled feature flags in one document instead of adding a
 * subcollection per flag.
 *
 * User Preferences (KAN-120) is a separate document:
 * /users/{uid}/userPreferences/prefs.
 */

import { getDoc, getDocFromCache, setDoc, updateDoc, serverTimestamp, deleteField } from '@react-native-firebase/firestore';
import type { User, UserPreferences } from '../../types';
import { userRef, userPrefsRef, tripOfferMemoryRef, notificationRowRef, homeQuestionRef } from './refs';
import type { TripOfferMemory } from '../tripOffer';
import { reportHandledError } from '../crashlytics';

/**
 * Persist the user's "Pause nearby alerts on low battery" preference.
 * Pass `true` to enable, `false` to disable. Default server value is absent
 * (treated as false by callers and the proximity engine).
 */
export async function setLowBatteryPausePref(
  uid: string,
  enabled: boolean,
): Promise<void> {
  await updateDoc(userRef(uid), { 'poiPreferences.lowBatteryPause': enabled });
}

/**
 * KAN-521 — when the high-accuracy window ends (epoch ms), or null. The older
 * `poiPreferences.highAccuracy` boolean is left on user documents, unread.
 */
export async function setHighAccuracyUntilPref(
  uid: string,
  until: number | null,
): Promise<void> {
  await updateDoc(userRef(uid), { 'poiPreferences.highAccuracyUntil': until });
}

/** KAN-366 — defer the proactive download to Wi-Fi. Default false (any connection). */
export async function setWifiOnlyDownloadsPref(
  uid: string,
  enabled: boolean,
): Promise<void> {
  await updateDoc(userRef(uid), { 'poiPreferences.wifiOnlyDownloads': enabled });
}

/**
 * KAN-524 — what the "On a trip?" row remembers: the stay's note and the areas
 * where the user said "Not for this area". KAN-606: it holds positions, so it
 * lives on an owner-only document (users/{uid}/private/tripOffer), never on the
 * root user document, which any signed-in user can read. Read once, never
 * listened to.
 */
export async function getTripOfferMemory(uid: string): Promise<TripOfferMemory | null> {
  const snap = await getDoc(tripOfferMemoryRef(uid));
  return (snap.data() as TripOfferMemory | undefined) ?? null;
}

export async function setTripOfferMemory(uid: string, memory: TripOfferMemory): Promise<void> {
  await setDoc(tripOfferMemoryRef(uid), memory);
  // Memory KAN-524 wrote on the root document: take it off now that a copy is private.
  await updateDoc(userRef(uid), { tripOffer: deleteField() }).catch(err => reportHandledError('[preferences] tidy trip offer failed', err));
}

/** KAN-656 — whether the user said no to "Shall I tell you when you're near?", on any phone. */
export async function getNotificationRowDeclined(uid: string): Promise<boolean> {
  const snap = await getDoc(notificationRowRef(uid));
  return snap.data()?.declined === true;
}

export async function setNotificationRowDeclined(uid: string): Promise<void> {
  await setDoc(notificationRowRef(uid), { declined: true });
}

/** KAN-678 — whether "Where's home?" has been answered, on any phone. */
export async function getHomeQuestionClosed(uid: string): Promise<boolean> {
  const snap = await getDoc(homeQuestionRef(uid));
  return snap.data()?.closed === true;
}

export async function setHomeQuestionClosed(uid: string): Promise<void> {
  await setDoc(homeQuestionRef(uid), { closed: true });
}

/**
 * Read the user's low-battery pause preference once.
 * Returns `false` if not yet set.
 */
export async function getLowBatteryPausePref(uid: string): Promise<boolean> {
  const snap = await getDoc(userRef(uid));
  const data = snap.data() as User | undefined;
  return data?.poiPreferences?.lowBatteryPause ?? false;
}

/**
 * Read preferences once. Returns a partial object — missing fields mean the
 * user has never saved that preference; callers should fall back to
 * DEFAULT_USER_PREFERENCES for any missing key.
 */
export async function getUserPreferences(
  uid: string,
): Promise<Partial<UserPreferences>> {
  const snap = await getDoc(userPrefsRef(uid));
  return (snap.data() as Partial<UserPreferences>) ?? {};
}

/** KAN-611: the phone's own copy of the preferences. Throws when the phone holds none. */
export async function getSavedUserPreferences(
  uid: string,
): Promise<Partial<UserPreferences>> {
  const snap = await getDocFromCache(userPrefsRef(uid));
  return (snap.data() as Partial<UserPreferences>) ?? {};
}

/**
 * Merge-write any subset of preferences. Safe to call with partial objects;
 * keys not present in `prefs` are left untouched.
 */
export async function updateUserPreferences(
  uid: string,
  prefs: Partial<UserPreferences>,
): Promise<void> {
  await setDoc(userPrefsRef(uid), prefs, { merge: true });
}

/**
 * Stamp lastOpenedAt on every foreground event.
 * Called from App.tsx AppState listener (KAN-124 dependency).
 */
export async function markLastOpenedAt(uid: string): Promise<void> {
  await setDoc(
    userPrefsRef(uid),
    { lastOpenedAt: serverTimestamp() },
    { merge: true },
  );
}
