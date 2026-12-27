/**
 * KAN-196 — on-device POI classifier (fast-tflite) + learn-back unit tests.
 *
 * react-native-fast-tflite is mocked — real inference runs on-device. The real
 * vocab.json / labels.json / tokenizer are exercised; the model output is faked.
 *
 * Covers:
 *   tokenize       — vocab ids, OOV, pad/truncate to MAXLEN
 *   validatePoi    — valid label, none/empty/off-list → null
 *   isLlmAvailable — model loads → true; load throws → false
 *   classifyPoi    — empty → null, valid → POI, below threshold → null,
 *                    "none" → null, inference throws → null, load fails → null
 *   learn-back     — registers into the dictionary learned layer + persists
 */

const mockLoad = jest.fn();
const mockRunSync = jest.fn();

jest.mock('react-native-fast-tflite', () => ({
  loadTensorflowModel: (...a: unknown[]) => mockLoad(...a),
}));

const mockDownload = jest.fn();
jest.mock('expo-asset', () => ({
  Asset: { fromModule: () => ({ downloadAsync: () => mockDownload() }) },
}));

const mockPersist = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/firestore', () => ({
  persistLearnedKeyword: (...a: unknown[]) => mockPersist(...a),
}));

jest.mock('../../src/services/placesFunctions', () => ({
  getPlaceDetailsProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  searchNearbyPlacesProxy: jest.fn(),
  searchPlaceTypesProxy: jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy:   jest.fn(),
}));

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(() => ({
    execSync: jest.fn(),
    getFirstSync: jest.fn(),
    runSync: jest.fn(),
  })),
}));

import {
  tokenize,
  validatePoi,
  isLlmAvailable,
  classifyPoi,
  getUnsuggestedPoiInferenceTypes,
  inferPoiForQuickAdd,
  learnPoiKeyword,
  learnFromClassification,
  learnFromUserEdit,
  CONFIDENCE_THRESHOLD,
  MODEL_LOAD_TIMEOUT_MS,
  __resetModelForTests,
} from '../../src/services/poiLlm';
import { setLearnedKeywordOwner, inferPoiFromRules, registerLearnedKeyword, clearLearnedKeywords } from '../../src/services/poiInference';
import { POI_CATALOG } from '../../src/types';
import { setCopyLanguage } from '../../src/constants/copy';
import { searchPlaceTypesLocal } from '../../src/services/poiTypeCache';
import labels from '../../assets/poi-model/labels.json';

const LABELS = labels as string[];
const idxOf = (label: string) => LABELS.indexOf(label);

/** Build a fake softmax output peaking at class `idx`. */
function probs(idx: number, p = 0.9): Float32Array {
  const a = new Float32Array(LABELS.length).fill((1 - p) / (LABELS.length - 1));
  a[idx] = p;
  return a;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockDownload.mockResolvedValue({ localUri: 'file:///cache/model.tflite' });
  __resetModelForTests();
  setLearnedKeywordOwner('uid-1');
  clearLearnedKeywords();
  mockLoad.mockResolvedValue({ runSync: mockRunSync });
});

// ─── tokenize ─────────────────────────────────────────────────────────────────

describe('tokenize', () => {
  it('maps known tokens to their vocab ids and right-pads with 0', () => {
    const ids = Array.from(tokenize('buy bread'));
    expect(ids.length).toBe(12);
    expect(ids[0]).toBeGreaterThan(1); // "buy" known
    expect(ids[1]).toBeGreaterThan(1); // "bread" known
    expect(ids.slice(2).every(x => x === 0)).toBe(true);
  });

  it('maps unknown tokens to OOV (1)', () => {
    const ids = Array.from(tokenize('zzzqqq'));
    expect(ids[0]).toBe(1);
  });

  it('accent-folds and lowercases before lookup (matches training)', () => {
    expect(Array.from(tokenize('Pão'))).toEqual(Array.from(tokenize('pao')));
  });

  it('truncates to 12 tokens', () => {
    const ids = tokenize('a b c d e f g h i j k l m n o p');
    expect(ids.length).toBe(12);
  });
});

// ─── validatePoi ──────────────────────────────────────────────────────────────

