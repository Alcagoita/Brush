/**
 * KAN-198 — getPositionLowAccuracy GPS fallback test.
 *
 * When network-based (Balanced) positioning fails (e.g. device is offline),
 * getPositionLowAccuracy must retry with High accuracy (GPS) so proximity
 * checks continue working with no internet connection.
 */

const mockGetCurrentPositionAsync = jest.fn();
const mockGetForegroundPermissionsAsync = jest.fn();
const mockWatchPositionAsync = jest.fn().mockResolvedValue({ remove: jest.fn() });

const mockRequestForegroundPermissionsAsync = jest.fn();

jest.mock('expo-location', () => ({
  Accuracy: {
    High:     4,
    Balanced: 3,
    Low:      2,
  },
  requestForegroundPermissionsAsync:  (...args: unknown[]) => mockRequestForegroundPermissionsAsync(...args),
  getForegroundPermissionsAsync:      (...args: unknown[]) => mockGetForegroundPermissionsAsync(...args),
  requestBackgroundPermissionsAsync:  jest.fn(),
  watchPositionAsync:                 (...args: unknown[]) => mockWatchPositionAsync(...args),
  getCurrentPositionAsync:            (...args: unknown[]) => mockGetCurrentPositionAsync(...args),
}));

jest.mock('react-native', () => ({
  Linking: { openSettings: jest.fn() },
  Platform: { OS: 'android' },
}));

import { Accuracy } from 'expo-location';
import {
  getCurrentPositionIfPermitted, getPositionLowAccuracy, requestLocationPermission,
  setTrackingAccuracy, setTrackingBatterySaver, startTracking, stopTracking,
} from '../../src/services/geolocation';
import { Linking } from 'react-native';
import * as dialog from '../../src/services/dialog';
import { COPY } from '../../src/constants/copy';

const makePosition = (lat: number, lng: number) => ({
  coords: { latitude: lat, longitude: lng, accuracy: 20 },
  timestamp: 1_700_000_000,
});

describe('getPositionLowAccuracy — GPS fallback', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetForegroundPermissionsAsync.mockResolvedValue({ granted: false });
  });

  it('returns a permitted current fix and clears its timeout when the request settles', async () => {
    jest.useFakeTimers();
    mockGetForegroundPermissionsAsync.mockResolvedValue({ granted: true });
    mockGetCurrentPositionAsync.mockResolvedValue(makePosition(38.7, -9.1));
    const result = await getCurrentPositionIfPermitted(8_000);
    expect(result?.lat).toBe(38.7);
    expect(jest.getTimerCount()).toBe(0);
    jest.useRealTimers();
  });

  it('returns Balanced result when network positioning succeeds', async () => {
    mockGetCurrentPositionAsync.mockResolvedValueOnce(makePosition(38.7, -9.1));

    const coords = await getPositionLowAccuracy();

    expect(mockGetCurrentPositionAsync).toHaveBeenCalledTimes(1);
    expect(mockGetCurrentPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ accuracy: Accuracy.Balanced }),
    );
    expect(coords.lat).toBe(38.7);
    expect(coords.lng).toBe(-9.1);
  });

  it('falls back to GPS (High) when Balanced call fails', async () => {
    mockGetCurrentPositionAsync
      .mockRejectedValueOnce(new Error('Network location unavailable'))
      .mockResolvedValueOnce(makePosition(38.71, -9.12));

    const coords = await getPositionLowAccuracy();

    expect(mockGetCurrentPositionAsync).toHaveBeenCalledTimes(2);
    expect(mockGetCurrentPositionAsync).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ accuracy: Accuracy.High, mayShowUserSettingsDialog: false }),
    );
    expect(coords.lat).toBe(38.71);
    expect(coords.lng).toBe(-9.12);
  });

  it('throws when both Balanced and GPS fail', async () => {
    mockGetCurrentPositionAsync
      .mockRejectedValueOnce(new Error('No network'))
      .mockRejectedValueOnce(new Error('GPS timeout'));

    await expect(getPositionLowAccuracy()).rejects.toThrow('GPS timeout');
    expect(mockGetCurrentPositionAsync).toHaveBeenCalledTimes(2);
  });
});

// KAN-516 — the light watcher.
describe('battery saver watcher', () => {
  const lastOptions = () => mockWatchPositionAsync.mock.calls.at(-1)?.[0];

  afterEach(() => {
    stopTracking();
    setTrackingBatterySaver(false);
    setTrackingAccuracy('coarse');
  });

  it('restarts light while saving, and goes back after', async () => {
    mockWatchPositionAsync.mockClear();
    startTracking(jest.fn());
    await Promise.resolve();

    setTrackingBatterySaver(true);
    expect(lastOptions()).toEqual({ accuracy: Accuracy.Low, distanceInterval: 200, timeInterval: 60_000 });
    await Promise.resolve();

    setTrackingBatterySaver(false);
    expect(lastOptions()).toMatchObject({ accuracy: Accuracy.Balanced });
  });

  // KAN-521 — the window the user opened wins over the saver.
  it('stays fine while the high-accuracy window is open, saving or not', async () => {
    setTrackingBatterySaver(true);
    setTrackingAccuracy('fine');
    startTracking(jest.fn());
    await Promise.resolve();
    expect(lastOptions()).toMatchObject({ accuracy: Accuracy.High, distanceInterval: 25 });

    setTrackingAccuracy('coarse');
    expect(lastOptions()).toMatchObject({ accuracy: Accuracy.Low });
  });

  it('restarts a watcher that is still starting, and drops the old one', async () => {
    const first = { remove: jest.fn() };
    mockWatchPositionAsync.mockClear();
    mockWatchPositionAsync.mockResolvedValueOnce(first);
    startTracking(jest.fn());

    setTrackingBatterySaver(true);
    await Promise.resolve();

    expect(mockWatchPositionAsync).toHaveBeenCalledTimes(2);
    expect(lastOptions()).toMatchObject({ accuracy: Accuracy.Low });
    expect(first.remove).toHaveBeenCalled();
  });

  it('leaves a stopped watcher stopped', () => {
    startTracking(jest.fn());
    stopTracking();
    mockWatchPositionAsync.mockClear();

    setTrackingBatterySaver(true);
    setTrackingAccuracy('fine');

    expect(mockWatchPositionAsync).not.toHaveBeenCalled();
  });
});

describe('requestLocationPermission — blocked (KAN-558)', () => {
  it('asks in the app\'s own dialog and opens Settings from it', async () => {
    mockRequestForegroundPermissionsAsync.mockResolvedValueOnce({ status: 'denied', canAskAgain: false });
    const showDialog = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});

    await expect(requestLocationPermission()).resolves.toBe('blocked');

    const spec = showDialog.mock.calls[0][0];
    expect(spec.title).toBe(COPY.locationBlocked.title);
    spec.actions.find(a => a.label === COPY.locationBlocked.openSettings)?.onPress?.();
    expect(Linking.openSettings).toHaveBeenCalled();
    showDialog.mockRestore();
  });
});
