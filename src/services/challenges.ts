/**
 * challenges.ts — KAN-651: friends challenging each other.
 *
 * The app reads the challenges this user is in and asks the server for every
 * change (the `friends` function), like the rest of what two people do together.
 * The server counts the brushes, so nothing here says that a task was done.
 */
import {
  collection, doc, getDocs, getFirestore, onSnapshot, query, where,
} from '@react-native-firebase/firestore';
import type { Challenge } from '../types';
import { readPrompt, writePrompt } from './dayPrompts';
import { isKnownKind } from '../utils/challengeText';
import { mapSnapshotDocs } from './firestore/snapshot';
import { answered, change, type OnWait } from './friends';

/** The server holds the same limits. */
export const MIN_GOAL = 2;
export const MAX_GOAL = 100;
export const MAX_INVITED = 10;

const DAY_MS = 24 * 60 * 60 * 1000;
/** A result nobody opened stays on the list this long. */
const RESULT_DAYS = 7;

const challengesRef = () => collection(getFirestore(), 'challenges');

// ─── Reading ──────────────────────────────────────────────────────────────────

const seenKey = (uid: string, id: string) => `challenge_seen_${uid}_${id}`;

/** The user has read how it ended, so it leaves the list. */
export const markResultSeen = (uid: string, id: string) => writePrompt(seenKey(uid, id), true);

/** The ones to list: said yes to, and running, about to start, or with a result not read yet. */
export async function getChallenges(uid: string): Promise<Challenge[]> {
  const mine = mapSnapshotDocs<Challenge>(
    await getDocs(query(challengesRef(), where('members', 'array-contains', uid))),
  );
  return mine
    .filter(c => isKnownKind(c) && c.participants[uid]?.status === 'accepted')
    .filter(c => c.status !== 'ended' || (
      c.result !== 'cancelled'
      && Date.now() - (c.endedAt?.toMillis?.() ?? Date.now()) < RESULT_DAYS * DAY_MS
      && !readPrompt(seenKey(uid, c.id), false)
    ))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
}

/** One challenge, kept up to date while its screen is open. Null when it isn't there, or is of a kind this app doesn't know. */
export function subscribeToChallenge(
  id: string, onNext: (challenge: Challenge | null) => void, onError: (err: Error) => void,
): () => void {
  return onSnapshot(
    doc(challengesRef(), id),
    snap => {
      if (!snap) { return; }
      const held = snap.exists() ? ({ ...snap.data(), id: snap.id } as Challenge) : null;
      onNext(held && isKnownKind(held) ? held : null);
    },
    onError,
  );
}

// ─── What the server does ─────────────────────────────────────────────────────

export const newChallengeId = () => doc(challengesRef()).id;

/** The moment a day (YYYY-MM-DD) ends on this phone. */
export function endOfDay(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day + 1).getTime();
}

export type NewChallenge =
  & { id: string; uids: string[] }
  & ({ type: 'goal'; goalCount: number } | { type: 'time'; until: string });

/** The same `id` again changes nothing, so a repeated call is safe. */
export const sendChallenge = (challenge: NewChallenge, onWait: OnWait) =>
  change('challenge', challenge.type === 'time'
    ? { ...challenge, endsAt: endOfDay(challenge.until) }
    : challenge, onWait);

/** `gone`: it ended before the answer. */
export const answerChallenge = (id: string, accept: boolean, onWait: OnWait) =>
  answered(change<{ gone?: true }>('answerChallenge', { id, accept }, onWait));

export const leaveChallenge = (id: string, onWait: OnWait) => change('leaveChallenge', { id }, onWait);
export const cancelChallenge = (id: string, onWait: OnWait) => change('cancelChallenge', { id }, onWait);

/** The person the server says is not a friend any more, if that is why it refused. */
export const notFriendIn = (err: unknown): string | null =>
  (err as { details?: { notFriend?: string } } | null)?.details?.notFriend ?? null;
