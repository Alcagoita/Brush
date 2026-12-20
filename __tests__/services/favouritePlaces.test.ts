/**
 * favouritePlaces.ts — KAN-627: only the brands the user picked rank places.
 */
import { getFavouriteForPoiType, placeIsFavourite } from '../../src/services/favouritePlaces';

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

describe('placeIsFavourite — by the served brand, the name only without one', () => {
  const CONTINENTE = { poiType: 'supermarket', name: 'Continente' };

  it('a branch named for its street still matches by its brand', () => {
    expect(placeIsFavourite({ name: 'Continente Bom Dia Odivelas', brand: 'Continente' }, CONTINENTE)).toBe(true);
  });

  it('a row with a different brand never matches, whatever its name says', () => {
    expect(placeIsFavourite({ name: 'Continente', brand: 'Pingo Doce' }, CONTINENTE)).toBe(false);
  });

  it('a row with no brand matches on its exact name only', () => {
    expect(placeIsFavourite({ name: 'Continente', brand: null }, CONTINENTE)).toBe(true);
    expect(placeIsFavourite({ name: 'Continente Bom Dia', brand: undefined }, CONTINENTE)).toBe(false);
  });
});
