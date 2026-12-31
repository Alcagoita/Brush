/**
 * seen.ts — KAN-708: the marks of a shared task, for the friend's list. Name and
 * time only, never where. Each by its own path, as the lines of a list
 * (taskLists.ts). Marks on a task nobody shares never leave the phone.
 */

import { deleteField, updateDoc } from '@react-native-firebase/firestore';
import { reportHandledError } from '../crashlytics';
import { taskRef } from './refs';

interface Mark { id: string; name: string; at: number }

const syncFailed = (err: unknown) => reportHandledError('[seen] shared mark sync failed', err);

export function keepOnSharedSeen(uid: string, taskId: string, marks: readonly Mark[]): void {
  updateDoc(taskRef(uid, taskId), Object.fromEntries(marks.map(({ id, name, at }) => [`seen.${id}`, { name, at }]))).catch(syncFailed);
}

export function dropFromSharedSeen(uid: string, taskId: string, markId: string): void {
  updateDoc(taskRef(uid, taskId), { [`seen.${markId}`]: deleteField() }).catch(syncFailed);
}
