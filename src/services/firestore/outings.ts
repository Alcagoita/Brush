/**
 * outings.ts — /users/{uid}/outings/{outingId} (KAN-414).
 *
 * A day out is one place and one day. Its things are ordinary tasks that carry
 * `outingId`; nothing here touches the habitat cache or downloads an area.
 */

import { deleteField, doc, getDoc, getDocs, getDocsFromCache, getFirestore, query, Timestamp, updateDoc, where, writeBatch } from '@react-native-firebase/firestore';
import type { NearPlace, Outing, OutingWindow, Task } from '../../types';
import { outingRef, outingsRef, taskRef, tasksRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import { countBeforeDelete, normalizeLegacyTaskPoi } from './tasks';
import { markTasksDirty } from '../taskMutationSignal';

export type NewOuting = Omit<Outing, 'id' | 'createdAt' | 'arrivedAt' | 'endedAt' | 'unplanned' | 'nearPlaces' | 'keepsakesAnswered' | 'leisureDismissed' | 'lastSeenAt'>;

/** A new line of the day: an ordinary task, created with the day's id. */
export type NewOutingLine = Pick<Task, 'title' | 'category'> & Partial<Pick<Task, 'poi' | 'poiBrand'>>;

/**
 * KAN-581: a day-out write as the caller sees it. The change is already in the
 * phone's copy when this is returned; `saved` settles when the server has it
 * (offline, at the next connection) and rejects only when the server refuses
 * it, after Firestore has undone it on the phone.
 */
export interface OutingWrite {
  saved: Promise<void>;
}

/** What a refused write did to a day. */
export type OutingWriteKind = 'keep' | 'change' | 'end' | 'release' | 'line' | 'keepsake';
type RefusedListener = (outingId: string, kind: OutingWriteKind) => void;
const refusedListeners = new Set<RefusedListener>();

/**
 * KAN-581: told when the server refuses a write to a day. Firestore has then
 * undone it on the phone, so whoever shows the day reads it again. One place
 * for every caller: a screen that has already gone back (the day screen) or a
 * sheet that has closed (Go out) never needs to hold the answer itself.
 */
export function onOutingRefused(listener: RefusedListener): () => void {
  refusedListeners.add(listener);
  return () => { refusedListeners.delete(listener); };
}

/** Starts a batch without waiting for the server. A refusal is logged, the
 *  task list is read again when it touched tasks, and the day's listeners hear. */
function commitLocally(
  batch: ReturnType<typeof writeBatch>,
  outingId: string,
  kind: OutingWriteKind,
  touchesTasks: boolean,
): Promise<void> {
  const saved = batch.commit();
  saved.catch(error => {
    console.warn(`[outings] ${kind} sync failed`, error);
    if (touchesTasks) { markTasksDirty(); }
    refusedListeners.forEach(listener => listener(outingId, kind));
  });
  return saved;
}

/**
 * Creates the day, its new lines, and attaches the user's ticked tasks — in
 * one batch, so the day never exists half-made. Returns the day as written,
 * at once (KAN-581): the server gets it when it can.
 */
export function createOuting(
  uid: string,
  outing: NewOuting,
  lines: NewOutingLine[],
  attachTaskIds: string[],
): OutingWrite & { outing: Outing } {
  const batch = writeBatch(getFirestore());
  const ref = doc(outingsRef(uid));
  const now = Timestamp.now();

  const data = { ...outing, createdAt: now };
  batch.set(ref, data);
  for (const line of lines) {
    batch.set(doc(tasksRef(uid)), {
      ...line,
      done: false,
      outingId: ref.id,
      createdAt: now,
    });
  }
  for (const taskId of attachTaskIds) {
    batch.update(taskRef(uid, taskId), { outingId: ref.id });
  }

  const touchesTasks = lines.length > 0 || attachTaskIds.length > 0;
  const saved = commitLocally(batch, ref.id, 'keep', touchesTasks);
  if (touchesTasks) { markTasksDirty(); }
  return { outing: { id: ref.id, ...data }, saved };
}

/**
 * KAN-532: the memory of a day nobody set up, with the brushes it came from.
 * Its id is the date, so two phones (or two looks) never make two. Returns the
 * day as written and the write itself: the caller shows the day at once and
 * lets the write reach the server when it can (offline first).
 */
export function createUnplannedOuting(
  uid: string,
  day: Pick<Outing, 'destination' | 'centerLat' | 'centerLng' | 'date'>,
  endedAt: number,
  taskIds: string[],
): { outing: Outing; saved: Promise<void> } {
  const batch = writeBatch(getFirestore());
  const ref = doc(outingsRef(uid), `unplanned-${day.date}`);
  const data = { ...day, unplanned: true, endedAt: Timestamp.fromMillis(endedAt), createdAt: Timestamp.now() };
  batch.set(ref, data);
  for (const taskId of taskIds) {
    batch.update(taskRef(uid, taskId), { outingId: ref.id });
  }
  // The phone's copy holds the write at once; the server gets it when it can.
  const saved = batch.commit();
  if (taskIds.length > 0) { markTasksDirty(); }
  return { outing: { id: ref.id, ...data }, saved };
}

/** Every day out the user has. No ordering guarantee. */
export async function getOutings(uid: string): Promise<Outing[]> {
  const snap = await getDocs(outingsRef(uid));
  return mapSnapshotDocs<Outing>(snap);
}

/** KAN-581: every day out the phone holds, without asking the server. */
export async function getSavedOutings(uid: string): Promise<Outing[]> {
  const snap = await getDocsFromCache(outingsRef(uid));
  return mapSnapshotDocs<Outing>(snap);
}

export async function getOuting(uid: string, outingId: string): Promise<Outing | null> {
  const snap = await getDoc(outingRef(uid, outingId));
  if (!snap.exists()) { return null; }
  return { id: snap.id, ...snap.data() } as Outing;
}

/**
 * A waiting day changed in the Go out sheet (KAN-417), in one batch: its
 * place, day and window, its new lines, the lines taken off it (they go back
 * to the list without `outingId`; nothing is deleted) and the tasks ticked
 * to come along.
 */
export function updateOuting(
  uid: string,
  outingId: string,
  changes: Pick<Outing, 'destination' | 'centerLat' | 'centerLng' | 'date'> & { window?: OutingWindow; notifyMorning?: boolean },
  lines: NewOutingLine[],
  releaseTaskIds: string[],
  attachTaskIds: string[],
): OutingWrite {
  const batch = writeBatch(getFirestore());
  const now = Timestamp.now();
  batch.update(outingRef(uid, outingId), {
    destination: changes.destination,
    centerLat:   changes.centerLat,
    centerLng:   changes.centerLng,
    date:        changes.date,
    window:      changes.window ?? deleteField(),
    notifyMorning: changes.notifyMorning ? true : deleteField(),
  });
  for (const line of lines) {
    batch.set(doc(tasksRef(uid)), { ...line, done: false, outingId, createdAt: now });
  }
  for (const taskId of releaseTaskIds) {
    batch.update(taskRef(uid, taskId), { outingId: deleteField() });
  }
  for (const taskId of attachTaskIds) {
    batch.update(taskRef(uid, taskId), { outingId });
  }
  const touchesTasks = lines.length + releaseTaskIds.length + attachTaskIds.length > 0;
  const saved = commitLocally(batch, outingId, 'change', touchesTasks);
  if (touchesTasks) { markTasksDirty(); }
  return { saved };
}

/**
 * Forget a day (KAN-417): the memory goes, and what was brushed or kept for it
 * (KAN-604). A line still open goes back to the normal list. No learned area is
 * touched, and points and usual places are counted elsewhere.
 */
export async function forgetOuting(uid: string, outingId: string): Promise<void> {
  const tasks = await getOutingTasks(uid, outingId);
  const batch = writeBatch(getFirestore());
  tasks.forEach(task => {
    if (task.done || task.kind === 'keepsake') {
      countBeforeDelete(batch, uid, task);
      batch.delete(taskRef(uid, task.id));
    } else {
      batch.update(taskRef(uid, task.id), { outingId: deleteField() });
    }
  });
  batch.delete(outingRef(uid, outingId));
  const saved = batch.commit();
  markTasksDirty();
  await saved;
}

/** Every task that belongs to some day, in one read (Places → Trips, KAN-417). */
export async function getAllOutingTasks(uid: string): Promise<Task[]> {
  const snap = await getDocs(query(tasksRef(uid), where('outingId', '!=', null)));
  return mapSnapshotDocs<Task>(snap).map(normalizeLegacyTaskPoi);
}

/** Every task of one day, brushed or not (KAN-415). */
export async function getOutingTasks(uid: string, outingId: string): Promise<Task[]> {
  const snap = await getDocs(query(tasksRef(uid), where('outingId', '==', outingId)));
  return mapSnapshotDocs<Task>(snap).map(normalizeLegacyTaskPoi);
}

/** The user arrived (KAN-415). Set once; never unset. */
export async function markOutingArrived(uid: string, outingId: string): Promise<void> {
  await updateDoc(outingRef(uid, outingId), { arrivedAt: Timestamp.now() });
}

/** KAN-566: a settled fix found the user still there while the day is live. */
export async function markOutingSeen(uid: string, outingId: string): Promise<void> {
  await updateDoc(outingRef(uid, outingId), { lastSeenAt: Timestamp.now() });
}

/** The day's lines that are still open, as the phone holds them now — brushes
 *  not yet sent included (KAN-581: never a wait for the server). Keepsakes are
 *  not lines: they belong to the day and never go to the list. */
async function openLineIds(uid: string, outingId: string): Promise<string[]> {
  const snap = await getDocsFromCache(query(tasksRef(uid), where('outingId', '==', outingId)));
  return mapSnapshotDocs<Task>(snap)
    .filter(task => !task.done && task.kind !== 'keepsake')
    .map(task => task.id);
}

/**
 * Ends a day (KAN-415), in one batch: the day gets `endedAt`, and each of its
 * open tasks goes back to the normal list without `outingId`. Brushed tasks
 * keep it — they are the day's record. Nothing is deleted.
 *
 * The open lines are read here, not passed in: a screen's copy may not have
 * loaded yet, or may show a brush whose write failed. KAN-581: read from the
 * phone's copy and not awaited, so a day ends offline; a line the phone did
 * not hold is sent back by `releaseOpenLines` when the ended day is read.
 */
export async function endOuting(uid: string, outingId: string): Promise<OutingWrite> {
  const open = await openLineIds(uid, outingId).catch(() => [] as string[]);
  const batch = writeBatch(getFirestore());
  batch.update(outingRef(uid, outingId), { endedAt: Timestamp.now() });
  for (const taskId of open) {
    batch.update(taskRef(uid, taskId), { outingId: deleteField() });
  }
  const saved = commitLocally(batch, outingId, 'end', open.length > 0);
  if (open.length > 0) { markTasksDirty(); }
  return { saved };
}

/**
 * An ended day keeps no open line (KAN-415): any that is still linked — a
 * line added while the day was ending, or a brush whose write was refused
 * after the end — goes back to the normal list. Returns how many went back.
 */
export async function releaseOpenLines(uid: string, outingId: string): Promise<number> {
  const open = await openLineIds(uid, outingId);
  if (open.length === 0) { return 0; }
  const batch = writeBatch(getFirestore());
  for (const taskId of open) {
    batch.update(taskRef(uid, taskId), { outingId: deleteField() });
  }
  // KAN-581: on the phone at once; the server gets it when it can.
  commitLocally(batch, outingId, 'release', true);
  markTasksDirty();
  return open.length;
}

/** A new line on a day already made (KAN-415): an ordinary task with the day's id. */
export function addOutingLine(uid: string, outingId: string, line: NewOutingLine): OutingWrite & { id: string } {
  const ref = doc(tasksRef(uid));
  const batch = writeBatch(getFirestore());
  batch.set(ref, { ...line, done: false, outingId, createdAt: Timestamp.now() });
  const saved = commitLocally(batch, outingId, 'line', true);
  markTasksDirty();
  return { id: ref.id, saved };
}

// ─── What a day leaves behind (KAN-416) ──────────────────────────────────────

/**
 * A keepsake on a day ("Take some pictures"): a task of kind 'keepsake', with
 * no place and a count of 0. It never joins the list and is never brushed.
 */
export function addKeepsake(uid: string, outingId: string, title: string): OutingWrite & { id: string } {
  const ref = doc(tasksRef(uid));
  const batch = writeBatch(getFirestore());
  batch.set(ref, {
    title,
    category: 'personal',
    kind: 'keepsake',
    keepsakeCount: 0,
    done: false,
    outingId,
    createdAt: Timestamp.now(),
  });
  return { id: ref.id, saved: commitLocally(batch, outingId, 'keepsake', false) };
}

/** The count the user gave a keepsake. 0 or more; there is no maximum. */
export async function setKeepsakeCount(uid: string, taskId: string, count: number): Promise<void> {
  await updateDoc(taskRef(uid, taskId), { keepsakeCount: Math.max(0, Math.floor(count)) });
}

/** "Anything else from today?" was answered; it is not asked again. */
export async function answerKeepsakes(uid: string, outingId: string): Promise<void> {
  await updateDoc(outingRef(uid, outingId), { keepsakesAnswered: true });
}

/** KAN-418: the leisure line was put away for this day; it is not offered again. */
export async function dismissLeisure(uid: string, outingId: string): Promise<void> {
  await updateDoc(outingRef(uid, outingId), { leisureDismissed: true });
}

/** The places a live day passed close to (whole list, first-seen order). */
export async function setNearPlaces(uid: string, outingId: string, places: NearPlace[]): Promise<void> {
  await updateDoc(outingRef(uid, outingId), { nearPlaces: places.map(({ name, poiType }) => ({ name, poiType })) });
}
