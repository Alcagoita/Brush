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
import { EXIT_ACTION_MARK_DONE } from './src/services/notifications';
import { setTaskDone } from './src/services/firestore';
import { handleHighAccuracyAction } from './src/services/highAccuracy';
import { getAuth } from '@react-native-firebase/auth/lib/modular';

/**
 * Notifee background / quit-state press + action handler (KAN-28 / KAN-119).
 *
 * Fires when the user taps a local proximity notification while the app is
 * backgrounded or fully quit. Reads the `screen` key from the notification
 * data payload written by proximity.ts and navigates there once the
 * NavigationContainer is ready.
 *
 * Also handles the "Yes, brushed ✓" quick-action from the exit prompt
 * (KAN-119) — marks the task done without opening the app.
 *
 * Must be registered before AppRegistry.registerComponent.
 */
notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.ACTION_PRESS) {
    // KAN-521 — "Turn it off" on the high-accuracy notification.
    if (await handleHighAccuracyAction(
      detail.pressAction?.id, detail.notification?.data?.uid, getAuth().currentUser?.uid,
    )) { return; }
    if (detail.pressAction?.id === EXIT_ACTION_MARK_DONE) {
      const taskId = detail.notification?.data?.taskId;
      const uid    = getAuth().currentUser?.uid;
      if (taskId && uid) {
        await setTaskDone(uid, taskId, true).catch(err =>
          console.warn('[index] exit action: failed to mark task done', err, 'taskId:', taskId, 'uid:', uid),
        );
      }
    }
    return;
  }
  if (type === EventType.PRESS) {
    const screen = detail.notification?.data?.screen ?? 'Today';
    navigateTo(screen);
  }
});

/**
 * FCM background / quit-state handler.
 *
 * Must be registered before AppRegistry.registerComponent so it is
 * available immediately when the OS wakes the app to deliver a data message.
 * The handler runs in a headless JS task — no UI is available here.
 */
setBackgroundMessageHandler(getMessaging(), async remoteMessage => {
  console.log('[FCM] Background message received:', remoteMessage.messageId);
  // Extend here to schedule a local notification, update badge count, etc.
});

AppRegistry.registerComponent(appName, () => App);
