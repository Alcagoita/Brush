import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import * as admin from 'firebase-admin';
// Not `admin.firestore.FieldValue`: the functions emulator loses it.
import { FieldPath, FieldValue } from 'firebase-admin/firestore';
import { ENFORCE_APP_CHECK } from './appCheck';

type AchievementType =
  | 'first_task'
  | 'first_brush'
  | 'right_place'
  | 'worth_wait'
  | 'custom_cat'
  | 'out_about'
  | 'early_bird'
  | 'day_complete'
  | 'on_a_roll'
  | 'explorer'
  | 'centurion'
  | 'challenge_winner'
  | 'task_shared'
  | 'friend_task';

interface AchievementEntry {
  earnedAt: FieldValue | admin.firestore.Timestamp | null;
  earnCount: number;
  progress: number;
  target: number;
}

type AchievementsMap = Partial<Record<AchievementType, AchievementEntry>>;

interface UserDoc {
  totalPoints?: number;
  currentStreak?: number;
  brushedPoiTypes?: string[];
  achievements?: AchievementsMap;
}

interface TaskDoc {
  title: string;
  done: boolean;
  poi?: string;
  completedPlaceId?: string;
  completedPoiType?: string;
  createdAt?: admin.firestore.Timestamp;
  completedAt?: admin.firestore.Timestamp;
  /** KAN-649: the hour on the phone's clock, which only the phone knows. */
  completedHour?: number;
  /** Only tasks made before KAN-363, and ones from the iOS share sheet. */
  date?: string;
  kind?: 'birthday' | 'keepsake';
}

interface CategoryDoc {
  isBuiltIn?: boolean;
}

interface ChallengeDoc {
  status?: string;
  type?: string;
  goalCount?: number;
  participants: Record<string, { completedCount?: number }>;
}

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const ONBOARDING_BONUS_POINTS = 10;
const CHALLENGE_WINNER_BONUS = 5;
const CHALLENGE_WINNER_ID = 'challenge_winner';

const ACHIEVEMENT_DEFS: Record<AchievementType, { points: number; target: number; repeatable: boolean }> = {
  first_task:       { points: 5,  target: 1,   repeatable: false },
  first_brush:      { points: 10, target: 1,   repeatable: false },
  right_place:      { points: 10, target: 1,   repeatable: false },
  worth_wait:       { points: 10, target: 1,   repeatable: false },
  custom_cat:       { points: 5,  target: 1,   repeatable: false },
  out_about:        { points: 10, target: 3,   repeatable: false },
  early_bird:       { points: 10, target: 1,   repeatable: true  },
  day_complete:     { points: 15, target: 1,   repeatable: true  },
  on_a_roll:        { points: 20, target: 3,   repeatable: true  },
  explorer:         { points: 25, target: 10,  repeatable: false },
  centurion:        { points: 30, target: 100, repeatable: false },
  challenge_winner: { points: 5,  target: 1,   repeatable: false },
  // KAN-650: a friend took a task you sent; you brushed one a friend sent.
  task_shared:      { points: 10, target: 1,   repeatable: false },
  friend_task:      { points: 10, target: 1,   repeatable: false },
};

function userRef(db: admin.firestore.Firestore, uid: string) {
  return db.collection('users').doc(uid);
}

function taskRef(db: admin.firestore.Firestore, uid: string, taskId: string) {
  return userRef(db, uid).collection('tasks').doc(taskId);
}

function rewardClaimRef(db: admin.firestore.Firestore, uid: string, claimId: string) {
  return userRef(db, uid).collection('rewardClaims').doc(claimId);
}

function achievementRef(db: admin.firestore.Firestore, uid: string, achievementId: string) {
  return userRef(db, uid).collection('achievements').doc(achievementId);
}

function pointsHistoryRef(db: admin.firestore.Firestore, uid: string, entryId: string) {
  return userRef(db, uid).collection('pointsHistory').doc(entryId);
}

function getEarnCount(map: AchievementsMap, id: AchievementType): number {
  return map[id]?.earnCount ?? 0;
}

function getProgress(map: AchievementsMap, id: AchievementType): number {
  return map[id]?.progress ?? 0;
}

/**
 * KAN-649: tells the app there is something new. The app reads what it is from
 * the user's document; the words here are only for builds older than this.
 */
function tellApp(
  tx: admin.firestore.Transaction,
  db: admin.firestore.Firestore,
  uid: string,
  id: string,
): void {
  tx.set(db.collection('pendingNotifications').doc(uid).collection('items').doc(id), {
    type: 'achievement',
    title: 'Brush Away',
    body: 'You have a new achievement.',
    data: { type: 'achievement', screen: 'Achievements' },
    createdAt: FieldValue.serverTimestamp(),
  });
}

