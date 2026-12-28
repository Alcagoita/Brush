/**
 * highAccuracyNotification — KAN-521. The sticky "I'm looking more closely"
 * notification, shown for as long as the high-accuracy window is open.
 *
 * It is a status, not an alert: its own LOW channel, silent, no heads-up.
 * Android removes it by itself at the end (`timeoutAfter`), which keeps it
 * honest when no code is running. Android 14+ lets the user swipe it away, so
 * it is posted again when the app comes back with the window still open. iOS
 * has no sticky notification: one is posted and cancelled at the end.
 *
 * KAN-637 — while the location service runs, this one is not posted: the
 * service's notification says the window is open.
 *
 * A phone that refuses notifications changes nothing: no prompt from here, and
 * Today's header mark still says the window is open. Nothing here throws.
 */

import notifee, { AndroidImportance } from '@notifee/react-native';
import { COPY } from '../constants/copy';
import { formatClockTime } from '../utils/date';
import { reportHandledError } from './crashlytics';

export const CHANNEL_HIGH_ACCURACY = 'high-accuracy';
export const NOTIF_ID_HIGH_ACCURACY = 'high-accuracy';
export const HIGH_ACCURACY_ACTION_OFF = 'high-accuracy-off';
/** iOS notification category carrying the button; registered in notifications.ts. */
export const HIGH_ACCURACY_CATEGORY = 'high_accuracy';

/**
 * Post, or update in place, the notification for a window ending at `until`.
 * `isCurrent` says whether that window is still the open one: asked after the
 * channel exists and before posting, and again after posting, so a window that
 * closed or was replaced meanwhile leaves no notification behind.
 */
export async function showHighAccuracyNotification(
  uid: string,
  until: number,
  isCurrent: () => boolean = () => true,
  now = Date.now(),
): Promise<void> {
  const remainingMs = until - now;
  if (remainingMs <= 0) { return; }
  try {
    await notifee.createChannel({
      id:         CHANNEL_HIGH_ACCURACY,
      name:       COPY.highAccuracy.channelName,
      importance: AndroidImportance.LOW,
      vibration:  false,
      badge:      false,
    });
    if (!isCurrent()) { return; }
    await notifee.displayNotification({
      id:    NOTIF_ID_HIGH_ACCURACY,
      title: COPY.highAccuracy.notificationTitle,
      body:  COPY.highAccuracy.notificationBody(formatClockTime(until)),
      data:  { screen: 'Profile', uid },
      android: {
        channelId:     CHANNEL_HIGH_ACCURACY,
        ongoing:       true,
        autoCancel:    false,
        onlyAlertOnce: true,
        showTimestamp: false,
        timeoutAfter:  remainingMs,
        pressAction:   { id: 'default' },
        actions: [{ title: COPY.highAccuracy.turnOff, pressAction: { id: HIGH_ACCURACY_ACTION_OFF } }],
      },
      // In the list and its button, but no banner, sound or badge on top of the app.
      ios: {
        categoryId: HIGH_ACCURACY_CATEGORY,
        foregroundPresentationOptions: { banner: false, list: true, sound: false, badge: false },
      },
    });
    if (!isCurrent()) { await notifee.cancelNotification(NOTIF_ID_HIGH_ACCURACY); }
  } catch (err) {
    reportHandledError('[highAccuracyNotification] show failed', err);
  }
}

export async function cancelHighAccuracyNotification(): Promise<void> {
  try {
    await notifee.cancelNotification(NOTIF_ID_HIGH_ACCURACY);
  } catch (err) {
    reportHandledError('[highAccuracyNotification] cancel failed', err);
  }
}

/** Whether it is in the shade now. A phone that can't say counts as "yes", so nothing is re-posted blindly. */
export async function isHighAccuracyNotificationShown(): Promise<boolean> {
  try {
    const shown = await notifee.getDisplayedNotifications();
    return shown.some(item => item.notification.id === NOTIF_ID_HIGH_ACCURACY);
  } catch (err) {
    reportHandledError('[highAccuracyNotification] check failed', err);
    return true;
  }
}
