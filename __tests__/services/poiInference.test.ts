/**
 * KAN-195 — rule-based POI inference unit tests.
 *
 * Covers:
 *   normalize
 *     - lowercases, accent-folds, strips punctuation, collapses whitespace
 *   inferPoiFromRules
 *     - EN matches for each of the four core POI types
 *     - pt-PT matches for each of the four core POI types
 *     - accent-insensitive matching (café / cafe, farmácia / farmacia)
 *     - case / punctuation insensitive
 *     - multi-word phrase keys (pastel de nata)
 *     - longest-keyword-wins on competing matches
 *     - no-match → null; empty / whitespace / garbage → null
 *   registerLearnedKeyword / clearLearnedKeywords
 *     - learned keyword is matched
 *     - learned layer takes precedence on ties
 *     - clear removes learned entries
 */

import {
  inferPoiFromRules,
  normalize,
  registerLearnedKeyword,
  registerPoiKeywords,
  clearLearnedKeywords,
  isSupportedLang,
} from '../../src/services/poiInference';

afterEach(() => { clearLearnedKeywords(); });

describe('isSupportedLang', () => {
  it('accepts the two supported languages', () => {
    expect(isSupportedLang('en')).toBe(true);
    expect(isSupportedLang('pt-PT')).toBe(true);
  });

  it('rejects anything else, including similar-looking or malformed values', () => {
    expect(isSupportedLang('es')).toBe(false);
    expect(isSupportedLang('pt')).toBe(false);
    expect(isSupportedLang(undefined)).toBe(false);
    expect(isSupportedLang(null)).toBe(false);
    expect(isSupportedLang(123)).toBe(false);
  });
});

// ─── normalize ────────────────────────────────────────────────────────────────

describe('normalize', () => {
  it('lowercases', () => {
    expect(normalize('BUY BREAD')).toBe('buy bread');
  });

  it('accent-folds diacritics', () => {
    expect(normalize('Café com Pão')).toBe('cafe com pao');
    expect(normalize('farmácia')).toBe('farmacia');
  });

  it('strips punctuation to spaces and collapses whitespace', () => {
    expect(normalize('  buy:  bread,  milk!  ')).toBe('buy bread milk');
  });

  it('returns empty string for punctuation-only input', () => {
    expect(normalize('!!! ...')).toBe('');
  });
});

// ─── inferPoiFromRules: English ────────────────────────────────────────────────

it.each([
  ['market', 'en'], ['supermarket', 'en'], ['mercado', 'pt-PT'], ['supermercado', 'pt-PT'],
] as const)('still reads "%s" in a title as the supermarket (KAN-642)', (word, language) => {
  expect(inferPoiFromRules(word, language)).toBe('supermarket');
});

describe('inferPoiFromRules (en)', () => {
  it('maps "buy bread" to bakery', () => {
    expect(inferPoiFromRules('buy bread')).toBe('bakery');
  });

  it('maps a coffee task to cafe', () => {
    expect(inferPoiFromRules('grab a coffee')).toBe('cafe');
  });

  it('keeps the four hair and beauty errands apart', () => {
    // KAN-475: a haircut does not say whose hair, so it searches both places.
    expect(inferPoiFromRules('need a haircut')).toBe('haircut');
    expect(inferPoiFromRules('cut my hair')).toBe('haircut');
    expect(inferPoiFromRules('go to the hairdresser')).toBe('hairdresser');
    expect(inferPoiFromRules('go to the barbershop')).toBe('barber');
    expect(inferPoiFromRules('book a manicure')).toBe('nail_salon');
  });

  it('maps a tattoo task to tattoo', () => {
    expect(inferPoiFromRules('book a tattoo')).toBe('tattoo');
    expect(inferPoiFromRules('get inked')).toBe('tattoo');
  });

  it('maps ice cream tasks to ice_cream, however they are written', () => {
    expect(inferPoiFromRules('buy ice cream')).toBe('ice_cream');
    expect(inferPoiFromRules('Gelato!')).toBe('ice_cream');
    // Punctuation and case are normalized away before matching.
    expect(inferPoiFromRules('ICE CREAM, please')).toBe('ice_cream');
  });

  it('maps a cash task to atm', () => {
    expect(inferPoiFromRules('withdraw cash')).toBe('atm');
  });

  it('maps cigarette and vape errands to the tobacco intent', () => {
    expect(inferPoiFromRules('buy cigarettes')).toBe('tobacco');
    expect(inferPoiFromRules('buy vape liquid')).toBe('tobacco');
  });

  it('maps luggage-storage errands to luggage_storage', () => {
    expect(inferPoiFromRules('store luggage before check-in')).toBe('luggage_storage');
  });

  it('maps a prescription task to pharmacy', () => {
    expect(inferPoiFromRules('pick up prescription')).toBe('pharmacy');
  });

  it('maps book-buying phrasing to store instead of library', () => {
    expect(inferPoiFromRules('buy a book')).toBe('store');
  });

  it('is case-insensitive', () => {
    expect(inferPoiFromRules('BUY MILK')).toEqual(['supermarket', 'mini_market']);
  });

  it('ignores surrounding punctuation', () => {
    expect(inferPoiFromRules('Groceries: milk, eggs!')).toBe('supermarket');
  });
});

