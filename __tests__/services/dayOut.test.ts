/**
 * KAN-414 — dayOut.ts: what the app knows about a day out's place.
 *
 * Covers:
 *   - isAtPlace: within DAY_AREA_RADIUS_M is "already there"; no fix is not
 *   - lookupKnownCounts: three / one / none from Brush's own source, no answer
 *     on error; the phone's store answers first inside the held area and the
 *     source is asked only for kinds it holds none of; bank asked with brand
 *   - zero habitat-cache writes and zero area downloads (AC 3)
 *   - bringAlongCandidates / tasksThePlaceServes (AC 13)
 *   - no branch keys on tourism types (AC 8)
 */

jest.mock('../../src/services/habitatCache');

const mockPoiAll = jest.fn();
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflarePoiAllProxy: (...args: unknown[]) => mockPoiAll(...args),
}));

const mockDownloadTripArea = jest.fn();
const mockDownloadAreaSnapshot = jest.fn();
jest.mock('../../src/services/tripDownload', () => ({
  downloadTripArea: (...args: unknown[]) => mockDownloadTripArea(...args),
  downloadAreaSnapshot: (...args: unknown[]) => mockDownloadAreaSnapshot(...args),
}));

import * as fs from 'fs';
import * as path from 'path';
import * as habitatCache from '../../src/services/habitatCache';
import {
  DAY_AREA_RADIUS_M,
  LOOKUP_LIMIT_PER_KIND,
  bringAlongCandidates,
  isAtPlace,
  isPlenty,
  lookupKnownCounts,
  placeKindKey,
  tasksThePlaceServes,
} from '../../src/services/dayOut';
import type { Task } from '../../src/types';

const queryHabitatCache = habitatCache.queryHabitatCache as jest.Mock;

// Lisbon centre and Belém are about 6 km apart: Belém is outside the held 5 km.
const LISBON = { lat: 38.7223, lng: -9.1393 };
const BELEM = { lat: 38.6971, lng: -9.2063 };
// ~860 m from LISBON: already there, and inside the held area.
const NEAR_LISBON = { lat: 38.7300, lng: -9.1400 };

function rows(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));
}

function task(overrides: Partial<Task>): Task {
  return { id: 't', title: 'x', category: 'errands', done: false, createdAt: {} as Task['createdAt'], ...overrides } as Task;
}

beforeEach(() => {
  jest.clearAllMocks();
  queryHabitatCache.mockReturnValue({});
});

describe('isAtPlace', () => {
  it('is true within the day area and false beyond it', () => {
    expect(isAtPlace(LISBON, NEAR_LISBON)).toBe(true);
    expect(isAtPlace(LISBON, BELEM)).toBe(false);
  });

  it('is false with no fix', () => {
    expect(isAtPlace(null, BELEM)).toBe(false);
  });

  it('uses a 1500 m day area', () => {
    expect(DAY_AREA_RADIUS_M).toBe(1_500);
  });
});

describe('lookupKnownCounts — Brush source', () => {
  it('counts three, one and none, one request for every kind', async () => {
    mockPoiAll.mockResolvedValue({ results: { atm: rows(3), pharmacy: rows(1), florist: [] } });

    const counts = await lookupKnownCounts(
      BELEM,
      [{ poi: 'atm' }, { poi: 'pharmacy' }, { poi: 'florist' }],
      LISBON,
    );

    expect(counts).toEqual({ atm: 3, pharmacy: 1, florist: 0 });
    expect(mockPoiAll).toHaveBeenCalledTimes(1);
    const [lat, lng, radius, requests] = mockPoiAll.mock.calls[0];
    expect([lat, lng, radius]).toEqual([BELEM.lat, BELEM.lng, DAY_AREA_RADIUS_M]);
    expect(requests).toEqual([
      { key: 'atm', type: 'atm' },
      { key: 'pharmacy', type: 'pharmacy' },
      { key: 'florist', type: 'florist' },
    ]);
  });

  it('gives no answer (null) when the request fails', async () => {
    mockPoiAll.mockRejectedValue(new Error('offline'));
    const counts = await lookupKnownCounts(BELEM, [{ poi: 'atm' }], LISBON);
    expect(counts).toEqual({ atm: null });
  });

  it('gives no answer for a kind the response leaves out', async () => {
    mockPoiAll.mockResolvedValue({ results: {} });
    const counts = await lookupKnownCounts(BELEM, [{ poi: 'atm' }], LISBON);
    expect(counts).toEqual({ atm: null });
  });

  it('asks for a bank by its brand', async () => {
    mockPoiAll.mockResolvedValue({ results: { 'bank:CGD': rows(2) } });
    const counts = await lookupKnownCounts(BELEM, [{ poi: 'bank', poiBrand: 'CGD' }], LISBON);
    expect(mockPoiAll.mock.calls[0][3]).toEqual([{ key: 'bank:CGD', type: 'bank', brand: 'CGD' }]);
    expect(counts).toEqual({ 'bank:CGD': 2 });
  });

  it('asks the source when there is no fix', async () => {
    mockPoiAll.mockResolvedValue({ results: { atm: rows(1) } });
    await lookupKnownCounts(NEAR_LISBON, [{ poi: 'atm' }], null);
    expect(queryHabitatCache).not.toHaveBeenCalled();
    expect(mockPoiAll).toHaveBeenCalledTimes(1);
  });

  it('asks nothing for no kinds', async () => {
    expect(await lookupKnownCounts(BELEM, [], LISBON)).toEqual({});
    expect(mockPoiAll).not.toHaveBeenCalled();
  });
});

