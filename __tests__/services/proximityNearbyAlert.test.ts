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
  getDistanceMeters: jest.fn(() => 0),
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
  markExitPromptSeen: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/services/notifications', () => ({ fireExitPrompt: jest.fn() }));
jest.mock('../../src/native/WearNotificationModule', () => null);
const mockToday = jest.fn(() => '2026-06-27');
jest.mock('../../src/utils/date', () => ({ todayISO: () => mockToday() }));

import { runProximitySearch, resetProximityState, updateNotifNearbyEnabled } from '../../src/services/proximity';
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

const place = (placeId: string, distanceMeters: number) =>
  ({ placeId, name: placeId, lat: 38.7, lng: -9.1, distanceMeters });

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
      { id: 'nearby-places', title: "You're near a Pharmacy", body: 'You have 2 things to brush away.' },
    ]);
  });

  it('counts two cards at the same place as one place', async () => {
    await tick([food, task('r2', 'restaurant')], { restaurant: [place('rest', 20)] });

    expect(shown()).toHaveLength(1);
    expect(shown()[0].title).toBe("You're near a Restaurant");
  });

  it('leaves out a place further than the orange cards reach', async () => {
    await tick([food, chemist], { restaurant: [place('rest', 20)], pharmacy: [place('pharm', 150)] });

    expect(shown()[0].title).toBe("You're near a Restaurant");
    expect(mockMarkAll).toHaveBeenCalledWith('uid-1', ['r'], '2026-06-27');
  });

  it('replaces the notification when another place comes into range', async () => {
    await tick([food, chemist], { restaurant: [place('rest', 20)], pharmacy: [place('pharm', 150)] });
    await tick([food, chemist], bothNear);

    expect(shown().map(n => [n.id, n.title])).toEqual([
      ['nearby-places', "You're near a Restaurant"],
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

    expect(shown()[0].title).toBe("You're near a Restaurant");
  });

  it('alerts a card held back by quiet hours once they end', async () => {
    hour.mockReturnValue(7);
    await tick([food, chemist], bothNear);
    hour.mockReturnValue(8);
    await tick([food, chemist], { pharmacy: [place('pharm', 60)] });

    expect(shown().map(n => n.title)).toEqual(["You're near a Pharmacy"]);
  });

  it('does not name a task twice in a day, even after walking away', async () => {
    await tick([food, chemist], bothNear);
    await tick([food, chemist], { pharmacy: [place('pharm', 60)] });
    await tick([food, chemist], {});
    await tick([food, chemist], bothNear);

    expect(shown()).toHaveLength(1);
  });

  it('can name a task again on a later day', async () => {
    await tick([food, chemist], bothNear);
    await tick([food, chemist], { pharmacy: [place('pharm', 60)] });
    mockToday.mockReturnValue('2026-06-28');
    await tick([food, chemist], bothNear);

    expect(shown()).toHaveLength(2);
  });

  it('says nothing when every task was already named today', async () => {
    const seen = { poiAlertSeenDate: '2026-06-27' };
    await tick([task('r', 'restaurant', seen), task('p', 'pharmacy', seen)], bothNear);

    expect(shown()).toHaveLength(0);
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
});
