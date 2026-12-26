/**
 * locationAccess.ts — KAN-641: whether the phone lets Brush see where the user
 * is ("While using the app", never more: KAN-231), and the one time it asks.
 *
 * Opening the app, or coming back to it, only checks. The question comes once,
 * after an explanation, when the first task with a place is saved. After that
 * only the user brings it back, from Today's quiet row or from Settings.
 */

import { useSyncExternalStore } from 'react';
import { Linking } from 'react-native';
import * as Location from 'expo-location';
import { COPY } from '../constants/copy';
import { reportHandledError } from './crashlytics';
import { readPrompt, writePrompt } from './dayPrompts';
import { showDialog } from './dialog';

export interface LocationAccess {
  /** Null until the phone has answered once. */
  allowed: boolean | null;
  /** Our explanation, or the phone's question after it, is on the screen. */
  asking: boolean;
}

/** On the phone: the explanation was shown, whatever came of it. */
const EXPLAINED_KEY = 'locationExplained';

let access: LocationAccess = { allowed: null, asking: false };
const listeners = new Set<() => void>();

function update(next: Partial<LocationAccess>): void {
  const merged = { ...access, ...next };
  if (merged.allowed === access.allowed && merged.asking === access.asking) { return; }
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
  update({ allowed: permission.granted });
  return permission;
}

/** Whether Brush may see where the user is. Never asks. */
export async function checkLocationAllowed(): Promise<boolean> {
  try {
    return (await readPermission()).granted;
  } catch (err) {
    reportHandledError('[locationAccess] check failed', err);
    // No answer is not a no: what was known stays.
    if (access.allowed == null) { update({ allowed: false }); }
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
    if (before.granted) { return true; }
    const after = await Location.requestForegroundPermissionsAsync();
    update({ allowed: after.granted });
    // Blocked before and after: no question was shown. Blocked only after: the
    // user has just said no, and is not sent anywhere. The request comes first
    // because the phone also reads as blocked once "Only this time" ran out,
    // and then it does ask.
    if (!after.granted && !before.canAskAgain && !after.canAskAgain) { await Linking.openSettings(); }
    return after.granted;
  } catch (err) {
    reportHandledError('[locationAccess] asking failed', err);
    return false;
  }
}

/**
 * A task was saved. The first one with a place brings the question, if this
 * phone was never asked; the answer to it, or the one already known, comes back.
 * Never rejects, so a caller may let it run on.
 */
export async function askLocationAfterTask(hasPlace: boolean): Promise<boolean> {
  let neverAsked: boolean;
  try {
    const permission = await readPermission();
    if (permission.granted) { return true; }
    neverAsked = permission.status === Location.PermissionStatus.UNDETERMINED && permission.canAskAgain;
  } catch (err) {
    reportHandledError('[locationAccess] check after a task failed', err);
    return access.allowed === true;
  }
  if (!hasPlace || !neverAsked || access.asking || readPrompt(EXPLAINED_KEY, false)) { return false; }

  writePrompt(EXPLAINED_KEY, true);
  update({ asking: true });
  const allowed = await new Promise<boolean>(resolve => {
    showDialog({
      title: COPY.locationAsk.title,
      body: COPY.locationAsk.body,
      actions: [{
        label: COPY.locationAsk.continue,
        kind: 'primary',
        onPress: () => { turnOnLocation().then(resolve, () => resolve(false)); },
      }],
      // The back button: not asked now, and not again by ourselves.
      onDismiss: () => resolve(false),
    });
  });
  update({ asking: false });
  return allowed;
}

export function __resetLocationAccessForTests(): void {
  access = { allowed: null, asking: false };
}
