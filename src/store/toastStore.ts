/**
 * toastStore — KAN-149
 *
 * Global toast state. A single <Toast /> is mounted once at the App root
 * (sibling to the app shell) so the confirmation message survives the
 * New Task sheet closing or the More Details screen navigating back —
 * both of which unmount immediately after a successful add.
 *
 * Usage:
 *   import { useToastStore } from '../store/toastStore';
 *   useToastStore.getState().showToast("Got it — I'll keep an eye out.");
 */

import { create } from 'zustand';

export interface ToastAction {
  label: string;
  onPress: () => void;
  /** KAN-706 — the button beside the message, not under it. */
  beside?: boolean;
}

/** KAN-708 — a name with a line under it, and what a screen reader says instead. */
export interface ToastMore { detail: string; announce: string }

interface ToastState {
  message: string | null;
  more: ToastMore | null;
  action: ToastAction | null;
  /** KAN-587 — more than one sentence: stays as long as an actionable toast. */
  long: boolean;
  /** KAN-244 — an actionable toast (e.g. the coverage-invitation moment) needs longer to read + tap than a plain confirmation. */
  showToast: (message: string, action?: ToastAction, long?: boolean, more?: ToastMore) => void;
  hideToast: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  message: null,
  more: null,
  action: null,
  long: false,
  showToast: (message, action, long, more) => set({ message, more: more ?? null, action: action ?? null, long: long ?? false }),
  hideToast: () => set({ message: null, more: null, action: null, long: false }),
}));
