/**
 * useFirstSessionGate — KAN-245
 *
 * "Never during the first session (let the user learn the core first)."
 * On mount, checks the user doc's `firstSessionSeenAt`. If unset, this IS
 * that first session — returns true and stamps the field so every session
 * after this one returns false. A dedicated one-shot fetch (not folded into
 * useTodayScreenData's boot/fetch dual-path) — small, decoupled, and this
 * flag only needs to be read/written once per user, ever.
 *
 * KAN-508 — useFirstSessionState gives the same one read with whether it has
 * answered yet and the user doc it read, so the Lantern's first-days hint
 * counts on the same answer instead of racing the stamp with a read of its own.
 */

import { useEffect, useState } from 'react';
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import { getUser, upsertUser, serverTimestamp } from '../../services/firestore';
import type { User } from '../../types';
import { localDateISO, todayISO } from '../../utils/date';
import { reportHandledError } from '../../services/crashlytics';

export interface FirstSessionState {
  /** The read answered. False while it is pending, and for good if it failed. */
  known: boolean;
  isFirstSession: boolean;
  /** The user doc as read on this mount, or null. */
  user: User | null;
  /** The local day of the first session: today, while it is that session. */
  firstDay?: string;
}

const UNKNOWN: FirstSessionState = { known: false, isFirstSession: false, user: null };

export function useFirstSessionState(uid: string | undefined): FirstSessionState {
  const [state, setState] = useState<FirstSessionState>(UNKNOWN);

  useEffect(() => {
    if (!uid) { return; }
    let cancelled = false;

    getUser(uid)
      .then(user => {
        if (cancelled) { return; }
        const isFirstSession = !user?.firstSessionSeenAt;
        setState({
          known: true,
          isFirstSession,
          user: user ?? null,
          firstDay: user?.firstSessionSeenAt ? localDateISO(user.firstSessionSeenAt.toDate()) : todayISO(),
        });
        if (isFirstSession) {
          // serverTimestamp() returns a FieldValue, not a real Timestamp —
          // upsertUser's plain User-shaped param type doesn't know Firestore
          // resolves it server-side on write, same gap every other
          // serverTimestamp() caller in this codebase works around.
          upsertUser(uid, {
            firstSessionSeenAt: serverTimestamp() as unknown as FirebaseFirestoreTypes.Timestamp,
          }).catch(err => reportHandledError('[useFirstSessionGate] save failed', err));
        }
      })
      .catch(() => {
        // Fails closed to "not first session" — a transient read error
        // shouldn't permanently block suggestions from ever appearing.
      });

    return () => { cancelled = true; };
  }, [uid]);

  return state;
}

export function useFirstSessionGate(uid: string | undefined): boolean {
  return useFirstSessionState(uid).isFirstSession;
}
