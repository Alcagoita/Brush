/**
 * locationAccess.ts — KAN-641: whether the phone lets Brush see where the user
 * is ("While using the app", never more: KAN-231), and the one time it asks.
 *
 * Opening the app, or coming back to it, only checks. The question comes once,
 * after an explanation, when the first task with a place is saved. Otherwise
 * only the user brings it up, from Today's quiet row, the Lantern or Settings.
 */

import { useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import { COPY } from '../constants/copy';
import { reportHandledError } from './crashlytics';
import { readPrompt, writePrompt } from './dayPrompts';
import { showDialog } from './dialog';

export interface LocationAccess {
  /** Brush can see where the user is: permission given, and the phone's location on. Null until the phone has answered once. */
  allowed: boolean | null;
  /** The permission alone. The nearby engine follows this one: it carries on by itself when the phone's location comes back. */
  permitted: boolean | null;
  /** Our explanation, or the phone's question after it, is on the screen. */
  asking: boolean;
}

/** On the phone: the user answered or closed the explanation, whatever came of it. */
const EXPLAINED_KEY = 'locationExplained';
/** The same for this run, in case the phone could not save it. */
let explained = false;

let access: LocationAccess = { allowed: null, permitted: null, asking: false };
const listeners = new Set<() => void>();

function update(next: Partial<LocationAccess>): void {
  const merged = { ...access, ...next };
  if (merged.allowed === access.allowed && merged.permitted === access.permitted
    && merged.asking === access.asking) { return; }
  access = merged;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The last known answer, shared by every screen. */
export function useLocationAccess(): LocationAccess {
  return useSyncExternalStore(subscribe, () => access);
}

async function readPermission(): Promise<Location.LocationPermissionResponse> {
  const permission = await Location.getForegroundPermissionsAsync();
  await settle(permission.granted);
  return permission;
}

/** Takes in a permission answer, with whether the phone's own location is on. */
async function settle(permitted: boolean): Promise<void> {
  update({ permitted, allowed: permitted && await Location.hasServicesEnabledAsync() });
}

function markExplained(): void {
  explained = true;
  writePrompt(EXPLAINED_KEY, true);
}

/** Whether Brush may see where the user is. Never asks. */
export async function checkLocationAllowed(): Promise<boolean> {
  try {
    await readPermission();
    return access.allowed === true;
  } catch (err) {
    reportHandledError('[locationAccess] check failed', err);
    // No answer is not a no: what was known stays.
    if (access.allowed == null) { update({ allowed: false, permitted: access.permitted ?? false }); }
    return access.allowed === true;
  }
}

/**
 * The user asked to turn location on: the phone's question or, where the phone
 * no longer shows it, its settings. From there the user comes back later, and
 * the check on return finds the answer.
 */
export async function turnOnLocation(): Promise<boolean> {
  try {
    const before = await readPermission();
    if (before.granted) {
      if (!access.allowed) { await turnOnPhoneLocation(); }
      return access.allowed === true;
    }
    const after = await Location.requestForegroundPermissionsAsync();
    await settle(after.granted);
    // Blocked before and after: no question was shown. Blocked only after: the
    // user has just said no, and is not sent anywhere. The request comes first
    // because the phone also reads as blocked once "Only this time" ran out,
    // and then it does ask.
    if (!after.granted && !before.canAskAgain && !after.canAskAgain) { await Linking.openSettings(); }
    return access.allowed === true;
  } catch (err) {
    reportHandledError('[locationAccess] asking failed', err);
    return false;
  }
}

/**
 * The mark beside the greeting: straight to the phone's location switch, or,
 * when it is the permission that is missing, the way to give it.
 */
export async function openLocationSettings(): Promise<void> {
  try {
    if (!(await readPermission()).granted) { await turnOnLocation(); return; }
    if (Platform.OS === 'android') {
      await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
    } else {
      await Linking.openSettings();
    }
  } catch (err) {
    reportHandledError('[locationAccess] opening the settings failed', err);
    // The tap still has to do something: Android's own question.
    await turnOnLocation();
  }
}

/** Permission is there, but the phone's own location is off. */
async function turnOnPhoneLocation(): Promise<void> {
  if (Platform.OS !== 'android') { await Linking.openSettings(); return; }
  // Android's own question. A no rejects, and is an answer, not a failure.
  await Location.enableNetworkProviderAsync().catch(() => {});
  await readPermission();
}

/**
 * A task was saved. The first one with a place brings the question, if this
 * phone was never asked; the answer to it, or the one already known, comes back.
 * Never rejects, so a caller may let it run on.
 */
export async function askLocationAfterTask(hasPlace: boolean): Promise<boolean> {
  let toExplain: boolean;
  try {
    const permission = await readPermission();
    if (permission.granted) { return access.allowed === true; }
    toExplain = needsExplaining(permission);
  } catch (err) {
    reportHandledError('[locationAccess] check after a task failed', err);
    // Not known now, so nothing is promised.
    return false;
  }
  if (!hasPlace || !toExplain || access.asking) { return false; }
  return explainThenAsk();
}

/**
 * KAN-695 — the user tapped the Lantern's "Turn on location": the explanation
 * first if this phone never had it, else straight to turning it on.
 */
export async function askLocationFromLantern(): Promise<void> {
  if (access.asking) { return; }
  let toExplain = false;
  try {
    toExplain = needsExplaining(await readPermission());
  } catch (err) {
    // Turning it on asks the phone again.
    reportHandledError('[locationAccess] check from the Lantern failed', err);
  }
  if (access.asking) { return; }
  await (toExplain ? explainThenAsk() : turnOnLocation());
}

/** The phone never asked, and neither did we. */
function needsExplaining(permission: Location.LocationPermissionResponse): boolean {
  return permission.status === Location.PermissionStatus.UNDETERMINED && permission.canAskAgain
    && !explained && !readPrompt(EXPLAINED_KEY, false);
}

/** Our explanation, then the phone's question. */
async function explainThenAsk(): Promise<boolean> {
  update({ asking: true });
  const allowed = await new Promise<boolean>(resolve => {
    showDialog({
      title: COPY.locationAsk.title,
      body: COPY.locationAsk.body,
      actions: [{
        label: COPY.locationAsk.continue,
        kind: 'primary',
        onPress: () => { markExplained(); turnOnLocation().then(resolve, () => resolve(false)); },
      }],
      // The back button: not asked now, and not again by ourselves.
      onDismiss: () => { markExplained(); resolve(false); },
    });
  });
  update({ asking: false });
  return allowed;
}

export function __resetLocationAccessForTests(): void {
  access = { allowed: null, permitted: null, asking: false };
  explained = false;
}
