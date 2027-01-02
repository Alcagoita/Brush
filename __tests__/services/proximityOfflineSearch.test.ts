/** KAN-555 — saved places answer each tick, including after a city download. */
import NetInfo from '@react-native-community/netinfo';
import { queryHabitatCache } from '../../src/services/habitatCache';
import { loadProximitySnapshot, saveProximitySnapshot, clearProximitySnapshot } from '../../src/services/proximitySnapshot';

jest.mock('../../src/services/habitatCache');
jest.mock('../../src/services/proximitySnapshot');

// ─── Other required mocks ─────────────────────────────────────────────────────

const mockGetCurrentPositionAsync = jest.fn();

jest.mock('expo-location', () => ({
  Accuracy: { High: 4, Balanced: 3, Low: 2 },
  requestForegroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
  stopGeofencingAsync: jest.fn().mockResolvedValue(undefined),
  getCurrentPositionAsync: (...args: unknown[]) => mockGetCurrentPositionAsync(...args),
}));

jest.mock('react-native', () => ({
  Alert:              { alert: jest.fn() },
  Linking:            { openSettings: jest.fn() },
  Platform:           { OS: 'android' },
  InteractionManager: { runAfterInteractions: (cb: () => void) => cb() },
}));

const mockSearchNearbyPlaces = jest.fn();
jest.mock('../../src/services/maps', () => ({
  includeHeldPlaces: jest.fn(() => false),
  isPoiSearchDegraded: jest.fn(() => false),
  getDistanceMeters: jest.fn(() => 50),
  searchNearbyPlaces: (...args: unknown[]) => mockSearchNearbyPlaces(...args),
  placeTypeLabel: jest.fn((t: string) => t),
}));

jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: { createChannel: jest.fn(), displayNotification: jest.fn() },
  AndroidImportance: { HIGH: 4 },
}));

jest.mock('../../src/services/firestore', () => ({
  markAllPoiAlertsSeen: jest.fn().mockResolvedValue(undefined),
  markExitPromptSeen: jest.fn(),
}));

jest.mock('../../src/services/notifications', () => ({
  fireExitPrompt: jest.fn(),
}));

jest.mock('../../src/utils/date', () => ({
  todayISO: jest.fn(() => '2026-06-27'),
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import { getDistanceMeters, includeHeldPlaces } from '../../src/services/maps';
import { markAllPoiAlertsSeen } from '../../src/services/firestore';
import {
  getLastPoiSearchState,
  isSearchOwed,
  takeReconnectCheck,
  runProximitySearch,
  resetProximityState,
  runProximitySearchOrReuseSnapshot,
} from '../../src/services/proximity';
import { Task } from '../../src/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const makePosition = (lat: number, lng: number) => ({
  coords: { latitude: lat, longitude: lng, accuracy: 20 },
});

const makeTask = (id: string, poi: string): Task => ({
  id,
  title:     'Test task',
  category:  'errands',
  done:      false,
  poi:       poi as Task['poi'],
  date:      '2026-06-27',
  createdAt: { toDate: () => new Date() } as unknown as Task['createdAt'],
});

beforeEach(() => {
  jest.clearAllMocks();
  resetProximityState();
  (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: false });
  mockGetCurrentPositionAsync.mockResolvedValue(makePosition(38.7, -9.1));
});

afterEach(() => { jest.restoreAllMocks(); });

it('uses the newly downloaded places even inside the previous snapshot radius', async () => {
  jest.spyOn(Date.prototype, 'getHours').mockReturnValue(10);
  const update = jest.fn();
  const tasks = [makeTask('t', 'pharmacy')];
  (NetInfo.fetch as jest.Mock).mockResolvedValueOnce({ isConnected: true });
  mockSearchNearbyPlaces.mockResolvedValueOnce({ results: { pharmacy: [] }, source: 'cloudflare' });
  await runProximitySearch('u', tasks, update);
  mockSearchNearbyPlaces.mockClear();
  const saved = (saveProximitySnapshot as jest.Mock).mock.calls[0][1];
  (loadProximitySnapshot as jest.Mock).mockReturnValue(saved);
  const pharmacy = { name: 'Local', placeId: 'hp_1', lat: 38.7001, lng: -9.1, distanceMeters: 11 };
  (queryHabitatCache as jest.Mock).mockReturnValue({ pharmacy: [pharmacy] });
  await runProximitySearchOrReuseSnapshot('u', tasks, update);
  expect(update).toHaveBeenLastCalledWith('pharmacy', expect.objectContaining({ placeId: 'hp_1' }), expect.anything(), false);
  expect(markAllPoiAlertsSeen).toHaveBeenCalledWith('u', ['t'], '2026-06-27');
  expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  expect(clearProximitySnapshot).toHaveBeenCalledWith('u');
});

