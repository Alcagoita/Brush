/**
 * KAN-234 — tripDownload.ts: Trip Planner business logic.
 *
 * Covers:
 *   - estimateTripDownloadBytes: monotonic in radius and poiTypeCount, sane
 *     (non-zero, non-negative) for each of the 3 radius presets
 *   - computeTripExpiresAt: endDate + TRIP_END_GRACE_MS
 *   - shouldPreRefreshTrip: true/false matrix (online/offline, before/at/
 *     after the pre-departure window, already-refreshed, missing date, off-grid,
 *     trip already ended)
 *   - downloadTripArea: requests the curated area-download allowlist, ignores
 *     unsupported custom types, and upserts every returned place tagged with
 *     cacheAreaId/expiresAt
 *   - refreshTripArea: re-downloads + bumps Firestore expiresAt/preRefreshedAt
 *   - checkAndRunTripPreRefresh: only refreshes due trips; one trip's
 *     failure doesn't block the others
 */

const mockSearchOsmPlaces = jest.fn();
jest.mock('../../src/services/osmPlaces', () => ({
  searchOsmPlacesStrict: (...args: unknown[]) => mockSearchOsmPlaces(...args),
}));

const mockWriteTripAreaPlaces = jest.fn((..._args: unknown[]) => {
  const places = _args[2] as unknown[];
  return places.length;
});
jest.mock('../../src/services/habitatCache', () => ({
  writeTripAreaPlaces: (...args: unknown[]) => mockWriteTripAreaPlaces(...args),
  HABITAT_BYTES_PER_ROW: 200,
}));

const mockUpdateTrip = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/firestore/trips', () => ({
  updateTrip: (...args: unknown[]) => mockUpdateTrip(...args),
}));

const mockCoverage = jest.fn();
const mockArea = jest.fn();
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: (...args: unknown[]) => mockCoverage(...args),
  cloudflareAreaProxy: (...args: unknown[]) => mockArea(...args),
}));

jest.mock('../../src/services/poiApi', () => ({
  PoiApiError: class PoiApiError extends Error {
    status: number;
    constructor(status: number, message: string) { super(message); this.status = status; this.name = 'PoiApiError'; }
  },
}));

const mockNetInfoFetch = jest.fn();
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: (...args: unknown[]) => mockNetInfoFetch(...args) },
}));

jest.mock('../../src/utils/date', () => ({
  todayISO: jest.fn(() => '2026-07-19'),
}));

import {
  TRIP_RADIUS_PRESETS,
  TRIP_END_GRACE_MS,
  estimateTripDownloadBytes,
  computeTripExpiresAt,
  shouldPreRefreshTrip,
  downloadTripArea,
  downloadTripAreaWithCloudflare,
  downloadAreaSnapshot,
  EmptyAreaError,
  refreshTripArea,
  checkAndRunTripPreRefresh,
  getAreaDownloadPoiTypes,
  getCloudflareTripExportSize,
  formatTripDownloadSize,
} from '../../src/services/tripDownload';
import { PoiApiError } from '../../src/services/poiApi';
import { ALL_POI_TYPES } from '../../src/types';
import { SUPPORTED_GOOGLE_PLACE_TYPES } from '../../src/constants/googlePlaceTypes';
import type { Trip } from '../../src/types';

/** A non-empty OSM result — used everywhere a test isn't specifically about the empty-result guard, so downloadTripArea's "0 places found" check doesn't interfere. */
const SOME_PLACE = { atm: [{ osmId: 'node/1', name: 'ATM', isGenericName: false, lat: 1, lng: 2, distanceMeters: 10 }] };

