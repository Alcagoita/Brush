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
const mockSetNearPlaces = jest.fn();
const mockAddKeepsake = jest.fn();
const mockSetKeepsakeCount = jest.fn();
const mockAnswerKeepsakes = jest.fn();
const mockMarkSeen = jest.fn();
const mockDismissLandmark = jest.fn();
jest.mock('../../src/services/firestore/outings', () => ({
  getOutings: (...a: unknown[]) => mockGetOutings(...a),
  getOutingTasks: (...a: unknown[]) => mockGetOutingTasks(...a),
  markOutingArrived: (...a: unknown[]) => mockMarkArrived(...a),
  endOuting: (...a: unknown[]) => mockEndOuting(...a),
  releaseOpenLines: (...a: unknown[]) => mockReleaseOpenLines(...a),
  setNearPlaces: (...a: unknown[]) => mockSetNearPlaces(...a),
  addKeepsake: (...a: unknown[]) => mockAddKeepsake(...a),
  setKeepsakeCount: (...a: unknown[]) => mockSetKeepsakeCount(...a),
  answerKeepsakes: (...a: unknown[]) => mockAnswerKeepsakes(...a),
  markOutingSeen: (...a: unknown[]) => mockMarkSeen(...a),
  dismissLeisure: (...a: unknown[]) => mockDismissLandmark(...a),
  onOutingRefused: (listener: (id: string, kind: string) => void) => {
    mockRefusedListeners.add(listener);
    return () => { mockRefusedListeners.delete(listener); };
  },
}));
const mockRefusedListeners = new Set<(id: string, kind: string) => void>();
/** The server refuses a write to a day, from whichever screen made it. */
const refuse = (id: string, kind: string) => mockRefusedListeners.forEach(listener => listener(id, kind));
// clusterLeisure reads distances and labels from maps, which needs a native module.
jest.mock('../../src/services/maps', () => ({
  getDistanceMeters: (lat1: number, lng1: number, lat2: number, lng2: number) =>
    Math.round(Math.hypot(lat2 - lat1, (lng2 - lng1) * Math.cos(lat1 * Math.PI / 180)) * 111_320),
  placeTypeLabel: (type: string) => type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
}));
jest.mock('../../src/services/habitatCache', () => ({ queryHabitatCache: jest.fn() }));
const mockCancelMorning = jest.fn();
jest.mock('../../src/services/notifications', () => ({
  cancelDayMorning: (...a: unknown[]) => mockCancelMorning(...a),
}));
const mockLearnWaiting = jest.fn();
jest.mock('../../src/services/dayArea', () => ({
  learnWaitingDayAreas: (...a: unknown[]) => mockLearnWaiting(...a),
}));
jest.mock('@react-native-firebase/firestore', () => ({
  Timestamp: { now: () => { const at = new Date(); return { toMillis: () => at.getTime(), toDate: () => at }; } },
}));

import { useOutingDay } from '../../src/hooks/useOutingDay';
import { __resetHomeLocation, setHomeLocation } from '../../src/services/home';
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import type { PlacesMap } from '../../src/services/proximity';
import type { NearbyPlace } from '../../src/services/maps';
import type { Outing, Task } from '../../src/types';

const TODAY = '2026-12-05';
const CENTRE = { lat: 38.6971, lng: -9.2063 };
const north = (metres: number) => ({ lat: CENTRE.lat + metres / 111_320, lng: CENTRE.lng });
// A moment `ms` past midnight on a date (Saturday by default).
const stamp = (ms: number, date = TODAY) => {
  const [y, m, d] = date.split('-').map(Number);
  const at = new Date(y, m - 1, d, 0, 0, 0, ms);
  return { toMillis: () => at.getTime(), toDate: () => at } as unknown as FirebaseFirestoreTypes.Timestamp;
};

const day = (over: Partial<Outing> = {}): Outing => ({
  id: 'o-1', destination: 'Belém', centerLat: CENTRE.lat, centerLng: CENTRE.lng,
  date: TODAY, createdAt: stamp(0), ...over,
});
const line = (id: string, done: boolean, over: Partial<Task> = {}): Task => ({
  id, title: id, category: 'personal', done, outingId: 'o-1', createdAt: stamp(1), ...over,
} as Task);

const brush = jest.fn<Promise<boolean>, [string, boolean, (() => void)?]>();
const refreshTasks = jest.fn().mockResolvedValue(undefined);

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }).setSystemTime(new Date(`${TODAY}T15:00:00`));
  mockMarkArrived.mockResolvedValue(undefined);
  mockEndOuting.mockResolvedValue({ saved: Promise.resolve() });
  mockReleaseOpenLines.mockResolvedValue(0);
  mockSetNearPlaces.mockResolvedValue(undefined);
  mockAddKeepsake.mockReturnValue({ id: 'k-new', saved: Promise.resolve() });
  mockSetKeepsakeCount.mockResolvedValue(undefined);
  mockAnswerKeepsakes.mockResolvedValue(undefined);
  mockMarkSeen.mockResolvedValue(undefined);
  mockDismissLandmark.mockResolvedValue(undefined);
  mockCancelMorning.mockResolvedValue(undefined);
  mockGetOutingTasks.mockResolvedValue([]);
  brush.mockResolvedValue(true);
  mockLearnWaiting.mockResolvedValue(undefined);
});
afterEach(() => { jest.useRealTimers(); });

