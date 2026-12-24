/**
 * KAN-516 — proximity while saving battery: saved places first, one live look
 * for an area with nothing saved, no downloads, and no second location read.
 */

jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock'),
);

const mockRecordLiveResult            = jest.fn();
const mockRefreshHabitatCacheIfStale  = jest.fn().mockResolvedValue(undefined);
const mockQueryHabitatCache           = jest.fn().mockReturnValue({});
const mockFindExistingPlaceId         = jest.fn().mockReturnValue(null);
const mockHasCachedPlaces             = jest.fn().mockReturnValue(false);

jest.mock('../../src/services/habitatCache', () => ({
  recordLiveResult:           (...args: unknown[]) => mockRecordLiveResult(...args),
  refreshHabitatCacheIfStale: (...args: unknown[]) => mockRefreshHabitatCacheIfStale(...args),
  queryHabitatCache:          (...args: unknown[]) => mockQueryHabitatCache(...args),
  findExistingPlaceId:        (...args: unknown[]) => mockFindExistingPlaceId(...args),
  hasCachedPlaces:            (...args: unknown[]) => mockHasCachedPlaces(...args),
  hasCachedPlacesNear:        (...args: unknown[]) => mockHasCachedPlacesNear(...args),
}));
const mockHasCachedPlacesNear = jest.fn();
const mockSaver = jest.fn();
const mockSaverActive = jest.fn();
jest.mock('../../src/services/battery', () => ({
  refreshBatterySaver: () => mockSaver(),
  isBatterySaverActive: () => mockSaverActive(),
}));

jest.mock('../../src/services/proximitySnapshot');
// KAN-513 — centre detection is driven explicitly by the tests that need it;
// everywhere else no centre outline covers the position.
const mockUpdateCentreContext = jest.fn().mockReturnValue(null);
// KAN-515 — the centre's stored inventory, driven per test; by default none.
const mockGetVenueInventory = jest.fn().mockReturnValue(null);
const mockSearchVenueUnits = jest.fn().mockReturnValue([]);
jest.mock('../../src/services/venueInventory', () => ({
  refreshVenueInventoriesIfDue: (...args: unknown[]) => mockRefreshVenues(...args),
  downloadVenueAt: (...args: unknown[]) => mockDownloadVenueAt(...args),
  getVenueInventory: (...args: unknown[]) => mockGetVenueInventory(...args),
  searchVenueUnits: (...args: unknown[]) => mockSearchVenueUnits(...args),
  // The engine re-checks the centre notification when an inventory lands;
  // no test fires it yet, so the listener isn't kept.
  subscribeVenueInventory: (_listener: () => void) => () => {},
}));
const mockRefreshVenues = jest.fn().mockResolvedValue(undefined);
const mockDownloadVenueAt = jest.fn();
jest.mock('../../src/services/centreDetection', () => ({
  updateCentreContext: (...args: unknown[]) => mockUpdateCentreContext(...args),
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
const mockGetLastKnownPosition = jest.fn().mockResolvedValue(null);
jest.mock('../../src/services/geolocation', () => ({
  getPositionLowAccuracy:    (...args: unknown[]) => mockGetPosition(...args),
  // KAN-377 — consulted when a live fix fails, before the last search position.
  getLastKnownPosition:      (...args: unknown[]) => mockGetLastKnownPosition(...args),
  requestLocationPermission: jest.fn().mockResolvedValue('granted'),
}));

const mockFireExitPrompt = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/notifications', () => ({
  fireExitPrompt: (...args: unknown[]) => mockFireExitPrompt(...args),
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
      // KAN-515 — the real English strings, so the test reads the shipped copy.
      centreTitle: (centre: string) => centre,
      centreBody:  (count: number) =>
        (count === 1 ? "One waiting here. I'll show you the floor." : `${count} waiting here. I'll show you the floors.`),
    },
    offline: {
      genericBanner:       'Offline — changes may not sync',
      uncoveredAreaToast:  "You're outside the area I know by heart — I'll need a connection to spot places here.",
      uncoveredAreaInvitationToast:  "You're outside the area I know by heart. Next time, tell me before you go — I can learn a place ahead of time.",
      uncoveredAreaInvitationAction: 'Show me',
    },
    // placeTypeLabel() → poiCatalogLabel() reads this for every built-in
    // PoiType touched by these tests (exit prompts, notification bodies).
    poiCatalog: {
      atm: 'ATM', cafe: 'Café', supermarket: 'Supermarket', pharmacy: 'Pharmacy',
      gas: 'Gas', gym: 'Gym', bank: 'Bank', restaurant: 'Restaurant',
      park: 'Park', library: 'Library', post: 'Post', store: 'Store',
      clinic: 'Clinic', salon: 'Salon', bus: 'Bus', school: 'School',
    },
  },
}));

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

