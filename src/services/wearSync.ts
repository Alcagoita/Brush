/**
 * src/services/wearSync.ts — KAN-35
 *
 * Syncs the current task list to the Wear OS companion app via the
 * WearSyncModule DataClient wrapper. Called from useTodayScreen whenever
 * the displayed tasks change.
 *
 * What is sent is built by watchTasks.ts: open tasks only.
 * An open task with a watch receipt tells the watch about a phone undo.
 *
 * No-ops on iOS or when the native module is unavailable (e.g. running in
 * the simulator without Wear OS).
 */

import { AppState, DeviceEventEmitter, Platform } from 'react-native';
import WearSyncModule from '../native/WearSyncModule';
import type { WatchDeleted } from './watchDelete';
import type { WatchTask } from './watchTasks';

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

export function syncTasksToWatch(tasks: WatchTask[], uid: string | undefined): void {
  // Today can still render the outgoing account during the sign-out animation.
  if (!uid || uid !== owner || Platform.OS !== 'android' || !WearSyncModule) { return; }
  latestList = JSON.stringify(tasks);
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
// A line painted on the watch changes one task, so only that one is read again, and
// one deleted there only leaves (KAN-710).
export function onWatchChange(
  uid: string | undefined, refresh: () => Promise<boolean>, readTask: (taskId: string) => Promise<void>,
  onDeleted: (task: WatchDeleted) => Promise<boolean>,
) {
  const bridge = WearSyncModule;
  if (!uid || Platform.OS !== 'android' || !bridge) { return; }
  let disposed = false;
  let active = AppState.currentState !== 'background';
  let painted: Promise<unknown> = Promise.resolve();
  const check = () => {
    const reading = painted = Promise.allSettled([
      painted, bridge.takeWatchPaints(uid).then(tasks => Promise.allSettled(tasks.map(readTask))),
    ]).then(() => {}); // One that fails is saved already: read with the rest, the next time Today loads.
    bridge.getWatchDeletes(uid)
      .then(tasks => Promise.all(tasks.map(async task => {
        if (await onDeleted(task)) { bridge.forgetWatchDelete(uid, task.id); }
      })))
      .catch(() => { /* Deleted already: gone the next time Today loads. */ });
    bridge.takeWatchChange(uid).then(async changed => {
      if (changed) { pendingRefresh.set(uid, Symbol()); }
      // KAN-722: a painted task landing during the list read looks like the user's own
      // change, and would be kept over the server's answer.
      await reading;
      // A later check is still reading its own: the list is read after that one.
      if (reading !== painted) { return; }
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
