/**
 * tripOffer.ts — KAN-524: far from home and outside a centre, the app asks
 * whether the user is on a trip. Pure rules, no I/O: the hook feeds them.
 *
 * One note per user says where the user first was and when (the "stay"). The
 * row shows once the user is still around that place four hours later, for at
 * most a day. A new area replaces the note. "Not for this area" is the one
 * answer kept for good: a list of areas where the row never shows.
 */

import type { LanternStateKind } from '../utils/lantern';
import type { Trip } from '../types';
import { getDistanceMeters } from './maps';

/** "A trip" starts well past the everyday area (owner, 2026-12-10: 100 km). */
export const TRIP_OFFER_MIN_M = 100_000;
/** The size of "the same place": around the first sighting, and around a dismissed area. */
export const TRIP_OFFER_AREA_M = 5_000;
/** The row waits this long after the user is first seen somewhere new. */
export const TRIP_OFFER_WAIT_MS = 4 * 3_600_000;
/** And stays this long once shown. */
export const TRIP_OFFER_SHOWN_MS = 24 * 3_600_000;
/** A note this old is a stay long over: the same city on a later trip starts again. */
export const TRIP_OFFER_STALE_MS = 14 * 86_400_000;

export interface TripOfferArea {
  lat: number;
  lng: number;
}

/** Where the user first was on this stay, and how the row has gone since. Epoch ms. */
export interface TripOfferNote extends TripOfferArea {
  name: string;
  firstSeenAt: number;
  shownAt?: number;
  /** Any answer, or "not now": the row stays away for the rest of the stay. */
  answered?: boolean;
}

export interface TripOfferMemory {
  note: TripOfferNote | null;
  /** "Not for this area", forever. */
  blocked: TripOfferArea[];
}

export const NO_TRIP_OFFER_MEMORY: TripOfferMemory = { note: null, blocked: [] };

export interface TripOfferInput {
  lantern: LanternStateKind;
  coords: TripOfferArea | null;
  /** The area's name, or null: without it there is nothing to start a trip with. */
  areaName: string | null;
  /** The planner downloads, so the row only asks while online. */
  online: boolean;
  /** Metres from home; null when home is not set. */
  homeDistanceM: number | null;
  /** The user's trips: one that covers today here means the row has no place. */
  trips: Trip[];
  /** YYYY-MM-DD. */
  today: string;
  firstSession: boolean;
  /** No row above this one holds Today's quiet slot: only then does showing count. */
  slotFree: boolean;
  memory: TripOfferMemory;
  /** Epoch ms. */
  now: number;
}

function within(a: TripOfferArea, b: TripOfferArea, metres: number): boolean {
  return getDistanceMeters(a.lat, a.lng, b.lat, b.lng) <= metres;
}

/** A trip with dates that include today and an area that holds this position. */
export function tripCoversHere(trips: Trip[], coords: TripOfferArea, today: string): boolean {
  return trips.some(trip => !!trip.startDate && !!trip.endDate
    && trip.startDate <= today && today <= trip.endDate
    && within({ lat: trip.centerLat, lng: trip.centerLng }, coords, trip.areaRadius));
}

export function isBlocked(blocked: TripOfferArea[], coords: TripOfferArea): boolean {
  return blocked.some(area => within(area, coords, TRIP_OFFER_AREA_M));
}

/**
 * What this visit does: the note as it should now be (the same object when
 * nothing changes) and whether the row shows.
 */
export function stepTripOffer(input: TripOfferInput): { note: TripOfferNote | null; show: boolean } {
  const { lantern, coords, areaName, online, homeDistanceM, trips, today, firstSession, slotFree, memory, now } = input;
  const { note, blocked } = memory;
  if (firstSession || lantern !== 'outside' || !coords || !areaName || !online) { return { note, show: false }; }
  if (homeDistanceM == null || homeDistanceM < TRIP_OFFER_MIN_M) { return { note, show: false }; }
  if (tripCoversHere(trips, coords, today) || isBlocked(blocked, coords)) { return { note, show: false }; }

  // A new area (or a stay long over) starts a new note. The wait begins there.
  if (!note || now - note.firstSeenAt >= TRIP_OFFER_STALE_MS || !within(note, coords, TRIP_OFFER_AREA_M)) {
    return { note: { name: areaName, lat: coords.lat, lng: coords.lng, firstSeenAt: now }, show: false };
  }
  if (note.answered || now - note.firstSeenAt < TRIP_OFFER_WAIT_MS) { return { note, show: false }; }
  if (note.shownAt != null) {
    return { note, show: now - note.shownAt < TRIP_OFFER_SHOWN_MS };
  }
  // The day's clock starts only when the row really takes the slot.
  return { note: slotFree ? { ...note, shownAt: now } : note, show: slotFree };
}

/** "Not now", or any answer: the row is gone for the rest of the stay. */
export function withAnswered(memory: TripOfferMemory): TripOfferMemory {
  return memory.note ? { ...memory, note: { ...memory.note, answered: true } } : memory;
}

/** "Not for this area": kept for good, and the stay is over too. */
export function withBlocked(memory: TripOfferMemory, area: TripOfferArea): TripOfferMemory {
  const blocked = isBlocked(memory.blocked, area) ? memory.blocked : [...memory.blocked, { lat: area.lat, lng: area.lng }];
  return withAnswered({ ...memory, blocked });
}

/** The phone's memory and Firebase's, as one: every dismissed area, and the newer note. */
export function mergeMemory(local: TripOfferMemory, remote: TripOfferMemory | null): TripOfferMemory {
  if (!remote) { return local; }
  const blocked = remote.blocked.reduce(
    (all, area) => (isBlocked(all, area) ? all : [...all, area]),
    local.blocked,
  );
  const note = !remote.note ? local.note
    : !local.note || remote.note.firstSeenAt > local.note.firstSeenAt ? remote.note
      : local.note;
  return { note, blocked };
}
