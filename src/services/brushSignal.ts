/**
 * brushSignal.ts — a task was marked done outside the screens (KAN-648, from a
 * notification). They hold their own copy of the tasks, so they are told, or
 * they would keep showing it open and alert about it again. Imports only types, so
 * a screen can listen without pulling in the notification code.
 */

import type { Task } from '../types';

type Listener = (taskId: string) => void;
const listeners = new Set<Listener>();

export function onBrushedFromNotification(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function tellBrushedFromNotification(taskId: string): void {
  listeners.forEach(listener => listener(taskId));
}

/** KAN-706 — something about the list inside a task changed while Today holds its own copy. */
export interface TasksChange {
  added?: Task;
  patch?: Pick<Task, 'id' | 'list'>;
  gone?: string;
}
const changeListeners = new Set<(change: TasksChange) => void>();

export function onTasksChanged(listener: (change: TasksChange) => void): () => void {
  changeListeners.add(listener);
  return () => { changeListeners.delete(listener); };
}

export function tellTasksChanged(change: TasksChange): void {
  changeListeners.forEach(listener => listener(change));
}

/** KAN-706 — "Brush it away" on the list screen is Today's own brush: it knows the place nearby. */
type Brusher = (taskId: string) => Promise<boolean>;
let brusher: Brusher | null = null;

export function onBrushAsked(brush: Brusher): () => void {
  brusher = brush;
  return () => { if (brusher === brush) { brusher = null; } };
}

/** True once the brush is on the phone. */
export async function askToBrush(taskId: string): Promise<boolean> {
  return brusher ? brusher(taskId) : false;
}
