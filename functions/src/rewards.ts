import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import * as admin from 'firebase-admin';
// Not `admin.firestore.FieldValue`: the functions emulator loses it.
import { FieldValue } from 'firebase-admin/firestore';
import { ACHIEVEMENT_DEFS, type AchievementType } from './achievementDefs';
import { ENFORCE_APP_CHECK } from './appCheck';
import { countBrush, countingFor } from './challenges';

interface AchievementEntry {
  earnedAt: FieldValue | admin.firestore.Timestamp | null;
  earnCount: number;
  progress: number;
  target: number;
}

type AchievementsMap = Partial<Record<AchievementType, AchievementEntry>>;

interface UserDoc {
  brushedPoiTypes?: string[];
  /** KAN-684: when the latest tasks were brushed, in ms, for three within an hour. */
  lastStrokes?: number[];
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
  /** KAN-684: metres in a straight line, worked out on the phone; it never sends where. */
  strokeFromHomeM?: number;
  /** From the farthest of the day's other strokes. */
  strokeApartM?: number;
  /** KAN-684: the kind of food, when the place the user was near serves it. */
  completedFood?: string;
  tripId?: string;
  outingId?: string;
  kind?: 'birthday' | 'keepsake';
}

interface CategoryDoc {
  isBuiltIn?: boolean;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Enough to find three within an hour when brushes arrive late and out of order. */
const STROKES_KEPT = 10;
const ONBOARDING_BONUS_POINTS = 10;
/** Longer than any kind of place the app has. */
const POI_ID_MAX = 64;

const STROKE_COUNTS = ['strokes_10', 'strokes_50', 'strokes_100', 'strokes_250'] as const;
const KIND_COUNTS = ['out_about', 'ten_kinds', 'twenty_kinds'] as const;

/** Brushed near this kind of place. */
const NEAR_KINDS: Partial<Record<AchievementType, readonly string[]>> = {
  bakery:         ['bakery'],
  ice_cream:      ['ice_cream'],
  the_usual:      ['cafe'],
  full_cupboards: ['supermarket'],
  flowers:        ['florist'],
  library:        ['library'],
  park:           ['park'],
  post:           ['post'],
  fresh_cut:      ['barber', 'hairdresser', 'salon', 'nail_salon', 'haircut'],
  beach:          ['beach'],
  museum:         ['museum'],
  landmark:       ['historical_landmark', 'heritage_landmark'],
  gym:            ['gym'],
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

    const map: AchievementsMap = user.achievements ?? {};
    const challengesSnap = await tx.get(countingFor(db, uid));
    // Tasks brushed before KAN-684 count too: each left a claim.
    const strokesBefore = map.strokes_250?.progress
      ?? (await tx.get(userDocRef.collection('rewardClaims').where('type', '==', 'task_completion').count())).data().count;

    const poi = typeof task.poi === 'string' ? task.poi : undefined;
    const isNearby = !!poi && !!task.completedPlaceId && task.completedPoiType === poi;

    const updates: Record<string, unknown> = {};
    let pointsGained = 0;

    /** Its reason has now happened `times` times. Each is earned once. */
    const reach = (id: AchievementType, times: number) => {
      if (getEarnCount(map, id) > 0 || times === getProgress(map, id)) { return; }
      const { points, target } = ACHIEVEMENT_DEFS[id];
      const earned = times >= target;
      if (earned) { pointsGained += points; }
      updates[`achievements.${id}`] = {
        earnedAt: earned ? FieldValue.serverTimestamp() : null,
        earnCount: earned ? 1 : 0,
        progress: times,
        target,
      };
    };
    const happened = (id: AchievementType, yes: boolean) => {
      if (yes) { reach(id, getProgress(map, id) + 1); }
    };

    happened('first_brush', true);
    // The last one is also the count the others start from, so it is always kept.
    STROKE_COUNTS.forEach(id => reach(id, strokesBefore + 1));

    happened('right_place', isNearby);
    if (isNearby) {
      for (const [id, kinds] of Object.entries(NEAR_KINDS)) {
        happened(id as AchievementType, kinds.includes(poi));
      }
      happened('sushi', poi === 'restaurant' && task.completedFood === 'sushi');
      happened('pizza', poi === 'restaurant' && (task.completedFood === 'italian' || task.completedFood === 'pizza'));
    }

    // Kept only while a count still needs it, so a list on the user never grows
    // without end and blocks everything else this writes.
    if (poi && poi.length <= POI_ID_MAX && getEarnCount(map, 'twenty_kinds') === 0) {
      const before = Array.isArray(user.brushedPoiTypes) ? user.brushedPoiTypes : [];
      const kinds = before.includes(poi) ? before : [...before, poi];
      if (kinds.length !== before.length) { updates.brushedPoiTypes = kinds; }
      KIND_COUNTS.forEach(id => reach(id, kinds.length));
    }

    if (typeof task.createdAt?.toMillis === 'function') {
      const waited = task.completedAt.toMillis() - task.createdAt.toMillis();
      happened('worth_wait', waited >= 3 * DAY_MS);
      happened('long_wait', waited >= 30 * DAY_MS);
    }

    // The phone's word, but it still has to be an hour of the day.
    const hour = task.completedHour;
    if (typeof hour === 'number' && Number.isInteger(hour) && hour >= 0 && hour < 24) {
      happened('before_birds', hour >= 4 && hour < 7);
      happened('night_owl', hour >= 22 || hour < 4);
      happened('coffee_first', isNearby && poi === 'cafe' && hour < 9);
    }

    if (getEarnCount(map, 'three_in_one') === 0) {
      // Judged before the oldest is dropped: a late one may belong beside it.
      const held = Array.isArray(user.lastStrokes) ? user.lastStrokes.filter(at => typeof at === 'number') : [];
      const strokes = [...held, task.completedAt.toMillis()].sort((x, y) => x - y);
      updates.lastStrokes = strokes.slice(-STROKES_KEPT);
      happened('three_in_one', strokes.some((at, i) => strokes[i + 2] - at <= HOUR_MS));
    }

    const moreThan = (metres: unknown, km: number) => typeof metres === 'number' && metres > km * 1000;
    happened('far_10', moreThan(task.strokeFromHomeM, 10));
    happened('far_100', moreThan(task.strokeFromHomeM, 100));
    happened('all_over', moreThan(task.strokeApartM, 8));

    happened('trip_task', !!task.tripId);
    happened('day_out', !!task.outingId);

    if (pointsGained > 0) {
      updates.totalPoints = FieldValue.increment(pointsGained);
      tellApp(tx, db, uid, `achievement_${taskId}`);
    }

    if (Object.keys(updates).length > 0) {
      tx.update(userDocRef, updates);
    }

    countBrush(tx, db, challengesSnap.docs, uid, task.completedAt.toMillis());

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

/**
 * One more step towards an achievement, given once when the steps reach its
 * target (most need one), inside a transaction that already read the user.
 */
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
  const map = (user.achievements ?? {}) as AchievementsMap;
  if (getEarnCount(map, achievementId) > 0) { return; }
  const def = ACHIEVEMENT_DEFS[achievementId];
  const progress = getProgress(map, achievementId) + 1;
  const earned = progress >= def.target;
  tx.update(userSnap.ref, {
    [`achievements.${achievementId}`]: {
      earnedAt: earned ? FieldValue.serverTimestamp() : null,
      earnCount: earned ? 1 : 0,
      progress,
      target: def.target,
    },
    ...(earned ? { totalPoints: FieldValue.increment(def.points) } : {}),
  });
  if (earned) { tellApp(tx, db, userSnap.id, `achievement_${achievementId}`); }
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
    // Use the server's creation snapshot. A retry may arrive after a brush or deletion.
    const task = event.data?.data() as TaskDoc | undefined;
    if (!task || task.kind === 'birthday' || task.kind === 'keepsake'
      || typeof task.title !== 'string' || !task.title.trim()
      || typeof task.done !== 'boolean' || typeof task.createdAt?.toMillis !== 'function') {
      return;
    }
    await awardSingleAchievement(event.params.uid, 'first_task');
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
