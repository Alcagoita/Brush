/**
 * KAN-475 — `haircut` is a search over two kinds of place, never a row's type.
 */
import {
  ALL_POI_TYPES, isCatalogPoiType, poiCatalogLabel, poiSearchFamily, searchTypesFor,
} from '../../src/types';
import { setCopyLanguage } from '../../src/constants/copy';

describe('KAN-475 haircut search type', () => {
  afterEach(() => setCopyLanguage('en'));

  it('is a catalog type a task can carry', () => {
    expect(isCatalogPoiType('haircut')).toBe(true);
    expect(poiCatalogLabel('haircut')).toBe('Haircut');
    setCopyLanguage('pt-PT');
    expect(poiCatalogLabel('haircut')).toBe('Corte de cabelo');
  });

  it('searches barbershops and hairdressers; every other type searches itself', () => {
    expect(searchTypesFor('haircut')).toEqual(['barber', 'hairdresser']);
    expect(searchTypesFor('barber')).toEqual(['barber']);
    expect(searchTypesFor('cafe')).toEqual(['cafe', 'bakery']);
    expect(searchTypesFor('bakery')).toEqual(['bakery']);
  });

  it('groups barber and hairdresser under haircut, and nothing else', () => {
    expect(poiSearchFamily('haircut')).toBe('haircut');
    expect(poiSearchFamily('barber')).toBe('haircut');
    expect(poiSearchFamily('hairdresser')).toBe('haircut');
    expect(poiSearchFamily('nail_salon')).toBe('nail_salon');
  });

  it('is never prefetched, so no place is filed under it', () => {
    expect(ALL_POI_TYPES).not.toContain('haircut');
    expect(ALL_POI_TYPES).toEqual(expect.arrayContaining(['barber', 'hairdresser']));
  });
});
