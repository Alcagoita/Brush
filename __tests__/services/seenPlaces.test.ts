/** KAN-708 — marks live on the phone, by task, and never throw. */
const mockRows: any[] = [];
const mockRun = jest.fn();
const mockAll = jest.fn(() => mockRows);
jest.mock('expo-sqlite', () => ({ openDatabaseSync: () => ({ execSync: jest.fn(), closeSync: jest.fn(), getAllSync: mockAll, runSync: mockRun }) }));
jest.mock('../../src/services/crashlytics', () => ({ reportHandledError: jest.fn() }));

import { __resetSeenPlacesForTests, addSeen, dropSeen, forgetSeen, isSeen, keepSeen, seenPlaces } from '../../src/services/seenPlaces';

const jeronimos = { placeId: 'ovt:1', name: 'Mosteiro dos Jerónimos', lat: 38.6979, lng: -9.2061 };
const padrao = { placeId: 'ovt:2', name: 'Padrão dos Descobrimentos', lat: 38.6936, lng: -9.2057 };

beforeEach(() => {
  jest.clearAllMocks();
  mockRows.length = 0;
  mockAll.mockImplementation(() => mockRows);
  mockRun.mockReset();
  __resetSeenPlacesForTests();
});

it('keeps a mark for its own task only, and counts a place once', () => {
  expect(addSeen('t1', jeronimos, 'Jerónimos')).toMatchObject({ ...jeronimos, shown: 'Jerónimos' });
  expect(addSeen('t1', jeronimos, 'Jerónimos')).toBeNull();
  expect(seenPlaces('t1')).toHaveLength(1);
  expect(isSeen('t2', jeronimos)).toBe(false);
  expect(mockRun).toHaveBeenCalledTimes(1);
});

it('knows the same place under the id another source gives it, and not its namesake elsewhere', () => {
  addSeen('t1', jeronimos, 'Jerónimos');
  expect(isSeen('t1', { ...jeronimos, placeId: 'habitat:9' })).toBe(true);
  expect(isSeen('t1', { ...jeronimos, placeId: 'habitat:9', lat: 41 })).toBe(false);
});

it('reads the marks back after a restart', () => {
  mockRows.push({ id: 's1', task_id: 't1', place_id: 'ovt:1', name: jeronimos.name, shown: 'Jerónimos', lat: jeronimos.lat, lng: jeronimos.lng, at: 5 });
  expect(seenPlaces('t1')).toEqual([{ id: 's1', ...jeronimos, shown: 'Jerónimos', at: 5 }]);
});

it('a mark taken back is gone, and one put back is where it was', () => {
  jest.spyOn(Date, 'now').mockReturnValueOnce(1).mockReturnValueOnce(2);
  const first = addSeen('t1', jeronimos, 'Jerónimos')!;
  addSeen('t1', padrao, 'Padrão');
  dropSeen('t1', first.id);
  expect(seenPlaces('t1').map(seen => seen.shown)).toEqual(['Padrão']);
  keepSeen('t1', first);
  expect(seenPlaces('t1').map(seen => seen.shown)).toEqual(['Jerónimos', 'Padrão']);
});

it('a temporary place from Google is never written down', () => {
  addSeen('t1', { ...jeronimos, placeId: 'google:x' }, 'Jerónimos');
  expect(seenPlaces('t1')).toHaveLength(1);
  expect(mockRun).not.toHaveBeenCalled();
});

it('the marks go with the task', () => {
  addSeen('t1', jeronimos, 'Jerónimos');
  forgetSeen('u', 't1');
  expect(seenPlaces('t1')).toEqual([]);
  expect(mockRun).toHaveBeenLastCalledWith('DELETE FROM seen WHERE task_id = ?', ['t1']);
});

it('a mark holds until the app closes when the phone could not write it', () => {
  mockRun.mockImplementation(() => { throw new Error('disk full'); });
  expect(addSeen('t1', jeronimos, 'Jerónimos')).not.toBeNull();
  expect(isSeen('t1', jeronimos)).toBe(true);
});

it('marks that could not be read are tried again, not taken as none', () => {
  mockAll.mockImplementationOnce(() => { throw new Error('locked'); });
  expect(seenPlaces('t1')).toEqual([]);
  mockRows.push({ id: 's1', task_id: 't1', place_id: 'ovt:1', name: 'x', shown: 'x', lat: 1, lng: 1, at: 5 });
  expect(seenPlaces('t1')).toHaveLength(1);
});
