import { describe, it, expect, vi } from 'vitest';

vi.mock('@cloudflare/containers', () => ({
  getContainer: () => ({ start: vi.fn() }),
  Container: class {},
}));

import { SUBTYPE_FILTERS } from '../index';
import restaurantFoodDictionary from '../../../src/constants/restaurantFoodDictionary.json';
import storeSubtypeDictionary from '../../../src/constants/storeSubtypeDictionary.json';
import financialServiceKindDictionary from '../../../src/constants/financialServiceKindDictionary.json';

// KAN-614: a value the app can send that the Worker refused failed the whole
// nearby batch with a 400 (seen with store kinds such as eyewear_and_optician).
describe('nearby subtype filters accept every value the app can send', () => {
  it.each([
    ['restaurant', 'food_cuisine', Object.keys(restaurantFoodDictionary)],
    ['store', 'store_kind', Object.keys(storeSubtypeDictionary).filter(v => v !== 'any')],
    ['financial_service', 'financial_service_kind', Object.keys(financialServiceKindDictionary)],
  ])('%s', (type, dimension, appValues) => {
    expect(SUBTYPE_FILTERS[type].dimension).toBe(dimension);
    expect([...SUBTYPE_FILTERS[type].values].sort()).toEqual([...appValues].sort());
  });

  it('includes the values that used to be refused', () => {
    expect(SUBTYPE_FILTERS.store.values).toContain('eyewear_and_optician');
    expect(SUBTYPE_FILTERS.restaurant.values).toContain('gluten_free');
  });
});
