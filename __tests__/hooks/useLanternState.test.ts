/**
 * useLanternState — KAN-301.
 *
 * Covers the POI-independent one-shot position seed, foreground re-seed, the
 * home hysteresis surviving a mall/trip override, and the locating→unavailable
 * timing (min-visible floor, ceiling, never-regress).
 */
import { renderHook, act } from '@testing-library/react-native';
import { AppState } from 'react-native';

const mockGetHomeLocation = jest.fn();
const mockDistanceFromHome = jest.fn();
const mockGetPositionLowAccuracy = jest.fn();
/** What useOfflineCoverage reports. */
let mockOfflineCoverage: { offline: boolean; hasCache: boolean | null } = { offline: false, hasCache: null };

jest.mock('../../src/services/home', () => ({
  getHomeLocation:  () => mockGetHomeLocation(),
  distanceFromHome: (...a: unknown[]) => mockDistanceFromHome(...a),
}));
const mockGetLastKnownPosition = jest.fn().mockResolvedValue(null);
jest.mock('../../src/services/geolocation', () => ({
  getPositionLowAccuracy: () => mockGetPositionLowAccuracy(),
  getLastKnownPosition:   () => mockGetLastKnownPosition(),
}));
// maps pulls in firebase via placesFunctions.
const mockReverseGeocode = jest.fn().mockResolvedValue(null);
jest.mock('../../src/services/maps', () => ({ reverseGeocode: (...a: unknown[]) => mockReverseGeocode(...a) }));
jest.mock('../../src/hooks/useOfflineCoverage', () => ({
  useOfflineCoverage: () => mockOfflineCoverage,
}));
// proximity is imported for its PlaceContext type only (erased at runtime), but
// mocking it keeps firebase/notifee out of this file's graph regardless.
jest.mock('../../src/services/proximity', () => ({ NEARBY_RADIUS: 400 }));
const mockGetCachedAreaName = jest.fn<string | null, [number, number, number?]>(() => null);
// KAN-569 — the hook looks again when places are written; captured so a test can fire it.
let mockWritesListener: (() => void) | null = null;
jest.mock('../../src/services/habitatCache', () => ({
  getCachedAreaName: (lat: number, lng: number, radius?: number) => mockGetCachedAreaName(lat, lng, radius),
  subscribeHabitatWrites: (listener: () => void) => {
    mockWritesListener = listener;
    return () => { mockWritesListener = null; };
  },
}));

// KAN-513 — centre detection is driven per test; by default no outline covers the fix.
const mockUpdateCentreContext = jest.fn().mockReturnValue(null);
jest.mock('../../src/services/centreDetection', () => ({
  updateCentreContext: (...a: unknown[]) => mockUpdateCentreContext(...a),
}));

// KAN-513 — the hook re-checks when stored outlines change; captured here so a test can fire it.
let mockOutlinesListener: (() => void) | null = null;
jest.mock('../../src/services/venueInventory', () => ({
  subscribeVenueInventory: (listener: () => void) => {
    mockOutlinesListener = listener;
    return () => { mockOutlinesListener = null; };
  },
}));

let mockLocationAllowed: boolean | null = true;
jest.mock('../../src/services/locationAccess', () => ({
  useLocationAccess: () => ({ allowed: mockLocationAllowed }),
}));

import {
  useLanternState,
  LOCATING_MIN_MS,
  LOCATING_CEILING_MS,
  LOCATING_CEILING_OFFLINE_MS,
  FIX_RETRY_MS,
} from '../../src/hooks/useLanternState';
import type { PlaceContext } from '../../src/services/proximity';

const HOME = { address: 'home', lat: 38.72, lng: -9.14 };
const COORDS = { lat: 38.72, lng: -9.14 };
const mallCtx = { kind: 'mall', snapshot: { name: 'Colombo' } } as unknown as PlaceContext;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  mockLocationAllowed = true;
  mockOfflineCoverage = { offline: false, hasCache: null };
  mockGetCachedAreaName.mockReturnValue(null);
  mockReverseGeocode.mockResolvedValue(null);
  mockGetLastKnownPosition.mockResolvedValue(null);
  mockUpdateCentreContext.mockReset();
  mockUpdateCentreContext.mockReturnValue(null);
});
afterEach(() => {
  jest.useRealTimers();
});

