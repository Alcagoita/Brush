/**
 * useOutingDay — KAN-415: what Today's section shows and the moments that
 * change it (arrive, brush, leave, the day rolls over).
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';

const mockGetOutings = jest.fn();
const mockGetOutingTasks = jest.fn();
const mockMarkArrived = jest.fn();
const mockEndOuting = jest.fn();
const mockReleaseOpenLines = jest.fn();
jest.mock('../../src/services/firestore/outings', () => ({
  getOutings: (...a: unknown[]) => mockGetOutings(...a),
  getOutingTasks: (...a: unknown[]) => mockGetOutingTasks(...a),
  markOutingArrived: (...a: unknown[]) => mockMarkArrived(...a),
  endOuting: (...a: unknown[]) => mockEndOuting(...a),
  releaseOpenLines: (...a: unknown[]) => mockReleaseOpenLines(...a),
}));
jest.mock('@react-native-firebase/firestore', () => ({
  Timestamp: { now: () => ({ toMillis: () => Date.now() }) },
}));

import { useOutingDay } from '../../src/hooks/useOutingDay';
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import type { Outing, Task } from '../../src/types';

const TODAY = '2026-12-05';
const CENTRE = { lat: 38.6971, lng: -9.2063 };
const north = (metres: number) => ({ lat: CENTRE.lat + metres / 111_320, lng: CENTRE.lng });
// Only toMillis is read by the code under test.
const stamp = (ms: number) => ({ toMillis: () => ms }) as unknown as FirebaseFirestoreTypes.Timestamp;

const day = (over: Partial<Outing> = {}): Outing => ({
  id: 'o-1', destination: 'Belém', centerLat: CENTRE.lat, centerLng: CENTRE.lng,
  date: TODAY, createdAt: stamp(0), ...over,
});
const line = (id: string, done: boolean, over: Partial<Task> = {}): Task => ({
  id, title: id, category: 'personal', done, outingId: 'o-1', createdAt: stamp(1), ...over,
} as Task);

const brush = jest.fn<Promise<boolean>, [string, boolean]>();
const refreshTasks = jest.fn().mockResolvedValue(undefined);

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }).setSystemTime(new Date(`${TODAY}T15:00:00`));
  mockMarkArrived.mockResolvedValue(undefined);
  mockEndOuting.mockResolvedValue(undefined);
  mockReleaseOpenLines.mockResolvedValue(0);
  mockGetOutingTasks.mockResolvedValue([]);
  brush.mockResolvedValue(true);
});
afterEach(() => { jest.useRealTimers(); });

type Fix = { lat: number; lng: number } | null;

function setup(coords: Fix) {
  return renderHook(
    ({ c }: { c: Fix }) => useOutingDay('uid-1', c, brush, refreshTasks),
    { initialProps: { c: coords } },
  );
}

it('shows no section while waiting, then arrives within 1 500 m (AC 2)', async () => {
  mockGetOutings.mockResolvedValue([day()]);
  const { result, rerender } = setup(north(10_000));
  await waitFor(() => expect(mockGetOutings).toHaveBeenCalled());
  expect(result.current.day).toBeNull();
  expect(mockMarkArrived).not.toHaveBeenCalled();

  rerender({ c: north(1_000) });
  await waitFor(() => expect(result.current.state).toBe('live'));
  expect(mockMarkArrived).toHaveBeenCalledWith('uid-1', 'o-1');
});

it('stays live at 2 000 m and ends beyond 3 000 m, sending open lines home (AC 2, AC 11)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false), line('pasteis', true, { completedAt: stamp(5) })]);
  const { result, rerender } = setup(north(2_000));
  await waitFor(() => expect(result.current.lines).toHaveLength(2));
  expect(mockEndOuting).not.toHaveBeenCalled();

  rerender({ c: north(3_500) });
  await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
  expect(refreshTasks).toHaveBeenCalled();
  // Ended after arriving: the struck line stays until the day rolls over.
  await waitFor(() => expect(result.current.state).toBe('ended'));
  expect(result.current.lines.map(l => l.id)).toEqual(['pasteis']);
});

it('ends the day when the last open line is brushed, never leaving a gap (AC 9)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false), line('pasteis', true, { completedAt: stamp(5) })]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(2));

  await act(async () => { await result.current.toggleLine('cash', true); });
  expect(brush).toHaveBeenCalledWith('cash', true);
  expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1');
  expect(result.current.day?.id).toBe('o-1');
  expect(result.current.state).toBe('ended');
  // Brushed lines, in the order brushed: the earlier one first.
  expect(result.current.lines.map(l => l.id)).toEqual(['pasteis', 'cash']);
});

it('keeps a line brushed while live in the section, above the open ones (AC 8)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false), line('flowers', false)]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(2));
  await act(async () => { await result.current.toggleLine('flowers', true); });
  expect(result.current.lines.map(l => [l.id, l.done])).toEqual([['flowers', true], ['cash', false]]);
  expect(mockEndOuting).not.toHaveBeenCalled();
});

it('closes a day whose date passed, never arrived, with no section (AC 3)', async () => {
  mockGetOutings.mockResolvedValue([day({ date: '2026-12-04' })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false)]);
  const { result } = setup(north(20_000));
  await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
  expect(result.current.day).toBeNull();
});

it('does not end a day when the user is far but never arrived (AC 3)', async () => {
  mockGetOutings.mockResolvedValue([day()]);
  setup(north(20_000));
  await waitFor(() => expect(mockGetOutings).toHaveBeenCalled());
  expect(mockEndOuting).not.toHaveBeenCalled();
});

it('puts back a brush that was not saved, and does not end the day', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false)]);
  brush.mockResolvedValueOnce(false);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(1));

  await act(async () => { await result.current.toggleLine('cash', true); });
  expect(result.current.lines.map(l => [l.id, l.done])).toEqual([['cash', false]]);
  expect(mockEndOuting).not.toHaveBeenCalled();
  expect(result.current.state).toBe('live');
});

it('keeps the day live when ending fails, and lets a later end try again', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false)]);
  mockEndOuting.mockRejectedValueOnce(new Error('offline'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { result, rerender } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(1));

  rerender({ c: north(3_500) });
  await waitFor(() => expect(mockEndOuting).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(result.current.state).toBe('live'));

  // The guard was released: the next fix away ends it.
  rerender({ c: north(3_600) });
  await waitFor(() => expect(mockEndOuting).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(result.current.state).toBe('ended'));
  warn.mockRestore();
});

it('does not bring an ended day back when a read that raced the end lands', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false)]);
  const { result, rerender } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(1));
  rerender({ c: north(3_500) });
  await waitFor(() => expect(result.current.state).toBe('ended'));

  // The server copy has not caught up yet: still no endedAt.
  await act(async () => { await result.current.reload(); });
  expect(result.current.state).toBe('ended');
});

it('sends home an open line still linked to an ended day', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(9) })]);
  mockGetOutingTasks.mockResolvedValue([line('late', false), line('pasteis', true, { completedAt: stamp(5) })]);
  mockReleaseOpenLines.mockResolvedValue(1);
  const { result } = setup(north(200));
  await waitFor(() => expect(mockReleaseOpenLines).toHaveBeenCalledWith('uid-1', 'o-1'));
  await waitFor(() => expect(refreshTasks).toHaveBeenCalled());
  expect(result.current.lines.map(l => l.id)).toEqual(['pasteis']);
});
