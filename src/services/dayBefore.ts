/**
 * dayBefore.ts — the days before a day out (KAN-530). Pure rules, no React,
 * no I/O.
 *
 * A day set up for later is quietly visible on Today for its last
 * DAY_SOON_DAYS days, and on its own date until the user arrives (then KAN-415's
 * section takes over). One row only: the nearest. A notification exists only
 * when the user switched it on for that day, and only at 09:00 on the day.
 */

import { COPY } from '../constants/copy';
import type { Outing } from '../types';
import { dayState } from './dayLive';
import { dayDateParts } from '../utils/date';

/** A waiting day shows on Today from this many days before its date. */
export const DAY_SOON_DAYS = 3;
/** The morning notification fires at this local hour on the day. */
export const MORNING_HOUR = 9;

/** Whole local days from `today` to `date` (both YYYY-MM-DD). */
export function daysUntil(date: string, today: string): number {
  const [ty, tm, td] = today.split('-').map(Number);
  const [dy, dm, dd] = date.split('-').map(Number);
  return Math.round((Date.UTC(dy, dm - 1, dd) - Date.UTC(ty, tm - 1, td)) / 86_400_000);
}

/** "Saturday" / "sábado": the full weekday name of a YYYY-MM-DD date. */
function weekdayName(date: string, language: 'en' | 'pt-PT'): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(language === 'pt-PT' ? 'pt-PT' : 'en-GB', { weekday: 'long' });
}

const capFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * KAN-573 — what Keep says, so the user knows where the day went: standing
 * there (it is on Today now), inside the row window (it shows on Today from
 * DAY_SOON_DAYS before), or further ahead (it waits in Places I know).
 * KAN-567: when Keep started learning the place (`learning`), the second
 * sentence says so instead, on either side of the row window.
 */
export function keptLine(
  place: string,
  date: string,
  here: boolean,
  today: string,
  language: 'en' | 'pt-PT',
  learning = false,
): string {
  if (here) { return COPY.goOut.keptHere(place); }
  const gap = daysUntil(date, today);
  const soon = gap <= DAY_SOON_DAYS;
  const day = !soon
    ? capFirst(dayDateParts(date, language).full)
    : gap <= 0
      ? COPY.goOut.dayToday
      : gap === 1
        ? COPY.goOut.dayTomorrow
        : capFirst(weekdayName(date, language));
  if (learning) { return COPY.goOut.keptLearning(day, place); }
  return soon ? COPY.goOut.keptSoon(day, place) : COPY.goOut.keptLater(day, place);
}

/**
 * KAN-596 — the line under a date another day out already holds. "You're on"
 * only once the user has arrived; a waiting day is one they "already have".
 * Within a week the weekday is enough; further ahead, the full date.
 */
export function heldLine(outing: Outing, today: string, language: 'en' | 'pt-PT', live: boolean): string {
  const place = outing.destination;
  const gap = daysUntil(outing.date, today);
  if (gap <= 0) { return live ? COPY.goOut.heldLive(place) : COPY.goOut.heldToday(place); }
  if (gap === 1) { return COPY.goOut.heldTomorrow(place); }
  return COPY.goOut.heldOn(place, gap < 7 ? weekdayName(outing.date, language) : dayDateParts(outing.date, language).full);
}

/** The nearest waiting day inside the window, or null. Days arrived at or ended are never here. */
export function upcomingDay(outings: Outing[], today: string): Outing | null {
  let nearest: Outing | null = null;
  for (const outing of outings) {
    if (dayState(outing, today) !== 'waiting') { continue; }
    if (daysUntil(outing.date, today) > DAY_SOON_DAYS) { continue; }
    if (!nearest || outing.date < nearest.date) { nearest = outing; }
  }
  return nearest;
}

export interface DayBeforeRow {
  /** YYYY-MM-DD */
  date: string;
  /** "Belém on Saturday" */
  title: string;
  /** "Four things"; undefined when the list is empty. */
  sub?: string;
  outingId: string;
}

/** The words for the row. `count` is the day's open lines. */
export function dayBeforeRow(
  outing: Outing,
  today: string,
  count: number,
  language: 'en' | 'pt-PT',
): DayBeforeRow {
  const gap = daysUntil(outing.date, today);
  const title = gap <= 0
    ? COPY.goOut.rowToday(outing.destination)
    : gap === 1
      ? COPY.goOut.rowTomorrow(outing.destination)
      : COPY.goOut.rowOn(outing.destination, weekdayName(outing.date, language));
  return {
    date: outing.date,
    title,
    ...(count > 0 ? { sub: COPY.goOut.rowSub(count) } : {}),
    outingId: outing.id,
  };
}

/**
 * When the morning notification fires: 09:00 local on the day. Null when that
 * moment has passed, so nothing is ever scheduled backwards.
 */
export function morningFireAt(date: string, now: Date = new Date()): Date | null {
  const [y, m, d] = date.split('-').map(Number);
  const at = new Date(y, m - 1, d, MORNING_HOUR, 0, 0, 0);
  return at.getTime() > now.getTime() ? at : null;
}
