/**
 * KAN-247 — useHomeAddress hook tests.
 *
 * Covers:
 *   - initial load: reads home from getUser, loading flips false either way
 *   - submitted address searches and current location
 *   - selectSuggestion: uses the suggestion's lat/lng,
 *     saves via setHome, updates local state and the home.ts module state
 *   - selectSuggestion failure: surfaces an error, does not touch saved state
 *   - clear: clears via clearHome, resets local state and home.ts module state
 *   - clear failure: surfaces an error
 */

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'test-uid' } }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));

const mockPermission = jest.fn();
const mockPosition = jest.fn();
jest.mock('../../src/services/locationAccess', () => ({ turnOnLocation: () => mockPermission() }));
jest.mock('../../src/services/geolocation', () => ({ getCurrentPositionIfPermitted: () => mockPosition() }));

const mockSearchAddressAutocomplete = jest.fn();
jest.mock('../../src/services/maps', () => ({
  searchAddressAutocomplete: (...args: unknown[]) => mockSearchAddressAutocomplete(...args),
}));

const mockGetUser = jest.fn();
const mockSetHome = jest.fn();
const mockClearHome = jest.fn();
jest.mock('../../src/services/firestore', () => ({
  getUser: (...args: unknown[]) => mockGetUser(...args),
  setHome: (...args: unknown[]) => mockSetHome(...args),
  clearHome: (...args: unknown[]) => mockClearHome(...args),
}));

const mockSetHomeLocation = jest.fn();
jest.mock('../../src/services/home', () => ({
  setHomeLocation: (...args: unknown[]) => mockSetHomeLocation(...args),
}));

const mockRefreshHomeArea = jest.fn();
const mockForgetHomeArea = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/homeArea', () => ({
  refreshHomeArea: (...args: unknown[]) => mockRefreshHomeArea(...args),
  forgetHomeArea: () => mockForgetHomeArea(),
}));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import { COPY } from '../../src/constants/copy';
import { useHomeAddress } from '../../src/hooks/useHomeAddress';

beforeEach(() => {
  jest.clearAllMocks();
  mockGetUser.mockResolvedValue(null);
  mockRefreshHomeArea.mockResolvedValue(undefined);
  mockForgetHomeArea.mockResolvedValue(undefined);
});

describe('initial load', () => {
  it('loads an existing home from getUser and flips loading false', async () => {
    mockGetUser.mockResolvedValue({ home: { address: '221B Baker Street', lat: 51.5, lng: -0.1 } });

    const { result } = renderHook(() => useHomeAddress());
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.home).toEqual({ address: '221B Baker Street', lat: 51.5, lng: -0.1 });
  });

  it('flips loading false with home null when the user has none set', async () => {
    mockGetUser.mockResolvedValue({});

    const { result } = renderHook(() => useHomeAddress());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.home).toBeNull();
  });
});

describe('address search', () => {
  it('waits for submission even after typing stops', async () => {
    jest.useFakeTimers();
    const matches = [{ placeId: 'p1', name: 'Baker Street', address: 'London' }];
    mockSearchAddressAutocomplete.mockResolvedValue(matches);

    const { result } = renderHook(() => useHomeAddress());

    act(() => { result.current.setQuery('Baker'); });
    expect(mockSearchAddressAutocomplete).not.toHaveBeenCalled();

    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockSearchAddressAutocomplete).not.toHaveBeenCalled();
    await act(async () => { await result.current.submitSearch(); });
    expect(mockSearchAddressAutocomplete).toHaveBeenCalledWith('Baker');
    expect(result.current.suggestions).toEqual(matches);
    expect(result.current.searchStatus).toBe('found');

    jest.useRealTimers();
  });

  it('sets searching true while the submitted request is in flight, false once it resolves', async () => {
    jest.useFakeTimers();
    let resolveSearch: (v: unknown[]) => void = () => {};
    mockSearchAddressAutocomplete.mockReturnValue(new Promise(resolve => { resolveSearch = resolve; }));

    const { result } = renderHook(() => useHomeAddress());

    act(() => { result.current.setQuery('Baker'); });
    expect(result.current.searching).toBe(false);

    act(() => { result.current.submitSearch(); });
    expect(result.current.searching).toBe(true);

    await act(async () => { resolveSearch([]); });
    expect(result.current.searching).toBe(false);

    jest.useRealTimers();
  });

  it('does not re-fire the search right after a selection', async () => {
    jest.useFakeTimers();

    const { result } = renderHook(() => useHomeAddress());

    await act(async () => {
      await result.current.selectSuggestion({ placeId: 'p1', name: 'Baker Street', address: 'London', lat: 51.5, lng: -0.1 });
    });
    mockSearchAddressAutocomplete.mockClear();

    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockSearchAddressAutocomplete).not.toHaveBeenCalled();

    jest.useRealTimers();
  });
});