// ─── inferPoiFromRules: Português de Portugal ──────────────────────────────────

describe('inferPoiFromRules (pt-PT)', () => {
  it('maps "comprar pão" to bakery', () => {
    expect(inferPoiFromRules('comprar pão', 'pt-PT')).toBe('bakery');
  });

  it('maps a café task to cafe', () => {
    expect(inferPoiFromRules('tomar um café', 'pt-PT')).toBe('cafe');
  });

  it('keeps barbearia, cabeleireiro and manicure apart', () => {
    expect(inferPoiFromRules('ir à barbearia', 'pt-PT')).toBe('barber');
    expect(inferPoiFromRules('cortar o cabelo', 'pt-PT')).toBe('haircut');
    expect(inferPoiFromRules('ir à cabeleireira', 'pt-PT')).toBe('hairdresser');
    expect(inferPoiFromRules('fazer as unhas', 'pt-PT')).toBe('nail_salon');
  });

  it('maps a tatuagem task to tattoo', () => {
    expect(inferPoiFromRules('fazer uma tatuagem', 'pt-PT')).toBe('tattoo');
    expect(inferPoiFromRules('marcar tatuagens', 'pt-PT')).toBe('tattoo');
  });

  it('maps both spellings of gelataria to ice_cream', () => {
    // Geladaria is the more correct spelling; gelataria is also current.
    expect(inferPoiFromRules('ir à geladaria', 'pt-PT')).toBe('ice_cream');
    expect(inferPoiFromRules('Gelataria do Cais', 'pt-PT')).toBe('ice_cream');
    expect(inferPoiFromRules('comprar um gelado', 'pt-PT')).toBe('ice_cream');
  });

  it('maps a multibanco task to atm', () => {
    expect(inferPoiFromRules('levantar dinheiro no multibanco', 'pt-PT')).toBe('atm');
  });

  it('maps tabacaria errands to the tobacco intent', () => {
    expect(inferPoiFromRules('comprar cigarros', 'pt-PT')).toBe('tobacco');
    expect(inferPoiFromRules('ir à tabacaria', 'pt-PT')).toBe('tobacco');
  });

  it('maps depósito de bagagem errands to luggage_storage', () => {
    expect(inferPoiFromRules('guardar bagagem', 'pt-PT')).toBe('luggage_storage');
  });

  it('maps a farmácia task to pharmacy', () => {
    expect(inferPoiFromRules('ir à farmácia', 'pt-PT')).toBe('pharmacy');
  });

  it('maps book-buying phrasing to store instead of library', () => {
    expect(inferPoiFromRules('comprar um livro', 'pt-PT')).toBe('store');
  });

  it('matches accent-folded input (cafe without accent)', () => {
    expect(inferPoiFromRules('beber um cafe', 'pt-PT')).toBe('cafe');
  });

  it('matches a multi-word phrase key (pastel de nata)', () => {
    expect(inferPoiFromRules('comprar pastel de nata', 'pt-PT')).toBe('cafe');
  });
});

// ─── KAN-476 locksmith ────────────────────────────────────────────────────────

describe('inferPoiFromRules: locksmith (KAN-476)', () => {
  it.each([
    ['get a spare key cut', 'en'],
    ['find a locksmith', 'en'],
    ['fazer uma cópia da chave', 'pt-PT'],
    ['trocar a fechadura', 'pt-PT'],
  ] as const)('%s → locksmith', (title, lang) => {
    expect(inferPoiFromRules(title, lang)).toBe('locksmith');
  });

  it('does not read collecting keys as a locksmith errand', () => {
    expect(inferPoiFromRules('levantar as chaves', 'pt-PT')).not.toBe('locksmith');
  });
});

// ─── All built-in POI types ────────────────────────────────────────────────────

