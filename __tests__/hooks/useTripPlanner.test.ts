/**
 * KAN-234 — useTripPlanner hook tests.
 *
 * Covers independently-testable hook behaviour (no JSX):
 *   - destination search: debounced autocomplete, selecting a suggestion
 *     uses its lat/lng (Nominatim, KAN-320) and advances to the dates step
 *   - dates step: both dates are needed (KAN-598); goToRadius keeps them
 *   - radius step: estimatedBytes and radiusMeters update when radiusKey changes
 *   - confirmDownload: calls downloadTripArea then addTrip with a fresh
 *     cacheAreaId/expiresAt, shows a toast, and calls onDone
 *   - confirmDownload failure: surfaces an error and returns to the radius step
 *   - goBack: destination ← dates ← radius
 */

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'test-uid' } }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));

// tripDownload.ts (requireActual'd below, for its real constants/pure
// functions) transitively imports NetInfo and habitatCache.ts (which pulls
// in expo-sqlite, ESM, breaks Jest's transform) — not under test here.
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock'),
);
jest.mock('../../src/services/habitatCache');
import { setAreaExpiry } from '../../src/services/habitatCache';
import { computeTripExpiresAt } from '../../src/services/tripDownload';

const mockSearchDestinationAutocomplete = jest.fn();
jest.mock('../../src/services/maps', () => ({
  searchDestinationAutocomplete: (...args: unknown[]) => mockSearchDestinationAutocomplete(...args),
}));

const mockAddTrip = jest.fn();
const mockGetCategories = jest.fn().mockResolvedValue([]);
const mockGetTrip = jest.fn();
const mockUpdateTrip = jest.fn();
jest.mock('../../src/services/firestore', () => ({
  addTrip: (...args: unknown[]) => mockAddTrip(...args),
  getCategories: (...args: unknown[]) => mockGetCategories(...args),
  getTrip: (...args: unknown[]) => mockGetTrip(...args),
  updateTrip: (...args: unknown[]) => mockUpdateTrip(...args),
}));

// tripDownload.ts (requireActual'd below) imports updateTrip directly from
// this submodule, not the firestore/ barrel above — it transitively pulls
// in real @react-native-firebase/firestore otherwise. Not under test here.
jest.mock('../../src/services/firestore/trips', () => ({
  updateTrip: jest.fn().mockResolvedValue(undefined),
}));

const mockDownloadTripArea = jest.fn();
const mockDownloadTripAreaWithCloudflare = jest.fn();
const mockGetCloudflareTripExportSize = jest.fn();
jest.mock('../../src/services/tripDownload', () => {
  const actual = jest.requireActual('../../src/services/tripDownload');
  return {
    ...actual,
    downloadTripArea: (...args: unknown[]) => mockDownloadTripArea(...args),
    downloadTripAreaWithCloudflare: (...args: unknown[]) => mockDownloadTripAreaWithCloudflare(...args),
    getCloudflareTripExportSize: (...args: unknown[]) => mockGetCloudflareTripExportSize(...args),
  };
});

jest.mock('../../src/services/notifications', () => ({ notifyTripAreaDone: jest.fn() }));

const mockShowToast = jest.fn();
jest.mock('../../src/store/toastStore', () => ({
  useToastStore: { getState: () => ({ showToast: mockShowToast }) },
}));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import NetInfo from '@react-native-community/netinfo';
import { COPY } from '../../src/constants/copy';
import { useTripPlanner } from '../../src/hooks/useTripPlanner';
import { deleteTripAreaPlaces as mockDeleteTripAreaPlaces } from '../../src/services/habitatCache';

