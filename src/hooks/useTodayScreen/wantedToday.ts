/**
 * wantedToday.ts — KAN-506: the tasks the user set for today sit together at
 * the top of Today, under "You wanted this today". Pure.
 */

import type { Task } from '../../types';

/** "HH:MM" sorts as text; a malformed time sorts with the untimed. */
function timeKey(task: Task): string | null {
  return task.time && /^\d{2}:\d{2}/.test(task.time) ? task.time : null;
}

/**
 * Open tasks dated `todayIso` move into `wantedToday`: those with a time
 * first, earliest first, then the rest in the list's order. Everything else
 * stays in `rest`, in its order. Done tasks stay where the list puts them.
 */
export function splitWantedToday(tasks: Task[], todayIso: string): { wantedToday: Task[]; rest: Task[] } {
  const wanted: Task[] = [];
  const rest: Task[] = [];
  for (const task of tasks) {
    if (!task.done && task.scheduledDate === todayIso) { wanted.push(task); } else { rest.push(task); }
  }
  const timed = wanted.filter(task => timeKey(task) != null)
    .sort((a, b) => timeKey(a)!.localeCompare(timeKey(b)!));
  const untimed = wanted.filter(task => timeKey(task) == null);
  return { wantedToday: [...timed, ...untimed], rest };
}
