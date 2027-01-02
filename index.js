/**
 * @format
 */

import { AppRegistry } from 'react-native';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import notifee, { EventType } from '@notifee/react-native';
import App from './App';
import appConfig from './app.json';

const appName = appConfig.expo.name;
import { navigateTo } from './src/navigation/navigationRef';
import './src/services/backgroundWatchTask';
import { ACTION_MARK_DONE, ACTION_SEEN_IT } from './src/services/notifications';
import { seeFromNotification } from './src/services/notificationSeen';
import { brushFromNotification } from './src/services/notificationBrush';
import { handleNoticePush } from './src/services/friendNotices';
import { handleHighAccuracyAction } from './src/services/highAccuracy';
import { reportHandledError } from './src/services/crashlytics';
import { getAuth } from '@react-native-firebase/auth/lib/modular';

/**
 * Notifee background / quit-state press + action handler (KAN-28 / KAN-119).
 *
 * Fires when the user taps a local proximity notification while the app is
 * backgrounded or fully quit. Reads the `screen` key from the notification
 * data payload written by proximity.ts and navigates there once the
 * NavigationContainer is ready.
 *
 * Also handles "Already done" on a nearby alert (KAN-648) — marks the task
 * done without opening the app.
 *
 * Must be registered before AppRegistry.registerComponent.
 */
notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.ACTION_PRESS) {
    // KAN-521 — "Turn it off" on the high-accuracy notification.
    if (await handleHighAccuracyAction(
      detail.pressAction?.id, detail.notification?.data?.uid, getAuth().currentUser?.uid,
    )) { return; }
    if (detail.pressAction?.id === ACTION_SEEN_IT) {
      await seeFromNotification(getAuth().currentUser?.uid, detail.notification).catch(err =>
        reportHandledError('[index] seen-it action failed', err),
      );
      return;
    }
    if (detail.pressAction?.id === ACTION_MARK_DONE) {
      const { taskId, uid: ownerUid } = detail.notification?.data ?? {};
      const uid = getAuth().currentUser?.uid;
      // Another account may have signed in since the notification was sent.
      if (taskId && uid && (!ownerUid || ownerUid === uid)) {
        await brushFromNotification(uid, taskId, detail.notification?.id).catch(err =>
          reportHandledError('[index] mark-done action failed', err),
        );
      }
    }
    return;
  }
  if (type === EventType.PRESS) {
    const { screen = 'Today', challengeId, taskId } = detail.notification?.data ?? {};
    navigateTo(screen, screen === 'TaskList' ? { taskId } : challengeId ? { challengeId } : undefined);
  }
});

/**
 * FCM background / quit-state handler. Must be registered here, before
 * AppRegistry.registerComponent, so it is there when the OS wakes the app.
 *
 * KAN-650: a friend's invite or task arrives while the app is closed. Shown
 * here, and gone from the mailbox. If it fails, the mailbox still has it.
 */
setBackgroundMessageHandler(getMessaging(), async remoteMessage => {
  await handleNoticePush(remoteMessage.data).catch(err => reportHandledError('[index] friend notice failed', err));
});

AppRegistry.registerComponent(appName, () => App);
