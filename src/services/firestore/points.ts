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
  getDocFromCache,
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
  AchievementsMap,
  PointsHistoryEntry,
  User,
} from '../../types';
import { userRef, pointsHistoryRef } from './refs';

export async function getTotalPoints(uid: string): Promise<number> {
  const snap = await getDoc(userRef(uid));
  return (snap.data() as { totalPoints?: number } | undefined)?.totalPoints ?? 0;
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

/** The phone's own copy, at once and offline (KAN-684). Throws when it holds none. */
export async function getAchievementsOnPhone(uid: string): Promise<AchievementsMap> {
  const user = (await getDocFromCache(userRef(uid))).data() as User | undefined;
  return user?.achievements ?? {};
}

/**
 * Read totalPoints and achievements in a single getDoc
 * (KAN-223 — avoids ProfileScreen/AchievementsScreen tripling the read on
 * /users/{uid} by calling getTotalPoints/getAchievements separately).
 */
export async function getUserPointsSummary(
  uid: string,
): Promise<{ totalPoints: number; achievements: AchievementsMap }> {
  if (getAuth().currentUser?.uid !== uid) {
    throw new Error('getUserPointsSummary: uid must match the authenticated user');
  }

  const snap = await getDoc(userRef(uid));
  const data = snap.data() as User | undefined;
  return {
    totalPoints: data?.totalPoints ?? 0,
    achievements: (data?.achievements ?? {}) as AchievementsMap,
  };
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
