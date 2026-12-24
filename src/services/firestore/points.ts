/**
 * Points & Achievements.
 *
 * Collections:
 *   /users/{uid}/pointsHistory/{id}      — one doc per point awarded
 *   /users/{uid}/achievements/{id}       — one doc per earned achievement
 *
 * totalPoints is denormalised onto /users/{uid} for fast reads.
 *
 * Read only: the server writes all of these (functions/src/rewards.ts).
 */

import {
  getDoc,
  getDocFromServer,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
} from '@react-native-firebase/firestore';
import type { QueryConstraint, QueryDocumentSnapshot } from '@react-native-firebase/firestore';
import { getAuth } from '@react-native-firebase/auth';
import type {
  Achievement,
  AchievementsMap,
  PointsHistoryEntry,
  User,
} from '../../types';
import { userRef, pointsHistoryRef, achievementsRef, achievementRef } from './refs';
import { mapSnapshotDocs } from './snapshot';

/** Shown on the onboarding reward card. The server gives the points (KAN-271). */
export const ONBOARDING_BONUS_POINTS = 10;

/**
 * Check whether an achievement has already been awarded.
 */
export async function hasAchievement(
  uid: string,
  achievementId: string,
): Promise<boolean> {
  const snap = await getDoc(achievementRef(uid, achievementId));
  return snap.exists();
}

export async function getTotalPoints(uid: string): Promise<number> {
  const snap = await getDoc(userRef(uid));
  return (snap.data() as { totalPoints?: number } | undefined)?.totalPoints ?? 0;
}

/** Read the user's current streak once. Reads the `currentStreak` field on /users/{uid}. */
export async function getCurrentStreak(uid: string): Promise<number> {
  const snap = await getDoc(userRef(uid));
  return (snap.data() as { currentStreak?: number } | undefined)?.currentStreak ?? 0;
}

/**
 * Read the user's achievements map once (KAN-129).
 * Reads from the `achievements` field on the user document — not the old
 * subcollection.
 */
export async function getAchievements(uid: string): Promise<AchievementsMap> {
  const snap = await getDoc(userRef(uid));
  const data = snap.data() as User | undefined;
  return (data?.achievements ?? {}) as AchievementsMap;
}

/**
 * The server's achievements map, never the phone's copy (KAN-649): the phone's
 * can be older than what the server has counted. Throws offline.
 */
export async function getAchievementsFromServer(uid: string): Promise<AchievementsMap> {
  const snap = await getDocFromServer(userRef(uid));
  const data = snap.data() as User | undefined;
  return (data?.achievements ?? {}) as AchievementsMap;
}

/**
 * Read totalPoints, currentStreak, and achievements in a single getDoc
 * (KAN-223 — avoids ProfileScreen/AchievementsScreen tripling the read on
 * /users/{uid} by calling getTotalPoints/getCurrentStreak/getAchievements separately).
 */
export async function getUserPointsSummary(
  uid: string,
): Promise<{ totalPoints: number; currentStreak: number; achievements: AchievementsMap }> {
  if (getAuth().currentUser?.uid !== uid) {
    throw new Error('getUserPointsSummary: uid must match the authenticated user');
  }

  const snap = await getDoc(userRef(uid));
  const data = snap.data() as User | undefined;
  return {
    totalPoints: data?.totalPoints ?? 0,
    currentStreak: data?.currentStreak ?? 0,
    achievements: (data?.achievements ?? {}) as AchievementsMap,
  };
}

/**
 * One-time fetch of any user's earned achievements, newest first.
 * Used to read a friend's achievements for the comparison view (KAN-105).
 * Firestore rules allow any authenticated user to read achievements.
 */
export async function getAchievementsForUser(uid: string): Promise<Achievement[]> {
  const snap = await getDocs(query(achievementsRef(uid), orderBy('earnedAt', 'desc')));
  return mapSnapshotDocs<Achievement>(snap);
}

/** Opaque cursor for {@link getPointsHistory} pagination — pass back the
 *  previous page's `nextCursor` to fetch the following page. */
export type PointsHistoryCursor = QueryDocumentSnapshot;

export interface PointsHistoryPage {
  entries: PointsHistoryEntry[];
  /** Pass to the next call's `cursor` param. `null` when there are no more pages. */
  nextCursor: PointsHistoryCursor | null;
}

/**
 * Fetch one page of the user's points history, newest first (KAN-222).
 *
 * Server-side cursor pagination: pass `cursor` (the previous page's
 * `nextCursor`) to fetch the page after it. `nextCursor` is `null` once the
 * last page has been reached.
 *
 * Deduplicates task_completed entries by taskId *within this page only* —
 * docs are ordered newest-first, so the first occurrence of a taskId on a
 * page is the most recent one seen so far. Non-task entries (achievement_bonus,
 * streak_bonus, etc.) all carry taskId:'' and are never deduplicated. Because a
 * duplicate can land on a later page than its most-recent counterpart, callers
 * that accumulate pages (e.g. PointsHistoryScreen) must track seen taskIds
 * across pages themselves to preserve the "one entry per task" behaviour.
 */
export async function getPointsHistory(
  uid: string,
  pageSize: number,
  cursor?: PointsHistoryCursor | null,
): Promise<PointsHistoryPage> {
  if (getAuth().currentUser?.uid !== uid) {
    throw new Error('getPointsHistory: uid must match the authenticated user');
  }

  // Over-fetch by one doc so a page that exactly fills pageSize can be told
  // apart from the true last page — otherwise snap.docs.length === pageSize
  // would falsely report a next page whenever the remaining docs are an exact
  // multiple of pageSize.
  const constraints: QueryConstraint[] = [orderBy('awardedAt', 'desc'), limit(pageSize + 1)];
  if (cursor) { constraints.push(startAfter(cursor)); }

  const snap = await getDocs(query(pointsHistoryRef(uid), ...constraints));

  const hasMorePages = snap.docs.length > pageSize;
  const pageDocs      = hasMorePages ? snap.docs.slice(0, pageSize) : snap.docs;

  const seen = new Set<string>();
  const entries: PointsHistoryEntry[] = [];
  for (const d of pageDocs) {
    const entry = { id: d.id, ...d.data() } as PointsHistoryEntry;
    if (entry.reason === 'task_completed' && entry.taskId) {
      if (!seen.has(entry.taskId)) {
        seen.add(entry.taskId);
        entries.push(entry);
      }
    } else {
      entries.push(entry);
    }
  }

  const lastDoc = pageDocs[pageDocs.length - 1];

  return { entries, nextCursor: hasMorePages && lastDoc ? lastDoc : null };
}
