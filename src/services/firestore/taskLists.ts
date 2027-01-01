/**
 * taskLists.ts — KAN-706: saving the list inside a task. Each line is written by
 * its own path (`list.<id>`), so two phones offline never undo each other. As
 * for any task, the write is on the phone at once and nobody waits for the server.
 */

import { deleteField, updateDoc } from '@react-native-firebase/firestore';
import type { ListLine, Task } from '../../types';
import { reportHandledError } from '../crashlytics';
import type { JoinedTask } from '../joinTasks';
import { listPlace, newLines } from '../taskList';
import { markTasksDirty } from '../taskMutationSignal';
import { taskRef } from './refs';

function syncFailed(what: string): (error: unknown) => void {
  return err => {
    reportHandledError(`[taskLists] ${what} sync failed`, err);
    markTasksDirty();
  };
}

/** `poi`: the task's, as this phone had it when they were written. */
const byPath = (lines: Record<string, ListLine>, poi: string | undefined) =>
  Object.fromEntries(Object.entries(lines).map(([id, line]) => [`list.${id}`, { ...line, ...(poi ? { for: listPlace(poi) } : {}) }]));

export function addListLines(uid: string, taskId: string, lines: Record<string, ListLine>, poi: string | undefined): void {
  if (Object.keys(lines).length === 0) { return; }
  updateDoc(taskRef(uid, taskId), byPath(lines, poi)).catch(syncFailed('new lines'));
  markTasksDirty();
}

/** KAN-707: a waiting task becomes one for everything to do at its place. Its notes, and the lines it had, stay. */
export function joinTask(uid: string, waiting: Task, { title, things, notes, place }: JoinedTask): void {
  updateDoc(taskRef(uid, waiting.id), {
    // Said by the task from here on: an older one said its kind only in the title that goes.
    ...place, title, ...(notes ? { description: notes } : {}), ...byPath(newLines(things), place.poi),
  }).catch(syncFailed('joined task'));
  markTasksDirty();
}

export function setLinePainted(uid: string, taskId: string, lineId: string, painted: boolean): void {
  updateDoc(taskRef(uid, taskId), {
    [`list.${lineId}.painted`]: painted, [`list.${lineId}.paintedAt`]: Date.now(),
  }).catch(syncFailed('painted line'));
  markTasksDirty();
}

/** What the full form changed: only the lines that differ, so painting elsewhere stays. */
export function editListLines(uid: string, taskId: string, before: Record<string, ListLine>, after: Record<string, ListLine>, poi: string | undefined): void {
  const changes: Record<string, unknown> = byPath(Object.fromEntries(Object.entries(after).filter(([id]) => !before[id])), poi);
  for (const [id, line] of Object.entries(after)) {
    // Only the words: taken out on another phone meanwhile, it stays out.
    if (before[id] && before[id].text !== line.text) { changes[`list.${id}.text`] = line.text; }
  }
  for (const id of Object.keys(before)) { if (!after[id]) { changes[`list.${id}`] = deleteField(); } }
  if (Object.keys(changes).length === 0) { return; }
  updateDoc(taskRef(uid, taskId), changes).catch(syncFailed('edited lines'));
  markTasksDirty();
}
