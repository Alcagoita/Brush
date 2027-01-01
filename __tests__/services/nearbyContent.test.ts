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

import { nearbyCardHasContent, nearbyCardRows } from '../../src/services/nearbyContent';
import { __resetSeenPlacesForTests, addSeen } from '../../src/services/seenPlaces';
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

it('gives the one slide of a kind of place to the task with a list to paint (KAN-706)', () => {
  const plain = task('plain', 'pharmacy');
  const listed = task('listed', 'pharmacy', { list: { a: { text: 'Plasters', at: 1 } } });
  const here = { pharmacy: [place('ph', { distanceMeters: 50 })] };
  expect(nearbyCardRows([plain, listed], here).heroEntries.map(e => e.task.id)).toEqual(['listed']);
  expect(nearbyCardRows([plain, task('other', 'pharmacy')], here).heroEntries.map(e => e.task.id)).toEqual(['plain']);
});

describe('a task that stays open for a walk (KAN-708)', () => {
  const walk = task('walk', 'historical_landmark', { asYouGo: true });
  const here = { historical_landmark: [
    place('Jerónimos', { distanceMeters: 50 }), place('Fonte da Boneca', { distanceMeters: 85, lat: 1 }), place('Torre', { distanceMeters: 300, lat: 2 }),
  ] };
  const heroes = (tasks: Task[]) => nearbyCardRows(tasks, here).heroEntries.map(e => [e.task.id, e.places[0].name]);
  beforeEach(() => __resetSeenPlacesForTests());

  it('shows the next one close by once one is seen, then nothing', () => {
    expect(heroes([walk])).toEqual([['walk', 'Jerónimos']]);
    addSeen('walk', here.historical_landmark[0], 'Jerónimos');
    expect(heroes([walk])).toEqual([['walk', 'Fonte da Boneca']]);
    addSeen('walk', here.historical_landmark[1], 'Fonte da Boneca');
    const { heroEntries, greyTasks } = nearbyCardRows([walk], here);
    expect([heroEntries, greyTasks.map(t => t.id)]).toEqual([[], ['walk']]);
    addSeen('walk', here.historical_landmark[2], 'Torre');
    expect(nearbyCardHasContent([walk], here)).toBe(false);
  });

  it('never takes the slide of another task of the same kind', () => {
    const one = task('one', 'historical_landmark');
    expect(heroes([walk, one]).map(([id]) => id).sort()).toEqual(['one', 'walk']);
    addSeen('walk', here.historical_landmark[0], 'Jerónimos');
    expect(heroes([walk, one])).toEqual([['one', 'Jerónimos'], ['walk', 'Fonte da Boneca']]);
  });
});
