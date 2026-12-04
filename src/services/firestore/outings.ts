/**
 * outings.ts — /users/{uid}/outings/{outingId} (KAN-414).
 *
 * A day out is one place and one day. Its things are ordinary tasks that carry
 * `outingId`; nothing here touches the habitat cache or downloads an area.
 */

import { deleteField, doc, getDoc, getDocs, getFirestore, query, Timestamp, updateDoc, where, writeBatch } from '@react-native-firebase/firestore';
import type { Outing, Task } from '../../types';
import { outingRef, outingsRef, taskRef, tasksRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import { normalizeLegacyTaskPoi } from './tasks';
import { markTasksDirty } from '../taskMutationSignal';

export type NewOuting = Omit<Outing, 'id' | 'createdAt' | 'arrivedAt' | 'endedAt' | 'unplanned'>;

/** A new line of the day: an ordinary task, created with the day's id. */
export type NewOutingLine = Pick<Task, 'title' | 'category'> & Partial<Pick<Task, 'poi' | 'poiBrand'>>;

/**
 * Creates the day, its new lines, and attaches the user's ticked tasks — in
 * one batch, so the day never exists half-made. Returns the day's id.
 */
export async function createOuting(
  uid: string,
  outing: NewOuting,
  lines: NewOutingLine[],
  attachTaskIds: string[],
): Promise<string> {
  const batch = writeBatch(getFirestore());
  const ref = doc(outingsRef(uid));
  const now = Timestamp.now();

  batch.set(ref, { ...outing, createdAt: now });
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

  await batch.commit();
  if (lines.length > 0 || attachTaskIds.length > 0) { markTasksDirty(); }
  return ref.id;
}

/** Every day out the user has. No ordering guarantee. */
export async function getOutings(uid: string): Promise<Outing[]> {
  const snap = await getDocs(outingsRef(uid));
  return mapSnapshotDocs<Outing>(snap);
}

export async function getOuting(uid: string, outingId: string): Promise<Outing | null> {
  const snap = await getDoc(outingRef(uid, outingId));
  if (!snap.exists()) { return null; }
  return { id: snap.id, ...snap.data() } as Outing;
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

/**
 * Ends a day (KAN-415), in one batch: the day gets `endedAt`, and each of its
 * open tasks goes back to the normal list without `outingId`. Brushed tasks
 * keep it — they are the day's record. Nothing is deleted.
 */
export async function endOuting(uid: string, outingId: string, openTaskIds: string[]): Promise<void> {
  const batch = writeBatch(getFirestore());
  batch.update(outingRef(uid, outingId), { endedAt: Timestamp.now() });
  for (const taskId of openTaskIds) {
    batch.update(taskRef(uid, taskId), { outingId: deleteField() });
  }
  await batch.commit();
  if (openTaskIds.length > 0) { markTasksDirty(); }
}

/** A new line on a day already made (KAN-415): an ordinary task with the day's id. */
export async function addOutingLine(uid: string, outingId: string, line: NewOutingLine): Promise<string> {
  const ref = doc(tasksRef(uid));
  const batch = writeBatch(getFirestore());
  batch.set(ref, { ...line, done: false, outingId, createdAt: Timestamp.now() });
  await batch.commit();
  markTasksDirty();
  return ref.id;
}
