/**
 * useNotificationRow — KAN-656: Today's quiet row "Shall I tell you when you're
 * near?". Android 13+ sends nothing until the user has been asked, and this is
 * where Brush asks.
 *
 * Never on the first day, and only when a yes would bring something: location
 * is allowed, Nearby nudges are on and an open task has a place. A no, to the
 * row or to the phone's own question, is for good (owner, 2026-12-24); after it
 * the way back is Settings, Notifications, and the small mark on the greeting
 * line (`off`) that opens it. The mark asks nothing, and never shows while the
 * row can still come.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { getNotificationRowDeclined, setNotificationRowDeclined } from '../services/firestore';
import { notificationsRefused, turnOnNotifications } from '../services/notifications';
import { isNotifNearbyEnabled } from '../services/proximity';
import { askMustWait, noteAskAnswered } from '../services/todayAsks';
import type { FirstSessionState } from './useTodayScreen/useFirstSessionGate';
import { useNotificationsAllowed } from './useNotificationsAllowed';
import { reportHandledError } from '../services/crashlytics';

export interface NotificationRow {
  accept: () => void;
  decline: () => void;
}

export function useNotificationRow({ uid, firstSession, today, locationAllowed, hasPlaceTask }: {
  uid: string | undefined;
  firstSession: FirstSessionState;
  today: string;
  locationAllowed: boolean;
  /** An open task with a place. */
  hasPlaceTask: boolean;
}): { row: NotificationRow | null; off: boolean } {
  const { allowed, refused } = useNotificationsAllowed();
  // On the phone, so a no holds whatever happens to the save, and on the account
  // for the next phone. Null until the account has answered: no row before that.
  const key = `notificationRowDeclined:${uid ?? ''}`;
  const [declined, setDeclined] = useState<boolean | null>(() => (readPrompt(key, false) ? true : null));

  useEffect(() => {
    if (!uid || allowed !== false || declined != null) { return; }
    let cancelled = false;
    getNotificationRowDeclined(uid)
      .then(saidNoBefore => {
        if (cancelled) { return; }
        if (saidNoBefore) { writePrompt(key, true); }
        setDeclined(saidNoBefore);
      })
      .catch(err => reportHandledError('[useNotificationRow] read failed', err));
    return () => { cancelled = true; };
  }, [uid, allowed, declined, key]);

  const decline = useCallback(() => {
    noteAskAnswered(uid, 'notifications');
    setDeclined(true);
    writePrompt(key, true);
    if (uid) {
      setNotificationRowDeclined(uid).catch(err => reportHandledError('[useNotificationRow] save failed', err));
    }
  }, [uid, key]);

  const accept = useCallback(() => {
    noteAskAnswered(uid, 'notifications');
    turnOnNotifications()
      .then(on => {
        if (!on && notificationsRefused()) { decline(); }
      })
      .catch(err => reportHandledError('[useNotificationRow] turning on failed', err));
  }, [uid, decline]);

  const { known, firstDay } = firstSession;
  const pastFirstDay = known && firstDay != null && firstDay < today;
  const off = allowed === false && (refused || declined === true);
  const show = Platform.OS === 'android' && !!uid && allowed === false && !refused && declined === false
    && locationAllowed && hasPlaceTask && pastFirstDay && isNotifNearbyEnabled()
    && !askMustWait(uid, 'notifications', today);

  return useMemo(() => ({ row: show ? { accept, decline } : null, off }), [show, off, accept, decline]);
}
