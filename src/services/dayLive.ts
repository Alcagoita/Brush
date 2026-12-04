/**
 * dayLive.ts — a day out on its day (KAN-415). Pure rules, no React, no I/O.
 *
 * Three states on the day:
 *   waiting — the date is today and the user has not arrived
 *   live    — the user has arrived (a fix within DAY_ARRIVE_M)
 *   ended   — the user ended it, brushed the last open line, or left after
 *             arriving (a fix beyond DAY_LEAVE_M)
 * A day whose date has passed is over, whatever state it was in.
 *
 * Never ended by a named window: "Afternoon" is a label, not a clock. The
 * gap between arriving (1 500 m) and leaving (3 000 m) keeps GPS jitter at
 * the edge from ending a day, as the home boundary does (utils/lantern.ts).
 */

import type { Outing, Task } from '../types';
import { getDistanceMeters } from './geoDistance';
import { DAY_AREA_RADIUS_M, type Coords } from './dayOut';

/** A fix this close to the day's centre, on its date, is arriving. */
export const DAY_ARRIVE_M = DAY_AREA_RADIUS_M;
/** A fix this far from the centre, after arriving, is leaving. */
export const DAY_LEAVE_M = 3_000;

export type DayState = 'waiting' | 'live' | 'ended' | 'over';

export function dayState(outing: Outing, today: string): DayState {
  if (outing.date !== today) { return outing.date < today ? 'over' : 'waiting'; }
  if (outing.endedAt) { return 'ended'; }
  return outing.arrivedAt ? 'live' : 'waiting';
}

function distanceTo(outing: Outing, position: Coords): number {
  return getDistanceMeters(position.lat, position.lng, outing.centerLat, outing.centerLng);
}

/**
 * The one day this fix arrives at: today's, not yet arrived or ended, within
 * DAY_ARRIVE_M; the nearest when two qualify. Null when none does, or while
 * another day is already live (only the one the user stands in is live).
 */
export function arrivalFor(outings: Outing[], today: string, position: Coords | null): Outing | null {
  if (!position) { return null; }
  if (outings.some(o => dayState(o, today) === 'live')) { return null; }
  const candidates = outings
    .filter(o => dayState(o, today) === 'waiting' && o.date === today)
    .map(o => ({ o, d: distanceTo(o, position) }))
    .filter(({ d }) => d <= DAY_ARRIVE_M)
    .sort((a, b) => a.d - b.d);
  return candidates[0]?.o ?? null;
}

/** A live day is left only by a fix beyond DAY_LEAVE_M; without a fix, nothing ends. */
export function hasLeft(outing: Outing, today: string, position: Coords | null): boolean {
  return position != null
    && dayState(outing, today) === 'live'
    && distanceTo(outing, position) > DAY_LEAVE_M;
}

/** Brushing the last open line ends the day; a day with no lines never ends this way. */
export function lastLineBrushed(lines: Pick<Task, 'done'>[]): boolean {
  return lines.length > 0 && lines.every(line => line.done);
}

/**
 * The day Today shows a section for: the live one, else one that ended today
 * after the user arrived (its struck lines stay until the day rolls over, the
 * stand-in for the memory until KAN-416). A day never arrived at shows none.
 */
export function shownDay(outings: Outing[], today: string): Outing | null {
  const live = outings.find(o => dayState(o, today) === 'live');
  if (live) { return live; }
  return outings.find(o => dayState(o, today) === 'ended' && o.arrivedAt != null) ?? null;
}

/** Days whose date has passed but which were never closed: they end now, with no memory. */
export function daysToClose(outings: Outing[], today: string): Outing[] {
  return outings.filter(o => dayState(o, today) === 'over' && !o.endedAt);
}

function millis(ts: { toMillis?: () => number } | undefined): number {
  return ts?.toMillis?.() ?? 0;
}

/**
 * The section's lines: brushed ones first, in the order brushed, then the
 * open ones in the order they were written. On an ended day only the brushed
 * ones remain (the open ones went back to the list).
 */
export function orderDayLines<T extends Pick<Task, 'done' | 'completedAt' | 'createdAt'>>(lines: T[]): T[] {
  const brushed = lines.filter(l => l.done).sort((a, b) => millis(a.completedAt) - millis(b.completedAt));
  const open = lines.filter(l => !l.done).sort((a, b) => millis(a.createdAt) - millis(b.createdAt));
  return [...brushed, ...open];
}

/**
 * Outing things first, otherwise the given order kept. A stable sort, never a
 * filter: every task that came in goes out (KAN-415, "sort, never filter").
 */
export function dayFirst<T extends Pick<Task, 'outingId'>>(items: T[], outingId: string | null | undefined, pick: (item: T) => Pick<Task, 'outingId'> = item => item): T[] {
  if (!outingId) { return items; }
  return items
    .map((item, index) => ({ item, index, first: pick(item).outingId === outingId ? 0 : 1 }))
    .sort((a, b) => a.first - b.first || a.index - b.index)
    .map(({ item }) => item);
}
