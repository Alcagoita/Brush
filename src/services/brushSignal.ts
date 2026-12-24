/**
 * brushSignal.ts — a task was marked done outside the screens (KAN-648, from a
 * notification). They hold their own copy of the tasks, so they are told, or
 * they would keep showing it open and alert about it again. Imports nothing, so
 * a screen can listen without pulling in the notification code.
 */

type Listener = (taskId: string) => void;
const listeners = new Set<Listener>();

export function onBrushedFromNotification(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function tellBrushedFromNotification(taskId: string): void {
  listeners.forEach(listener => listener(taskId));
}
