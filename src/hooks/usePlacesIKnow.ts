/**
 * usePlacesIKnow — KAN-234
 *
 * "Places I know" list: the always-on habitat area + every downloaded
 * trip, each refreshable/deletable. No JSX — independently testable.
 */

import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { getTrips, deleteTrip as deleteTripDoc } from '../services/firestore';
import { estimateHabitatAreaSizeBytes, deleteTripAreaPlaces } from '../services/habitatCache';
import { retryTripAreaDownload } from '../services/tripAreaLearning';
import type { Trip } from '../types';
import { reportHandledError } from '../services/crashlytics';

export interface PlacesIKnowState {
  loading: boolean;
  habitatSizeBytes: number;
  trips: Trip[];
  refresh: () => Promise<void>;
  refreshingTripId: string | null;
  refreshTrip: (trip: Trip) => Promise<void>;
  deleteTrip: (trip: Trip) => Promise<void>;
}

export function usePlacesIKnow(): PlacesIKnowState {
  const uid = getAuth().currentUser?.uid ?? '';

  const [loading, setLoading] = useState(true);
  const [habitatSizeBytes, setHabitatSizeBytes] = useState(0);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [refreshingTripId, setRefreshingTripId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!uid) { setLoading(false); return; }
    try {
      const fetchedTrips = await getTrips(uid);
      // Trip docs outlive their downloaded data (SplashScreen's
      // deleteExpiredTripPlaces purges only the on-device place cache, never
      // the doc — CalendarScreen still reads the full list for its
      // underline/"used to know" label). Here, an expired trip has nothing
      // left to refresh or delete, so it's dropped from this screen's list.
      const now = Date.now();
      setTrips(fetchedTrips.filter(t => t.expiresAt > now));
      setHabitatSizeBytes(estimateHabitatAreaSizeBytes());
    } catch (err) {
      reportHandledError('[usePlacesIKnow] refresh failed', err);
    } finally {
      setLoading(false);
    }
  }, [uid]);

  // On focus, not on mount: the trip screens come back to this one.
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const refreshTrip = useCallback(async (trip: Trip) => {
    if (!uid) { return; }
    setRefreshingTripId(trip.id);
    try {
      await retryTripAreaDownload(uid, trip);
      await refresh();
    } catch (err) {
      reportHandledError('[usePlacesIKnow] refreshTrip failed', err);
    } finally {
      setRefreshingTripId(null);
    }
  }, [uid, refresh]);

  const deleteTrip = useCallback(async (trip: Trip) => {
    if (!uid) { return; }
    // KAN-582: off the list and the phone first; the trip's own delete follows.
    setTrips(prev => prev.filter(t => t.id !== trip.id));
    deleteTripAreaPlaces(trip.cacheAreaId);
    try {
      await deleteTripDoc(uid, trip.id);
    } catch (err) {
      reportHandledError('[usePlacesIKnow] deleteTrip failed', err);
    }
  }, [uid]);

  return { loading, habitatSizeBytes, trips, refresh, refreshingTripId, refreshTrip, deleteTrip };
}
