/**
 * KAN-625 — the phone alert follows the orange hero cards: one notification
 * for everything within 100 m that solves an open task.
 */

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    fetch:            jest.fn(() => Promise.resolve({ isConnected: true })),
    addEventListener: jest.fn(() => jest.fn()),
  },
}));

jest.mock('../../src/services/habitatCache');
jest.mock('../../src/services/proximitySnapshot');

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
  // North-south only: enough to walk away from a place and back.
  getDistanceMeters: jest.fn((latA: number, _a: number, latB: number) => Math.abs(latA - latB) * 111_000),
  includeHeldPlaces: () => false,
  searchNearbyPlaces: (...args: unknown[]) => mockSearchNearbyPlaces(...args),
  placeTypeLabel: (type: string) => type[0].toUpperCase() + type.slice(1),
  isPoiSearchDegraded: jest.fn(() => true),
}));

const mockDisplayNotification = jest.fn().mockResolvedValue(undefined);
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn().mockResolvedValue(undefined),
    displayNotification: (...args: unknown[]) => mockDisplayNotification(...args),
  },
  AndroidImportance: { HIGH: 4 },
}));

const mockMarkAll = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/firestore', () => ({
  markAllPoiAlertsSeen: (...args: unknown[]) => mockMarkAll(...args),
}));

jest.mock('../../src/services/notifications', () => ({ ACTION_MARK_DONE: 'exit_mark_done' }));
const mockToday = jest.fn(() => '2026-06-27');
jest.mock('../../src/utils/date', () => ({ todayISO: () => mockToday() }));

import { runProximitySearch, resetProximityState, updateNotifNearbyEnabled, updateNotificationsAllowed } from '../../src/services/proximity';
import { loadToldAlerts, saveToldAlerts } from '../../src/services/proximitySnapshot';
import type { Task } from '../../src/types';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const task = (id: string, poi: string, extra: Partial<Task> = {}): Task => ({
  id,
  title: `Task ${id}`,
  category: 'errands',
  done: false,
  date: '2026-06-27',
  poi: poi as Task['poi'],
  createdAt: { seconds: 0, nanoseconds: 0 } as unknown as Task['createdAt'],
  ...extra,
});

const place = (placeId: string, distanceMeters: number, lat = 38.7) =>
  ({ placeId, name: placeId, lat, lng: -9.1, distanceMeters });

const standAt = (latitude: number) => mockGetCurrentPositionAsync.mockResolvedValue({
  coords: { latitude, longitude: -9.1, accuracy: 20 },
  timestamp: 1_700_000_000,
});

async function tick(tasks: Task[], results: Record<string, unknown[]>) {
  mockSearchNearbyPlaces.mockResolvedValue({ results, source: 'osm' });
  await runProximitySearch('uid-1', tasks, jest.fn());
  await new Promise(resolve => setImmediate(resolve)); // the alert is not awaited
}

const shown = () => mockDisplayNotification.mock.calls.map(([n]) => ({ id: n.id, title: n.title, body: n.body }));

const food = task('r', 'restaurant');
const chemist = task('p', 'pharmacy');
const bothNear = { restaurant: [place('rest', 20)], pharmacy: [place('pharm', 60)] };

