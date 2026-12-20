/**
 * favouritePlaces.ts — KAN-627: only the brands the user picked rank places.
 */
import { getFavouriteForPoiType } from '../../src/services/favouritePlaces';

const favourites = [
  { poiType: 'cafe', name: 'Café Marés' },
  { poiType: 'cafe', name: 'Older Café' },
  { poiType: 'supermarket', name: 'Pingo Doce' },
];

describe('getFavouriteForPoiType', () => {
  it('returns the first favourite of the type, the newest as read', () => {
    expect(getFavouriteForPoiType(favourites, 'cafe')?.name).toBe('Café Marés');
  });

  it('returns null for a type with no favourite, and with none at all', () => {
    expect(getFavouriteForPoiType(favourites, 'gas')).toBeNull();
    expect(getFavouriteForPoiType([], 'cafe')).toBeNull();
  });
});
