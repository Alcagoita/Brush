/**
 * KAN-567 — setAreaExpiry on real SQLite (../helpers/expoSqliteNode): a day
 * out's learned place takes the new expiry, and nothing else does.
 */
import { nodeSqlite, resetNodeSqlite } from '../helpers/expoSqliteNode';

jest.mock('expo-sqlite', () => require('../helpers/expoSqliteNode').expoSqliteMock);
jest.mock('../../src/services/maps', () => ({
  getDistanceMeters: jest.requireActual('../../src/services/geoDistance').getDistanceMeters,
  searchNearbyPlaces: jest.fn(),
}));
jest.mock('../../src/services/osmPlaces', () => ({
  searchOsmPlaces: jest.fn().mockResolvedValue({}),
  searchOsmPlacesStrict: jest.fn().mockResolvedValue({}),
  OverpassRateLimitedError: class OverpassRateLimitedError extends Error {},
  OverpassHttpError: class OverpassHttpError extends Error {},
}));

import { __resetHabitatDbForTests, deleteTripAreaPlaces, setAreaExpiry, tripAreaOnPhone, writeTripAreaPlaces } from '../../src/services/habitatCache';

const FARO = { lat: 37.0194, lng: -7.9304 };
const BELEM = { lat: 38.6971, lng: -9.2063 };

function expiries(): Record<string, number | null> {
  const rows = nodeSqlite()
    .prepare('SELECT cache_area_id, expires_at FROM habitat_places ORDER BY cache_area_id')
    .all() as Array<{ cache_area_id: string | null; expires_at: number | null }>;
  return Object.fromEntries(rows.map(row => [row.cache_area_id ?? 'home', row.expires_at]));
}

beforeEach(() => {
  resetNodeSqlite();
  __resetHabitatDbForTests();
  writeTripAreaPlaces('day:o-1', 1_000, [{ poiType: 'cafe', name: 'Café Faro', ...FARO, source: { osm: 'node/1' } }]);
  writeTripAreaPlaces('day:o-2', 2_000, [{ poiType: 'cafe', name: 'Café Belém', ...BELEM, source: { osm: 'node/2' } }]);
});

it('moves only the chosen area to the new expiry', () => {
  setAreaExpiry('day:o-1', 9_000);
  expect(expiries()).toEqual({ 'day:o-1': 9_000, 'day:o-2': 2_000 });
});

it('changes no row for an area it does not hold', () => {
  setAreaExpiry('day:o-unknown', 9_000);
  expect(expiries()).toEqual({ 'day:o-1': 1_000, 'day:o-2': 2_000 });
});

describe('tripAreaOnPhone (KAN-507)', () => {
  it('knows an area with rows on the phone', () => {
    expect(tripAreaOnPhone('day:o-1')).toBe(true);
  });

  it('knows nothing of an area never learned, or deleted', () => {
    expect(tripAreaOnPhone('trip:unknown')).toBe(false);
    deleteTripAreaPlaces('day:o-2');
    expect(tripAreaOnPhone('day:o-2')).toBe(false);
  });
});
