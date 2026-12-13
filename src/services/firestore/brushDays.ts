/**
 * brushDays.ts — KAN-604. What stays after a brush is the day and how many
 * (`/users/{uid}/brushDays/{date}`). The task itself is kept only while a trip
 * or a day out in "Where you've been" (or still to come) needs it; any other
 * brushed task goes after two days.
 */

import {
  getFirestore, getDocsFromServer, writeBatch, query, where, increment,
} from '@react-native-firebase/firestore';
import type { Outing, Task, Trip } from '../../types';
import { tasksRef, taskRef, tripsRef, outingsRef, brushDayRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import { dayState } from '../dayLive';
import { addLocalDays, localDateISO, todayISO } from '../../utils/date';

/** Two writes per removed task, under Firestore's 500 per batch. */
const REMOVE_CHUNK = 200;

/** A day that left a memory, or may still: its brushed tasks are part of it. */
function keepsItsTasks(outing: Outing, today: string): boolean {
  if (outing.arrivedAt || outing.unplanned) { return true; }
  const state = dayState(outing, today);
  return state !== 'ended' && state !== 'over';
}

/**
 * Counts any brushed task not yet counted (older ones, and brushes from the
 * watch) and removes those nothing needs. Reads from the server only: deciding
 * what to remove from a partial local copy could remove what a trip still
 * holds. Safe to run again.
 */
export async function tidyBrushedTasks(uid: string, today: string = todayISO()): Promise<void> {
  const done = mapSnapshotDocs<Task>(
    await getDocsFromServer(query(tasksRef(uid), where('done', '==', true))),
  );
  if (done.length === 0) { return; }

  const [tripsSnap, outingsSnap] = await Promise.all([
    getDocsFromServer(tripsRef(uid)),
    getDocsFromServer(outingsRef(uid)),
  ]);
  const trips = new Set(mapSnapshotDocs<Trip>(tripsSnap).filter(t => t.kind !== 'offgrid').map(t => t.id));
  const days = new Set(mapSnapshotDocs<Outing>(outingsSnap).filter(o => keepsItsTasks(o, today)).map(o => o.id));
  // Today's and yesterday's stay: the day nobody set up is read from them.
  const yesterday = addLocalDays(today, -1) ?? today;

  const remove: { id: string; countOn?: string }[] = [];
  const count: { id: string; countOn: string }[] = [];
  for (const task of done) {
    // A keepsake was never brushed; it lives and goes with its day.
    if (task.kind === 'keepsake') { continue; }
    const brushedOn = task.completedAt ? localDateISO(task.completedAt.toDate()) : undefined;
    const countOn = task.countedOn ? undefined : brushedOn;
    const needed = (!!task.tripId && trips.has(task.tripId)) || (!!task.outingId && days.has(task.outingId));
    if (!needed && (!brushedOn || brushedOn < yesterday)) {
      remove.push({ id: task.id, countOn });
    } else if (countOn) {
      count.push({ id: task.id, countOn });
    }
  }

  const db = getFirestore();
  const addOne = (batch: ReturnType<typeof writeBatch>, date: string) =>
    batch.set(brushDayRef(uid, date), { date, count: increment(1) }, { merge: true });

  // A removal and its count go together, so neither happens twice.
  for (let i = 0; i < remove.length; i += REMOVE_CHUNK) {
    const batch = writeBatch(db);
    for (const { id, countOn } of remove.slice(i, i + REMOVE_CHUNK)) {
      batch.delete(taskRef(uid, id));
      if (countOn) { addOne(batch, countOn); }
    }
    await batch.commit();
  }

  // One write each: an old task the rules refuse must not stop the rest.
  for (const { id, countOn } of count) {
    const batch = writeBatch(db);
    batch.update(taskRef(uid, id), { countedOn: countOn });
    addOne(batch, countOn);
    await batch.commit().catch(err => console.warn('[brushDays] task not counted', err));
  }
}
