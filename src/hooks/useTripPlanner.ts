/**
 * useTripPlanner — KAN-234
 *
 * State/logic for the Trip Planner flow: destination search → start and end
 * date → radius + size estimate → download. No JSX — independently
 * testable, matching the rest of this codebase's screen/hook split.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { searchDestinationAutocomplete } from '../services/maps';
import type { PlaceAutocompleteSuggestion } from '../services/maps';
import { addTrip, getTrip, updateTrip } from '../services/firestore';
import { cancelTripAreaDownload, startTripAreaDownload } from '../services/tripAreaDownloads';
import { noteTripDates } from '../services/tripDateChanges';
import { setAreaExpiry } from '../services/habitatCache';
import {
  getCloudflareTripExportSize,
  computeTripExpiresAt,
  estimateTripDownloadBytes,
  getAreaDownloadPoiTypes,
  TRIP_RADIUS_PRESETS,
} from '../services/tripDownload';
import { connectionMessage } from '../services/connection';
import type { TripRadiusPreset } from '../types';
import { useToastStore } from '../store/toastStore';
import { COPY } from '../constants/copy';
import type { Trip } from '../types';
import { reportHandledError } from '../services/crashlytics';

export type TripPlannerStep = 'destination' | 'dates' | 'radius' | 'downloading';

/** Route params are an input boundary — validates a YYYY-MM-DD string (format + real calendar date) before it ever reaches DateTimePicker/formatters. */
function isValidIsoDate(iso: string | undefined): iso is string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) { return false; }
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

const AUTOCOMPLETE_DEBOUNCE_MS = 300;

/** The trip is not saved with dates its places on the phone do not have. */
function movePhoneExpiry(cacheAreaId: string, expiresAt: number): void {
  if (setAreaExpiry(cacheAreaId, expiresAt) === false) { throw new Error('Could not update the places on the phone'); }
}

/** Map preview frame size — exported so the screen's MapView/Circle can size itself to match (see maps.ts's computeTripPreviewRegion, which zooms to keep the circle at a fixed fraction of this frame regardless of which radius preset is selected). */
export const TRIP_PREVIEW_WIDTH = 320;
export const TRIP_PREVIEW_HEIGHT = 200;

export interface ResolvedDestination {
  placeId: string;
  name: string;
  lat: number;
  lng: number;
}

/** KAN-524: start the flow at a later step with the place already known
 *  (the "far from home" row knows where the user stands). Same screen, same
 *  steps; only where it begins and what is already filled in. */
export interface TripPlannerStart {
  step: 'dates' | 'radius';
  destination: { name: string; lat: number; lng: number };
  /** YYYY-MM-DD — "just today" starts and ends on the same day. */
  endDate?: string;
}

export interface TripPlannerEditOptions {
  editTripId: string;
  initialStep: 'dates' | 'radius';
}

export interface TripPlannerState {
  step: TripPlannerStep;

  query: string;
  setQuery: (q: string) => void;
  suggestions: PlaceAutocompleteSuggestion[];
  searching: boolean;
  selectDestination: (s: PlaceAutocompleteSuggestion) => Promise<void>;
  destination: ResolvedDestination | null;

  startDate: string | undefined;
  endDate: string | undefined;
  setStartDate: (d: string | undefined) => void;
  setEndDate: (d: string | undefined) => void;
  goToRadius: () => void;
  /** Both dates are set; nothing moves on or is saved without them (KAN-598). */
  hasDates: boolean;

  radiusKey: TripRadiusPreset;
  setRadiusKey: (k: TripRadiusPreset) => void;
  estimatedBytes: number;
  /** Meters for the currently-selected radiusKey — for the screen's MapView Circle radius. */
  radiusMeters: number;
  /** Exact R2 export size after the user first requests a covered download. */
  exactDownloadBytes: number | null;

  confirmDownload: () => Promise<void>;
  error: string | null;
  goBack: () => void;
  isEditing: boolean;
  editInitialStep: 'dates' | 'radius' | null;
}

