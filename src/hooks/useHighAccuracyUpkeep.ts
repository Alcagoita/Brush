/**
 * useHighAccuracyUpkeep — KAN-521. Looks after an open high-accuracy window
 * while the app is running. Mounted on Today, which stays mounted under every
 * other screen.
 *
 * - On return to the app: closes a window that ended, restores a swiped-away
 *   notification.
 * - When the battery turns low, or the phone starts saving it, with the window
 *   open: asks once whether to keep it on (owner, 2026-12-01).
 */

import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';
import { COPY } from '../constants/copy';
import { isBatteryLow, onPowerChange, subscribeBatterySaver } from '../services/battery';
import {
  checkHighAccuracyOnForeground,
  closeHighAccuracyWindow,
  getHighAccuracyUntil,
  isBatteryAnswered,
  markBatteryAnswered,
  useHighAccuracyUntil,
} from '../services/highAccuracy';

async function askIfBatteryTurnedLow(uid: string): Promise<void> {
  const until = getHighAccuracyUntil();
  // A pop-up raised while the app is away would be lost; foreground asks again.
  if (until == null || isBatteryAnswered() || AppState.currentState !== 'active') { return; }
  if (!(await isBatteryLow())) { return; }
  // Re-read: the window may have changed, another check asked, or the app left
  // the screen while reading. Left unanswered, the next return to the app asks.
  if (getHighAccuracyUntil() !== until || isBatteryAnswered() || AppState.currentState !== 'active') { return; }
  markBatteryAnswered();
  Alert.alert(
    COPY.highAccuracy.batteryTitle,
    COPY.highAccuracy.batteryKeepBody,
    [
      { text: COPY.highAccuracy.turnOff, onPress: () => closeHighAccuracyWindow(uid) },
      { text: COPY.highAccuracy.keepOn },
    ],
  );
}

export function useHighAccuracyUpkeep(uid: string | undefined): void {
  const open = useHighAccuracyUntil() != null;

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next !== 'active') { return; }
      void checkHighAccuracyOnForeground().then(() => { if (uid) { return askIfBatteryTurnedLow(uid); } });
    });
    return () => sub.remove();
  }, [uid]);

  // Watch the battery only while there is something to ask about.
  useEffect(() => {
    if (!uid || !open) { return; }
    const check = () => { void askIfBatteryTurnedLow(uid); };
    const stopPower = onPowerChange(check);
    const stopSaver = subscribeBatterySaver(check);
    check();
    return () => { stopPower(); stopSaver(); };
  }, [uid, open]);
}
