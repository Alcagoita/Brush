/**
 * nearbyContent — KAN-504: Today and the Nearby card decide "anything to
 * show" from the same scan.
 */
jest.mock('../../src/services/placesFunctions', () => ({
  searchNearbyPlacesProxy: jest.fn(), placesAutocompleteProxy: jest.fn(), getPlaceDetailsProxy: jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(), cloudflarePoiAllProxy: jest.fn(),
}));

import { nearbyCardHasContent } from '../../src/services/nearbyContent';
import type { NearbyPlace } from '../../src/services/maps';
import type { Task } from '../../src/types';

const task = (id: string, poi: string | undefined, over: Partial<Task> = {}): Task =>
  ({ id, title: id, category: 'errands', done: false, poi, createdAt: {}, ...over } as unknown as Task);
const place = (id: string, over: Partial<NearbyPlace> = {}): NearbyPlace =>
  ({ placeId: id, name: id, lat: 0, lng: 0, distanceMeters: 150, ...over } as NearbyPlace);

describe('nearbyCardHasContent', () => {
  it('is true when an open task has a place of its type in the scan', () => {
    expect(nearbyCardHasContent([task('meds', 'pharmacy')], { pharmacy: [place('ph')] })).toBe(true);
  });

  it('is false with no place, a done task, or a task with no place type', () => {
    expect(nearbyCardHasContent([task('meds', 'pharmacy')], {})).toBe(false);
    expect(nearbyCardHasContent([task('meds', 'pharmacy', { done: true })], { pharmacy: [place('ph')] })).toBe(false);
    expect(nearbyCardHasContent([task('call', undefined)], { pharmacy: [place('ph')] })).toBe(false);
  });

  it('is false when the only restaurant serves another food type', () => {
    const sushi = task('sushi', 'restaurant', { restaurantFoodType: 'japanese' } as Partial<Task>);
    expect(nearbyCardHasContent([sushi], { restaurant: [place('pizza', { restaurantFoodType: 'italian' } as Partial<NearbyPlace>)] })).toBe(false);
  });
});
