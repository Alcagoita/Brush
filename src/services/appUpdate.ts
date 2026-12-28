/**
 * appUpdate.ts — KAN-682: a feature this version of Brush is too old for. The
 * server says so by refusing the call; everything else keeps working. Kept for
 * this run only: an update starts the app again.
 */
import { useSyncExternalStore } from 'react';
import { Linking } from 'react-native';
import { reportHandledError } from './crashlytics';

export const APP_VERSION: string = require('../../package.json').version;

const STORE_URL = 'https://play.google.com/store/apps/details?id=com.brush';

export interface UpdateNeeded {
  /** Something asked for a newer Brush. */
  any: boolean;
  /** The search for places close by did: Nearby has only what the phone already knows. */
  nearby: boolean;
}

let state: UpdateNeeded = { any: false, nearby: false };
const listeners = new Set<() => void>();

function set(next: UpdateNeeded): void {
  state = next;
  listeners.forEach(listener => listener());
}

/** The server refused a call because this version is too old for it. */
export function noteUpdateNeeded(nearby = false): void {
  if (state.any && (state.nearby || !nearby)) { return; }
  set({ any: true, nearby: state.nearby || nearby });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useUpdateNeeded(): UpdateNeeded {
  return useSyncExternalStore(subscribe, () => state);
}

export function openStore(): void {
  Linking.openURL(STORE_URL).catch(err => { reportHandledError('[appUpdate] opening the store failed', err); });
}

/** Test-only. */
export function __resetAppUpdateForTests(): void {
  set({ any: false, nearby: false });
}
