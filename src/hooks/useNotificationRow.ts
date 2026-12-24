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

import { useCallback, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { upsertUser } from '../services/firestore';
import { notificationsRefused, turnOnNotifications } from '../services/notifications';
import { isNotifNearbyEnabled } from '../services/proximity';
import { localDateISO } from '../utils/date';
import type { FirstSessionState } from './useTodayScreen/useFirstSessionGate';
import { useNotificationsAllowed } from './useNotificationsAllowed';

export interface NotificationRow {
  accept: () => void;
  decline: () => void;
}

/** Whether today is a later day than the first one the user opened Today on. */
function pastFirstDay({ known, isFirstSession, user }: FirstSessionState, today: string): boolean {
  if (!known || isFirstSession || !user?.firstSessionSeenAt) { return false; }
  return localDateISO(user.firstSessionSeenAt.toDate()) < today;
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
  const [declinedNow, setDeclinedNow] = useState(false);

  const decline = useCallback(() => {
    setDeclinedNow(true);
    if (uid) { upsertUser(uid, { notificationRowDeclined: true }).catch(() => {}); }
  }, [uid]);

  const accept = useCallback(() => {
    turnOnNotifications()
      .then(on => {
        if (!on && notificationsRefused()) { decline(); }
      })
      .catch(err => console.warn('[useNotificationRow] turning on failed', err));
  }, [decline]);

  const saidNo = refused || declinedNow || firstSession.user?.notificationRowDeclined === true;
  const off = allowed === false && saidNo;
  const show = Platform.OS === 'android' && !!uid && allowed === false && !saidNo && locationAllowed && hasPlaceTask
    && pastFirstDay(firstSession, today) && isNotifNearbyEnabled();

  return useMemo(() => ({ row: show ? { accept, decline } : null, off }), [show, off, accept, decline]);
}
