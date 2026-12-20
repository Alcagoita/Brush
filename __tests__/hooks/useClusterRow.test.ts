/**
 * useClusterRow — KAN-616: the closed-near tasks are read again when a place
 * close by opens or closes, with nobody moving.
 */
import { act, renderHook } from '@testing-library/react-native';

const mockQueryCache = jest.fn();
jest.mock('../../src/services/habitatCache', () => ({
  queryHabitatCache: (...a: unknown[]) => mockQueryCache(...a),
  subscribeHabitatWrites: () => () => {},
}));
jest.mock('../../src/services/placesFunctions', () => ({
  searchNearbyPlacesProxy: jest.fn(), placesAutocompleteProxy: jest.fn(), getPlaceDetailsProxy: jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(), cloudflarePoiAllProxy: jest.fn(),
}));

import { useClusterRow } from '../../src/hooks/useClusterRow';
import type { Task } from '../../src/types';

const TASKS = [{ id: 'meds', title: 'meds', category: 'health', done: false, poi: 'pharmacy', createdAt: {} } as unknown as Task];
const input = {
  coords: { lat: 38.7, lng: -9.14 }, nearbyReady: true, lantern: 'outside' as const, areaNotice: false,
  tasks: TASKS, nearbySilent: true, favourites: [],
};

describe('useClusterRow — closed close by', () => {
  afterEach(() => { jest.useRealTimers(); });

  it('flips to closed at closing time without the position moving', () => {
    jest.useFakeTimers();
    const now = new Date(2026, 11, 8, 12, 30);
    jest.setSystemTime(now);
    mockQueryCache.mockReturnValue({
      pharmacy: [{ placeId: 'p', name: 'p', lat: 38.701, lng: -9.14, distanceMeters: 111, openMin: 540, closeMin: 780 }],
    });
    const { result } = renderHook(() => useClusterRow(input));
    const before = result.current.closedNear;
    expect(before.has('meds')).toBe(false);
    act(() => { jest.advanceTimersByTime(29 * 60_000); });
    expect(result.current.closedNear).toBe(before);
    act(() => { jest.advanceTimersByTime(2 * 60_000); });
    expect(result.current.closedNear.has('meds')).toBe(true);
  });
});
