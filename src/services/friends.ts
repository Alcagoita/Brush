/**
 * friends.ts — KAN-650: friends, invites and shared tasks. Challenges are in
 * challenges.ts, through the same door.
 *
 * The app reads its own lists and asks the server for every change (the
 * `friends` function): it never writes to another user. Changes need a
 * connection. The lists open offline, and brushing a shared task is an ordinary
 * brush, which the server passes on once the phone is back online.
 */
import { collection, getDocs, getFirestore, onSnapshot, waitForPendingWrites } from '@react-native-firebase/firestore';
import { httpsCallable } from '@react-native-firebase/functions';
import { COPY } from '../constants/copy';
import type { FriendProfile, FriendRequest, Person, Relation } from '../types';
import { APP_VERSION, noteUpdateNeeded } from './appUpdate';
import { NeedsConnectionError, connectionMessage, onlineOnly } from './connection';
import { functionsService } from './firebase';
import { mapSnapshotDocs } from './firestore/snapshot';
import { markTasksDirty } from './taskMutationSignal';
import { isKnownKind } from '../utils/challengeText';
import { isUpdateNeeded } from '../utils/updateNeeded';

/** Letters before a search asks anything; the server holds the same limit. */
export const SEARCH_MIN = 3;

/** Shown while an action is still waiting for the server. */
export type OnWait = (message: string) => void;

async function ask<T>(action: string, data: object): Promise<T> {
  const callable = httpsCallable<object, T>(functionsService, 'friends');
  try {
    return (await callable({ action, appVersion: APP_VERSION, ...data })).data;
  } catch (err) {
    if (isUpdateNeeded(err)) { noteUpdateNeeded(); }
    throw err;
  }
}

export const change = <T>(action: string, data: object, onWait: OnWait): Promise<T> =>
  onlineOnly(() => ask<T>(action, data), onWait);

// ─── The user's own lists ─────────────────────────────────────────────────────

const listRef = (uid: string, name: 'friends' | 'blocks' | 'requests') =>
  collection(getFirestore(), 'users', uid, name);

const byUsername = (a: { username: string }, b: { username: string }) => a.username.localeCompare(b.username);

export async function getFriends(uid: string): Promise<Person[]> {
  return mapSnapshotDocs<Person>(await getDocs(listRef(uid, 'friends')), 'uid').sort(byUsername);
}

export async function getBlocked(uid: string): Promise<Pick<Person, 'uid' | 'username'>[]> {
  return mapSnapshotDocs<Person>(await getDocs(listRef(uid, 'blocks')), 'uid').sort(byUsername);
}

const newestFirst = (a: FriendRequest, b: FriendRequest) =>
  (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);

/** What this app can show: a newer one may send more (KAN-689). */
const isKnownRequest = (r: FriendRequest) =>
  r.type === 'invite' || r.type === 'task' || (r.type === 'challenge' && isKnownKind(r.challenge));

const requestsIn = (snap: Parameters<typeof mapSnapshotDocs>[0]) =>
  mapSnapshotDocs<FriendRequest>(snap).filter(isKnownRequest).sort(newestFirst);

/** Invites, tasks and challenges waiting for an answer, newest first. */
export async function getRequests(uid: string): Promise<FriendRequest[]> {
  return requestsIn(await getDocs(listRef(uid, 'requests')));
}

/** The same, kept up to date while the Notifications screen is open. */
export function subscribeToRequests(
  uid: string, onNext: (requests: FriendRequest[]) => void, onError: (err: Error) => void,
): () => void {
  return onSnapshot(
    listRef(uid, 'requests'),
    snap => { if (snap) { onNext(requestsIn(snap)); } },
    onError,
  );
}

// ─── What the server does ─────────────────────────────────────────────────────

/** People whose username starts with `query`. */
export async function searchPeople(query: string, onWait: OnWait): Promise<(Person & { relation: Relation })[]> {
  return (await change<{ people: (Person & { relation: Relation })[] }>('search', { query }, onWait)).people;
}

export const getProfile = (who: { username: string } | { uid: string }, onWait: OnWait) =>
  change<FriendProfile>('profile', who, onWait);

export const invite = (uid: string, onWait: OnWait) =>
  change<{ relation: Relation }>('invite', { uid }, onWait);

/** An answered request leaves Today's row and the bell, so Today reads again. */
export async function answered<T>(answer: Promise<T>): Promise<T> {
  const result = await answer;
  markTasksDirty();
  return result;
}

export const answerInvite = (uid: string, accept: boolean, onWait: OnWait) =>
  answered(change<{ relation: Relation }>('answerInvite', { uid, accept }, onWait));

/** `gone`: the sender finished or took it back before the answer. */
export const answerTask = (uid: string, taskId: string, accept: boolean, onWait: OnWait) =>
  answered(change<{ gone?: true }>('answerTask', { uid, taskId, accept }, onWait));

/** The marks on shared tasks go too. */
export const removeFriend = (uid: string, onWait: OnWait) => answered(change('remove', { uid }, onWait));
export const blockPerson  = (uid: string, onWait: OnWait) => answered(change('block', { uid }, onWait));

export const unblockPerson = (uid: string, onWait: OnWait) => change('unblock', { uid }, onWait);

export const reportPerson = (uid: string, what: 'picture' | 'username', onWait: OnWait) =>
  change('report', { uid, what }, onWait);

/** After this long the phone is taken as offline, so the sheet is free again. */
const SAVED_LIMIT_MS = 20_000;

/** Waits until the server has everything saved on this phone. */
async function everythingSaved(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NeedsConnectionError()), SAVED_LIMIT_MS);
  });
  try {
    await Promise.race([waitForPendingWrites(getFirestore()), limit]);
  } finally {
    clearTimeout(timer);
  }
}

/** The server reads the task itself, so it has to have it first. */
export const sendTask = (uid: string, taskId: string, onWait: OnWait) =>
  answered(onlineOnly(async () => {
    await everythingSaved();
    return ask('sendTask', { uid, taskId });
  }, onWait));

/** `id` is a file just uploaded; null removes the picture. */
export const setPicture = (id: string | null) => ask<{ photoURL: string | null }>('setPicture', { id });

// ─── When it did not work ─────────────────────────────────────────────────────

const codeOf = (err: unknown) => String((err as { code?: unknown } | null)?.code ?? '').replace('functions/', '');

/** True when there is nobody by that name, or one of the two blocked the other. */
export const isNobody = (err: unknown) => codeOf(err) === 'not-found';

/** A shared list holds only so many things (KAN-711). */
export const isListFull = (err: unknown): boolean =>
  (err as { details?: { listFull?: unknown } | null } | null)?.details?.listFull === true;

export function friendsErrorMessage(err: unknown, otherwise = COPY.friends.actionFailed): string {
  if (isListFull(err)) { return COPY.taskList.sharedFull; }
  if (codeOf(err) === 'resource-exhausted') { return COPY.friends.tooMany; }
  return connectionMessage(err) ?? otherwise;
}