beforeEach(() => {
  jest.clearAllMocks();
  mockGetCategories.mockResolvedValue([]);
  mockGetTrip.mockResolvedValue(null);
  mockUpdateTrip.mockResolvedValue(undefined);
  // The real download calls onStarted once the API answers its first page.
  mockDownloadTripAreaWithCloudflare.mockImplementation(async (...args: unknown[]) => {
    (args[4] as (() => void) | undefined)?.();
    return { placesWritten: 5 };
  });
  mockGetCloudflareTripExportSize.mockResolvedValue(undefined);
  (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
});

const EDIT_TRIP = {
  id: 'trip-1',
  destination: 'Faro',
  placeRef: 'place-1',
  centerLat: 37.0179,
  centerLng: -7.9304,
  startDate: '2026-07-24',
  endDate: '2026-07-28',
  areaRadius: 15_000,
  cacheAreaId: 'ta_existing',
  expiresAt: 1_800_000_000_000,
  createdAt: {} as unknown,
};

/** A trip saved at the town size, which the planner can still grow. */
const TOWN_TRIP = { ...EDIT_TRIP, areaRadius: 5_000 };

describe('destination step', () => {
  it('debounces autocomplete search as the user types', async () => {
    jest.useFakeTimers();
    mockSearchDestinationAutocomplete.mockResolvedValue([{ placeId: 'p1', name: 'Faro', address: 'Portugal' }]);

    const onDone = jest.fn();
    const { result } = renderHook(() => useTripPlanner(onDone));

    act(() => { result.current.setQuery('Far'); });
    expect(mockSearchDestinationAutocomplete).not.toHaveBeenCalled();

    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockSearchDestinationAutocomplete).toHaveBeenCalledWith('Far');

    jest.useRealTimers();
  });

  it('sets searching true while the debounced request is in flight, false once it resolves', async () => {
    jest.useFakeTimers();
    let resolveSearch: (v: unknown[]) => void = () => {};
    mockSearchDestinationAutocomplete.mockReturnValue(new Promise(resolve => { resolveSearch = resolve; }));

    const { result } = renderHook(() => useTripPlanner(jest.fn()));

    act(() => { result.current.setQuery('Far'); });
    expect(result.current.searching).toBe(false);

    await act(async () => { jest.advanceTimersByTime(300); });
    expect(result.current.searching).toBe(true);

    await act(async () => { resolveSearch([]); });
    expect(result.current.searching).toBe(false);

    jest.useRealTimers();
  });

  it('clears searching when the query is emptied mid-debounce', async () => {
    jest.useFakeTimers();
    mockSearchDestinationAutocomplete.mockReturnValue(new Promise(() => {})); // never resolves

    const { result } = renderHook(() => useTripPlanner(jest.fn()));

    act(() => { result.current.setQuery('Far'); });
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(result.current.searching).toBe(true);

    act(() => { result.current.setQuery(''); });
    expect(result.current.searching).toBe(false);

    jest.useRealTimers();
  });

  it('selecting a suggestion uses its lat/lng and advances to the dates step', async () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn()));

    await act(async () => {
      await result.current.selectDestination({ placeId: 'p1', name: 'Faro', address: 'Portugal', lat: 37.0179, lng: -7.9304 });
    });

    expect(result.current.step).toBe('dates');
    expect(result.current.destination).toEqual({ placeId: 'p1', name: 'Faro', lat: 37.0179, lng: -7.9304 });
  });

  it('surfaces an error and stays on the destination step when the suggestion has no coordinates', async () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn()));

    await act(async () => {
      await result.current.selectDestination({ placeId: 'p1', name: 'Faro', address: 'Portugal' });
    });

    expect(result.current.step).toBe('destination');
    expect(result.current.error).not.toBeNull();
  });

  it('does not re-fire the debounced search once a destination has been selected (KAN-234 review fix)', async () => {
    jest.useFakeTimers();

    const { result } = renderHook(() => useTripPlanner(jest.fn()));

    await act(async () => {
      await result.current.selectDestination({ placeId: 'p1', name: 'Faro', address: 'Portugal', lat: 37.0179, lng: -7.9304 });
    });
    mockSearchDestinationAutocomplete.mockClear();

    // selectDestination internally calls setQuery(suggestion.name), which
    // re-triggers the debounced-search effect exactly like real typing would
    // — the "just selected" guard must suppress this one re-fire.
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockSearchDestinationAutocomplete).not.toHaveBeenCalled();

    jest.useRealTimers();
  });
});

