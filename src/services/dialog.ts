/**
 * dialog.ts — KAN-522. The app's own pop-up, in place of the system Alert,
 * which ignores the theme and the font. Module-level, so hooks and services
 * (not only components) can ask; `AppDialogHost` shows it, mounted once at the
 * app root. One at a time: a second request waits for the first to be answered.
 */

import { useSyncExternalStore } from 'react';

export interface DialogAction {
  label: string;
  /** `primary` is the filled button; the default is the bordered one. */
  kind?: 'primary' | 'secondary';
  onPress?: () => void;
}

export interface DialogSpec {
  title: string;
  body: string;
  actions: DialogAction[];
  /** Closed with the back button, so with no action. */
  onDismiss?: () => void;
}

const queue: DialogSpec[] = [];
const listeners = new Set<() => void>();

function emit(): void { listeners.forEach(listener => listener()); }

export function showDialog(spec: DialogSpec): void {
  queue.push(spec);
  emit();
}

/** Closes the one showing (back button, or after an action) and brings up the next. */
export function dismissDialog(): void {
  if (queue.length === 0) { return; }
  queue.shift();
  emit();
}

export function getCurrentDialog(): DialogSpec | null {
  return queue[0] ?? null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useCurrentDialog(): DialogSpec | null {
  return useSyncExternalStore(subscribe, getCurrentDialog);
}
