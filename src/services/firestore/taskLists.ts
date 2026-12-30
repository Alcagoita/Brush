/**
 * taskLists.ts — KAN-706: saving the list inside a task. Each line is written by
 * its own path (`list.<id>`), so two phones offline never undo each other. As
 * for any task, the write is on the phone at once and nobody waits for the server.
 */

import { deleteField, getFirestore, updateDoc, writeBatch } from '@react-native-firebase/firestore';
import type { ListLine, Task } from '../../types';
import { reportHandledError } from '../crashlytics';
import { markTasksDirty } from '../taskMutationSignal';
import { taskRef } from './refs';

function syncFailed(what: string): (error: unknown) => void {
  return err => {
    reportHandledError(`[taskLists] ${what} sync failed`, err);
    markTasksDirty();
  };
}

const byPath = (lines: Record<string, ListLine>) =>
  Object.fromEntries(Object.entries(lines).map(([id, line]) => [`list.${id}`, line]));

export function addListLines(uid: string, taskId: string, lines: Record<string, ListLine>): void {
  if (Object.keys(lines).length === 0) { return; }
  updateDoc(taskRef(uid, taskId), byPath(lines)).catch(syncFailed('new lines'));
  markTasksDirty();
}

export function setLinePainted(uid: string, taskId: string, lineId: string, painted: boolean): void {
  updateDoc(taskRef(uid, taskId), { [`list.${lineId}.painted`]: painted }).catch(syncFailed('painted line'));
  markTasksDirty();
}

/** What the full form changed: only the lines that differ, so painting elsewhere stays. */
export function editListLines(uid: string, taskId: string, before: Record<string, ListLine>, after: Record<string, ListLine>): void {
  const changes: Record<string, unknown> = {};
  for (const [id, line] of Object.entries(after)) {
    if (!before[id]) { changes[`list.${id}`] = line; } else if (before[id].text !== line.text) { changes[`list.${id}.text`] = line.text; }
  }
  for (const id of Object.keys(before)) { if (!after[id]) { changes[`list.${id}`] = deleteField(); } }
  if (Object.keys(changes).length === 0) { return; }
  updateDoc(taskRef(uid, taskId), changes).catch(syncFailed('edited lines'));
  markTasksDirty();
}

/** "No need": the task is about to be done, and nothing is kept from it. */
export function saveNothingKept(uid: string, taskId: string): void {
  updateDoc(taskRef(uid, taskId), { restKept: 'none' }).catch(syncFailed('nothing kept'));
}

/**
 * The new task with what was not painted, and the mark that it was kept: both or neither.
 * Merged, never replaced: another phone may have kept it first and added to it since.
 */
export function saveKeptRest(uid: string, taskId: string, { id, ...kept }: Task): void {
  const batch = writeBatch(getFirestore());
  batch.set(taskRef(uid, id), kept, { merge: true });
  batch.update(taskRef(uid, taskId), { restKept: id });
  batch.commit().catch(syncFailed('kept things'));
  markTasksDirty();
}

/** The brush was undone: the lines go back as they are now, and `keptId`, when given, goes. */
export function saveRestBack(uid: string, taskId: string, lines: Record<string, ListLine>, keptId?: string): void {
  const batch = writeBatch(getFirestore());
  batch.update(taskRef(uid, taskId), { ...byPath(lines), restKept: deleteField() });
  if (keptId) { batch.delete(taskRef(uid, keptId)); }
  batch.commit().catch(syncFailed('things back'));
  markTasksDirty();
}