type Fix = { lat: number; lng: number } | null;
type Places = PlacesMap;

const NO_PLACES: Places = {};

function setup(coords: Fix, places: Places = NO_PLACES, leisure: Places = NO_PLACES) {
  return renderHook(
    ({ c, p = NO_PLACES, l = NO_PLACES }: { c: Fix; p?: Places; l?: Places }) =>
      useOutingDay('uid-1', c, brush, refreshTasks, p, l),
    { initialProps: { c: coords, p: places, l: leisure } },
  );
}

// A place `metres` north of a fix.
const placeAt = (name: string, fix: { lat: number; lng: number }, metres: number) =>
  ({ placeId: `id-${name}`, name, lat: fix.lat + metres / 111_320, lng: fix.lng, distanceMeters: metres }) as unknown as NearbyPlace;

it('cancels the morning notification on arrival and offers the nearest waiting day while waiting (KAN-530)', async () => {
  mockGetOutings.mockResolvedValue([
    day({ id: 'o-far', date: '2026-12-20' }),
    day({ id: 'o-late', date: '2026-12-08' }),
    day({ id: 'o-near', date: TODAY }),
  ]);
  const { result, rerender } = setup(north(10_000));
  await waitFor(() => expect(result.current.upcoming?.id).toBe('o-near'));
  expect(mockCancelMorning).not.toHaveBeenCalled();

  rerender({ c: north(1_000) });
  await waitFor(() => expect(result.current.state).toBe('live'));
  expect(mockCancelMorning).toHaveBeenCalledWith('o-near');
  expect(result.current.upcoming?.id).toBe('o-late');
});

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

it('stays live at 2 000 m, and beyond 3 000 m asks instead of ending (AC 2, AC 11)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false), line('pasteis', true, { completedAt: stamp(5) })]);
  const { result, rerender } = setup(north(2_000));
  await waitFor(() => expect(result.current.lines).toHaveLength(2));
  expect(result.current.leftAsked).toBe(false);

  rerender({ c: north(3_500) });
  await waitFor(() => expect(result.current.leftAsked).toBe(true));
  expect(mockEndOuting).not.toHaveBeenCalled();
  expect(result.current.state).toBe('live');

  // "That's the day": ended, open lines home, the struck line stays.
  await act(async () => { result.current.answerLeft(true); });
  await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
  expect(refreshTasks).toHaveBeenCalled();
  await waitFor(() => expect(result.current.state).toBe('ended'));
  expect(result.current.leftAsked).toBe(false);
  expect(result.current.lines.map(l => l.id)).toEqual(['pasteis']);
});

it('ends the day when the last open line is brushed, never leaving a gap (AC 9)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false), line('pasteis', true, { completedAt: stamp(5) })]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(2));

  // What Firestore holds once the brush is saved.
  mockGetOutingTasks.mockResolvedValue([line('cash', true, { completedAt: stamp(9) }), line('pasteis', true, { completedAt: stamp(5) })]);
  await act(async () => { await result.current.toggleLine('cash', true); });
  expect(brush).toHaveBeenCalledWith('cash', true, expect.any(Function));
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

it('puts back a line the server refuses after the brush was on the phone (KAN-580)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false), line('pasteis', false)]);
  let refused: (() => void) | undefined;
  brush.mockImplementationOnce(async (_id, _done, onRefused) => { refused = onRefused; return true; });
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(2));

  await act(async () => { await result.current.toggleLine('cash', true); });
  expect(result.current.lines.find(l => l.id === 'cash')?.done).toBe(true);

  await act(async () => { refused?.(); });
  expect(result.current.lines.find(l => l.id === 'cash')?.done).toBe(false);
});

it('keeps the day live when ending fails, and lets a later end try again', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false)]);
  mockEndOuting.mockRejectedValueOnce(new Error('offline'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { result, rerender } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(1));

  rerender({ c: north(3_500) });
  await waitFor(() => expect(result.current.leftAsked).toBe(true));
  await act(async () => { result.current.answerLeft(true); });
  await waitFor(() => expect(mockEndOuting).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(result.current.state).toBe('live'));

  // The guard was released: the next fix away asks again, and ends it.
  rerender({ c: north(3_600) });
  await waitFor(() => expect(result.current.leftAsked).toBe(true));
  await act(async () => { result.current.answerLeft(true); });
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
  await waitFor(() => expect(result.current.leftAsked).toBe(true));
  await act(async () => { result.current.answerLeft(true); });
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

// ─── KAN-416 ──────────────────────────────────────────────────────────────────

const keepsake = (id: string, count = 0): Task => line(id, false, { kind: 'keepsake', keepsakeCount: count });

it('keeps keepsakes apart from the lines, and ends the day without waiting on them', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false), keepsake('pictures')]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(1));
  expect(result.current.keepsakes.map(k => k.id)).toEqual(['pictures']);

  await act(async () => { await result.current.toggleLine('cash', true); });
  expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1');
});

