/**
 * KAN-477 — the place picker can offer every type the app has, and nothing else.
 *
 * The picker saves the chosen dictionary key as the task's place. A catalog
 * type with no entry cannot be asked for (31 could not, before this ticket);
 * a key outside the catalog is a second spelling the offline cache does not
 * know, or a place we never serve. Regenerate with
 * `node scripts/generate-poi-dictionaries.mjs` after adding a type.
 */
import { POI_CATALOG } from '../../src/types';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

const EN = require('../../src/constants/poiDictionary.en.json') as Record<string, string>;
const PT = require('../../src/constants/poiDictionary.pt-PT.json') as Record<string, string>;

// Catalog types the picker deliberately does not offer, with the reason.
// Must match EXCLUDED_CATALOG_TYPES in scripts/generate-poi-dictionaries.mjs.
const EXCLUDED: Record<string, string> = {};

const catalog = POI_CATALOG.map(entry => entry.type as string);

describe('the place-type dictionary', () => {
  it('offers every catalog type, unless it is excluded with a reason', () => {
    const unreachable = catalog.filter(type => !(type in EN) && !(type in EXCLUDED));
    expect(unreachable).toEqual([]);
  });

  it('offers nothing outside the catalog', () => {
    expect(Object.keys(EN).filter(key => !catalog.includes(key))).toEqual([]);
    expect(Object.keys(PT).sort()).toEqual(Object.keys(EN).sort());
  });

  it('labels each type exactly as the rest of the app does, in both languages', () => {
    const labels = (lang: 'en' | 'pt-PT') => {
      setCopyLanguage(lang);
      return { ...(COPY.poiCatalog as Record<string, string>) };
    };
    const en = labels('en');
    const pt = labels('pt-PT');
    setCopyLanguage('en');
    for (const type of Object.keys(EN)) {
      expect(EN[type]).toBe(en[type]);
      expect(PT[type]).toBe(pt[type]);
    }
  });
});
