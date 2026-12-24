/**
 * KAN-304 / KAN-627 — picked favourites in proximity ordering.
 *
 * Covers:
 *   - no-favourite behavior is identical to today (no favourites set
 *     → nearest-by-distance wins, same as before this ticket)
 *   - a favourite among a type's candidates is preferred as that type's
 *     representative "nearest" over an arbitrary closer stranger, as long
 *     as the favourite is itself within HERO_RADIUS_M — never demotes
 *     a genuinely hero-eligible type to grey/nothing by promoting a
 *     merely-grey favourite candidate
 *   - a favourite outside HERO_RADIUS_M is NOT promoted over a closer
 *     hero-eligible stranger of the same type (correctness guard)
 *   - setFavouritePlaces(null) / resetProximityState() clear the ranking
 */

jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock'),
);

// KAN-228 — proximity.ts fire-and-forgets into the habitat cache, which
// pulls in expo-sqlite (ESM, breaks Jest's transform). Not under test here.
jest.mock('../../src/services/habitatCache');
jest.mock('../../src/services/proximitySnapshot');
jest.mock('../../src/services/reverseGeocodeCache', () => ({
  getCachedCity: jest.fn(() => ({ hit: false, city: null })),
  putCachedCity: jest.fn(),
}));

jest.mock('../../src/services/placesFunctions', () => ({
  searchNearbyPlacesProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  getPlaceDetailsProxy: jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy: (...args: [number, number, number, { key: string; type: string }[]]) =>
    require('../helpers/legacyOsmFixtures').cloudflareViaLegacyOsm(mockSearchOsmPlaces, args),
}));
// Adapt older OSM-shaped place fixtures to the Brush API's live response.
const mockSearchOsmPlaces = jest.fn();
jest.mock('../../src/services/osmPlaces', () => ({
  searchOsmPlacesStrict: (...args: unknown[]) => mockSearchOsmPlaces(...args),
}));

const mockDisplayNotification = jest.fn().mockResolvedValue(undefined);
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel:       jest.fn().mockResolvedValue(undefined),
    displayNotification: (...args: unknown[]) => mockDisplayNotification(...args),
  },
  AndroidImportance: { HIGH: 4 },
  AndroidStyle:      { BIGTEXT: 'BIGTEXT' },
}));

jest.mock('react-native', () => ({
  Platform:            { OS: 'android' },
  NativeModules:       { WearNotificationModule: { sendProximityAlert: jest.fn() } },
  InteractionManager:  { runAfterInteractions: (cb: () => void) => cb() },
}));

jest.mock('../../src/services/firestore', () => ({
  markAllPoiAlertsSeen: jest.fn().mockResolvedValue(undefined),
  markPoiAlertSeen:     jest.fn().mockResolvedValue(undefined),
  markExitPromptSeen:   jest.fn().mockResolvedValue(undefined),
}));

const mockGetPosition = jest.fn();
jest.mock('../../src/services/geolocation', () => ({
  getPositionLowAccuracy:    (...args: unknown[]) => mockGetPosition(...args),
  requestLocationPermission: jest.fn().mockResolvedValue('granted'),
}));

jest.mock('../../src/services/notifications', () => ({
  fireExitPrompt: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/config/keys', () => ({
  GOOGLE_PLACES_API_KEY: 'TEST_KEY',
}));

jest.mock('../../src/native/WearNotificationModule', () => ({
  sendProximityAlert: jest.fn(),
}));

jest.mock('../../src/constants/copy', () => ({
  COPY: {
    poiCatalogSingular: {},
    notification: {
      proximityTitle: (_type: string, label: string) => `You're near ${label}`,
      proximityBody:  (count: number) => `${count} task(s) nearby`,
      placesTitle:    (count: number) => `You're close to ${count} places`,
    },
    offline: { genericBanner: '', uncoveredAreaToast: '' },
    poiCatalog: new Proxy({}, { get: (_t, key) => String(key) }),
  },
}));

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

// ─── Imports (after mocks) ────────────────────────────────────────────────────

import { runProximitySearch, resetProximityState, setFavouritePlaces } from '../../src/services/proximity';
import { restaurantFoodTypeFavouriteName } from '../../src/services/restaurantFoodTypes';
import { storeSubtypeFavouriteName } from '../../src/services/storeSubtypes';
import type { Task } from '../../src/types';
import { markAllPoiAlertsSeen } from '../../src/services/firestore';
import { todayISO } from '../../src/utils/date';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ORIGIN = { lat: 0, lng: 0, accuracy: 10 };
const LAT_PER_METRE = 1 / 111_195;

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id:        'task-1',
    title:     'Get cash',
    category:  'errands',
    done:      false,
    poi:       'atm',
    date:      '2026-07-05',
    createdAt: { toDate: () => new Date() } as unknown as Task['createdAt'],
    ...overrides,
  };
}

