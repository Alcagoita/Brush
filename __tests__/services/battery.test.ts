/**
 * battery.ts — the low-battery safe mode (KAN-516).
 */
import * as Battery from 'expo-battery';
import {
  LOW_BATTERY_THRESHOLD,
  __resetBatterySaverForTests,
  isBatterySaverActive,
  isBatteryLow,
  refreshBatterySaver,
  setBatterySaverEnabled,
  shouldSaveBattery,
  subscribeBatterySaver,
  watchPower,
} from '../../src/services/battery';

const power = (over: Partial<Battery.PowerState> = {}): Battery.PowerState => ({
  batteryLevel: 0.1,
  batteryState: Battery.BatteryState.UNPLUGGED,
  lowPowerMode: false,
  ...over,
});
const getPower = Battery.getPowerStateAsync as jest.Mock;
const flush = () => new Promise(resolve => setImmediate(resolve));

beforeEach(() => {
  jest.clearAllMocks();
  __resetBatterySaverForTests();
  getPower.mockResolvedValue(power());
});

describe('shouldSaveBattery', () => {
  it('saves when unplugged and under the threshold', () => {
    expect(shouldSaveBattery(power(), true)).toBe(true);
  });

  it('does not save at or above the threshold', () => {
    expect(shouldSaveBattery(power({ batteryLevel: LOW_BATTERY_THRESHOLD }), true)).toBe(false);
  });

  it("saves when the phone's own battery saver is on, whatever the level", () => {
    expect(shouldSaveBattery(power({ batteryLevel: 0.9, lowPowerMode: true }), true)).toBe(true);
  });

  it('never saves with the switch off', () => {
    expect(shouldSaveBattery(power({ batteryLevel: 0, lowPowerMode: true }), false)).toBe(false);
  });

  it.each([
    Battery.BatteryState.CHARGING,
    Battery.BatteryState.FULL,
    Battery.BatteryState.NOT_CHARGING,
  ])('never saves while plugged in (state %p)', batteryState => {
    expect(shouldSaveBattery(power({ batteryState, lowPowerMode: true }), true)).toBe(false);
  });

  it('does not guess that an unknown level is low', () => {
    expect(shouldSaveBattery(power({ batteryLevel: -1 }), true)).toBe(false);
  });
});

describe('the saver state', () => {
  it('does not read the battery while the switch is off', async () => {
    await expect(refreshBatterySaver()).resolves.toBe(false);
    expect(getPower).not.toHaveBeenCalled();
  });

  it('turns on with the switch and tells subscribers once', async () => {
    const listener = jest.fn();
    subscribeBatterySaver(listener);
    setBatterySaverEnabled(true);
    await flush();
    await refreshBatterySaver();
    expect(isBatterySaverActive()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('ends as soon as the switch goes off', async () => {
    setBatterySaverEnabled(true);
    await flush();
    setBatterySaverEnabled(false);
    await flush();
    expect(isBatterySaverActive()).toBe(false);
  });

  it('keeps the last answer when a read fails', async () => {
    setBatterySaverEnabled(true);
    await flush();
    jest.spyOn(console, 'warn').mockImplementationOnce(() => {});
    getPower.mockRejectedValueOnce(new Error('no battery'));
    await expect(refreshBatterySaver()).resolves.toBe(true);
  });

  it('listens for power changes and unsubscribes them all', async () => {
    const stop = watchPower();
    expect(Battery.addBatteryLevelListener).toHaveBeenCalled();
    expect(Battery.addBatteryStateListener).toHaveBeenCalled();
    expect(Battery.addLowPowerModeListener).toHaveBeenCalled();
    stop();
    for (const add of [Battery.addBatteryLevelListener, Battery.addBatteryStateListener, Battery.addLowPowerModeListener]) {
      expect((add as jest.Mock).mock.results[0].value.remove).toHaveBeenCalled();
    }
    await flush();
  });
});

// KAN-521 — the warning applies whatever the app's own switch says.
describe('isBatteryLow', () => {
  it('is true for a low, unplugged phone with the switch off', async () => {
    await expect(isBatteryLow()).resolves.toBe(true);
  });

  it('is false while plugged in', async () => {
    getPower.mockResolvedValue(power({ batteryState: Battery.BatteryState.CHARGING }));
    await expect(isBatteryLow()).resolves.toBe(false);
  });

  it('is false when the phone will not say', async () => {
    jest.spyOn(console, 'warn').mockImplementationOnce(() => {});
    getPower.mockRejectedValueOnce(new Error('no battery'));
    await expect(isBatteryLow()).resolves.toBe(false);
  });
});
