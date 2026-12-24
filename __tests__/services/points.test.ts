/**
 * Unit tests for the points & achievements reads (KAN-30).
 *
 * Covers:
 *   hasAchievement
 *     - returns true when the achievement document exists
 *     - returns false when the document does not exist
 *   getTotalPoints / getCurrentStreak (KAN-218 — one-shot, not live subscriptions)
 *     - returns 0 when the field is absent from the user doc
 *     - returns the stored number when present
 *   getAchievements (KAN-218)
 *     - returns {} when the user doc has no achievements field
 *     - returns the achievements map as stored
 *   getPointsHistory (KAN-218, cursor pagination KAN-222)
 *     - returns an empty page when the collection is empty
 *     - maps documents to PointsHistoryEntry objects (includes doc id)
 *     - deduplicates legacy entries within a page — keeps only the latest entry per taskId
 *     - does not collapse non-task entries that share taskId=""
 *     - over-fetches by one doc; returns a nextCursor only when a doc exists beyond pageSize
 *     - returns a null nextCursor when exactly pageSize docs exist (no false "has more")
 *     - passes the cursor to startAfter when fetching a subsequent page
 *     - throws when uid does not match the authenticated user (KAN-222 review fix)
 */

// ─── Firestore mock ───────────────────────────────────────────────────────────

const mockGetDoc          = jest.fn();
const mockGetDocs         = jest.fn();

// getPointsHistory enforces uid === the authenticated user's uid — default to
// 'uid-1' to match the uid used throughout the existing test suite; individual
// tests override via mockGetAuth.mockReturnValueOnce(...) to exercise the guard.
const mockGetAuth = jest.fn((): { currentUser: { uid: string } | null } => ({ currentUser: { uid: 'uid-1' } }));
jest.mock('@react-native-firebase/auth', () => ({
  getAuth: () => mockGetAuth(),
}));

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore:    jest.fn(),
  collection:      jest.fn(() => ({ _type: 'collection' })),
  doc:             jest.fn(() => ({ _type: 'doc' })),
  addDoc:          jest.fn(),
  getDoc:          (...args: unknown[]) => mockGetDoc(...args),
  updateDoc:       jest.fn(),
  getDocs:         (...args: unknown[]) => mockGetDocs(...args),
  deleteDoc:       jest.fn(),
  query:           jest.fn((...a: unknown[]) => a[0]),
  where:           jest.fn(),
  orderBy:         jest.fn(),
  limit:           jest.fn((n: number) => ({ _limit: n })),
  startAfter:      jest.fn((cursor: unknown) => ({ _startAfter: cursor })),
  Timestamp:       {},
}));

// ─── Imports (after mocks) ────────────────────────────────────────────────────

import {
  hasAchievement,
  getTotalPoints,
  getCurrentStreak,
  getAchievements,
  getUserPointsSummary,
  getPointsHistory,
} from '../../src/services/firestore';

// ─── Helpers ──────────────────────────────────────────────────────────────────

beforeEach(() => jest.clearAllMocks());

// ─── hasAchievement ───────────────────────────────────────────────────────────

describe('hasAchievement', () => {
  it('returns true when the achievement document exists', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => true });
    expect(await hasAchievement('uid-1', 'first_task')).toBe(true);
  });

  it('returns false when the document does not exist', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    expect(await hasAchievement('uid-1', 'daily_complete_2026-05-29')).toBe(false);
  });
});

// ─── getTotalPoints / getCurrentStreak ────────────────────────────────────────

describe('getTotalPoints / getCurrentStreak (KAN-218 — one-shot, not live subscriptions)', () => {
  it('getTotalPoints returns 0 when the field is absent from the user doc', async () => {
    mockGetDoc.mockResolvedValueOnce({ data: () => ({ uid: 'uid-1' }), exists: () => true });
    expect(await getTotalPoints('uid-1')).toBe(0);
  });

  it('getTotalPoints returns the stored number when present', async () => {
    mockGetDoc.mockResolvedValueOnce({ data: () => ({ totalPoints: 7 }), exists: () => true });
    expect(await getTotalPoints('uid-1')).toBe(7);
  });

  it('getCurrentStreak returns 0 when the field is absent from the user doc', async () => {
    mockGetDoc.mockResolvedValueOnce({ data: () => ({ uid: 'uid-1' }), exists: () => true });
    expect(await getCurrentStreak('uid-1')).toBe(0);
  });

  it('getCurrentStreak returns the stored number when present', async () => {
    mockGetDoc.mockResolvedValueOnce({ data: () => ({ currentStreak: 4 }), exists: () => true });
    expect(await getCurrentStreak('uid-1')).toBe(4);
  });
});

// ─── getAchievements (KAN-218) ────────────────────────────────────────────────

