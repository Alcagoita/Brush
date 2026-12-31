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

/** KAN-706 — the list inside a task changed while Today holds its own copy. */
type ListPatch = Pick<Task, 'id' | 'list'>;
const patchListeners = new Set<(patch: ListPatch) => void>();

export function onTaskListChanged(listener: (patch: ListPatch) => void): () => void {
  patchListeners.add(listener);
  return () => { patchListeners.delete(listener); };
}

export function tellTaskListChanged(patch: ListPatch): void {
  patchListeners.forEach(listener => listener(patch));
}

/** KAN-706 — tasks whose brush or undo is not on the phone yet: what it holds is older than the screen.
 * How many of each, as an undo can start before its brush is saved. */
export const brushing = new Map<string, number>();

/** KAN-706 — a list left with everything painted is brushed by Today: it knows the place nearby. */
type Brusher = (taskId: string, done: boolean) => Promise<boolean>;
let brusher: Brusher | null = null;

export function onBrushAsked(brush: Brusher): () => void {
  brusher = brush;
  return () => { if (brusher === brush) { brusher = null; } };
}

/** True once the brush is on the phone. `done` false takes a brush back (KAN-713). */
export async function askToBrush(taskId: string, done = true): Promise<boolean> {
  return brusher ? brusher(taskId, done) : false;
}
