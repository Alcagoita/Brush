/**
 * brushDays.ts — KAN-604. What stays after a brush is the day and how many
 * (`/users/{uid}/brushDays/{date}`). The task itself is kept only while a trip
 * or a day out in "Where you've been" (or still to come) needs it; any other
 * brushed task goes after two days.
 */

import {
  getFirestore, getDocsFromServer, runTransaction, query, where, increment,
} from '@react-native-firebase/firestore';
import type { Outing, Task, Trip } from '../../types';
import { tasksRef, taskRef, tripsRef, outingsRef, brushDayRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import { dayState } from '../dayLive';
import { addLocalDays, localDateISO, todayISO } from '../../utils/date';
import { reportHandledError } from '../crashlytics';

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

/** What is still to do about a brushed task, or null when nothing is. */
function plan(task: Task, kept: Kept): { remove: boolean; countOn?: string } | null {
  // A keepsake was never brushed; it lives and goes with its day.
  if (!task.done || task.kind === 'keepsake') { return null; }
  // KAN-644: the server no longer checks the date. A task whose date can't be
  // read is left as it is, and stops nothing else.
  if (task.completedAt && typeof task.completedAt.toDate !== 'function') { return null; }
  const brushedOn = task.completedAt ? localDateISO(task.completedAt.toDate()) : undefined;
  const countOn = task.countedOn ? undefined : brushedOn;
  const needed = (!!task.tripId && kept.trips.has(task.tripId)) || (!!task.outingId && kept.days.has(task.outingId));
  const remove = !needed && (!brushedOn || brushedOn < kept.since);
  return remove || countOn ? { remove, countOn } : null;
}

/**
 * Counts any brushed task not yet counted (older ones, and brushes from the
 * watch) and removes those nothing needs. Reads from the server only: deciding
 * what to remove from a partial local copy could remove what a trip still
 * holds. Each task is read again inside the transaction that counts or removes
 * it, so two phones never count it twice. Safe to run again.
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
  const kept: Kept = {
    trips: new Set(mapSnapshotDocs<Trip>(tripsSnap).filter(t => t.kind !== 'offgrid').map(t => t.id)),
    days: new Set(mapSnapshotDocs<Outing>(outingsSnap).filter(o => keepsItsTasks(o, today)).map(o => o.id)),
    // Today's and yesterday's stay: the day nobody set up is read from them.
    since: addLocalDays(today, -1) ?? today,
  };

  const db = getFirestore();
  /** One transaction over `ids`, doing only what `remove` asks for. */
  const tidy = (ids: string[], remove: boolean) => runTransaction(db, async tx => {
    const fresh: { id: string; task: Task | undefined }[] = [];
    for (const id of ids) {
      fresh.push({ id, task: (await tx.get(taskRef(uid, id))).data() as Task | undefined });
    }
    const counts = new Map<string, number>();
    for (const { id, task } of fresh) {
      const todo = task && plan(task, kept);
      if (!todo || todo.remove !== remove) { continue; }
      if (remove) {
        tx.delete(taskRef(uid, id));
      } else {
        tx.update(taskRef(uid, id), { countedOn: todo.countOn });
      }
      if (todo.countOn) { counts.set(todo.countOn, (counts.get(todo.countOn) ?? 0) + 1); }
    }
    counts.forEach((by, date) => tx.set(brushDayRef(uid, date), { date, count: increment(by) }, { merge: true }));
  });

  const todo = done.map(task => ({ id: task.id, plan: plan(task, kept) }));
  const remove = todo.filter(t => t.plan?.remove).map(t => t.id);
  for (let i = 0; i < remove.length; i += REMOVE_CHUNK) {
    await tidy(remove.slice(i, i + REMOVE_CHUNK), true);
  }

  // One each: an old task the rules refuse must not stop the rest.
  for (const { id } of todo.filter(t => t.plan && !t.plan.remove)) {
    await tidy([id], false).catch(err => reportHandledError('[brushDays] task not counted', err));
  }
}