it('resolves to Home with no POI tasks (coords null) once its own one-shot fix lands (AC1)', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  mockDistanceFromHome.mockReturnValue(40); // within 150 m
  mockGetPositionLowAccuracy.mockResolvedValue({ lat: 38.72, lng: -9.14 });

  const { result } = renderHook(() => useLanternState(null, null, true));
  expect(result.current).toEqual({ kind: 'locating' }); // before the fix: held, not Outside

  await act(async () => {});                                   // one-shot resolves
  await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); }); // clear the floor

  expect(result.current).toEqual({ kind: 'home' });
  expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(1); // one read, no watcher
});

it('shows the centre with no POI tasks when its own fix is inside a centre outline (KAN-513)', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  mockDistanceFromHome.mockReturnValue(4000);
  mockGetPositionLowAccuracy.mockResolvedValue({ lat: 38.7546, lng: -9.1882 });
  mockUpdateCentreContext.mockReturnValue({ venueId: 'centro-comercial-colombo', name: 'Centro Comercial Colombo' });

  const { result } = renderHook(() => useLanternState(null, null, true));
  await act(async () => {});
  await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });

  expect(result.current).toEqual({ kind: 'mall', name: 'Centro Comercial Colombo' });
  expect(mockUpdateCentreContext).toHaveBeenCalledWith(38.7546, -9.1882);
});

it('never lets the cached OS fix enter a centre; only a live fix feeds detection (KAN-513)', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  mockDistanceFromHome.mockReturnValue(4000);
  const INSIDE = { lat: 38.7546, lng: -9.1882 };   // the cached fix: minutes old, inside
  const OUTSIDE = { lat: 38.7560, lng: -9.1882 };  // the live fix: just outside the door
  mockGetLastKnownPosition.mockResolvedValue(INSIDE);
  let resolveLive: (c: { lat: number; lng: number }) => void = () => {};
  mockGetPositionLowAccuracy.mockReturnValue(new Promise(r => { resolveLive = r; }));
  mockUpdateCentreContext.mockImplementation((lat: number) =>
    (lat === INSIDE.lat ? { venueId: 'centro-comercial-colombo', name: 'Centro Comercial Colombo' } : null));

  const { result } = renderHook(() => useLanternState(null, null, true));
  await act(async () => {});                                     // cached fix lands
  expect(mockUpdateCentreContext).not.toHaveBeenCalled();
  await act(async () => { resolveLive(OUTSIDE); });              // live fix lands
  await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });

  expect(mockUpdateCentreContext.mock.calls).toEqual([[OUTSIDE.lat, OUTSIDE.lng]]);
  expect(result.current.kind).not.toBe('mall');
});

it('re-checks the same fix when a centre outline is stored after it (KAN-513)', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  mockDistanceFromHome.mockReturnValue(4000);
  mockGetPositionLowAccuracy.mockResolvedValue({ lat: 38.7546, lng: -9.1882 });

  const { result } = renderHook(() => useLanternState(null, null, true));
  await act(async () => {});
  await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });
  expect(result.current.kind).not.toBe('mall');

  // The centre's download finishes while the user stands inside.
  mockUpdateCentreContext.mockReturnValue({ venueId: 'centro-comercial-colombo', name: 'Centro Comercial Colombo' });
  await act(async () => { mockOutlinesListener?.(); });

  expect(result.current).toEqual({ kind: 'mall', name: 'Centro Comercial Colombo' });
});

it('leaves the engine context alone when the engine already resolved one (KAN-513)', () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  mockDistanceFromHome.mockReturnValue(4000);

  const { result } = renderHook(() => useLanternState(mallCtx, COORDS, true));

  expect(result.current).toEqual({ kind: 'mall', name: 'Colombo' });
  expect(mockUpdateCentreContext).not.toHaveBeenCalled();
});

