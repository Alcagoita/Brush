/**
 * KAN-609 — the server tells the app when a town is ready; the app does not
 * ask. A phone told a town is building subscribes to that town's topic and
 * gets one silent message. Nothing is shown to the user by the message itself.
 */
import { getMessaging, onMessage, subscribeToTopic, unsubscribeFromTopic } from '@react-native-firebase/messaging';
import { reportHandledError } from './crashlytics';

const topic = (placeId: string) => `town-${placeId}`;

/** Never throws: without the message, the next search picks the town up. */
export function watchTown(placeId: string): void {
  Promise.resolve()
    .then(() => subscribeToTopic(getMessaging(), topic(placeId)))
    .catch(err => reportHandledError('[townReady] subscribe failed', err));
}

export function stopWatchingTown(placeId: string): void {
  Promise.resolve()
    .then(() => unsubscribeFromTopic(getMessaging(), topic(placeId)))
    .catch(err => reportHandledError('[townReady] unsubscribe failed', err));
}

/** Calls `ready` when a town message arrives while the app is open. Returns the unsubscribe. */
export function onTownReady(ready: () => void): () => void {
  return onMessage(getMessaging(), message => {
    if (message.data?.type === 'town-ready') { ready(); }
  });
}
