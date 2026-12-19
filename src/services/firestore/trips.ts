/**
 * trips.ts — CRUD for /users/{uid}/trips/{tripId} (KAN-234).
 *
 * Firestore-only — this module never touches the on-device habitat cache.
 * Callers (screens/hooks) are responsible for gluing the two together: a
 * deleteTrip caller must also call habitatCache.deleteTripAreaPlaces(trip.cacheAreaId),
 * same cloud/on-device separation the rest of the codebase already keeps.
 */

import {
  getFirestore, getDocs, getDoc, addDoc, updateDoc, deleteDoc, deleteField, writeBatch, query, where, Timestamp,
} from '@react-native-firebase/firestore';
import type { Task, Trip } from '../../types';
import { tripsRef, tripRef, tasksRef, taskRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import { markTasksDirty } from '../taskMutationSignal';
import { countBeforeDelete } from './tasks';

/** Creates a new trip. Returns the auto-generated Firestore document ID. */
export async function addTrip(
  uid: string,
  data: Omit<Trip, 'id' | 'createdAt'>,
): Promise<string> {
  const ref = await addDoc(tripsRef(uid), { ...data, createdAt: Timestamp.now() });
  // Today reads trips (KAN-507): a trip write makes its next focus re-read them.
  markTasksDirty();
  return ref.id;
}

/** Fetches every trip for the user. No ordering guarantee beyond Firestore's default. */
export async function getTrips(uid: string): Promise<Trip[]> {
  const snap = await getDocs(tripsRef(uid));
  return mapSnapshotDocs<Trip>(snap);
}

/** Every task that belongs to some trip, in one read (Places → Trips, KAN-604). */
export async function getAllTripTasks(uid: string): Promise<Task[]> {
  const snap = await getDocs(query(tasksRef(uid), where('tripId', '!=', null)));
  return mapSnapshotDocs<Task>(snap);
}

/** Fetches a single trip by id. */
export async function getTrip(uid: string, tripId: string): Promise<Trip | null> {
  const snap = await getDoc(tripRef(uid, tripId));
  if (!snap.exists()) { return null; }
  return { id: snap.id, ...snap.data() } as Trip;
}

type TripUpdate = Partial<Pick<
  Trip,
  'startDate' | 'endDate' | 'areaRadius' | 'expiresAt' | 'preRefreshedAt' | 'cloudflareExport'
>>;

/** The tasks added to this trip (KAN-601). */
async function tripTasks(uid: string, tripId: string): Promise<Task[]> {
  const snap = await getDocs(query(tasksRef(uid), where('tripId', '==', tripId)));
  return mapSnapshotDocs<Task>(snap);
}

/** Updates mutable trip metadata after user edits or a (re)download. */
export async function updateTrip(
  uid: string,
  tripId: string,
  data: TripUpdate,
): Promise<void> {
  const patch: Record<string, unknown> = { ...data };
  if ('startDate' in data && data.startDate === undefined) { patch.startDate = deleteField(); }
  if ('endDate' in data && data.endDate === undefined) { patch.endDate = deleteField(); }
  if ('preRefreshedAt' in data && data.preRefreshedAt === undefined) { patch.preRefreshedAt = deleteField(); }
  // KAN-601: the trip's tasks follow its first day, in the same write, so an
  // edit made offline never leaves one without the other.
  const ids = data.startDate ? (await tripTasks(uid, tripId)).map(task => task.id) : [];
  if (ids.length === 0) {
    await updateDoc(tripRef(uid, tripId), patch);
  } else {
    const batch = writeBatch(getFirestore());
    batch.update(tripRef(uid, tripId), patch);
    ids.forEach(id => batch.update(taskRef(uid, id), { tripStartDate: data.startDate }));
    await batch.commit();
  }
  markTasksDirty();
}

/** Deletes the trip and its tasks (KAN-601). Caller must also delete its habitat_places rows via deleteTripAreaPlaces(trip.cacheAreaId). */
export async function deleteTrip(uid: string, tripId: string): Promise<void> {
  const tasks = await tripTasks(uid, tripId);
  if (tasks.length === 0) {
    await deleteDoc(tripRef(uid, tripId));
  } else {
    const batch = writeBatch(getFirestore());
    tasks.forEach(task => {
      countBeforeDelete(batch, uid, task);
      batch.delete(taskRef(uid, task.id));
    });
    batch.delete(tripRef(uid, tripId));
    await batch.commit();
  }
  markTasksDirty();
}