function mockAtmPlaces(places: Array<{ id: string; name: string; distanceMeters: number }>) {
  mockPlacesResponse(places.map(p => ({ ...p, type: 'atm' })));
}

type MockPlace = { id: string; name: string; distanceMeters: number; brand?: string; attributes?: Record<string, string[]> };

function mockRestaurantPlaces(places: MockPlace[]) {
  mockPlacesResponse(places.map(p => ({ ...p, type: 'restaurant' })));
}

function mockStorePlaces(places: MockPlace[]) {
  mockPlacesResponse(places.map(p => ({ ...p, type: 'store' })));
}

function mockPlacesResponse(places: Array<MockPlace & { type: string }>) {
  const byType: Record<string, Array<{ osmId: string; name: string; isGenericName: boolean; lat: number; lng: number; distanceMeters: number; footprintAreaM2: number; brand?: string; attributes?: Record<string, string[]> }>> = {};
  for (const p of places) {
    (byType[p.type] ??= []).push({
      osmId:           p.id,
      name:            p.name,
      isGenericName:   false,
      lat:             LAT_PER_METRE * p.distanceMeters,
      lng:             0,
      distanceMeters:  p.distanceMeters,
      footprintAreaM2: 0,
      brand:           p.brand,
      attributes:      p.attributes,
    });
  }
  mockSearchOsmPlaces.mockResolvedValueOnce(byType);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFetch.mockReset();
  mockSearchOsmPlaces.mockReset();
  mockGetPosition.mockResolvedValue(ORIGIN);
  jest.spyOn(Date.prototype, 'getHours').mockReturnValue(10);
  resetProximityState();
});

