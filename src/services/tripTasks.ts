/**
 * tripTasks.ts — tasks that belong to a trip (KAN-601).
 *
 * A normal task carrying its trip: hidden until the trip's first day
 * (filterActiveTasksForDate), moved and deleted with the trip (firestore/trips),
 * and taken away when the trip is over. What was brushed stays, out of the
 * list, as what was done on that trip.
 */
import {
  getDocs, query, where, runTransaction, getFirestore, writeBatch, doc, Timestamp,
} from '@react-native-firebase/firestore';
import type { Task, Trip } from '../types';
import { tasksRef, taskRef, tripRef } from './firestore/refs';
import { getTrips } from './firestore/trips';
import { getUser } from './firestore/users';
import { getLastKnownPosition } from './geolocation';
import { getDistanceMeters } from './geoDistance';
import { HOME_RADIUS_M } from './home';
import { forgetSeen } from './seenPlaces';
import { markTasksDirty } from './taskMutationSignal';
import { addLocalDays, todayISO } from '../utils/date';
import { reportHandledError } from './crashlytics';

/** The trip's tasks still waiting, oldest first. The brushed ones are its history. */
export async function getTripThings(uid: string, tripId: string): Promise<Task[]> {
  const snap = await getDocs(query(tasksRef(uid), where('tripId', '==', tripId)));
  return snap.docs
    .map((d: { id: string; data: () => unknown }) => ({ ...(d.data() as Task), id: d.id }))
    .filter((task: Task) => !task.done)
    .sort((a: Task, b: Task) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
}

export interface TripThingsChange {
  added: { title: string; poi: string }[];
  renamed: { id: string; title: string }[];
  removed: string[];
}

/**
 * Saves what the trip-things screen changed, in one write. The phone has it at
 * once; the promise answers only when the server does, so do not wait on it
 * before moving on.
 */
export function saveTripThings(uid: string, trip: Pick<Trip, 'id' | 'startDate'>, change: TripThingsChange): Promise<void> {
  if (!trip.startDate) { return Promise.reject(new Error('A trip task needs a trip with a start date')); }
  const batch = writeBatch(getFirestore());
  change.added.forEach(({ title, poi }) => batch.set(doc(tasksRef(uid)), {
    title,
    poi,
    category: 'personal',
    tripId: trip.id,
    tripStartDate: trip.startDate,
    done: false,
    createdAt: Timestamp.now(),
  }));
  change.renamed.forEach(({ id, title }) => batch.update(taskRef(uid, id), { title }));
  change.removed.forEach(id => batch.delete(taskRef(uid, id)));
  const saved = batch.commit();
  change.removed.forEach(id => forgetSeen(uid, id));
  markTasksDirty();
  return saved;
}

/**
 * Which finished trips may lose their tasks now, by end date. With a home set,
 * only once the user is back there; an unknown position keeps them. With no
 * home set, a full day after the trip's last one.
 */
async function endRule(uid: string, today: string): Promise<(endDate: string) => boolean> {
  const never = () => false;
  // Read from the account, not the in-memory copy: at launch "not loaded yet"
  // must never pass for "no home".
  const user = await getUser(uid);
  if (!user) { return never; }
  if (!user.home) { return end => (addLocalDays(end, 2) ?? '9999') <= today; }
  // The OS's last fix, a few minutes old at most: no new location request, and
  // never a position from before the user travelled.
  const here = await getLastKnownPosition();
  if (!here || getDistanceMeters(user.home.lat, user.home.lng, here.lat, here.lng) > HOME_RADIUS_M) { return never; }
  return end => end < today;
}

/**
 * Brings trip tasks in line with their trips, each time the app is opened:
 * takes away the waiting tasks of a finished trip, and repairs what an edit
 * made offline could not reach (a task saved on another phone, not yet here).
 * Every change is checked again on the server, so it waits when offline.
 * Returns how many tasks changed.
 */
export async function reconcileTripTasks(uid: string, today: string = todayISO()): Promise<number> {
  const snap = await getDocs(query(tasksRef(uid), where('tripId', '>', '')));
  const tasks: Task[] = snap.docs.map((d: { id: string; data: () => unknown }) => ({ ...(d.data() as Task), id: d.id }));
  if (tasks.length === 0) { return 0; }

  const trips = new Map((await getTrips(uid)).map(trip => [trip.id, trip]));
  const isPast = (task: Task) => !task.done && (trips.get(task.tripId!)?.endDate ?? today) < today;
  const suspects = tasks.filter(task => {
    const trip = trips.get(task.tripId!);
    if (!trip) { return true; }
    return !task.done && (isPast(task) || (!!trip.startDate && trip.startDate !== task.tripStartDate));
  });
  if (suspects.length === 0) { return 0; }

  const mayEnd = suspects.some(isPast) ? await endRule(uid, today) : () => false;

  let changed = 0;
  for (const task of suspects) {
    try {
      const applied = await runTransaction(getFirestore(), async tx => {
        const ref = taskRef(uid, task.id);
        const current = (await tx.get(ref)).data() as Task | undefined;
        if (!current?.tripId) { return false; }
        const tripSnap = await tx.get(tripRef(uid, current.tripId));
        if (!tripSnap.exists()) { tx.delete(ref); return 'deleted'; }
        // Brushed in the meantime: it is the trip's history now.
        if (current.done) { return false; }
        const { startDate, endDate } = tripSnap.data() as Trip;
        if (endDate && mayEnd(endDate)) { tx.delete(ref); return 'deleted'; }
        if (startDate && startDate !== current.tripStartDate) { tx.update(ref, { tripStartDate: startDate }); return true; }
        return false;
      });
      if (applied === 'deleted') { forgetSeen(uid, task.id); }
      if (applied) { changed += 1; }
    } catch (err) {
      reportHandledError('[tripTasks] could not check a trip task; keeping it', err);
    }
  }
  if (changed > 0) { markTasksDirty(); }
  return changed;
}