it('holds locating for the min-visible floor even when the fix is fast (no flash)', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  mockDistanceFromHome.mockReturnValue(40);
  let resolveFix: (c: { lat: number; lng: number }) => void = () => {};
  mockGetPositionLowAccuracy.mockReturnValue(new Promise(r => { resolveFix = r; }));

  const { result } = renderHook(() => useLanternState(null, null, true));
  expect(result.current.kind).toBe('locating');

  await act(async () => { resolveFix({ lat: 38.72, lng: -9.14 }); }); // fast fix
  expect(result.current.kind).toBe('locating');                       // floor still holds

  await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });
  expect(result.current.kind).toBe('home');
});

describe('"Can\'t find you" means we gave up, never "still trying" (KAN-377 AC3)', () => {
  it('a slow fix is never called a failure — a pending call holds locating indefinitely', async () => {
    // The KAN-377 bug: offline, a cold GPS fix routinely outlives the old 10 s
    // timer, so the app claimed it couldn't find a user it was about to find.
    mockGetHomeLocation.mockReturnValue(HOME);
    mockGetPositionLowAccuracy.mockReturnValue(new Promise(() => {})); // still looking

    const { result } = renderHook(() => useLanternState(null, null, true));
    expect(result.current).toEqual({ kind: 'locating' });

    await act(async () => { jest.advanceTimersByTime(LOCATING_CEILING_MS * 10); });
    expect(result.current).toEqual({ kind: 'locating' });
  });

  it('admits it only once the position call actually failed, past the budget', async () => {
    mockGetHomeLocation.mockReturnValue(HOME);
    mockGetPositionLowAccuracy.mockRejectedValue(new Error('no fix'));

    const { result } = renderHook(() => useLanternState(null, null, true));
    await act(async () => {});
    expect(result.current).toEqual({ kind: 'locating' }); // failed, but still within budget

    await act(async () => { jest.advanceTimersByTime(LOCATING_CEILING_MS); });
    expect(result.current).toEqual({ kind: 'unavailable' });
  });

  it('offline gets the longer budget — the online ceiling alone never triggers it', async () => {
    mockOfflineCoverage = { offline: true, hasCache: true };
    mockGetHomeLocation.mockReturnValue(HOME);
    mockGetPositionLowAccuracy.mockRejectedValue(new Error('no fix'));

    const { result } = renderHook(() => useLanternState(null, null, true));
    await act(async () => {});

    await act(async () => { jest.advanceTimersByTime(LOCATING_CEILING_MS * 2); });
    expect(result.current).toEqual({ kind: 'locating' });

    await act(async () => { jest.advanceTimersByTime(LOCATING_CEILING_OFFLINE_MS); });
    expect(result.current).toEqual({ kind: 'unavailable' });
  });

  it('backs off to one minute, stops when location is off, and resumes immediately', async () => {
    mockGetHomeLocation.mockReturnValue(null);
    mockGetPositionLowAccuracy.mockRejectedValue(new Error('no fix'));
    const { rerender } = renderHook(() => useLanternState(null, null, true));
    await act(async () => {});
    for (const delay of [5, 10, 20, 40, 60, 60]) {
      const count = mockGetPositionLowAccuracy.mock.calls.length;
      await act(async () => { jest.advanceTimersByTime(delay * 1000 - 1); });
      expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(count);
      await act(async () => { jest.advanceTimersByTime(1); });
      expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(count + 1);
    }
    mockLocationAllowed = false;
    await act(async () => { rerender({}); });
    await act(async () => { jest.advanceTimersByTime(120_000); });
    expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(7);
    mockLocationAllowed = true;
    mockGetPositionLowAccuracy.mockResolvedValue(COORDS);
    await act(async () => { rerender({}); });
    expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(8);
  });

  it('retries after a rejection instead of giving up silently, and recovers', async () => {
    // Before KAN-377 one rejection ended the seed for good: the effect's deps
    // could not change without a fix, so nothing ever asked again.
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);
    mockGetPositionLowAccuracy
      .mockRejectedValueOnce(new Error('no fix'))
      .mockRejectedValueOnce(new Error('no fix'))
      .mockResolvedValue({ lat: 38.72, lng: -9.14 });

    const { result } = renderHook(() => useLanternState(null, null, true));
    await act(async () => {});
    expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(1);

    await act(async () => { jest.advanceTimersByTime(FIX_RETRY_MS); });
    expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(2);

    await act(async () => { jest.advanceTimersByTime(2 * FIX_RETRY_MS); });
    await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });

    expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(3);
    expect(result.current).toEqual({ kind: 'home' }); // recovered, no "Can't find you"
  });
});