describe('the nearby alert (KAN-625)', () => {
  let hour: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    resetProximityState();
    mockToday.mockReturnValue('2026-06-27');
    updateNotifNearbyEnabled(true);
    updateNotificationsAllowed(true);
    hour = jest.spyOn(Date.prototype, 'getHours').mockReturnValue(12);
    mockGetCurrentPositionAsync.mockResolvedValue({
      coords: { latitude: 38.7, longitude: -9.1, accuracy: 20 },
      timestamp: 1_700_000_000,
    });
  });

  afterEach(() => hour.mockRestore());

  it('sends one notification naming both places', async () => {
    await tick([food, chemist], bothNear);

    expect(shown()).toEqual([
      { id: 'nearby-places', title: "You're close to 2 places", body: 'Restaurant · Pharmacy' },
    ]);
    expect(mockMarkAll).toHaveBeenCalledWith('uid-1', ['r'], '2026-06-27');
    expect(mockMarkAll).toHaveBeenCalledWith('uid-1', ['p'], '2026-06-27');
  });

  it('keeps the one-place wording, counting every task it solves', async () => {
    await tick([chemist, task('p2', 'pharmacy')], { pharmacy: [place('pharm', 30), place('other', 70)] });

    expect(shown()).toEqual([
      { id: 'nearby-places', title: "You're near a pharmacy", body: 'You have 2 things to brush away.' },
    ]);
  });

  it('counts two cards at the same place as one place', async () => {
    await tick([food, task('r2', 'restaurant')], { restaurant: [place('rest', 20)] });

    expect(shown()).toHaveLength(1);
    expect(shown()[0].title).toBe("You're near a restaurant");
  });

  it('leaves out a place further than the orange cards reach', async () => {
    await tick([food, chemist], { restaurant: [place('rest', 20)], pharmacy: [place('pharm', 150)] });

    expect(shown()[0].title).toBe("You're near a restaurant");
    expect(mockMarkAll).toHaveBeenCalledWith('uid-1', ['r'], '2026-06-27');
  });

  it('replaces the notification when another place comes into range', async () => {
    await tick([food, chemist], { restaurant: [place('rest', 20)], pharmacy: [place('pharm', 150)] });
    await tick([food, chemist], bothNear);

    expect(shown().map(n => [n.id, n.title])).toEqual([
      ['nearby-places', "You're near a restaurant"],
      ['nearby-places', "You're close to 2 places"],
    ]);
  });

  it('stays quiet while the same cards are up, even with an older task list', async () => {
    await tick([food, chemist], bothNear);
    await tick([food, chemist], bothNear);

    expect(shown()).toHaveLength(1);
  });

  it('counts one venue once when each type gives it a different id', async () => {
    await tick([food, chemist], {
      restaurant: [{ ...place('row-1', 20), name: 'Corner Shop' }],
      pharmacy: [{ ...place('row-2', 20), name: 'Corner Shop' }],
    });

    expect(shown()[0].title).toBe("You're near a restaurant");
  });

  it('alerts a card held back by quiet hours once they end', async () => {
    hour.mockReturnValue(7);
    await tick([food, chemist], bothNear);
    hour.mockReturnValue(8);
    await tick([food, chemist], { pharmacy: [place('pharm', 60)] });

    expect(shown().map(n => n.title)).toEqual(["You're near a pharmacy"]);
  });

  // ── KAN-648: one alert per place ───────────────────────────────────────────

  const pharmacy = (id: string, lat = 38.7, distanceMeters = 30) => ({ pharmacy: [place(id, distanceMeters, lat)] });
  /** About 500 m north of the first spot. */
  const FURTHER = 38.7045;

  it('alerts again at another place the same day', async () => {
    await tick([chemist], pharmacy('first'));
    standAt(FURTHER);
    await tick([chemist], pharmacy('second', FURTHER));

    expect(shown()).toHaveLength(2);
  });

  it('alerts again at the same place after the user moved away and came back', async () => {
    await tick([chemist], pharmacy('first'));
    standAt(FURTHER);
    await tick([chemist], {});
    standAt(38.7);
    await tick([chemist], pharmacy('first'));

    expect(shown()).toHaveLength(2);
  });

  it('counts leaving even when the search fails while away', async () => {
    await tick([chemist], pharmacy('first'));
    standAt(FURTHER);
    mockSearchNearbyPlaces.mockRejectedValueOnce(new Error('network down'));
    await runProximitySearch('uid-1', [chemist], jest.fn());
    standAt(38.7);
    await tick([chemist], pharmacy('first'));

    expect(shown()).toHaveLength(2);
  });

  it('stays quiet when the place drops out of one search while the user is by it', async () => {
    await tick([chemist], pharmacy('first'));
    await tick([chemist], {});
    await tick([chemist], pharmacy('first', 38.7, 99));

    expect(shown()).toHaveLength(1);
  });

  it('stays quiet when the nearest of two places in reach changes', async () => {
    await tick([chemist], { pharmacy: [place('one', 20), place('two', 40)] });
    await tick([chemist], { pharmacy: [place('two', 20), place('one', 40)] });

    expect(shown()).toHaveLength(1);
  });

  it('stays quiet after the app is started again in the same spot', async () => {
    await tick([chemist], pharmacy('first'));
    const [, saved] = (saveToldAlerts as jest.Mock).mock.calls.at(-1);
    resetProximityState();
    (loadToldAlerts as jest.Mock).mockReturnValueOnce(saved);
    await tick([chemist], pharmacy('first'));

    expect(shown()).toHaveLength(1);
  });

  it('keeps a temporary place out of the phone\'s memory (KAN-605)', async () => {
    mockSearchNearbyPlaces.mockResolvedValue({ results: pharmacy('google-one'), source: 'cloudflare', firstPlaces: true });
    await runProximitySearch('uid-1', [chemist], jest.fn());

    expect((saveToldAlerts as jest.Mock).mock.calls.at(-1)).toEqual(['uid-1', { places: [], taskIds: ['p'] }]);
  });

  const lastSaved = () => (saveToldAlerts as jest.Mock).mock.calls.at(-1);

  it('saves a temporary place once our own result replaces it', async () => {
    mockSearchNearbyPlaces.mockResolvedValue({ results: pharmacy('google-one'), source: 'cloudflare', firstPlaces: true });
    await runProximitySearch('uid-1', [chemist], jest.fn());
    await tick([chemist], pharmacy('google-one'));

    expect(lastSaved()[1].places.map((p: { placeId: string }) => p.placeId)).toEqual(['google-one']);
    expect(shown()).toHaveLength(1);
  });

  it('forgets a saved place left behind when the first search after a restart fails', async () => {
    await tick([chemist], pharmacy('first'));
    const [, saved] = lastSaved();
    resetProximityState();
    (loadToldAlerts as jest.Mock).mockReturnValueOnce(saved);
    standAt(FURTHER);
    mockSearchNearbyPlaces.mockRejectedValueOnce(new Error('network down'));
    await runProximitySearch('uid-1', [chemist], jest.fn());

    expect(lastSaved()).toEqual(['uid-1', { places: [], taskIds: ['p'] }]);
  });

  it('can still alert when the notification could not be shown', async () => {
    mockDisplayNotification.mockRejectedValueOnce(new Error('no channel'));
    await tick([chemist], pharmacy('first'));
    await tick([chemist], pharmacy('first'));

    expect(shown()).toHaveLength(2);
  });

  const doneButton = () => mockDisplayNotification.mock.calls.map(([n]) => n.android.actions?.[0].pressAction.id);

  it('offers "Already done", under the task title, from the second alert on', async () => {
    await tick([chemist], pharmacy('first'));
    standAt(FURTHER);
    await tick([chemist], pharmacy('second', FURTHER));

    expect(doneButton()).toEqual([undefined, 'exit_mark_done']);
    const [last] = mockDisplayNotification.mock.calls.at(-1);
    expect(last.title).toBe("You're near a pharmacy");
    expect(last.body).toBe('Task p');
    expect(last.data).toEqual({ screen: 'Today', taskId: 'p', uid: 'uid-1' });
  });

  it('posts one shareable notification with the brush action for a repeat nearby task', async () => {
    const seen = task('p', 'pharmacy', { poiAlertSeenDate: '2026-06-20' });
    await tick([seen], pharmacy('first'));
    await tick([seen], pharmacy('first'));

    expect(mockDisplayNotification).toHaveBeenCalledTimes(1);
    expect(mockDisplayNotification.mock.calls[0][0]).toMatchObject({
      id: 'nearby-places',
      data: { taskId: 'p', uid: 'uid-1' },
      android: {
        localOnly: false,
        actions: [{ pressAction: { id: 'exit_mark_done' } }],
      },
    });
  });

  it('opens the list, names nothing in it and never offers to end it (KAN-706)', async () => {
    const listed = task('p', 'pharmacy', { poiAlertSeenDate: '2026-06-20', list: { a: { text: 'Plasters', at: 1 } } });
    await tick([listed], pharmacy('first'));

    const [alert] = mockDisplayNotification.mock.calls[0];
    expect(alert.data).toEqual({ screen: 'TaskList', taskId: 'p' });
    expect(alert.android.actions).toBeUndefined();
    expect(JSON.stringify(alert)).not.toContain('Plasters');
  });

  it('says nothing about a list with everything painted (KAN-706)', async () => {
    await tick([task('p', 'pharmacy', { list: { a: { text: 'Plasters', at: 1, painted: true } } })], pharmacy('first'));
    expect(mockDisplayNotification).not.toHaveBeenCalled();
  });

  it('offers it at once for a task alerted on an earlier day', async () => {
    await tick([task('p', 'pharmacy', { poiAlertSeenDate: '2026-06-20' })], pharmacy('first'));

    expect(doneButton()).toEqual(['exit_mark_done']);
  });

  it('offers no button when the alert covers two tasks', async () => {
    const seen = { poiAlertSeenDate: '2026-06-20' };
    await tick([task('p', 'pharmacy', seen), task('p2', 'pharmacy', seen)], pharmacy('first'));

    expect(doneButton()).toEqual([undefined]);
    expect(shown()[0].body).toBe('You have 2 things to brush away.');
  });

  it('says nothing in quiet hours or with nudges off', async () => {
    hour.mockReturnValue(23);
    await tick([food, chemist], bothNear);
    resetProximityState();
    hour.mockReturnValue(12);
    updateNotifNearbyEnabled(false);
    await tick([food, chemist], bothNear);

    expect(shown()).toHaveLength(0);
    expect(mockMarkAll).not.toHaveBeenCalled();
  });

  it('counts nothing as told while the phone blocks notifications (KAN-656)', async () => {
    updateNotificationsAllowed(false);
    await tick([food, chemist], bothNear);
    expect(shown()).toHaveLength(0);
    expect(mockMarkAll).not.toHaveBeenCalled();

    updateNotificationsAllowed(true);
    await tick([food, chemist], bothNear);
    expect(shown()).toHaveLength(1);
  });
});
