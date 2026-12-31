/** KAN-708 — the alert of a task that stays open: each place once, by its name, then the next one close by. */
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true, default: { fetch: jest.fn(async () => ({ isConnected: true })), addEventListener: jest.fn(() => jest.fn()) },
}));
jest.mock('../../src/services/habitatCache');
jest.mock('../../src/services/proximitySnapshot');
const mockPosition = jest.fn();
jest.mock('expo-location', () => ({
  Accuracy: { High: 4, Balanced: 3, Low: 2 }, requestForegroundPermissionsAsync: jest.fn(), watchPositionAsync: jest.fn(),
  stopGeofencingAsync: jest.fn().mockResolvedValue(undefined), getCurrentPositionAsync: () => mockPosition(),
}));
jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() }, Linking: { openSettings: jest.fn() }, Platform: { OS: 'android' }, Vibration: { vibrate: jest.fn() },
  InteractionManager: { runAfterInteractions: (cb: () => void) => cb() },
}));
const mockSearch = jest.fn();
jest.mock('../../src/services/maps', () => ({
  getDistanceMeters: jest.fn((latA: number, _a: number, latB: number) => Math.abs(latA - latB) * 111_000),
  searchNearbyPlaces: (...a: unknown[]) => mockSearch(...a),
  formatDistance: (m: number) => `${m} m`, placeTypeLabel: (type: string) => type, isPoiSearchDegraded: jest.fn(() => true),
}));
const mockShow = jest.fn().mockResolvedValue(undefined);
const mockCancel = jest.fn().mockResolvedValue(undefined);
jest.mock('@notifee/react-native', () => ({
  __esModule: true, AndroidImportance: { HIGH: 4 },
  default: {
    createChannel: jest.fn().mockResolvedValue(undefined),
    displayNotification: (...a: unknown[]) => mockShow(...a), cancelNotification: (...a: unknown[]) => mockCancel(...a),
  },
}));
const mockMarkAll = jest.fn().mockResolvedValue(undefined);
const mockSaved = jest.fn();
jest.mock('../../src/services/firestore', () => ({
  markAllPoiAlertsSeen: (...a: unknown[]) => mockMarkAll(...a), getSavedTask: (...a: unknown[]) => mockSaved(...a),
}));
jest.mock('../../src/services/firestore/seen', () => ({ keepOnSharedSeen: jest.fn(), dropFromSharedSeen: jest.fn() }));
jest.mock('../../src/services/notifications', () => ({ ACTION_MARK_DONE: 'done', ACTION_SEEN_IT: 'landmark_seen', CATEGORY_SEEN_IT: 'nearby_seen' }));

import { findExistingPlaceId } from '../../src/services/habitatCache';
import { loadProximitySnapshot, saveProximitySnapshot, loadToldAlerts, saveToldAlerts } from '../../src/services/proximitySnapshot';
import { keepOnSharedSeen } from '../../src/services/firestore/seen';
import { seeFromNotification } from '../../src/services/notificationSeen';
import { resetProximityState, runProximitySearch, runProximitySearchOrReuseSnapshot, updateNotificationsAllowed, updateNotifNearbyEnabled } from '../../src/services/proximity';
import { __resetSeenPlacesForTests, addSeen, forgetSeen, seenPlaces } from '../../src/services/seenPlaces';
import { useToastStore } from '../../src/store/toastStore';
import type { Task } from '../../src/types';

const LAT = 38.7;
const place = (name: string, distanceMeters: number) =>
  ({ placeId: `ovt:${name}`, name, lat: LAT + distanceMeters / 111_000, lng: -9.1, distanceMeters });
const walk = { id: 't', title: 'See landmarks', poi: 'historical_landmark', asYouGo: true, done: false } as Task;
const jeronimos = place('Jerónimos', 50);
const boneca = place('Fonte da Boneca', 85);