describe('getAchievements', () => {
  it('returns {} when the user doc has no achievements field', async () => {
    mockGetDoc.mockResolvedValueOnce({ data: () => ({ uid: 'uid-1' }), exists: () => true });
    expect(await getAchievements('uid-1')).toEqual({});
  });

  it('returns the achievements map as stored on the user doc', async () => {
    const map = { first_task: { earnedAt: null, earnCount: 1, progress: 1, target: 1 } };
    mockGetDoc.mockResolvedValueOnce({ data: () => ({ achievements: map }), exists: () => true });
    expect(await getAchievements('uid-1')).toEqual(map);
  });
});

// ─── getUserPointsSummary (KAN-223) ──────────────────────────────────────────

describe('getUserPointsSummary', () => {
  it('returns defaults when the user doc has none of the three fields', async () => {
    mockGetDoc.mockResolvedValueOnce({ data: () => ({ uid: 'uid-1' }), exists: () => true });
    expect(await getUserPointsSummary('uid-1')).toEqual({
      totalPoints: 0,
      currentStreak: 0,
      achievements: {},
    });
  });

  it('returns the stored totalPoints, currentStreak, and achievements from a single getDoc', async () => {
    const map = { first_task: { earnedAt: null, earnCount: 1, progress: 1, target: 1 } };
    mockGetDoc.mockResolvedValueOnce({
      data: () => ({ totalPoints: 7, currentStreak: 4, achievements: map }),
      exists: () => true,
    });

    expect(await getUserPointsSummary('uid-1')).toEqual({
      totalPoints: 7,
      currentStreak: 4,
      achievements: map,
    });
    expect(mockGetDoc).toHaveBeenCalledTimes(1);
  });

  it('throws when uid does not match the authenticated user', async () => {
    mockGetAuth.mockReturnValueOnce({ currentUser: { uid: 'someone-else' } });

    await expect(getUserPointsSummary('uid-1')).rejects.toThrow(
      'getUserPointsSummary: uid must match the authenticated user',
    );
    expect(mockGetDoc).not.toHaveBeenCalled();
  });

  it('throws when there is no authenticated user', async () => {
    mockGetAuth.mockReturnValueOnce({ currentUser: null });

    await expect(getUserPointsSummary('uid-1')).rejects.toThrow(
      'getUserPointsSummary: uid must match the authenticated user',
    );
  });
});

// ─── getPointsHistory (KAN-218, cursor pagination KAN-222) ───────────────────