function makeTrip(overrides: Partial<Trip> = {}): Trip {
  return {
    id: 'trip-1',
    destination: 'Faro, Portugal',
    placeRef: 'place-abc',
    centerLat: 37.0179,
    centerLng: -7.9304,
    areaRadius: 15_000,
    endDate: '2026-07-27',
    cacheAreaId: 'ta_123',
    expiresAt: 1_800_000_000_000,
    createdAt: { toDate: () => new Date() } as unknown as Trip['createdAt'],
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockArea.mockReset();
  mockNetInfoFetch.mockResolvedValue({ isConnected: true });
  mockCoverage.mockResolvedValue({ status: 'none', placeId: null });
});

describe('TRIP_RADIUS_PRESETS', () => {
  it('exposes the town and the town and around, smallest first, and no larger size (KAN-600)', () => {
    expect(TRIP_RADIUS_PRESETS.map(p => [p.key, p.radiusMeters])).toEqual([['town', 5_000], ['town_and_around', 15_000]]);
  });
});

describe('estimateTripDownloadBytes', () => {
  it('is monotonically increasing in radius', () => {
    const small = estimateTripDownloadBytes(5_000, 16);
    const large = estimateTripDownloadBytes(40_000, 16);
    expect(large).toBeGreaterThan(small);
  });

  it('is monotonically increasing in poiTypeCount', () => {
    const fewer = estimateTripDownloadBytes(15_000, 16);
    const more  = estimateTripDownloadBytes(15_000, 20);
    expect(more).toBeGreaterThan(fewer);
  });

  it('returns a sane (positive) estimate for each radius preset', () => {
    for (const preset of TRIP_RADIUS_PRESETS) {
      expect(estimateTripDownloadBytes(preset.radiusMeters, 16)).toBeGreaterThan(0);
    }
  });
});

describe('computeTripExpiresAt', () => {
  it('dated — endDate + TRIP_END_GRACE_MS', () => {
    const endDateMs = new Date('2026-07-27T00:00:00').getTime();
    expect(computeTripExpiresAt('2026-07-27')).toBe(endDateMs + TRIP_END_GRACE_MS);
  });
});

describe('shouldPreRefreshTrip', () => {
  const TODAY = '2026-07-19';

  it('true the day before departure, online, not yet refreshed', () => {
    expect(shouldPreRefreshTrip(makeTrip({ startDate: '2026-07-20' }), TODAY, true)).toBe(true);
  });

  it('true on or after the start date too (tolerates a skipped day)', () => {
    expect(shouldPreRefreshTrip(makeTrip({ startDate: '2026-07-19', endDate: '2026-07-26' }), TODAY, true)).toBe(true);
    expect(shouldPreRefreshTrip(makeTrip({ startDate: '2026-07-15', endDate: '2026-07-26' }), TODAY, true)).toBe(true);
  });

  it('false when offline', () => {
    expect(shouldPreRefreshTrip(makeTrip({ startDate: '2026-07-20' }), TODAY, false)).toBe(false);
  });

  it('false for a trip missing a date', () => {
    expect(shouldPreRefreshTrip(makeTrip({ startDate: undefined }), TODAY, true)).toBe(false);
    expect(shouldPreRefreshTrip(makeTrip({ startDate: '2026-07-20', endDate: undefined }), TODAY, true)).toBe(false);
  });

  it('false when already pre-refreshed', () => {
    expect(shouldPreRefreshTrip(makeTrip({ startDate: '2026-07-20', preRefreshedAt: Date.now() }), TODAY, true)).toBe(false);
  });

  it('false well before the window (more than a day out)', () => {
    expect(shouldPreRefreshTrip(makeTrip({ startDate: '2026-07-25' }), TODAY, true)).toBe(false);
  });

  it('false once the trip\'s endDate has passed', () => {
    expect(shouldPreRefreshTrip(makeTrip({ startDate: '2026-07-01', endDate: '2026-07-10' }), TODAY, true)).toBe(false);
  });
});

describe('off-grid windows are not trips to refresh (KAN-598)', () => {
  it('leaves an open window alone: it ends at its own time', () => {
    const window = makeTrip({ kind: 'offgrid', startDate: '2026-07-19', endDate: undefined });
    expect(shouldPreRefreshTrip(window, '2026-07-19', true)).toBe(false);
  });
});

