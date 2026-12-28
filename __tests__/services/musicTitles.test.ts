import { inferPoiForQuickAdd } from '../../src/services/poiLlm';
import { getTypeSuggestions } from '../../src/screens/TaskFormScreen/poiSuggestions';

describe('music titles (KAN-691)', () => {
  it.each([
    'Buy a new record', 'Buy a new disc', 'Buy a vinyl', 'Buy a CD',
    'Comprar um disco', 'Comprar um vinil',
    'Buy a movie', 'Buy a DVD', 'Comprar um filme',
  ])('suggests Store for "%s"', async title => {
    await expect(inferPoiForQuickAdd(title)).resolves.toBe('store');
    expect(getTypeSuggestions(title).map(item => item.type)).toContain('store');
  });
});
