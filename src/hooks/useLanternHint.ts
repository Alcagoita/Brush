/**
 * useLanternHint — KAN-508: "Tap the light for your places and trips."
 *
 * Never in the first session (useFirstSessionState). After it, shown on the
 * next LANTERN_HINT_OPENS opens of Today in which the Lantern resolves to a
 * place, or until the first tap on the light, whichever comes first. Then
 * never again for that user. Both live on the user doc, so they survive a
 * reinstall like firstSessionSeenAt. One write per open at most, and one on
 * the first tap.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { upsertUser } from '../services/firestore';
import type { FirstSessionState } from './useTodayScreen/useFirstSessionGate';
import { reportHandledError } from '../services/crashlytics';

export const LANTERN_HINT_OPENS = 5;

/** Whether an open with these counts shows the hint. Pure. */
export function lanternHintOwed(opensSoFar: number, tapped: boolean): boolean {
  return !tapped && opensSoFar < LANTERN_HINT_OPENS;
}

export function useLanternHint(
  uid: string | undefined,
  firstSession: FirstSessionState,
  /** The Lantern is in home, outside, mall or trip. */
  resolved: boolean,
): { show: boolean; onLanternTap: () => void } {
  const [show, setShow] = useState(false);
  const counted = useRef(false);
  const tapped = useRef(false);
  const { known, isFirstSession, user } = firstSession;

  // Once per mount: the first time the light resolves on this open.
  useEffect(() => {
    if (!uid || !known || isFirstSession || !resolved || counted.current) { return; }
    counted.current = true;
    const opens = user?.lanternHintOpens ?? 0;
    if (!lanternHintOwed(opens, tapped.current || user?.lanternTapped === true)) { return; }
    setShow(true);
    upsertUser(uid, { lanternHintOpens: opens + 1 }).catch(err => reportHandledError('[useLanternHint] save failed', err));
  }, [uid, known, isFirstSession, resolved, user]);

  const onLanternTap = useCallback(() => {
    setShow(false);
    if (!uid || tapped.current || user?.lanternTapped === true) { return; }
    tapped.current = true;
    upsertUser(uid, { lanternTapped: true }).catch(err => reportHandledError('[useLanternHint] save failed', err));
  }, [uid, user]);

  return { show, onLanternTap };
}