describe('downloadTripArea', () => {
  it('requests exactly the curated POI allowlist', async () => {
    mockSearchOsmPlaces.mockResolvedValue(SOME_PLACE);

    await downloadTripArea({ lat: 1, lng: 2 }, 15_000, 'ta_1', 1_800_000_000_000);

    expect(mockSearchOsmPlaces).toHaveBeenCalledTimes(1);
    const [lat, lng, poiTypes, radius] = mockSearchOsmPlaces.mock.calls[0];
    expect(lat).toBe(1);
    expect(lng).toBe(2);
    expect(radius).toBe(15_000);
    expect(new Set(poiTypes)).toEqual(new Set([
      ...ALL_POI_TYPES,
      ...SUPPORTED_GOOGLE_PLACE_TYPES,
    ]));
    expect(poiTypes.every((type: string) => (
      (ALL_POI_TYPES as readonly string[]).includes(type)
      || (SUPPORTED_GOOGLE_PLACE_TYPES as readonly string[]).includes(type)
    ))).toBe(true);
    expect(poiTypes).not.toContain('climbing_gym');
  });

  it('dedupes overlap between built-in and curated POI types', () => {
    const poiTypes = getAreaDownloadPoiTypes();

    expect(poiTypes.filter((t: string) => t === 'gym')).toHaveLength(1);
  });

  it('passes every returned place tagged with cacheAreaId/expiresAt to writeTripAreaPlaces, and returns the written count', async () => {
    mockSearchOsmPlaces.mockResolvedValue({
      atm: [{ osmId: 'node/1', name: 'ATM', isGenericName: false, lat: 1, lng: 2, distanceMeters: 10 }],
      cafe: [{ osmId: 'node/2', name: 'Cafe', isGenericName: false, lat: 1, lng: 2, distanceMeters: 20 }],
    });

    const count = await downloadTripArea({ lat: 1, lng: 2 }, 15_000, 'ta_1', 1_800_000_000_000);

    expect(count).toBe(2);
    expect(mockWriteTripAreaPlaces).toHaveBeenCalledWith(
      'ta_1', 1_800_000_000_000,
      expect.arrayContaining([
        expect.objectContaining({ poiType: 'atm' }),
        expect.objectContaining({ poiType: 'cafe' }),
      ]),
    );
  });

  it('throws when searchOsmPlacesStrict fails — a user-initiated action must surface the error, not swallow it', async () => {
    mockSearchOsmPlaces.mockRejectedValue(new Error('network down'));
    await expect(downloadTripArea({ lat: 1, lng: 2 }, 15_000, 'ta_1', 1_800_000_000_000)).rejects.toThrow('network down');
  });

  it('throws instead of persisting a "successful" empty result — indistinguishable from a soft failure otherwise', async () => {
    mockSearchOsmPlaces.mockResolvedValue({});
    await expect(downloadTripArea({ lat: 1, lng: 2 }, 15_000, 'ta_1', 1_800_000_000_000))
      .rejects.toThrow('Area download returned no places');
    // Must not touch any existing rows for this cacheAreaId before knowing the new fetch actually found something.
    expect(mockWriteTripAreaPlaces).not.toHaveBeenCalled();
  });

  it('propagates a write failure (e.g. a rolled-back transaction) instead of swallowing it', async () => {
    mockSearchOsmPlaces.mockResolvedValue(SOME_PLACE);
    mockWriteTripAreaPlaces.mockImplementationOnce(() => { throw new Error('disk full'); });

    await expect(downloadTripArea({ lat: 1, lng: 2 }, 15_000, 'ta_1', 1_800_000_000_000))
      .rejects.toThrow('disk full');
  });
});

