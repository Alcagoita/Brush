/**
 * KAN-509 — the habitat cache keeps a place's opening window, on real SQLite,
 * so a favourite read back from the phone still knows whether it is open.
 * Same harness as habitatCacheFloor.test.ts.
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

import {
  __resetHabitatDbForTests, getHabitatPlaceById, queryHabitatCache, recordLiveResult, upsertPlace,
} from '../../src/services/habitatCache';
import { isOpenNow } from '../../src/services/openingHours';

const AT = { lat: 38.7546, lng: -9.1882 };

beforeEach(() => {
  resetNodeSqlite();
  __resetHabitatDbForTests();
});

const columns = () =>
  (nodeSqlite().prepare('PRAGMA table_info(habitat_places)').all() as Array<{ name: string }>).map(c => c.name);

describe('habitat_places opening window on real SQLite', () => {
  it('adds the columns to an older cache, its rows reading as unknown hours', () => {
    nodeSqlite().exec(`
      CREATE TABLE habitat_places (
        id TEXT PRIMARY KEY, poi_type TEXT NOT NULL, name TEXT NOT NULL,
        is_generic_name INTEGER NOT NULL DEFAULT 0, lat REAL NOT NULL, lng REAL NOT NULL,
        google_place_id TEXT, osm_id TEXT, brand TEXT,
        osm_fetched_at INTEGER NOT NULL, last_matched_at INTEGER NOT NULL
      );
      INSERT INTO habitat_places (id, poi_type, name, lat, lng, osm_id, osm_fetched_at, last_matched_at)
      VALUES ('hp_old', 'cafe', 'Café Marés', ${AT.lat}, ${AT.lng}, 'node/1', 1, 1);
    `);
    const [place] = queryHabitatCache(AT.lat, AT.lng, ['cafe'], 200).cafe;
    expect(columns()).toEqual(expect.arrayContaining(['open_min', 'close_min']));
    expect([place.openMin, place.closeMin]).toEqual([null, null]);
    // Unknown hours keep the existing policy: treated as open.
    expect(isOpenNow(place, new Date(2026, 11, 9, 23, 0))).toBe(true);
  });

  it('stores a live window, reads it back, and a closed place reads closed', () => {
    const id = upsertPlace({ poiType: 'cafe', name: 'Café Marés', ...AT, source: { overture: 'ov-1' }, openMin: 8 * 60, closeMin: 19 * 60 });
    const [place] = queryHabitatCache(AT.lat, AT.lng, ['cafe'], 200).cafe;
    expect([place.openMin, place.closeMin]).toEqual([480, 1140]);
    expect(getHabitatPlaceById(id)?.closeMin).toBe(1140);
    expect(isOpenNow(place, new Date(2026, 11, 9, 22, 0))).toBe(false);
    expect(isOpenNow(place, new Date(2026, 11, 9, 12, 0))).toBe(true);
  });

  it('keeps a known window when a later sighting has none, and takes a new one', () => {
    upsertPlace({ poiType: 'cafe', name: 'Café Marés', ...AT, source: { overture: 'ov-1' }, openMin: 480, closeMin: 1140 });
    upsertPlace({ poiType: 'cafe', name: 'Café Marés', ...AT, source: { osm: 'node/9' } });
    expect(queryHabitatCache(AT.lat, AT.lng, ['cafe'], 200).cafe[0].closeMin).toBe(1140);
    recordLiveResult({ poiType: 'cafe', name: 'Café Marés', ...AT, source: { overture: 'ov-1' }, openMin: 540, closeMin: 1200 });
    expect(queryHabitatCache(AT.lat, AT.lng, ['cafe'], 200).cafe.map(p => [p.openMin, p.closeMin])).toEqual([[540, 1200]]);
  });
});