describe('lookupKnownCounts — the phone answers first inside the held area', () => {
  it('makes no request when the phone holds every kind', async () => {
    queryHabitatCache.mockReturnValue({ atm: rows(4), pharmacy: rows(1) });
    const counts = await lookupKnownCounts(NEAR_LISBON, [{ poi: 'atm' }, { poi: 'pharmacy' }], LISBON);
    expect(counts).toEqual({ atm: 4, pharmacy: 1 });
    expect(mockPoiAll).not.toHaveBeenCalled();
  });

  it('asks the source only for kinds the phone holds none of', async () => {
    queryHabitatCache.mockReturnValue({ atm: rows(2) });
    mockPoiAll.mockResolvedValue({ results: { florist: [] } });
    const counts = await lookupKnownCounts(NEAR_LISBON, [{ poi: 'atm' }, { poi: 'florist' }], LISBON);
    expect(counts).toEqual({ atm: 2, florist: 0 });
    expect(mockPoiAll.mock.calls[0][3]).toEqual([{ key: 'florist', type: 'florist' }]);
  });
});

describe('lookups store nothing (AC 3)', () => {
  it('never writes the habitat cache or downloads an area', async () => {
    queryHabitatCache.mockReturnValue({ atm: rows(1) });
    mockPoiAll.mockResolvedValue({ results: { florist: rows(1), atm: rows(1) } });
    await lookupKnownCounts(NEAR_LISBON, [{ poi: 'atm' }, { poi: 'florist' }], LISBON);
    await lookupKnownCounts(BELEM, [{ poi: 'atm' }], LISBON);

    expect(habitatCache.upsertPlace).not.toHaveBeenCalled();
    expect(habitatCache.upsertTripPlace).not.toHaveBeenCalled();
    expect(habitatCache.writeTripAreaPlaces).not.toHaveBeenCalled();
    expect(habitatCache.recordLiveResult).not.toHaveBeenCalled();
    expect(mockDownloadTripArea).not.toHaveBeenCalled();
    expect(mockDownloadAreaSnapshot).not.toHaveBeenCalled();
  });
});

describe('bring along (AC 13)', () => {
  const open = [
    task({ id: 'cash', poi: 'atm' }),
    task({ id: 'meds', poi: 'pharmacy' }),
    task({ id: 'done', poi: 'atm', done: true }),
    task({ id: 'noplace' }),
    task({ id: 'other-day', poi: 'atm', outingId: 'o-2' }),
    task({ id: 'sushi', poi: 'restaurant', restaurantFoodType: 'sushi' as Task['restaurantFoodType'] }),
    task({ id: 'zara', poi: 'store', poiBrand: 'ZARA' }),
    task({ id: 'named', poi: 'gym', poiNameQuery: 'Fitness Hut Belém' }),
  ];

  it('offers only open tasks with a type the lookup can check, and never one in another day', () => {
    expect(bringAlongCandidates(open).map(t => t.id)).toEqual(['cash', 'meds']);
  });

  it('keeps only those the place serves', () => {
    const served = tasksThePlaceServes(bringAlongCandidates(open), { atm: 2, pharmacy: 0 });
    expect(served.map(t => t.id)).toEqual(['cash']);
  });

  it('offers nothing when there was no answer', () => {
    expect(tasksThePlaceServes(bringAlongCandidates(open), { atm: null })).toEqual([]);
  });
});

describe('placeKindKey', () => {
  it('keys gym and bank by brand, every other type by type alone', () => {
    expect(placeKindKey({ poi: 'bank', poiBrand: 'CGD' })).toBe('bank:CGD');
    expect(placeKindKey({ poi: 'gym', poiBrand: 'Fitness Hut' })).toBe('gym:Fitness Hut');
    expect(placeKindKey({ poi: 'historical_landmark' })).toBe('historical_landmark');
    expect(placeKindKey({ poi: 'gym' })).toBe('gym');
  });
});

describe('tourism types take the errand path (AC 8)', () => {
  it('looks up a landmark exactly like an ATM', async () => {
    mockPoiAll.mockResolvedValue({ results: { historical_landmark: rows(2), atm: rows(2) } });
    const counts = await lookupKnownCounts(BELEM, [{ poi: 'historical_landmark' }, { poi: 'atm' }], LISBON);
    expect(counts).toEqual({ historical_landmark: 2, atm: 2 });
  });

  it('has no branch on tourism types in the day-out code', () => {
    for (const file of ['src/services/dayOut.ts', 'src/hooks/useGoOut.ts', 'src/services/firestore/outings.ts']) {
      const src = fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');
      expect(src).not.toMatch(/tourism|isTourist|landmark/i);
    }
  });
});

describe('isPlenty (KAN-573): a capped count is never shown as a number', () => {
  it('is plenty at and above the lookup cap, a number below it', () => {
    expect(LOOKUP_LIMIT_PER_KIND).toBe(20);
    expect(isPlenty(19)).toBe(false);
    expect(isPlenty(20)).toBe(true);
    expect(isPlenty(34)).toBe(true);
  });
});
