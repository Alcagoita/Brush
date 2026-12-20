/**
 * places.ts — the lists for the Places screen (KAN-304): the brands the user
 * picked as favourites (taughtPlaces.ts), and the order of trips and days out.
 *
 * Pure and synchronous so it is unit-testable without Firestore. No caps — the
 * lists grow without limit and the screen scrolls.
 */
import type { TaughtPlace } from './firestore/taughtPlaces';
import type { Outing, Trip } from '../types';
import { dayState } from './dayLive';

export interface PlaceEntry {
  poiType: string;
  name: string;
  /** The favourite's doc id, for removal. */
  id: string;
}

/** Case/space-insensitive brand identity within a POI type. */
export function brandKey(poiType: string, name: string): string {
  return `${poiType} ${name.trim().toLowerCase()}`;
}

/** Favourites as rows, one per brand, in the order given. */
export function favouriteEntries(taught: TaughtPlace[]): PlaceEntry[] {
  const byKey = new Map<string, PlaceEntry>();
  for (const t of taught) {
    const key = brandKey(t.poiType, t.name);
    if (!byKey.has(key)) { byKey.set(key, { poiType: t.poiType, name: t.name, id: t.id }); }
  }
  return [...byKey.values()];
}

/**
 * The id of the single planned trip that gets the "Next up" treatment: the one
 * with the earliest start date (trips without a start date sort last). Returns
 * null for an empty list. Exactly one trip is ever chosen (AC9).
 */
export function nextUpTripId(trips: Trip[]): string | null {
  if (trips.length === 0) { return null; }
  const sorted = [...trips].sort((a, b) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999'));
  return sorted[0].id;
}

// ─── Days out in the Trips tab (KAN-417) ─────────────────────────────────────

/** Days still waiting (not arrived at, not ended), soonest first. */
export function upcomingOutings(outings: Outing[], today: string): Outing[] {
  return outings
    .filter(o => dayState(o, today) === 'waiting' && !o.endedAt)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface OutingYearGroup {
  year: string;
  outings: Outing[];
}

/**
 * Days that left a memory — arrived at, then ended, or an unplanned day
 * (KAN-532) — by the year of their date, most recent year and day first. A
 * day set up and never arrived at left none.
 */
export function pastOutingGroups(outings: Outing[], today: string): OutingYearGroup[] {
  const byYear = new Map<string, Outing[]>();
  for (const outing of outings) {
    const state = dayState(outing, today);
    // KAN-532: a day nobody set up was never "arrived at", but is a memory.
    if ((!outing.arrivedAt && !outing.unplanned) || (state !== 'ended' && state !== 'over')) { continue; }
    const year = outing.date.slice(0, 4);
    if (!byYear.has(year)) { byYear.set(year, []); }
    byYear.get(year)!.push(outing);
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([year, days]) => ({ year, outings: [...days].sort((a, b) => b.date.localeCompare(a.date)) }));
}

/**
 * The one thing in "Where you're going" flagged Next up: the soonest of the
 * waiting days and the planned trips. A day wins a tie (it is one date, the
 * trip may span several); a trip with no start date never wins over a day.
 */
export function nextUp(trips: Trip[], outings: Outing[]): { kind: 'trip' | 'outing'; id: string } | null {
  const day = outings.length > 0 ? [...outings].sort((a, b) => a.date.localeCompare(b.date))[0] : null;
  const tripId = nextUpTripId(trips);
  const trip = tripId ? trips.find(t => t.id === tripId) ?? null : null;
  if (day && (!trip || day.date <= (trip.startDate ?? '9999'))) { return { kind: 'outing', id: day.id }; }
  return trip ? { kind: 'trip', id: trip.id } : null;
}
