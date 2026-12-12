/**
 * tripTasks.ts — tasks that belong to a trip (KAN-601).
 *
 * A normal task carrying its trip: hidden until the trip's first day
 * (filterActiveTasksForDate), moved and deleted with the trip (firestore/trips),
 * and taken away when the trip is over. What was brushed stays, out of the
 * list, as what was done on that trip.
 */
import { getDocs, query, where, writeBatch, getFirestore } from '@react-native-firebase/firestore';
import type { Task, Trip } from '../types';
import { tasksRef, taskRef } from './firestore/refs';
import { addTask } from './firestore/tasks';
import { getTrips } from './firestore/trips';
import { getUser } from './firestore/users';
import { getCurrentPositionIfPermitted } from './geolocation';
import { getDistanceMeters } from './geoDistance';
import { HOME_RADIUS_M } from './home';
import { markTasksDirty } from './taskMutationSignal';
import { addLocalDays, todayISO } from '../utils/date';

type NewTripTask = Omit<Parameters<typeof addTask>[1], 'tripId' | 'tripStartDate'>;

/** Saves a task with its trip. */
export async function addTripTask(uid: string, trip: Pick<Trip, 'id' | 'startDate'>, data: NewTripTask): Promise<string> {
  if (!trip.startDate) { throw new Error('A trip task needs a trip with a start date'); }
  return addTask(uid, { ...data, tripId: trip.id, tripStartDate: trip.startDate });
}

/**
 * Takes away the tasks still waiting from trips that are over. With a home set,
 * only once the user is back there; an unknown position keeps them. With no
 * home set, a full day after the trip's last one. Returns how many left.
 */
export async function endTripTasks(uid: string, today: string = todayISO()): Promise<number> {
  const open = await getDocs(query(tasksRef(uid), where('done', '==', false)));
  const waiting = open.docs
    .map((d: { id: string; data: () => unknown }) => ({ ...(d.data() as Task), id: d.id }))
    .filter((task: Task) => !!task.tripId);
  if (waiting.length === 0) { return 0; }

  const endDates = new Map((await getTrips(uid)).map(trip => [trip.id, trip.endDate]));
  let over = waiting.filter((task: Task) => {
    const end = endDates.get(task.tripId!);
    return !!end && end < today;
  });
  if (over.length === 0) { return 0; }

  // Read from the account, not the in-memory copy: at launch "not loaded yet"
  // must never pass for "no home".
  const user = await getUser(uid);
  if (!user) { return 0; }
  if (user.home) {
    const here = await getCurrentPositionIfPermitted();
    if (!here || getDistanceMeters(user.home.lat, user.home.lng, here.lat, here.lng) > HOME_RADIUS_M) { return 0; }
  } else {
    over = over.filter((task: Task) => (addLocalDays(endDates.get(task.tripId!)!, 2) ?? today) <= today);
    if (over.length === 0) { return 0; }
  }

  const batch = writeBatch(getFirestore());
  over.forEach((task: Task) => batch.delete(taskRef(uid, task.id)));
  // Offline the commit answers only when the server does; the phone's copy is already updated.
  batch.commit().catch(err => console.warn('[tripTasks] could not remove finished trip tasks', err));
  markTasksDirty();
  return over.length;
}