/** One served place, as POST /poi/area sends it. */
function servedPlace(id: string, extra: Record<string, unknown> = {}) {
  return {
    poi_id: id, source: 'overture', name: `Place ${id}`, name_local: `Local ${id}`, name_local_lang: 'pt',
    names: {}, country_code: 'PT', area_name: 'Faro', lat: 37.02, lng: -7.93, primary_poi_type: 'cafe',
    brand: null, floor: null, open_min: null, close_min: null, attributes: {}, ...extra,
  };
}

describe('downloadTripAreaFromApi (KAN-600)', () => {
  const CENTRE = { lat: 37.0179, lng: -7.9304 };

  it('reads every page, then writes the whole area in one replacement', async () => {
    mockArea
      .mockResolvedValueOnce({ results: { cafe: [servedPlace('a')] }, nextCursor: 4 })
      .mockResolvedValueOnce({ results: { cafe: [servedPlace('b')], pharmacy: [servedPlace('c', { primary_poi_type: 'pharmacy' })] }, nextCursor: null });

    await expect(downloadTripAreaWithCloudflare(CENTRE, 15_000, 'ta_1', 100)).resolves.toEqual({ placesWritten: 3 });

    expect(mockArea).toHaveBeenCalledTimes(2);
    expect(mockArea.mock.calls[0].slice(0, 3)).toEqual([CENTRE.lat, CENTRE.lng, 15_000]);
    expect(mockArea.mock.calls.map(call => call[4])).toEqual([0, 4]);
    expect(mockWriteTripAreaPlaces).toHaveBeenCalledTimes(1);
    const [cacheAreaId, expiresAt, places] = mockWriteTripAreaPlaces.mock.calls[0] as [string, number, Array<{ poiType: string; source: unknown }>];
    expect([cacheAreaId, expiresAt]).toEqual(['ta_1', 100]);
    expect(places.map(place => `${place.poiType}:${(place.source as { overture: string }).overture}`).sort())
      .toEqual(['cafe:a', 'cafe:b', 'pharmacy:c']);
    expect(mockSearchOsmPlaces).not.toHaveBeenCalled();
  });

  it('reports that it started after the first page is answered, not before, and not when the API errors', async () => {
    const onStarted = jest.fn();
    mockArea
      .mockImplementationOnce(async () => {
        expect(onStarted).not.toHaveBeenCalled();
        return { results: { cafe: [servedPlace('a')] }, nextCursor: 4 };
      })
      .mockImplementationOnce(async () => {
        expect(onStarted).toHaveBeenCalledTimes(1);
        return { results: { cafe: [servedPlace('b')] }, nextCursor: null };
      });
    await downloadTripAreaWithCloudflare(CENTRE, 5_000, 'ta_1', 100, onStarted);
    expect(onStarted).toHaveBeenCalledTimes(1);

    mockArea.mockReset();
    mockArea.mockRejectedValue(new PoiApiError(500, 'POI API /poi/area failed with 500'));
    const failed = jest.fn();
    await expect(downloadTripAreaWithCloudflare(CENTRE, 5_000, 'ta_2', 100, failed)).rejects.toThrow('failed with 500');
    expect(failed).not.toHaveBeenCalled();
  });

  it('files a place under each type it was served for, and keeps what the API said about it', async () => {
    mockArea.mockResolvedValue({
      results: {
        cafe: [servedPlace('a', { brand: 'Delta', attributes: { food_cuisine: ['portuguese'] } })],
        restaurant: [servedPlace('a', { brand: 'Delta', attributes: { food_cuisine: ['portuguese'] } })],
        bank: [servedPlace('m', { source: 'multibanco' })],
      },
      nextCursor: null,
    });
    await downloadTripAreaWithCloudflare(CENTRE, 5_000, 'ta_1', 100);
    const places = mockWriteTripAreaPlaces.mock.calls[0][2] as Array<Record<string, unknown>>;
    expect(places.filter(place => (place.source as { overture?: string }).overture === 'a').map(place => place.poiType).sort())
      .toEqual(['cafe', 'restaurant']);
    expect(places.find(place => place.poiType === 'cafe')).toMatchObject({
      name: 'Place a', nameLocal: 'Local a', countryCode: 'PT', areaName: 'Faro', brand: 'Delta', restaurantFoodType: 'portuguese',
    });
    expect(places.find(place => place.poiType === 'bank')?.source).toEqual({ brush: 'm' });
  });

  it('asks for every supported type, within what the Worker accepts', async () => {
    mockArea.mockResolvedValue({ results: { cafe: [servedPlace('a')] }, nextCursor: null });
    await downloadTripAreaWithCloudflare(CENTRE, 5_000, 'ta_1', 100);
    const types = mockArea.mock.calls[0][3] as string[];
    expect(types).toEqual(getAreaDownloadPoiTypes());
    expect(types.length).toBeLessThanOrEqual(600);
    expect(types.every(type => type.length > 0 && type.length <= 64)).toBe(true);
  });

  it('does not fall back to OSM, or write anything, when the API answers with an error', async () => {
    mockArea.mockRejectedValue(new PoiApiError(500, 'POI API /poi/area failed with 500'));
    await expect(downloadTripAreaWithCloudflare(CENTRE, 15_000, 'ta_1', 100)).rejects.toThrow('failed with 500');
    expect(mockSearchOsmPlaces).not.toHaveBeenCalled();
    expect(mockWriteTripAreaPlaces).not.toHaveBeenCalled();
  });

  it('writes nothing when a later page fails, so an existing area is left as it was', async () => {
    mockArea
      .mockResolvedValueOnce({ results: { cafe: [servedPlace('a')] }, nextCursor: 4 })
      .mockRejectedValueOnce(new PoiApiError(429, 'rate limited'));
    await expect(downloadTripAreaWithCloudflare(CENTRE, 15_000, 'ta_1', 100)).rejects.toThrow('rate limited');
    expect(mockWriteTripAreaPlaces).not.toHaveBeenCalled();
    expect(mockSearchOsmPlaces).not.toHaveBeenCalled();
  });

  it('uses OSM only when the API cannot be reached', async () => {
    mockArea.mockRejectedValue(new TypeError('Network request failed'));
    mockSearchOsmPlaces.mockResolvedValue(SOME_PLACE);
    await expect(downloadTripAreaWithCloudflare(CENTRE, 15_000, 'ta_1', 100)).resolves.toMatchObject({ placesWritten: 1 });
    expect(mockSearchOsmPlaces).toHaveBeenCalledTimes(1);

    const timeout = Object.assign(new Error('Aborted'), { name: 'AbortError' });
    mockArea.mockRejectedValue(timeout);
    mockSearchOsmPlaces.mockClear();
    await downloadTripAreaWithCloudflare(CENTRE, 15_000, 'ta_1', 100);
    expect(mockSearchOsmPlaces).toHaveBeenCalledTimes(1);
  });

  it('reports an area with no places at all as a failed download, without writing or asking OSM', async () => {
    mockArea.mockResolvedValue({ results: {}, nextCursor: null });
    await expect(downloadTripAreaWithCloudflare(CENTRE, 15_000, 'ta_1', 100)).rejects.toBeInstanceOf(EmptyAreaError);
    expect(mockWriteTripAreaPlaces).not.toHaveBeenCalled();
    expect(mockSearchOsmPlaces).not.toHaveBeenCalled();
  });

  it('does not call an empty OSM fallback our answer: Overpass can answer empty when it is only busy (KAN-576)', async () => {
    mockArea.mockRejectedValue(new TypeError('Network request failed'));
    mockSearchOsmPlaces.mockResolvedValue({});
    const error = await downloadTripAreaWithCloudflare(CENTRE, 15_000, 'ta_1', 100).then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(EmptyAreaError);
  });

  it('stops a cursor that never ends', async () => {
    mockArea.mockResolvedValue({ results: { cafe: [servedPlace('a')] }, nextCursor: 1 });
    await expect(downloadTripAreaWithCloudflare(CENTRE, 15_000, 'ta_1', 100)).rejects.toThrow('did not end');
    expect(mockWriteTripAreaPlaces).not.toHaveBeenCalled();
  });
});

