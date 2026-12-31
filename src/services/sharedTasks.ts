/**
 * sharedTasks.ts — KAN-711: a task shared with a friend is one task, in two
 * copies the server keeps the same. Paint, title, place and notes are saved on
 * the phone as always and passed on later; the things on the list change on the
 * server, so they need a connection.
 */
import { COPY } from '../constants/copy';
import type { ListLine, Task } from '../types';
import { NeedsConnectionError } from './connection';
import { reportHandledError } from './crashlytics';
import { getSavedTask, getTaskFromServer } from './firestore/tasks';
import { change as askServer, friendsErrorMessage, isListFull } from './friends';
import { markTasksDirty, tellListsChanged } from './taskMutationSignal';
import { listLines, newLines, withWords } from './taskList';
import { SHARED_LIST_MAX } from '../utils/sharedList';
import { isUpdateNeeded } from '../utils/updateNeeded';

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

// ─── Changing the list ────────────────────────────────────────────────────────

/** No answer after this long is no connection: a shop's Wi-Fi can lead nowhere. */
const ANSWER_MS = 5_000;

export interface SharedListChange {
  add?: Record<string, ListLine>;
  /** New words, by line. */
  edit?: Record<string, string>;
  remove?: string[];
  /** What `add` has was just taken out: the friend gets no alert for it. */
  back?: true;
  /** Another place: the list ends for both, and `add` is the new one's. */
  place?: Record<string, string>;
}

/** It was brushed or taken back before the change got there: nothing was saved. */
export class TaskGoneError extends Error {
  constructor() { super('The shared task is gone.'); }
}

/** An id for one change, kept when it is sent again: the server then knows it has it. */
export const newChangeId = () => Object.keys(newLines(['change']))[0];

/** What the form changed, or null when the list is as it was. */
export function listChangeBetween(before: Task['list'], after: Record<string, ListLine>, place?: Record<string, string>): SharedListChange | null {
  const had = withWords(before);
  if (place) { return Object.keys(had).length + Object.keys(after).length > 0 ? { place, add: after } : null; }
  const add = Object.fromEntries(Object.entries(after).filter(([id]) => !had[id]));
  const edit = Object.fromEntries(Object.entries(after)
    .filter(([id, line]) => had[id] && had[id].text !== line.text).map(([id, line]) => [id, line.text]));
  const remove = Object.keys(had).filter(id => !after[id]);
  return Object.keys(add).length + Object.keys(edit).length + remove.length > 0 ? { add, edit, remove } : null;
}

/**
 * Settles once the server has it on both sides, and throws when it did not answer
 * in time, or the task is gone. A late answer still reaches the screens, and a
 * change sent again with its `changeId` is not made twice.
 */
export async function changeSharedList(uid: string, taskId: string, change: SharedListChange, changeId: string): Promise<void> {
  const sent = askServer<{ gone?: true }>('changeList', { taskId, changeId, ...change }, () => {}).then(async ({ gone }) => {
    await readSharedTask(uid, taskId);
    if (gone) { throw new TaskGoneError(); }
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NeedsConnectionError()), ANSWER_MS);
  });
  try {
    await Promise.race([sent, limit]);
  } finally {
    clearTimeout(timer);
  }
}

/** The line to show when a change did not reach the server. */
export function sharedListProblem(err: unknown): string {
  // Any other failure is a server that did not answer: phones call that "internal".
  const isRefusal = isUpdateNeeded(err) || isListFull(err) || /resource-exhausted/.test(String((err as { code?: unknown } | null)?.code));
  return isRefusal ? friendsErrorMessage(err) : COPY.taskList.needsConnection;
}

// ─── The list on screen ───────────────────────────────────────────────────────

let openList: string | null = null;
/** The list screen says which one it shows: what a friend adds is seen there, with no alert. */
export function setOpenList(taskId: string | null): void { openList = taskId; }
export const isListOpen = (taskId: string | undefined): boolean => !!taskId && openList === taskId;