describe('the cached OS fix answers first (KAN-377)', () => {
  it('resolves immediately from the cached fix while the live one is still acquiring', async () => {
    // Offline this is the difference between a minute of "Looking around…" and
    // the Lantern being right straight away.
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);
    mockGetLastKnownPosition.mockResolvedValue({ lat: 38.72, lng: -9.14 });
    mockGetPositionLowAccuracy.mockReturnValue(new Promise(() => {})); // still acquiring

    const { result } = renderHook(() => useLanternState(null, null, true));
    await act(async () => {});
    await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });

    expect(result.current).toEqual({ kind: 'home' });
  });

  it('a later live fix replaces the cached one — the head start does not cancel the race', async () => {
    // Regression: seeding from the cached fix used to change the seed effect's
    // dependencies, which tore down the live request still in flight. The app
    // then kept a five-minute-old position and never took the fresh one.
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);
    mockGetLastKnownPosition.mockResolvedValue({ lat: 1, lng: 1 });
    let resolveLive: (c: { lat: number; lng: number }) => void = () => {};
    mockGetPositionLowAccuracy.mockReturnValue(new Promise(r => { resolveLive = r; }));

    renderHook(() => useLanternState(null, null, true));
    await act(async () => {});
    expect(mockDistanceFromHome).toHaveBeenLastCalledWith({ lat: 1, lng: 1 }); // cached first

    await act(async () => { resolveLive({ lat: 2, lng: 2 }); });
    await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });

    expect(mockDistanceFromHome).toHaveBeenLastCalledWith({ lat: 2, lng: 2 }); // live wins
  });

  it('never overrides a live fix with the cached one', async () => {
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);
    // The cached fix resolves after the live one — it must not clobber it.
    let releaseCached: (v: unknown) => void = () => {};
    mockGetLastKnownPosition.mockReturnValue(new Promise(r => { releaseCached = r; }));
    mockGetPositionLowAccuracy.mockResolvedValue({ lat: 10, lng: 10 });

    const { result } = renderHook(() => useLanternState(null, null, true));
    await act(async () => {});
    await act(async () => { releaseCached({ lat: 99, lng: 99 }); });
    await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });

    expect(mockDistanceFromHome).toHaveBeenLastCalledWith({ lat: 10, lng: 10 });
    expect(result.current).toEqual({ kind: 'home' });
  });
});