describe('validatePoi', () => {
  it('accepts a built-in POI label', () => {
    expect(validatePoi('pharmacy')).toBe('pharmacy');
    expect(validatePoi('  SALON ')).toBe('salon');
  });
  it('treats none/null/empty as no result', () => {
    expect(validatePoi('none')).toBeNull();
    expect(validatePoi('')).toBeNull();
    expect(validatePoi(null)).toBeNull();
  });
  it('rejects an off-list label', () => {
    expect(validatePoi('spaceship')).toBeNull();
  });
});

// ─── isLlmAvailable ───────────────────────────────────────────────────────────

describe('isLlmAvailable', () => {
  it('returns true when the model loads', async () => {
    await expect(isLlmAvailable()).resolves.toBe(true);
  });
  it('loads the model from the local file expo-asset makes of it', async () => {
    await isLlmAvailable();
    expect(mockLoad).toHaveBeenCalledWith({ url: 'file:///cache/model.tflite' }, []);
  });
  it('returns false (no throw) when the model file cannot be copied out', async () => {
    mockDownload.mockRejectedValue(new Error('no such resource'));
    await expect(isLlmAvailable()).resolves.toBe(false);
    expect(mockLoad).not.toHaveBeenCalled();
  });
  it('returns false (no throw) when the model fails to load', async () => {
    mockLoad.mockReset();
    mockLoad.mockRejectedValue(new Error('no tflite runtime'));
    await expect(isLlmAvailable()).resolves.toBe(false);
  });

  it('returns false when the model load exceeds the timeout', async () => {
    jest.useFakeTimers();
    mockLoad.mockReset();
    mockLoad.mockReturnValue(new Promise(() => {})); // never resolves
    const p = isLlmAvailable();
    await jest.advanceTimersByTimeAsync(MODEL_LOAD_TIMEOUT_MS + 1);
    await expect(p).resolves.toBe(false);
    jest.useRealTimers();
  });
});

// ─── classifyPoi ──────────────────────────────────────────────────────────────

