/**
 * dayLive.ts — a day out on its day (KAN-415). Pure rules, no React, no I/O.
 *
 * Three states:
 *   waiting — the date is today (or ahead) and the user has not arrived
 *   live    — the user has arrived (a fix within DAY_ARRIVE_M)
 *   ended   — the user ended it, brushed the last open line, or left after
 *             arriving (a fix beyond DAY_LEAVE_M); it stays ended, and shown,
 *             through the date it ended on
 * Anything else is over.
 *
 * KAN-596: a day is All day unless the user picked Morning, Afternoon or
 * Evening (a day saved with no window is All day). A timed day is over once
 * its hour passes (OUTING_WINDOW_END_HOUR), arrived at or not, and never runs
 * past midnight. The rest of this header is the rules of an All day day: it
 * is never ended by a named hour. The gap between arriving (1 500 m) and
 * leaving (3 000 m) keeps GPS jitter at the edge from ending a day, as the
 * home boundary does (utils/lantern.ts).
 *
 * KAN-566 — nor by midnight, once the user has arrived: an All day day runs
 * into the night after while the user is still there (camping, a festival).
 * The backstop is the end of the next date, or being at Home on it
 * (`endsAtHome`). A day never arrived at still ends at midnight, with no memory.
 *
 * Nor by leaving (owner, 2026-12-04: "don't assume anything"): a fix beyond
 * DAY_LEAVE_M only asks whether that's the day. The user answers.
 */

import { OUTING_WINDOW_END_HOUR, type Outing, type Task } from '../types';
import { addLocalDays, localDateISO } from '../utils/date';
import { getDistanceMeters } from './geoDistance';
import { DAY_AREA_RADIUS_M, type Coords } from './dayOut';
import { isNearHome } from './home';

/** A fix this close to the day's centre, on its date, is arriving. */
export const DAY_ARRIVE_M = DAY_AREA_RADIUS_M;
/** A fix this far from the centre, after arriving, is leaving. */
export const DAY_LEAVE_M = 3_000;

export type DayState = 'waiting' | 'live' | 'ended' | 'over';

/** The local date a stamp falls on. */
function dateOf(stamp: NonNullable<Outing['endedAt']>): string {
  return localDateISO(stamp.toDate());
}

/** KAN-596: when a timed day's time is over, in local time; null for All day. */
export function windowEnd(outing: Pick<Outing, 'date' | 'window'>): Date | null {
  if (!outing.window || outing.window === 'allDay') { return null; }
  const [year, month, day] = outing.date.split('-').map(Number);
  // Hour 24 is midnight: Date rolls it into the next day.
  return new Date(year, month - 1, day, OUTING_WINDOW_END_HOUR[outing.window]);
}

/** KAN-596: a timed day whose hour has passed. */
export function isTimeOver(outing: Pick<Outing, 'date' | 'window'>, now: Date): boolean {
  const end = windowEnd(outing);
  return end != null && now.getTime() >= end.getTime();
}

/** An All day day was arrived at on its date, and today is the date after it. */
export function isPastMidnight(outing: Outing, today: string): boolean {
  return outing.arrivedAt != null && windowEnd(outing) == null && addLocalDays(outing.date, 1) === today;
}

/** `now` is the clock a timed day's hour is checked against (KAN-596). */
export function dayState(outing: Outing, today: string, now: Date = new Date()): DayState {
  if (outing.date > today) { return 'waiting'; }
  if (outing.endedAt) { return dateOf(outing.endedAt) >= today ? 'ended' : 'over'; }
  if (isTimeOver(outing, now)) { return 'over'; }
  if (outing.date === today) { return outing.arrivedAt ? 'live' : 'waiting'; }
  // Arrived at yesterday and not ended: still live until the end of today.
  return isPastMidnight(outing, today) ? 'live' : 'over';
}

function distanceTo(outing: Outing, position: Coords): number {
  return getDistanceMeters(position.lat, position.lng, outing.centerLat, outing.centerLng);
}

/**
 * The one day this fix arrives at: today's, not yet arrived or ended, within
 * DAY_ARRIVE_M; the nearest when two qualify. Null when none does, or while
 * another of today's days is already live (only the one the user stands in
 * is live).
 *
 * Two days in a row (owner, 2026-12-04): a day still live from yesterday
 * lasts until the user is at today's spot. Its own endings still apply
 * (leaving, Home, the end of today); arriving at today's day is the other.
 * When the two spots are close, being within DAY_ARRIVE_M of today's is not
 * enough: the fix must also be nearer today's centre than yesterday's. The
 * same spot on both days ties, and the new date wins: the user is already there.
 */