describe('naming the area, smallest first (KAN-377 AC5/AC6, KAN-569)', () => {
  const AWAY = { lat: 38.6979, lng: -9.2067 };

  const renderOutside = () => {
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(4000); // Outside
    return renderHook(() => useLanternState(null, AWAY, true));
  };

  it('names the area offline from the area stored with the cached places', async () => {
    mockOfflineCoverage = { offline: true, hasCache: true };
    mockGetCachedAreaName.mockReturnValue('Belém');

    const { result } = renderOutside();
    await act(async () => {});

    expect(result.current).toEqual({ kind: 'outside', cityName: 'Belém' });
    expect(mockGetCachedAreaName).toHaveBeenCalledWith(AWAY.lat, AWAY.lng, 400);
    expect(mockReverseGeocode).not.toHaveBeenCalled();
  });

  it('asks no geocoder when the cache already names an area, online too', async () => {
    mockGetCachedAreaName.mockReturnValue('Belém');
    mockReverseGeocode.mockResolvedValue('Lisboa');

    const { result } = renderOutside();
    await act(async () => {});

    expect(result.current).toEqual({ kind: 'outside', cityName: 'Belém' });
    expect(mockReverseGeocode).not.toHaveBeenCalled();
  });

  it('falls back to the geocoded city when no cached place names an area', async () => {
    mockGetCachedAreaName.mockReturnValue(null);
    mockReverseGeocode.mockResolvedValue('Madrid');

    const { result } = renderOutside();
    await act(async () => {});

    expect(result.current).toEqual({ kind: 'outside', cityName: 'Madrid' });
  });

  it('asks again when connectivity returns after an empty geocode, and never twice at once', async () => {
    mockGetCachedAreaName.mockReturnValue(null);
    mockReverseGeocode.mockResolvedValue(null);

    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(4000);
    const { result, rerender } = renderHook(() => useLanternState(null, AWAY, true));
    await act(async () => {});
    expect(mockReverseGeocode).toHaveBeenCalledTimes(1);
    expect(result.current).toEqual({ kind: 'outside', cityName: null });

    // Offline, then back: the empty answer must not have closed the door.
    mockOfflineCoverage = { offline: true, hasCache: true };
    await act(async () => { rerender({}); });
    expect(mockReverseGeocode).toHaveBeenCalledTimes(1);
    mockOfflineCoverage = { offline: false, hasCache: null };
    mockReverseGeocode.mockResolvedValue('Madrid');
    await act(async () => { rerender({}); });

    expect(mockReverseGeocode).toHaveBeenCalledTimes(2);
    expect(result.current).toEqual({ kind: 'outside', cityName: 'Madrid' });
  });

  it('does not start a second geocode while the first is still pending', async () => {
    mockGetCachedAreaName.mockReturnValue(null);
    mockReverseGeocode.mockReturnValue(new Promise(() => {}));

    renderOutside();
    await act(async () => {});
    await act(async () => { mockWritesListener?.(); });

    expect(mockReverseGeocode).toHaveBeenCalledTimes(1);
  });

  it('keeps no name when neither the cache nor the geocoder has one', async () => {
    mockOfflineCoverage = { offline: true, hasCache: true };
    mockGetCachedAreaName.mockReturnValue(null);

    const { result } = renderOutside();
    await act(async () => {});

    expect(result.current).toEqual({ kind: 'outside', cityName: null });
  });

  it('swaps the city for the area once the places of this search land, with no second geocode', async () => {
    mockGetCachedAreaName.mockReturnValue(null);
    mockReverseGeocode.mockResolvedValue('Lisboa');

    const { result } = renderOutside();
    await act(async () => {});
    expect(result.current).toEqual({ kind: 'outside', cityName: 'Lisboa' });

    mockGetCachedAreaName.mockReturnValue('Belém');
    await act(async () => { mockWritesListener?.(); });

    expect(result.current).toEqual({ kind: 'outside', cityName: 'Belém' });
    expect(mockReverseGeocode).toHaveBeenCalledTimes(1);
  });

  it('never lets a late geocode replace an area it already holds', async () => {
    mockGetCachedAreaName.mockReturnValue(null);
    let answer: (name: string) => void = () => {};
    mockReverseGeocode.mockReturnValue(new Promise<string>(resolve => { answer = resolve; }));

    const { result } = renderOutside();
    await act(async () => {});
    mockGetCachedAreaName.mockReturnValue('Belém');
    await act(async () => { mockWritesListener?.(); });
    expect(result.current).toEqual({ kind: 'outside', cityName: 'Belém' });

    await act(async () => { answer('Lisboa'); });
    expect(result.current).toEqual({ kind: 'outside', cityName: 'Belém' });
  });

  it('does not keep the old area while the next position is still being named', async () => {
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(4000);
    mockGetCachedAreaName.mockReturnValue('Belém');
    const { result, rerender } = renderHook(
      ({ c }: { c: { lat: number; lng: number } }) => useLanternState(null, c, true),
      { initialProps: { c: AWAY } },
    );
    await act(async () => {});
    expect(result.current).toEqual({ kind: 'outside', cityName: 'Belém' });

    mockGetCachedAreaName.mockReturnValue(null);
    mockReverseGeocode.mockReturnValue(new Promise(() => {}));
    await act(async () => { rerender({ c: { lat: 41.15, lng: -8.61 } }); });
    expect(result.current).toEqual({ kind: 'outside', cityName: null });
  });
});