describe('dates step', () => {
  async function goToDatesStep() {
    const { result } = renderHook(() => useTripPlanner(jest.fn()));
    await act(async () => {
      await result.current.selectDestination({ placeId: 'p1', name: 'Faro', address: '', lat: 1, lng: 2 });
    });
    return result;
  }

  it('has both dates only when both are set (KAN-598)', async () => {
    const result = await goToDatesStep();
    expect(result.current.hasDates).toBe(false);
    act(() => { result.current.setStartDate('2026-07-20'); });
    expect(result.current.hasDates).toBe(false);
    act(() => { result.current.setEndDate('2026-07-27'); });
    expect(result.current.hasDates).toBe(true);
  });

  it('goToRadius keeps the dates', async () => {
    const result = await goToDatesStep();
    act(() => { result.current.setStartDate('2026-07-20'); result.current.setEndDate('2026-07-27'); });
    act(() => { result.current.goToRadius(); });

    expect(result.current.step).toBe('radius');
    expect(result.current.startDate).toBe('2026-07-20');
    expect(result.current.endDate).toBe('2026-07-27');
  });
});

describe('initialStartDate prefill (KAN-243)', () => {
  it('pre-fills startDate when provided, still requiring a destination first', async () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn(), '2026-07-24'));
    expect(result.current.step).toBe('destination');
    expect(result.current.startDate).toBe('2026-07-24');
  });

  it('is still editable like any other trip date', async () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn(), '2026-07-24'));
    act(() => { result.current.setStartDate('2026-07-25'); });
    expect(result.current.startDate).toBe('2026-07-25');
  });

  it('defaults to undefined when omitted (manual "Going somewhere?" entry)', () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn()));
    expect(result.current.startDate).toBeUndefined();
  });

  it('ignores a malformed prefill instead of passing it through to the dates step', () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn(), 'not-a-date'));
    expect(result.current.startDate).toBeUndefined();
  });

  it('ignores a prefill with an impossible calendar date (e.g. Feb 30)', () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn(), '2026-02-30'));
    expect(result.current.startDate).toBeUndefined();
  });
});

describe('initialDestinationQuery prefill (KAN-245)', () => {
  it('seeds the query field, still requiring the user to pick a suggestion', () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn(), undefined, 'Berlin, Germany'));
    expect(result.current.query).toBe('Berlin, Germany');
    expect(result.current.destination).toBeNull();
  });

  it('trims the prefill', () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn(), undefined, '  Berlin, Germany  '));
    expect(result.current.query).toBe('Berlin, Germany');
  });

  it('defaults to an empty query when omitted', () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn()));
    expect(result.current.query).toBe('');
  });
});

