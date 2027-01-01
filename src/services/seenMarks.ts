/**
 * seenMarks.ts — KAN-708: marking a place as seen, taking it back, and what a
 * task's list of them reads. A shared task's marks go to the friend too.
 */

import type { Task } from '../types';
import { COPY } from '../constants/copy';
import { useAppStore } from '../store/appStore';
import { useToastStore } from '../store/toastStore';
import { localDateISO, todayISO } from '../utils/date';
import { isAsYouGo } from './asYouGo';
import { tellTaskListChanged } from './brushSignal';
import { formatDistance, type NearbyPlace } from './maps';
import { displayPlaceName } from './poiName';
import { dropFromSharedSeen, keepOnSharedSeen } from './firestore/seen';
import { addSeen, dropSeen, isTemporaryPlace, keepSeen, seenPlaces, type MarkedPlace, type SeenPlace } from './seenPlaces';
import { isShared } from './sharedTasks';

// ─── What was seen ────────────────────────────────────────────────────────────

export interface SeenLine {
  id: string;
  name: string;
  /** When, for the order. */
  at: number;
  /** On a shared task, whose mark it is. Never on one of the user's own. */
  username?: string;
  /** Marked here: the only ones the user can take back. */
  mine?: SeenPlace;
}

const ownUsername = () => useAppStore.getState().bootData?.userData?.username;

/** Everything marked on the task, in order. A friend's marks are only for reading: they hide nothing from this user. */
export function seenLines(task: Task): SeenLine[] {
  if (!isAsYouGo(task)) { return []; }
  const shared = isShared(task);
  const username = shared ? ownUsername() : undefined;
  const mine: SeenLine[] = seenPlaces(task.id).map(seen => ({ id: seen.id, name: seen.shown, at: seen.at, username, mine: seen }));
  const friend = (task.sharedFrom ?? task.sharedWith)?.username;
  const theirs: SeenLine[] = shared
    ? Object.entries(task.friendSeen ?? {}).map(([id, seen]) => ({ id, name: seen.name, at: seen.at, username: friend }))
    : [];
  return [...mine, ...theirs].sort((a, b) => a.at - b.at);
}

export interface SeenCount { count: number; today: boolean }

/** How many this user marked, and whether all of them are from today. */
export function countOf(marks: readonly Pick<SeenPlace, 'at'>[]): SeenCount {
  const today = todayISO();
  return { count: marks.length, today: marks.every(seen => localDateISO(new Date(seen.at)) === today) };
}

/** "You've seen three landmarks today", or null with nothing marked: nothing is said at zero. */
export function countLine(task: Pick<Task, 'id' | 'poi'>): string | null {
  const { count, today } = countOf(seenPlaces(task.id));
  return count > 0 ? COPY.asYouGo.count(task.poi!, count, today) : null;
}

/** Names on a done task's row before "and eight more". */
const NAMED = 2;

/**
 * Under the task's title on Today: how many so far, and once it is done, which ones.
 * Null: nothing marked, and the row opens the form. Empty: only a friend's marks, and it does not.
 */
export function seenRowLine(task: Task): string | null {
  if (!isAsYouGo(task)) { return null; }
  if (!task.done) { return countLine(task) ?? (seenLines(task).length > 0 ? '' : null); }
  const names = [...new Map(seenLines(task).map(line => [line.name.toLowerCase(), line.name])).values()];
  return names.length > 0 ? COPY.asYouGo.named(task.poi!, names.slice(0, NAMED), Math.max(names.length - NAMED, 0)) : null;
}

// ─── Marking ──────────────────────────────────────────────────────────────────

/** The screens hold their own copy of the tasks: this one is looked at again. */
const changed = (task: Pick<Task, 'id'>) => tellTaskListChanged({ id: task.id });

/** Null when it was marked already. The task stays open. */
export function markSeen(uid: string, task: Task, place: MarkedPlace, shown: string): SeenPlace | null {
  const seen = addSeen(task.id, place, shown);
  if (seen) {
    if (isShared(task)) { shareMarks(uid, task.id, [seen]); }
    changed(task);
  }
  return seen;
}

export function takeBackSeen(uid: string, task: Task, seen: SeenPlace): void {
  dropSeen(task.id, seen.id);
  if (isShared(task) && !isTemporaryPlace(seen.placeId)) { dropFromSharedSeen(uid, task.id, seen.id); }
  changed(task);
}

/** A mark just taken back, put as it was. */
export function putBackSeen(uid: string, task: Task, seen: SeenPlace): void {
  keepSeen(task.id, seen);
  if (isShared(task)) { shareMarks(uid, task.id, [seen]); }
  changed(task);
}

function shareMarks(uid: string, taskId: string, marks: readonly SeenPlace[]): void {
  const crossing = marks.filter(seen => !isTemporaryPlace(seen.placeId));
  if (crossing.length > 0) { keepOnSharedSeen(uid, taskId, crossing.map(({ id, shown, at }) => ({ id, name: shown, at }))); }
}

/** Backfill once when a walk first appears shared. Live changes already write their own mark. */
export function shareEarlierMarks(uid: string, tasks: readonly Task[], previous?: ReadonlyMap<string, string>): Map<string, string> {
  const shared = new Map<string, string>();
  for (const task of tasks) {
    if (!isAsYouGo(task) || !isShared(task)) { continue; }
    const friend = task.sharedFrom?.uid ?? task.sharedWith?.uid;
    if (!friend) { continue; }
    shared.set(task.id, friend);
    if (previous?.get(task.id) === friend) { continue; }
    shareMarks(uid, task.id, seenPlaces(task.id).filter(seen => !task.seen?.[seen.id]));
  }
  return shared;
}

/** "Seen it", on the card or on the alert: the mark, and what the user is told. `next`: what the task shows now. */
export function seeIt(uid: string, task: Task, place: NearbyPlace, next: (task: Task) => NearbyPlace | undefined): void {
  const shown = displayPlaceName(place);
  const seen = markSeen(uid, task, place, shown);
  if (seen) { sayMarked(uid, task, seen, next(task)); }
}

/** The name and the count, with Undo. */
export function sayMarked(uid: string, task: Task, seen: SeenPlace, next: NearbyPlace | undefined): void {
  const count = countLine(task) ?? '';
  useToastStore.getState().showToast(
    seen.shown,
    { label: COPY.asYouGo.undo, beside: true, onPress: () => takeBackSeen(uid, task, seen) },
    false,
    { detail: count, announce: `${COPY.asYouGo.markedA11y(seen.shown, next && `${displayPlaceName(next)}, ${formatDistance(next.distanceMeters)}`)} ${count}.` },
  );
}
