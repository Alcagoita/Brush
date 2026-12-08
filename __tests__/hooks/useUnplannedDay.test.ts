/**
 * useUnplannedDay — KAN-532 part 2: a day of brushes away from home becomes a
 * memory, kept at once (offline first), handed over once by Today's row.
 */
import { act, renderHook } from '@testing-library/react-native';
import type { Outing, Task } from '../../src/types';

const mockBrushedOn = jest.fn();
jest.mock('../../src/services/firestore/tasks', () => ({ getTasksBrushedOn: (...a: unknown[]) => mockBrushedOn(...a) }));
const mockCreate = jest.fn();
jest.mock('../../src/services/firestore/outings', () => ({ createUnplannedOuting: (...a: unknown[]) => mockCreate(...a) }));
const mockPlaces: Record<string, { lat: number; lng: number; floor: string | null }> = {};
const mockAreaName = jest.fn();
jest.mock('../../src/services/habitatCache', () => ({
  getHabitatPlaceById: (id: string) => mockPlaces[id] ?? null,
  getCachedAreaName: (...a: unknown[]) => mockAreaName(...a),
}));
const HOME = { lat: 38.7223, lng: -9.1393 };
jest.mock('../../src/services/home', () => ({
  distanceFromHome: (at: { lat: number; lng: number }) => require('../../src/services/geoDistance').getDistanceMeters(38.7223, -9.1393, at.lat, at.lng),
}));
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));

import { useUnplannedDay } from '../../src/hooks/useUnplannedDay';

const SINTRA = { lat: 38.8029, lng: -9.3817 };
const TODAY = '2026-12-07';
const brushed = (id: string, placeId?: string) => ({
  id, title: id, done: true, completedPlaceId: placeId, completedAt: { toMillis: () => 1_000 }, createdAt: {},
} as unknown as Task);

async function flush() { await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); }); }

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 7, 21, 0));
  jest.clearAllMocks();
  mockPrompts.clear();
  Object.assign(mockPlaces, {
    p1: { ...SINTRA, floor: null }, p2: { ...SINTRA, floor: null }, p3: { ...SINTRA, floor: null },
    home: { ...HOME, floor: null },
  });
  mockAreaName.mockReturnValue('Sintra');
  mockBrushedOn.mockImplementation((_uid: string, date: string) => Promise.resolve(
    date === TODAY ? [brushed('a', 'p1'), brushed('b', 'p2'), brushed('c', 'p3'), brushed('d', 'not-on-phone')] : [],
  ));
  mockCreate.mockImplementation((_uid: string, day: Omit<Outing, 'id' | 'createdAt'>) => ({
    outing: { id: `unplanned-${day.date}`, ...day, unplanned: true, createdAt: {} },
    saved: new Promise(() => {}), // the server never answers: offline
  }));
});
afterEach(() => { jest.useRealTimers(); });

function setup(outings: Outing[] = []) {
  const keepDay = jest.fn();
  const hook = renderHook(({ list }: { list: Outing[] }) => useUnplannedDay('uid-1', list, true, TODAY, keepDay), { initialProps: { list: outings } });
  return { ...hook, keepDay };
}

it('three brushes away from home: the memory is kept at once, without waiting for the server', async () => {
  const { result, keepDay, rerender } = setup();
  await flush();
  expect(mockCreate).toHaveBeenCalledTimes(1);
  const [, day, , taskIds] = mockCreate.mock.calls[0];
  expect(day).toEqual(expect.objectContaining({ destination: 'Sintra', date: TODAY }));
  // A brush whose place the phone doesn't hold doesn't count.
  expect(taskIds).toEqual(['a', 'b', 'c']);
  const kept = keepDay.mock.calls[0][0] as Outing;
  rerender({ list: [kept] });
  expect(result.current.row).toEqual({ outing: kept, count: 3, isToday: true });
});

it('the row hands it over once', async () => {
  const { result, keepDay, rerender } = setup();
  await flush();
  const kept = keepDay.mock.calls[0][0] as Outing;
  rerender({ list: [kept] });
  act(() => { result.current.opened(kept.id); });
  expect(result.current.row).toBeNull();
});

it('two brushes: none', async () => {
  mockBrushedOn.mockResolvedValue([brushed('a', 'p1'), brushed('b', 'p2')]);
  setup();
  await flush();
  expect(mockCreate).not.toHaveBeenCalled();
});

it('a user who has made a day never gets one, and the brushes are not even read', async () => {
  setup([{ id: 'mine', destination: 'Belém', centerLat: 0, centerLng: 0, date: '2026-11-01', createdAt: {} } as unknown as Outing]);
  await flush();
  expect(mockBrushedOn).not.toHaveBeenCalled();
  expect(mockCreate).not.toHaveBeenCalled();
});

it('a place the app cannot name makes no memory', async () => {
  mockAreaName.mockReturnValue(null);
  setup();
  await flush();
  expect(mockCreate).not.toHaveBeenCalled();
});

it('before 20:00 today is not looked at yet', async () => {
  jest.setSystemTime(new Date(2026, 11, 7, 15, 0));
  setup();
  await flush();
  expect(mockBrushedOn.mock.calls.map(c => c[1])).toEqual(['2026-12-06']);
  expect(mockCreate).not.toHaveBeenCalled();
});

it('a memory the server refuses gives back the 30 days (review)', async () => {
  let refuse: (e: Error) => void = () => {};
  mockCreate.mockImplementation((_uid: string, day: Omit<Outing, 'id' | 'createdAt'>) => ({
    outing: { id: `unplanned-${day.date}`, ...day, unplanned: true, createdAt: {} },
    saved: new Promise<void>((_, reject) => { refuse = reject; }),
  }));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  setup();
  await flush();
  expect(mockPrompts.get('unplanned:uid-1')).toEqual(expect.objectContaining({ last: expect.objectContaining({ date: TODAY }) }));
  refuse(new Error('task deleted'));
  await flush();
  expect((mockPrompts.get('unplanned:uid-1') as { last?: unknown }).last).toBeUndefined();
  warn.mockRestore();
});

it("keeps each user's memories apart on one phone (review)", async () => {
  mockPrompts.set('unplanned:someone-else', { last: { id: 'unplanned-2026-12-01', date: '2026-12-01', count: 3 }, opened: [] });
  setup();
  await flush();
  // Another user's memory five days ago does not hold this user's 30 days.
  expect(mockCreate).toHaveBeenCalledTimes(1);
  expect(mockPrompts.has('unplanned:uid-1')).toBe(true);
});
