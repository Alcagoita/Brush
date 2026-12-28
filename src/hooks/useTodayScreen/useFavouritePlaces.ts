/**
 * useFavouritePlaces — the user's picked favourites for Today (KAN-304, KAN-627).
 *
 * One-shot fetch, not a listener. Today reads it on mount and again when a
 * favourite is starred or forgotten on the Places screen.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { getTaughtPlaces } from '../../services/firestore';
import { markPlacesDirty } from '../../services/taskMutationSignal';
import type { TaughtPlace } from '../../services/firestore/taughtPlaces';
import { reportHandledError } from '../../services/crashlytics';

export interface FavouritePlacesState {
  favourites: TaughtPlace[];
  /** False until the read for this user has answered. */
  loaded: boolean;
  refresh: () => Promise<void>;
}

const NOT_LOADED: { favourites: TaughtPlace[]; loaded: boolean } = { favourites: [], loaded: false };

export function useFavouritePlaces(uid: string | undefined): FavouritePlacesState {
  const [state, setState] = useState(NOT_LOADED);
  // Only the newest read may write: a slow one never replaces a later answer,
  // nor another account's.
  const requestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!uid) {
      setState(NOT_LOADED);
      return;
    }
    try {
      const favourites = await getTaughtPlaces(uid);
      if (requestId !== requestIdRef.current) { return; }
      setState({ favourites, loaded: true });
    } catch (err) {
      if (requestId === requestIdRef.current) {
        reportHandledError('[useFavouritePlaces] refresh failed', err);
        markPlacesDirty(); // Today reads them again when it next regains focus
      }
    }
  }, [uid]);

  useEffect(() => {
    requestIdRef.current += 1; // discard anything still in flight for the previous uid
    setState(NOT_LOADED);
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}
