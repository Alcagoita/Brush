/**
 * KAN-279 — "Take me there".
 *
 * No destination resolution: the only in-app logic is "is this POI type
 * NOT in the Nearby list right now" (isTaskPoiFarAway, backed by
 * the Nearby list's places). Tapping opens a plain Maps text search
 * anchored at the current position — Maps finds the nearest match itself.
 */

const mockGetNearbyPlacesOfType = jest.fn();
jest.mock('../../src/services/proximity', () => ({
  getNearbyPlacesOfType: (...args: unknown[]) => mockGetNearbyPlacesOfType(...args),
}));

const mockGetPositionLowAccuracy = jest.fn();
jest.mock('../../src/services/geolocation', () => ({
  getPositionLowAccuracy: (...args: unknown[]) => mockGetPositionLowAccuracy(...args),
}));

const mockOpenMapsSearch = jest.fn();
jest.mock('../../src/services/maps', () => ({
  openMapsSearch:      (...args: unknown[]) => mockOpenMapsSearch(...args),
  isGenericPlaceType:  () => false,
}));

import {
  isTaskFarAway,
  getPoiSearchLabel,
  getTakeMeThereA11yLabel,
  openTakeMeThereMaps,
  getTaskSearchLabel,
} from '../../src/services/takeMeThere';

describe('isTaskFarAway', () => {
  beforeEach(() => jest.clearAllMocks());

  const task = (poi: string, title: string) => ({ poi, title }) as never;

  it('is true when nothing of the type is nearby', () => {
    mockGetNearbyPlacesOfType.mockReturnValue([]);
    expect(isTaskFarAway(task('pharmacy', 'Buy aspirin'))).toBe(true);
    expect(mockGetNearbyPlacesOfType).toHaveBeenCalledWith('pharmacy');
  });

  it('is true when the nearby shops are not the kind the task needs', () => {
    mockGetNearbyPlacesOfType.mockReturnValue([{ name: 'Shoe corner', storeSubtypes: ['shoes'] }]);
    expect(isTaskFarAway(task('store', 'Buy a book'))).toBe(true);
  });

  it('is never true for a brushed task, and nothing is read for it (KAN-664)', () => {
    mockGetNearbyPlacesOfType.mockReturnValue([]);
    expect(isTaskFarAway({ poi: 'park', title: 'Walk', done: true } as never)).toBe(false);
    expect(mockGetNearbyPlacesOfType).not.toHaveBeenCalled();
  });

  it('is false when a nearby shop is that kind', () => {
    mockGetNearbyPlacesOfType.mockReturnValue([{ name: 'LibreriaLapecera', storeSubtypes: ['books'] }]);
    expect(isTaskFarAway(task('store', 'Buy a book'))).toBe(false);
  });
});

describe('getPoiSearchLabel', () => {
  it('returns the catalog label for a built-in POI type', () => {
    expect(getPoiSearchLabel('pharmacy')).toBe('Pharmacy');
  });

  it('returns the localized custom-category label for a non-catalog type', () => {
    // "bakery" isn't one of the 16 built-ins — falls through to localPoiLabel.
    expect(getPoiSearchLabel('bakery')).toBe('Bakery');
    expect(typeof getPoiSearchLabel('bakery')).toBe('string');
  });
});

describe('getTakeMeThereA11yLabel', () => {
  it('embeds the POI label in the a11y phrasing', () => {
    expect(getTakeMeThereA11yLabel('pharmacy')).toBe('Take me to a Pharmacy');
  });

  it('uses "an" before a vowel-leading label', () => {
    expect(getTakeMeThereA11yLabel('atm')).toBe('Take me to an ATM');
  });
});

describe('openTakeMeThereMaps', () => {
  beforeEach(() => jest.clearAllMocks());

  it('fetches the current position and opens a Maps search with the POI label', async () => {
    mockGetPositionLowAccuracy.mockResolvedValue({ lat: 38.7, lng: -9.1, accuracy: 10, timestamp: 0 });
    mockOpenMapsSearch.mockResolvedValue(undefined);

    await openTakeMeThereMaps({ poi: 'pharmacy', title: 'Buy aspirin' });

    expect(mockOpenMapsSearch).toHaveBeenCalledWith(38.7, -9.1, 'Pharmacy');
  });

  it('propagates a rejection when the position fetch fails (caller decides how to handle it)', async () => {
    mockGetPositionLowAccuracy.mockRejectedValue(new Error('permission denied'));

    await expect(openTakeMeThereMaps({ poi: 'pharmacy', title: 'Buy aspirin' })).rejects.toThrow('permission denied');
    expect(mockOpenMapsSearch).not.toHaveBeenCalled();
  });
});

describe('the landmark kinds in a sentence (KAN-578)', () => {
  it('say the singular, never the chip plural', () => {
    expect(getTakeMeThereA11yLabel('heritage_landmark')).toContain('Historic place');
    expect(getTakeMeThereA11yLabel('historical_landmark')).toContain('Landmark');
    expect(getTakeMeThereA11yLabel('heritage_landmark')).not.toContain('sites');
  });
});

describe('what Maps is asked for (KAN-609)', () => {
  it('asks for a bookshop, not any store', () => {
    expect(getTaskSearchLabel({ poi: 'store', title: 'Buy a book' })).toBe('Bookstore');
  });

  it('asks for the brand before the kind of shop', () => {
    expect(getTaskSearchLabel({ poi: 'store', title: 'Buy a book', poiBrand: 'Bertrand' })).toBe('Bertrand');
  });

  it('asks for the kind of food', () => {
    expect(getTaskSearchLabel({ poi: 'restaurant', title: 'Dinner', restaurantFoodType: 'sushi' })).toMatch(/sushi restaurant/i);
  });

  it('keeps the place type when the task says nothing finer', () => {
    expect(getTaskSearchLabel({ poi: 'store', title: 'Pick something up' })).toBe('Store');
  });
});
