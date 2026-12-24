import { getTypeSuggestions } from '../../../src/screens/TaskFormScreen/poiSuggestions';
import { clearLearnedKeywords, registerLearnedKeyword } from '../../../src/services/poiInference';
import { setCopyLanguage } from '../../../src/constants/copy';

jest.mock('../../../src/services/placesFunctions', () => ({
  getPlaceDetailsProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  searchNearbyPlacesProxy: jest.fn(),
  searchPlaceTypesProxy: jest.fn(),
}));
jest.mock('../../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy:   jest.fn(),
}));

jest.mock('../../../src/services/reverseGeocodeCache', () => ({
  getCachedCity: jest.fn(),
  putCachedCity: jest.fn(),
}));

beforeEach(() => {
  setCopyLanguage('en');
});

afterEach(() => {
  setCopyLanguage('en');
});

describe('getTypeSuggestions', () => {
  it('returns an empty array for an empty query', () => {
    expect(getTypeSuggestions('')).toEqual([]);
  });

  it('returns an empty array for a whitespace-only query', () => {
    expect(getTypeSuggestions('   ')).toEqual([]);
  });

  it('matches labels from the shared bundled dictionary', () => {
    const results = getTypeSuggestions('bus');
    expect(results.some(r => r.type === 'bus' && r.label === 'Bus')).toBe(true);
  });

  // KAN-477: the picker offers our catalog only. Police is not a place we serve.
  it('offers a catalog type the picker could not reach before', () => {
    expect(getTypeSuggestions('butcher').some(r => r.type === 'butcher')).toBe(true);
    expect(getTypeSuggestions('police').some(r => r.type === 'police')).toBe(false);
  });

  it('routes store subtype intent through the generic store POI', () => {
    const results = getTypeSuggestions('buy a book');
    expect(results[0]).toEqual({ type: 'store', label: 'Store' });
    expect(results.some(r => r.type === 'book_store')).toBe(false);
  });

  it('does not surface store subtypes in the main POI suggestions', () => {
    const results = getTypeSuggestions('store');
    const types = results.map(result => result.type);

    expect(types).toContain('store');
    expect(types).not.toContain('electronics_store');
    expect(types).not.toContain('furniture_store');
    expect(types).not.toContain('clothing_store');
  });

  it('returns localized labels for pt-PT', () => {
    setCopyLanguage('pt-PT');

    const results = getTypeSuggestions('talho');
    expect(results.some(r => r.label === 'Talho')).toBe(true);
  });

  it('caps results at 6', () => {
    const results = getTypeSuggestions('place');
    expect(results.length).toBeLessThanOrEqual(6);
  });

  it('is case-insensitive', () => {
    const lower = getTypeSuggestions('bank');
    const upper = getTypeSuggestions('BANK');
    expect(upper).toEqual(lower);
  });
});

it('matches items in both languages and labels them in the current language', () => {
  expect(getTypeSuggestions('sunscreen').map(s => s.type)).toEqual(['pharmacy', 'supermarket']);
  setCopyLanguage('pt-PT');
  expect(getTypeSuggestions('protetor solar').map(s => s.label)).toEqual(['Farmácia', 'Supermercado']);
});

it('keeps direct matches first and excludes duplicate and unsupported places', () => {
  try {
    registerLearnedKeyword('pharmacy', ['supermarket', 'pharmacy', 'unknown_place']);
    expect(getTypeSuggestions('pharmacy').map(s => s.type)).toEqual(['pharmacy', 'supermarket']);
  } finally {
    clearLearnedKeywords();
  }
});
