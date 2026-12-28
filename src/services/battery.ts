/**
 * battery.ts — the low-battery safe mode (KAN-516, replaces KAN-52).
 *
 * The saver is active when the user's switch is on, the phone is not plugged
 * in, and either the battery is under LOW_BATTERY_THRESHOLD or the phone's own
 * battery saver is on. While it is active the location watcher runs light
 * (geolocation.ts) and proximity.ts answers from the places saved on the
 * phone.
 *
 * Module-level state, so the proximity engine (not a React tree) and the UI
 * read the same answer.
 */

import { useSyncExternalStore } from 'react';
import * as Battery from 'expo-battery';
import { reportHandledError } from './crashlytics';

/** Battery level below which the saver starts. 0.20 = 20%. */
export const LOW_BATTERY_THRESHOLD = 0.20;

export function shouldSaveBattery(power: Battery.PowerState, enabled: boolean): boolean {
  if (!enabled || power.batteryState === Battery.BatteryState.CHARGING
    || power.batteryState === Battery.BatteryState.FULL
    || power.batteryState === Battery.BatteryState.NOT_CHARGING) {
    return false;
  }
  // A level of -1 means the phone would not say: never guess it is low.
  const low = power.batteryLevel >= 0 && power.batteryLevel < LOW_BATTERY_THRESHOLD;
  return power.lowPowerMode || low;
}

let _enabled = false;
let _active = false;
const _listeners = new Set<() => void>();

function setActive(active: boolean): void {
  if (active === _active) { return; }
  _active = active;
  _listeners.forEach(listener => listener());
}

export function isBatterySaverActive(): boolean {
  return _active;
}

export function subscribeBatterySaver(listener: () => void): () => void {
  _listeners.add(listener);
  return () => { _listeners.delete(listener); };
}

/**
 * Read the phone's power state and settle whether the saver is active. A read
 * that fails keeps the last answer. Does not touch the battery at all while the
 * switch is off.
 */
export async function refreshBatterySaver(): Promise<boolean> {
  if (!_enabled) {
    setActive(false);
    return false;
  }
  try {
    const power = await Battery.getPowerStateAsync();
    // Re-read the switch: it may have been turned off while we were asking.
    setActive(shouldSaveBattery(power, _enabled));
  } catch (err) {
    reportHandledError('[battery] power state read failed', err);
  }
  return _active;
}

/** The user's switch. Applies immediately. */
export function setBatterySaverEnabled(enabled: boolean): void {
  _enabled = enabled;
  void refreshBatterySaver();
}

/**
 * Whether the battery is low or the phone is saving it, unplugged — whatever
 * the app's own switch says. For warning before something that costs battery
 * (KAN-521). A read that fails says no.
 */
export async function isBatteryLow(): Promise<boolean> {
  try {
    return shouldSaveBattery(await Battery.getPowerStateAsync(), true);
  } catch (err) {
    reportHandledError('[battery] power state read failed', err);
    return false;
  }
}

/** Calls `onChange` on every power change the phone reports. Returns the unsubscribe. */
export function onPowerChange(onChange: () => void): () => void {
  const subscriptions = [
    Battery.addBatteryLevelListener(onChange),
    Battery.addBatteryStateListener(onChange),
    Battery.addLowPowerModeListener(onChange),
  ];
  return () => subscriptions.forEach(subscription => subscription.remove());
}

/**
 * Re-settle whenever the phone reports a power change. Android only reports
 * the level at its own low/okay marks, which is why proximity.ts also reads it
 * on each search. Returns the unsubscribe.
 */
export function watchPower(): () => void {
  const onChange = () => { void refreshBatterySaver(); };
  const stop = onPowerChange(onChange);
  onChange();
  return stop;
}

export function useBatterySaverActive(): boolean {
  return useSyncExternalStore(subscribeBatterySaver, isBatterySaverActive);
}

/** Test-only. */
export function __resetBatterySaverForTests(): void {
  _enabled = false;
  _active = false;
  _listeners.clear();
}
