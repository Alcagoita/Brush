/**
 * sharedTasks.ts — KAN-711: a task shared with a friend is one task, in two
 * copies the server keeps the same. Every change is saved on the phone at once
 * and passed on in the background. The things on the list can't be changed
 * without internet; painting them can.
 */
import type { Task } from '../types';
import { reportHandledError } from './crashlytics';
import { getSavedTask, getTaskFromServer } from './firestore/tasks';
import { markTasksDirty, tellListsChanged } from './taskMutationSignal';
import { listLines } from './taskList';
import { SHARED_LIST_MAX } from '../utils/sharedList';

/** Both copies follow each other: from the friend's yes until one of them ends it. */
export const isShared = (task: Pick<Task, 'sharedWith' | 'sharedFrom'>): boolean =>
  !!task.sharedFrom || task.sharedWith?.state === 'accepted';

/** Room for `more` things on it. One a friend was sent, answered or not, holds only so many. */
export const hasRoom = (task: Pick<Task, 'list' | 'sharedWith' | 'sharedFrom'>, more = 1): boolean =>
  !(task.sharedWith || task.sharedFrom) || listLines(task).length + more <= SHARED_LIST_MAX;

// ─── One task changed on the server ───────────────────────────────────────────

/** `null`: it is gone from this user's tasks. */
type Listener = (taskId: string, task: Task | null) => void;
const listeners = new Set<Listener>();

export function onSharedTaskRead(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** One painted on the watch is on this phone already, with or without internet (KAN-710). */
export const readPaintedTask = (uid: string, taskId: string) => readSharedTask(uid, taskId, getSavedTask);

/** One deleted on the watch: the screens that show it let it go. */
export function tellTaskGone(taskId: string): void {
  if (listeners.size === 0) { tellListsChanged(); return; }
  listeners.forEach(listener => listener(taskId, null));
}

/** Reads that one task again, and tells the screens that show it. */
export async function readSharedTask(uid: string, taskId: string, read = getTaskFromServer): Promise<void> {
  // Before Today is there: it reads everything when it opens.
  if (listeners.size === 0) { tellListsChanged(); return; }
  try {
    const task = await read(uid, taskId);
    listeners.forEach(listener => listener(taskId, task));
  } catch (err) {
    // Read with the rest, the next time Today is on screen.
    markTasksDirty();
    reportHandledError('[sharedTasks] reading a changed task failed', err);
  }
}

// ─── The list on screen ───────────────────────────────────────────────────────

let openList: string | null = null;
/** The list screen says which one it shows: what a friend adds is seen there, with no alert. */
export function setOpenList(taskId: string | null): void { openList = taskId; }
export const isListOpen = (taskId: string | undefined): boolean => !!taskId && openList === taskId;
