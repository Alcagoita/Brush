/**
 * listRest.ts — KAN-706: the things nobody got. A task brushed with some lines
 * painted and some not leaves the rest waiting as a new task for the same place.
 * Undoing the brush puts them back and takes that task away.
 */

import { Timestamp } from '@react-native-firebase/firestore';
import { COPY } from '../constants/copy';
import { useToastStore } from '../store/toastStore';
import { isCatalogPoiType, poiCatalogLabel, type Task } from '../types';
import { reportHandledError } from './crashlytics';
import { deleteTask, getSavedTask } from './firestore/tasks';
import { saveKeptRest, saveRestBack } from './firestore/taskLists';
import { cancelTaskReminder } from './notifications';
import { keptSentence, keptTaskId, listLines } from './taskList';
import { tellTasksChanged } from './brushSignal';

/** The phone's own copy; it throws when it has none. */
const onPhone = (uid: string, taskId: string) => getSavedTask(uid, taskId).catch(() => null);

/** The message on screen, so undoing the brush takes it away. */
let said: { taskId: string; message: string } | null = null;

/** Called right before the brush, or later (`brushed`) for one that came from elsewhere. */
export async function keepRest(uid: string, taskId: string, brushed = false): Promise<void> {
  const task = await onPhone(uid, taskId);
  if (!task || task.restKept || (brushed && !task.done)) { return; }
  const lines = listLines(task);
  const rest = lines.filter(line => !line.painted);
  if (rest.length === 0 || rest.length === lines.length) { return; }

  // Taken only when this task was brushed before, undone, and its rest had been brushed or sent on.
  let id = keptTaskId(taskId);
  while (await onPhone(uid, id)) { id = keptTaskId(id); }

  const kept: Task = {
    id,
    title: isCatalogPoiType(task.poi) ? poiCatalogLabel(task.poi) : task.title,
    ...(task.poi ? { poi: task.poi } : {}),
    done: false,
    list: Object.fromEntries(rest.map(line => [line.id, { text: line.text, at: line.at }])),
    createdAt: Timestamp.now(),
  };
  saveKeptRest(uid, taskId, kept);
  tellTasksChanged({ added: kept });

  said = { taskId, message: keptSentence(rest) };
  useToastStore.getState().showToast(said.message, {
    label: COPY.taskList.noNeed,
    beside: true,
    onPress: () => {
      deleteTask(uid, kept.id).catch(err => reportHandledError('[listRest] letting go failed', err));
      tellTasksChanged({ gone: kept.id });
    },
  });
}

/** Tasks being brushed on this phone right now. */
export const saving = new Set<string>();

/** Called with the undo, or later (`undone`) for one that came from the watch or a friend. */
export async function bringRestBack(uid: string, taskId: string, undone = false): Promise<void> {
  const task = await onPhone(uid, taskId);
  // A brush marks what it kept right before it is done: that is no undo.
  if (!task?.restKept || (undone && (task.done || saving.has(taskId)))) { return; }
  const { message, hideToast } = useToastStore.getState();
  if (said?.taskId === taskId) {
    if (message === said.message) { hideToast(); }
    said = null;
  }

  const kept = await onPhone(uid, task.restKept);
  // What was painted or written there since comes back too. One already brushed,
  // or sent to a friend, is a task of its own by now and stays.
  const lines = kept?.list ?? {};
  const goes = kept && !kept.done && !kept.sharedWith ? kept.id : undefined;
  saveRestBack(uid, taskId, lines, goes);
  if (goes) { cancelTaskReminder(goes).catch(err => reportHandledError('[listRest] cancel reminder failed', err)); }
  tellTasksChanged({ patch: { id: taskId, list: { ...task.list, ...lines } }, gone: goes });
}