it('never brushes a keepsake (AC 3)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false), keepsake('pictures')]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.keepsakes).toHaveLength(1));
  await act(async () => { await result.current.toggleLine('pictures', true); });
  expect(brush).not.toHaveBeenCalled();
});

it('shows the memory in place when the user ends the day (AC 11)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.state).toBe('live'));
  // Ended from the opened day: Today re-reads it.
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(2) })]);
  await act(async () => { await result.current.reload(); });
  expect(result.current.day?.id).toBe('o-1');
  expect(result.current.state).toBe('ended');
});

it('counts keepsakes, adds one, and answers the question once', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(2) })]);
  mockGetOutingTasks.mockResolvedValue([keepsake('pictures')]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.keepsakes).toHaveLength(1));

  act(() => { result.current.setKeepsakeCount('pictures', 3); });
  expect(result.current.keepsakes[0].keepsakeCount).toBe(3);
  expect(mockSetKeepsakeCount).toHaveBeenCalledWith('uid-1', 'pictures', 3);

  await act(async () => { await result.current.addKeepsake('The weather'); });
  expect(mockAddKeepsake).toHaveBeenCalledWith('uid-1', 'o-1', 'The weather');
  expect(result.current.keepsakes.map(k => k.title)).toEqual(['pictures', 'The weather']);

  act(() => { result.current.answerKeepsakes(); });
  expect(result.current.day?.keepsakesAnswered).toBe(true);
  expect(mockAnswerKeepsakes).toHaveBeenCalledWith('uid-1', 'o-1');
});

describe('near places (AC 15)', () => {
  it("records a place of a line's kind within 100 m while live, and not one at 250 m", async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    mockGetOutingTasks.mockResolvedValue([line('meds', false, { poi: 'pharmacy' })]);
    const fix = north(200);
    const { result, rerender } = setup(fix);
    await waitFor(() => expect(result.current.lines).toHaveLength(1));

    rerender({ c: fix, p: { pharmacy: [placeAt('Farmácia Belém', fix, 80), placeAt('Farmácia Longe', fix, 250)] } });
    await waitFor(() => expect(mockSetNearPlaces).toHaveBeenCalledTimes(1));
    expect(mockSetNearPlaces).toHaveBeenCalledWith('uid-1', 'o-1', [{ name: 'Farmácia Belém', poiType: 'pharmacy' }]);
    expect(result.current.day?.nearPlaces).toEqual([{ name: 'Farmácia Belém', poiType: 'pharmacy' }]);
  });

  it('records nothing before arriving', async () => {
    mockGetOutings.mockResolvedValue([day()]);
    const fix = north(10_000);
    const { rerender } = setup(fix);
    await waitFor(() => expect(mockGetOutings).toHaveBeenCalled());
    rerender({ c: fix, p: { park: [placeAt('Jardim', fix, 20)] } });
    await act(async () => {});
    expect(mockSetNearPlaces).not.toHaveBeenCalled();
  });

  it('records nothing once the day has ended', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(2) })]);
    const fix = north(200);
    const { result, rerender } = setup(fix);
    await waitFor(() => expect(result.current.state).toBe('ended'));
    rerender({ c: fix, p: { park: [placeAt('Jardim', fix, 20)] } });
    await act(async () => {});
    expect(mockSetNearPlaces).not.toHaveBeenCalled();
  });

  it('reads the engine only: no search, watcher or timer of its own', async () => {
    const timers = jest.spyOn(global, 'setInterval');
    const searches = mockGetOutings.mock.calls.length;
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const fix = north(200);
    const { rerender } = setup(fix);
    await waitFor(() => expect(mockGetOutings).toHaveBeenCalledTimes(searches + 1));
    rerender({ c: fix, p: { park: [placeAt('Jardim', fix, 20)] } });
    await waitFor(() => expect(mockSetNearPlaces).toHaveBeenCalledTimes(1));
    // The same search again writes nothing more.
    rerender({ c: fix, p: { park: [placeAt('Jardim', fix, 20)] } });
    await act(async () => {});
    expect(mockSetNearPlaces).toHaveBeenCalledTimes(1);
    expect(mockGetOutings).toHaveBeenCalledTimes(searches + 1);
    expect(timers).not.toHaveBeenCalled();
    timers.mockRestore();
  });
});

it('tries an unsaved near-places list again on the next search, even with nothing new', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockSetNearPlaces.mockRejectedValueOnce(new Error('offline'));
  const fix = north(200);
  const { rerender } = setup(fix);
  await waitFor(() => expect(mockGetOutings).toHaveBeenCalled());
  rerender({ c: fix, p: { park: [placeAt('Jardim', fix, 20)] } });
  await waitFor(() => expect(mockSetNearPlaces).toHaveBeenCalledTimes(1));

  // Next settled search: same place, nothing new — the list is written again.
  rerender({ c: fix, p: { park: [placeAt('Jardim', fix, 20)] } });
  await waitFor(() => expect(mockSetNearPlaces).toHaveBeenCalledTimes(2));
  expect(mockSetNearPlaces).toHaveBeenLastCalledWith('uid-1', 'o-1', [{ name: 'Jardim', poiType: 'park' }]);

  // Saved now: a further search with nothing new writes nothing.
  rerender({ c: fix, p: { park: [placeAt('Jardim', fix, 20)] } });
  await act(async () => {});
  expect(mockSetNearPlaces).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});

