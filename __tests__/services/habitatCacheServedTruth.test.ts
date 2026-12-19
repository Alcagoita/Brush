/**
 * KAN-600 review — the cache keeps what Brush's API served, on real SQLite.
 * The API's answer is the truth (CLAUDE.md): nothing is guessed from a served
 * place's name. Only the Overpass fallback, with no API in front of it, is
 * allowed that.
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
  __resetHabitatDbForTests, getHabitatPlaceById, queryHabitatCache, writeTripAreaPlaces,
} from '../../src/services/habitatCache';

const AT = { lat: 38.7546, lng: -9.1882 };

beforeEach(() => {
  resetNodeSqlite();
  __resetHabitatDbForTests();
});

function cached(type: string) {
  return queryHabitatCache(AT.lat, AT.lng, [type], 500)[type][0];
}

describe('what the API served stays as served', () => {
  it('leaves a restaurant without a cuisine when the API sent none, even if the name suggests one', () => {
    writeTripAreaPlaces('ta_1', Date.now() + 1e6, [
      { poiType: 'restaurant', name: "McDonald's", ...AT, source: { overture: 'ov-1' } },
    ]);
    expect(nodeSqlite().prepare('SELECT restaurant_food_type AS v FROM habitat_places').get()).toEqual({ v: null });
    expect(cached('restaurant').restaurantFoodType).toBeUndefined();
  });

  it('keeps the cuisine the API did send', () => {
    writeTripAreaPlaces('ta_1', Date.now() + 1e6, [
      { poiType: 'restaurant', name: 'Casa', ...AT, source: { overture: 'ov-1' }, restaurantFoodType: 'italian' },
    ]);
    expect(cached('restaurant').restaurantFoodType).toBe('italian');
  });

  it('leaves a store without a subtype when the API sent none', () => {
    writeTripAreaPlaces('ta_1', Date.now() + 1e6, [
      { poiType: 'store', name: 'Pet Outlet', ...AT, source: { brush: 'b-1' } },
    ]);
    expect(nodeSqlite().prepare('SELECT store_subtype AS v FROM habitat_places').get()).toEqual({ v: null });
  });

  it('serves a null brand as null and never works one out from the name', () => {
    writeTripAreaPlaces('ta_1', Date.now() + 1e6, [
      { poiType: 'store', name: 'Zara', ...AT, source: { overture: 'ov-zara' }, brand: null },
    ]);
    const place = cached('store');
    expect(place.brand).toBeNull();
    expect(getHabitatPlaceById(place.placeId)?.brand).toBeNull();
  });

  it('keeps the brand the API did send', () => {
    writeTripAreaPlaces('ta_1', Date.now() + 1e6, [
      { poiType: 'store', name: 'Zara Colombo', ...AT, source: { overture: 'ov-zara' }, brand: 'Zara' },
    ]);
    expect(cached('store').brand).toBe('Zara');
  });
});

describe('the Overpass fallback may still guess', () => {
  it('infers a cuisine and a brand from the name of an OSM-only row', () => {
    writeTripAreaPlaces('ta_1', Date.now() + 1e6, [
      { poiType: 'restaurant', name: "McDonald's", ...AT, source: { osm: 'node/1' } },
      { poiType: 'store', name: 'Zara', lat: AT.lat + 0.0005, lng: AT.lng, source: { osm: 'node/2' } },
    ]);
    expect(cached('restaurant').restaurantFoodType).toBe('burger');
    expect(queryHabitatCache(AT.lat, AT.lng, ['store'], 500).store[0].brand).toBe('Zara');
  });
});
