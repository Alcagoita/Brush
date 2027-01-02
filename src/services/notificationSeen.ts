/**
 * notificationSeen.ts — KAN-708: "Seen it" on the alert of a place to visit.
 *
 * It marks the place the alert named, even if the user has walked on since. The
 * task stays open, and the next place close by takes the alert's room.
 */

import notifee, { type Notification } from '@notifee/react-native';
import { isAsYouGo } from './asYouGo';
import { reportHandledError } from './crashlytics';
import { getSavedTask } from './firestore';
import { nextUnseenPlace, tellNextUnseen } from './proximity';
import { markSeen, sayMarked } from './seenMarks';

/** `onScreen`: the app is open, so what was marked is said there, with Undo. */
export async function seeFromNotification(uid: string | undefined, notification: Notification | undefined, onScreen = false): Promise<void> {
  const { uid: owner, taskId, poi, placeId, name, shown, lat, lng } = (notification?.data ?? {}) as Record<string, string | undefined>;
  // Another account may have signed in since it was sent.
  if (!uid || owner !== uid || !taskId || !placeId || !name) { return; }
  // Gone before the mark: the next place's alert has the same id and must not be taken down.
  if (notification?.id) {
    await notifee.cancelNotification(notification.id).catch(err => reportHandledError('[notificationSeen] cancel failed', err));
  }
  // The phone's copy only: a slow network must not hold the mark.
  const task = await getSavedTask(uid, taskId);
  if (!task || task.done || !isAsYouGo(task) || task.poi !== poi) { return; }
  const seen = markSeen(uid, task, { placeId, name, lat: Number(lat), lng: Number(lng) }, shown || name);
  if (seen && onScreen) { sayMarked(uid, task, seen, nextUnseenPlace(task)); }
  tellNextUnseen(uid, task);
}