it('shows the last confirmed count when the latest count write fails', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(2) })]);
  mockGetOutingTasks.mockResolvedValue([keepsake('pictures', 1)]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.keepsakes).toHaveLength(1));

  // 2 is saved, then 3 and 4 both fail: the count goes back to 2, not 3.
  mockSetKeepsakeCount.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('x')).mockRejectedValueOnce(new Error('y'));
  await act(async () => {
    result.current.setKeepsakeCount('pictures', 2);
    result.current.setKeepsakeCount('pictures', 3);
    result.current.setKeepsakeCount('pictures', 4);
  });
  expect(result.current.keepsakes[0].keepsakeCount).toBe(2);
  warn.mockRestore();
});

it('a failed earlier count write never overrides a later saved one', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(2) })]);
  mockGetOutingTasks.mockResolvedValue([keepsake('pictures', 0)]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.keepsakes).toHaveLength(1));

  mockSetKeepsakeCount.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(undefined);
  await act(async () => {
    result.current.setKeepsakeCount('pictures', 1);
    result.current.setKeepsakeCount('pictures', 2);
  });
  expect(result.current.keepsakes[0].keepsakeCount).toBe(2);
  warn.mockRestore();
});

it('shows a keepsake at once, offline included, and takes it away if the server refuses it (KAN-581)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(2) })]);
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.day?.id).toBe('o-1'));

  let refuse: (e: Error) => void = () => {};
  mockAddKeepsake.mockReturnValueOnce({ id: 'k-late', saved: new Promise<void>((_, reject) => { refuse = reject; }) });
  await act(async () => { await result.current.addKeepsake('Pictures'); });
  expect(result.current.keepsakes.map(k => k.id)).toContain('k-late');

  await act(async () => { refuse(new Error('permission-denied')); });
  expect(result.current.keepsakes.map(k => k.id)).not.toContain('k-late');
});

it('sets the days even when a past day\'s end never reaches the server (KAN-581)', async () => {
  mockGetOutings.mockResolvedValue([
    // Two days back: past even for an All day day (dayLive).
    day({ id: 'past', date: '2026-12-03', arrivedAt: stamp(1, '2026-12-03') }),
    day(),
  ]);
  mockEndOuting.mockResolvedValue({ saved: new Promise<void>(() => {}) });
  const { result } = setup(north(200));

  await waitFor(() => expect(result.current.loaded).toBe(true));
  expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'past');
  expect(result.current.day?.id).toBe('o-1');
});

it('puts an ended day back to live when the server refuses the end (KAN-581)', async () => {
  mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
  mockGetOutingTasks.mockResolvedValue([line('cash', false)]);
  let refuse: (e: Error) => void = () => {};
  mockEndOuting.mockResolvedValueOnce({ saved: new Promise<void>((_, reject) => { refuse = reject; }) });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { result } = setup(north(200));
  await waitFor(() => expect(result.current.lines).toHaveLength(1));

  await act(async () => { await result.current.toggleLine('cash', true); });
  expect(result.current.state).toBe('ended');

  await act(async () => { refuse(new Error('permission-denied')); });
  expect(result.current.state).toBe('live');
  warn.mockRestore();
});