export function arrivalFor(outings: Outing[], today: string, position: Coords | null, now: Date = new Date()): Outing | null {
  if (!position) { return null; }
  if (outings.some(o => o.date === today && dayState(o, today, now) === 'live')) { return null; }
  const yesterday = outings.find(o => o.date < today && dayState(o, today, now) === 'live');
  const stillThere = yesterday ? distanceTo(yesterday, position) : Infinity;
  const candidates = outings
    .filter(o => dayState(o, today, now) === 'waiting' && o.date === today)
    .map(o => ({ o, d: distanceTo(o, position) }))
    .filter(({ d }) => d <= DAY_ARRIVE_M && d <= stillThere)
    .sort((a, b) => a.d - b.d);
  return candidates[0]?.o ?? null;
}

/** A fix beyond DAY_LEAVE_M after arriving: the app asks, it never ends the
 *  day by itself (KAN-566). Without a fix, nothing is asked. */
export function hasLeft(outing: Outing, today: string, position: Coords | null): boolean {
  return position != null
    && dayState(outing, today) === 'live'
    && distanceTo(outing, position) > DAY_LEAVE_M;
}

/** Back within DAY_ARRIVE_M of a live day: a "not yet" is spent. */
export function isBack(outing: Outing, position: Coords | null): boolean {
  return position != null && distanceTo(outing, position) <= DAY_ARRIVE_M;
}

/**
 * KAN-566 backstop: on the date after its own, a live day ends when the user
 * is at Home — unless the day's own centre is inside the home area, so a park
 * next to home never ends on arrival. Without a home set, nothing ends here.
 */
export function endsAtHome(outing: Outing, today: string, position: Coords | null): boolean {
  return position != null
    && dayState(outing, today) === 'live'
    && outing.date < today
    && isNearHome(position) === true
    && isNearHome({ lat: outing.centerLat, lng: outing.centerLng }) !== true;
}

/** Brushing the last open line ends the day; a day with no lines never ends this way. */
export function lastLineBrushed(lines: Pick<Task, 'done'>[]): boolean {
  return lines.length > 0 && lines.every(line => line.done);
}

/**
 * The day Today shows a section for: the live one (today's first), else one
 * that ended today after the user arrived — its memory stays until the date
 * changes after it ended (KAN-416, KAN-566). A day never arrived at shows none.
 */
export function shownDay(outings: Outing[], today: string, now: Date = new Date()): Outing | null {
  const live = outings.filter(o => dayState(o, today, now) === 'live');
  if (live.length > 0) { return live.find(o => o.date === today) ?? live[0]; }
  return outings.find(o => dayState(o, today, now) === 'ended' && o.arrivedAt != null) ?? null;
}

/**
 * Days that are over but were never closed: a day never arrived at, once its
 * date passed, a day arrived at, once the date after it passed (KAN-566), and
 * a timed day once its hour passed (KAN-596). They end now; only one arrived
 * at leaves a memory.
 */
export function daysToClose(outings: Outing[], today: string, now: Date = new Date()): Outing[] {
  return outings.filter(o => dayState(o, today, now) === 'over' && !o.endedAt);
}

/**
 * KAN-596: the day that holds a date, so no second one is planned for it: one
 * on that date, waiting or live. An ended day frees its date, and a day still
 * live past midnight holds only its own (yesterday's).
 */
export function dayHolding(outings: Outing[], date: string, today: string, now: Date = new Date(), exceptId?: string): Outing | null {
  return outings.find(o => {
    if (o.id === exceptId || o.date !== date) { return false; }
    const state = dayState(o, today, now);
    return state === 'waiting' || state === 'live';
  }) ?? null;
}

/** KAN-596: the first date from today on that no day holds. */
export function firstFreeDate(outings: Outing[], today: string, now: Date = new Date()): string {
  let date = today;
  // One day per date: at most one held date per day out the user has.
  for (let i = 0; i <= outings.length && dayHolding(outings, date, today, now); i++) {
    date = addLocalDays(date, 1) ?? date;
  }
  return date;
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
