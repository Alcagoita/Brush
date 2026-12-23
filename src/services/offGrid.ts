/**
 * offGrid.ts — Off-grid window business logic (KAN-246).
 *
 * Sister feature to Trip Planner (tripDownload.ts): same downloadTripArea
 * machinery, different intent — a trip is future + destination (day-level
 * dates, computeTripExpiresAt's 5-day grace margin); an off-grid window is
 * now + duration (hour-level precision, no grace margin — a "few hours"
 * window that lingered 5 extra days would defeat the whole point). Kept in
 * its own module rather than folded into tripDownload.ts so the two expiry
 * models never get conflated.
 */

import { TRIP_RADIUS_PRESETS } from './tripDownload';
import { toDateSafe } from '../utils/date';
import type { Task } from '../types';

/** Off-grid usually means moving, so the default area is generous — larger than HABITAT_RADIUS_M (5km). Reuses Trip Planner's "town_and_around" preset rather than inventing a fourth radius. */
export const OFFGRID_AREA_RADIUS_M = TRIP_RADIUS_PRESETS.find(p => p.key === 'town_and_around')!.radiusMeters;

export type OffGridDurationKey = 'few_hours' | 'until_tonight' | 'pick_time';

const FEW_HOURS_MS = 5 * 60 * 60 * 1_000;
/** Local "tonight" cutoff used by the 'until_tonight' chip. */
const TONIGHT_HOUR = 22;
/** Fallback window length if 'until_tonight' is chosen after the cutoff has already passed today. */
const LATE_NIGHT_FALLBACK_MS = 3 * 60 * 60 * 1_000;
/** Minimum lead time enforced on a 'pick_time' choice so a picked time seconds from now can't produce a near-instant expiry. */
const MIN_PICK_TIME_LEAD_MS = 60 * 1_000;
/** How far clocks go back in autumn: the stretch of the day that happens twice. */
const CLOCK_CHANGE_MS = 60 * 60 * 1_000;

/** The next time the clock reads `hhmm` ("18:30"): today, or tomorrow once today's has gone. */
export function nextClockTime(hhmm: string, now: number = Date.now()): { ms: number; tomorrow: boolean } {
  const [hours, minutes] = hhmm.split(':').map(Number);
  const today = new Date(now);
  today.setHours(hours, minutes, 0, 0);
  if (today.getTime() > now) { return { ms: today.getTime(), tomorrow: false }; }

  // Clocks going back repeat an hour, so the same time may still come round today.
  const again = new Date(today.getTime() + CLOCK_CHANGE_MS);
  if (again.getTime() > now && again.getHours() === hours && again.getMinutes() === minutes) {
    return { ms: again.getTime(), tomorrow: false };
  }

  // Set the picked time on tomorrow's date: today's may have been moved by clocks going forward.
  const next = new Date(now);
  next.setDate(next.getDate() + 1);
  next.setHours(hours, minutes, 0, 0);
  return { ms: next.getTime(), tomorrow: true };
}

/**
 * Resolves a duration choice to an absolute expiry timestamp.
 * - 'few_hours' → now + 5h.
 * - 'until_tonight' → today at 22:00 local; if that's already past, now + 3h
 *   instead of silently producing a window that "expires" in the past.
 * - 'pick_time' → the next time the clock reads the picked "HH:MM" (KAN-599),
 *   at least a minute past `now`. Throws without a picked time: the window
 *   never takes a length the user did not choose.
 */
export function computeOffGridExpiresAt(
  duration: OffGridDurationKey,
  pickedTime: string | undefined,
  now: number = Date.now(),
): number {
  if (duration === 'few_hours') { return now + FEW_HOURS_MS; }

  if (duration === 'until_tonight') {
    const tonight = new Date(now);
    tonight.setHours(TONIGHT_HOUR, 0, 0, 0);
    return tonight.getTime() > now ? tonight.getTime() : now + LATE_NIGHT_FALLBACK_MS;
  }

  // 'pick_time'
  if (pickedTime === undefined) { throw new Error('pick_time needs a picked time'); }
  return Math.max(nextClockTime(pickedTime, now).ms, now + MIN_PICK_TIME_LEAD_MS);
}

/**
 * "Welcome back — N things brushed away while you were off-grid" (KAN-246).
 * Counts client-side over the tasks already loaded on Today rather than a
 * new time-windowed Firestore query — Task.completedAt already carries
 * everything needed, and this only ever runs against one screen's worth of
 * tasks, not a historical scan.
 */
export function countBrushedDuringWindow(tasks: Task[], windowStartMs: number, windowEndMs: number): number {
  return tasks.filter(t => {
    const completedMs = toDateSafe(t.completedAt)?.getTime();
    return completedMs != null && completedMs >= windowStartMs && completedMs <= windowEndMs;
  }).length;
}
