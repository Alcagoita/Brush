/**
 * brushTask.ts — what brushing a task does, wherever it is brushed (KAN-415).
 *
 * Today's list and the opened day both brush through here, so the same task
 * gets the same result on either screen: the write (with the place and trip
 * it was brushed at), its reminder cancelled, the dated handoff rebuilt, and
 * points and challenges once the screen settles (KAN-157).
 *
 * KAN-580: returns as soon as the brush is on the phone, offline included, and
 * hands back `synced`, the server's answer, so the caller can show the row as
 * waiting and restore it if the server refuses. A keepsake (KAN-416) is a
 * no-op: nothing is written and nothing is scored.
 */

import { InteractionManager } from 'react-native';
import { setTaskDone, type TaskWrite } from './firestore';
import { getActivePlaceContext } from './proximity';
import { completedTripIdFor } from './tripStamp';
import { getActiveChallengesForUser, incrementCompletedCount } from './challenges';
import { cancelTaskReminder } from './notifications';
import { refreshDatedTaskHandoff } from './datedTaskHandoff';
import { processTaskCompletionRewards } from './rewardFunctions';
import { DEBUG_DISABLE_BACKGROUND } from '../hooks/useTodayScreen/debugFlags';
import type { Task } from '../types';

export interface BrushOptions {
  /** The task as it was before the brush; its date and kind decide the side effects. */
  task?: Pick<Task, 'scheduledDate' | 'kind'>;
  /** The place the user was next to, when it matches the task's type (KAN-226). */
  completedPlace?: { placeId: string; name: string; poiType: string };
  /** New points total, once the rewards land (Today's header). */
  onPoints?: (totalPoints: number) => void;
}

const ALREADY_SYNCED: TaskWrite = { synced: Promise.resolve() };

export async function brushTask(
  uid: string,
  taskId: string,
  done: boolean,
  options: BrushOptions = {},
): Promise<TaskWrite & { rewarded?: Promise<void> }> {
  const { task, completedPlace, onPoints } = options;
  // KAN-416: a keepsake is never brushed and never scored.
  if (task?.kind === 'keepsake') { return ALREADY_SYNCED; }
  // KAN-304 — the active trip id when brushing inside a trip area.
  const completedTripId = completedTripIdFor(getActivePlaceContext(), done);

  const write = await setTaskDone(uid, taskId, done, done ? completedPlace : undefined, completedTripId);

  // Brushing cancels a pending time reminder (KAN-280). Best-effort.
  if (done) { cancelTaskReminder(taskId).catch(() => {}); }
  // Completion and reopening both change the shared dated handoff. A brush
  // the server refuses is undone on the phone, so the handoff is built again.
  const date = task?.scheduledDate;
  if (date) {
    refreshDatedTaskHandoff(uid, date).catch(() => {});
    write.synced.catch(() => refreshDatedTaskHandoff(uid, date)).catch(() => {});
  }

  // Birthday tasks (KAN-248) are unscored. The heavy rewards work waits for
  // the brush animation to settle (KAN-157) and, since KAN-580, for the server
  // to hold the brush: points and challenges both check the task there.
  // Offline that is the next connection, as before KAN-580.
  if (!done || task?.kind === 'birthday' || DEBUG_DISABLE_BACKGROUND) { return write; }

  const brushedAtHour = new Date().getHours();
  // KAN-648 — settles once points and challenges are in, for a caller that has
  // to keep the app alive until then.
  const rewarded = new Promise<void>(resolve => {
    InteractionManager.runAfterInteractions(() => {
      write.synced.then(async () => {
        await Promise.all([
          processTaskCompletionRewards(taskId, brushedAtHour)
            .then(({ totalPoints }) => onPoints?.(totalPoints))
            .catch(() => {}),
          getActiveChallengesForUser(uid)
            .then(challenges => Promise.all(
              challenges.map(c => incrementCompletedCount(c.id, uid, c).catch(() => {})),
            ))
            .catch(() => {}),
        ]);
        resolve();
      }, () => resolve());
    });
  });
  return { ...write, rewarded };
}