describe('getCloudflareTripExportSize', () => {
  it('returns the exact ready R2 export size and leaves unavailable coverage undefined', async () => {
    mockCoverage.mockResolvedValueOnce({ status: 'ready', placeId: 'place-1', buildId: 'build-1', exportBytes: 123_456 });
    await expect(getCloudflareTripExportSize({ lat: 1, lng: 2 })).resolves.toBe(123_456);

    mockCoverage.mockResolvedValueOnce({ status: 'building', placeId: 'place-1' });
    await expect(getCloudflareTripExportSize({ lat: 1, lng: 2 })).resolves.toBeUndefined();
  });

  it('formats exact export sizes for the confirmation UI', () => {
    expect(formatTripDownloadSize(123_456)).toBe('123 KB');
    expect(formatTripDownloadSize(1_250_000)).toBe('1.3 MB');
  });
});

describe('downloadAreaSnapshot (KAN-237 — shared by trip and mall snapshot downloads)', () => {
  it('requests exactly the given poiTypes (no union/derivation — caller decides the set)', async () => {
    mockSearchOsmPlaces.mockResolvedValue(SOME_PLACE);

    await downloadAreaSnapshot({ lat: 5, lng: 6 }, 300, 'mall_snapshot', 1_800_000_000_000, ['atm', 'cafe']);

    expect(mockSearchOsmPlaces).toHaveBeenCalledWith(5, 6, ['atm', 'cafe'], 300, expect.any(Number));
  });

  it('writes results tagged with the given cacheAreaId/expiresAt and returns the written count', async () => {
    mockSearchOsmPlaces.mockResolvedValue({
      atm: [{ osmId: 'node/1', name: 'ATM', isGenericName: false, lat: 5, lng: 6, distanceMeters: 5 }],
    });

    const count = await downloadAreaSnapshot({ lat: 5, lng: 6 }, 300, 'mall_snapshot', 1_800_000_000_000, ['atm']);

    expect(count).toBe(1);
    expect(mockWriteTripAreaPlaces).toHaveBeenCalledWith(
      'mall_snapshot', 1_800_000_000_000,
      [expect.objectContaining({ poiType: 'atm' })],
    );
  });

  it('throws instead of persisting a "successful" empty result', async () => {
    mockSearchOsmPlaces.mockResolvedValue({});
    await expect(downloadAreaSnapshot({ lat: 5, lng: 6 }, 300, 'mall_snapshot', 1_800_000_000_000, ['atm']))
      .rejects.toThrow('Area download returned no places');
  });
});

