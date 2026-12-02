/**
 * useHighAccuracyToggle — KAN-515 / KAN-521
 *
 * Profile's "Lots of shops close together?" switch. On opens the one-hour
 * high-accuracy window; off closes it. This is the ONLY place that opens it:
 * the app never does, and never asks the user to (owner, 2026-11-14).
 *
 * With the battery low or the phone saving it, the user is told first and
 * decides (owner, 2026-12-01).
 */

import { useCallback, useRef } from 'react';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { COPY } from '../constants/copy';
import { isBatteryLow } from '../services/battery';
import { showDialog } from '../services/dialog';
import {
  closeHighAccuracyWindow,
  openHighAccuracyWindow,
  useHighAccuracyUntil,
} from '../services/highAccuracy';

export interface HighAccuracyToggleState {
  enabled: boolean;
  /** When the open window ends; null when none is open. */
  until: number | null;
  toggle: (value: boolean) => Promise<void>;
}

export function useHighAccuracyToggle(): HighAccuracyToggleState {
  const uid = getAuth().currentUser?.uid ?? '';
  const until = useHighAccuracyUntil();
  // The latest flip wins: a slow battery read must not open a window the user
  // has since turned off.
  const latestOpRef = useRef(0);

  const toggle = useCallback(async (value: boolean) => {
    if (!uid) { return; }
    const op = ++latestOpRef.current;
    if (!value) { closeHighAccuracyWindow(uid); return; }
    // Still the same account: the user may have signed out, or in as someone
    // else, while the battery was read or the warning was open.
    const stillHere = () => op === latestOpRef.current && getAuth().currentUser?.uid === uid;
    const low = await isBatteryLow();
    if (!stillHere()) { return; }
    if (!low) { openHighAccuracyWindow(uid); return; }
    showDialog({
      title: COPY.highAccuracy.batteryTitle,
      body: COPY.highAccuracy.batteryOpenBody,
      actions: [
        { label: COPY.highAccuracy.notNow },
        {
          label: COPY.highAccuracy.turnOn,
          kind: 'primary',
          onPress: () => {
            if (stillHere()) { openHighAccuracyWindow(uid, { batteryWarned: true }); }
          },
        },
      ],
    });
  }, [uid]);

  return { enabled: until != null, until, toggle };
}