describe('no-favourite behavior is unchanged', () => {
  it('picks the nearest place by distance when no favourites are set', async () => {
    mockAtmPlaces([
      { id: 'atm-near', name: 'Random ATM', distanceMeters: 20 },
      { id: 'atm-far',  name: 'Other ATM',  distanceMeters: 80 },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask()], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith(
      'atm',
      expect.objectContaining({ placeId: 'atm-near' }),
      expect.anything(),
    );
  });
});

describe('a favourite gets top priority within its own hero range', () => {
  it('prefers the favourite over a closer stranger of the same type, when the favourite is itself within HERO_RADIUS_M', async () => {
    setFavouritePlaces([{ name: 'My Usual ATM', poiType: 'atm' }]);
    mockAtmPlaces([
      { id: 'atm-stranger', name: 'Random ATM',  distanceMeters: 20 }, // closer, but not a favourite
      { id: 'atm-favourite',  name: 'My Usual ATM', distanceMeters: 90 }, // favourite, still hero-eligible (<100m)
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask()], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith(
      'atm',
      expect.objectContaining({ placeId: 'atm-favourite' }),
      expect.objectContaining({ atm: expect.arrayContaining([expect.objectContaining({ placeId: 'atm-favourite' })]) }),
    );
  });

  it('promotes any branch of the favourite brand — matches by name, not place id (KAN-304)', async () => {
    setFavouritePlaces([{ name: 'My Usual ATM', poiType: 'atm' }]);
    mockAtmPlaces([
      { id: 'atm-stranger', name: 'Random ATM',  distanceMeters: 20 },
      // A DIFFERENT branch id than anything ever brushed — same brand name, so
      // the brand preference must still promote it.
      { id: 'atm-other-branch', name: 'My Usual ATM', distanceMeters: 90 },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask()], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith(
      'atm',
      expect.objectContaining({ placeId: 'atm-other-branch', name: 'My Usual ATM' }),
      expect.anything(),
    );
  });

  it('does not duplicate the favourite in the carousel after promoting it from a later position', async () => {
    setFavouritePlaces([{ name: 'My Usual ATM', poiType: 'atm' }]);
    mockAtmPlaces([
      { id: 'atm-stranger', name: 'Random ATM',  distanceMeters: 20 },
      { id: 'atm-favourite',  name: 'My Usual ATM', distanceMeters: 90 },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask()], onUpdate);

    const allPlaces = onUpdate.mock.calls[0][2];
    const favouriteCount = allPlaces.atm.filter((p: { placeId: string }) => p.placeId === 'atm-favourite').length;
    expect(favouriteCount).toBe(1);
  });

  it('does not promote a favourite that is outside HERO_RADIUS_M over a closer hero-eligible stranger', async () => {
    setFavouritePlaces([{ name: 'My Usual ATM', poiType: 'atm' }]);
    mockAtmPlaces([
      { id: 'atm-stranger', name: 'Random ATM',  distanceMeters: 20 },  // hero-eligible on its own
      { id: 'atm-favourite',  name: 'My Usual ATM', distanceMeters: 150 }, // favourite, but NOT hero-eligible
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask()], onUpdate);

    // The genuinely-closer, hero-eligible stranger must still win — the
    // favourite's own distance can't demote it to grey/nothing.
    expect(onUpdate).toHaveBeenCalledWith(
      'atm',
      expect.objectContaining({ placeId: 'atm-stranger' }),
      expect.anything(),
    );
  });

  it('a type whose TRUE nearest already wins the cross-type hero race keeps winning after its own favourite promotion (regression: promotion must not feed an inflated distance back into cross-type comparison)', async () => {
    setFavouritePlaces([{ name: 'My Usual ATM', poiType: 'atm' }]);
    // atm's TRUE nearest (20 m) already beats cafe's nearest (50 m) — that
    // must decide the cross-type race BEFORE atm's own favourite (90 m,
    // still hero-eligible) gets swapped in for display.
    mockPlacesResponse([
      { id: 'atm-near',    name: 'Random ATM',  distanceMeters: 20, type: 'atm' },
      { id: 'atm-favourite', name: 'My Usual ATM', distanceMeters: 90, type: 'atm' },
      { id: 'cafe-near',   name: 'Some Cafe',    distanceMeters: 50, type: 'cafe' },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch(
      'uid-1',
      [makeTask({ id: 't1', poi: 'atm' }), makeTask({ id: 't2', poi: 'cafe' })],
      onUpdate,
    );

    // atm still wins hero (its true 20 m beat cafe's 50 m) — cafe must not
    // win just because atm's post-promotion displayed distance (90 m) looks
    // farther than cafe's 50 m.
    expect(onUpdate).toHaveBeenCalledWith(
      'atm',
      expect.objectContaining({ placeId: 'atm-favourite' }),
      expect.anything(),
    );
  });

  it('prefers the favourite restaurant food type for a generic restaurant task', async () => {
    setFavouritePlaces([{ name: restaurantFoodTypeFavouriteName('sushi'), poiType: 'restaurant' }]);
    mockRestaurantPlaces([
      { id: 'restaurant-portuguese', name: 'Portugália', distanceMeters: 20, attributes: { food_cuisine: ['portuguese'] } },
      { id: 'restaurant-sushi', name: 'Yakuza by Olivier', distanceMeters: 80, attributes: { food_cuisine: ['sushi'] } },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [
      makeTask({ id: 'dinner', poi: 'restaurant', title: 'Book dinner' }),
    ], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith(
      'restaurant',
      expect.objectContaining({ placeId: 'restaurant-sushi', name: 'Yakuza by Olivier' }),
      expect.anything(),
    );
  });

  it('ignores favourite food type when the restaurant task already has a food type', async () => {
    setFavouritePlaces([{ name: restaurantFoodTypeFavouriteName('portuguese'), poiType: 'restaurant' }]);
    mockRestaurantPlaces([
      { id: 'restaurant-portuguese', name: 'Portugália', distanceMeters: 20, attributes: { food_cuisine: ['portuguese'] } },
      { id: 'restaurant-sushi', name: 'Yakuza by Olivier', distanceMeters: 80, attributes: { food_cuisine: ['sushi'] } },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [
      makeTask({ id: 'sushi', poi: 'restaurant', title: 'Go out to sushi' }),
    ], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith(
      'restaurant',
      expect.objectContaining({ placeId: 'restaurant-sushi', name: 'Yakuza by Olivier' }),
      expect.anything(),
    );
  });

  it('prefers the favourite store subtype for a generic store task', async () => {
    setFavouritePlaces([{ name: storeSubtypeFavouriteName('clothing'), poiType: 'store' }]);
    mockStorePlaces([
      { id: 'store-pet', name: 'Aquaplante', distanceMeters: 20, attributes: { store_kind: ['pet'] } },
      { id: 'store-clothing', name: 'Zara', distanceMeters: 80, attributes: { store_kind: ['clothing'] } },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [
      makeTask({ id: 'shop', poi: 'store', title: 'Buy something' }),
    ], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith(
      'store',
      expect.objectContaining({ placeId: 'store-clothing', name: 'Zara' }),
      expect.anything(),
    );
  });

  it('ignores favourite store subtype when the store task already has a subtype', async () => {
    setFavouritePlaces([{ name: storeSubtypeFavouriteName('pet'), poiType: 'store' }]);
    mockStorePlaces([
      { id: 'store-pet', name: 'Aquaplante', distanceMeters: 20, attributes: { store_kind: ['pet'] } },
      { id: 'store-clothing', name: 'Zara', distanceMeters: 80, attributes: { store_kind: ['clothing'] } },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [
      makeTask({ id: 'shirt', poi: 'store', title: 'Buy a t-shirt' }),
    ], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith(
      'store',
      expect.objectContaining({ placeId: 'store-clothing', name: 'Zara' }),
      expect.anything(),
    );
  });
});

describe('clearing the favourite ranking', () => {
  it('setFavouritePlaces(null) reverts to plain distance ordering', async () => {
    setFavouritePlaces([{ name: 'My Usual ATM', poiType: 'atm' }]);
    setFavouritePlaces(null);

    mockAtmPlaces([
      { id: 'atm-stranger', name: 'Random ATM',  distanceMeters: 20 },
      { id: 'atm-favourite',  name: 'My Usual ATM', distanceMeters: 90 },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask()], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith('atm', expect.objectContaining({ placeId: 'atm-stranger' }), expect.anything());
  });

  it('resetProximityState() clears the favourite ranking', async () => {
    setFavouritePlaces([{ name: 'My Usual ATM', poiType: 'atm' }]);
    resetProximityState();

    mockAtmPlaces([
      { id: 'atm-stranger', name: 'Random ATM',  distanceMeters: 20 },
      { id: 'atm-favourite',  name: 'My Usual ATM', distanceMeters: 90 },
    ]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask()], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith('atm', expect.objectContaining({ placeId: 'atm-stranger' }), expect.anything());
  });
});

describe('a branch with its own name (KAN-628)', () => {
  const zara = { id: 'zara', name: 'Zara Chiado', brand: 'Zara', distanceMeters: 80, attributes: { store_kind: ['clothes'] } };
  const books = { id: 'books', name: 'Livraria', distanceMeters: 20, attributes: { store_kind: ['books'] } };

  it('takes the card over a nearer place of the same kind, by brand', async () => {
    setFavouritePlaces([{ name: 'Zara', poiType: 'store' }]);
    mockStorePlaces([books, zara]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask({ poi: 'store' })], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith('store', expect.objectContaining({ placeId: 'zara' }), expect.anything());
  });

  it('leaves the card alone when the favourite can solve none of the tasks', async () => {
    setFavouritePlaces([{ name: 'Zara', poiType: 'store' }]);
    mockStorePlaces([books, zara]);

    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', [makeTask({ poi: 'store', storeSubtype: 'books' })], onUpdate);

    expect(onUpdate).toHaveBeenCalledWith('store', expect.objectContaining({ placeId: 'books' }), expect.anything());
    await new Promise(resolve => setImmediate(resolve)); // the alert is not awaited
    expect(mockDisplayNotification).toHaveBeenCalledTimes(1);
  });
});

describe('the card preference never costs a task its alert (KAN-628)', () => {
  const zara = { id: 'zara', name: 'Zara Chiado', brand: 'Zara', distanceMeters: 80, attributes: { store_kind: ['clothes'] } };
  const books = { id: 'books', name: 'Livraria', distanceMeters: 20, attributes: { store_kind: ['books'] } };
  const booksTask = makeTask({ id: 'a', poi: 'store', storeSubtype: 'books' });
  const clothesTask = (seen?: string) => makeTask({ id: 'b', poi: 'store', storeSubtype: 'clothes', poiAlertSeenDate: seen });

  async function search(tasks: Task[]) {
    setFavouritePlaces([{ name: 'Zara', poiType: 'store' }]);
    mockStorePlaces([books, zara]);
    const onUpdate = jest.fn();
    await runProximitySearch('uid-1', tasks, onUpdate);
    await new Promise(resolve => setImmediate(resolve)); // the alert is not awaited
    return onUpdate;
  }

  it('alerts for the nearest store\'s task and the favourite\'s, with the favourite on the card', async () => {
    const onUpdate = await search([booksTask, clothesTask()]);

    expect(onUpdate).toHaveBeenCalledWith('store', expect.objectContaining({ placeId: 'zara' }), expect.anything());
    expect(markAllPoiAlertsSeen).toHaveBeenCalledWith('uid-1', ['a', 'b'], expect.any(String));
  });

  it('still alerts for the nearest store when the favourite\'s task was already told today', async () => {
    await search([booksTask, clothesTask(todayISO())]);

    expect(mockDisplayNotification).toHaveBeenCalledTimes(1);
    expect(markAllPoiAlertsSeen).toHaveBeenCalledWith('uid-1', ['a'], expect.any(String));
  });
});
