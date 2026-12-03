/**
 * outings.ts — /users/{uid}/outings/{outingId} (KAN-414).
 *
 * A day out is one place and one day. Its things are ordinary tasks that carry
 * `outingId`; nothing here touches the habitat cache or downloads an area.
 */

import { doc, getDoc, getDocs, getFirestore, Timestamp, writeBatch } from '@react-native-firebase/firestore';
import type { Outing, Task } from '../../types';
import { outingRef, outingsRef, taskRef, tasksRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import { markTasksDirty } from '../taskMutationSignal';

export type NewOuting = Omit<Outing, 'id' | 'createdAt' | 'arrivedAt' | 'unplanned'>;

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