describe('inferPoiFromRules: all built-in types (en)', () => {
  const cases: [string, string][] = [
    ['withdraw cash',            'atm'],
    ['grab a coffee',           'cafe'],
    ['buy bread',               'bakery'],
    ['pick up prescription',    'pharmacy'],
    ['fill up on petrol',       'gas'],
    ['morning workout',         'gym'],
    ['deposit cheque at bank',  'bank'],
    ['dinner reservation',      'restaurant'],
    ['meet at the bar',         'bar'],
    ['walk in the park',        'park'],
    ['return book to library',  'library'],
    ['mail a parcel',           'post'],
    ['shop at the mall',        'store'],
    ['buy flowers',             'florist'],
    ['dentist checkup',         'clinic'],
    ['book a haircut',          'haircut'],
    ['catch the bus',           'bus'],
    ['pick up kids from school','school'],
    ['exchange money',          'currency_exchange'],
    ['send money with Western Union', 'money_transfer'],
    ['renew insurance',         'financial_service'],
  ];

  it.each(cases)('maps %p to %p', (title, expected) => {
    expect(inferPoiFromRules(title)).toBe(expected);
  });
});

describe('inferPoiFromRules: extended types (pt-PT)', () => {
  const cases: [string, string][] = [
    ['meter gasolina',           'gas'],
    ['ir ao ginásio',            'gym'],
    ['ir ao banco',              'bank'],
    ['comprar pão',              'bakery'],
    ['reserva no restaurante',   'restaurant'],
    ['ir ao bar',                'bar'],
    ['passear no parque',        'park'],
    ['devolver livro',           'library'],
    ['enviar encomenda',         'post'],
    ['comprar no centro comercial', 'store'],
    ['comprar flores',           'florist'],
    ['consulta no médico',       'clinic'],
    ['corte de cabelo',          'haircut'],
    ['apanhar o autocarro',      'bus'],
    ['reunião de pais',          'school'],
    ['trocar câmbio',            'currency_exchange'],
    ['transferir dinheiro',      'money_transfer'],
    ['pagar crédito',            'financial_service'],
  ];

  it.each(cases)('maps %p to %p', (title, expected) => {
    expect(inferPoiFromRules(title, 'pt-PT')).toBe(expected);
  });
});

// ─── No-match / edge cases ─────────────────────────────────────────────────────

