/**
 * tripDateChanges.ts — trip dates changed since the app started (KAN-587).
 *
 * A download carries the dates it started with. The user can change them while
 * it runs, so whatever finishes later reads them from here.
 */
export interface TripDates { endDate?: string; expiresAt: number }

const latest = new Map<string, TripDates>();

export function noteTripDates(cacheAreaId: string, dates: TripDates): void {
  latest.set(cacheAreaId, dates);
}

/** Undefined when nothing was noted for this area. */
export function latestTripDates(cacheAreaId: string): TripDates | undefined {
  return latest.get(cacheAreaId);
}
