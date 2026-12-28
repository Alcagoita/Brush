import { getDocs, doc, setDoc, updateDoc, deleteDoc, query, orderBy } from '@react-native-firebase/firestore';
import type { Category } from '../../types';
import { categoriesRef, categoryRef } from './refs';
import { mapSnapshotDocs } from './snapshot';
import { reportHandledError } from '../crashlytics';

// KAN-582: every write lands in the phone's copy at once and reaches the
// server when it can, so no caller waits for the server. The phone is the
// truth (owner, 2026-12-19): a refusal is only logged.
function syncFailed(what: string): (error: unknown) => void {
  return error => reportHandledError(`[categories] ${what} sync failed`, error);
}

/**
 * Create a new custom category.
 * Returns the id, made on the phone.
 */
export async function addCategory(
  uid: string,
  data: Omit<Category, 'id' | 'isBuiltIn'>,
): Promise<string> {
  const ref = doc(categoriesRef(uid));
  setDoc(ref, { ...data, isBuiltIn: false }).catch(syncFailed('add'));
  return ref.id;
}

/**
 * Update a custom category's name or color.
 * Built-in categories should never be passed here.
 */
export async function updateCategory(
  uid: string,
  categoryId: string,
  data: Partial<Pick<Category, 'name' | 'color'>>,
): Promise<void> {
  updateDoc(categoryRef(uid, categoryId), data).catch(syncFailed('update'));
}

/**
 * Permanently delete a custom category.
 * The caller is responsible for ensuring it is not a built-in category.
 */
export async function deleteCategory(uid: string, categoryId: string): Promise<void> {
  deleteDoc(categoryRef(uid, categoryId)).catch(syncFailed('delete'));
}

export async function getCategories(uid: string): Promise<Category[]> {
  const snap = await getDocs(query(categoriesRef(uid), orderBy('name', 'asc')));
  return mapSnapshotDocs<Category>(snap).map(c => ({ ...c, isBuiltIn: false }));
}
