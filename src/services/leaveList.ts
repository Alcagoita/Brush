/**
 * leaveList.ts — KAN-706: nothing ends while the list is on screen. Leaving it
 * decides: everything painted, the task is done; some of it, the same task
 * waits with the rest; nothing painted, nothing happens.
 */

import type { Task } from '../types';
import { askToBrush } from './brushSignal';
import { reportHandledError } from './crashlytics';
import { readPrompt, writePrompt } from './dayPrompts';
import { getSavedTask } from './firestore/tasks';
import { sayKept } from './listRest';
import { cancelTaskReminder, scheduleTaskReminder } from './notifications';
import { allPainted, listLines } from './taskList';

/** The list fully painted and still on screen, in case the app closes there. */
const KEY = 'painted_list';
interface PaintedList { uid: string; taskId: string }

const forget = (taskId: string) => {
  if (readPrompt<PaintedList | null>(KEY, null)?.taskId === taskId) { writePrompt(KEY, null); }
};

const onPhone = (uid: string, taskId: string) => getSavedTask(uid, taskId).catch(() => null); // not there is an answer

/** The list on screen went from `before` to `after`. A fully painted one sends no reminder. */
export function listChanged(uid: string, before: Task, after: Task): void {
  const painted = allPainted(after);
  if (painted === allPainted(before)) { return; }
  if (painted) { writePrompt(KEY, { uid, taskId: after.id } satisfies PaintedList); } else { forget(after.id); }
  const { id: taskId, title: taskTitle, scheduledDate: date, time } = after;
  if (!date || !time) { return; }
  (painted ? cancelTaskReminder(taskId) : scheduleTaskReminder({ taskId, taskTitle, date, time }))
    .catch(err => reportHandledError('[leaveList] reminder failed', err));
}

/** The list as the visit found it, and as it leaves it. */
export async function leaveList(uid: string, taskId: string, opened: Task['list'], list: Task['list']): Promise<void> {
  const task = await onPhone(uid, taskId);
  // Deleted, or brushed elsewhere meanwhile.
  if (!task || task.done) { forget(taskId); return; }
  if (allPainted({ list })) {
    if (await askToBrush(taskId)) { forget(taskId); }
    return;
  }
  forget(taskId);
  const lines = listLines({ list });
  const touched = lines.some(line => !opened?.[line.id] || (line.painted && !opened[line.id].painted));
  if (touched && lines.some(line => line.painted)) {
    sayKept(taskId, lines.filter(line => !line.painted), () => {
      askToBrush(taskId).catch(err => reportHandledError('[leaveList] no need failed', err));
    });
  }
}

/** The app closed on a fully painted list: its task is done now. */
export async function finishPaintedList(uid: string): Promise<void> {
  const left = readPrompt<PaintedList | null>(KEY, null);
  if (!left || left.uid !== uid) { return; }
  const list = (await onPhone(uid, left.taskId))?.list;
  await leaveList(uid, left.taskId, list, list);
}
