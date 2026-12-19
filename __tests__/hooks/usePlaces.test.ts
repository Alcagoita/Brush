/**
 * usePlaces — KAN-417: the Trips tab's days out. Waiting days, memories by
 * year, each day's tasks, and forgetting a day (the memory only).
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (fn: () => void) => { const { useEffect } = jest.requireActual('react'); useEffect(fn, [fn]); },
}));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'u1' } }) }));
jest.mock('@react-native-firebase/auth', () => ({}));

const mockGetOutings = jest.fn();
const mockGetSavedOutings = jest.fn();
const mockGetAllOutingTasks = jest.fn();
const mockForgetOuting = jest.fn();
jest.mock('../../src/services/firestore', () => ({
  getTaughtPlaces: jest.fn().mockResolvedValue([]),
  addTaughtPlace: jest.fn(),
  removeTaughtPlace: jest.fn(),
  getLearnedPlaceCounts: jest.fn().mockResolvedValue([]),
  removeLearnedBrand: jest.fn(),
  getTrips: jest.fn().mockResolvedValue([]),
  Timestamp: { now: () => ({ toMillis: () => 0 }) },
  getOutings: (...a: unknown[]) => mockGetOutings(...a),
  getSavedOutings: (...a: unknown[]) => mockGetSavedOutings(...a),
  getAllOutingTasks: (...a: unknown[]) => mockGetAllOutingTasks(...a),
  getAllTripTasks: jest.fn().mockResolvedValue([{ id: 'a', tripId: 't1' }, { id: 'b', tripId: 't2' }, { id: 'c', tripId: 't1' }]),
  forgetOuting: (...a: unknown[]) => mockForgetOuting(...a),
}));
const mockCancelDayMorning = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/notifications', () => ({
  cancelDayMorning: (...a: unknown[]) => mockCancelDayMorning(...a),
}));
jest.mock('../../src/services/tripActions', () => ({ forgetTrip: jest.fn() }));
jest.mock('../../src/services/tripDownload', () => ({ refreshTripArea: jest.fn() }));
jest.mock('../../src/services/habitatCache');

import { usePlaces } from '../../src/hooks/usePlaces';
import * as habitat from '../../src/services/habitatCache';
import { todayISO, addLocalDays } from '../../src/utils/date';

const stamp = { toMillis: () => 0, toDate: () => new Date(2026, 10, 22, 15) };
const day = (id: string, date: string, over: Record<string, unknown> = {}) =>
  ({ id, destination: id, centerLat: 0, centerLng: 0, date, createdAt: stamp, ...over });

beforeEach(() => {
  jest.clearAllMocks();
  mockForgetOuting.mockResolvedValue(undefined);
  // The phone's copy holds nothing unless a test says so (KAN-583).
  mockGetSavedOutings.mockResolvedValue([]);
});

it('reads the days and their tasks: waiting ones, memories by year, tasks by day (AC 1, AC 3)', async () => {
  const later = addLocalDays(todayISO(), 5)!;
  mockGetOutings.mockResolvedValue([
    day('Belém', later),
    day('Cascais', '2026-11-22', { arrivedAt: stamp, endedAt: stamp, unplanned: true }),
  ]);
  mockGetAllOutingTasks.mockResolvedValue([
    { id: 'a', title: 'Cash', outingId: 'Belém', done: false },
    { id: 'b', title: 'Gelado', outingId: 'Cascais', done: true },
  ]);
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.waitingDays.map(o => o.id)).toEqual(['Belém']);
  expect(result.current.pastDayGroups).toEqual([{ year: '2026', outings: [expect.objectContaining({ id: 'Cascais' })] }]);
  expect(result.current.dayTasks.Belém.map(t => t.id)).toEqual(['a']);
  expect(result.current.dayTasks.Cascais.map(t => t.id)).toEqual(['b']);
});

it('forgets a day at once: the memory goes, its tasks and learned areas stay (AC 7)', async () => {
  mockGetOutings.mockResolvedValue([day('Cascais', '2026-11-22', { arrivedAt: stamp, endedAt: stamp })]);
  mockGetAllOutingTasks.mockResolvedValue([{ id: 'b', title: 'Gelado', outingId: 'Cascais', done: true }]);
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.pastDayGroups).toHaveLength(1));

  act(() => { result.current.forgetDay(result.current.pastDayGroups[0].outings[0]); });
  expect(result.current.pastDayGroups).toEqual([]);
  expect(mockForgetOuting).toHaveBeenCalledWith('u1', 'Cascais');
  // Its morning notification goes with it (KAN-530).
  expect(mockCancelDayMorning).toHaveBeenCalledWith('Cascais');
  expect(result.current.dayTasks.Cascais.map(t => t.id)).toEqual(['b']);
  for (const fn of Object.values(habitat)) {
    if (jest.isMockFunction(fn)) { expect(fn).not.toHaveBeenCalled(); }
  }
});

it('keeps the other lists when the days fail to load', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockGetOutings.mockRejectedValue(new Error('offline'));
  mockGetAllOutingTasks.mockRejectedValue(new Error('offline'));
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.waitingDays).toEqual([]);
  expect(result.current.favourites).toEqual([]);
  warn.mockRestore();
});

it('never brings back a day forgotten while a read was on its way (review)', async () => {
  const memory = day('Cascais', '2026-11-22', { arrivedAt: stamp, endedAt: stamp });
  mockGetOutings.mockResolvedValue([memory]);
  mockGetAllOutingTasks.mockResolvedValue([]);
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.pastDayGroups).toHaveLength(1));

  // A read starts, then the day is forgotten, then the read lands with it.
  let land: (v: unknown) => void = () => {};
  mockGetOutings.mockImplementationOnce(() => new Promise(resolve => { land = resolve; }));
  let reading: Promise<void> = Promise.resolve();
  act(() => { reading = result.current.refresh(); });
  act(() => { result.current.forgetDay(memory as never); });
  await act(async () => { land([memory]); await reading; });
  expect(result.current.pastDayGroups).toEqual([]);
});

it('groups trip tasks by their trip (KAN-604)', async () => {
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.tripTasks.t1?.map(t => t.id)).toEqual(['a', 'c']));
  expect(result.current.tripTasks.t2).toHaveLength(1);
});

it('shows the phone\'s copy at once on the first open, before the server answers (KAN-583)', async () => {
  const later = addLocalDays(todayISO(), 5)!;
  mockGetSavedOutings.mockResolvedValue([day('Belém', later)]);
  mockGetOutings.mockReturnValue(new Promise(() => {}));
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.waitingDays.map(o => o.id)).toEqual(['Belém']);
});

it('the server\'s answer replaces the phone\'s copy (KAN-583)', async () => {
  const later = addLocalDays(todayISO(), 5)!;
  mockGetSavedOutings.mockResolvedValue([day('Belém', later)]);
  mockGetOutings.mockResolvedValue([day('Sintra', later)]);
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.waitingDays.map(o => o.id)).toEqual(['Sintra']));
});

it('a collection the server could not read keeps the phone\'s copy (KAN-583)', async () => {
  const later = addLocalDays(todayISO(), 5)!;
  mockGetSavedOutings.mockReturnValue(new Promise(resolve => setTimeout(() => resolve([day('Belém', later)]), 10)));
  mockGetOutings.mockRejectedValue(new Error('offline'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.waitingDays.map(o => o.id)).toEqual(['Belém']));
  warn.mockRestore();
});

it('a collection the server answered is never replaced by a late phone copy (KAN-583)', async () => {
  const later = addLocalDays(todayISO(), 5)!;
  mockGetSavedOutings.mockReturnValue(new Promise(resolve => setTimeout(() => resolve([day('Belém', later)]), 10)));
  mockGetOutings.mockResolvedValue([day('Sintra', later)]);
  const { result } = renderHook(() => usePlaces());
  await waitFor(() => expect(result.current.loading).toBe(false));
  await act(async () => { await new Promise(r => setTimeout(r, 20)); });
  expect(result.current.waitingDays.map(o => o.id)).toEqual(['Sintra']);
});
