/**
 * dayArea — KAN-567: the app learns a day out's place by itself, once per
 * area, only when the phone holds nothing there, and never offline.
 */
const mockFetchNet = jest.fn();
jest.mock('@react-native-community/netinfo', () => ({ fetch: () => mockFetchNet() }));
const mockHeld = jest.fn();
const mockWifiOnly = jest.fn();
const mockSetExpiry = jest.fn();
jest.mock('../../src/services/habitatCache', () => ({
  hasCachedPlacesNear: (...a: unknown[]) => mockHeld(...a),
  getWifiOnlyDownloads: () => mockWifiOnly(),
  setAreaExpiry: (...a: unknown[]) => mockSetExpiry(...a),
}));
const mockPrompts = new Map<string, string>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, fallback: unknown) => (mockPrompts.has(key) ? JSON.parse(mockPrompts.get(key)!) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, JSON.stringify(value)); },
}));
const mockDownload = jest.fn();
jest.mock('../../src/services/tripDownload', () => ({
  ...jest.requireActual('../../src/services/tripDownload'),
  downloadTripAreaWithCloudflare: (...a: unknown[]) => mockDownload(...a),
}));

import { __resetDayAreaForTests, dayAreaId, learnDayArea, learnWaitingDayAreas, moveDayAreaExpiry } from '../../src/services/dayArea';
import { DAY_AREA_RADIUS_M } from '../../src/services/dayOut';
import { computeTripExpiresAt, EmptyAreaError } from '../../src/services/tripDownload';
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import type { Outing } from '../../src/types';

const BELEM = { lat: 38.6971, lng: -9.2063 };
const FARO = { lat: 37.0194, lng: -7.9304 };
const north = (at: { lat: number; lng: number }, metres: number) => ({ lat: at.lat + metres / 111_320, lng: at.lng });

beforeEach(() => {
  jest.clearAllMocks();
  __resetDayAreaForTests();
  mockPrompts.clear();
  mockHeld.mockReturnValue(false);
  mockWifiOnly.mockReturnValue(false);
  mockFetchNet.mockResolvedValue({ isConnected: true, type: 'wifi' });
  mockDownload.mockReturnValue(new Promise(() => {})); // still running
});

it('triggers no fetch for a place the phone already holds (AC 1)', async () => {
  mockHeld.mockReturnValue(true);
  await expect(learnDayArea('o-1', BELEM, '2026-12-20')).resolves.toBe(false);
  expect(mockHeld).toHaveBeenCalledWith(BELEM.lat, BELEM.lng, DAY_AREA_RADIUS_M);
  expect(mockDownload).not.toHaveBeenCalled();
});

it('learns an unknown place once, on its own day circle, until the day + 5 days (AC 2)', async () => {
  await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(true);
  expect(mockDownload).toHaveBeenCalledTimes(1);
  expect(mockDownload).toHaveBeenCalledWith(FARO, DAY_AREA_RADIUS_M, dayAreaId('o-1'), computeTripExpiresAt('2026-12-20'));
  expect(dayAreaId('o-1')).toBe('day:o-1');
});

it('a second day in the same area starts no second fetch (AC 2)', async () => {
  await learnDayArea('o-1', FARO, '2026-12-20');
  await expect(learnDayArea('o-2', north(FARO, 800), '2026-12-21')).resolves.toBe(false);
  expect(mockDownload).toHaveBeenCalledTimes(1);
  // Once the first has landed, the held check answers for the area.
  mockHeld.mockReturnValue(true);
  await expect(learnDayArea('o-3', FARO, '2026-12-22')).resolves.toBe(false);
  expect(mockDownload).toHaveBeenCalledTimes(1);
});

it('a day in another area learns its own', async () => {
  await learnDayArea('o-1', FARO, '2026-12-20');
  await expect(learnDayArea('o-2', BELEM, '2026-12-21')).resolves.toBe(true);
  expect(mockDownload).toHaveBeenCalledTimes(2);
});

it('does nothing offline, and says nothing started', async () => {
  mockFetchNet.mockResolvedValue({ isConnected: false, type: 'none' });
  await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(false);
  expect(mockDownload).not.toHaveBeenCalled();
});

it('follows the Wi-Fi only setting on mobile data', async () => {
  mockWifiOnly.mockReturnValue(true);
  mockFetchNet.mockResolvedValue({ isConnected: true, type: 'cellular' });
  await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(false);
  expect(mockDownload).not.toHaveBeenCalled();
});