describe('start at a known place (KAN-524)', () => {
  const here = { name: 'Vila Serena', lat: 38.5, lng: -9.1 };

  it('begins on the dates step with the place set, and never searches', async () => {
    jest.useFakeTimers();
    const { result } = renderHook(() => useTripPlanner(jest.fn(), '2026-12-10', undefined, undefined, { step: 'dates', destination: here }));
    expect(result.current.step).toBe('dates');
    expect(result.current.destination).toEqual({ placeId: '', ...here });
    expect(result.current.startDate).toBe('2026-12-10');
    expect(result.current.endDate).toBeUndefined();

    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockSearchDestinationAutocomplete).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('begins on the radius step with both dates set when started "just today"', () => {
    const { result } = renderHook(() => useTripPlanner(
      jest.fn(), '2026-12-10', undefined, undefined, { step: 'radius', destination: here, endDate: '2026-12-10' },
    ));
    expect(result.current.step).toBe('radius');
    expect(result.current.startDate).toBe('2026-12-10');
    expect(result.current.endDate).toBe('2026-12-10');
  });

  it('downloads the known place and saves the trip with an empty place ref', async () => {
    mockAddTrip.mockResolvedValue('trip-1');
    const { result } = renderHook(() => useTripPlanner(
      jest.fn(), '2026-12-10', undefined, undefined, { step: 'radius', destination: here, endDate: '2026-12-10' },
    ));

    await act(async () => { await result.current.confirmDownload(); });

    expect(mockAddTrip).toHaveBeenCalledWith('test-uid', expect.objectContaining({
      destination: 'Vila Serena', placeRef: '', centerLat: 38.5, centerLng: -9.1,
      startDate: '2026-12-10', endDate: '2026-12-10',
    }));
  });

  it('ignores an invalid end date', () => {
    const { result } = renderHook(() => useTripPlanner(
      jest.fn(), undefined, undefined, undefined, { step: 'radius', destination: here, endDate: 'tomorrow' },
    ));
    expect(result.current.endDate).toBeUndefined();
  });
});

describe('radius step', () => {
  async function goToRadiusStep() {
    const { result } = renderHook(() => useTripPlanner(jest.fn()));
    await act(async () => {
      await result.current.selectDestination({ placeId: 'p1', name: 'Faro', address: '', lat: 1, lng: 2 });
    });
    act(() => { result.current.setStartDate('2026-07-20'); result.current.setEndDate('2026-07-27'); });
    act(() => { result.current.goToRadius(); });
    return result;
  }

  it('estimatedBytes and radiusMeters change when radiusKey changes', async () => {
    const result = await goToRadiusStep();
    const initialEstimate = result.current.estimatedBytes;

    expect(result.current.radiusKey).toBe('town');
    expect(result.current.radiusMeters).toBe(5_000);

    act(() => { result.current.setRadiusKey('town_and_around'); });

    expect(result.current.estimatedBytes).toBeGreaterThan(initialEstimate);
    expect(result.current.radiusMeters).toBe(15_000);
  });
});

describe('edit mode (KAN-266)', () => {
  it('loads an existing trip and opens on the requested dates step', async () => {
    mockGetTrip.mockResolvedValue(EDIT_TRIP);

    const { result } = renderHook(() =>
      useTripPlanner(jest.fn(), undefined, undefined, { editTripId: 'trip-1', initialStep: 'dates' }),
    );

    await waitFor(() => expect(result.current.destination?.name).toBe('Faro'));

    expect(result.current.isEditing).toBe(true);
    expect(result.current.step).toBe('dates');
    expect(result.current.startDate).toBe('2026-07-24');
    expect(result.current.endDate).toBe('2026-07-28');
  });

  it('exits edit mode with a toast when the trip cannot be found', async () => {
    mockGetTrip.mockResolvedValue(null);
    const onDone = jest.fn();

    renderHook(() =>
      useTripPlanner(onDone, undefined, undefined, { editTripId: 'missing-trip', initialStep: 'dates' }),
    );

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.any(String)));
    expect(onDone).toHaveBeenCalled();
  });

  it('exits edit mode with a toast when loading the trip fails', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockGetTrip.mockRejectedValue(new Error('network'));
    const onDone = jest.fn();

    renderHook(() =>
      useTripPlanner(onDone, undefined, undefined, { editTripId: 'trip-1', initialStep: 'radius' }),
    );

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(expect.any(String)));
    expect(onDone).toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith('[useTripPlanner] getTrip failed', expect.any(Error));
    warnSpy.mockRestore();
  });

  it('saves changed dates to the existing trip without creating a duplicate', async () => {
    mockGetTrip.mockResolvedValue(EDIT_TRIP);
    const onDone = jest.fn();
    const { result } = renderHook(() =>
      useTripPlanner(onDone, undefined, undefined, { editTripId: 'trip-1', initialStep: 'dates' }),
    );
    await waitFor(() => expect(result.current.destination?.name).toBe('Faro'));

    act(() => {
      result.current.setStartDate('2026-07-25');
      result.current.setEndDate('2026-07-30');
    });
    await act(async () => { await result.current.confirmDownload(); });

    expect(mockUpdateTrip).toHaveBeenCalledWith('test-uid', 'trip-1', expect.objectContaining({
      startDate: '2026-07-25',
      endDate:   '2026-07-30',
    }));
    // KAN-587: the places on the phone last as long as the new dates, written
    // before the cloud answers (it does not while offline).
    const moved = jest.mocked(setAreaExpiry);
    expect(moved).toHaveBeenCalledWith(EDIT_TRIP.cacheAreaId, computeTripExpiresAt('2026-07-30'));
    expect(moved.mock.invocationCallOrder[0]).toBeLessThan(mockUpdateTrip.mock.invocationCallOrder[0]);
    expect(mockAddTrip).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });

  it('downloads into the existing cache area when the radius grows online', async () => {
    mockGetTrip.mockResolvedValue(TOWN_TRIP);
    const { result } = renderHook(() =>
      useTripPlanner(jest.fn(), undefined, undefined, { editTripId: 'trip-1', initialStep: 'radius' }),
    );
    await waitFor(() => expect(result.current.destination?.name).toBe('Faro'));

    act(() => { result.current.setRadiusKey('town_and_around'); });
    await act(async () => { await result.current.confirmDownload(); });

    expect(mockUpdateTrip).toHaveBeenCalledWith('test-uid', 'trip-1', expect.objectContaining({ areaRadius: 15_000 }));
    expect(mockDownloadTripAreaWithCloudflare).toHaveBeenCalledWith(
      { lat: 37.0179, lng: -7.9304 },
      15_000,
      'ta_existing',
      expect.any(Number),
      expect.any(Function),
    );
    expect(mockAddTrip).not.toHaveBeenCalled();
  });

  it('does not redownload when the radius shrinks or the phone is offline', async () => {
    mockGetTrip.mockResolvedValue({ ...EDIT_TRIP, areaRadius: 40_000 });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: false });
    const { result } = renderHook(() =>
      useTripPlanner(jest.fn(), undefined, undefined, { editTripId: 'trip-1', initialStep: 'radius' }),
    );
    await waitFor(() => expect(result.current.destination?.name).toBe('Faro'));

    act(() => { result.current.setRadiusKey('town'); });
    await act(async () => { await result.current.confirmDownload(); });

    expect(mockUpdateTrip).toHaveBeenCalledWith('test-uid', 'trip-1', expect.objectContaining({ areaRadius: 5_000 }));
    expect(mockDownloadTripAreaWithCloudflare).not.toHaveBeenCalled();
  });

  it('keeps the previous radius for offline growth so a later online edit still downloads the larger area', async () => {
    mockGetTrip.mockResolvedValue(TOWN_TRIP);
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: false });
    const firstDone = jest.fn();
    const first = renderHook(() =>
      useTripPlanner(firstDone, undefined, undefined, { editTripId: 'trip-1', initialStep: 'radius' }),
    );
    await waitFor(() => expect(first.result.current.destination?.name).toBe('Faro'));

    act(() => { first.result.current.setRadiusKey('town_and_around'); });
    await act(async () => { await first.result.current.confirmDownload(); });

    expect(mockDownloadTripAreaWithCloudflare).not.toHaveBeenCalled();
    expect(mockUpdateTrip).toHaveBeenCalledWith('test-uid', 'trip-1', expect.not.objectContaining({ areaRadius: 15_000 }));
    expect(firstDone).toHaveBeenCalled();

    mockGetTrip.mockResolvedValue(TOWN_TRIP);
    mockUpdateTrip.mockClear();
    mockDownloadTripAreaWithCloudflare.mockClear();
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });

    const second = renderHook(() =>
      useTripPlanner(jest.fn(), undefined, undefined, { editTripId: 'trip-1', initialStep: 'radius' }),
    );
    await waitFor(() => expect(second.result.current.destination?.name).toBe('Faro'));

    act(() => { second.result.current.setRadiusKey('town_and_around'); });
    await act(async () => { await second.result.current.confirmDownload(); });

    expect(mockDownloadTripAreaWithCloudflare).toHaveBeenCalledWith(
      { lat: 37.0179, lng: -7.9304 },
      15_000,
      'ta_existing',
      expect.any(Number),
      expect.any(Function),
    );
    expect(mockUpdateTrip).toHaveBeenCalledWith('test-uid', 'trip-1', expect.objectContaining({ areaRadius: 15_000 }));
  });
});

