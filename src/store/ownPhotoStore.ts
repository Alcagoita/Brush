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
  set:      (uid: string, photoURL: string | null | undefined) => void;
}

export const useOwnPhotoStore = create<OwnPhotoStore>(set => ({
  uid: null,
  photoURL: undefined,
  set: (uid, photoURL) => set({ uid, photoURL }),
}));

export function useOwnPhoto(user: { uid: string; photoURL: string | null } | null | undefined): string | null {
  const { uid, photoURL } = useOwnPhotoStore();
  if (!user) { return null; }
  return uid === user.uid && photoURL !== undefined ? photoURL : user.photoURL;
}
