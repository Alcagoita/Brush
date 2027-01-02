/**
 * brushDays.ts — KAN-604. What stays after a brush is the day and how many
 * (`/users/{uid}/brushDays/{date}`). The task itself is kept only while a trip
 * or a day out in "Where you've been" (or still to come) needs it; any other
 * brushed task goes after two days.
 */

import {
  getFirestore, getDocsFromServer, runTransaction, query, where,
} from '@react-native-firebase/firestore';
import type { Outing, Task, Trip } from '../../types';
import { tasksRef, taskRef, tripsRef, outingsRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import { dayState } from '../dayLive';
import { addLocalDays, localDateISO, todayISO } from '../../utils/date';

/** Tasks re-read and removed in one transaction. */
const REMOVE_CHUNK = 20;

/** A day that left a memory, or may still: its brushed tasks are part of it. */
function keepsItsTasks(outing: Outing, today: string): boolean {
  if (outing.arrivedAt || outing.unplanned) { return true; }
  const state = dayState(outing, today);
  return state !== 'ended' && state !== 'over';
}

interface Kept {
  trips: Set<string>;
  days: Set<string>;
  /** Brushes from this date on stay whatever they belong to. */
  since: string;
}

function shouldRemove(task: Task, kept: Kept): boolean {
  // A keepsake was never brushed; it lives and goes with its day.
  if (!task.done || task.kind === 'keepsake') { return false; }
  // KAN-644: the server no longer checks the date. A task whose date can't be
  // read is left as it is, and stops nothing else.
  if (task.completedAt && typeof task.completedAt.toDate !== 'function') { return false; }
  const brushedOn = task.completedAt ? localDateISO(task.completedAt.toDate()) : undefined;
  const needed = (!!task.tripId && kept.trips.has(task.tripId)) || (!!task.outingId && kept.days.has(task.outingId));
  return !needed && (!brushedOn || brushedOn < kept.since);
}

/** Only a server read can tell which trips and days still need their tasks.
 * Recheck each task in the transaction in case another phone undid the brush. */
export async function tidyBrushedTasks(uid: string, today: string = todayISO()): Promise<void> {
  const done = mapSnapshotDocs<Task>(
    await getDocsFromServer(query(tasksRef(uid), where('done', '==', true))),
  );
  if (done.length === 0) { return; }

  const [tripsSnap, outingsSnap] = await Promise.all([
    getDocsFromServer(tripsRef(uid)),
    getDocsFromServer(outingsRef(uid)),
  ]);
  const kept: Kept = {
    trips: new Set(mapSnapshotDocs<Trip>(tripsSnap).filter(t => t.kind !== 'offgrid').map(t => t.id)),
    days: new Set(mapSnapshotDocs<Outing>(outingsSnap).filter(o => keepsItsTasks(o, today)).map(o => o.id)),
    // Today's and yesterday's stay: the day nobody set up is read from them.
    since: addLocalDays(today, -1) ?? today,
  };

  const db = getFirestore();
  const remove = done.filter(task => shouldRemove(task, kept)).map(task => task.id);
  for (let i = 0; i < remove.length; i += REMOVE_CHUNK) {
    const ids = remove.slice(i, i + REMOVE_CHUNK);
    await runTransaction(db, async tx => {
      const refs = [];
      for (const id of ids) {
        const ref = taskRef(uid, id);
        const task = (await tx.get(ref)).data() as Task | undefined;
        if (task && shouldRemove(task, kept)) { refs.push(ref); }
      }
      for (const ref of refs) { tx.delete(ref); }
    });
  }
}