describe('past midnight (KAN-566)', () => {
  const SUNDAY = '2026-12-06';
  // Arrived Saturday 18:30.
  const camping = () => day({ arrivedAt: stamp(18.5 * 3_600_000) });
  const at = (date: string, time: string) => jest.setSystemTime(new Date(`${date}T${time}`));

  afterEach(() => { __resetHomeLocation(); });

  it('Sunday 08:00, 200 m away: still live, lines still there, nothing closed (AC 1)', async () => {
    at(SUNDAY, '08:00:00');
    mockGetOutings.mockResolvedValue([camping()]);
    mockGetOutingTasks.mockResolvedValue([line('firewood', false), line('torch', true, { completedAt: stamp(20 * 3_600_000) })]);
    const { result } = setup(north(200));
    await waitFor(() => expect(result.current.lines).toHaveLength(2));
    expect(result.current.state).toBe('live');
    expect(result.current.today).toBe(SUNDAY);
    expect(mockEndOuting).not.toHaveBeenCalled();
  });

  it('Sunday 08:00, at 4 km: asks; "That\'s the day" ends it, memory in place, open lines home (AC 2)', async () => {
    at(SUNDAY, '08:00:00');
    mockGetOutings.mockResolvedValue([camping()]);
    mockGetOutingTasks.mockResolvedValue([line('firewood', false), line('torch', true, { completedAt: stamp(5) })]);
    const { result } = setup(north(4_000));
    await waitFor(() => expect(result.current.leftAsked).toBe(true));
    expect(result.current.state).toBe('live');
    expect(mockEndOuting).not.toHaveBeenCalled();
    await act(async () => { result.current.answerLeft(true); });
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
    await waitFor(() => expect(result.current.state).toBe('ended'));
    expect(result.current.day?.id).toBe('o-1');
    expect(refreshTasks).toHaveBeenCalled();
  });

  it('never arrived: closed at Sunday 00:01 with no memory (AC 3)', async () => {
    at(SUNDAY, '00:01:00');
    mockGetOutings.mockResolvedValue([day()]);
    const { result } = setup(null);
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
    expect(result.current.day).toBeNull();
  });

  it('closed by the end of the next date, its memory shown on Monday (AC 4)', async () => {
    at('2026-12-07', '09:00:00');
    mockGetOutings.mockResolvedValue([camping()]);
    const { result } = setup(null);
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
    await waitFor(() => expect(result.current.state).toBe('ended'));
    expect(result.current.day?.id).toBe('o-1');
  });

  it('ends at Home on Sunday, not inside the home area (AC 5)', async () => {
    at(SUNDAY, '10:00:00');
    setHomeLocation({ address: 'Home', ...north(2_000) });
    mockGetOutings.mockResolvedValue([camping()]);
    const { result } = setup(north(2_000));
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
    await waitFor(() => expect(result.current.state).toBe('ended'));
    // The Home fix is not a sighting.
    expect(mockMarkSeen).not.toHaveBeenCalled();
    expect(result.current.day?.lastSeenAt).toBeUndefined();
  });

  it('a Home fix whose end failed is still not a sighting', async () => {
    at(SUNDAY, '10:00:00');
    setHomeLocation({ address: 'Home', ...north(2_000) });
    mockGetOutings.mockResolvedValue([camping()]);
    mockEndOuting.mockRejectedValueOnce(new Error('offline'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = setup(north(2_000));
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.state).toBe('live'));
    expect(mockMarkSeen).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("with yesterday's end failed and today's arrived, asks about today's", async () => {
    at(SUNDAY, '10:00:00');
    const far = { lat: CENTRE.lat + 0.5, lng: CENTRE.lng };
    mockGetOutings.mockResolvedValue([camping(), day({ id: 'sun', date: SUNDAY, centerLat: far.lat, arrivedAt: stamp(1, SUNDAY) })]);
    // Near yesterday's spot, beyond 3 km of today's.
    const { result } = setup(north(100));
    await waitFor(() => expect(result.current.day?.id).toBe('sun'));
    await waitFor(() => expect(result.current.leftAsked).toBe(true));
    expect(mockMarkSeen).not.toHaveBeenCalled();
  });

  it('does not end at Home when the day sits inside the home area (AC 5)', async () => {
    at(SUNDAY, '10:00:00');
    setHomeLocation({ address: 'Home', ...north(300) });
    mockGetOutings.mockResolvedValue([camping()]);
    const { result } = setup(north(300));
    await waitFor(() => expect(result.current.state).toBe('live'));
    expect(mockEndOuting).not.toHaveBeenCalled();
  });

  it('keeps lastSeenAt once per settled fix while live, and never otherwise (AC 9)', async () => {
    at(SUNDAY, '08:00:00');
    mockGetOutings.mockResolvedValue([camping()]);
    const fix = north(200);
    const { result, rerender } = setup(fix);
    await waitFor(() => expect(mockMarkSeen).toHaveBeenCalledTimes(1));
    expect(mockMarkSeen).toHaveBeenCalledWith('uid-1', 'o-1');
    expect(result.current.day?.lastSeenAt).toBeDefined();
    // The same fix again (a re-render, a reload): no second write.
    rerender({ c: fix });
    await act(async () => { await result.current.reload(); });
    expect(mockMarkSeen).toHaveBeenCalledTimes(1);
    rerender({ c: north(250) });
    await waitFor(() => expect(mockMarkSeen).toHaveBeenCalledTimes(2));
    // A fix beyond 3 km asks, and is not a sighting.
    rerender({ c: north(4_000) });
    await waitFor(() => expect(result.current.leftAsked).toBe(true));
    expect(mockMarkSeen).toHaveBeenCalledTimes(2);
  });

  it('asks once per leave: "Not yet" holds until the user is back within 1 500 m', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const { result, rerender } = setup(north(200));
    await waitFor(() => expect(result.current.state).toBe('live'));

    rerender({ c: north(3_500) });
    await waitFor(() => expect(result.current.leftAsked).toBe(true));
    await act(async () => { result.current.answerLeft(false); });
    expect(result.current.leftAsked).toBe(false);

    // Still away, a new fix: not asked again.
    rerender({ c: north(5_000) });
    await act(async () => { await Promise.resolve(); });
    expect(result.current.leftAsked).toBe(false);
    // Between 1 500 and 3 000 m is not back yet.
    rerender({ c: north(2_000) });
    rerender({ c: north(3_600) });
    await act(async () => { await Promise.resolve(); });
    expect(result.current.leftAsked).toBe(false);

    // Back, then away again: a new leave, asked again.
    rerender({ c: north(300) });
    rerender({ c: north(3_700) });
    await waitFor(() => expect(result.current.leftAsked).toBe(true));
    expect(mockEndOuting).not.toHaveBeenCalled();
  });

  it('ignored, nothing happens: the day stays live and the row goes once the user is back', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const { result, rerender } = setup(north(200));
    await waitFor(() => expect(result.current.state).toBe('live'));
    rerender({ c: north(3_500) });
    await waitFor(() => expect(result.current.leftAsked).toBe(true));
    rerender({ c: north(100) });
    await waitFor(() => expect(result.current.leftAsked).toBe(false));
    expect(result.current.state).toBe('live');
    expect(mockEndOuting).not.toHaveBeenCalled();
  });

  it('at Home on the day itself, beyond 3 km: asks, never ends', async () => {
    setHomeLocation({ address: 'Home', ...north(5_000) });
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const { result } = setup(north(5_000));
    await waitFor(() => expect(result.current.leftAsked).toBe(true));
    expect(mockEndOuting).not.toHaveBeenCalled();
  });

  it('writes no lastSeenAt for a day not yet arrived at, or already ended', async () => {
    mockGetOutings.mockResolvedValue([day(), day({ id: 'o-2', arrivedAt: stamp(1), endedAt: stamp(2) })]);
    const { rerender } = setup(north(10_000));
    await waitFor(() => expect(mockGetOutings).toHaveBeenCalled());
    rerender({ c: north(9_000) });
    await act(async () => { await Promise.resolve(); });
    expect(mockMarkSeen).not.toHaveBeenCalled();
  });

  it("keeps yesterday's day while the user is still nearer it than today's close spot", async () => {
    at(SUNDAY, '09:00:00');
    mockGetOutings.mockResolvedValue([camping(), day({ id: 'sun', date: SUNDAY, centerLat: north(1_200).lat })]);
    const { result, rerender } = setup(north(100));
    await waitFor(() => expect(result.current.day?.id).toBe('o-1'));
    expect(result.current.state).toBe('live');
    expect(mockEndOuting).not.toHaveBeenCalled();
    expect(mockMarkArrived).not.toHaveBeenCalled();

    rerender({ c: north(1_000) });
    await waitFor(() => expect(mockMarkArrived).toHaveBeenCalledWith('uid-1', 'sun'));
    expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1');
    await waitFor(() => expect(result.current.day?.id).toBe('sun'));
  });

  it("ends yesterday's day when the user arrives at today's", async () => {
    at(SUNDAY, '10:00:00');
    mockGetOutings.mockResolvedValue([camping(), day({ id: 'sun', date: SUNDAY })]);
    const { result } = setup(north(100));
    await waitFor(() => expect(mockMarkArrived).toHaveBeenCalledWith('uid-1', 'sun'));
    expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1');
    await waitFor(() => expect(result.current.day?.id).toBe('sun'));
  });
});