describe('getPointsHistory', () => {
  it('returns an empty page when the collection is empty', async () => {
    mockGetDocs.mockResolvedValueOnce({ docs: [] });
    expect(await getPointsHistory('uid-1', 20)).toEqual({ entries: [], nextCursor: null });
  });

  it('maps documents to PointsHistoryEntry objects including doc id', async () => {
    const fakeTs = { toDate: () => new Date('2026-05-29') };
    const docs = [
      {
        id:   'hist-2',
        data: () => ({
          taskId:    'task-2',
          taskTitle: 'Pick up meds',
          awardedAt: fakeTs,
          points:    1,
          reason:    'task_completed',
        }),
      },
      {
        id:   'hist-1',
        data: () => ({
          taskId:    'task-1',
          taskTitle: 'Buy milk',
          awardedAt: fakeTs,
          points:    1,
          reason:    'task_completed',
        }),
      },
    ];
    mockGetDocs.mockResolvedValueOnce({ docs });

    const result = await getPointsHistory('uid-1', 20);

    expect(result.entries).toEqual([
      { id: 'hist-2', taskId: 'task-2', taskTitle: 'Pick up meds', awardedAt: fakeTs, points: 1, reason: 'task_completed' },
      { id: 'hist-1', taskId: 'task-1', taskTitle: 'Buy milk',     awardedAt: fakeTs, points: 1, reason: 'task_completed' },
    ]);
    // Fewer docs than pageSize — no more pages.
    expect(result.nextCursor).toBeNull();
  });

  it('deduplicates legacy entries within a page — keeps only the latest entry per taskId (KAN-128)', async () => {
    const olderTs = { toDate: () => new Date('2026-05-28') };
    const newerTs = { toDate: () => new Date('2026-05-29') };
    // Docs arrive ordered newest-first (as Firestore orderBy awardedAt desc guarantees).
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        // Newest duplicate for task-1 — should be kept.
        {
          id:   'task-1_2026-05-29',
          data: () => ({
            taskId:    'task-1',
            taskTitle: 'Buy milk',
            awardedAt: newerTs,
            points:    1,
            reason:    'task_completed',
          }),
        },
        // Older duplicate for task-1 — should be dropped.
        {
          id:   'auto-id-legacy',
          data: () => ({
            taskId:    'task-1',
            taskTitle: 'Buy milk',
            awardedAt: olderTs,
            points:    1,
            reason:    'task_completed',
          }),
        },
        // Unique entry — should be kept.
        {
          id:   'task-2_2026-05-29',
          data: () => ({
            taskId:    'task-2',
            taskTitle: 'Pick up meds',
            awardedAt: newerTs,
            points:    1,
            reason:    'task_completed',
          }),
        },
      ],
    });

    const { entries } = await getPointsHistory('uid-1', 20);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ id: 'task-1_2026-05-29', taskId: 'task-1' });
    expect(entries[1]).toMatchObject({ id: 'task-2_2026-05-29', taskId: 'task-2' });
  });

  it('does not collapse non-task entries that share taskId=""', async () => {
    const fakeTs = { toDate: () => new Date('2026-05-29') };
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        {
          id:   'streak-1',
          data: () => ({
            taskId: '', taskTitle: '3-day streak', awardedAt: fakeTs,
            points: 1, reason: 'streak_bonus',
          }),
        },
        {
          id:   'achievement-1',
          data: () => ({
            taskId: '', taskTitle: 'Achievement unlocked: first_brush', awardedAt: fakeTs,
            points: 5, reason: 'achievement_bonus',
          }),
        },
        {
          id:   'daily-1',
          data: () => ({
            taskId: '', taskTitle: 'Daily complete: 2026-05-29', awardedAt: fakeTs,
            points: 2, reason: 'daily_complete_bonus',
          }),
        },
      ],
    });

    // All three must be present — none collapsed despite sharing taskId:''
    const { entries } = await getPointsHistory('uid-1', 20);
    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatchObject({ id: 'streak-1',      reason: 'streak_bonus' });
    expect(entries[1]).toMatchObject({ id: 'achievement-1', reason: 'achievement_bonus' });
    expect(entries[2]).toMatchObject({ id: 'daily-1',       reason: 'daily_complete_bonus' });
  });

  it('returns a nextCursor (the last doc of the page) when more docs exist beyond pageSize', async () => {
    const fakeTs = { toDate: () => new Date('2026-05-29') };
    const lastDocOfPage = {
      id:   'hist-2',
      data: () => ({
        taskId: 'task-2', taskTitle: 'Pick up meds', awardedAt: fakeTs,
        points: 1, reason: 'task_completed',
      }),
    };
    // Over-fetch: the service requests pageSize+1 docs, so a 3rd doc here
    // signals a next page without itself belonging to this one.
    const extraDoc = {
      id:   'hist-3',
      data: () => ({
        taskId: 'task-3', taskTitle: 'Walk the dog', awardedAt: fakeTs,
        points: 1, reason: 'task_completed',
      }),
    };
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        {
          id:   'hist-1',
          data: () => ({
            taskId: 'task-1', taskTitle: 'Buy milk', awardedAt: fakeTs,
            points: 1, reason: 'task_completed',
          }),
        },
        lastDocOfPage,
        extraDoc,
      ],
    });

    const result = await getPointsHistory('uid-1', 2);
    expect(result.entries).toHaveLength(2);
    expect(result.entries.map(e => e.id)).toEqual(['hist-1', 'hist-2']);
    expect(result.nextCursor).toBe(lastDocOfPage);
  });

  it('returns a null nextCursor when exactly pageSize docs exist and no more remain (KAN-222 review fix)', async () => {
    const fakeTs = { toDate: () => new Date('2026-05-29') };
    // Firestore returns exactly pageSize docs (no pageSize+1-th doc) — this is
    // the true last page, and previously would have falsely reported a cursor.
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        {
          id:   'hist-1',
          data: () => ({
            taskId: 'task-1', taskTitle: 'Buy milk', awardedAt: fakeTs,
            points: 1, reason: 'task_completed',
          }),
        },
        {
          id:   'hist-2',
          data: () => ({
            taskId: 'task-2', taskTitle: 'Pick up meds', awardedAt: fakeTs,
            points: 1, reason: 'task_completed',
          }),
        },
      ],
    });

    const result = await getPointsHistory('uid-1', 2);
    expect(result.entries).toHaveLength(2);
    expect(result.nextCursor).toBeNull();
  });

  it('passes the cursor to startAfter when fetching a subsequent page', async () => {
    mockGetDocs.mockResolvedValueOnce({ docs: [] });
    const cursor = { id: 'hist-2' };

    await getPointsHistory('uid-1', 20, cursor as never);

    expect(mockGetDocs).toHaveBeenCalled();
    const { startAfter } = jest.requireMock('@react-native-firebase/firestore') as {
      startAfter: jest.Mock;
    };
    expect(startAfter).toHaveBeenCalledWith(cursor);
  });

  it('throws when uid does not match the authenticated user', async () => {
    mockGetAuth.mockReturnValueOnce({ currentUser: { uid: 'someone-else' } });

    await expect(getPointsHistory('uid-1', 20)).rejects.toThrow(
      'getPointsHistory: uid must match the authenticated user',
    );
    expect(mockGetDocs).not.toHaveBeenCalled();
  });

  it('throws when there is no authenticated user', async () => {
    mockGetAuth.mockReturnValueOnce({ currentUser: null });

    await expect(getPointsHistory('uid-1', 20)).rejects.toThrow(
      'getPointsHistory: uid must match the authenticated user',
    );
  });
});