/**
 * KAN-649: what a brush earns, worked out when the brush reaches the server:
 * achievements, points and challenge counts, once per task. `brushed` is the
 * task as the brush left it, for when the task is gone by now (the start-up
 * tidy removes old brushed tasks).
 */
export async function runTaskCompletionRewards(
  uid: string,
  taskId: string,
  /** The task as it was, when the event is its deletion. */
  deleted: TaskDoc | undefined,
  db: admin.firestore.Firestore = admin.firestore(),
): Promise<void> {
  await db.runTransaction(async tx => {
    const userDocRef = userRef(db, uid);
    const claimDocRef = rewardClaimRef(db, uid, `task_completion_${taskId}`);

    const [userSnap, taskSnap, claimSnap] = await Promise.all([
      tx.get(userDocRef),
      tx.get(taskRef(db, uid, taskId)),
      tx.get(claimDocRef),
    ]);

    // Gone: only a deletion says whether it was still brushed, and it passes
    // the task in. An undone task deleted before this ran counts for nothing.
    const task = (taskSnap.data() as TaskDoc | undefined) ?? deleted;
    if (!task) { return; }
    const user = (userSnap.data() as UserDoc | undefined) ?? {};

    // Already counted, unscored, undone again, or unreadable (KAN-644: the
    // rules no longer check a task's fields). A retry would change none of it.
    if (claimSnap.exists || task.kind === 'birthday' || task.kind === 'keepsake'
      || task.done !== true || typeof task.completedAt?.toMillis !== 'function') {
      return;
    }

    // Tasks belong to no day (KAN-363), so "Day complete" is judged only for
    // the ones that still carry a date.
    let allTasksDone = false;
    if (typeof task.date === 'string' && task.date) {
      const dayTasksSnap = await tx.get(
        userDocRef.collection('tasks').where('date', '==', task.date),
      );
      const scorable = dayTasksSnap.docs
        .map(doc => doc.data() as TaskDoc)
        .filter(item => item.kind !== 'birthday');
      allTasksDone = scorable.length > 0 && scorable.every(item => item.done === true);
    }

    const challengesSnap = await tx.get(
      db.collection('challenges')
        .where(new FieldPath('participants', uid, 'status'), '==', 'accepted'),
    );

    const poi = typeof task.poi === 'string' ? task.poi : undefined;
    const isNearby = !!poi && !!task.completedPlaceId && task.completedPoiType === poi;

    const map: AchievementsMap = (user.achievements ?? {}) as AchievementsMap;
    const currentPoints = user.totalPoints ?? 0;
    const currentStreak = user.currentStreak ?? 0;
    const updates: Record<string, unknown> = {};
    let pointsGained = 0;

    const tryAward = (id: AchievementType, newProgress: number) => {
      const def = ACHIEVEMENT_DEFS[id];
      const earnCount = getEarnCount(map, id);
      const alreadyEarned = earnCount > 0;
      const meetsTarget = newProgress >= def.target;
      const shouldAward = meetsTarget && (!alreadyEarned || def.repeatable);

      if (shouldAward) {
        pointsGained += def.points;
        updates[`achievements.${id}`] = {
          earnedAt: FieldValue.serverTimestamp(),
          earnCount: earnCount + 1,
          progress: newProgress,
          target: def.target,
        };
      } else if (alreadyEarned) {
        updates[`achievements.${id}.progress`] = newProgress;
      } else {
        updates[`achievements.${id}.progress`] = newProgress;
        updates[`achievements.${id}.target`] = def.target;
        updates[`achievements.${id}.earnCount`] = 0;
        updates[`achievements.${id}.earnedAt`] = null;
      }
    };

    if (getEarnCount(map, 'first_brush') === 0) {
      tryAward('first_brush', 1);
    }

    if (isNearby && getEarnCount(map, 'right_place') === 0) {
      tryAward('right_place', 1);
    }

    if (typeof task.createdAt?.toMillis === 'function' && getEarnCount(map, 'worth_wait') === 0) {
      const ageMs = task.completedAt.toMillis() - task.createdAt.toMillis();
      if (ageMs >= THREE_DAYS_MS) {
        tryAward('worth_wait', 1);
      }
    }

    if (poi && getEarnCount(map, 'out_about') === 0) {
      const existing = user.brushedPoiTypes ?? [];
      const updated = existing.includes(poi) ? existing : [...existing, poi];
      if (updated.length !== existing.length) {
        updates.brushedPoiTypes = updated;
      }
      tryAward('out_about', updated.length);
    }

    // The phone's word, but it still has to be an hour of the day.
    const hour = task.completedHour;
    if (typeof hour === 'number' && Number.isInteger(hour) && hour >= 0 && hour < 9) {
      tryAward('early_bird', getProgress(map, 'early_bird') + 1);
    }

    if (allTasksDone) {
      tryAward('day_complete', getProgress(map, 'day_complete') + 1);
    }

    if (currentStreak >= ACHIEVEMENT_DEFS.on_a_roll.target) {
      if (getProgress(map, 'on_a_roll') < ACHIEVEMENT_DEFS.on_a_roll.target) {
        tryAward('on_a_roll', currentStreak);
      } else {
        updates['achievements.on_a_roll.progress'] = currentStreak;
      }
    } else {
      updates['achievements.on_a_roll.progress'] = currentStreak;
      if (!map.on_a_roll) {
        updates['achievements.on_a_roll.target'] = ACHIEVEMENT_DEFS.on_a_roll.target;
        updates['achievements.on_a_roll.earnCount'] = 0;
        updates['achievements.on_a_roll.earnedAt'] = null;
      }
    }

    if (poi) {
      tryAward('explorer', getProgress(map, 'explorer') + 1);
    }

    const centurionEarned = getEarnCount(map, 'centurion') > 0;
    const projectedPoints = currentPoints + pointsGained;
    if (projectedPoints >= ACHIEVEMENT_DEFS.centurion.target && !centurionEarned) {
      pointsGained += ACHIEVEMENT_DEFS.centurion.points;
      updates['achievements.centurion'] = {
        earnedAt: FieldValue.serverTimestamp(),
        earnCount: 1,
        progress: projectedPoints,
        target: ACHIEVEMENT_DEFS.centurion.target,
      };
    } else {
      updates['achievements.centurion.progress'] = projectedPoints;
      if (!map.centurion) {
        updates['achievements.centurion.target'] = ACHIEVEMENT_DEFS.centurion.target;
        updates['achievements.centurion.earnCount'] = 0;
        updates['achievements.centurion.earnedAt'] = null;
      }
    }

    if (pointsGained > 0) {
      updates.totalPoints = FieldValue.increment(pointsGained);
      tellApp(tx, db, uid, `achievement_${taskId}`);
    }

    if (Object.keys(updates).length > 0) {
      tx.update(userDocRef, updates);
    }

    for (const challengeSnap of challengesSnap.docs) {
      const challenge = challengeSnap.data() as ChallengeDoc;
      if (challenge.status !== 'active') { continue; }
      const count = challenge.participants[uid]?.completedCount;
      const next = (typeof count === 'number' ? count : 0) + 1;
      const won = challenge.type === 'goal'
        && typeof challenge.goalCount === 'number' && next >= challenge.goalCount;
      // `won` is what onChallengeNotifications watches for.
      tx.update(challengeSnap.ref, {
        [`participants.${uid}.completedCount`]: next,
        ...(won ? { [`participants.${uid}.won`]: true, status: 'completed' } : {}),
      });
    }

    tx.set(claimDocRef, {
      createdAt: FieldValue.serverTimestamp(),
      type: 'task_completion',
      taskId,
    });
  });
}

