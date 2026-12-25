/**
 * notificationBrush.ts — a task marked done from a notification (KAN-648).
 *
 * It is brushed the same way as in the app, with no place: the user did it
 * somewhere Brush can't know.
 */

import notifee from '@notifee/react-native';
import { brushTask } from './brushTask';
import { getSavedTask } from './firestore';
import { tellBrushedFromNotification } from './brushSignal';
import { reportHandledError } from './crashlytics';

/** A closed app lives only as long as its handler: give the brush this long to
 *  reach the server. Offline, it goes the next time the app runs. */
const SYNC_WAIT_MS = 15_000;

export async function brushFromNotification(uid: string, taskId: string, notificationId?: string): Promise<void> {
  if (notificationId) { notifee.cancelNotification(notificationId).catch(err => reportHandledError('[notificationBrush] cancel failed', err)); }
  // The phone's copy only: a slow network must not hold the brush. Not held:
  // brush it anyway.
  const task = await getSavedTask(uid, taskId).catch(() => undefined);
  if (task === null) { return; }
  // Done elsewhere already: nothing to write, but the screens may not know.
  if (task?.done) { tellBrushedFromNotification(taskId); return; }
  const { synced } = await brushTask(uid, taskId, true, { task });
  tellBrushedFromNotification(taskId);
  const answered = synced.catch(err => reportHandledError('[notificationBrush] the server refused the brush', err));
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([answered, new Promise<void>(resolve => { timer = setTimeout(resolve, SYNC_WAIT_MS); })]);
  clearTimeout(timer);
}