export function useTripPlanner(
  /** `newTripId` is set when a new trip was just saved (KAN-602). */
  onDone: (newTripId?: string) => void,
  initialStartDate?: string,
  initialDestinationQuery?: string,
  editOptions?: TripPlannerEditOptions,
  start?: TripPlannerStart,
): TripPlannerState {
  const uid = getAuth().currentUser?.uid ?? '';
  const editTripId = editOptions?.editTripId;
  const editInitialStep = editOptions?.initialStep;
  const isEditing = !!editTripId && !!editInitialStep;

  const [step, setStep] = useState<TripPlannerStep>(editInitialStep ?? start?.step ?? 'destination');
  // KAN-245 — pre-filled from the calendar signal's free-text event location.
  // Only ever a search-box seed, never a resolved place: the calendar signal
  // deliberately never geocodes (on-device text match only), so there are no
  // coordinates to hand the destination step directly — the user still picks
  // from the resulting autocomplete suggestions, same as typing it manually.
  const [query, setQuery] = useState(start?.destination.name ?? initialDestinationQuery?.trim() ?? '');
  const [suggestions, setSuggestions] = useState<PlaceAutocompleteSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  // A known start has no autocomplete suggestion behind it, so no place id:
  // the trip keeps an empty placeRef, as the off-grid window does.
  const [destination, setDestination] = useState<ResolvedDestination | null>(
    start ? { placeId: '', ...start.destination } : null,
  );
  // Pre-filled when opened from a future Calendar day (KAN-243) — still just
  // the dates step's normal state, so the user can change or clear it same
  // as any other trip.
  const [startDate, setStartDate] = useState<string | undefined>(
    isValidIsoDate(initialStartDate) ? initialStartDate : undefined,
  );
  const [endDate, setEndDate] = useState<string | undefined>(
    isValidIsoDate(start?.endDate) ? start?.endDate : undefined,
  );
  const [radiusKey, setRadiusKey] = useState<TripRadiusPreset>('town');
  const [exactDownloadBytes, setExactDownloadBytes] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  // Set right before selectDestination or edit-mode hydration changes `query`
  // itself, so the debounced effect below can tell those controlled changes
  // apart from "user is typing".
  const justSelectedRef = useRef(!!start);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Debounced destination autocomplete.
  useEffect(() => {
    if (justSelectedRef.current) { justSelectedRef.current = false; return; }
    if (!query.trim()) { setSuggestions([]); setSearching(false); return; }

    const timer = setTimeout(() => {
      setSearching(true);
      searchDestinationAutocomplete(query)
        .then(setSuggestions)
        .catch(err => reportHandledError('[useTripPlanner] searchDestinationAutocomplete failed', err))
        .finally(() => setSearching(false));
    }, AUTOCOMPLETE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!editTripId || !editInitialStep || !uid) { return; }

    let cancelled = false;
    setError(null);
    setStep(editInitialStep);
    getTrip(uid, editTripId)
      .then(trip => {
        if (cancelled) { return; }
        if (!trip) {
          setError(COPY.tripPlanner.downloadErrorToast);
          useToastStore.getState().showToast(COPY.tripPlanner.downloadErrorToast);
          onDoneRef.current();
          return;
        }
        justSelectedRef.current = true;
        setEditingTrip(trip);
        setQuery(trip.destination);
        setDestination({
          placeId: trip.placeRef,
          name:    trip.destination,
          lat:     trip.centerLat,
          lng:     trip.centerLng,
        });
        setStartDate(trip.startDate);
        setEndDate(trip.endDate);
        setRadiusKey(radiusPresetForMeters(trip.areaRadius));
        setStep(editInitialStep);
      })
      .catch(err => {
        reportHandledError('[useTripPlanner] getTrip failed', err);
        if (cancelled) { return; }
        setError(COPY.tripPlanner.downloadErrorToast);
        useToastStore.getState().showToast(COPY.tripPlanner.downloadErrorToast);
        onDoneRef.current();
      });

    return () => { cancelled = true; };
  }, [editTripId, editInitialStep, uid]);

  const selectDestination = useCallback(async (suggestion: PlaceAutocompleteSuggestion) => {
    justSelectedRef.current = true;
    setQuery(suggestion.name);
    setSuggestions([]);
    setExactDownloadBytes(null);
    if (suggestion.lat == null || suggestion.lng == null) {
      setError(COPY.tripPlanner.downloadErrorToast);
      return;
    }
    setDestination({ placeId: suggestion.placeId, name: suggestion.name, lat: suggestion.lat, lng: suggestion.lng });
    setError(null);
    setStep('dates');
  }, []);

  const goToRadius = useCallback(() => setStep('radius'), []);

  const setTripRadiusKey = useCallback((key: TripRadiusPreset) => {
    setExactDownloadBytes(null);
    setRadiusKey(key);
  }, []);

  const preset = TRIP_RADIUS_PRESETS.find(p => p.key === radiusKey) ?? TRIP_RADIUS_PRESETS[0];
  // Matches downloadTripArea's exact allowlist semantics, so the size
  // estimate can't drift from what's actually downloaded.
  const poiTypeCount = getAreaDownloadPoiTypes().length;
  const estimatedBytes = estimateTripDownloadBytes(preset.radiusMeters, poiTypeCount);

  const confirmDownload = useCallback(async () => {
    if (!startDate || !endDate) { return; }
    if (isEditing) {
      if (!editingTrip || !uid) { return; }
      setError(null);

      const expiresAt = computeTripExpiresAt(endDate);
      try {
        if (editInitialStep === 'dates') {
          // The phone first: the cloud write does not answer while offline.
          movePhoneExpiry(editingTrip.cacheAreaId, expiresAt);
          // A download still running finishes with the new dates.
          noteTripDates(editingTrip.cacheAreaId, { endDate, expiresAt });
          await updateTrip(uid, editingTrip.id, { startDate, endDate, expiresAt });
          setEditingTrip({ ...editingTrip, startDate, endDate, expiresAt });
          useToastStore.getState().showToast(COPY.tripPlanner.editDatesSuccessToast(editingTrip.destination));
          onDone();
          return;
        }

        const grewArea = preset.radiusMeters > editingTrip.areaRadius;
        const isOnline = (await NetInfo.fetch()).isConnected !== false;

        if (grewArea && isOnline) {
          // Started, not finished: the area keeps learning on its own and the
          // user is told when it is done.
          await startTripAreaDownload({
            destination: editingTrip.destination,
            center: { lat: editingTrip.centerLat, lng: editingTrip.centerLng },
            radiusMeters: preset.radiusMeters,
            cacheAreaId: editingTrip.cacheAreaId,
            expiresAt,
            endDate,
          });
          const preRefreshedAt = Date.now();
          await updateTrip(uid, editingTrip.id, {
            areaRadius: preset.radiusMeters,
            expiresAt,
            preRefreshedAt,
          });
          setEditingTrip({ ...editingTrip, areaRadius: preset.radiusMeters, expiresAt, preRefreshedAt });
          useToastStore.getState().showToast(COPY.tripPlanner.downloadStartedToast(editingTrip.destination));
          onDone();
          return;
        } else if (grewArea) {
          movePhoneExpiry(editingTrip.cacheAreaId, expiresAt);
          await updateTrip(uid, editingTrip.id, { expiresAt });
          setEditingTrip({ ...editingTrip, expiresAt });
        } else {
          movePhoneExpiry(editingTrip.cacheAreaId, expiresAt);
          await updateTrip(uid, editingTrip.id, { areaRadius: preset.radiusMeters, expiresAt });
          setEditingTrip({ ...editingTrip, areaRadius: preset.radiusMeters, expiresAt });
        }
        useToastStore.getState().showToast(COPY.tripPlanner.editRadiusSuccessToast(editingTrip.destination));
        onDone();
      } catch (err) {
        reportHandledError('[useTripPlanner] edit failed', err);
        setError(connectionMessage(err) ?? COPY.tripPlanner.downloadErrorToast);
        setStep(editInitialStep ?? 'radius');
      }
      return;
    }

    if (!destination || !uid) { return; }
    // A ready Cloudflare destination has an R2 object whose exact size is
    // known without downloading it. First tap surfaces that fact; the second
    // tap is the user's explicit approval to transfer it.
    if (exactDownloadBytes == null) {
      const exportBytes = await getCloudflareTripExportSize(destination);
      if (exportBytes != null) {
        setExactDownloadBytes(exportBytes);
        return;
      }
    }
    setStep('downloading');
    setError(null);

    const cacheAreaId = `ta_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const expiresAt = computeTripExpiresAt(endDate);

    // The wait is only for the download to start. Whatever fails here fails
    // before the user has been told anything, so the retry is honest.
    try {
      await startTripAreaDownload({
        destination: destination.name,
        center: { lat: destination.lat, lng: destination.lng },
        radiusMeters: preset.radiusMeters,
        cacheAreaId,
        expiresAt,
        endDate,
      });
    } catch (err) {
      reportHandledError('[useTripPlanner] download could not start', err);
      setError(connectionMessage(err) ?? COPY.tripPlanner.downloadErrorToast);
      setStep('radius');
      return;
    }

    let tripId: string;
    try {
      tripId = await addTrip(uid, {
        destination: destination.name,
        placeRef: destination.placeId,
        centerLat: destination.lat,
        centerLng: destination.lng,
        startDate,
        endDate,
        areaRadius: preset.radiusMeters,
        cacheAreaId,
        expiresAt,
      });
    } catch (err) {
      // The area is already being learned under cacheAreaId; without the
      // trip document nothing would ever surface or clean it up, so it is
      // dropped as soon as it ends.
      cancelTripAreaDownload(cacheAreaId);
      reportHandledError('[useTripPlanner] trip could not be saved', err);
      setError(COPY.tripPlanner.downloadErrorToast);
      setStep('radius');
      return;
    }
    // KAN-602: the next screen says it is learning, so no toast here.
    onDone(tripId);
  }, [
    isEditing, editingTrip, uid, endDate, startDate, preset.radiusMeters,
    editInitialStep, onDone, destination, exactDownloadBytes,
  ]);

  const goBack = useCallback(() => {
    setError(null);
    setStep(prev => {
      if (prev === 'radius') { return 'dates'; }
      if (isEditing && prev === 'dates') { return prev; }
      if (prev === 'dates') { return 'destination'; }
      return prev;
    });
  }, [isEditing]);

  return {
    step,
    query, setQuery, suggestions, searching, selectDestination, destination,
    startDate, endDate, setStartDate, setEndDate, goToRadius, hasDates: !!startDate && !!endDate,
    radiusKey, setRadiusKey: setTripRadiusKey, estimatedBytes, radiusMeters: preset.radiusMeters, exactDownloadBytes,
    confirmDownload, error, goBack,
    isEditing, editInitialStep: editInitialStep ?? null,
  };
}

function radiusPresetForMeters(radiusMeters: number): TripRadiusPreset {
  return TRIP_RADIUS_PRESETS.find(p => p.radiusMeters === radiusMeters)?.key ?? 'town_and_around';
}
