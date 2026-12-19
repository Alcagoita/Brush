/**
 * KAN-600 — two trips over the same streets share places.
 *
 * Run against a real SQLite (Node's), because the point is what the statements
 * do to rows that belong to more than one trip.
 */
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock'),
);
jest.mock('../../src/services/placesFunctions', () => ({}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({}));

let mockSqlite: any;
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync: (sql: string) => mockSqlite.exec(sql),
    runSync: (sql: string, params: unknown[] = []) => mockSqlite.prepare(sql).run(...params),
    getAllSync: (sql: string, params: unknown[] = []) => mockSqlite.prepare(sql).all(...params),
    getFirstSync: (sql: string, params: unknown[] = []) => mockSqlite.prepare(sql).get(...params) ?? null,
    withTransactionSync: (task: () => void) => {
      mockSqlite.exec('BEGIN');
      try { task(); mockSqlite.exec('COMMIT'); } catch (err) { mockSqlite.exec('ROLLBACK'); throw err; }
    },
  }),
}));

import {
  __resetHabitatDbForTests,
  deleteExpiredTripPlaces,
  deleteTripAreaPlaces,
  setAreaExpiry,
  tripAreaOnPhone,
  upsertPlace,
  writeTripAreaPlaces,
} from '../../src/services/habitatCache';

const { DatabaseSync } = (process as any).getBuiltinModule('node:sqlite');

const DAY = 86_400_000;
const cafe = { poiType: 'cafe', name: 'Café Central', lat: 38.7, lng: -9.1, source: { overture: 'o-1' } };
const bank = { poiType: 'bank', name: 'Banco', lat: 38.8, lng: -9.2, source: { overture: 'o-2' } };

const places = () => mockSqlite.prepare('SELECT name, cache_area_id, expires_at FROM habitat_places ORDER BY name').all();

beforeEach(() => {
  mockSqlite = new DatabaseSync(':memory:');
  __resetHabitatDbForTests();
});

it('knows both trips\' areas when they share every place', () => {
  writeTripAreaPlaces('first', Date.now() + DAY, [cafe]);
  writeTripAreaPlaces('second', Date.now() + 2 * DAY, [cafe]);

  expect(tripAreaOnPhone('first')).toBe(true);
  expect(tripAreaOnPhone('second')).toBe(true);
  expect(places()).toHaveLength(1);
});

it('keeps the places the other trip needs when one trip is removed', () => {
  writeTripAreaPlaces('first', Date.now() + DAY, [cafe, bank]);
  writeTripAreaPlaces('second', Date.now() + 2 * DAY, [cafe]);

  deleteTripAreaPlaces('first');

  expect(places().map((p: any) => p.name)).toEqual(['Café Central']);
  expect(tripAreaOnPhone('first')).toBe(false);
  expect(tripAreaOnPhone('second')).toBe(true);
});

it('refreshing one trip leaves the other\'s places alone', () => {
  writeTripAreaPlaces('first', Date.now() + DAY, [cafe]);
  writeTripAreaPlaces('second', Date.now() + DAY, [cafe]);

  writeTripAreaPlaces('first', Date.now() + DAY, [bank]);

  expect(tripAreaOnPhone('second')).toBe(true);
  expect(places()).toHaveLength(2);
});

it('moves a trip\'s date either way without cutting a shared place short', () => {
  const soon = Date.now() + DAY;
  const later = Date.now() + 9 * DAY;
  writeTripAreaPlaces('first', later, [cafe, bank]);
  writeTripAreaPlaces('second', Date.now() + 5 * DAY, [cafe]);

  setAreaExpiry('first', soon);

  const [banco, central] = places();
  expect(banco.expires_at).toBe(soon);
  expect(central.expires_at).toBeGreaterThan(soon);
});

it('drops an ended trip\'s places and keeps what a later trip still needs', () => {
  writeTripAreaPlaces('over', Date.now() - DAY, [cafe, bank]);
  writeTripAreaPlaces('ahead', Date.now() + DAY, [cafe]);

  deleteExpiredTripPlaces();

  expect(places().map((p: any) => [p.name, p.cache_area_id])).toEqual([['Café Central', 'ahead']]);
  expect(tripAreaOnPhone('over')).toBe(false);
});

it('leaves an ordinary place, in no trip, untouched by all of it', () => {
  upsertPlace(bank);
  writeTripAreaPlaces('first', Date.now() - DAY, [cafe]);

  deleteExpiredTripPlaces();
  deleteTripAreaPlaces('first');

  expect(places().map((p: any) => [p.name, p.cache_area_id, p.expires_at])).toEqual([['Banco', null, null]]);
});

it('learns which trip a place saved before this change belongs to', () => {
  writeTripAreaPlaces('old', Date.now() + DAY, [cafe]);
  mockSqlite.exec('DROP TABLE habitat_place_areas');
  __resetHabitatDbForTests();

  expect(tripAreaOnPhone('old')).toBe(true);
});