describe('inferPoiFromRules: no match returns null', () => {
  it('returns null when no keyword matches', () => {
    expect(inferPoiFromRules('call mom')).toBeNull();
    expect(inferPoiFromRules('finish quarterly report')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(inferPoiFromRules('')).toBeNull();
  });

  it('returns null for whitespace-only input', () => {
    expect(inferPoiFromRules('    ')).toBeNull();
  });

  it('returns null for punctuation-only input', () => {
    expect(inferPoiFromRules('!!!')).toBeNull();
  });

  it('does not match a keyword embedded inside another word', () => {
    // "teamwork" contains "tea" but must not match cafe (whole-word matching)
    expect(inferPoiFromRules('teamwork sync')).toBeNull();
  });
});

// ─── Longest-keyword-wins ──────────────────────────────────────────────────────

describe('inferPoiFromRules: specificity', () => {
  it('prefers the longest matching keyword', () => {
    // "food shopping" (supermarket) is longer than "tea" — but here ensure a
    // multi-word key wins over a shorter incidental one.
    expect(inferPoiFromRules('weekly food shopping')).toBe('supermarket');
  });
});

// ─── Learned layer ─────────────────────────────────────────────────────────────

describe('learned layer', () => {
  it('matches a keyword registered at runtime', () => {
    expect(inferPoiFromRules('refill propane')).toBeNull();
    registerLearnedKeyword('propane', 'gas');
    expect(inferPoiFromRules('refill propane')).toBe('gas');
  });

  it('normalizes learned keywords before storing', () => {
    registerLearnedKeyword('  Padaria!  ', 'supermarket', 'pt-PT');
    expect(inferPoiFromRules('ir à padaria', 'pt-PT')).toBe('supermarket');
  });

  it('ignores empty / whitespace keywords', () => {
    registerLearnedKeyword('   ', 'cafe');
    expect(inferPoiFromRules('   ')).toBeNull();
  });

  it('clearLearnedKeywords removes learned entries', () => {
    registerLearnedKeyword('propane', 'gas');
    expect(inferPoiFromRules('refill propane')).toBe('gas');
    clearLearnedKeywords();
    expect(inferPoiFromRules('refill propane')).toBeNull();
  });

  it('learned layer wins over seed on an equal-length tie', () => {
    // Seed maps "tea" → cafe. Register same-length "tea" → supermarket; learned
    // is consulted first so it wins on the length tie.
    registerLearnedKeyword('tea', 'supermarket');
    expect(inferPoiFromRules('buy tea')).toBe('supermarket');
  });

  it('registerPoiKeywords registers multiple synonyms for one POI', () => {
    registerPoiKeywords('gym', ['crossfit', 'spin class']);
    expect(inferPoiFromRules('crossfit session')).toBe('gym');
    expect(inferPoiFromRules('book a spin class')).toBe('gym');
  });
});

describe('KAN-408 review — keywords the dedupe gave to the wrong type', () => {
  // Both were silently skipped when these types were added, because an
  // earlier type already claimed the word. The result was a split concept:
  // `area protegida` and `parque natural` resolved to nature_preserve while
  // `reserva natural` — the most direct phrase of the three — resolved to
  // hiking_area.
  it.each([
    ['reserva natural', 'nature_preserve'],
    ['area protegida', 'nature_preserve'],
    ['parque natural', 'nature_preserve'],
    ['termas', 'hot_spring'],
    ['aguas termais', 'hot_spring'],
  ])('%s resolves to %s', (phrase, expected) => {
    expect(inferPoiFromRules(phrase, 'pt-PT')).toBe(expected);
  });

  it('leaves the types that gave the keywords up still reachable', () => {
    // hiking_area and spa lost a keyword each; neither may become
    // unreachable as a result.
    expect(inferPoiFromRules('trilho', 'pt-PT')).toBe('hiking_area');
    expect(inferPoiFromRules('spa', 'pt-PT')).toBe('spa');
  });
});

// KAN-500: ACP answers car insurance, and a driving licence is not a letter.
describe('motoring errands in pt-PT', () => {
  it('sends car insurance tasks to a financial service', () => {
    for (const title of ['seguro automóvel', 'renovar o seguro do carro', 'pagar seguro auto', 'ligar à seguradora']) {
      expect(inferPoiFromRules(title, 'pt-PT')).toBe('financial_service');
    }
  });

  it('does not read the adjective "seguro" (safe) as insurance', () => {
    expect(inferPoiFromRules('guardar num lugar seguro', 'pt-PT')).toBeNull();
  });

  it('never sends a driving licence to the post office', () => {
    for (const title of ['renovar carta de condução', 'renovar a carta', 'carta de condução internacional',
      'tratar da carta de condução', 'renovar a carta de condução']) {
      expect(inferPoiFromRules(title, 'pt-PT')).not.toBe('post');
    }
  });

  it('still sends letters and parcels to the post office', () => {
    for (const title of ['enviar carta', 'carta registada', 'mandar carta à avó', 'enviar encomenda', 'comprar selo',
      'enviar uma carta', 'enviar a carta ao senhorio', 'mandar uma carta', 'mandar a carta',
      'enviar as cartas', 'pôr a carta no correio', 'cartas registadas']) {
      expect(inferPoiFromRules(title, 'pt-PT')).toBe('post');
    }
  });
});

// KAN-502: licence renewal, travel documents and roadside help reach ACP.
describe('inferPoiFromRules: motoring services (KAN-502)', () => {
  it.each([
    ['renew driving licence', 'en'],
    ['international driving permit', 'en'],
    ['travel documents', 'en'],
    ['roadside assistance', 'en'],
    ['renovar carta de condução', 'pt-PT'],
    ['carta de condução internacional', 'pt-PT'],
    ['documentos de viagem', 'pt-PT'],
    ['assistência em viagem', 'pt-PT'],
    ['tratar da carta de condução', 'pt-PT'],
    ['renovar a carta', 'pt-PT'],
  ] as const)('%s → motoring_services', (title, lang) => {
    expect(inferPoiFromRules(title, lang)).toBe('motoring_services');
  });

  it('keeps insurance with the financial service, travel insurance included', () => {
    expect(inferPoiFromRules('seguro de viagem', 'pt-PT')).toBe('financial_service');
    expect(inferPoiFromRules('car insurance', 'en')).toBe('financial_service');
  });

  it('keeps an international letter at the post office', () => {
    expect(inferPoiFromRules('enviar carta internacional', 'pt-PT')).toBe('post');
  });

  it('does not read phone repair as roadside help', () => {
    expect(inferPoiFromRules('assistência técnica ao telemóvel', 'pt-PT')).toBe('phone_repair');
  });
});

// KAN-510: somewhere to leave a pet is not the pet shop or the vet.
describe('inferPoiFromRules: pet sitting (KAN-510)', () => {
  it.each([
    ['Place to leave my pet before shopping', 'en'],
    ['leave the dog somewhere before shopping', 'en'],
    ['book a dog daycare', 'en'],
    ['dog sitting on friday', 'en'],
    ['sítio para deixar o cão antes das compras', 'pt-PT'],
    ['deixar o meu animal antes das compras', 'pt-PT'],
    ['hotel para cães', 'pt-PT'],
    ['ver uma creche canina', 'pt-PT'],
  ] as const)('%s → pet_sitting', (title, lang) => {
    expect(inferPoiFromRules(title, lang)).toBe('pet_sitting');
  });

  it('keeps pet food with the pet shop', () => {
    expect(inferPoiFromRules('pet food', 'en')).toBe('store');
    expect(inferPoiFromRules('comprar ração para o cão', 'pt-PT')).toBe('store');
  });

  it.each([
    ['leave the dog at the vet', 'en'],
    ['leave my pet at the vet', 'en'],
    ['leave our puppy with the veterinarian', 'en'],
    ['deixar o cão no veterinário', 'pt-PT'],
    ['deixar a cadela no veterinário', 'pt-PT'],
    ['deixar o meu gato na veterinária', 'pt-PT'],
    ['deixar o animal na clínica veterinária', 'pt-PT'],
  ] as const)('keeps a drop-off at the vet with the vet: %s', (title, lang) => {
    expect(inferPoiFromRules(title, lang)).toBe('veterinary_care');
  });

  it('keeps a drop-off with no vet named as pet sitting', () => {
    expect(inferPoiFromRules('leave my pet', 'en')).toBe('pet_sitting');
    expect(inferPoiFromRules('deixar a cadela', 'pt-PT')).toBe('pet_sitting');
  });
});

// KAN-511: asking about a flat has somewhere to go.
describe('inferPoiFromRules: estate agency (KAN-511)', () => {
  it.each([
    ['visit the estate agent', 'en'],
    ['drop the keys at the real estate agency', 'en'],
    ['call Century 21', 'en'],
    ['go to RE/MAX', 'en'],
    ['Falar com a imobiliária', 'pt-PT'],
    ['ir à agência imobiliária', 'pt-PT'],
    ['passar na ERA imobiliária', 'pt-PT'],
    ['ligar à Remax', 'pt-PT'],
  ] as const)('%s → real_estate_agency', (title, lang) => {
    expect(inferPoiFromRules(title, lang)).toBe('real_estate_agency');
  });

  it('reads real estate insurance as insurance', () => {
    expect(inferPoiFromRules('real estate insurance', 'en')).toBe('financial_service');
    expect(inferPoiFromRules('renew my real estate insurance', 'en')).toBe('financial_service');
  });

  it('does not read "era" (was) as the ERA chain', () => {
    expect(inferPoiFromRules('era para comprar pão', 'pt-PT')).not.toBe('real_estate_agency');
  });

  it('does not read a travel agency as an estate agency', () => {
    expect(inferPoiFromRules('ir à agência de viagens', 'pt-PT')).not.toBe('real_estate_agency');
  });
});

describe('Historic sites (KAN-578)', () => {
  it('a castle, fort or palace typed in pt-PT, or a "historic site" in English, is a historic site', () => {
    for (const title of ['visitar o castelo', 'ver o forte', 'passear no palacio']) {
      expect(inferPoiFromRules(title, 'pt-PT')).toBe('heritage_landmark');
    }
    expect(inferPoiFromRules('historic site')).toBe('heritage_landmark');
  });
  it('a plain landmark or monument stays the broad kind, so what was saved keeps matching', () => {
    expect(inferPoiFromRules('landmark')).toBe('historical_landmark');
    expect(inferPoiFromRules('monumento', 'pt-PT')).toBe('historical_landmark');
  });
});

describe('several places for one item', () => {
  it('matches whole words, folds punctuation and preserves the longest phrase', () => {
    expect(inferPoiFromRules('Buy sunscreen!')).toEqual(['pharmacy', 'supermarket']);
    expect(inferPoiFromRules('Comprar protetor-solar', 'pt-PT')).toEqual(['pharmacy', 'supermarket']);
    expect(inferPoiFromRules('sunscreening')).toBeNull();
    registerLearnedKeyword('sunscreen refill', 'store');
    expect(inferPoiFromRules('sunscreen refill')).toBe('store');
  });

  it('supports learned alternatives, precedence, deduplication and clearing', () => {
    registerPoiKeywords(['store', 'pharmacy', 'store'], ['sunscreen', 'sun lotion']);
    expect(inferPoiFromRules('buy sun lotion')).toEqual(['store', 'pharmacy']);
    expect(inferPoiFromRules('sunscreen')).toEqual(['store', 'pharmacy']);
    clearLearnedKeywords();
    expect(inferPoiFromRules('sunscreen')).toEqual(['pharmacy', 'supermarket']);
  });
});