describe('confirmDownload', () => {
  async function goToRadiusStep() {
    const { result } = renderHook(() => useTripPlanner(onDoneMock));
    await act(async () => {
      await result.current.selectDestination({ placeId: 'p1', name: 'Faro', address: '', lat: 1, lng: 2 });
    });
    act(() => { result.current.setStartDate('2026-07-20'); result.current.setEndDate('2026-07-27'); });
    act(() => { result.current.goToRadius(); });
    return result;
  }

  let onDoneMock: jest.Mock;
  beforeEach(() => { onDoneMock = jest.fn(); });

  it('downloads the area, creates the trip, shows a toast, and calls onDone', async () => {
    mockAddTrip.mockResolvedValue('trip-1');
    const result = await goToRadiusStep();

    await act(async () => { await result.current.confirmDownload(); });

    expect(mockDownloadTripAreaWithCloudflare).toHaveBeenCalledWith(
      { lat: 1, lng: 2 }, expect.any(Number), expect.any(String), expect.any(Number), expect.any(Function),
    );
    expect(mockAddTrip).toHaveBeenCalledWith('test-uid', expect.objectContaining({
      destination: 'Faro', placeRef: 'p1', centerLat: 1, centerLng: 2,
    }));
    // The user moves on once it has started: the toast says it is being learned, not that it is done.
    expect(mockShowToast).toHaveBeenCalledWith(COPY.tripPlanner.downloadStartedToast('Faro'));
    expect(onDoneMock).toHaveBeenCalled();
  });

  it('shows the exact R2 export size after the first tap, then downloads only after confirmation', async () => {
    mockGetCloudflareTripExportSize.mockResolvedValue(123_456);
    mockAddTrip.mockResolvedValue('trip-1');
    const result = await goToRadiusStep();

    await act(async () => { await result.current.confirmDownload(); });

    expect(mockGetCloudflareTripExportSize).toHaveBeenCalledWith(expect.objectContaining({ lat: 1, lng: 2 }));
    expect(result.current.exactDownloadBytes).toBe(123_456);
    expect(mockDownloadTripAreaWithCloudflare).not.toHaveBeenCalled();

    await act(async () => { await result.current.confirmDownload(); });

    expect(mockDownloadTripAreaWithCloudflare).toHaveBeenCalledWith(
      { lat: 1, lng: 2 }, expect.any(Number), expect.any(String), expect.any(Number), expect.any(Function),
    );
  });

  it('surfaces an error and returns to the radius step on failure', async () => {
    mockDownloadTripAreaWithCloudflare.mockRejectedValue(new Error('network down'));
    const result = await goToRadiusStep();

    await act(async () => { await result.current.confirmDownload(); });

    expect(result.current.step).toBe('radius');
    expect(result.current.error).not.toBeNull();
    expect(onDoneMock).not.toHaveBeenCalled();
  });

  it('rolls back the downloaded cache rows when addTrip fails after a successful download (KAN-234 review fix)', async () => {
    mockAddTrip.mockRejectedValue(new Error('firestore unavailable'));
    const result = await goToRadiusStep();

    await act(async () => { await result.current.confirmDownload(); });

    expect(mockDownloadTripAreaWithCloudflare).toHaveBeenCalled();
    const [, , cacheAreaId] = mockDownloadTripAreaWithCloudflare.mock.calls[0];
    expect(mockDeleteTripAreaPlaces).toHaveBeenCalledWith(cacheAreaId);
    expect(result.current.step).toBe('radius');
    expect(result.current.error).not.toBeNull();
    expect(onDoneMock).not.toHaveBeenCalled();
  });
});