it('never regresses to locating once a real state has resolved', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  mockDistanceFromHome.mockReturnValue(40);
  const { result, rerender } = renderHook(
    ({ c }: { c: typeof COORDS | null }) => useLanternState(null, c, true),
    { initialProps: { c: COORDS as typeof COORDS | null } },
  );
  await act(async () => {});
  expect(result.current.kind).toBe('home');

  // Engine coords disappear (a later tick with no fix) — must hold Home, not blink to locating.
  mockGetPositionLowAccuracy.mockReturnValue(new Promise(() => {}));
  await act(async () => { rerender({ c: null }); });
  expect(result.current.kind).toBe('home');
});

it('uses engine coords directly when present — warm start never shows locating (AC)', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  mockDistanceFromHome.mockReturnValue(4000); // away
  const { result } = renderHook(() => useLanternState(null, { lat: 1, lng: 2 }, true));
  expect(result.current.kind).toBe('outside'); // real from the first render, no locating
  await act(async () => {});
  expect(result.current.kind).toBe('outside');
  expect(mockGetPositionLowAccuracy).not.toHaveBeenCalled();
});

it('does not read a position when permission is not granted — stays locating', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  const { result } = renderHook(() => useLanternState(null, null, false));
  await act(async () => {});
  expect(result.current).toEqual({ kind: 'locating' });
  expect(mockGetPositionLowAccuracy).not.toHaveBeenCalled();
});

describe('location is off (KAN-641)', () => {
  it('drops the area it knew, and looks afresh once location is back', async () => {
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);
    mockGetPositionLowAccuracy.mockResolvedValue(COORDS);
    const { result, rerender } = renderHook(({ on }: { on: boolean }) => useLanternState(null, null, on), { initialProps: { on: true } });
    await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });
    expect(result.current.kind).toBe('home');

    mockLocationAllowed = false;
    await act(async () => { rerender({ on: false }); });
    expect(result.current).toEqual({ kind: 'unavailable' });

    // Back, and the new fix still on its way: not "home" from before.
    let arrive: (at: typeof COORDS) => void = () => {};
    mockGetPositionLowAccuracy.mockReturnValue(new Promise(resolve => { arrive = resolve; }));
    mockLocationAllowed = true;
    await act(async () => { rerender({ on: true }); });
    expect(result.current).toEqual({ kind: 'locating' });
    await act(async () => { arrive(COORDS); });
    await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });
    expect(result.current.kind).toBe('home');
  });

  it('says so with no home set too, and shows the area once location is back', async () => {
    mockGetHomeLocation.mockReturnValue(null);
    mockLocationAllowed = false;
    const { result, rerender } = renderHook(({ on }: { on: boolean }) => useLanternState(null, null, on), { initialProps: { on: false } });
    await act(async () => {});
    expect(result.current).toEqual({ kind: 'unavailable' });
    mockLocationAllowed = true;
    mockGetPositionLowAccuracy.mockResolvedValue(COORDS);
    mockGetCachedAreaName.mockReturnValue('Odivelas');
    await act(async () => { rerender({ on: true }); });
    await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });
    expect(result.current).toEqual({ kind: 'outside', cityName: 'Odivelas' });
  });
});

