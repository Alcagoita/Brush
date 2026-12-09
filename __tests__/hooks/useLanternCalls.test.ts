/**
 * useLanternCalls — KAN-509: the favourite call reads only the phone's own
 * places; the new-usual call seeds silently and announces once.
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
const mockUpsertUser = jest.fn((..._a: unknown[]) => Promise.resolve());
jest.mock('../../src/services/firestore', () => ({ upsertUser: (...a: unknown[]) => mockUpsertUser(...a) }));
const mockLogTap = jest.fn();
jest.mock('../../src/services/analytics', () => ({ logTap: (...a: unknown[]) => mockLogTap(...a) }));
const mockWatch = jest.fn();
jest.mock('expo-location', () => ({ watchPositionAsync: (...a: unknown[]) => mockWatch(...a) }), { virtual: true });

import { lastBrushedKey, useLanternCalls, useLanternCallShownLog } from '../../src/hooks/useLanternCalls';
import { NEARBY_RADIUS } from '../../src/types';
import type { LanternUsualsState, Task, User } from '../../src/types';
import type { TaughtPlace } from '../../src/services/firestore/taughtPlaces';
import { brandKey } from '../../src/services/places';
import { todayISO } from '../../src/utils/date';

const AT = { lat: 38.72, lng: -9.14 };
const MARES = { id: 'cafe_mares', poiType: 'cafe', name: 'Café Marés', createdAt: {} } as unknown as TaughtPlace;
const firstSession = (lanternUsuals?: LanternUsualsState) =>
  ({ known: true, isFirstSession: false, user: { uid: 'u', lanternUsuals } as unknown as User });
const base = {
  uid: 'u',
  firstSession: firstSession({ told: [], pending: null }),
  lantern: 'outside' as const,
  areaNotice: null,
  coords: AT,
  nearby: {},
  tasks: [] as Task[],
  places: { taught: [MARES], learned: [], loaded: true },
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
    expect(mockQueryCache).toHaveBeenCalledWith(AT.lat, AT.lng, ['cafe'], NEARBY_RADIUS);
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

  it('once per day: a tap hears it, a new mount the same day stays quiet', () => {
    const { result, unmount } = renderHook(() => useLanternCalls(base));
    expect(result.current.favourite).not.toBeNull();
    act(() => result.current.onLanternTap());
    expect(result.current.favourite).toBeNull();
    unmount();
    const again = renderHook(() => useLanternCalls(base));
    expect(again.result.current.favourite).toBeNull();
  });

  it('gone once it stops holding, and not back the same day', () => {
    const { result, rerender } = renderHook((p: typeof base) => useLanternCalls(p), { initialProps: base });
    expect(result.current.favourite).not.toBeNull();
    rerender({ ...base, nearby: { cafe: [{ placeId: 'n', name: 'Café Marés', lat: 0, lng: 0, distanceMeters: 80 }] } });
    expect(result.current.favourite).toBeNull();
    rerender({ ...base });
    expect(result.current.favourite).toBeNull();
  });
});

describe('a place that became your usual', () => {
  const LEARNED = [{ poiType: 'cafe', name: 'Pastelaria Sol', visitCount: 3 }];

  it('seeds silently on first run and writes the user doc', () => {
    const { result } = renderHook(() => useLanternCalls({
      ...base, lantern: 'home', firstSession: firstSession(undefined), places: { taught: [], learned: LEARNED, loaded: true },
    }));
    expect(result.current.usual).toBeNull();
    expect(mockUpsertUser).toHaveBeenCalledWith('u', { lanternUsuals: { told: [brandKey('cafe', 'Pastelaria Sol')], pending: null } });
  });

  it('waits for both reads before seeding', () => {
    renderHook(() => useLanternCalls({
      ...base, firstSession: { known: false, isFirstSession: false, user: null }, places: { taught: [], learned: LEARNED, loaded: true },
    }));
    renderHook(() => useLanternCalls({
      ...base, firstSession: firstSession(undefined), places: { taught: [], learned: [], loaded: false },
    }));
    expect(mockUpsertUser).not.toHaveBeenCalled();
  });

  it('announces a later promotion, in any known place, until tapped', () => {
    const { result } = renderHook(() => useLanternCalls({
      ...base, lantern: 'mall', places: { taught: [], learned: LEARNED, loaded: true },
    }));
    expect(result.current.usual).toEqual({ name: 'Pastelaria Sol', poiType: 'cafe' });
    expect(mockUpsertUser).toHaveBeenLastCalledWith('u', { lanternUsuals: {
      told: [brandKey('cafe', 'Pastelaria Sol')],
      pending: { key: brandKey('cafe', 'Pastelaria Sol'), poiType: 'cafe', name: 'Pastelaria Sol', since: todayISO() },
    } });
    act(() => result.current.onLanternTap());
    expect(result.current.usual).toBeNull();
    expect(mockUpsertUser).toHaveBeenLastCalledWith('u', { lanternUsuals: { told: [brandKey('cafe', 'Pastelaria Sol')], pending: null } });
  });

  it('a favourite that reaches three visits is not announced as a usual', () => {
    const { result } = renderHook(() => useLanternCalls({
      ...base, lantern: 'home', places: { taught: [MARES], learned: [{ poiType: 'cafe', name: 'Café Marés', visitCount: 3 }], loaded: true },
    }));
    expect(result.current.usual).toBeNull();
  });

  it('not without a known place', () => {
    const { result } = renderHook(() => useLanternCalls({
      ...base, lantern: 'locating', places: { taught: [], learned: LEARNED, loaded: true },
    }));
    expect(result.current.usual).toBeNull();
  });
});

describe('lastBrushedKey', () => {
  const brushed = (name: string, ms: number | null) => ({
    id: name, done: true, completedPoiType: 'cafe', completedPlaceName: name,
    completedAt: ms == null ? undefined : { toMillis: () => ms },
  } as unknown as Task);

  it('is the latest brush at a known place, an unconfirmed one counting as latest', () => {
    expect(lastBrushedKey([brushed('A', 1), brushed('B', 2)])).toBe(brandKey('cafe', 'B'));
    expect(lastBrushedKey([brushed('A', 5), brushed('B', null)])).toBe(brandKey('cafe', 'B'));
    expect(lastBrushedKey([])).toBeNull();
  });
});

describe('useLanternCallShownLog', () => {
  it('logs each call once, with its kind and nothing about the place', () => {
    const { rerender } = renderHook(
      ({ n, k }: { n: 'favouriteNear' | 'newUsual' | null; k: string | null }) => useLanternCallShownLog(n, k),
      { initialProps: { n: 'favouriteNear', k: 'a' } },
    );
    rerender({ n: 'favouriteNear', k: 'a' });
    rerender({ n: null, k: null });
    rerender({ n: 'newUsual', k: 'b' });
    expect(mockLogTap.mock.calls).toEqual([
      ['lantern_call_shown', { kind: 'favourite_near' }],
      ['lantern_call_shown', { kind: 'new_usual' }],
    ]);
  });
});
