/**
 * WearNotificationModule.ts — JS bridge for WearNotificationModule.kt (KAN-36).
 *
 * Forwards proximity alerts from the phone notification to the paired Wear OS
 * watch via MessageClient. Android-only — no-ops gracefully on iOS.
 */

import { NativeModules, Platform } from 'react-native';
import { reportHandledError } from '../services/crashlytics';

export interface WearNotificationModuleInterface {
  /**
   * Send a proximity alert to all connected Wear OS nodes.
   * Fire-and-forget — no return value.
   *
   * @param title     Task title (used as the watch notification title).
   * @param placeName Name of the nearby place.
   * @param distance  Human-readable distance string (e.g. "75m").
   */
  sendProximityAlert(title: string, placeName: string, distance: string): void;
}

const { WearNotificationModule } = NativeModules;

if (Platform.OS === 'android' && !WearNotificationModule) {
  // Is WearNotificationPackage registered in MainApplication, and the app rebuilt?
  reportHandledError('[WearNotificationModule] native module not found', new Error('missing'));
}

export default WearNotificationModule as WearNotificationModuleInterface | null;