async function awardOnboardingBonusInternal(
  uid: string,
  taskId: string,
  db: admin.firestore.Firestore = admin.firestore(),
): Promise<void> {
  await db.runTransaction(async tx => {
    const histRef = pointsHistoryRef(db, uid, `onboarding_${uid}`);
    const taskDocRef = taskRef(db, uid, taskId);
    const [histSnap, taskSnap] = await Promise.all([tx.get(histRef), tx.get(taskDocRef)]);
    if (histSnap.exists) { return; }
    if (!taskSnap.exists) {
      throw new HttpsError('not-found', 'Task not found.');
    }
    const task = taskSnap.data() as TaskDoc;

    tx.set(histRef, {
      taskId,
      taskTitle: task.title,
      awardedAt: FieldValue.serverTimestamp(),
      points: ONBOARDING_BONUS_POINTS,
      reason: 'onboarding_bonus',
    });
    tx.update(userRef(db, uid), {
      totalPoints: FieldValue.increment(ONBOARDING_BONUS_POINTS),
    });
  });
}

/** Gives an achievement once, inside a transaction that already read the user. */
export function awardOnce(
  tx: admin.firestore.Transaction,
  db: admin.firestore.Firestore,
  userSnap: admin.firestore.DocumentSnapshot,
  achievementId: AchievementType,
): void {
  // A deleted account: a retry would fail the same way all day.
  if (!userSnap.exists) { return; }
  const user = userSnap.data() as UserDoc;
  // Claimed once, so a second run gives nothing more.
  if (getEarnCount((user.achievements ?? {}) as AchievementsMap, achievementId) > 0) { return; }
  const def = ACHIEVEMENT_DEFS[achievementId];
  tx.update(userSnap.ref, {
    [`achievements.${achievementId}`]: {
      earnedAt: FieldValue.serverTimestamp(),
      earnCount: 1,
      progress: 1,
      target: def.target,
    },
    totalPoints: FieldValue.increment(def.points),
  });
  tellApp(tx, db, userSnap.id, `achievement_${achievementId}`);
}

