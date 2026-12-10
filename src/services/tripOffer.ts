/**
 * tripOffer.ts — KAN-524: far from home and outside a centre, the app asks
 * once whether the user is on a trip. Pure rules, no I/O: the hook feeds them.
 *
 * Nothing here knows an area. Whether the wording is "known" or "unknown"
 * follows the area notice (the app on its fallback source, or still learning),
 * read fresh on every call and never stored.
 */

import type { LanternStateKind } from '../utils/lantern';
import type { Trip } from '../types';
import { getDistanceMeters } from './maps';

/** "A trip" starts well past the everyday area (owner, 2026-12-10: 100 km). */
export const TRIP_OFFER_MIN_M = 100_000;
/** Within this of a place already answered, the answer still holds. */
export const TRIP_OFFER_QUIET_KM = 30;
/** For this long. */
export const TRIP_OFFER_QUIET_DAYS = 14;
/** Shown on this many days without a tap: it counts as "not now". */
export const TRIP_OFFER_IGNORE_LIMIT = 3;

const DAY_MS = 86_400_000;

export type TripOfferAnswer = 'trip' | 'today' | 'notNow';

export interface TripOfferAnswerEntry {
  lat: number;
  lng: number;
  /** Epoch ms. */
  answeredAt: number;
  answer: TripOfferAnswer;
}

/** The days the row held the slot at one place without being tapped. */
export interface TripOfferShowing {
  lat: number;
  lng: number;
  /** YYYY-MM-DD, each day once. */
  days: string[];
}

export interface TripOfferMemory {
  answers: TripOfferAnswerEntry[];
  showing: TripOfferShowing | null;
}

export const NO_TRIP_OFFER_MEMORY: TripOfferMemory = { answers: [], showing: null };

export interface TripOfferInput {
  lantern: LanternStateKind;
  coords: { lat: number; lng: number } | null;
  /** Metres from home; null when home is not set. */
  homeDistanceM: number | null;
  /** The user's trips: one that covers today here means the row has no place. */
  trips: Trip[];
  /** YYYY-MM-DD. */
  today: string;
  firstSession: boolean;
  /** The app is on its fallback source or still learning this area. */
  areaNotice: boolean;
  answers: TripOfferAnswerEntry[];
  /** Epoch ms. */
  now: number;
}

function within(a: { lat: number; lng: number }, b: { lat: number; lng: number }, metres: number): boolean {
  return getDistanceMeters(a.lat, a.lng, b.lat, b.lng) <= metres;
}

/** A trip with dates that include today and an area that holds this position. */
export function tripCoversHere(trips: Trip[], coords: { lat: number; lng: number }, today: string): boolean {
  return trips.some(trip => !!trip.startDate && !!trip.endDate
    && trip.startDate <= today && today <= trip.endDate
    && within({ lat: trip.centerLat, lng: trip.centerLng }, coords, trip.areaRadius));
}

/** The answers still in force: newer than the quiet window. */
export function liveAnswers(answers: TripOfferAnswerEntry[], now: number): TripOfferAnswerEntry[] {
  return answers.filter(entry => now - entry.answeredAt < TRIP_OFFER_QUIET_DAYS * DAY_MS);
}

function answeredNear(answers: TripOfferAnswerEntry[], coords: { lat: number; lng: number }, now: number): boolean {
  return liveAnswers(answers, now).some(entry => within(entry, coords, TRIP_OFFER_QUIET_KM * 1000));
}

/** 'known' / 'unknown' picks the wording; null means no row. */
export function resolveTripOffer(input: TripOfferInput): 'known' | 'unknown' | null {
  const { lantern, coords, homeDistanceM, trips, today, firstSession, areaNotice, answers, now } = input;
  if (firstSession || lantern !== 'outside' || !coords) { return null; }
  if (homeDistanceM == null || homeDistanceM < TRIP_OFFER_MIN_M) { return null; }
  if (tripCoversHere(trips, coords, today)) { return null; }
  if (answeredNear(answers, coords, now)) { return null; }
  return areaNotice ? 'unknown' : 'known';
}

/** An answer, remembered; entries past the window are dropped as it is written. */
export function withAnswer(
  memory: TripOfferMemory, coords: { lat: number; lng: number }, answer: TripOfferAnswer, now: number,
): TripOfferMemory {
  return {
    answers: [...liveAnswers(memory.answers, now), { lat: coords.lat, lng: coords.lng, answeredAt: now, answer }],
    showing: null,
  };
}

/**
 * The row held the slot today. A day counts once; a new place starts the
 * count again. Three days shown without a tap, then the fourth is an answer
 * of "not now" (see ignoredToday), so the row is seen all three times.
 */
export function withShowing(
  memory: TripOfferMemory, coords: { lat: number; lng: number }, today: string,
): TripOfferMemory {
  const here = memory.showing && within(memory.showing, coords, TRIP_OFFER_QUIET_KM * 1000)
    ? memory.showing
    : { lat: coords.lat, lng: coords.lng, days: [] as string[] };
  if (here.days.includes(today)) { return memory; }
  return { ...memory, showing: { lat: here.lat, lng: here.lng, days: [...here.days, today] } };
}

/** Shown on the limit's days here without a tap, and today is a new day: it counts as "not now". */
export function ignoredToday(memory: TripOfferMemory, coords: { lat: number; lng: number }, today: string): boolean {
  const showing = memory.showing;
  return !!showing && within(showing, coords, TRIP_OFFER_QUIET_KM * 1000)
    && showing.days.length >= TRIP_OFFER_IGNORE_LIMIT && !showing.days.includes(today);
}

/** True when today is already counted, so the hook writes nothing twice. */
export function showingCounted(memory: TripOfferMemory, coords: { lat: number; lng: number }, today: string): boolean {
  return !!memory.showing && within(memory.showing, coords, TRIP_OFFER_QUIET_KM * 1000) && memory.showing.days.includes(today);
}
