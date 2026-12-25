/**
 * useTripOffer — KAN-524: far from home and outside a centre, the one quiet row
 * asks "On a trip?". The rules are in services/tripOffer.ts; this feeds them and
 * keeps what must outlive a visit: a note of the stay (where the user first
 * was, and when) and the areas where the user said "Not for this area".
 *
 * Kept on the phone (dayPrompts.ts, uid in the key) and in Firebase, so a new
 * phone does not ask again where the user said no. Firebase is read once and
 * merged in first; nothing goes up until that read has answered, so a phone
 * that is behind never overwrites what another phone kept. A failed write
 * never undoes what the phone remembers.
 *
 * Two separate questions, never mixed:
 *   - tapping the row: how long (A few days / Just today / Not now)
 *   - its x: why not (Not now / Not for this area, which is for good)
 * "Not now", either way, only ends this stay.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import type { LanternStateKind } from '../utils/lantern';
import type { Trip } from '../types';
import type { TripPlannerStart } from './useTripPlanner';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { getTripOfferMemory, setTripOfferMemory } from '../services/firestore/preferences';
import {
  NO_TRIP_OFFER_MEMORY, mergeMemory, nextTripOfferCheck, stepTripOffer, withAnswered, withBlocked,
  type TripOfferMemory, type TripOfferNote,
} from '../services/tripOffer';
import { showDialog } from '../services/dialog';
import { logTap } from '../services/analytics';
import { todayISO } from '../utils/date';
import { COPY } from '../constants/copy';
import { reportHandledError } from '../services/crashlytics';

export interface TripOfferRow {
  line: string;
  /** Tapping the row: how long are you here. */
  open: () => void;
  /** Its x: not now, or not for this area. */
  dismiss: () => void;
}

export function useTripOffer(input: {
  uid: string | undefined;
  lantern: LanternStateKind;
  areaName: string | null;
  coords: { lat: number; lng: number } | null;
  homeDistanceM: number | null;
  trips: Trip[];
  firstSession: boolean;
  /** A day out is live or waiting for today (useOutingDay.hasDayToday). */
  dayOutToday: boolean;
  /** No row above this one holds Today's quiet slot: only then does showing count. */
  slotFree: boolean;
  startPlanner: (params: { prefillStartDate: string; start: TripPlannerStart }) => void;
}): TripOfferRow | null {
  const { uid, lantern, areaName, coords, homeDistanceM, trips, firstSession, dayOutToday, slotFree, startPlanner } = input;
  const key = `tripOffer:${uid ?? ''}`;
  const today = todayISO();
  const online = useNetInfo().isConnected === true;

  const [memory, setMemory] = useState<TripOfferMemory>(
    () => (uid ? readPrompt(key, NO_TRIP_OFFER_MEMORY) : NO_TRIP_OFFER_MEMORY),
  );
  const memoryRef = useRef(memory);
  // Firebase has been read and merged: only then may anything go up.
  const hydratedRef = useRef(false);
  // The clock: moves when a wait or a day ends, and when the app comes back.
  const [tick, setTick] = useState(0);

  const keep = useCallback((next: TripOfferMemory, toFirebase = true) => {
    memoryRef.current = next;
    setMemory(next);
    if (!uid) { return; }
    writePrompt(key, next);
    if (toFirebase && hydratedRef.current) {
      setTripOfferMemory(uid, next).catch(err => reportHandledError('[useTripOffer] firebase write failed', err));
    }
  }, [uid, key]);

  // Firebase is read once: what another phone remembered joins this one's.
  useEffect(() => {
    if (!uid) { return; }
    let cancelled = false;
    hydratedRef.current = false;
    getTripOfferMemory(uid)
      .then(remote => {
        if (cancelled) { return; }
        hydratedRef.current = true;
        // What the phone held before the read goes up with it, merged.
        const merged = mergeMemory(memoryRef.current, remote);
        if (merged !== memoryRef.current || remote == null) { keep(merged); }
      })
      .catch(err => reportHandledError('[useTripOffer] firebase read failed', err));
    return () => { cancelled = true; };
  }, [uid, keep]);

  useEffect(() => {
    const wait = nextTripOfferCheck(memory.note, Date.now());
    if (wait == null) { return; }
    const timer = setTimeout(() => setTick(n => n + 1), Math.min(wait + 50, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [memory.note, tick]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state === 'active') { setTick(n => n + 1); } });
    return () => sub.remove();
  }, []);

  const lat = coords?.lat;
  const lng = coords?.lng;
  const step = useMemo(
    () => (uid
      ? stepTripOffer({
        lantern, coords: lat != null && lng != null ? { lat, lng } : null, areaName, online, homeDistanceM,
        trips, today, firstSession, dayOutToday, slotFree, memory, now: Date.now() + tick * 0, // tick: the clock moved, ask again
      })
      : { note: memory.note, show: false }),
    [uid, lantern, lat, lng, areaName, online, homeDistanceM, trips, today, firstSession, dayOutToday, slotFree, memory, tick],
  );

  // A new note, or the day's first showing: written down once.
  useEffect(() => {
    const before = memoryRef.current.note;
    if (step.note === before) { return; }
    keep({ ...memoryRef.current, note: step.note });
    if (step.note?.shownAt != null && before?.shownAt == null) { logTap('trip_offer_shown'); }
  }, [step.note, keep]);

  // `asked` is the stay the dialog was opened for: an answer given later never
  // lands on a newer stay or another area.
  const answer = useCallback((value: 'trip' | 'today' | 'notNow' | 'notHere', asked: TripOfferNote) => {
    const current = memoryRef.current;
    const sameStay = current.note?.firstSeenAt === asked.firstSeenAt;
    const blocked = value === 'notHere' ? withBlocked({ note: null, blocked: current.blocked }, asked).blocked : current.blocked;
    keep({ note: sameStay ? withAnswered(current).note : current.note, blocked });
    logTap('trip_offer_answer', { answer: value });
  }, [keep]);

  const open = useCallback(() => {
    const here = memoryRef.current.note;
    if (!here) { return; }
    const place = { lat: here.lat, lng: here.lng };
    const start = (stepName: 'dates' | 'radius') => {
      const day = todayISO();
      startPlanner({
        prefillStartDate: day,
        start: { step: stepName, destination: { name: here.name, ...place }, ...(stepName === 'radius' ? { endDate: day } : {}) },
      });
    };
    showDialog({
      title: here.name,
      body: COPY.tripOffer.body,
      actions: [
        { label: COPY.tripOffer.notNow, onPress: () => answer('notNow', here) },
        { label: COPY.tripOffer.justToday, onPress: () => { answer('today', here); start('radius'); } },
        { label: COPY.tripOffer.aFewDays, kind: 'primary', onPress: () => { answer('trip', here); start('dates'); } },
      ],
    });
  }, [answer, startPlanner]);

  const dismiss = useCallback(() => {
    const here = memoryRef.current.note;
    if (!here) { return; }
    showDialog({
      title: here.name,
      body: COPY.tripOffer.dismissBody,
      actions: [
        { label: COPY.tripOffer.notNow, onPress: () => answer('notNow', here) },
        { label: COPY.tripOffer.notForArea, kind: 'primary', onPress: () => answer('notHere', here) },
      ],
    });
  }, [answer]);

  return useMemo(
    () => (step.show ? { line: COPY.tripOffer.line, open, dismiss } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- COPY reads the current language
    [step.show, open, dismiss, COPY.tripOffer.line],
  );
}