it('a failed fetch frees the area, so a later try can learn it', async () => {
  let fail: (e: Error) => void = () => {};
  mockDownload.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await learnDayArea('o-1', FARO, '2026-12-20');
  fail(new Error('offline'));
  await new Promise(resolve => setImmediate(resolve));
  await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(true);
  expect(mockDownload).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});

it('moves the expiry of an area already learned for the day when its date changes', async () => {
  mockHeld.mockReturnValue(true);
  await learnDayArea('o-1', FARO, '2026-12-27');
  expect(mockSetExpiry).toHaveBeenCalledWith('day:o-1', computeTripExpiresAt('2026-12-27'));
});

it('two calls at once for one area start one download, even while the network check runs (review)', async () => {
  let answer: (v: unknown) => void = () => {};
  mockFetchNet.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
  const first = learnDayArea('o-1', FARO, '2026-12-20');
  const second = learnDayArea('o-2', north(FARO, 500), '2026-12-21');
  answer({ isConnected: true, type: 'wifi' });
  await expect(first).resolves.toBe(true);
  await expect(second).resolves.toBe(false);
  expect(mockDownload).toHaveBeenCalledTimes(1);
});

it('frees the area when the network check says no', async () => {
  mockFetchNet.mockResolvedValueOnce({ isConnected: false, type: 'none' });
  await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(false);
  await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(true);
  expect(mockDownload).toHaveBeenCalledTimes(1);
});

it('a date edited while the download runs is the expiry the rows end with (review)', async () => {
  let land: (v: unknown) => void = () => {};
  mockDownload.mockReturnValueOnce(new Promise(resolve => { land = resolve; }));
  await learnDayArea('o-1', FARO, '2026-12-20');
  moveDayAreaExpiry('o-1', '2026-12-27');
  mockSetExpiry.mockClear();
  land({ placesWritten: 12 });
  await new Promise(resolve => setImmediate(resolve));
  expect(mockSetExpiry).toHaveBeenCalledWith('day:o-1', computeTripExpiresAt('2026-12-27'));
});

describe('a place our API knows nothing about (KAN-576)', () => {
  const HOUR = 60 * 60 * 1_000;
  const T0 = Date.parse('2026-12-07T10:00:00Z');
  const settle = () => new Promise(resolve => setImmediate(resolve));
  let now: jest.SpyInstance;
  let warn: jest.SpyInstance;

  beforeEach(async () => {
    now = jest.spyOn(Date, 'now').mockReturnValue(T0);
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDownload.mockRejectedValueOnce(new EmptyAreaError());
    await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(true);
    await settle();
    expect(mockDownload).toHaveBeenCalledTimes(1);
  });
  afterEach(() => { now.mockRestore(); warn.mockRestore(); });

  it('is not asked about again within the day, by any day out there, and is not reported as a failure', async () => {
    now.mockReturnValue(T0 + 23 * HOUR);
    __resetDayAreaForTests(); // the app was closed and opened again
    // False is what keeps Keep from saying "I'll get to know it before then".
    await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(false);
    await expect(learnDayArea('o-2', FARO, '2026-12-21')).resolves.toBe(false);
    expect(mockDownload).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('is asked about again a day later: the town may be ready by then', async () => {
    now.mockReturnValue(T0 + 24 * HOUR);
    await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(true);
    expect(mockDownload).toHaveBeenCalledTimes(2);
  });

  it('says nothing about another place, not even one close by', async () => {
    await expect(learnDayArea('o-2', north(FARO, 800), '2026-12-21')).resolves.toBe(true);
    await expect(learnDayArea('o-3', BELEM, '2026-12-22')).resolves.toBe(true);
    expect(mockDownload).toHaveBeenCalledTimes(3);
  });

  it('is asked about again when the clock was set back', async () => {
    now.mockReturnValue(T0 - HOUR);
    await expect(learnDayArea('o-1', FARO, '2026-12-20')).resolves.toBe(true);
  });
});

it("Today's load tries only the days still waiting", async () => {
  const stamp = { toMillis: () => 1, toDate: () => new Date() } as unknown as FirebaseFirestoreTypes.Timestamp;
  const outing = (id: string, date: string, over: Partial<Outing> = {}): Outing => ({
    id, destination: 'Faro', centerLat: FARO.lat, centerLng: FARO.lng, date, createdAt: stamp, ...over,
  });
  await learnWaitingDayAreas([
    outing('o-ahead', '2026-12-20'),
    outing('o-live', '2026-12-07', { arrivedAt: stamp }),
  ], '2026-12-07');
  expect(mockDownload).toHaveBeenCalledTimes(1);
  expect(mockDownload.mock.calls[0][2]).toBe('day:o-ahead');
});