async function tick(places: unknown[], tasks = [walk]) {
  mockPosition.mockResolvedValue({ coords: { latitude: LAT, longitude: -9.1, accuracy: 20 }, timestamp: 1 });
  mockSearch.mockResolvedValue({ results: { historical_landmark: places }, source: 'cloudflare' });
  await runProximitySearch('u', tasks, jest.fn());
  await new Promise(resolve => setImmediate(resolve));
}
const alerts = () => mockShow.mock.calls.map(([n]) => n);
let hour: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  resetProximityState();
  __resetSeenPlacesForTests();
  updateNotifNearbyEnabled(true);
  updateNotificationsAllowed(true);
  hour = jest.spyOn(Date.prototype, 'getHours').mockReturnValue(12);
  mockSaved.mockResolvedValue(walk);
  useToastStore.getState().hideToast();
});
afterEach(() => hour.mockRestore());

it('names the nearest place and offers "Seen it", never "Already done"', async () => {
  await tick([jeronimos, boneca]);
  expect(alerts()).toHaveLength(1);
  expect(alerts()[0]).toMatchObject({
    title: "You're near Jerónimos", body: 'See landmarks',
    data: { taskId: 't', uid: 'u', placeId: 'ovt:Jerónimos' },
    android: { actions: [{ title: 'Seen it', pressAction: { id: 'landmark_seen' } }] },
  });
  // Nothing on the task says it was asked about: a repeat never becomes "Already done".
  expect(mockMarkAll).not.toHaveBeenCalled();
});

it('tells about a place once, even after walking away and back', async () => {
  await tick([jeronimos]);
  await tick([]);
  await tick([jeronimos]);
  expect(alerts()).toHaveLength(1);
});

it('a place already seen gives no alert, and the next one does', async () => {
  addSeen('t', jeronimos, 'Jerónimos');
  await tick([jeronimos, boneca]);
  expect(alerts().map(n => n.title)).toEqual(["You're near Fonte da Boneca"]);
});

it('says nothing in quiet hours or with alerts off, and still can later', async () => {
  hour.mockReturnValue(23);
  await tick([jeronimos]);
  hour.mockReturnValue(12);
  updateNotifNearbyEnabled(false);
  await tick([jeronimos]);
  expect(alerts()).toHaveLength(0);
  updateNotifNearbyEnabled(true);
  await tick([jeronimos]);
  expect(alerts()).toHaveLength(1);
});

it('an errand of the same kind keeps its own alert', async () => {
  await tick([jeronimos], [walk, { ...walk, id: 'one', title: 'Meet Ana', asYouGo: undefined }]);
  expect(alerts().map(n => n.id).sort()).toEqual(['nearby-places', 'place-t']);
});

it('asks for more places once some are seen, so those do not use up the answer', async () => {
  await tick([jeronimos]);
  expect(mockSearch.mock.calls[0][5]).toBeUndefined();
  addSeen('t', jeronimos, 'Jerónimos');
  await tick([jeronimos]);
  expect(mockSearch.mock.calls[1][5]).toBe(50);
});

describe('"Seen it" on the alert', () => {
  it('marks the place it named, keeps the task open, and the next one close by follows', async () => {
    await tick([jeronimos, boneca]);
    await seeFromNotification('u', alerts()[0]);
    await new Promise(resolve => setImmediate(resolve));
    expect(seenPlaces('t').map(seen => seen.shown)).toEqual(['Jerónimos']);
    expect(mockCancel).toHaveBeenCalledWith('place-t');
    expect(alerts().map(n => n.title)).toEqual(["You're near Jerónimos", "You're near Fonte da Boneca"]);
    expect(useToastStore.getState().message).toBeNull();
  });

  it('marks it even when the user has walked on', async () => {
    await tick([jeronimos]);
    await tick([]);
    await seeFromNotification('u', alerts()[0], true);
    expect(seenPlaces('t')).toMatchObject([{ placeId: 'ovt:Jerónimos', name: 'Jerónimos' }]);
    expect(alerts()).toHaveLength(1);
    expect(useToastStore.getState().message).toBe('Jerónimos');
  });

  it('does nothing for another account, or a task that is done or gone', async () => {
    await tick([jeronimos]);
    await seeFromNotification('other', alerts()[0]);
    mockSaved.mockResolvedValue({ ...walk, done: true });
    await seeFromNotification('u', alerts()[0]);
    mockSaved.mockResolvedValue(null);
    await seeFromNotification('u', alerts()[0]);
    expect(seenPlaces('t')).toEqual([]);
  });
});