it('uses saved places when the connection drops during a live search', async () => {
  (NetInfo.fetch as jest.Mock).mockResolvedValueOnce({ isConnected: true });
  mockSearchNearbyPlaces.mockRejectedValueOnce(new Error('disconnected'));
  (queryHabitatCache as jest.Mock).mockReturnValue({ pharmacy: [] });
  const update = jest.fn();
  await runProximitySearch('u', [makeTask('t', 'pharmacy')], update);
  expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1);
  expect(queryHabitatCache).toHaveBeenCalled();
  expect(update).toHaveBeenCalledWith(null, null, {}, false);
});

it('owes one check only to the account that searched offline and forgets it on reset', async () => {
  const search = () => runProximitySearch('u', [makeTask('t', 'pharmacy')], jest.fn());
  (queryHabitatCache as jest.Mock).mockReturnValue({ pharmacy: [] });
  expect(takeReconnectCheck('u')).toBe(false);
  await search();
  await search();
  expect(takeReconnectCheck('other')).toBe(false);
  expect(takeReconnectCheck('u')).toBe(true);
  expect(takeReconnectCheck('u')).toBe(false);
  await search();
  resetProximityState();
  expect(takeReconnectCheck('u')).toBe(false);
});

it.each([true, false])('an online search clears the check only if it worked (%s)', async success => {
  const search = () => runProximitySearch('u', [makeTask('t', 'pharmacy')], jest.fn());
  (queryHabitatCache as jest.Mock).mockReturnValue({ pharmacy: [] });
  await search();
  (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
  if (success) {
    mockSearchNearbyPlaces.mockResolvedValueOnce({ results: { pharmacy: [] }, source: 'cloudflare' });
  } else {
    mockSearchNearbyPlaces.mockRejectedValueOnce(new Error('server error'));
  }
  await search();
  expect(takeReconnectCheck('u')).toBe(!success);
});

describe('how a search ended (KAN-720)', () => {
  const tasks = [makeTask('t', 'pharmacy')];
  const online = (isConnected: boolean) => (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected, isInternetReachable: isConnected });
  beforeEach(() => {
    resetProximityState();
    (loadProximitySnapshot as jest.Mock).mockReturnValue(null);
    (queryHabitatCache as jest.Mock).mockReturnValue({});
    mockGetCurrentPositionAsync.mockResolvedValue(makePosition(38.7, -9.1));
  });

  it('an empty answer is an answer', async () => {
    online(true);
    mockSearchNearbyPlaces.mockResolvedValue({ results: {}, source: 'cloudflare' });
    await expect(runProximitySearch('u', tasks, jest.fn())).resolves.toEqual({ kind: 'answered' });
  });

  it('a failed search online says so', async () => {
    online(true);
    mockSearchNearbyPlaces.mockRejectedValue(new Error('down'));
    const update = jest.fn();
    await expect(runProximitySearch('u', tasks, update)).resolves.toEqual({ kind: 'noAnswer', at: { lat: 38.7, lng: -9.1 } });
    expect(update).toHaveBeenCalledWith(null, null, {}, false);
  });

  it('offline, what the phone holds is not a full answer', async () => {
    online(false);
    await expect(runProximitySearchOrReuseSnapshot('u', tasks, jest.fn())).resolves.toEqual({ kind: 'noAnswer', at: { lat: 38.7, lng: -9.1 } });
  });

  it('a search refused because one is running says it was not done', async () => {
    online(true);
    mockSearchNearbyPlaces.mockResolvedValue({ results: {}, source: 'cloudflare' });
    const first = runProximitySearch('u', tasks, jest.fn());
    await expect(runProximitySearch('u', tasks, jest.fn())).resolves.toEqual({ kind: 'busy' });
    await first;
  });
});

