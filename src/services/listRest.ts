/**
 * listRest.ts — KAN-706: the words said on leaving a list with things still to
 * get. The task itself stays as it is, with what is left (leaveList.ts).
 */

import { COPY } from '../constants/copy';
import { useToastStore } from '../store/toastStore';
import type { ListLine } from '../types';
import { keptSentence } from './taskList';

/** The message on screen, so it goes once it no longer holds. */
let said: { taskId: string; message: string } | null = null;

/** "I kept rice and tomatoes for next time.", with "No need". */
export function sayKept(taskId: string, rest: readonly ListLine[], onNoNeed: () => void): void {
  said = { taskId, message: keptSentence(rest) };
  useToastStore.getState().showToast(said.message, { label: COPY.taskList.noNeed, beside: true, onPress: onNoNeed });
}

/** The task was opened again, brushed or undone: its message, if still on screen, no longer holds. */
export function unsayKept(taskId: string): void {
  if (said?.taskId !== taskId) { return; }
  const { message, hideToast } = useToastStore.getState();
  if (message === said.message) { hideToast(); }
  said = null;
}
