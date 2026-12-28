/**
 * useFCM — Request notification permission, persist the device token to
 * Firestore, and refresh it automatically when FCM rotates the token.
 *
 * Call this hook once in App.tsx after the user is authenticated.
 * Pass `null` when nobody is signed in, and `undefined` while that is unknown.
 */

import { useEffect, useRef } from 'react';
import {
  getMessaging,
  requestPermission,
  getToken,
  deleteToken,
  onTokenRefresh,
  AuthorizationStatus,
} from '@react-native-firebase/messaging';
import {
  getFirestore,
  doc,
  setDoc,
  serverTimestamp,
} from '@react-native-firebase/firestore';
import { reportHandledError } from '../services/crashlytics';
import { getCopyLanguage, type SupportedLanguage } from '../constants/copy';

async function saveToken(userId: string, token: string): Promise<void> {
  await setDoc(
    doc(getFirestore(), 'users', userId, 'tokens', token),
    // The server writes a friend's notice in this language (KAN-650).
    { createdAt: serverTimestamp(), lang: getCopyLanguage() },
  );
  console.log('[FCM] Token saved to Firestore');
}

/**
 * KAN-650: a token belongs to one account. With nobody signed in it is deleted,
 * so a friend's notice for the last account never reaches this phone. False
 * when that did not work (offline): the next sign-in or start tries again.
 */
const forgetToken = () => deleteToken(getMessaging()).then(() => true, () => false);

export function useFCM(userId: string | null | undefined, language?: SupportedLanguage): void {
  const saved = useRef<{ uid: string; token: string } | null>(null);
  const forgotten = useRef<Promise<boolean>>(Promise.resolve(true));

  useEffect(() => {
    if (userId === undefined) { return; }
    if (userId === null) {
      saved.current = null;
      forgotten.current = forgetToken();
      return;
    }
    // Capture the narrowed non-null value so TypeScript retains the `string`
    // type inside the async closure (outer variables are re-readable by TS).
    const uid: string = userId;

    let current = true;
    let unsubscribeRefresh: (() => void) | undefined;

    async function setup() {
      const messaging = getMessaging();

      // 1. Request permission (iOS prompts; Android ≥ 13 also prompts)
      const authStatus = await requestPermission(messaging);
      const granted =
        authStatus === AuthorizationStatus.AUTHORIZED ||
        authStatus === AuthorizationStatus.PROVISIONAL;

      if (!granted) {
        console.log('[FCM] Permission denied — status:', authStatus);
        return;
      }

      // 2. Get current token and persist it, never the last account's
      if (!(await forgotten.current)) {
        await deleteToken(messaging);
        forgotten.current = Promise.resolve(true);
      }
      const token = await getToken(messaging);
      if (!current) { return; }
      await saveToken(uid, token);
      saved.current = { uid, token };

      // 3. Listen for token rotations and persist the new token
      unsubscribeRefresh = onTokenRefresh(messaging, newToken => {
        saved.current = { uid, token: newToken };
        saveToken(uid, newToken).catch(err =>
          reportHandledError('[FCM] Token refresh save failed', err),
        );
      });
    }

    setup().catch(err => reportHandledError('[FCM] Setup failed', err));

    return () => {
      current = false;
      unsubscribeRefresh?.();
    };
  }, [userId]);

  // Another language chosen: the saved token learns it, without asking again.
  useEffect(() => {
    if (!userId || saved.current?.uid !== userId) { return; }
    saveToken(userId, saved.current.token).catch(err => reportHandledError('[FCM] Language save failed', err));
  }, [language, userId]);
}