describe('the landmark line (KAN-418)', () => {
  const jardim = (fix: { lat: number; lng: number }, metres = 40) => ({ park: [placeAt('Jardim da Torre', fix, metres)] });

  it('offers the one landmark within 100 m of the user while live, and issues no search or write of its own', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const fix = north(200);
    const { result, rerender } = setup(fix);
    await waitFor(() => expect(result.current.state).toBe('live'));
    expect(result.current.landmark).toBeNull();
    const writes = mockMarkSeen.mock.calls.length + mockSetNearPlaces.mock.calls.length;

    rerender({ c: fix, l: {
      park: [placeAt('Jardim da Torre', fix, 40), placeAt('Jardim do Fundo', fix, 90)],
      museum: [placeAt('Museu Longe', fix, 300)],
    } });
    await waitFor(() => expect(result.current.landmark?.place.name).toBe('Jardim da Torre'));
    // Reading is all it does: nothing is saved for the offer itself.
    expect(mockDismissLandmark).not.toHaveBeenCalled();
    expect(mockMarkSeen.mock.calls.length + mockSetNearPlaces.mock.calls.length).toBeLessThanOrEqual(writes + 1);
  });

  it('offers nothing when nothing qualifies, and nothing before arriving or after the day ends', async () => {
    mockGetOutings.mockResolvedValue([day()]);
    const fix = north(10_000);
    const waiting = setup(fix, NO_PLACES, jardim(fix, 20));
    await waitFor(() => expect(mockGetOutings).toHaveBeenCalled());
    await act(async () => {});
    expect(waiting.result.current.landmark).toBeNull();

    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(2) })]);
    const near = north(200);
    const ended = setup(near, NO_PLACES, jardim(near, 20));
    await waitFor(() => expect(ended.result.current.state).toBe('ended'));
    expect(ended.result.current.landmark).toBeNull();
  });

  it('is not hidden by a leisure line of the day: only other kinds would hide it', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    mockGetOutingTasks.mockResolvedValue([line('see-tower', false, { poi: 'historical_landmark' })]);
    const fix = north(200);
    const { result } = setup(fix, NO_PLACES, { historical_landmark: [placeAt('Torre de Belém', fix, 30)] });
    await waitFor(() => expect(result.current.landmark?.place.name).toBe('Torre de Belém'));
    expect(result.current.lines.map(l => l.id)).toEqual(['see-tower']);
  });

  it("waits for the day's own lines: an empty list is not 'loaded' while the read is pending", async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    let release: (v: unknown[]) => void = () => {};
    mockGetOutingTasks.mockReturnValue(new Promise(resolve => { release = resolve as (v: unknown[]) => void; }));
    const fix = north(200);
    const { result } = setup(fix, NO_PLACES, jardim(fix));
    await waitFor(() => expect(result.current.state).toBe('live'));
    await act(async () => {});
    expect(result.current.landmark).toBeNull();
    await act(async () => { release([]); });
    await waitFor(() => expect(result.current.landmark?.place.name).toBe('Jardim da Torre'));
  });

  it('keeps to the first place shown: never swaps it for another', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const fix = north(200);
    const { result, rerender } = setup(fix, NO_PLACES, jardim(fix));
    await waitFor(() => expect(result.current.landmark?.place.name).toBe('Jardim da Torre'));

    rerender({ c: fix, l: { museum: [placeAt('Museu do Mar', fix, 10)] } });
    await waitFor(() => expect(result.current.landmark).toBeNull());
    rerender({ c: fix, l: { ...jardim(fix), museum: [placeAt('Museu do Mar', fix, 10)] } });
    await waitFor(() => expect(result.current.landmark?.place.name).toBe('Jardim da Torre'));
  });

  it('is put away for good by "Not today": saved once, rolled back if the write fails', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const fix = north(200);
    const { result } = setup(fix, NO_PLACES, jardim(fix));
    await waitFor(() => expect(result.current.landmark).not.toBeNull());

    act(() => { result.current.dismissLandmark(); });
    expect(result.current.landmark).toBeNull();
    expect(mockDismissLandmark).toHaveBeenCalledTimes(1);
    expect(mockDismissLandmark).toHaveBeenCalledWith('uid-1', 'o-1');
    expect(result.current.day?.leisureDismissed).toBe(true);
  });

  it('comes back when the dismissal could not be saved', async () => {
    mockDismissLandmark.mockRejectedValue(new Error('offline'));
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const fix = north(200);
    const { result } = setup(fix, NO_PLACES, jardim(fix));
    await waitFor(() => expect(result.current.landmark).not.toBeNull());
    act(() => { result.current.dismissLandmark(); });
    await waitFor(() => expect(result.current.landmark).not.toBeNull());
  });

  it('stays dismissed when the day already carries the dismissal', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), leisureDismissed: true })]);
    const fix = north(200);
    const { result } = setup(fix, NO_PLACES, jardim(fix));
    await waitFor(() => expect(result.current.state).toBe('live'));
    expect(result.current.landmark).toBeNull();
  });

  it('is not offered while "Is that the day?" is asking', async () => {
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    const away = north(5_000);
    const { result } = setup(away, NO_PLACES, jardim(away));
    await waitFor(() => expect(result.current.leftAsked).toBe(true));
    expect(result.current.landmark).toBeNull();
  });
});

