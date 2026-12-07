/**
 * useAwayHere — KAN-532 part 1: the row reads only what the phone holds, and
 * its tap opens the Go out card filled, making nothing.
 */
import { act, renderHook } from '@testing-library/react-native';

const mockQueryCache = jest.fn();
let mockHabitatListener: (() => void) | null = null;
jest.mock('../../src/services/habitatCache', () => ({
  queryHabitatCache: (...a: unknown[]) => mockQueryCache(...a),
  subscribeHabitatWrites: (listener: () => void) => { mockHabitatListener = listener; return () => { mockHabitatListener = null; }; },
}));
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));
const mockOpen = jest.fn();
jest.mock('../../src/store/newTaskSheetStore', () => ({
  useNewTaskSheetStore: { getState: () => ({ open: mockOpen }) },
}));
const mockCreateOuting = jest.fn();
jest.mock('../../src/services/firestore/outings', () => ({ createOuting: (...a: unknown[]) => mockCreateOuting(...a) }));

import { useAwayHere } from '../../src/hooks/useAwayHere';
import { AWAY_REACH_M } from '../../src/services/awayHere';
import type { Task } from '../../src/types';
import { todayISO } from '../../src/utils/date';

const SINTRA = { lat: 38.8029, lng: -9.3817 };
const task = (id: string, poi: string) => ({ id, title: id, category: 'errands', done: false, poi, createdAt: {} } as unknown as Task);
const TASKS = [task('cash', 'atm'), task('meds', 'pharmacy')];
const input = {
  lantern: 'outside' as const, areaName: 'Sintra', homeDistanceM: 22_000, hasDayToday: false, areaNotice: false,
  coords: SINTRA, tasks: TASKS, nearby: {}, slotFree: true,
};

const fetchSpy = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.clear();
  global.fetch = fetchSpy as unknown as typeof fetch;
  mockQueryCache.mockReturnValue({
    atm: [{ placeId: 'a', name: 'a', lat: 0, lng: 0, distanceMeters: 700 }],
    pharmacy: [{ placeId: 'p', name: 'p', lat: 0, lng: 0, distanceMeters: 1_100 }],
  });
});

it('shows the count from the phone alone: a cache read, no request', () => {
  const { result } = renderHook(() => useAwayHere(input));
  expect(result.current?.count).toBe(2);
  expect(mockQueryCache).toHaveBeenCalledWith(SINTRA.lat, SINTRA.lng, expect.arrayContaining(['atm', 'pharmacy']), AWAY_REACH_M);
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('reads nothing inside a centre', () => {
  const { result } = renderHook(() => useAwayHere({ ...input, lantern: 'mall' }));
  expect(result.current).toBeNull();
  expect(mockQueryCache).not.toHaveBeenCalled();
});

it('remembers it showed today', () => {
  renderHook(() => useAwayHere(input));
  expect(mockPrompts.get('awayHere.pace')).toEqual(expect.objectContaining({ shownOn: todayISO() }));
});

it('the tap opens Go out on this area, today, with the tasks brought along, and creates nothing', () => {
  const { result } = renderHook(() => useAwayHere(input));
  act(() => { result.current!.open(); });
  expect(mockOpen).toHaveBeenCalledWith({
    tab: 'goOut',
    prefillArea: { name: 'Sintra', lat: SINTRA.lat, lng: SINTRA.lng },
    bringTaskIds: ['cash', 'meds'],
  });
  expect(mockCreateOuting).not.toHaveBeenCalled();
  expect(mockPrompts.get('awayHere.pace')).toEqual(expect.objectContaining({ tappedOn: todayISO() }));
});

it('records no showing while another row holds the slot (review)', () => {
  const { result } = renderHook(() => useAwayHere({ ...input, slotFree: false }));
  expect(result.current).toBeNull();
  expect(mockPrompts.has('awayHere.pace')).toBe(false);
});

it('places the phone learns while the user stands still bring the row (review)', () => {
  mockQueryCache.mockReturnValue({});
  const { result } = renderHook(() => useAwayHere(input));
  expect(result.current).toBeNull();
  mockQueryCache.mockReturnValue({
    atm: [{ placeId: 'a', name: 'a', lat: 0, lng: 0, distanceMeters: 700 }],
    pharmacy: [{ placeId: 'p', name: 'p', lat: 0, lng: 0, distanceMeters: 1_100 }],
  });
  act(() => { mockHabitatListener?.(); });
  expect(result.current?.count).toBe(2);
  expect(fetchSpy).not.toHaveBeenCalled();
});