describe('classifyPoi', () => {
  it('returns null for an empty title without loading the model', async () => {
    expect(await classifyPoi('   ', 'en')).toBeNull();
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('returns the top POI label above the confidence threshold', async () => {
    mockRunSync.mockReturnValue([probs(idxOf('pharmacy'), 0.92)]);
    expect(await classifyPoi('pick up amoxicillin', 'en')).toBe('pharmacy');
  });

  it('returns null when the top probability is below threshold', async () => {
    mockRunSync.mockReturnValue([probs(idxOf('pharmacy'), CONFIDENCE_THRESHOLD - 0.1)]);
    expect(await classifyPoi('something vague', 'en')).toBeNull();
  });

  it('returns null when the top class is "none"', async () => {
    mockRunSync.mockReturnValue([probs(idxOf('none'), 0.95)]);
    expect(await classifyPoi('call mom', 'en')).toBeNull();
  });

  it('returns null when inference throws', async () => {
    mockRunSync.mockImplementation(() => { throw new Error('inference failed'); });
    expect(await classifyPoi('buy milk', 'en')).toBeNull();
  });

  it('returns null when the model cannot load', async () => {
    mockLoad.mockReset();
    mockLoad.mockRejectedValue(new Error('no runtime'));
    expect(await classifyPoi('buy milk', 'en')).toBeNull();
  });
});

// ─── inferPoiForQuickAdd (KAN-232) ─────────────────────────────────────────────

describe('inferPoiForQuickAdd', () => {
  // Independent of the dictionary so removing a term cannot remove its test.
  const examples: Record<string, [string, string]> = {
    viewpoint: ['Visit the viewpoint', 'Ir ao miradouro'],
    waterfall: ['Walk to the waterfall', 'Visitar a cascata'],
    river: ['Walk along the river', 'Passear junto ao rio'],
    mountain: ['Climb the mountain', 'Subir à montanha'],
    lake: ['Swim in the lake', 'Nadar no lago'],
    island: ['Explore the island', 'Visitar a ilha'],
    surf_spot: ['Go surfing', 'Fazer surf'],
    hot_spring: ['Visit the thermal baths', 'Ir às termas'],
    nature_preserve: ['Visit the nature reserve', 'Visitar a reserva natural'],
    plaza: ['Meet in the town square', 'Encontrar na praça'],
    bridge: ['Cross the bridge', 'Atravessar a ponte'],
    lighthouse: ['Visit the lighthouse', 'Visitar o farol'],
    marina: ['Meet at the marina', 'Ir à marina'],
    theatre: ['See a play', 'Ver uma peça de teatro'],
    music_venue: ['Go to the concert hall', 'Ir à sala de espetáculos'],
    amusement_park: ['Ride the roller coaster', 'Andar na montanha-russa'],
    aquarium: ['Visit the aquarium', 'Ir ao aquário'],
    art_gallery: ['Visit the art gallery', 'Visitar a galeria de arte'],
    beach: ['Go to the beach', 'Ir à praia'],
    botanical_garden: ['Visit the botanical garden', 'Visitar o jardim botânico'],
    bowling_alley: ['Go bowling', 'Jogar bowling'],
    brewery: ['Tour the brewery', 'Visitar a fábrica de cerveja'],
    campground: ['Find a campsite', 'Ir acampar'],
    casino: ['Go to the casino', 'Ir ao casino'],
    cemetery: ['Visit the cemetery', 'Ir ao cemitério'],
    church: ['Go to church', 'Ir à igreja'],
    community_center: ['Visit the community centre', 'Ir ao centro comunitário'],
    cultural_center: ['Visit the cultural centre', 'Ir ao centro cultural'],
    golf_course: ['Play golf', 'Jogar golfe'],
    hiking_area: ['Go hiking', 'Fazer um trilho'],
    historical_landmark: ['Visit the monument', 'Visitar o monumento'],
    heritage_landmark: ['Visit historic sites', 'Visitar locais históricos'],
    mosque: ['Visit the mosque', 'Visitar a mesquita'],
    museum: ['Go to a museum', 'Ir a um museu'],
    night_club: ['Go clubbing', 'Ir à discoteca'],
    rv_park: ['Find an RV park', 'Ir ao parque de autocaravanas'],
    spa: ['Go to a spa', 'Ir a um spa'],
    stadium: ['Visit the stadium', 'Ir ao estádio'],
    synagogue: ['Visit the synagogue', 'Visitar a sinagoga'],
    tennis_court: ['Play tennis', 'Jogar ténis'],
    tourist_attraction: ['Visit a tourist attraction', 'Visitar um ponto de interesse'],
    water_park: ['Go to a water park', 'Ir ao parque aquático'],
    winery: ['Tour the winery', 'Visitar a adega'],
    zoo: ['Go to the zoo', 'Ir ao jardim zoológico'],
    supermarket: ['Go to a supermarket', 'Ir ao supermercado'],
    mini_market: ['Stop at the mini-market', 'Passar no minimercado'],
    pharmacy: ['Pick up my prescription', 'Ir à farmácia'],
    atm: ['Withdraw cash', 'Ir ao multibanco'],
    cafe: ['Grab a coffee', 'Tomar um café'],
    restaurant: ['Go to a restaurant', 'Ir a um restaurante'],
    store: ['Go to a store', 'Ir a uma loja'],
    florist: ['Visit the florist', 'Ir à florista'],
    bakery: ['Go to the bakery', 'Ir à padaria'],
    ice_cream: ['Get ice cream', 'Comprar um gelado'],
    tea: ['Visit a tea room', 'Ir à casa de chá'],
    juice: ['Go to a juice bar', 'Ir à loja de sumos'],
    tattoo: ['Get a tattoo', 'Fazer uma tatuagem'],
    phone_repair: ['Fix my phone', 'Trocar o ecrã do telemóvel'],
    shoe_repair: ['Visit the cobbler', 'Ir ao sapateiro'],
    clothing_repair: ['Shorten trousers', 'Fazer bainhas'],
    locksmith: ['Find a locksmith', 'Duplicar chaves'],
    lottery: ['Buy a lottery ticket', 'Comprar uma raspadinha'],
    tobacco: ['Buy rolling tobacco', 'Ir à tabacaria'],
    luggage_storage: ['Find luggage storage', 'Guardar malas'],
    butcher: ['Go to the butcher', 'Ir ao talho'],
    fishmonger: ['Visit the fishmonger', 'Ir à peixaria'],
    laundry: ['Pick up dry cleaning', 'Ir à lavandaria'],
    veterinary_care: ['Visit the vet', 'Ir ao veterinário'],
    car_wash: ['Wash the car', 'Lavar o carro'],
    car_rental: ['Hire a car', 'Alugar carro'],
    movie_theater: ['Go to the cinema', 'Ir ao cinema'],
    yoga_studio: ['Find a yoga studio', 'Ir ao estúdio de ioga'],
    playground: ['Visit the playground', 'Ir ao parque infantil'],
    electric_vehicle_charging_station: ['Charge the car', 'Carregar o carro'],
    haircut: ['Get a haircut', 'Cortar o cabelo'],
    barber: ['Visit the barber', 'Aparar a barba'],
    hairdresser: ['Visit the hairdresser', 'Ir ao cabeleireiro'],
    nail_salon: ['Get gel nails', 'Fazer unhas de gel'],
    park: ['Walk in the park', 'Ir ao parque'],
    gym: ['Go to the gym', 'Ir ao ginásio'],
    bar: ['Meet at the bar', 'Ir ao bar'],
    library: ['Visit the library', 'Ir à biblioteca'],
    bank: ['Go to the bank', 'Ir ao banco'],
    gas: ['Fill up the tank', 'Atestar o carro'],
    post: ['Go to the post office', 'Ir aos correios'],
    clinic: ['Visit the clinic', 'Ir à clínica'],
    salon: ['Go to a beauty salon', 'Ir ao salão'],
    bus: ['Catch the bus', 'Apanhar o autocarro'],
    school: ['Pick up kids from school', 'Ir buscar à escola'],
    currency_exchange: ['Exchange currency', 'Ir à casa de câmbio'],
    money_transfer: ['Send money', 'Enviar remessa de dinheiro'],
    financial_service: ['Renew insurance', 'Renovar seguro'],
    motoring_services: ['Renew driving licence', 'Revalidar a carta de condução'],
    pet_sitting: ['Find a dog sitter', 'Procurar hotel para cães'],
    real_estate_agency: ['Meet the estate agent', 'Ir à agência imobiliária'],
  };

  it.each(POI_CATALOG)('suggests $type in English and Portuguese offline', async ({ type }) => {
    expect(examples[type]).toBeDefined();
    for (const title of examples[type]) {
      expect([title, await inferPoiForQuickAdd(title)]).toEqual([title, type]);
    }
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('keeps static POI inference targets covered by the suggestion dictionary', () => {
    expect(getUnsuggestedPoiInferenceTypes()).toEqual([]);
  });

  it('returns the rule match without calling the LLM classifier', async () => {
    expect(await inferPoiForQuickAdd('pick up prescription')).toBe('pharmacy');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('matches a pt-PT keyword when the EN dictionary misses', async () => {
    expect(await inferPoiForQuickAdd('ir à farmácia')).toBe('pharmacy');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('routes book-buying phrasing through store without calling the LLM classifier', async () => {
    expect(await inferPoiForQuickAdd('buy a book')).toBe('store');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('routes pt-PT book-buying phrasing through store without calling the LLM classifier', async () => {
    expect(await inferPoiForQuickAdd('comprar um livro')).toBe('store');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('recognises a named destination outside the carousel', async () => {
    expect(await inferPoiForQuickAdd('visit the museum')).toBe('museum');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('uses the built-in cafe for generic coffee phrasing without calling the LLM classifier', async () => {
    expect(await inferPoiForQuickAdd('go out for coffee')).toBe('cafe');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('uses the new quick POI dictionary entries without calling the LLM classifier', async () => {
    expect(await inferPoiForQuickAdd('buy bread')).toBe('bakery');
    expect(await inferPoiForQuickAdd('buy flowers')).toBe('florist');
    expect(await inferPoiForQuickAdd('meet for cocktails')).toEqual(['bar', 'restaurant']);
    expect(await inferPoiForQuickAdd('comprar flores')).toBe('florist');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('keeps restaurant food intent on the broad restaurant type', async () => {
    expect(await inferPoiForQuickAdd('ir comer sushi')).toBe('restaurant');
    expect(await inferPoiForQuickAdd('go out to sushi')).toBe('restaurant');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('keeps store subtype intent on the broad store type', async () => {
    expect(await inferPoiForQuickAdd('comprar ténis')).toBe('store');
    expect(await inferPoiForQuickAdd('comprar uns ténis')).toBe('store');
    expect(await inferPoiForQuickAdd('buy a t-shirt')).toBe('store');
    expect(await inferPoiForQuickAdd('Buy a new shirt')).toBe('store');
    expect(await inferPoiForQuickAdd('comprar carregador')).toBe('store');
    expect(await inferPoiForQuickAdd('buy computer parts')).toBe('store');
    expect(await inferPoiForQuickAdd('buy furniture')).toBe('store');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it.each(['Go to the nearest FNAC', 'Find a FNAC'])(
    'uses a recognised Store brand for %s without calling the LLM classifier',
    async title => {
      expect(await inferPoiForQuickAdd(title)).toBe('store');
      expect(mockLoad).not.toHaveBeenCalled();
    },
  );

  it.each(['buy a mango', 'comprar diesel', 'levantar nos correios'])(
    'does not infer Store from ambiguous brand wording in %s',
    async title => {
      expect(await inferPoiForQuickAdd(title)).not.toBe('store');
    },
  );

  it('does not force ambiguous food shopping or preparation phrases to restaurant', async () => {
    await expect(inferPoiForQuickAdd('buy pasta')).resolves.not.toBe('restaurant');
    await expect(inferPoiForQuickAdd('buy meat')).resolves.not.toBe('restaurant');
    await expect(inferPoiForQuickAdd('make salad')).resolves.not.toBe('restaurant');
  });

  it('maps coffee roastery to cafe — a deliberately trimmed microtype, not its own catalog entry', async () => {
    expect(await inferPoiForQuickAdd('go to a coffee roastery')).toBe('cafe');
    expect(mockLoad).not.toHaveBeenCalled();
  });

  it('falls back to the LLM classifier when no rule matches', async () => {
    mockRunSync.mockReturnValue([probs(idxOf('gym'), 0.9)]);
    expect(await inferPoiForQuickAdd('leg day')).toBe('gym');
    expect(mockLoad).toHaveBeenCalled();
  });

  it('returns null when neither the rules nor the LLM match', async () => {
    mockRunSync.mockReturnValue([probs(idxOf('none'), 0.95)]);
    expect(await inferPoiForQuickAdd('call mom')).toBeNull();
  });

  // KAN-475: haircut has no carousel tile, but its guess must still reach both
  // task surfaces, or the Barbershop / Hairdresser pills never appear.
  it.each([
    ['get a haircut', 'haircut'],
    ['cortar o cabelo', 'haircut'],
    ['barbearia', 'barber'],
    ['cabeleireiro', 'hairdresser'],
  ])('lets the haircut family through for %s', async (title, expected) => {
    expect(await inferPoiForQuickAdd(title)).toBe(expected);
  });

  // KAN-476: no carousel tile either, but a title that names it gets the guess.
  // The real guess, not a stub: the sheet tests stub it, which hid the guard.
  it.each([
    'Need to duplicate keys',
    'Find a locksmith',
    'Get a spare key cut',
    'Fazer cópia das chaves',
    'Trocar a fechadura',
  ])('guesses the locksmith for %s', async title => {
    expect(await inferPoiForQuickAdd(title)).toBe('locksmith');
  });

  it.each([
    'Renew driving licence',
    'Roadside assistance',
    'Renovar carta de condução',
    'Documentos de viagem',
  ])('guesses motoring services for %s', async title => {
    expect(await inferPoiForQuickAdd(title)).toBe('motoring_services');
  });

  it.each([
    'Leave my dog before shopping',
    'Deixar o cão antes das compras',
  ])('guesses pet sitting for %s', async title => {
    expect(await inferPoiForQuickAdd(title)).toBe('pet_sitting');
  });

  // KAN-511.
  it.each([
    'Visit the estate agent',
    'Falar com a imobiliária',
  ])('guesses the estate agency for %s', async title => {
    expect(await inferPoiForQuickAdd(title)).toBe('real_estate_agency');
  });

  // The named vet takes precedence over pet sitting, even without a carousel tile.
  it.each([
    'Deixar o cão no veterinário',
    'Deixar o meu gato na veterinária',
  ])('does not guess pet sitting for %s in pt-PT', async title => {
    setCopyLanguage('pt-PT');
    try {
      expect(searchPlaceTypesLocal(title)[0]?.type).toBe('veterinary_care');
      expect(await inferPoiForQuickAdd(title)).toBe('veterinary_care');
    } finally {
      setCopyLanguage('en');
    }
  });

  it('uses a learned type when it is in the quick-actionable list', async () => {
    registerLearnedKeyword('foobar', 'bakery', 'en');
    registerLearnedKeyword('foobar', 'pharmacy', 'pt-PT');

    expect(await inferPoiForQuickAdd('foobar')).toBe('bakery');
    expect(mockLoad).not.toHaveBeenCalled();
  });
});

// ─── learn-back ───────────────────────────────────────────────────────────────

describe('learn-back', () => {
  it('registers the title into the dictionary learned layer', async () => {
    expect(inferPoiFromRules('refill amoxicillin 500mg', 'en')).toBeNull();
    await learnPoiKeyword('uid-1', 'Refill amoxicillin 500mg', 'pharmacy', 'en', 'llm');
    expect(inferPoiFromRules('refill amoxicillin 500mg', 'en')).toBe('pharmacy');
  });

  it('persists an LLM classification with source "llm"', async () => {
    await learnFromClassification('uid-1', 'Buy guarana', 'supermarket', 'en');
    expect(mockPersist).toHaveBeenCalledWith('uid-1', {
      keyword: 'Buy guarana', poi: 'supermarket', lang: 'en', source: 'llm',
    });
  });

  it('persists a user edit with source "user"', async () => {
    await learnFromUserEdit('uid-1', 'Levar o carro a oficina', 'store', 'pt-PT');
    expect(mockPersist).toHaveBeenCalledWith('uid-1', {
      keyword: 'Levar o carro a oficina', poi: 'store', lang: 'pt-PT', source: 'user',
    });
  });

  it('still registers in-memory when persistence fails', async () => {
    mockPersist.mockRejectedValueOnce(new Error('offline'));
    await expect(
      learnPoiKeyword('uid-1', 'Walk the dog at the dog park', 'park', 'en', 'user'),
    ).resolves.toBeUndefined();
    expect(inferPoiFromRules('walk the dog at the dog park', 'en')).toBe('park');
  });
});

it.each(['Buy sunscreen', 'Comprar protetor solar'])('offers every place for %s without classifying', async title => {
  expect(await inferPoiForQuickAdd(title)).toEqual(['pharmacy', 'supermarket']);
  expect(mockRunSync).not.toHaveBeenCalled();
});

it('drops learned destinations on account changes and ignores stale edits', async () => {
  await learnFromUserEdit('uid-1', 'annual outing', 'museum', 'en');
  expect(await inferPoiForQuickAdd('annual outing')).toBe('museum');
  setLearnedKeywordOwner('uid-2');
  await learnFromUserEdit('uid-1', 'annual outing', 'museum', 'en');
  expect(mockPersist).toHaveBeenCalledTimes(1);
  expect(await inferPoiForQuickAdd('annual outing')).toBeNull();
  expect(await inferPoiForQuickAdd('go to a museum')).toBe('museum');
});

it('distinguishes a name from a grocery purchase', async () => {
  expect(await inferPoiForQuickAdd('Call Honey')).toBeNull();
  expect(await inferPoiForQuickAdd('buy honey')).toEqual(['supermarket', 'mini_market']);
});

it.each([
  ['eat minced meat at a restaurant', 'buy minced meat'],
  ['comer carne picada no restaurante', 'comprar carne picada'],
  ['eat minced meat', 'buy minced meat for dinner'],
  ['comer carne picada', 'comprar carne picada para o jantar'],
])('respects explicit dining intent in %s', async (meal, shopping) => {
  expect(await inferPoiForQuickAdd(meal)).toBe('restaurant');
  expect(await inferPoiForQuickAdd(shopping)).toEqual(['butcher', 'supermarket']);
});

it('distinguishes shopping for shoes from playing tennis', async () => {
  expect(await inferPoiForQuickAdd('buy tennis shoes')).toBe('store');
  expect(await inferPoiForQuickAdd('play tennis')).toBe('tennis_court');
});
