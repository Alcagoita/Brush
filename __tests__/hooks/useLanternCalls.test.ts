/**
 * useLanternCalls — KAN-509: the favourite call reads only the phone's own
 * places.
 */
import { act, renderHook } from '@testing-library/react-native';

const mockQueryCache = jest.fn();
jest.mock('../../src/services/habitatCache', () => ({
  queryHabitatCache: (...a: unknown[]) => mockQueryCache(...a),
  subscribeHabitatWrites: () => () => {},
}));
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));
const mockLogTap = jest.fn();
jest.mock('../../src/services/analytics', () => ({ logTap: (...a: unknown[]) => mockLogTap(...a) }));
const mockWatch = jest.fn();
jest.mock('expo-location', () => ({ watchPositionAsync: (...a: unknown[]) => mockWatch(...a) }), { virtual: true });

import { useLanternCalls, useLanternCallShownLog } from '../../src/hooks/useLanternCalls';
import { NEARBY_RADIUS } from '../../src/types';
import type { TaughtPlace } from '../../src/services/firestore/taughtPlaces';
import { brandKey } from '../../src/services/places';
import { todayISO } from '../../src/utils/date';

const AT = { lat: 38.72, lng: -9.14 };
const MARES = { id: 'cafe_mares', poiType: 'cafe', name: 'Café Marés', createdAt: {} } as unknown as TaughtPlace;
const base = {
  uid: 'u',
  lantern: 'outside' as const,
  areaNotice: null,
  coords: AT,
  nearby: {},
  tasks: [],
  places: { favourites: [MARES], loaded: true },
};

const fetchSpy = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.clear();
  global.fetch = fetchSpy as unknown as typeof fetch;
  mockQueryCache.mockReturnValue({ cafe: [{ placeId: 'p', name: 'Café Marés', lat: 0, lng: 0, distanceMeters: 200 }] });
});

describe('a favourite close by', () => {
  it('comes from a cache read alone: no request, no location subscription', () => {
    const { result } = renderHook(() => useLanternCalls(base));
    expect(result.current.favourite?.name).toBe('Café Marés');
    // Every cached place within 400 m, not the first 50: the favourite may be further down.
    expect(mockQueryCache).toHaveBeenCalledWith(AT.lat, AT.lng, ['cafe'], NEARBY_RADIUS, { maxResultsPerType: null });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mockWatch).not.toHaveBeenCalled();
  });

  it('reads nothing at home', () => {
    const { result } = renderHook(() => useLanternCalls({ ...base, lantern: 'home' }));
    expect(result.current.favourite).toBeNull();
    expect(mockQueryCache).not.toHaveBeenCalled();
  });

  it('reads again only when the settled position moves', () => {
    const { rerender } = renderHook((p: typeof base) => useLanternCalls(p), { initialProps: base });
    const calls = mockQueryCache.mock.calls.length;
    rerender({ ...base });
    expect(mockQueryCache.mock.calls.length).toBe(calls);
    rerender({ ...base, coords: { lat: 38.73, lng: -9.15 } });
    expect(mockQueryCache.mock.calls.length).toBe(calls + 1);
  });

  it('once per day: "Not today" ends it, a new mount the same day stays quiet', () => {
    const { result, unmount } = renderHook(() => useLanternCalls(base));
    expect(result.current.favourite).not.toBeNull();
    act(() => result.current.dismissFavourite());
    expect(result.current.favourite).toBeNull();
    unmount();
    const again = renderHook(() => useLanternCalls(base));
    expect(again.result.current.favourite).toBeNull();
  });

  it('ends when its branch closes, with nobody moving (KAN-620)', () => {
    jest.useFakeTimers();
    try {
      const at = new Date();
      at.setHours(10, 0, 0, 0);
      jest.setSystemTime(at);
      mockQueryCache.mockReturnValue({ cafe: [{ placeId: 'p', name: 'Café Marés', lat: 0, lng: 0, distanceMeters: 200, openMin: 480, closeMin: 630 }] });
      const { result } = renderHook(() => useLanternCalls(base));
      expect(result.current.favourite?.closeMin).toBe(630);
      act(() => { jest.advanceTimersByTime(29 * 60_000); });
      expect(result.current.favourite).not.toBeNull();
      act(() => { jest.advanceTimersByTime(2 * 60_000); });
      expect(result.current.favourite).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('gone once it stops holding, and not back the same day', () => {
    const { result, rerender } = renderHook((p: typeof base) => useLanternCalls(p), { initialProps: base });
    expect(result.current.favourite).not.toBeNull();
    const tasks = [{ id: 't', done: false, poi: 'cafe' }] as never;
    rerender({ ...base, tasks, nearby: { cafe: [{ placeId: 'n', name: 'Café Marés', lat: 0, lng: 0, distanceMeters: 80 }] } });
    expect(result.current.favourite).toBeNull();
    rerender({ ...base });
    expect(result.current.favourite).toBeNull();
  });
});

describe('a favourite whose day rolls over while it shows', () => {
  it('is marked for the new day, so "Not today" ends it for that day too', () => {
    mockPrompts.set('lanternCalls.favouriteShown.u', { [brandKey('cafe', 'Café Marés')]: '2000-01-01' });
    const { result } = renderHook(() => useLanternCalls(base));
    expect(result.current.favourite).not.toBeNull();
    expect(mockPrompts.get('lanternCalls.favouriteShown.u')).toEqual({ [brandKey('cafe', 'Café Marés')]: todayISO() });
    act(() => result.current.dismissFavourite());
    expect(result.current.favourite).toBeNull();
  });
});

describe('useLanternCallShownLog', () => {
  it('logs each call once, with its kind and nothing about the place', () => {
    const { rerender } = renderHook(
      ({ n, k }: { n: 'favouriteNear' | null; k: string | null }) => useLanternCallShownLog(n, k),
      { initialProps: { n: 'favouriteNear', k: 'a' } },
    );
    rerender({ n: 'favouriteNear', k: 'a' });
    rerender({ n: null, k: null });
    rerender({ n: 'favouriteNear', k: 'b' });
    expect(mockLogTap.mock.calls).toEqual([
      ['lantern_call_shown', { kind: 'favourite_near' }],
      ['lantern_call_shown', { kind: 'favourite_near' }],
    ]);
  });
});