describe('refreshTripArea', () => {
  it('re-downloads and bumps Firestore expiresAt/preRefreshedAt', async () => {
    mockArea.mockResolvedValue({ results: { cafe: [servedPlace('a')] }, nextCursor: null });
    const trip = makeTrip({ endDate: '2026-07-27' });

    await refreshTripArea('uid-1', trip);

    expect(mockArea.mock.calls[0].slice(0, 3)).toEqual([trip.centerLat, trip.centerLng, trip.areaRadius]);
    expect(mockSearchOsmPlaces).not.toHaveBeenCalled();
    expect(mockUpdateTrip).toHaveBeenCalledWith('uid-1', 'trip-1', {
      expiresAt: computeTripExpiresAt('2026-07-27'),
      preRefreshedAt: expect.any(Number),
    });
  });

  it('keeps the places the trip had when our API now knows none there, and stays due for another try (KAN-576)', async () => {
    mockArea.mockResolvedValue({ results: {}, nextCursor: null });
    await expect(refreshTripArea('uid-1', makeTrip({ endDate: '2026-07-27' }))).rejects.toBeInstanceOf(EmptyAreaError);
    expect(mockWriteTripAreaPlaces).not.toHaveBeenCalled();
    expect(mockSearchOsmPlaces).not.toHaveBeenCalled();
    expect(mockUpdateTrip).not.toHaveBeenCalled();
  });
});