it.each([{ asYouGo: false }, { poi: 'park' }, { poi: 'supermarket' }])('ignores a stale alert after a change to %o', async change => {
  await tick([jeronimos]);
  mockSaved.mockResolvedValue({ ...walk, ...change, sharedFrom: { uid: 'friend' } });
  await seeFromNotification('u', alerts()[0]);
  expect(seenPlaces('t')).toEqual([]);
  expect(keepOnSharedSeen).not.toHaveBeenCalled();
});

it('keeps temporary identities for both the nearest place and the carousel even with cache matches', async () => {
  const results = { historical_landmark: [jeronimos, boneca].map((p, i) => ({ ...p, placeId: `google:${i}` })) };
  mockPosition.mockResolvedValue({ coords: { latitude: LAT, longitude: -9.1, accuracy: 20 }, timestamp: 1 });
  mockSearch.mockResolvedValue({ results, source: 'cloudflare', firstPlaces: true });
  const match = findExistingPlaceId as jest.Mock;
  match.mockReturnValue('hp_existing');
  try {
    await runProximitySearch('u', [walk], jest.fn());
    await new Promise(resolve => setImmediate(resolve));
    mockSaved.mockResolvedValue({ ...walk, sharedFrom: { uid: 'friend' } });
    await seeFromNotification('u', alerts()[0]);
    await new Promise(resolve => setImmediate(resolve));
    expect(alerts().map(n => n.data.placeId)).toEqual(['google:0', 'google:1']);
    expect(keepOnSharedSeen).not.toHaveBeenCalled();
    expect((saveToldAlerts as jest.Mock).mock.calls.at(-1)[1].places).toEqual([]);
  } finally { match.mockReturnValue(null); }
});

it('widens a 20-place snapshot once and reuses the wider answer', async () => {
  const old = Array.from({ length: 20 }, (_, i) => place(`Old ${i}`, 5 + i));
  await tick(old);
  const latest = () => (saveProximitySnapshot as jest.Mock).mock.calls.at(-1)[1];
  (loadProximitySnapshot as jest.Mock).mockReturnValueOnce(latest());
  old.forEach(p => addSeen('t', p, p.name));
  mockSearch.mockResolvedValue({ results: { historical_landmark: [...old, boneca] }, source: 'cloudflare' });
  await runProximitySearchOrReuseSnapshot('u', [walk], jest.fn());
  expect(mockSearch.mock.calls[1][5]).toBe(50);
  (loadProximitySnapshot as jest.Mock).mockReturnValueOnce(latest());
  await runProximitySearchOrReuseSnapshot('u', [walk], jest.fn());
  expect(mockSearch).toHaveBeenCalledTimes(2);
});

it('deletion removes alerts even without marks, from disk and memory, keeping other walks', async () => {
  const other = { ...walk, id: 'other' };
  await tick([jeronimos], [walk, other]);
  forgetSeen('u', 't');
  const saved = () => (saveToldAlerts as jest.Mock).mock.calls.at(-1)[1];
  expect(saved().places.map((p: { taskId: string }) => p.taskId)).toEqual(['other']);
  await tick([jeronimos], [other]);
  expect(saved().places).toHaveLength(1);
  (loadToldAlerts as jest.Mock).mockReturnValueOnce(saved());
  resetProximityState();
  forgetSeen('u', 'other');
  expect(saved().places).toEqual([]);
});
