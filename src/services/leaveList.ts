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

/** The lists fully painted and still open, one over another at times, in case the app closes there. */
const KEY = 'painted_lists';
interface PaintedList { uid: string; taskId: string }

const held = () => readPrompt<PaintedList[]>(KEY, []);
const forget = (taskId: string) => {
  const lists = held();
  if (lists.some(l => l.taskId === taskId)) { writePrompt(KEY, lists.filter(l => l.taskId !== taskId)); }
};

/** Null when the task is gone, undefined when the phone could not say: then nothing is decided. */
const onPhone = (uid: string, taskId: string) => getSavedTask(uid, taskId).catch(() => undefined); // tried again at the next opening

/** The list on screen went from `before` to `after`. A fully painted one sends no reminder. */
export function listChanged(uid: string, before: Task, after: Task): void {
  const painted = allPainted(after);
  // Still painted counts too: the form may have just set a new reminder.
  if (!painted && !allPainted(before)) { return; }
  forget(after.id);
  if (painted) { writePrompt(KEY, [...held(), { uid, taskId: after.id }]); }
  const { id: taskId, title: taskTitle, scheduledDate: date, time } = after;
  if (!date || !time) { return; }
  (painted ? cancelTaskReminder(taskId) : scheduleTaskReminder({ taskId, taskTitle, date, time }))
    .catch(err => reportHandledError('[leaveList] reminder failed', err));
}

/** The list as the visit found it, and as it leaves it. */
export async function leaveList(uid: string, taskId: string, opened: Task['list'], list: Task['list']): Promise<void> {
  const task = await onPhone(uid, taskId);
  if (task === undefined) { return; }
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

/** The app closed on fully painted lists: their tasks are done now. */
export async function finishPaintedList(uid: string): Promise<void> {
  for (const { taskId } of held().filter(l => l.uid === uid)) {
    const task = await onPhone(uid, taskId);
    if (task !== undefined) { await leaveList(uid, taskId, task?.list, task?.list); }
  }
}