describe('a search that fails online is answered from the phone (KAN-721)', () => {
  const PHARMACY = { name: 'Local', placeId: 'hp_1', lat: 38.7001, lng: -9.1, distanceMeters: 11 };
  const ATM = { name: 'Cash', placeId: 'hp_2', lat: 38.7002, lng: -9.1, distanceMeters: 22 };
  const tasks = [makeTask('t', 'pharmacy')];
  const noAnswer = { kind: 'noAnswer', at: { lat: 38.7, lng: -9.1 } };
  const works = (results: object) => mockSearchNearbyPlaces.mockResolvedValueOnce({ results, source: 'cloudflare', coverageStatus: 'ready' });
  const fails = () => mockSearchNearbyPlaces.mockRejectedValueOnce(new Error('down'));

  beforeEach(() => {
    jest.spyOn(Date.prototype, 'getHours').mockReturnValue(10);
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true, isInternetReachable: true });
    (loadProximitySnapshot as jest.Mock).mockReturnValue(null);
    (queryHabitatCache as jest.Mock).mockReturnValue({ pharmacy: [PHARMACY] });
  });

  it('shows the place the phone remembers, never as a full answer, and keeps nothing for reuse', async () => {
    fails();
    const update = jest.fn();
    await expect(runProximitySearch('u', tasks, update)).resolves.toEqual(noAnswer);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith('pharmacy', expect.objectContaining({ placeId: 'hp_1' }), { pharmacy: [PHARMACY] }, false);
    expect(saveProximitySnapshot).not.toHaveBeenCalled();
  });

  it('empties Nearby when nothing is known close by, so the no-answer line can show', async () => {
    fails();
    (queryHabitatCache as jest.Mock).mockReturnValue({ pharmacy: [] });
    const update = jest.fn();
    await expect(runProximitySearch('u', tasks, update)).resolves.toEqual(noAnswer);
    expect(update).toHaveBeenCalledWith(null, null, {}, false);
  });

  it('does not show a remembered place that is closed now', async () => {
    fails();
    (queryHabitatCache as jest.Mock).mockReturnValue({ pharmacy: [{ ...PHARMACY, openMin: 20 * 60, closeMin: 21 * 60 }] });
    const update = jest.fn();
    await runProximitySearch('u', tasks, update);
    expect(update).toHaveBeenCalledWith(null, null, {}, false);
  });

  it('keeps what the last search found for a kind the phone has nothing for', async () => {
    const two = [...tasks, makeTask('c', 'atm')];
    works({ pharmacy: [], atm: [ATM] });
    await runProximitySearch('u', two, jest.fn());
    fails();
    const update = jest.fn();
    await runProximitySearch('u', two, update);
    expect(Object.keys(update.mock.calls[0][2]).sort()).toEqual(['atm', 'pharmacy']);
  });

  it('keeps the found place of one task when the phone only remembers the other, of the same kind', async () => {
    const other = { ...PHARMACY, name: 'Other', placeId: 'live-2' };
    works({ pharmacy: [other] });
    await runProximitySearch('u', tasks, jest.fn());
    fails();
    const update = jest.fn();
    await runProximitySearch('u', tasks, update);
    expect(update.mock.calls[0][2].pharmacy.map((p: { name: string }) => p.name).sort()).toEqual(['Local', 'Other']);
  });

  it('lets go of places walked away from', async () => {
    works({ pharmacy: [PHARMACY] });
    await runProximitySearch('u', tasks, jest.fn());
    fails();
    (queryHabitatCache as jest.Mock).mockReturnValue({});
    (getDistanceMeters as jest.Mock).mockReturnValue(450);
    const update = jest.fn();
    await runProximitySearch('u', tasks, update);
    (getDistanceMeters as jest.Mock).mockReturnValue(50);
    expect(update).toHaveBeenCalledWith(null, null, {}, false);
  });

  it('a Brush too old to search still shows the temporary places of a new town', async () => {
    mockSearchNearbyPlaces.mockRejectedValueOnce({ status: 426 });
    (includeHeldPlaces as jest.Mock).mockReturnValueOnce(true);
    await expect(runProximitySearch('u', tasks, jest.fn())).resolves.toEqual({ kind: 'answered' });
    expect(getLastPoiSearchState()).toEqual(expect.objectContaining({ firstPlaces: true }));
  });

  it('owes a new search until one works', async () => {
    expect(isSearchOwed()).toBe(false);
    fails();
    await runProximitySearch('u', tasks, jest.fn());
    expect(isSearchOwed()).toBe(true);
    (queryHabitatCache as jest.Mock).mockReturnValue({});
    fails();
    await runProximitySearch('u', tasks, jest.fn());
    expect(isSearchOwed()).toBe(true);
    works({ pharmacy: [] });
    await runProximitySearch('u', tasks, jest.fn());
    expect(isSearchOwed()).toBe(false);
  });

  it('keeps the source of the last search, and says when temporary places are shown', async () => {
    works({ pharmacy: [] });
    await runProximitySearch('u', tasks, jest.fn());
    fails();
    (includeHeldPlaces as jest.Mock).mockReturnValueOnce(true);
    await runProximitySearch('u', tasks, jest.fn());
    expect(getLastPoiSearchState()).toEqual(expect.objectContaining({ source: 'cloudflare', firstPlaces: true }));
  });
});
