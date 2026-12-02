import {
  BRAND_SUGGESTION_LIMIT,
  getBrandSuggestions,
  getCanonicalBrand,
  findBrandInText,
  findRequiredBrandInText,
  brandTaskMatchesPlace,
  filterBrandPlacesForTasks,
  isCanonicalBrandForType,
  poiTypeAllowsAnyBrand,
  placeNameMatchesQuery,
} from '../../src/services/brandDictionary';

describe('brandDictionary', () => {
  it('filters suggestions case- and accent-insensitively for a POI type', () => {
    expect(getBrandSuggestions('cafe', 'brasileira')).toEqual(['Café A Brasileira']);
    expect(getBrandSuggestions('cafe', 'CAFE')).toEqual(['Café A Brasileira']);
  });

  it('orders suggestions by visible brand correspondence', () => {
    expect(getBrandSuggestions('cafe', 'co').slice(0, 3)).toEqual([
      'Costa Coffee',
      'Copenhagen Coffee Lab',
      'Fabrica Coffee Roasters',
    ]);
    expect(getBrandSuggestions('cafe', 'po')).toEqual(['A Padaria Portuguesa']);
  });

  it('returns canonical spelling for exact normalized matches', () => {
    expect(getCanonicalBrand('restaurant', 'mcdonalds')).toBe("McDonald's");
    expect(getCanonicalBrand('supermarket', 'pingo doce')).toBe('Pingo Doce');
    expect(getCanonicalBrand('supermarket', 'pingodoce')).toBe('Pingo Doce');
  });

  it('limits empty-query suggestions for a POI type', () => {
    expect(getBrandSuggestions('cafe', '')).toHaveLength(BRAND_SUGGESTION_LIMIT);
  });

  it('does not match brands from another POI type', () => {
    expect(getBrandSuggestions('gym', 'pingo')).toEqual([]);
    expect(getCanonicalBrand('gym', 'Pingo Doce')).toBeNull();
  });

  it('resolves curated Store brands from aliases and title text', () => {
    expect(getCanonicalBrand('store', 'Worten')).toBe('Worten');
    expect(getCanonicalBrand('store', 'H & M')).toBe('H&M');
    expect(getCanonicalBrand('store', 'Loja MEO')).toBe('MEO');
    expect(getCanonicalBrand('store', 'Media Markt')).toBe('Darty');
    expect(getCanonicalBrand('store', 'Kiwoko - Mundo Animal')).toBe('Kiwoko');
    expect(getCanonicalBrand('store', 'Normal')).toBe('Normal');
    expect(findBrandInText('store', 'Buy a cable at Worten')).toBe('Worten');
    expect(findBrandInText('store', 'Visit Zara Home')).toBe('Zara Home');
    expect(findBrandInText('store', 'Find a Fnac')).toBe('Fnac');
    expect(getBrandSuggestions('store', 'leroy')).toEqual(['Leroy Merlin']);
  });

  it('keeps ordinary-word Store brands available for explicit selection but out of title inference', () => {
    expect(getCanonicalBrand('store', 'Mango')).toBe('Mango');
    expect(getBrandSuggestions('store', 'mango')).toContain('Mango');
    expect(findBrandInText('store', 'buy a mango')).toBeNull();
    expect(findBrandInText('store', 'comprar diesel')).toBeNull();
    expect(findBrandInText('store', 'levantar nos correios')).toBeNull();
  });

  it('resolves Portuguese Bank aliases and title text to one canonical value', () => {
    expect(getCanonicalBrand('bank', 'CGD')).toBe('Caixa Geral de Depósitos');
    expect(findBrandInText('bank', 'Visit Caixa Geral de Depositos Alcobaça')).toBe('Caixa Geral de Depósitos');
    expect(getCanonicalBrand('bank', 'CaixaBank')).toBe('La Caixa');
    expect(getCanonicalBrand('bank', 'BES')).toBe('Novo Banco');
    expect(findBrandInText('bank', 'Banco Montepio, Alcobaça')).toBe('Montepio');
    expect(findBrandInText('bank', 'Use Banco BIG near home')).toBe('Banco BiG');
    expect(getCanonicalBrand('bank', 'SabadellAtlántico')).toBe('Sabadell');
    expect(findBrandInText('bank', 'Use BBVA near home')).toBe('BBVA');
    expect(findBrandInText('bank', 'BANIF Batalha')).toBe('Santander');
    expect(findBrandInText('bank', 'Unicaja Banco (EspañaDuero)')).toBe('Unicaja');
    expect(getCanonicalBrand('bank', 'BPCE')).toBe('Banque Populaire');
    expect(findBrandInText('bank', 'BPN Tomar')).toBe('ABANCA');
    expect(findBrandInText('bank', 'BancoBIC Alhos Vedros')).toBe('ABANCA');
    expect(findBrandInText('bank', 'Caixa Credito Agricula')).toBe('Crédito Agrícola');
    expect(findBrandInText('bank', 'Finibanco em Abrantes')).toBe('Montepio');
    expect(findRequiredBrandInText('Go to Solinca after work')).toEqual({ poiType: 'gym', brand: 'Solinca' });
  });

  it('matches required-brand tasks only with the Worker-provided canonical brand', () => {
    expect(brandTaskMatchesPlace({ poi: 'gym', poiBrand: 'Solinca' }, { brand: 'Solinca' })).toBe(true);
    expect(brandTaskMatchesPlace({ poi: 'gym', poiBrand: 'Solinca' }, { brand: 'Fitness Hut' })).toBe(false);
    expect(brandTaskMatchesPlace({ poi: 'bank' }, { brand: 'Novo Banco' })).toBe(false);
    expect(isCanonicalBrandForType('gym', 'Solinca')).toBe(true);
    expect(isCanonicalBrandForType('bank', 'Solinca')).toBe(false);
  });

  it('an "any gym" task matches every gym, and a Bank task still needs its bank (KAN-544)', () => {
    expect(poiTypeAllowsAnyBrand('gym')).toBe(true);
    expect(poiTypeAllowsAnyBrand('bank')).toBe(false);
    expect(brandTaskMatchesPlace({ poi: 'gym' }, { brand: 'Solinca' })).toBe(true);
    expect(brandTaskMatchesPlace({ poi: 'gym' }, { brand: null })).toBe(true);
    expect(brandTaskMatchesPlace({ poi: 'gym', poiBrand: '' }, { brand: 'Fitness Hut' })).toBe(true);
    expect(brandTaskMatchesPlace({ poi: 'gym', poiBrand: 'Solinca' }, { brand: null })).toBe(false);
  });

  describe('"Your gym": the name the user typed (KAN-544)', () => {
    // The gyms the API served within 1.5 km of 38.79806, -9.17917 (Odivelas).
    const places = [
      { name: 'Walk to Fitness', brand: null },
      { name: 'CrossFit Odivelas', brand: null },
      { name: 'Rise Up Fitness Studio', brand: null },
      { name: 'Fitnessworx Odivelas', brand: null },
      { name: 'Fitness UP Odivelas', brand: null },
      { name: 'Element Gyms - Odivelas', brand: 'Element' },
    ];
    const names = (query: string) => places
      .filter(place => brandTaskMatchesPlace({ poi: 'gym', poiNameQuery: query }, place))
      .map(place => place.name);

    it('"Walk to Fitness" finds exactly that gym', () => {
      expect(names('Walk to Fitness')).toEqual(['Walk to Fitness']);
    });

    it('a single word finds every gym carrying it as a whole word, not as part of another', () => {
      expect(names('Fitness')).toEqual(['Walk to Fitness', 'Rise Up Fitness Studio', 'Fitness UP Odivelas']);
    });

    it('ignores case, accents, punctuation and word order', () => {
      expect(placeNameMatchesQuery('Ginásio Clube Odivelas', 'ginasio  CLUBE')).toBe(true);
      expect(placeNameMatchesQuery('Element Gyms - Odivelas', 'odivelas, element')).toBe(true);
      expect(placeNameMatchesQuery("Fitness UP", "fitness-up")).toBe(true);
    });

    it('every typed word has to be there', () => {
      expect(placeNameMatchesQuery('Walk to Fitness', 'Walk to Fitness Odivelas')).toBe(false);
    });

    it('a blank name matches nothing, never everything', () => {
      expect(placeNameMatchesQuery('Walk to Fitness', '   ')).toBe(false);
      expect(placeNameMatchesQuery('Walk to Fitness', null)).toBe(false);
      expect(brandTaskMatchesPlace({ poi: 'gym', poiNameQuery: '   ' }, { name: 'Walk to Fitness' })).toBe(true);
    });

    it('a place with no name matches no typed name', () => {
      expect(placeNameMatchesQuery(null, 'Fitness')).toBe(false);
    });

    it('a chain on the task still wins over a typed name', () => {
      expect(brandTaskMatchesPlace({ poi: 'gym', poiBrand: 'Solinca', poiNameQuery: 'Fitness' },
        { name: 'Walk to Fitness', brand: null })).toBe(false);
    });

    it('a typed name never touches a bank task', () => {
      expect(brandTaskMatchesPlace({ poi: 'bank', poiNameQuery: 'Fitness' }, { name: 'Fitness', brand: null })).toBe(false);
    });

    it('filters a place list down to the gyms the typed name finds', () => {
      expect(filterBrandPlacesForTasks('gym', places, [{ poi: 'gym', poiNameQuery: 'Walk to Fitness' }]))
        .toEqual([places[0]]);
      expect(filterBrandPlacesForTasks('gym', places, [
        { poi: 'gym', poiNameQuery: 'Walk to Fitness' }, { poi: 'gym', poiBrand: 'Element' },
      ])).toEqual([places[0], places[5]]);
    });
  });

  it('keeps a local gym when any task wants any gym, and only the chain for a chain task', () => {
    const places = [{ brand: 'Solinca' }, { brand: null }, { brand: 'Fitness Hut' }];
    expect(filterBrandPlacesForTasks('gym', places, [{ poi: 'gym' }])).toEqual(places);
    expect(filterBrandPlacesForTasks('gym', places, [{ poi: 'gym', poiBrand: 'Solinca' }])).toEqual([{ brand: 'Solinca' }]);
    expect(filterBrandPlacesForTasks('gym', places, [{ poi: 'gym', poiBrand: 'Solinca' }, { poi: 'gym' }])).toEqual(places);
  });

  it('preserves generic types and combines results for distinct required brands', () => {
    const places = [{ brand: 'Solinca' }, { brand: 'Fitness Hut' }, { brand: 'Holmes Place' }];
    expect(filterBrandPlacesForTasks('pharmacy', places, [{ poi: 'pharmacy' }])).toEqual(places);
    expect(filterBrandPlacesForTasks('gym', places, [
      { poi: 'gym', poiBrand: 'Solinca' },
      { poi: 'gym', poiBrand: 'Fitness Hut' },
    ])).toEqual([{ brand: 'Solinca' }, { brand: 'Fitness Hut' }]);
  });

  it('filters Store results only when the task selected a canonical brand', () => {
    const places = [{ brand: 'Worten' }, { brand: 'Fnac' }];
    expect(brandTaskMatchesPlace({ poi: 'store', poiBrand: 'Worten' }, { brand: 'Worten' })).toBe(true);
    expect(brandTaskMatchesPlace({ poi: 'store', poiBrand: 'Worten' }, { brand: 'Fnac' })).toBe(false);
    expect(brandTaskMatchesPlace({ poi: 'store' }, { brand: 'Fnac' })).toBe(true);
    expect(filterBrandPlacesForTasks('store', places, [
      { poi: 'store', poiBrand: 'Worten' },
      { poi: 'store' },
    ])).toEqual(places);
  });
});