describe('a trip always has both dates (KAN-598)', () => {
  it.each([
    ['no dates', undefined, undefined],
    ['only a start date', '2026-07-20', undefined],
    ['only an end date', undefined, '2026-07-27'],
  ])('does not create a trip with %s', async (_name, start, end) => {
    const { result } = renderHook(() => useTripPlanner(jest.fn()));
    await act(async () => {
      await result.current.selectDestination({ placeId: 'p1', name: 'Faro', address: '', lat: 1, lng: 2 });
    });
    act(() => { result.current.setStartDate(start); result.current.setEndDate(end); });

    await act(async () => { await result.current.confirmDownload(); });

    expect(mockDownloadTripAreaWithCloudflare).not.toHaveBeenCalled();
    expect(mockAddTrip).not.toHaveBeenCalled();
  });

  it('does not save an edit that removes a date', async () => {
    mockGetTrip.mockResolvedValue(EDIT_TRIP);
    const onDone = jest.fn();
    const { result } = renderHook(() =>
      useTripPlanner(onDone, undefined, undefined, { editTripId: 'trip-1', initialStep: 'dates' }),
    );
    await waitFor(() => expect(result.current.destination?.name).toBe('Faro'));

    act(() => { result.current.setEndDate(undefined); });
    await act(async () => { await result.current.confirmDownload(); });

    expect(mockUpdateTrip).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('goBack', () => {
  it('steps back radius -> dates -> destination', async () => {
    const { result } = renderHook(() => useTripPlanner(jest.fn()));

    await act(async () => {
      await result.current.selectDestination({ placeId: 'p1', name: 'Faro', address: '', lat: 1, lng: 2 });
    });
    act(() => { result.current.goToRadius(); });
    expect(result.current.step).toBe('radius');

    act(() => { result.current.goBack(); });
    expect(result.current.step).toBe('dates');

    act(() => { result.current.goBack(); });
    expect(result.current.step).toBe('destination');
  });
});
