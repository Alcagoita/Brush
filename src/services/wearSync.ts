/**
 * src/services/wearSync.ts — KAN-35
 *
 * Syncs the current task list to the Wear OS companion app via the
 * WearSyncModule DataClient wrapper. Called from useTodayScreen whenever
 * the displayed tasks change.
 *
 * Only transmits incomplete tasks — the watch shows undone items only.
 * An open task with a watch receipt tells the watch about a phone undo.
 *
 * No-ops on iOS or when the native module is unavailable (e.g. running in
 * the simulator without Wear OS).
 */

import { AppState, DeviceEventEmitter, Platform } from 'react-native';
import WearSyncModule from '../native/WearSyncModule';
import { Task } from '../types';

export interface WatchTask {
  id:       string;
  title:    string;
  category: string;
  done:     boolean;
  lastWatchBrushAt?: number;
}

let owner: string | null | undefined;

let clearPending = false;
let latestList: string | undefined;
let writing = false;
let retry: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 1_000;

export function setWatchOwner(uid: string | null): void {
  if (owner !== uid) {
    clearPending = clearPending || uid === null || owner != null;
    owner = uid;
    latestList = undefined;
  }
  if (clearPending) { flush(); }
}

export function syncTasksToWatch(tasks: Task[], uid: string | undefined): void {
  // Today can still render the outgoing account during the sign-out animation.
  if (!uid || uid !== owner || Platform.OS !== 'android' || !WearSyncModule) { return; }
  const payload: WatchTask[] = tasks
    .filter(t => !t.done)
    .map(t => ({
      id: t.id, title: t.title, category: t.category, done: t.done,
      lastWatchBrushAt: t.lastWatchBrushAt,
    }));

  latestList = JSON.stringify(payload);
  flush();
}

// One write at a time: an old list cannot finish after sign-out, and a delayed
// clear cannot finish after the next account's list. Only keep the newest list.
async function flush(): Promise<void> {
  if (writing || Platform.OS !== 'android' || !WearSyncModule) { return; }
  clearTimeout(retry);
  writing = true;
  try {
    while (clearPending || latestList !== undefined) {
      const clearing = clearPending;
      const json = clearing ? '[]' : latestList!;
      if (!clearing) { latestList = undefined; }
      let saved = false;
      try {
        saved = await WearSyncModule.syncTasks(json, clearing ? '' : owner!);
      } catch {
        // The native bridge can reject before Play services handles the write.
      }
      if (clearing) {
        if (!saved) {
          retry = setTimeout(flush, retryDelay);
          retryDelay = Math.min(retryDelay * 2, 300_000);
          return;
        }
        clearPending = false;
        retryDelay = 1_000;
      }
    }
  } finally {
    writing = false;
  }
}

// The native read consumes the signal. Preserve it across Today remounts,
// and never let an earlier reload clear a newer change for the same account.
const pendingRefresh = new Map<string, symbol>();

// Native delivery works with JS suspended. Check on subscription and resume
// as well as on the live signal, without polling Firestore on every foreground.
export function onWatchChange(uid: string | undefined, refresh: () => Promise<boolean>) {
  const bridge = WearSyncModule;
  if (!uid || Platform.OS !== 'android' || !bridge) { return; }
  let disposed = false;
  let active = AppState.currentState !== 'background';
  const check = () => {
    bridge.takeWatchChange(uid).then(async changed => {
      if (changed) { pendingRefresh.set(uid, Symbol()); }
      const pending = pendingRefresh.get(uid);
      if (!pending || disposed || !active) { return; }
      const loaded = await refresh();
      if (loaded && !disposed && pendingRefresh.get(uid) === pending) {
        pendingRefresh.delete(uid);
      }
    }).catch(() => { /* Keep the pending change for the next activation. */ });
  };
  const event = DeviceEventEmitter.addListener('BrushWatchChanged', changedUid => {
    if (active && changedUid === uid) { check(); }
  });
  const state = AppState.addEventListener('change', next => {
    active = next === 'active';
    if (active) { check(); }
  });
  if (active) { check(); }
  return () => {
    disposed = true;
    event.remove();
    state.remove();
  };
}