it('gives every day still to come another go at learning its place, never a closed one (KAN-567)', async () => {
  mockGetOutings.mockResolvedValue([
    day({ id: 'o-ahead', date: '2026-12-20' }),
    day({ id: 'o-gone', date: '2026-12-01' }),
  ]);
  setup(north(10_000));
  await waitFor(() => expect(mockLearnWaiting).toHaveBeenCalled());
  const [passed, today] = mockLearnWaiting.mock.calls[0] as [Outing[], string];
  expect(passed.map(o => o.id)).toEqual(['o-ahead']);
  expect(today).toBe(TODAY);
});

it('a read that started before a day was kept here does not drop it (KAN-532 review)', async () => {
  mockGetOutings.mockResolvedValueOnce([]);
  const { result } = setup(null);
  await waitFor(() => expect(result.current.loaded).toBe(true));

  let answer: (v: Outing[]) => void = () => {};
  mockGetOutings.mockReturnValueOnce(new Promise<Outing[]>(resolve => { answer = resolve; }));
  let reading: Promise<void> = Promise.resolve();
  act(() => { reading = result.current.reload(); });
  const memory = day({ id: 'unplanned-2026-12-06', date: '2026-12-06', unplanned: true });
  act(() => { result.current.keepDay(memory); });
  await act(async () => { answer([]); await reading; });
  expect(result.current.outings.map(o => o.id)).toEqual(['unplanned-2026-12-06']);

  // Once a read returns it, the read's copy is the one kept.
  mockGetOutings.mockResolvedValueOnce([{ ...memory, destination: 'Sintra (read)' }]);
  await act(async () => { await result.current.reload(); });
  expect(result.current.outings.map(o => o.destination)).toEqual(['Sintra (read)']);
});

// ─── KAN-596: a timed day ends when its time is over ────────────────────────

