/**
 * formatApproxDistance — KAN-504: a straight-line distance said loosely.
 */
jest.mock('../../src/services/placesFunctions', () => ({
  searchNearbyPlacesProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  getPlaceDetailsProxy:    jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy:   jest.fn(),
}));

import { formatApproxDistance } from '../../src/services/maps';

describe('formatApproxDistance', () => {
  it('never shows less than 500 m: nearer is Nearby\'s job', () => {
    expect(formatApproxDistance(430)).toBe('500 m');
  });

  it('rounds to the nearest 100 m under a kilometre', () => {
    expect(formatApproxDistance(560)).toBe('600 m');
    expect(formatApproxDistance(949)).toBe('900 m');
  });

  it('switches to kilometres with one decimal from 950 m', () => {
    expect(formatApproxDistance(950)).toBe('1.0 km');
    expect(formatApproxDistance(1_140)).toBe('1.1 km');
    expect(formatApproxDistance(1_960)).toBe('2.0 km');
  });
});