describe('refreshTripArea with an old region-size trip', () => {
  it('learns it at the largest size and records that size, instead of asking for a radius the API refuses', async () => {
    mockArea.mockResolvedValue({ results: { cafe: [servedPlace('a')] }, nextCursor: null });
    const trip = makeTrip({ endDate: '2026-07-27', areaRadius: 40_000 });

    await refreshTripArea('uid-1', trip);

    expect(mockArea.mock.calls[0].slice(0, 3)).toEqual([trip.centerLat, trip.centerLng, 15_000]);
    expect(mockUpdateTrip).toHaveBeenCalledWith('uid-1', 'trip-1', expect.objectContaining({ areaRadius: 15_000 }));
  });

  it('leaves the stored radius alone when it is one a size offers', async () => {
    mockArea.mockResolvedValue({ results: { cafe: [servedPlace('a')] }, nextCursor: null });
    await refreshTripArea('uid-1', makeTrip({ endDate: '2026-07-27', areaRadius: 5_000 }));
    expect(mockUpdateTrip.mock.calls[0][2]).not.toHaveProperty('areaRadius');
  });
});

describe('refreshTripArea on an off-grid window (KAN-598)', () => {
  it('learns it again and keeps the time it ends at', async () => {
    mockArea.mockResolvedValue({ results: { cafe: [servedPlace('a')] }, nextCursor: null });
    const window = makeTrip({ kind: 'offgrid', endDate: undefined, areaRadius: 5_000, expiresAt: 1_234 });

    await refreshTripArea('uid-1', window);

    expect(mockWriteTripAreaPlaces.mock.calls[0].slice(0, 2)).toEqual(['ta_123', 1_234]);
    expect(mockUpdateTrip).toHaveBeenCalledWith('uid-1', 'trip-1', expect.objectContaining({ expiresAt: 1_234 }));
  });
});

describe('checkAndRunTripPreRefresh', () => {
  it('only refreshes trips that are due', async () => {
    mockArea.mockResolvedValue({ results: { cafe: [servedPlace('a')] }, nextCursor: null });
    const due = makeTrip({ id: 'due', startDate: '2026-07-20' });
    const notDue = makeTrip({ id: 'not-due', startDate: '2026-08-20' });

    await checkAndRunTripPreRefresh('uid-1', [due, notDue]);

    expect(mockUpdateTrip).toHaveBeenCalledTimes(1);
    expect(mockUpdateTrip).toHaveBeenCalledWith('uid-1', 'due', expect.anything());
  });

  it('isolates a failing trip\'s refresh — other trips still get refreshed', async () => {
    mockArea
      .mockRejectedValueOnce(new PoiApiError(500, 'API down'))
      .mockResolvedValueOnce({ results: { cafe: [servedPlace('a')] }, nextCursor: null });
    const failing = makeTrip({ id: 'failing', startDate: '2026-07-20' });
    const ok      = makeTrip({ id: 'ok', startDate: '2026-07-19' });

    await expect(checkAndRunTripPreRefresh('uid-1', [failing, ok])).resolves.toBeUndefined();

    expect(mockUpdateTrip).toHaveBeenCalledTimes(1);
    expect(mockUpdateTrip).toHaveBeenCalledWith('uid-1', 'ok', expect.anything());
  });

  it('does nothing when offline', async () => {
    mockNetInfoFetch.mockResolvedValue({ isConnected: false });
    const due = makeTrip({ id: 'due', startDate: '2026-07-20' });

    await checkAndRunTripPreRefresh('uid-1', [due]);

    expect(mockArea).not.toHaveBeenCalled();
    expect(mockSearchOsmPlaces).not.toHaveBeenCalled();
    expect(mockUpdateTrip).not.toHaveBeenCalled();
  });
});
