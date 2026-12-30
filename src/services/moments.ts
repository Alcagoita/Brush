/**
 * moments.ts — KAN-684: one happy line right after a brush, at most one a day.
 * It says only what the app knows, asks for nothing and gives no points.
 *
 * When the same brush brings an achievement for the same reason, the
 * achievement speaks and the moment waits for another day.
 */

import { COPY, getCopyLanguage } from '../constants/copy';
import type { AchievementType, AchievementsMap, Task } from '../types';
import { todayISO } from '../utils/date';
import { useToastStore } from '../store/toastStore';
import { readPrompt, writePrompt } from './dayPrompts';
import { authService } from './firebase';
import { getAchievementsOnPhone } from './firestore/points';
import { restaurantFoodTypeDisplayLabel, type RestaurantFoodType } from './restaurantFoodTypes';
import { isStrokeNoted, type StrokeFacts } from './strokeFacts';

const DAY_MS = 24 * 60 * 60 * 1000;
const keyOf = (uid: string) => `moment_shown_${uid}`;

export interface Brushed {
  task: Task;
  facts: StrokeFacts;
  /** The user was near a place that fits the task. */
  near: boolean;
  /** The food that place serves, when the task asks for one. */
  food?: RestaurantFoodType;
  strokesThisHour: number;
}

const km = (metres: number) => `${Math.round(metres / 1000)} km`;

/** What can be said about this brush, best first. */
function linesFor({ task, facts, near, food, strokesThisHour }: Brushed, has: (id: AchievementType) => boolean): readonly string[] | null {
  const t = COPY.moments;
  const { fromHomeM = 0, fromFirstM = 0, apartM = 0 } = facts;
  const homeIsNews = (fromHomeM > 10_000 && !has('far_10')) || (fromHomeM > 100_000 && !has('far_100'));

  if (near && fromHomeM >= 2_000 && food && !homeIsNews) {
    const foodIsNews = (food === 'sushi' && !has('sushi')) || ((food === 'italian' || food === 'pizza') && !has('pizza'));
    if (!foodIsNews) { return t.food(restaurantFoodTypeDisplayLabel(food, getCopyLanguage()), km(fromHomeM)); }
  }
  if (fromFirstM >= 5_000 && (apartM <= 8_000 || has('all_over'))) { return t.fromFirst(km(fromFirstM)); }
  if (near && fromHomeM >= 10_000 && !homeIsNews) { return t.fromHome(km(fromHomeM)); }

  const created = task.createdAt?.toMillis?.();
  const waited = created ? Math.floor((Date.now() - created) / DAY_MS) : 0;
  const waitIsNews = !has('worth_wait') || (waited >= 30 && !has('long_wait'));
  if (waited >= 14 && !waitIsNews) { return t.waited(waited); }

  if (strokesThisHour === 3 && has('three_in_one')) { return t.threeInAnHour; }
  return null;
}

/** The line to show for this brush, or null. Showing it uses up the day's one. */
export function takeMoment(uid: string, brushed: Brushed, achievements: AchievementsMap): string | null {
  const today = todayISO();
  if (readPrompt(keyOf(uid), '') === today) { return null; }
  const has = (id: AchievementType) => (achievements[id]?.earnCount ?? 0) > 0;
  const lines = linesFor(brushed, has);
  if (!lines) { return null; }
  writePrompt(keyOf(uid), today);
  // Not kept, so it could not stay at one a day: better none.
  if (readPrompt(keyOf(uid), '') !== today) { return null; }
  return lines[Math.floor(Math.random() * lines.length)];
}

/** The moment on screen, so undoing its brush takes it away. */
let shown: { taskId: string; line: string } | null = null;

/** Shows this brush's moment, if it has one and by then it still stands. */
export async function showMoment(uid: string, brushed: Brushed): Promise<void> {
  const held = await getAchievementsOnPhone(uid);
  // Undone on any screen, refused, or signed out while it was reading.
  if (!isStrokeNoted(uid, brushed.task.id) || authService.currentUser?.uid !== uid) { return; }
  // KAN-706: something the user can still answer is on screen ("No need"), so the moment waits for another day.
  if (useToastStore.getState().action) { return; }
  const line = takeMoment(uid, brushed, held);
  if (!line) { return; }
  shown = { taskId: brushed.task.id, line };
  useToastStore.getState().showToast(line, undefined, true);
}

/** Takes away the moment of this task, or on sign-out whichever is there. */
export function hideMoment(taskId?: string): void {
  if (!shown || (taskId && shown.taskId !== taskId)) { return; }
  const { message, hideToast } = useToastStore.getState();
  if (message === shown.line) { hideToast(); }
  shown = null;
}