export async function awardSingleAchievement(
  uid: string,
  achievementId: AchievementType,
  db: admin.firestore.Firestore = admin.firestore(),
): Promise<void> {
  await db.runTransaction(async tx => {
    awardOnce(tx, db, await tx.get(userRef(db, uid)), achievementId);
  });
}

export async function awardChallengeWinnerReward(
  uid: string,
  challengeId: string,
  db: admin.firestore.Firestore = admin.firestore(),
): Promise<void> {
  await db.runTransaction(async tx => {
    const achievementDocRef = achievementRef(db, uid, `${CHALLENGE_WINNER_ID}_${challengeId}`);
    const histRef = pointsHistoryRef(db, uid, `challenge_winner_${challengeId}`);
    const [achievementSnap, histSnap] = await Promise.all([
      tx.get(achievementDocRef),
      tx.get(histRef),
    ]);

    if (achievementSnap.exists && histSnap.exists) { return; }

    if (!achievementSnap.exists) {
      tx.set(achievementDocRef, {
        type: CHALLENGE_WINNER_ID,
        earnedAt: FieldValue.serverTimestamp(),
        metadata: { challengeId },
      });
    }

    if (!histSnap.exists) {
      tx.set(histRef, {
        taskId: '',
        taskTitle: `Achievement unlocked: ${CHALLENGE_WINNER_ID}`,
        awardedAt: FieldValue.serverTimestamp(),
        points: CHALLENGE_WINNER_BONUS,
        reason: 'achievement_bonus',
      });
      tx.update(userRef(db, uid), {
        totalPoints: FieldValue.increment(CHALLENGE_WINNER_BONUS),
      });
    }
  });
}

/** True when this write brushed the task: `completedAt` was absent and is now set. */
export function isCompletionEvent(
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined,
): boolean {
  return Boolean(after?.completedAt) && !before?.completedAt;
}

/**
 * Whether this write to a task is a brush to count, and the copy to count it
 * from when the task is gone. A deletion that still says done was not undone.
 * It has to carry its hour, so deleting a task brushed before KAN-649 gives
 * nothing back.
 */
export function brushToCount(
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined,
): { deleted?: TaskDoc } | null {
  if (!after) {
    return before?.done === true && before.completedHour !== undefined
      ? { deleted: before as unknown as TaskDoc }
      : null;
  }
  return isCompletionEvent(before, after) ? {} : null;
}

export const onTaskBrushedRewards = onDocumentWritten(
  // Firebase runs a failed one again, for up to a day. The claim keeps a retry,
  // or an undo and a new brush, from counting a task twice.
  { document: 'users/{uid}/tasks/{taskId}', retry: true, maxInstances: 10 },
  async (event) => {
    const brush = brushToCount(event.data?.before.data(), event.data?.after.data());
    if (!brush) { return; }
    await runTaskCompletionRewards(event.params.uid, event.params.taskId, brush.deleted);
  },
);

export const awardOnboardingBonus = onCall(
  {
    enforceAppCheck: ENFORCE_APP_CHECK,
    maxInstances: 10,
  },
  async (request): Promise<{ ok: true }> => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Authentication required.');
    }

    const data = request.data as { taskId?: unknown } | undefined;
    const taskId = typeof data?.taskId === 'string' ? data.taskId.trim() : '';
    if (!taskId) {
      throw new HttpsError('invalid-argument', 'taskId is required.');
    }

    await awardOnboardingBonusInternal(request.auth.uid, taskId);
    return { ok: true };
  },
);

// KAN-671: both are retried. A run that failed has no other way back.
export const onTaskCreatedRewards = onDocumentCreated(
  { document: 'users/{uid}/tasks/{taskId}', retry: true },
  async (event) => {
    const uid = event.params.uid;
    await awardSingleAchievement(uid, 'first_task');
  },
);

export const onCategoryCreatedRewards = onDocumentCreated(
  { document: 'users/{uid}/categories/{categoryId}', retry: true },
  async (event) => {
    const uid = event.params.uid;
    const category = event.data?.data() as CategoryDoc | undefined;
    if (!category || category.isBuiltIn) { return; }
    await awardSingleAchievement(uid, 'custom_cat');
  },
);
