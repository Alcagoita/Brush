/**
 * brushTask.ts — what brushing a task does, wherever it is brushed (KAN-415).
 *
 * Today's list and the opened day both brush through here, so the same task
 * gets the same result on either screen: the write (with the place and trip
 * it was brushed at), its reminder cancelled and the dated handoff rebuilt.
 * Points, achievements and challenges are not asked for: the server counts
 * the brush when it arrives (KAN-649).
 *
 * KAN-580: returns as soon as the brush is on the phone, offline included, and
 * hands back `synced`, the server's answer, so the caller can show the row as
 * waiting and restore it if the server refuses. A keepsake (KAN-416) is a
 * no-op: nothing is written.
 */

import { setTaskDone, type TaskWrite } from './firestore';
import { getActivePlaceContext } from './proximity';
import { hideMoment } from './moments';
import { bringRestBack, keepRest, saving } from './listRest';
import { noteStroke, type StrokeFacts } from './strokeFacts';
import { completedTripIdFor } from './tripStamp';
import { cancelTaskReminder } from './notifications';
import { refreshDatedTaskHandoff } from './datedTaskHandoff';
import type { Task } from '../types';
import { reportHandledError } from './crashlytics';

export interface BrushOptions {
  /** The task as it was before the brush; its date and kind decide the side effects. */
  task?: Pick<Task, 'scheduledDate' | 'kind'>;
  /** The place the user was next to, when it matches the task's type (KAN-226). */
  completedPlace?: { placeId: string; name: string; poiType: string; food?: string };
}

/** The save, and what the phone knows about the brush (KAN-684). */
export interface Brush extends TaskWrite { facts: StrokeFacts }

const listFailed = (err: unknown) => reportHandledError('[brushTask] the rest of the list failed', err);

/** The newest brush or undo of each task: a late refusal of an older one leaves its list alone. */
const newest = new Map<string, object>();

const ALREADY_SYNCED: Brush = { facts: {}, synced: Promise.resolve() };

export async function brushTask(
  uid: string,
  taskId: string,
  done: boolean,
  options: BrushOptions = {},
): Promise<Brush> {
  const { task, completedPlace } = options;
  // KAN-416: a keepsake is never brushed.
  if (task?.kind === 'keepsake') { return ALREADY_SYNCED; }
  // KAN-304 — the active trip id when brushing inside a trip area.
  const completedTripId = completedTripIdFor(getActivePlaceContext(), done);

  if (!done) { hideMoment(taskId); }
  const { facts, putBack } = noteStroke(uid, taskId, done);
  // A brush that did not hold is nobody's first of the day, and has no moment.
  const mine = {};
  newest.set(taskId, mine);
  const notHeld = () => {
    putBack();
    if (!done) { return; }
    hideMoment(taskId);
    if (newest.get(taskId) === mine) { bringRestBack(uid, taskId).catch(listFailed); }
  };
  // KAN-706: before the brush, so a phone that stops in between loses nothing.
  // The list never stops the brush itself.
  saving.add(taskId);
  await (done ? keepRest(uid, taskId) : bringRestBack(uid, taskId)).catch(listFailed);
  const write = await setTaskDone(uid, taskId, done, done ? completedPlace : undefined, completedTripId, facts)
    .catch(err => { notHeld(); throw err; })
    .finally(() => { if (newest.get(taskId) === mine) { saving.delete(taskId); } });
  write.synced.catch(notHeld);

  // Brushing cancels a pending time reminder (KAN-280). Best-effort.
  if (done) { cancelTaskReminder(taskId).catch(err => reportHandledError('[brushTask] cancel reminder failed', err)); }
  // Completion and reopening both change the shared dated handoff. A brush
  // the server refuses is undone on the phone, so the handoff is built again.
  const date = task?.scheduledDate;
  if (date) {
    refreshDatedTaskHandoff(uid, date).catch(err => reportHandledError('[brushTask] dated handoff failed', err));
    // The refusal itself is reported in tasks.ts.
    write.synced.catch(() => refreshDatedTaskHandoff(uid, date)).catch(err => reportHandledError('[brushTask] dated handoff failed', err));
  }

  return { ...write, facts };
}