describe('selectSuggestion', () => {
  it('uses the suggestion lat/lng, saves, and updates local + module state', async () => {
    mockSetHome.mockResolvedValue(undefined);

    const { result } = renderHook(() => useHomeAddress());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let success: boolean | undefined;
    await act(async () => {
      success = await result.current.selectSuggestion({ placeId: 'p1', name: 'Baker Street', address: 'London, UK', lat: 51.5, lng: -0.1 });
    });

    const expected = { address: 'Baker Street, London, UK', lat: 51.5, lng: -0.1 };
    expect(success).toBe(true);
    expect(mockSetHome).toHaveBeenCalledWith('test-uid', expected);
    expect(mockSetHomeLocation).toHaveBeenCalledWith(expected);
    // KAN-678 — its places are fetched at once, whole, not at the next start.
    expect(mockRefreshHomeArea).toHaveBeenCalledWith(expected, true);
    expect(result.current.home).toEqual(expected);
    expect(result.current.error).toBeNull();
    expect(result.current.saving).toBe(false);
  });

  it('surfaces an error, leaves home untouched, and resolves false when the suggestion has no coordinates', async () => {
    const { result } = renderHook(() => useHomeAddress());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let success: boolean | undefined;
    await act(async () => {
      success = await result.current.selectSuggestion({ placeId: 'p1', name: 'Baker Street', address: 'London' });
    });

    expect(success).toBe(false);
    expect(mockSetHome).not.toHaveBeenCalled();
    expect(result.current.home).toBeNull();
    expect(result.current.error).not.toBeNull();
  });

  it('surfaces an error and resolves false when setHome (the Firestore write) fails', async () => {
    mockSetHome.mockRejectedValue(new Error('firestore unavailable'));

    const { result } = renderHook(() => useHomeAddress());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let success: boolean | undefined;
    await act(async () => {
      success = await result.current.selectSuggestion({ placeId: 'p1', name: 'Baker Street', address: 'London', lat: 51.5, lng: -0.1 });
    });

    expect(success).toBe(false);
    expect(result.current.home).toBeNull();
    expect(result.current.error).not.toBeNull();
    expect(mockSetHomeLocation).not.toHaveBeenCalled();
    expect(mockRefreshHomeArea).not.toHaveBeenCalled();
  });
});

describe('clear', () => {
  it('clears via clearHome and resets local + module state', async () => {
    mockGetUser.mockResolvedValue({ home: { address: '221B Baker Street', lat: 51.5, lng: -0.1 } });
    mockClearHome.mockResolvedValue(undefined);

    const { result } = renderHook(() => useHomeAddress());
    await waitFor(() => expect(result.current.home).not.toBeNull());

    await act(async () => { await result.current.clear(); });

    expect(mockClearHome).toHaveBeenCalledWith('test-uid');
    expect(mockSetHomeLocation).toHaveBeenCalledWith(null);
    expect(mockForgetHomeArea).toHaveBeenCalledTimes(1);
    expect(result.current.home).toBeNull();
    expect(result.current.query).toBe('');
    expect(result.current.saving).toBe(false);
  });

  it('surfaces an error when clearHome fails', async () => {
    mockGetUser.mockResolvedValue({ home: { address: '221B Baker Street', lat: 51.5, lng: -0.1 } });
    mockClearHome.mockRejectedValue(new Error('firestore unavailable'));

    const { result } = renderHook(() => useHomeAddress());
    await waitFor(() => expect(result.current.home).not.toBeNull());

    await act(async () => { await result.current.clear(); });

    expect(result.current.home).not.toBeNull();
    expect(result.current.error).not.toBeNull();
  });
});

it('saves Home from this position without sending an address search', async () => {
  mockPermission.mockResolvedValue(true);
  mockPosition.mockResolvedValue({ lat: 38.71, lng: -9.13 });
  mockSetHome.mockResolvedValue(undefined);
  const { result } = renderHook(() => useHomeAddress());
  await act(async () => { expect(await result.current.saveHere()).toBe(true); });
  expect(mockSetHome).toHaveBeenCalledWith('test-uid', { lat: 38.71, lng: -9.13, address: COPY.home.savedHere });
  expect(mockSearchAddressAutocomplete).not.toHaveBeenCalled();
});

it.each([false, true])('keeps the previous Home when no fix is available (permission %s)', async allowed => {
  mockPermission.mockResolvedValue(allowed);
  mockPosition.mockResolvedValue(null);
  mockGetUser.mockResolvedValue({ home: { address: 'Faro', lat: 37, lng: -8 } });
  const { result } = renderHook(() => useHomeAddress());
  await act(async () => { expect(await result.current.saveHere()).toBe(false); });
  expect(result.current.error).toBe(COPY.home.locationError);
  expect(result.current.home?.address).toBe('Faro');
  expect(mockSetHome).not.toHaveBeenCalled();
  if (!allowed) { expect(mockPosition).not.toHaveBeenCalled(); }
});

it('ignores a stale response and distinguishes failed searches from empty ones', async () => {
  let finish!: (v: unknown[]) => void;
  mockSearchAddressAutocomplete.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
  const { result } = renderHook(() => useHomeAddress());
  act(() => result.current.setQuery('Porto'));
  act(() => { result.current.submitSearch(); result.current.submitSearch(); });
  expect(mockSearchAddressAutocomplete).toHaveBeenCalledTimes(1);
  act(() => result.current.setQuery('Faro'));
  await act(async () => { await result.current.submitSearch(); finish([{ name: 'Porto' }]); });
  expect(result.current.searchStatus).toBe('failed');
  expect(result.current.suggestions).toEqual([]);
  await act(async () => { await result.current.submitSearch(); });
  expect(result.current.searchStatus).toBe('empty');
});