describe('no home set (KAN-678)', () => {
  beforeEach(() => { mockGetHomeLocation.mockReturnValue(null); mockDistanceFromHome.mockReturnValue(null); });

  it('looks around, then shows the area it is in', async () => {
    mockGetPositionLowAccuracy.mockResolvedValue(COORDS);
    mockGetCachedAreaName.mockReturnValue('Odivelas');
    const { result } = renderHook(() => useLanternState(null, null, true));
    expect(result.current).toEqual({ kind: 'locating' });
    await act(async () => {});
    await act(async () => { jest.advanceTimersByTime(LOCATING_MIN_MS); });
    expect(result.current).toEqual({ kind: 'outside', cityName: 'Odivelas' });
  });

  it('drops "home" once it is removed, even with no position at that moment', async () => {
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);
    const { result, rerender } = renderHook(({ at }: { at: typeof COORDS | null }) => useLanternState(null, at, true), { initialProps: { at: COORDS as typeof COORDS | null } });
    await act(async () => {});
    expect(result.current).toEqual({ kind: 'home' });
    mockGetPositionLowAccuracy.mockReturnValue(new Promise(() => {}));
    mockGetHomeLocation.mockReturnValue(null);
    mockDistanceFromHome.mockReturnValue(null);
    await act(async () => { rerender({ at: null }); });
    expect(result.current).toEqual({ kind: 'locating' });
  });

  it('claims no place while the area has no name', async () => {
    const { result } = renderHook(() => useLanternState(null, COORDS, true));
    await act(async () => {});
    expect(result.current).toEqual({ kind: 'outside', cityName: null });
  });

  it('says home as soon as one is added, and the area again when it is removed', async () => {
    const { result, rerender } = renderHook(() => useLanternState(null, COORDS, true));
    await act(async () => {});
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);
    await act(async () => { rerender({}); });
    expect(result.current).toEqual({ kind: 'home' });
    mockGetHomeLocation.mockReturnValue(null);
    mockDistanceFromHome.mockReturnValue(null);
    await act(async () => { rerender({}); });
    expect(result.current.kind).toBe('outside');
  });
});

it('keeps Home through a mall/trip override within the leave threshold (KAN-301 review)', async () => {
  mockGetHomeLocation.mockReturnValue(HOME);
  // Start at home (40 m), then 1150 m — inside the 1200 m leave threshold —
  // for the mall and the following no-context render.
  mockDistanceFromHome.mockReturnValueOnce(40).mockReturnValue(1150);

  const { result, rerender } = renderHook(
    ({ ctx }: { ctx: PlaceContext | null }) => useLanternState(ctx, COORDS, true),
    { initialProps: { ctx: null as PlaceContext | null } },
  );
  await act(async () => {});
  expect(result.current.kind).toBe('home'); // 40 m → Home, buffer now true

  await act(async () => { rerender({ ctx: mallCtx }); }); // enter mall at 1150 m
  expect(result.current.kind).toBe('mall');

  await act(async () => { rerender({ ctx: null }); });     // leave mall, still 1150 m
  // Still inside the 1200 m leave threshold → the home buffer must have survived
  // the mall override, so we read Home, not Outside.
  expect(result.current.kind).toBe('home');
});

describe('foreground re-seed (KAN-301 review)', () => {
  it('re-reads position on background→active with no POI coords — exactly one more call', async () => {
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);
    mockGetPositionLowAccuracy.mockResolvedValue({ lat: 38.72, lng: -9.14 });

    let appStateHandler: ((s: string) => void) | undefined;
    const addSpy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_e: string, cb: (s: string) => void) => {
      appStateHandler = cb;
      return { remove: jest.fn() };
    }) as never);

    renderHook(() => useLanternState(null, null, true));
    await act(async () => {}); // mount one-shot
    expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(1);

    await act(async () => { appStateHandler?.('active'); }); // foreground
    expect(mockGetPositionLowAccuracy).toHaveBeenCalledTimes(2);

    addSpy.mockRestore();
  });

  it('does not re-read on foreground when engine coords are present', async () => {
    mockGetHomeLocation.mockReturnValue(HOME);
    mockDistanceFromHome.mockReturnValue(40);

    let appStateHandler: ((s: string) => void) | undefined;
    const addSpy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_e: string, cb: (s: string) => void) => {
      appStateHandler = cb;
      return { remove: jest.fn() };
    }) as never);

    renderHook(() => useLanternState(null, { lat: 1, lng: 2 }, true));
    await act(async () => {});
    await act(async () => { appStateHandler?.('active'); });
    expect(mockGetPositionLowAccuracy).not.toHaveBeenCalled();

    addSpy.mockRestore();
  });
});

