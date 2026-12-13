/**
 * unplannedDay.ts — KAN-532 part 2: a day out nobody set up. Pure rules, no I/O.
 *
 * At the end of a day (after UNPLANNED_EVENING_HOUR, or the first look after
 * midnight), three or more brushes away from home, close together, become a
 * memory of that day, with one line saying the user can tell the app first
 * next time. Once the user has made a day themselves, it never fires again.
 *
 * Where a brush happened comes from the place it was brushed at, looked up on
 * the phone by id. A brush whose place the phone doesn't hold doesn't count
 * (missing over wrong). A place with a floor is a unit inside a centre.
 */

import type { Outing } from '../types';
import { addLocalDays, localDateISO } from '../utils/date';
import { getDistanceMeters } from './geoDistance';

/** Beyond the user's everyday area, well short of a trip (KAN-524's 50 km). */
export const AWAY_MIN_M = 5_000;

export const UNPLANNED_MIN_BRUSHES = 3;
/** Every brush within this of every other. */
export const UNPLANNED_AREA_M = 3_000;
/** At most one unplanned memory in this many days. */
export const UNPLANNED_GAP_DAYS = 30;
/** Today's brushes are looked at from this hour on; yesterday's any time. */
export const UNPLANNED_EVENING_HOUR = 20;

/** One brush, where its place is. */
export interface BrushSpot {
  taskId: string;
  lat: number;
  lng: number;
  /** The place has a floor: a unit inside a centre. */
  inCentre: boolean;
  /** When it was brushed (ms). */
  at: number;
}

/** The mean of nearby longitudes, across the antimeridian too: each is taken
 *  relative to the first, so 179.99 and -179.99 average near 180, not 0. */
function meanLongitude(lngs: number[]): number {
  const base = lngs[0];
  const wrap = (d: number) => ((d + 540) % 360) - 180;
  const mean = base + lngs.reduce((sum, lng) => sum + wrap(lng - base), 0) / lngs.length;
  return wrap(mean);
}

export interface UnplannedFind {
  taskIds: string[];
  center: { lat: number; lng: number };
  /** The last brush (ms): when the memory's day ended. */
  endedAt: number;
}

/** The dates worth a look now: yesterday, and today once it's evening. */
export function unplannedDates(now: Date): string[] {
  const today = localDateISO(now);
  const yesterday = addLocalDays(today, -1);
  const dates = yesterday ? [yesterday] : [];
  if (now.getHours() >= UNPLANNED_EVENING_HOUR) { dates.push(today); }
  return dates;
}

/** No unplanned memory may fire at all: the user made a day, or one fired
 *  less than the gap away from `date`, before or after it (yesterday can be
 *  looked at after today's was made). `lastDate` is the last one the phone
 *  made, kept even after that memory is forgotten. */
export function unplannedBlocked(outings: Outing[], date: string, lastDate?: string): boolean {
  if (outings.some(o => !o.unplanned)) { return true; }
  if (outings.some(o => o.date === date)) { return true; }
  const gapStart = addLocalDays(date, -UNPLANNED_GAP_DAYS);
  const gapEnd = addLocalDays(date, UNPLANNED_GAP_DAYS);
  const recent = (d: string) => gapStart != null && gapEnd != null && d > gapStart && d < gapEnd;
  if (lastDate && recent(lastDate)) { return true; }
  return outings.some(o => o.unplanned && recent(o.date));
}

/**
 * The brushes that make a memory, or null. Only brushes at least AWAY_MIN_M
 * from home count; there must be UNPLANNED_MIN_BRUSHES of them, all within
 * UNPLANNED_AREA_M of each other, and not all inside a centre.
 */
export function unplannedFind(
  spots: BrushSpot[],
  homeDistance: (at: { lat: number; lng: number }) => number | null,
): UnplannedFind | null {
  const away: BrushSpot[] = [];
  for (const spot of spots) {
    const fromHome = homeDistance(spot);
    // Without a home there is no "away".
    if (fromHome == null) { return null; }
    if (fromHome >= AWAY_MIN_M) { away.push(spot); }
  }
  if (away.length < UNPLANNED_MIN_BRUSHES) { return null; }
  for (let i = 0; i < away.length; i++) {
    for (let j = i + 1; j < away.length; j++) {
      if (getDistanceMeters(away[i].lat, away[i].lng, away[j].lat, away[j].lng) > UNPLANNED_AREA_M) { return null; }
    }
  }
  // Three brushes in one centre are the centre card's story, not a day out.
  if (away.every(spot => spot.inCentre)) { return null; }
  return {
    taskIds: away.map(spot => spot.taskId),
    center: {
      lat: away.reduce((sum, s) => sum + s.lat, 0) / away.length,
      lng: meanLongitude(away.map(s => s.lng)),
    },
    endedAt: Math.max(...away.map(spot => spot.at)),
  };
}
