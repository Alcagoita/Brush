/**
 * ownPhotoStore.ts — KAN-650: the user's own picture, the one friends see.
 *
 * `undefined` until the profile is read, or when the user never chose one: then
 * the sign-in account's picture is theirs. `null` once they removed it.
 */
import { create } from 'zustand';

interface OwnPhotoStore {
  uid:      string | null;
  photoURL: string | null | undefined;
  /** Changed on this phone since the app started: newer than anything read. */
  changed:  boolean;
  /** The user's own change, once the server kept it. */
  set:      (uid: string, photoURL: string | null) => void;
  /** What a profile read holds, which may be older than the user's change. */
  seed:     (uid: string, photoURL: string | null | undefined) => void;
}

export const useOwnPhotoStore = create<OwnPhotoStore>(set => ({
  uid: null,
  photoURL: undefined,
  changed: false,
  set: (uid, photoURL) => set({ uid, photoURL, changed: true }),
  seed: (uid, photoURL) => set(now => (now.changed && now.uid === uid ? now : { uid, photoURL, changed: false })),
}));

export function useOwnPhoto(user: { uid: string; photoURL: string | null } | null | undefined): string | null {
  const { uid, photoURL } = useOwnPhotoStore();
  if (!user) { return null; }
  return uid === user.uid && photoURL !== undefined ? photoURL : user.photoURL;
}