describe('timed days (KAN-596)', () => {
  it('a morning day arrived at: live at 12:59; the first check after 13:00 ends it into its memory', async () => {
    jest.setSystemTime(new Date(`${TODAY}T12:59:00`));
    mockGetOutings.mockResolvedValue([day({ window: 'morning', arrivedAt: stamp(9 * 3_600_000) })]);
    const { result } = setup(north(200));
    await waitFor(() => expect(result.current.state).toBe('live'));

    jest.setSystemTime(new Date(`${TODAY}T13:05:00`));
    await act(async () => { result.current.reloadIfNewDay(); });
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
    // Its open lines went home: the list is read again.
    expect(refreshTasks).toHaveBeenCalled();
    await waitFor(() => expect(result.current.state).toBe('ended'));
    expect(result.current.day?.id).toBe('o-1');
  });

  it('a morning day never arrived at: over after 13:00, with no memory', async () => {
    jest.setSystemTime(new Date(`${TODAY}T13:05:00`));
    mockGetOutings.mockResolvedValue([day({ window: 'morning' })]);
    const { result } = setup(north(10_000));
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'o-1'));
    expect(result.current.day).toBeNull();
    expect(result.current.hasDayToday).toBe(false);
  });

  it('a close that fails at 13:00 is tried again at the next check', async () => {
    jest.setSystemTime(new Date(`${TODAY}T12:00:00`));
    mockGetOutings.mockResolvedValue([day({ window: 'morning', arrivedAt: stamp(9 * 3_600_000) })]);
    const { result } = setup(north(200));
    await waitFor(() => expect(result.current.state).toBe('live'));

    jest.setSystemTime(new Date(`${TODAY}T13:05:00`));
    mockEndOuting.mockRejectedValueOnce(new Error('offline'));
    await act(async () => { result.current.reloadIfNewDay(); });
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledTimes(1));
    expect(result.current.state).toBe('live');

    await act(async () => { result.current.reloadIfNewDay(); });
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.state).toBe('ended'));
  });

  it('an All day day: 13:00 and 19:00 pass with no re-read and no end', async () => {
    jest.setSystemTime(new Date(`${TODAY}T12:00:00`));
    mockGetOutings.mockResolvedValue([day({ window: 'allDay', arrivedAt: stamp(1) })]);
    const { result } = setup(north(200));
    await waitFor(() => expect(result.current.state).toBe('live'));
    const reads = mockGetOutings.mock.calls.length;

    jest.setSystemTime(new Date(`${TODAY}T19:30:00`));
    await act(async () => { result.current.reloadIfNewDay(); });
    expect(mockGetOutings).toHaveBeenCalledTimes(reads);
    expect(mockEndOuting).not.toHaveBeenCalled();
    expect(result.current.state).toBe('live');
  });
});

// ─── KAN-581 review: a refused write, from any screen ───────────────────────

describe('a write the server refuses (KAN-581)', () => {
  it('a day ended on the day screen and refused shows live again, its lines read again', async () => {
    // The day screen ended it on the phone before Today read.
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1), endedAt: stamp(2) })]);
    const { result } = setup(north(200));
    await waitFor(() => expect(result.current.state).toBe('ended'));
    const lineReads = mockGetOutingTasks.mock.calls.length;

    // Firestore undid the end on the phone.
    mockGetOutings.mockResolvedValue([day({ arrivedAt: stamp(1) })]);
    await act(async () => { refuse('o-1', 'end'); });

    await waitFor(() => expect(result.current.state).toBe('live'));
    expect(mockGetOutingTasks.mock.calls.length).toBeGreaterThan(lineReads);
    expect(refreshTasks).toHaveBeenCalled();
  });

  it('a new day kept in Go out and refused goes from Today', async () => {
    mockGetOutings.mockResolvedValue([]);
    const { result } = setup(north(200));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    act(() => { result.current.keepDay(day({ id: 'new' })); });
    expect(result.current.outings.map(o => o.id)).toEqual(['new']);

    await act(async () => { refuse('new', 'keep'); });
    await waitFor(() => expect(result.current.outings).toEqual([]));
  });

  it('a read that started before a change does not bring the old copy back', async () => {
    mockGetOutings.mockResolvedValue([day()]);
    const { result } = setup(north(200));
    await waitFor(() => expect(result.current.day?.destination).toBe('Belém'));

    let land: (days: Outing[]) => void = () => {};
    mockGetOutings.mockImplementationOnce(() => new Promise(resolve => { land = resolve; }));
    let reading: Promise<void> = Promise.resolve();
    act(() => { reading = result.current.reload(); });
    act(() => { result.current.keepDay(day({ destination: 'Sintra' })); });
    await act(async () => { land([day()]); await reading; });
    expect(result.current.day?.destination).toBe('Sintra');

    // A read that started after the change is the truth again.
    mockGetOutings.mockResolvedValue([day({ destination: 'Cascais' })]);
    await act(async () => { await result.current.reload(); });
    expect(result.current.day?.destination).toBe('Cascais');
  });

  it('a past day whose close was refused shows as the phone holds it, and is not closed again', async () => {
    const past = day({ id: 'past', date: '2026-12-03', arrivedAt: stamp(1, '2026-12-03') });
    mockGetOutings.mockResolvedValue([past]);
    const { result } = setup(null);
    await waitFor(() => expect(mockEndOuting).toHaveBeenCalledWith('uid-1', 'past'));
    await waitFor(() => expect(result.current.outings[0]?.endedAt).toBeDefined());

    await act(async () => { refuse('past', 'end'); });
    await waitFor(() => expect(result.current.outings[0]?.endedAt).toBeUndefined());
    expect(mockEndOuting).toHaveBeenCalledTimes(1);
  });
});
