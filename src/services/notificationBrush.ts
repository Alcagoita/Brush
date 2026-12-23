/**
 * notificationBrush.ts — a task marked done from a notification (KAN-648).
 *
 * It is brushed the same way as in the app, with no place: the user did it
 * somewhere Brush can't know.
 */

import notifee from '@notifee/react-native';
import { brushTask } from './brushTask';
import { getTask } from './firestore';
import { tellBrushedFromNotification } from './brushSignal';

export async function brushFromNotification(uid: string, taskId: string, notificationId?: string): Promise<void> {
  if (notificationId) { notifee.cancelNotification(notificationId).catch(() => {}); }
  // Offline and not held: brush it anyway, the server scores it from its own copy.
  const task = await getTask(uid, taskId).catch(() => undefined);
  if (task === null || task?.done) { return; }
  const { synced } = await brushTask(uid, taskId, true, { task });
  tellBrushedFromNotification(taskId);
  synced.catch(err => console.warn('[notificationBrush] the server refused the brush', err));
}
