/**
 * favouriteCallStore — KAN-620
 *
 * The favourite close by that the Lantern is calling about, shared with Places
 * I know. Today owns the call (useLanternCalls, on the settled search) and
 * publishes it here; Places reads it to mark the row and to offer the same
 * sheet, with no location of its own.
 */
import { create } from 'zustand';
import type { FavouriteNear } from '../services/lanternCalls';

interface FavouriteCallState {
  favourite: FavouriteNear | null;
  /** "Not today": ends the call until tomorrow. */
  dismiss: () => void;
  publish: (favourite: FavouriteNear | null, dismiss: () => void) => void;
}

export const useFavouriteCallStore = create<FavouriteCallState>((set) => ({
  favourite: null,
  dismiss: () => {},
  publish: (favourite, dismiss) => set({ favourite, dismiss }),
}));
