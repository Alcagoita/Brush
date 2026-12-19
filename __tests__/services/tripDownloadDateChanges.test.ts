/**
 * KAN-587 — a download that finishes after the trip's dates changed leaves the
 * places, and the trip, with the new expiry.
 */
jest.mock('../../src/services/habitatCache');
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock'),
);
const mockUpdateTrip = jest.fn();
jest.mock('../../src/services/firestore/trips', () => ({
  updateTrip: (...args: unknown[]) => mockUpdateTrip(...args),
}));
jest.mock('../../src/services/osmPlaces', () => ({ searchOsmPlacesStrict: jest.fn() }));
const mockArea = jest.fn();
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareAreaProxy: (...args: unknown[]) => mockArea(...args),
  cloudflareCoverageProxy: jest.fn(),
}));

import { setAreaExpiry } from '../../src/services/habitatCache';
import { noteTripDates } from '../../src/services/tripDateChanges';
import { computeTripExpiresAt, refreshTripArea } from '../../src/services/tripDownload';
import type { Trip } from '../../src/types';

const trip = {
  id: 'trip-1', cacheAreaId: 'ta_moved', endDate: '2026-07-20',
  centerLat: 37, centerLng: -8, areaRadius: 5_000,
} as Trip;

const newExpiry = computeTripExpiresAt('2026-07-30');

it('gives the places and the trip the dates chosen while it ran', async () => {
  mockArea.mockImplementation(async () => {
    noteTripDates('ta_moved', { endDate: '2026-07-30', expiresAt: newExpiry });
    return { results: { atm: [{ poi_id: 'a', name: 'A', lat: 37, lng: -8 }] }, nextCursor: null };
  });

  await refreshTripArea('uid', trip);

  expect(setAreaExpiry).toHaveBeenCalledWith('ta_moved', newExpiry);
  expect(mockUpdateTrip).toHaveBeenCalledWith('uid', 'trip-1', expect.objectContaining({ expiresAt: newExpiry }));
});
