/**
 * tripSoon.ts — KAN-507: a trip that starts soon, as a quiet row on Today.
 * Date-based only: it never claims the user is there. From the start date on,
 * the Lantern's Trip state (real location) takes over. Pure.
 */

import type { Trip } from '../types';
import { daysUntil } from './dayBefore';

/** "Soon" has to be true (owner, 2026-12-08). */
export const TRIP_SOON_DAYS = 3;

/**
 * The trip to show, or null: a dated destination trip (not off-grid) that
 * starts in 1..TRIP_SOON_DAYS days and whose learned area is on the phone.
 * Several → the one starting first.
 */
export function resolveTripSoon(
  trips: Trip[],
  todayIso: string,
  areaOnPhone: (cacheAreaId: string) => boolean,
): Trip | null {
  let soonest: Trip | null = null;
  for (const trip of trips) {
    if (trip.kind === 'offgrid' || !trip.startDate) { continue; }
    const days = daysUntil(trip.startDate, todayIso);
    if (days < 1 || days > TRIP_SOON_DAYS) { continue; }
    if (soonest && trip.startDate >= soonest.startDate!) { continue; }
    if (!areaOnPhone(trip.cacheAreaId)) { continue; }
    soonest = trip;
  }
  return soonest;
}

/**
 * The quiet slot's "something coming up" level holds one row: a day out
 * (KAN-530) or a trip (KAN-507). The one starting first shows; on the same
 * date, the day out (owner, 2026-12-08).
 */
export function comingUpWinner(dayOutDate: string | null, tripStartDate: string | null): 'dayOut' | 'trip' | null {
  if (dayOutDate && tripStartDate) { return tripStartDate < dayOutDate ? 'trip' : 'dayOut'; }
  if (dayOutDate) { return 'dayOut'; }
  return tripStartDate ? 'trip' : null;
}
