/**
 * useHomeAddress — KAN-247.
 *
 * State/logic for Settings' "Home" flow: address search (on submit, mirrors
 * useTripPlanner's destination step) → resolve → save. No JSX —
 * independently testable, matching the rest of this codebase's screen/hook
 * split.
 */
import { usePlaceSearch, type SearchStatus } from './usePlaceSearch';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { searchAddressAutocomplete } from '../services/maps';
import type { PlaceAutocompleteSuggestion } from '../services/maps';
import { getUser, setHome, clearHome } from '../services/firestore';
import { getCurrentPositionIfPermitted } from '../services/geolocation';
import { turnOnLocation } from '../services/locationAccess';
import { setHomeLocation } from '../services/home';
import type { HomeLocation } from '../services/home';
import { forgetHomeArea, refreshHomeArea } from '../services/homeArea';
import { COPY } from '../constants/copy';
import { reportHandledError } from '../services/crashlytics';

export interface HomeAddressState {
  loading: boolean;
  home: HomeLocation | null;
  query: string;
  setQuery: (q: string) => void;
  suggestions: PlaceAutocompleteSuggestion[];
  searching: boolean;
  submitSearch: () => Promise<void>;
  searchStatus: SearchStatus;
  /** Resolves true on a successful save — callers should only leave search mode then, so saving/error stay visible on failure. */
  saveHere: () => Promise<boolean>;
  selectSuggestion: (s: PlaceAutocompleteSuggestion) => Promise<boolean>;
  saving: boolean;
  error: string | null;
  clear: () => Promise<void>;
}

export function useHomeAddress(): HomeAddressState {
  const uid = getAuth().currentUser?.uid ?? '';

  const [loading, setLoading]         = useState(true);
  const [home, setHomeState]          = useState<HomeLocation | null>(null);
  const { query, setQuery, suggestions, searching, submitSearch, searchStatus } = usePlaceSearch(searchAddressAutocomplete);
  const [saving, setSaving]           = useState(false);
  const [error, setError]             = useState<string | null>(null);

  useEffect(() => {
    if (!uid) { setLoading(false); return; }
    getUser(uid)
      .then(u => setHomeState(u?.home ?? null))
      .catch(err => reportHandledError('[useHomeAddress] getUser failed', err))
      .finally(() => setLoading(false));
  }, [uid]);

  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const selectSuggestion = useCallback(async (suggestion?: PlaceAutocompleteSuggestion) => {
    if (!uid || saving) { return false; }
    setQuery(suggestion?.name ?? '');
    setSaving(true);
    setError(null);
    try {
      let next: HomeLocation;
      if (suggestion) {
        if (suggestion.lat == null || suggestion.lng == null) {
          setError(COPY.home.saveErrorToast);
          return false;
        }
        const address = [suggestion.name, suggestion.address].filter(Boolean).join(', ');
        next = { address, lat: suggestion.lat, lng: suggestion.lng };
      } else {
        const here = await turnOnLocation() ? await getCurrentPositionIfPermitted() : null;
        if (!active.current) { return false; }
        if (!here || !Number.isFinite(here.lat) || !Number.isFinite(here.lng)) {
          setError(COPY.home.locationError);
          return false;
        }
        next = { address: COPY.home.savedHere, lat: here.lat, lng: here.lng };
      }
      await setHome(uid, next);
      setHomeState(next);
      setHomeLocation(next);
      // Not awaited: the address is saved either way, and the next start tries again.
      refreshHomeArea(next, true).catch(err => reportHandledError('[useHomeAddress] home places failed', err));
      return true;
    } catch {
      // A save error may contain a private address. Show only the local message.
      setError(COPY.home.saveErrorToast);
      return false;
    } finally {
      setSaving(false);
    }
  }, [uid, saving, setQuery]);

  const clear = useCallback(async () => {
    if (!uid) { return; }
    setSaving(true);
    setError(null);
    try {
      await clearHome(uid);
      setHomeState(null);
      setHomeLocation(null);
      forgetHomeArea().catch(err => reportHandledError('[useHomeAddress] forgetting home area failed', err));
      setQuery('');
    } catch (err) {
      reportHandledError('[useHomeAddress] clear failed', err);
      setError(COPY.home.clearErrorToast);
    } finally {
      setSaving(false);
    }
  }, [uid, setQuery]);

  return { loading, home, query, setQuery, suggestions, searching, submitSearch, searchStatus, saveHere: () => selectSuggestion(), selectSuggestion, saving, error, clear };
}
