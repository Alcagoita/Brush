import { useEffect, useState } from 'react';
import '@react-native-firebase/auth'; // ensures native module registration
import { getAuth, onAuthStateChanged } from '@react-native-firebase/auth/lib/modular';
import type { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { setWatchOwner } from '../services/wearSync';
import { setLearnedKeywordOwner } from '../services/poiInference';
import { reportHandledError, setCrashlyticsUser } from '../services/crashlytics';

/** KAN-583: the longest the first screen waits for a fresh sign-in token. */
export const TOKEN_WAIT_MS = 1_500;

export function useAuth() {
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // A newer auth event, or unmounting, makes an older pending one stale.
    let generation = 0;
    let disposed = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const unsubscribe = onAuthStateChanged(getAuth(), async newUser => {
      if (disposed) { return; }
      // Drop the previous account's suggestions before waiting for a token.
      setWatchOwner(newUser?.uid ?? null);
      setLearnedKeywordOwner(newUser?.uid ?? null);
      const mine = ++generation;
      // Await the ID token before clearing `loading` so the Firestore SDK has
      // the auth token in its cache by the time any subscription fires.
      // Without this, every subscription on cold-start races the token and
      // produces a PERMISSION_DENIED warning on its first attempt.
      // KAN-583: an expired token is refreshed over the network, which offline
      // or on a dead connection can take long. Wait at most TOKEN_WAIT_MS: the
      // phone's copy needs no token, and Firestore waits for it on its own.
      if (newUser) {
        const token = newUser.getIdToken().catch(err => { reportHandledError('[useAuth] getIdToken failed', err); });
        let timer: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([token, new Promise<void>(resolve => {
          timer = setTimeout(resolve, TOKEN_WAIT_MS);
          timers.add(timer);
        })]);
        if (timer) { clearTimeout(timer); timers.delete(timer); }
      }
      if (disposed || mine !== generation) { return; }

      setCrashlyticsUser(newUser?.uid ?? null);
      setUser(newUser);
      setLoading(false);
    });
    return () => {
      disposed = true;
      timers.forEach(clearTimeout);
      unsubscribe();
    };
  }, []);

  return { user, loading };
}