// Adapt older OSM-shaped place fixtures to the Brush API's live response.
jest.mock('../../src/services/placesFunctions', () => ({
  searchNearbyPlacesProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  getPlaceDetailsProxy:    jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy: (...args: [number, number, number, { key: string; type: string }[]]) =>
    require('../helpers/legacyOsmFixtures').cloudflareViaLegacyOsm(mockSearchOsmPlacesStrict, args),
}));
const mockSearchOsmPlacesStrict = jest.fn();
jest.mock('../../src/services/osmPlaces', () => ({
  searchOsmPlacesStrict: (...args: unknown[]) => mockSearchOsmPlacesStrict(...args),
}));
jest.mock('../../src/services/reverseGeocodeCache', () => ({
  getCachedCity: jest.fn(() => ({ hit: false, city: null })),
  putCachedCity: jest.fn(),
}));


import { proximitySearchSettled, runProximitySearch, resetProximityState } from '../../src/services/proximity';
import type { Task } from '../../src/types';

const task = { id: 't1', title: 'Cash', done: false, poi: 'atm' } as unknown as Task;
const fix = { lat: 38.7, lng: -9.1, accuracy: 20, timestamp: 1 };

beforeEach(() => {
  jest.clearAllMocks();
  resetProximityState();
  mockSaver.mockResolvedValue(true);
  mockSaverActive.mockReturnValue(true);
  mockHasCachedPlacesNear.mockReturnValue(true);
  mockQueryHabitatCache.mockReturnValue({
    atm: [{ placeId: 'hp1', name: 'Saved ATM', lat: 38.7, lng: -9.1, distanceMeters: 20 }],
  });
  mockGetPosition.mockResolvedValue(fix);
  mockGetLastKnownPosition.mockResolvedValue(null);
  mockSearchOsmPlacesStrict.mockResolvedValue({});
});

const run = (userRequested = false, coords: typeof fix | undefined = fix) =>
  runProximitySearch('u1', [task], jest.fn(), coords, userRequested);

describe('saving battery', () => {
  it('answers from the saved places without a network search', async () => {
    const onUpdate = jest.fn();
    await runProximitySearch('u1', [task], onUpdate, fix);
    expect(mockSearchOsmPlacesStrict).not.toHaveBeenCalled();
    expect(onUpdate.mock.calls[0][0]).toBe('atm');
  });

  it('searches once for an area with nothing saved, then stays on the phone', async () => {
    mockHasCachedPlacesNear.mockReturnValue(false);
    await run();
    await run();
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(1);
  });

  it('asks again when the live look failed', async () => {
    mockHasCachedPlacesNear.mockReturnValue(false);
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSearchOsmPlacesStrict.mockRejectedValueOnce(new Error('timeout'));
    await run();
    await run();
    await run();
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(2);
  });

  it('counts an empty answer as asked', async () => {
    mockHasCachedPlacesNear.mockReturnValue(false);
    mockSearchOsmPlacesStrict.mockResolvedValueOnce({ atm: [] });
    await run();
    await run();
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(1);
  });

  it('does not download when saving starts while the downloads wait', async () => {
    mockSaver.mockResolvedValue(false);
    await run();
    expect(mockRefreshHabitatCacheIfStale).not.toHaveBeenCalled();
  });

  it('still downloads the centre the user is inside, even on a cache answer (KAN-520)', async () => {
    await run();
    expect(mockDownloadVenueAt).toHaveBeenCalledWith(fix.lat, fix.lng);
  });

  it('searches live when the user asks', async () => {
    await run(true);
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(1);
  });

  it('downloads nothing in the background', async () => {
    await run(true);
    expect(mockRefreshHabitatCacheIfStale).not.toHaveBeenCalled();
    expect(mockRefreshVenues).not.toHaveBeenCalled();
  });

  it("takes the phone's recent fix before asking for a new one", async () => {
    mockGetLastKnownPosition.mockResolvedValue(fix);
    await runProximitySearch('u1', [task], jest.fn());
    expect(mockGetPosition).not.toHaveBeenCalled();
  });
});

describe('not saving battery', () => {
  beforeEach(() => {
    mockSaver.mockResolvedValue(false);
    mockSaverActive.mockReturnValue(false);
  });

  it('searches the network and refreshes the downloads', async () => {
    await run();
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(1);
    expect(mockRefreshHabitatCacheIfStale).toHaveBeenCalled();
    expect(mockRefreshVenues).toHaveBeenCalled();
  });

  it('leaves centre downloads to the usual refresh', async () => {
    await run();
    expect(mockDownloadVenueAt).not.toHaveBeenCalled();
  });

  it('does not read the position again when the watcher handed one over', async () => {
    await run();
    expect(mockGetPosition).not.toHaveBeenCalled();
    expect(mockGetLastKnownPosition).not.toHaveBeenCalled();
  });
});

describe('a search already running (KAN-609)', () => {
  it('settles only once that search ends', async () => {
    let answer: (saving: boolean) => void = () => {};
    mockSaver.mockReturnValueOnce(new Promise(r => { answer = r; }));
    const search = run();
    let settled = false;
    const waiting = proximitySearchSettled().then(() => { settled = true; });
    await Promise.resolve();
    expect(settled).toBe(false);
    answer(true);
    await search;
    await waiting;
    expect(settled).toBe(true);
  });

  it('settles at once when nothing runs', async () => {
    await expect(proximitySearchSettled()).resolves.toBeUndefined();
  });
});
