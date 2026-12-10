/**
 * useTripOffer — KAN-524: far from home and outside a centre, the one quiet
 * row asks "On a trip?" (or offers to learn a place the app does not know).
 *
 * The rules are in services/tripOffer.ts; this feeds them and remembers what
 * little must outlive a visit: the answers (kept 14 days) and the days the row
 * really held the slot. On the phone only, in the same store as the other two
 * far-from-home prompts (dayPrompts.ts), with the uid in the key.
 *
 * The three answers all end in the trip planner or in nothing: the planner
 * begins at the step the answer decides, with this place already filled in.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LanternStateKind } from '../utils/lantern';
import type { Trip } from '../types';
import type { TripPlannerStart } from './useTripPlanner';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import {
  NO_TRIP_OFFER_MEMORY, ignoredToday, resolveTripOffer, showingCounted, withAnswer, withShowing,
  type TripOfferAnswer, type TripOfferMemory,
} from '../services/tripOffer';
import { showDialog } from '../services/dialog';
import { logTap } from '../services/analytics';
import { todayISO } from '../utils/date';
import { COPY } from '../constants/copy';

export interface TripOfferRow {
  kind: 'known' | 'unknown';
  line: string;
  open: () => void;
}

export function useTripOffer(input: {
  uid: string | undefined;
  lantern: LanternStateKind;
  areaName: string | null;
  coords: { lat: number; lng: number } | null;
  homeDistanceM: number | null;
  trips: Trip[];
  firstSession: boolean;
  areaNotice: boolean;
  /** No row above this one holds Today's quiet slot: only then does showing count. */
  slotFree: boolean;
  startPlanner: (params: { prefillStartDate: string; start: TripPlannerStart }) => void;
}): TripOfferRow | null {
  const { uid, lantern, areaName, coords, homeDistanceM, trips, firstSession, areaNotice, slotFree, startPlanner } = input;
  const key = `tripOffer:${uid ?? ''}`;
  const today = todayISO();

  const [memory, setMemory] = useState<TripOfferMemory>(() => (uid ? readPrompt(key, NO_TRIP_OFFER_MEMORY) : NO_TRIP_OFFER_MEMORY));
  const memoryRef = useRef(memory);
  const remember = useCallback((next: TripOfferMemory) => {
    memoryRef.current = next;
    setMemory(next);
    if (uid) { writePrompt(key, next); }
  }, [uid, key]);

  const lat = coords?.lat;
  const lng = coords?.lng;
  const ignored = !!coords && ignoredToday(memory, coords, today);
  const kind = useMemo(
    () => (uid && !ignored
      ? resolveTripOffer({
        lantern, coords: lat != null && lng != null ? { lat, lng } : null, homeDistanceM, trips, today,
        firstSession, areaNotice, answers: memory.answers, now: Date.now(),
      })
      : null),
    [uid, ignored, lantern, lat, lng, homeDistanceM, trips, today, firstSession, areaNotice, memory.answers],
  );

  // Three days shown without a tap: today is the answer "not now".
  useEffect(() => {
    if (ignored && coords) { remember(withAnswer(memoryRef.current, coords, 'notNow', Date.now())); }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- coords' parts stand for coords
  }, [ignored, lat, lng, remember]);

  // Only a row that really takes the slot is shown, so only then is it counted.
  useEffect(() => {
    if (!kind || !slotFree || !coords || showingCounted(memoryRef.current, coords, today)) { return; }
    remember(withShowing(memoryRef.current, coords, today));
    logTap('trip_offer_shown', { known: kind === 'known' });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- coords' parts stand for coords
  }, [kind, slotFree, lat, lng, today, remember]);

  const open = useCallback(() => {
    if (!coords) { return; }
    const place = { lat: coords.lat, lng: coords.lng };
    const name = areaName ?? COPY.tripOffer.here;
    const answer = (value: TripOfferAnswer) => {
      remember(withAnswer(memoryRef.current, place, value, Date.now()));
      logTap('trip_offer_answer', { answer: value });
    };
    const start = (step: 'dates' | 'radius') => {
      const day = todayISO();
      startPlanner({
        prefillStartDate: day,
        start: { step, destination: { name, ...place }, ...(step === 'radius' ? { endDate: day } : {}) },
      });
    };
    showDialog({
      title: name,
      body: COPY.tripOffer.body,
      actions: [
        { label: COPY.tripOffer.notNow, onPress: () => answer('notNow') },
        { label: COPY.tripOffer.justToday, onPress: () => { answer('today'); start('radius'); } },
        { label: COPY.tripOffer.aFewDays, kind: 'primary', onPress: () => { answer('trip'); start('dates'); } },
      ],
    });
  }, [coords, areaName, remember, startPlanner]);

  return useMemo(
    () => (kind ? { kind, line: kind === 'known' ? COPY.tripOffer.knownLine : COPY.tripOffer.unknownLine, open } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- COPY reads the current language
    [kind, open, COPY.tripOffer.knownLine],
  );
}
