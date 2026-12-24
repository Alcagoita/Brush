/**
 * src/services/poiInference.ts — KAN-195
 *
 * Rule-based POI inference: map a task title to a set of place types using an on-device,
 * offline keyword dictionary. This is the FIRST pass of POI inference on
 * imported tasks (wired into the import flow in KAN-197). No AI, no network —
 * the on-device LLM fallback for titles this misses lands in KAN-196.
 *
 * Output is a single type, an array of alternatives
 * or `null`. `null` is a valid, expected result:
 * when no keyword matches we do NOT guess, and the caller simply leaves
 * `task.poi` unset.
 *
 * ── Self-growing dictionary ───────────────────────────────────────────────
 * The dictionary has two layers:
 *   - SEED_DICTIONARY — hand-curated, checked in, never mutated at runtime.
 *   - learned layer   — keyword→POI pairs appended at runtime by the on-device
 *                       LLM (KAN-196) and user POI edits (KAN-197).
 * Lookups consult the learned layer first, then the seed. This file owns the
 * in-memory structure only; durable persistence (local + Firestore) is wired
 * in KAN-196.
 *
 * A third layer once derived keywords from custom categories' place types.
 * Categories no longer carry one (KAN-371), so it is gone.
 *
 * ── Adding a language ─────────────────────────────────────────────────────
 * Add a new `SupportedLang` literal and a matching entry in SEED_DICTIONARY.
 * Nothing else changes — matching is fully data-driven.
 */

import type { PoiType } from '../types';

/** Languages the dictionary currently ships keywords for. */
export type SupportedLang = 'en' | 'pt-PT';

/** Fallback language when a caller does not specify one. */
export const DEFAULT_LANG: SupportedLang = 'en';

/** Narrows an arbitrary value (e.g. a Firestore doc field) to SupportedLang — registerLearnedKeyword indexes `learned[lang]` directly, so an unsupported value would throw rather than silently no-op. */
export function isSupportedLang(value: unknown): value is SupportedLang {
  return value === 'en' || value === 'pt-PT';
}

/**
 * What a keyword can resolve to: one of the built-in `PoiType`s, or — for
 * dynamically registered custom categories — any Google Places type string
 * (e.g. "bakery", "stadium"). The `string & {}` keeps `PoiType` autocomplete
 * while still accepting arbitrary place types.
 */
export type PoiResolution = PoiType | (string & {});

/** keyword (human-readable, may contain accents) → POI/Places type. */
type KeywordMap = Record<string, PoiResolution[]>;
export type PoiMatch = PoiResolution | PoiResolution[];

// ─── Seed dictionary ──────────────────────────────────────────────────────────
//
// Keys are written naturally (accents, casing) for readability; they are
// normalized (accent-folded, lowercased, de-punctuated) before matching, so
// "Café" here matches a title containing "cafe" and vice-versa. Multi-word
// keys ("pastel de nata") are supported and matched as a whole phrase.

const SEED_DICTIONARY: Record<SupportedLang, KeywordMap> = {
  en: {
    sunscreen: ['pharmacy', 'supermarket'],
    'viewpoint': ['viewpoint'], 'lookout': ['viewpoint'], 'scenic lookout': ['viewpoint'],
    'waterfall': ['waterfall'], 'river': ['river'], 'riverside': ['river'],
    'mountain': ['mountain'], 'peak': ['mountain'], 'summit': ['mountain'],
    'lake': ['lake'], 'lagoon': ['lake'], 'island': ['island'],
    'surf': ['surf_spot'], 'surf spot': ['surf_spot'], 'surfing': ['surf_spot'],
    'hot spring': ['hot_spring'], 'thermal spring': ['hot_spring'], 'nature reserve': ['nature_preserve'],
    'nature preserve': ['nature_preserve'], 'protected area': ['nature_preserve'], 'plaza': ['plaza'],
    'square': ['plaza'], 'town square': ['plaza'], 'bridge': ['bridge'],
    'lighthouse': ['lighthouse'], 'marina': ['marina'], 'harbour': ['marina'],
    'harbor': ['marina'], 'theatre': ['theatre'], 'theater': ['theatre'],
    'music venue': ['music_venue'], 'concert hall': ['music_venue'], 'live music': ['music_venue'],
    // KAN-408 — Nature and Landmarks.
    'amusement park': ['amusement_park'], 'theme park': ['amusement_park'], 'aquarium': ['aquarium'],
    'art gallery': ['art_gallery'], 'gallery': ['art_gallery'], 'beach': ['beach'],
    'botanical garden': ['botanical_garden'], 'bowling': ['bowling_alley'], 'brewery': ['brewery'],
    'campsite': ['campground'], 'campground': ['campground'], 'camping': ['campground'],
    'casino': ['casino'], 'cemetery': ['cemetery'], 'church': ['church'],
    'chapel': ['church'], 'community centre': ['community_center'], 'community center': ['community_center'],
    'cultural centre': ['cultural_center'], 'arts centre': ['cultural_center'], 'golf': ['golf_course'],
    'hiking': ['hiking_area'], 'trail': ['hiking_area'], 'hiking area': ['hiking_area'],
    'landmark': ['historical_landmark'], 'historic site': ['heritage_landmark'], 'monument': ['historical_landmark'],
    'mosque': ['mosque'], 'museum': ['museum'], 'night club': ['night_club'],
    'nightclub': ['night_club'], 'club': ['night_club'], 'rv park': ['rv_park'],
    'motorhome': ['rv_park'], 'spa': ['spa'], 'stadium': ['stadium'],
    'synagogue': ['synagogue'], 'tennis': ['tennis_court'], 'tennis court': ['tennis_court'],
    'attraction': ['tourist_attraction'], 'tourist attraction': ['tourist_attraction'], 'water park': ['water_park'],
    'winery': ['winery'], 'wine estate': ['winery'], 'zoo': ['zoo'],
    // ── atm ──
    atm: ['atm'], cash: ['atm'], withdraw: ['atm'], withdrawal: ['atm'], 'cash machine': ['atm'],
    // ── cafe ──
    coffee: ['cafe'], latte: ['cafe'], espresso: ['cafe'], cappuccino: ['cafe'],
    cafe: ['cafe'], tea: ['cafe'], 'flat white': ['cafe'],
    // ── supermarket ──
    groceries: ['supermarket'], grocery: ['supermarket'], supermarket: ['supermarket'],
    market: ['supermarket'], 'food shopping': ['supermarket'],
    'mini market': ['mini_market'], 'convenience store': ['mini_market'],
    bread: ['bakery', 'supermarket', 'mini_market'], milk: ['supermarket', 'mini_market'], eggs: ['supermarket', 'mini_market'],
    butter: ['supermarket', 'mini_market'], vegetables: ['supermarket'], veggies: ['supermarket'],
    fruit: ['supermarket'],
    // ── bakery ──
    bakery: ['bakery'], 'buy bread': ['bakery'], 'pick up bread': ['bakery'],
    'bread shop': ['bakery'], pastry: ['bakery'], croissant: ['bakery'],
    // ── ice cream ──
    'ice cream': ['ice_cream'], icecream: ['ice_cream'], gelato: ['ice_cream'],
    sorbet: ['ice_cream'], 'ice lolly': ['ice_cream'],
    // ── tea ──
    'tea room': ['tea'], 'tea house': ['tea'], 'bubble tea': ['tea'],
    'loose leaf tea': ['tea'],
    // ── juice ──
    'juice bar': ['juice'], smoothie: ['juice', 'cafe'], 'fresh juice': ['juice'],
    // ── tattoo ──
    tattoo: ['tattoo'], 'tattoo studio': ['tattoo'], 'get inked': ['tattoo'],
    piercing: ['tattoo'],
    // ── repairs (KAN-411) ──
    // Deliberately no vehicle repair: a broken car is searched for
    // directly, never stumbled upon.
    'phone repair': ['phone_repair'], 'fix my phone': ['phone_repair'],
    'screen repair': ['phone_repair'], 'cracked screen': ['phone_repair'],
    'repair my phone': ['phone_repair'],
    'shoe repair': ['shoe_repair'], cobbler: ['shoe_repair'],
    'reheel': ['shoe_repair'], 'resole': ['shoe_repair'],
    alterations: ['clothing_repair'], 'clothing repair': ['clothing_repair'],
    'take up trousers': ['clothing_repair'], 'hem trousers': ['clothing_repair'],
    seamstress: ['clothing_repair'],
    // ── locksmith (KAN-476) ──
    locksmith: ['locksmith'], 'key cutting': ['locksmith'], 'cut a key': ['locksmith'],
    'cut keys': ['locksmith'], 'spare key': ['locksmith'], 'copy a key': ['locksmith'],
    'duplicate key': ['locksmith'], 'change the lock': ['locksmith'], 'new lock': ['locksmith'],
    'duplicate keys': ['locksmith'], 'copy keys': ['locksmith'], 'spare keys': ['locksmith'],
    'keys cut': ['locksmith'], 'key cut': ['locksmith'], 'change the locks': ['locksmith'],
    // ── lottery ──
    lottery: ['lottery'], 'lottery ticket': ['lottery'], euromillions: ['lottery'],
    'scratch card': ['lottery'],
    tobacco: ['tobacco'], cigarette: ['tobacco'], cigarettes: ['tobacco'],
    'buy cigarettes': ['tobacco'], vape: ['tobacco'], vaping: ['tobacco'],
    'luggage storage': ['luggage_storage'], 'store luggage': ['luggage_storage'],
    // ── KAN-412 ──
    butcher: ['butcher'], 'butchers': ['butcher'], meat: ['butcher'],
    'buy meat': ['butcher'], steak: ['butcher'],
    fishmonger: ['fishmonger'], 'fish shop': ['fishmonger'], 'buy fish': ['fishmonger'],
    laundry: ['laundry'], launderette: ['laundry'], laundrette: ['laundry'],
    'dry cleaning': ['laundry'], 'dry cleaner': ['laundry'], 'wash clothes': ['laundry'],
    vet: ['veterinary_care'], vets: ['veterinary_care'], veterinary: ['veterinary_care'],
    veterinarian: ['veterinary_care'],
    'car wash': ['car_wash'], 'wash the car': ['car_wash'],
    'car rental': ['car_rental'], 'rent a car': ['car_rental'], 'hire car': ['car_rental'],
    cinema: ['movie_theater'], 'movie theater': ['movie_theater'],
    'movie theatre': ['movie_theater'], 'see a film': ['movie_theater'],
    yoga: ['yoga_studio'], 'yoga studio': ['yoga_studio'], pilates: ['yoga_studio'],
    playground: ['playground'], 'play park': ['playground'],
    'charging station': ['electric_vehicle_charging_station'],
    'charge the car': ['electric_vehicle_charging_station'],
    'ev charging': ['electric_vehicle_charging_station'],
    // ── pharmacy ──
    pharmacy: ['pharmacy'], drugstore: ['pharmacy'], prescription: ['pharmacy'],
    meds: ['pharmacy'], medicine: ['pharmacy'], medication: ['pharmacy'],
    pills: ['pharmacy'], vitamins: ['pharmacy'],
    // ── gas ──
    gas: ['gas'], 'gas station': ['gas'], fuel: ['gas'], petrol: ['gas'],
    diesel: ['gas'], 'fill up': ['gas'], 'fill the tank': ['gas'],
    // ── gym ──
    gym: ['gym'], workout: ['gym'], 'work out': ['gym'], exercise: ['gym'],
    fitness: ['gym'], training: ['gym'],
    // ── bank ──
    bank: ['bank'], deposit: ['bank'], 'bank branch': ['bank'], cheque: ['bank'],
    // ── financial services ──
    'currency exchange': ['currency_exchange'], 'bureau de change': ['currency_exchange'],
    'exchange money': ['currency_exchange'],
    'money transfer': ['money_transfer'], 'send money': ['money_transfer'], remittance: ['money_transfer'],
    'western union': ['money_transfer'], moneygram: ['money_transfer'],
    'financial service': ['financial_service'], credit: ['financial_service'], insurance: ['financial_service'],
    leasing: ['financial_service'], factoring: ['financial_service'],
    // ── motoring services (KAN-502) ──
    // Car insurance stays financial_service (KAN-500); ACP carries both.
    'driving licence': ['motoring_services'], 'driving license': ['motoring_services'],
    "driver's licence": ['motoring_services'], "driver's license": ['motoring_services'],
    'renew driving licence': ['motoring_services'], 'renew my driving licence': ['motoring_services'],
    'international driving permit': ['motoring_services'], 'international driving licence': ['motoring_services'],
    'international driving license': ['motoring_services'],
    'travel documents': ['motoring_services'], 'travel document': ['motoring_services'],
    'roadside assistance': ['motoring_services'], 'breakdown cover': ['motoring_services'],
    'motoring club': ['motoring_services'], 'automobile club': ['motoring_services'],
    acp: ['motoring_services'],
    // KAN-510. Buying for a pet is the pet shop's errand, not pet sitting.
    'pet food': ['store'], 'dog food': ['store'], 'cat food': ['store'],
    // ── estate agency (KAN-511) ──
    // No bare `agency` (travel agencies) and no bare `ERA`. Insuring a
    // property is insurance: longer than `real estate`, so it wins.
    'real estate insurance': ['financial_service'],
    'estate agent': ['real_estate_agency'], 'estate agents': ['real_estate_agency'],
    'estate agency': ['real_estate_agency'], 'real estate': ['real_estate_agency'],
    'real estate agent': ['real_estate_agency'], 'real estate agency': ['real_estate_agency'],
    realtor: ['real_estate_agency'], 'century 21': ['real_estate_agency'], century21: ['real_estate_agency'],
    remax: ['real_estate_agency'], 're max': ['real_estate_agency'], 'era estate agency': ['real_estate_agency'],
    // ── pet sitting (KAN-510) ──
    // Phrases about leaving a pet, never a bare `pet` or `dog`: those belong
    // to the pet shop and the vet.
    'pet sitting': ['pet_sitting'], 'pet sitter': ['pet_sitting'], 'dog sitting': ['pet_sitting'],
    'dog sitter': ['pet_sitting'], 'dog daycare': ['pet_sitting'], 'dog day care': ['pet_sitting'],
    'doggy daycare': ['pet_sitting'], 'pet daycare': ['pet_sitting'], 'pet hotel': ['pet_sitting'],
    'dog hotel': ['pet_sitting'], 'cat hotel': ['pet_sitting'], 'dog boarding': ['pet_sitting'],
    'pet boarding': ['pet_sitting'], kennel: ['pet_sitting'], kennels: ['pet_sitting'],
    'leave my dog': ['pet_sitting'], 'leave the dog': ['pet_sitting'], 'leave my cat': ['pet_sitting'],
    'leave the cat': ['pet_sitting'], 'leave my pet': ['pet_sitting'], 'leave the pet': ['pet_sitting'],
    // ── restaurant ──
    restaurant: ['restaurant'], lunch: ['restaurant'], dinner: ['restaurant'],
    'eat out': ['restaurant'], 'dine out': ['restaurant'], reservation: ['restaurant'],
    // ── bar ──
    bar: ['bar'], pub: ['bar'], drinks: ['bar'], cocktail: ['bar'], cocktails: ['bar', 'restaurant'],
    // ── park ──
    // `playground` resolves to the playground type (KAN-412), not here: a
    // task saying "playground" wants the swings, not any green space.
    park: ['park'], walk: ['park'], picnic: ['park'],
    // ── library ──
    library: ['library'], 'return book': ['library'], 'borrow book': ['library'],
    'library book': ['library'],
    // ── post ──
    'post office': ['post'], mail: ['post'], parcel: ['post'], package: ['post'],
    stamp: ['post'], stamps: ['post'], 'ship package': ['post'],
    // ── store ──
    store: ['store'], shop: ['store'], mall: ['store'], 'shopping mall': ['store'],
    'book store': ['store'], bookstore: ['store'], bookshop: ['store'],
    'buy book': ['store'], 'buy a book': ['store'], 'purchase a book': ['store'],
    // ── florist ──
    florist: ['florist'], flower: ['florist'], flowers: ['florist'], bouquet: ['florist'],
    'buy flowers': ['florist'],
    // ── clinic ──
    clinic: ['clinic'], doctor: ['clinic'], 'doctor appointment': ['clinic'],
    checkup: ['clinic'], dentist: ['clinic'], 'medical appointment': ['clinic'],
    // ── salon ──
    // KAN-401: four errands, not one. A haircut is not a manicure.
    salon: ['salon'], 'beauty salon': ['salon'],
    // KAN-475: a haircut does not say whose hair, so it searches both kinds
    // of place; only a word that names the place picks one.
    hairdresser: ['hairdresser'], haircut: ['haircut'], 'hair cut': ['haircut'],
    'hair appointment': ['haircut'], 'cut my hair': ['haircut'],
    barber: ['barber'], barbershop: ['barber'], 'barber shop': ['barber'],
    nails: ['nail_salon'], 'nail salon': ['nail_salon'],
    manicure: ['nail_salon'], pedicure: ['nail_salon'],
    // ── bus ──
    bus: ['bus'], 'bus stop': ['bus'], 'bus station': ['bus'], 'catch the bus': ['bus'],
    // ── school ──
    school: ['school'], class: ['school'], 'pick up kids': ['school'],
    'parent meeting': ['school'], 'drop off kids': ['school'],
    // Everyday items and errands (KAN-608).
    'observation deck': ['viewpoint'],
    'riverbank': ['river'],
    'mountaintop': ['mountain'],
    'lakeside': ['lake'],
    'islet': ['island'],
    'thermal baths': ['hot_spring'],
    'wildlife reserve': ['nature_preserve'],
    'footbridge': ['bridge'],
    'boat mooring': ['marina'],
    'see a play': ['theatre'],
    'concert tickets': ['music_venue'],
    'roller coaster': ['amusement_park'],
    'oceanarium': ['aquarium'],
    'seaside': ['beach'],
    'botanical gardens': ['botanical_garden'],
    'brewhouse': ['brewery'],
    'tent pitch': ['campground'],
    'gravestone': ['cemetery'],
    'sunday mass': ['church'],
    'community hall': ['community_center'],
    'cultural center': ['cultural_center'],
    'tee time': ['golf_course'],
    'go for a hike': ['hiking_area'],
    'landmarks': ['historical_landmark'],
    'historic sites': ['heritage_landmark'],
    'archaeological site': ['heritage_landmark'],
    'castle': ['heritage_landmark'],
    'clubbing': ['night_club'],
    'campervan pitch': ['rv_park'],
    'tourist sights': ['tourist_attraction'],
    'water slides': ['water_park'],
    'vineyard tour': ['winery'],
    'rice': ['supermarket', 'mini_market'],
    'spaghetti': ['supermarket', 'mini_market'],
    'flour': ['supermarket', 'mini_market'],
    'oats': ['supermarket', 'mini_market'],
    'cereal': ['supermarket', 'mini_market'],
    'breadsticks': ['supermarket', 'mini_market'],
    'crackers': ['supermarket', 'mini_market'],
    'sugar': ['supermarket', 'mini_market'],
    'salt': ['supermarket', 'mini_market'],
    'olive oil': ['supermarket', 'mini_market'],
    'vinegar': ['supermarket', 'mini_market'],
    'pepper': ['supermarket', 'mini_market'],
    'tinned tuna': ['supermarket', 'mini_market'],
    'tinned tomatoes': ['supermarket', 'mini_market'],
    'chickpeas': ['supermarket', 'mini_market'],
    'beans': ['supermarket', 'mini_market'],
    'lentils': ['supermarket', 'mini_market'],
    'potatoes': ['supermarket', 'mini_market'],
    'onions': ['supermarket', 'mini_market'],
    'garlic': ['supermarket', 'mini_market'],
    'carrots': ['supermarket', 'mini_market'],
    'lettuce': ['supermarket', 'mini_market'],
    'tomatoes': ['supermarket', 'mini_market'],
    'bananas': ['supermarket', 'mini_market'],
    'apples': ['supermarket', 'mini_market'],
    'oranges': ['supermarket', 'mini_market'],
    'lemons': ['supermarket', 'mini_market'],
    'cheese': ['supermarket', 'mini_market'],
    'yoghurt': ['supermarket', 'mini_market'],
    'strawberry jam': ['supermarket', 'mini_market'],
    'buy honey': ['supermarket', 'mini_market'],
    'biscuits': ['supermarket', 'mini_market'],
    'chocolate': ['supermarket', 'mini_market'],
    'bottled water': ['supermarket', 'mini_market'],
    'ground coffee': ['supermarket', 'mini_market'],
    'tea bags': ['supermarket', 'mini_market'],
    'fruit juice': ['supermarket', 'mini_market'],
    'crisps': ['supermarket', 'mini_market'],
    'toilet paper': ['supermarket', 'mini_market'],
    'kitchen roll': ['supermarket', 'mini_market'],
    'bin bags': ['supermarket', 'mini_market'],
    'washing up liquid': ['supermarket', 'mini_market'],
    'laundry detergent': ['supermarket', 'mini_market'],
    'bleach': ['supermarket', 'mini_market'],
    'cling film': ['supermarket', 'mini_market'],
    'aluminium foil': ['supermarket', 'mini_market'],
    'dish sponges': ['supermarket', 'mini_market'],
    'toothpaste': ['supermarket', 'pharmacy'],
    'toothbrush': ['supermarket', 'pharmacy'],
    'dental floss': ['supermarket', 'pharmacy'],
    'shampoo': ['supermarket', 'pharmacy'],
    'shower gel': ['supermarket', 'pharmacy'],
    'deodorant': ['supermarket', 'pharmacy'],
    'sanitary pads': ['supermarket', 'pharmacy'],
    'tampons': ['supermarket', 'pharmacy'],
    'nappies': ['supermarket', 'pharmacy'],
    'baby wipes': ['supermarket', 'pharmacy'],
    'baby formula': ['supermarket', 'pharmacy'],
    'lip balm': ['supermarket', 'pharmacy'],
    'hand cream': ['supermarket', 'pharmacy'],
    'contact lens solution': ['supermarket', 'pharmacy'],
    'condoms': ['supermarket', 'pharmacy'],
    'antihistamine': ['pharmacy'],
    'cough syrup': ['pharmacy'],
    'nasal spray': ['pharmacy'],
    'eye drops': ['pharmacy'],
    'antacid': ['pharmacy'],
    'painkillers': ['pharmacy'],
    'antibiotics': ['pharmacy'],
    'inhaler': ['pharmacy'],
    'cashpoint': ['atm'],
    'croissants': ['cafe', 'bakery', 'supermarket'],
    'custard tarts': ['cafe', 'bakery', 'supermarket'],
    'lunch special': ['restaurant', 'cafe'],
    'menu of the day': ['restaurant', 'cafe'],
    'cut flowers': ['florist', 'supermarket'],
    'bread rolls': ['bakery', 'supermarket', 'mini_market'],
    'baguette': ['bakery', 'supermarket', 'mini_market'],
    'afternoon tea': ['tea', 'cafe'],
    'herbal tea': ['tea', 'cafe'],
    'freshly squeezed juice': ['juice', 'cafe'],
    'replace phone screen': ['phone_repair'],
    'phone battery replacement': ['phone_repair'],
    'fix heels': ['shoe_repair'],
    'shorten trousers': ['clothing_repair'],
    'replace trouser zip': ['clothing_repair'],
    'spare house key': ['locksmith'],
    'change locks': ['locksmith'],
    'rolling papers': ['tobacco'],
    'left luggage': ['luggage_storage'],
    'luggage locker': ['luggage_storage'],
    'minced meat': ['butcher', 'supermarket'],
    'chicken breast': ['butcher', 'supermarket'],
    'pork chops': ['butcher', 'supermarket'],
    'sausages': ['butcher', 'supermarket'],
    'beef steaks': ['butcher', 'supermarket'],
    'fresh fish': ['fishmonger', 'supermarket'],
    'salmon fillets': ['fishmonger', 'supermarket'],
    'prawns': ['fishmonger', 'supermarket'],
    'sardines': ['fishmonger', 'supermarket'],
    'fresh cod': ['fishmonger', 'supermarket'],
    'wash duvet': ['laundry'],
    'pet vaccination': ['veterinary_care'],
    'neuter cat': ['veterinary_care'],
    'car valet': ['car_wash'],
    'hire a car': ['car_rental'],
    'return rental car': ['car_rental'],
    'film screening': ['movie_theater'],
    'movie tickets': ['movie_theater'],
    'yoga class': ['yoga_studio', 'gym'],
    'climbing frame': ['playground'],
    'play area for kids': ['playground'],
    'EV charger': ['electric_vehicle_charging_station'],
    'hair trim': ['haircut'],
    'beard trim': ['barber'],
    'hot towel shave': ['barber'],
    'hair dye appointment': ['hairdresser'],
    'blow dry': ['hairdresser'],
    'public garden': ['park'],
    'spin class': ['gym'],
    'draught beer': ['bar', 'restaurant'],
    'borrow a book': ['library'],
    'current account': ['bank'],
    'blood test': ['clinic'],
    'eyebrow threading': ['salon'],
    'waxing appointment': ['salon'],
    'coach station': ['bus'],
    'parent teacher meeting': ['school'],
    'exchange currency': ['currency_exchange'],
    'foreign exchange bureau': ['currency_exchange'],
    'motoring services': ['motoring_services'],
    'breakdown assistance': ['motoring_services'],
    'renew driving permit': ['motoring_services'],
    'cat sitter': ['pet_sitting'],
    'letting agency': ['real_estate_agency'],
  },
  'pt-PT': {
    'protetor solar': ['pharmacy', 'supermarket'],
    'miradouro': ['viewpoint'], 'vista': ['viewpoint'], 'panoramica': ['viewpoint'],
    'cascata': ['waterfall'], 'queda de agua': ['waterfall'], 'rio': ['river'],
    'junto ao rio': ['river'], 'margem do rio': ['river'], 'montanha': ['mountain'], 'serra': ['mountain'],
    'pico': ['mountain'], 'lago': ['lake'], 'lagoa': ['lake'],
    'albufeira': ['lake'], 'ilha': ['island'], 'ilheu': ['island'],
    'surf': ['surf_spot'], 'praia de surf': ['surf_spot'], 'onda': ['surf_spot'],
    'aguas termais': ['hot_spring'], 'nascente termal': ['hot_spring'], 'area protegida': ['nature_preserve'],
    'parque natural': ['nature_preserve'], 'praca': ['plaza'], 'largo': ['plaza'],
    'rossio': ['plaza'], 'ponte': ['bridge'], 'farol': ['lighthouse'],
    'marina': ['marina'], 'porto de recreio': ['marina'], 'doca': ['marina'],
    'teatro': ['theatre'], 'sala de espetaculos': ['music_venue'], 'casa da musica': ['music_venue'],
    'auditorio': ['music_venue'],
    // KAN-408 — Nature and Landmarks.
    'parque de diversoes': ['amusement_park'], 'feira popular': ['amusement_park'], 'aquario': ['aquarium'],
    'oceanario': ['aquarium'], 'galeria de arte': ['art_gallery'], 'galeria': ['art_gallery'],
    'praia': ['beach'], 'jardim botanico': ['botanical_garden'], 'estufa fria': ['botanical_garden'],
    'bowling': ['bowling_alley'], 'cervejaria artesanal': ['brewery'], 'fabrica de cerveja': ['brewery'],
    'parque de campismo': ['campground'], 'campismo': ['campground'], 'casino': ['casino'],
    'cemiterio': ['cemetery'], 'igreja': ['church'], 'capela': ['church'],
    'se catedral': ['church'], 'mosteiro': ['church'], 'centro comunitario': ['community_center'],
    'junta de freguesia': ['community_center'], 'centro cultural': ['cultural_center'], 'casa da cultura': ['cultural_center'],
    'golfe': ['golf_course'], 'campo de golfe': ['golf_course'], 'percurso pedestre': ['hiking_area'],
    'trilho': ['hiking_area'], 'reserva natural': ['nature_preserve'], 'monumento': ['historical_landmark'],
    'castelo': ['heritage_landmark'], 'forte': ['heritage_landmark'], 'palacio': ['heritage_landmark'],
    'ruinas': ['historical_landmark'], 'mesquita': ['mosque'], 'museu': ['museum'],
    'discoteca': ['night_club'], 'bar de noite': ['night_club'], 'parque de autocaravanas': ['rv_park'],
    'autocaravana': ['rv_park'], 'spa': ['spa'], 'termas': ['hot_spring'],
    'estadio': ['stadium'], 'sinagoga': ['synagogue'], 'tenis': ['tennis_court'],
    'court de tenis': ['tennis_court'], 'ponto de interesse': ['tourist_attraction'], 'atracao': ['tourist_attraction'],
    'parque aquatico': ['water_park'], 'adega': ['winery'], 'quinta do vinho': ['winery'],
    'zoo': ['zoo'], 'jardim zoologico': ['zoo'],
    // ── atm ──
    multibanco: ['atm'], dinheiro: ['atm'], levantar: ['atm'], levantamento: ['atm'],
    // ── cafe ──
    'café': ['cafe'], galão: ['cafe'], bica: ['cafe'], 'chá': ['cafe'],
    'pastel de nata': ['cafe'], 'pequeno almoço': ['cafe'],
    // ── supermarket ──
    compras: ['supermarket'], supermercado: ['supermarket'], mercearia: ['supermarket'],
    mercado: ['supermarket'], 'pão': ['bakery', 'supermarket', 'mini_market'], leite: ['supermarket', 'mini_market'],
    minimercado: ['mini_market'], 'mini mercado': ['mini_market'],
    ovos: ['supermarket', 'mini_market'], fruta: ['supermarket'], legumes: ['supermarket'],
    // ── bakery ──
    padaria: ['bakery'], 'comprar pão': ['bakery'], 'ir buscar pão': ['bakery'],
    pastelaria: ['bakery'], croissant: ['bakery'],
    // ── ice cream ──
    // Both spellings are current in Portugal; geladaria is the more correct.
    geladaria: ['ice_cream'], gelataria: ['ice_cream'], gelado: ['ice_cream'],
    gelados: ['ice_cream'], 'gelataria artesanal': ['ice_cream'],
    // ── tea ──
    // Only the phrases that name the venue. Bare `chá` stays mapped to
    // `cafe` above: a Portuguese café serves chá, and "beber um chá" is not
    // a request for a tea room — moving it here would silently redirect a
    // common task from 23,853 cafés to 638 tea rooms.
    'casa de chá': ['tea'], 'salão de chá': ['tea'],
    // ── juice ──
    // A Portuguese sign says Sumos, never "bar de sumos".
    sumos: ['juice'], sumo: ['juice'], batidos: ['juice'], 'sumo natural': ['juice', 'cafe'],
    // ── tattoo ──
    tatuagem: ['tattoo'], tatuagens: ['tattoo'], tatuador: ['tattoo'],
    'fazer uma tatuagem': ['tattoo'], piercing: ['tattoo'],
    // ── repairs (KAN-411) ──
    // sapateiro is the cobbler; SAPATARIA is the shoe shop and must never
    // map here — 346 of them would land on shoe_repair, sending someone
    // with a broken heel to a shop that sells new ones.
    'reparação de telemóveis': ['phone_repair'], 'arranjar telemóvel': ['phone_repair'],
    'assistência técnica': ['phone_repair'], 'ecrã partido': ['phone_repair'],
    sapateiro: ['shoe_repair'], 'arranjar sapatos': ['shoe_repair'],
    'meias solas': ['shoe_repair'],
    // retrosaria and tecidos are SHOPS, not alterations — same trap.
    'arranjos de roupa': ['clothing_repair'], arranjos: ['clothing_repair'],
    costureira: ['clothing_repair'], 'bainha': ['clothing_repair'],
    // KAN-476. Phrases, never a bare `chave`: "levantar as chaves" is
    // collecting keys from someone, not a locksmith errand.
    'cópia de chave': ['locksmith'], 'cópia da chave': ['locksmith'], 'cópias de chaves': ['locksmith'],
    'copiar a chave': ['locksmith'], 'copiar chave': ['locksmith'], 'fazer uma chave': ['locksmith'],
    'chave suplente': ['locksmith'], 'duplicar chave': ['locksmith'], 'duplicar a chave': ['locksmith'],
    fechadura: ['locksmith'], 'mudar a fechadura': ['locksmith'], 'trocar a fechadura': ['locksmith'],
    'chaves e fechaduras': ['locksmith'], chaveiro: ['locksmith'],
    'cópia das chaves': ['locksmith'], 'cópias das chaves': ['locksmith'], 'cópias da chave': ['locksmith'],
    'copiar as chaves': ['locksmith'], 'copiar chaves': ['locksmith'], 'duplicar as chaves': ['locksmith'],
    'duplicar chaves': ['locksmith'], 'chaves suplentes': ['locksmith'], 'fazer chaves': ['locksmith'],
    'apertar calças': ['clothing_repair'],
    // ── lottery ──
    lotaria: ['lottery'], lotarias: ['lottery'], euromilhões: ['lottery'],
    'raspadinha': ['lottery'], totoloto: ['lottery'], 'jogos santa casa': ['lottery'],
    tabaco: ['tobacco'], tabacaria: ['tobacco'], cigarro: ['tobacco'], cigarros: ['tobacco'],
    'comprar cigarros': ['tobacco'], maço: ['tobacco'], vape: ['tobacco'],
    'guardar bagagem': ['luggage_storage'], 'deposito de bagagem': ['luggage_storage'], 'depósito de bagagem': ['luggage_storage'],
    // ── KAN-412 ──
    talho: ['butcher'], talhos: ['butcher'], talhante: ['butcher'],
    carne: ['butcher'], 'comprar carne': ['butcher'], 'carne para o jantar': ['butcher'],
    peixaria: ['fishmonger'], peixarias: ['fishmonger'], 'comprar peixe': ['fishmonger'],
    // One type for both. `tinturaria` is the classic word for a dry cleaner
    // and 5àSec is the chain most people mean.
    lavandaria: ['laundry'], lavandarias: ['laundry'], tinturaria: ['laundry'],
    'limpeza a seco': ['laundry'], 'lavar a roupa': ['laundry'],
    veterinario: ['veterinary_care'], 'veterinário': ['veterinary_care'],
    'clinica veterinaria': ['veterinary_care'], 'clínica veterinária': ['veterinary_care'],
    'lavagem auto': ['car_wash'], 'lavar o carro': ['car_wash'],
    'aluguer de carros': ['car_rental'], 'alugar um carro': ['car_rental'],
    'rent a car': ['car_rental'],
    cinema: ['movie_theater'], 'ver um filme': ['movie_theater'],
    ioga: ['yoga_studio'], yoga: ['yoga_studio'], pilates: ['yoga_studio'],
    'parque infantil': ['playground'], parquinho: ['playground'],
    'carregamento eletrico': ['electric_vehicle_charging_station'],
    'carregamento elétrico': ['electric_vehicle_charging_station'],
    'carregar o carro': ['electric_vehicle_charging_station'],
    // ── pharmacy ──
    'farmácia': ['pharmacy'], receita: ['pharmacy'], medicamentos: ['pharmacy'],
    'remédios': ['pharmacy'], comprimidos: ['pharmacy'],
    // ── gas ──
    gasolina: ['gas'], 'combustível': ['gas'], 'gasóleo': ['gas'],
    abastecer: ['gas'], 'meter gasolina': ['gas'], 'bomba de gasolina': ['gas'],
    // ── gym ──
    'ginásio': ['gym'], treino: ['gym'], 'exercício': ['gym'], 'musculação': ['gym'],
    // ── bank ──
    banco: ['bank'], 'depósito': ['bank'], 'balcão': ['bank'],
    // ── financial services ──
    'câmbio': ['currency_exchange'], 'casa de câmbio': ['currency_exchange'], 'trocar moeda': ['currency_exchange'],
    'transferência de dinheiro': ['money_transfer'], 'transferir dinheiro': ['money_transfer'], remessa: ['money_transfer'],
    'western union': ['money_transfer'], moneygram: ['money_transfer'],
    'serviço financeiro': ['financial_service'], crédito: ['financial_service'], seguros: ['financial_service'],
    leasing: ['financial_service'], factoring: ['financial_service'], finanças: ['financial_service'],
    // KAN-500. Insurance phrases, not a bare `seguro`: it is also the
    // adjective "safe" ("guardar num lugar seguro").
    seguradora: ['financial_service'], 'seguro automóvel': ['financial_service'],
    'seguro auto': ['financial_service'], 'seguro do carro': ['financial_service'],
    'renovar seguro': ['financial_service'], 'seguro de viagem': ['financial_service'],
    'seguro de saúde': ['financial_service'], 'seguro de casa': ['financial_service'],
    // ── motoring services (KAN-502) ──
    // `carta de condução` outranks the post phrases by length; a bare
    // `carta` maps to nothing (KAN-500). `seguro de viagem` stays insurance.
    'carta de condução': ['motoring_services'], 'renovar carta de condução': ['motoring_services'],
    'renovar a carta de condução': ['motoring_services'], 'revalidar carta de condução': ['motoring_services'],
    'revalidar a carta de condução': ['motoring_services'], 'renovar a carta': ['motoring_services'],
    'carta de condução internacional': ['motoring_services'], 'licença internacional de condução': ['motoring_services'],
    'licença de condução internacional': ['motoring_services'],
    'documentos de viagem': ['motoring_services'], 'documento de viagem': ['motoring_services'],
    'assistência em viagem': ['motoring_services'], 'assistência na estrada': ['motoring_services'],
    'automóvel club': ['motoring_services'], 'clube automóvel': ['motoring_services'],
    acp: ['motoring_services'],
    // KAN-510. Buying for a pet is the pet shop's errand, not pet sitting.
    ração: ['store'], 'comida para o cão': ['store'], 'comida para o gato': ['store'],
    // ── estate agency (KAN-511) ──
    // Never a bare `ERA`: it is also "was" ("era para comprar leite").
    imobiliária: ['real_estate_agency'], imobiliárias: ['real_estate_agency'],
    'agência imobiliária': ['real_estate_agency'], 'agente imobiliário': ['real_estate_agency'],
    'mediadora imobiliária': ['real_estate_agency'], 'mediação imobiliária': ['real_estate_agency'],
    'era imobiliária': ['real_estate_agency'], 'century 21': ['real_estate_agency'], century21: ['real_estate_agency'],
    remax: ['real_estate_agency'], 're max': ['real_estate_agency'],
    // ── pet sitting (KAN-510) ──
    // Phrases about leaving a pet, never a bare `cão` or `animal`.
    'pet sitting': ['pet_sitting'], 'hotel para cães': ['pet_sitting'], 'hotel para gatos': ['pet_sitting'],
    'hotel para animais': ['pet_sitting'], 'hotel canino': ['pet_sitting'], 'hotel felino': ['pet_sitting'],
    'creche canina': ['pet_sitting'], 'creche para cães': ['pet_sitting'], 'creche para animais': ['pet_sitting'],
    'deixar o cão': ['pet_sitting'], 'deixar o meu cão': ['pet_sitting'], 'deixar a cadela': ['pet_sitting'],
    'deixar o gato': ['pet_sitting'], 'deixar o meu gato': ['pet_sitting'], 'deixar o animal': ['pet_sitting'],
    'deixar o meu animal': ['pet_sitting'],
    // ── restaurant ──
    restaurante: ['restaurant'], 'almoço': ['restaurant'], jantar: ['restaurant'],
    reserva: ['restaurant'], 'refeição': ['restaurant'],
    // ── bar ──
    bar: ['bar'], pub: ['bar'], bebidas: ['bar'], cocktail: ['bar'], cocktails: ['bar', 'restaurant'],
    // ── park ──
    parque: ['park'], passear: ['park'], jardim: ['park'], piquenique: ['park'],
    // ── library ──
    biblioteca: ['library'], 'devolver livro': ['library'], 'requisitar livro': ['library'],
    // ── post ──
    // KAN-500. Not a bare `carta`: "renovar carta de condução" is a driving
    // licence, and sending it to the post office is wrong.
    // A phrase matches only as written, so the article variants are listed.
    correios: ['post'], 'enviar carta': ['post'], 'mandar carta': ['post'],
    'enviar a carta': ['post'], 'enviar uma carta': ['post'], 'enviar cartas': ['post'],
    'enviar as cartas': ['post'], 'mandar a carta': ['post'], 'mandar uma carta': ['post'],
    'mandar cartas': ['post'], 'carta registada': ['post'], 'cartas registadas': ['post'],
    'pôr carta no correio': ['post'], 'pôr a carta no correio': ['post'],
    encomenda: ['post'], selo: ['post'],
    'enviar encomenda': ['post'],
    // ── store ──
    'comprar ténis': ['store'], 'comprar uns ténis': ['store'],
    loja: ['store'], 'centro comercial': ['store'], shopping: ['store'],
    livraria: ['store'], 'comprar livro': ['store'], 'comprar um livro': ['store'],
    // ── florist ──
    florista: ['florist'], flor: ['florist'], flores: ['florist'], ramo: ['florist'],
    'comprar flores': ['florist'],
    // ── clinic ──
    'clínica': ['clinic'], 'médico': ['clinic'], consulta: ['clinic'],
    dentista: ['clinic'], exame: ['clinic'],
    // ── salon ──
    // KAN-401: quatro recados distintos.
    'salão de beleza': ['salon'],
    cabeleireiro: ['hairdresser'], cabeleireira: ['hairdresser'],
    // KAN-475: cortar o cabelo procura os dois sítios.
    'corte de cabelo': ['haircut'], 'cortar o cabelo': ['haircut'],
    'cortar cabelo': ['haircut'],
    barbeiro: ['barber'], barbearia: ['barber'],
    unhas: ['nail_salon'], manicure: ['nail_salon'], pedicure: ['nail_salon'],
    // ── bus ──
    autocarro: ['bus'], paragem: ['bus'], 'apanhar o autocarro': ['bus'],
    // ── school ──
    escola: ['school'], aula: ['school'], 'buscar os miúdos': ['school'],
    'reunião de pais': ['school'],
    // Everyday items and errands (KAN-608).
    'ponto panorâmico': ['viewpoint'],
    'banhos termais': ['hot_spring'],
    'atracar o barco': ['marina'],
    'bilhetes para o concerto': ['music_venue'],
    'montanha-russa': ['amusement_park'],
    'acampar': ['campground'],
    'campa': ['cemetery'],
    'ir à missa': ['church'],
    'salão comunitário': ['community_center'],
    'caminho pedestre': ['hiking_area'],
    'locais históricos': ['heritage_landmark'],
    'sítio arqueológico': ['heritage_landmark'],
    'área de serviço para autocaravanas': ['rv_park'],
    'pontos turísticos': ['tourist_attraction'],
    'escorregas aquáticos': ['water_park'],
    'visita às vinhas': ['winery'],
    'arroz': ['supermarket', 'mini_market'],
    'esparguete': ['supermarket', 'mini_market'],
    'farinha': ['supermarket', 'mini_market'],
    'aveia': ['supermarket', 'mini_market'],
    'cereais': ['supermarket', 'mini_market'],
    'gressinos': ['supermarket', 'mini_market'],
    'bolachas de água e sal': ['supermarket', 'mini_market'],
    'açúcar': ['supermarket', 'mini_market'],
    'sal': ['supermarket', 'mini_market'],
    'azeite': ['supermarket', 'mini_market'],
    'vinagre': ['supermarket', 'mini_market'],
    'pimenta': ['supermarket', 'mini_market'],
    'atum em lata': ['supermarket', 'mini_market'],
    'tomate pelado': ['supermarket', 'mini_market'],
    'grão-de-bico': ['supermarket', 'mini_market'],
    'feijão': ['supermarket', 'mini_market'],
    'lentilhas': ['supermarket', 'mini_market'],
    'batatas': ['supermarket', 'mini_market'],
    'cebolas': ['supermarket', 'mini_market'],
    'alho': ['supermarket', 'mini_market'],
    'cenouras': ['supermarket', 'mini_market'],
    'alface': ['supermarket', 'mini_market'],
    'tomates': ['supermarket', 'mini_market'],
    'bananas': ['supermarket', 'mini_market'],
    'maçãs': ['supermarket', 'mini_market'],
    'laranjas': ['supermarket', 'mini_market'],
    'limões': ['supermarket', 'mini_market'],
    'manteiga': ['supermarket', 'mini_market'],
    'queijo': ['supermarket', 'mini_market'],
    'iogurtes': ['supermarket', 'mini_market'],
    'compota': ['supermarket', 'mini_market'],
    'comprar mel': ['supermarket', 'mini_market'],
    'bolachas': ['supermarket', 'mini_market'],
    'chocolate': ['supermarket', 'mini_market'],
    'água engarrafada': ['supermarket', 'mini_market'],
    'café moído': ['supermarket', 'mini_market'],
    'saquetas de chá': ['supermarket', 'mini_market'],
    'sumo de fruta': ['supermarket', 'mini_market'],
    'batatas fritas': ['supermarket', 'mini_market'],
    'papel higiénico': ['supermarket', 'mini_market'],
    'rolo de cozinha': ['supermarket', 'mini_market'],
    'sacos do lixo': ['supermarket', 'mini_market'],
    'detergente da loiça': ['supermarket', 'mini_market'],
    'detergente da roupa': ['supermarket', 'mini_market'],
    'lixívia': ['supermarket', 'mini_market'],
    'película aderente': ['supermarket', 'mini_market'],
    'papel de alumínio': ['supermarket', 'mini_market'],
    'esponjas da loiça': ['supermarket', 'mini_market'],
    'pasta de dentes': ['supermarket', 'pharmacy'],
    'escova de dentes': ['supermarket', 'pharmacy'],
    'fio dentário': ['supermarket', 'pharmacy'],
    'champô': ['supermarket', 'pharmacy'],
    'gel de banho': ['supermarket', 'pharmacy'],
    'desodorizante': ['supermarket', 'pharmacy'],
    'pensos higiénicos': ['supermarket', 'pharmacy'],
    'tampões higiénicos': ['supermarket', 'pharmacy'],
    'fraldas': ['supermarket', 'pharmacy'],
    'toalhitas para bebé': ['supermarket', 'pharmacy'],
    'leite para bebé': ['supermarket', 'pharmacy'],
    'batom do cieiro': ['supermarket', 'pharmacy'],
    'creme de mãos': ['supermarket', 'pharmacy'],
    'líquido para lentes de contacto': ['supermarket', 'pharmacy'],
    'preservativos': ['supermarket', 'pharmacy'],
    'anti-histamínico': ['pharmacy'],
    'xarope para a tosse': ['pharmacy'],
    'spray nasal': ['pharmacy'],
    'colírio': ['pharmacy'],
    'antiácido': ['pharmacy'],
    'analgésicos': ['pharmacy'],
    'antibióticos': ['pharmacy'],
    'inalador': ['pharmacy'],
    'croissants': ['cafe', 'bakery', 'supermarket'],
    'pastéis de nata': ['cafe', 'bakery', 'supermarket'],
    'prato do dia': ['restaurant', 'cafe'],
    'menu do dia': ['restaurant', 'cafe'],
    'sapataria': ['store'],
    'papelaria': ['store'],
    'arranjo floral': ['florist'],
    'flores frescas': ['florist', 'supermarket'],
    'papo-secos': ['bakery', 'supermarket', 'mini_market'],
    'baguete': ['bakery', 'supermarket', 'mini_market'],
    'chá da tarde': ['tea', 'cafe'],
    'infusão de ervas': ['tea', 'cafe'],
    'batido de fruta': ['juice', 'cafe'],
    'trocar o ecrã do telemóvel': ['phone_repair'],
    'mudar a bateria do telemóvel': ['phone_repair'],
    'arranjar saltos': ['shoe_repair'],
    'fazer bainhas': ['clothing_repair'],
    'trocar o fecho das calças': ['clothing_repair'],
    'boletim de apostas': ['lottery'],
    'guardar malas': ['luggage_storage'],
    'cacifo para bagagem': ['luggage_storage'],
    'carne picada': ['butcher', 'supermarket'],
    'comprar carne picada': ['butcher', 'supermarket'],
    'peito de frango': ['butcher', 'supermarket'],
    'costeletas de porco': ['butcher', 'supermarket'],
    'salsichas': ['butcher', 'supermarket'],
    'bifes de vaca': ['butcher', 'supermarket'],
    'peixe fresco': ['fishmonger', 'supermarket'],
    'filetes de salmão': ['fishmonger', 'supermarket'],
    'camarão': ['fishmonger', 'supermarket'],
    'sardinhas': ['fishmonger', 'supermarket'],
    'bacalhau': ['fishmonger', 'supermarket'],
    'lavar edredão': ['laundry'],
    'vacinar o cão': ['veterinary_care'],
    'esterilizar a gata': ['veterinary_care'],
    'aspirar o carro': ['car_wash'],
    'alugar carro': ['car_rental'],
    'devolver carro alugado': ['car_rental'],
    'bilhetes para o filme': ['movie_theater'],
    'aula de ioga': ['yoga_studio', 'gym'],
    'baloiços': ['playground'],
    'posto de carregamento': ['electric_vehicle_charging_station'],
    'aparar o cabelo': ['haircut'],
    'aparar a barba': ['barber'],
    'fazer a barba': ['barber'],
    'pintar o cabelo': ['hairdresser'],
    'fazer madeixas': ['hairdresser'],
    'pedicura': ['nail_salon'],
    'aula de cycling': ['gym'],
    'cerveja à pressão': ['bar', 'restaurant'],
    'requisitar livros': ['library'],
    'devolver livros': ['library'],
    'abrir conta bancária': ['bank'],
    'conta à ordem': ['bank'],
    'atestar o carro': ['gas'],
    'correio registado': ['post'],
    'selos postais': ['post'],
    'análises ao sangue': ['clinic'],
    'ir ao salão': ['salon'],
    'arranjar sobrancelhas': ['salon'],
    'depilação a cera': ['salon'],
    'central de camionagem': ['bus'],
    'reunião de encarregados de educação': ['school'],
    'trocar divisas': ['currency_exchange'],
    'remessa de dinheiro': ['money_transfer'],
    'seguro da casa': ['financial_service'],
    'seguro de vida': ['financial_service'],
    'serviços ao automobilista': ['motoring_services'],
  },
};

/** All static POI targets emitted by the built-in title-rule dictionary. */
export function listSeedPoiTargets(): PoiResolution[] {
  return Array.from(new Set(
    Object.values(SEED_DICTIONARY).flatMap(dictionary => Object.values(dictionary).flat()),
  ));
}

// ─── Normalization ────────────────────────────────────────────────────────────

/**
 * Normalize text for matching:
 *   - lowercase
 *   - accent-fold (NFD decomposition + strip combining marks) so "café" → "cafe"
 *   - replace punctuation with spaces
 *   - collapse runs of whitespace
 *
 * Applied to both task titles and dictionary keys so matching is
 * accent- and punctuation-insensitive.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ─── Runtime layer ───────────────────────────────────────────────────────────
//
// One runtime layer sits on top of the seed:
//   - learned   — keyword→POI pairs confirmed by the on-device LLM (KAN-196)
//                 and user POI edits (KAN-197). Additive; grows over the session.
//
// Lookup precedence (see lookupEntries): learned → seed, so an explicit
// user/LLM signal beats the built-in seed.

const learned: Record<SupportedLang, KeywordMap> = { en: {}, 'pt-PT': {} };

// Object identity also distinguishes two sessions for the same account.
let learnedSession: { uid: string } | null = null;

export function setLearnedKeywordOwner(uid: string | null): void {
  if ((learnedSession?.uid ?? null) === uid) { return; }
  clearLearnedKeywords();
  learnedSession = uid ? { uid } : null;
}

export function learnedKeywordSession(uid: string) {
  return learnedSession?.uid === uid ? learnedSession : null;
}

const ALL_LANGS: SupportedLang[] = ['en', 'pt-PT'];

// A legacy scalar is a singleton. Never salvage part of a malformed list:
// dropping an alternative could turn a choice into an automatic selection.
export function learnedTypes(poi: PoiMatch): PoiResolution[] {
  const types = Array.isArray(poi) ? poi : [poi];
  if (types.some(type => typeof type !== 'string' || !type.trim())) { return []; }
  return [...new Set(types)];
}

/**
 * Append a confirmed keyword→POI pair to the runtime learned layer for `lang`.
 * Called by the on-device LLM (KAN-196) and by user POI edits (KAN-197).
 * Keywords are normalized before storage; empty/whitespace keywords are ignored.
 * This updates the in-memory layer only.
 */
export function registerLearnedKeyword(
  keyword: string,
  poi: PoiMatch,
  lang: SupportedLang = DEFAULT_LANG,
): void {
  const key = normalize(keyword);
  if (!key) { return; }
  const types = learnedTypes(poi);
  if (types.length) { learned[lang][key] = types; }
}

/** Bulk variant of {@link registerLearnedKeyword} — register many synonyms for one POI. */
export function registerPoiKeywords(
  poi: PoiMatch,
  keywords: string[],
  lang: SupportedLang = DEFAULT_LANG,
): void {
  for (const kw of keywords) { registerLearnedKeyword(kw, poi, lang); }
}

/** Clear the runtime learned layer (one language or all). Primarily for tests. */
export function clearLearnedKeywords(lang?: SupportedLang): void {
  const langs = lang ? [lang] : ALL_LANGS;
  for (const l of langs) { learned[l] = {}; }
}

// ─── Normalized-entry cache ───────────────────────────────────────────────────

/** Cache of normalized seed entries per language (seed never changes). */
const seedCache: Partial<Record<SupportedLang, [string, PoiResolution[]][]>> = {};

function normalizedSeed(lang: SupportedLang): [string, PoiResolution[]][] {
  const cached = seedCache[lang];
  if (cached) { return cached; }
  const entries = Object.entries(SEED_DICTIONARY[lang])
    .map(([kw, poi]) => [normalize(kw), poi] as [string, PoiResolution[]])
    .filter(([kw]) => kw.length > 0);
  seedCache[lang] = entries;
  return entries;
}

/**
 * All candidate [normalizedKeyword, poi] entries for a language, in precedence
 * order: learned (user/LLM) → seed. Earlier entries win on a length tie.
 */
function lookupEntries(lang: SupportedLang): [string, PoiResolution[]][] {
  return [
    ...Object.entries(learned[lang]),
    ...normalizedSeed(lang),
  ];
}

// KAN-510. Leaving a pet AT THE VET is the vet's errand, whichever animal or
// wording: the named destination outranks the pet-sitting phrases. Matched on
// normalized text (no accents).
const VET_DROP_OFF: Record<SupportedLang, RegExp> = {
  en: /\bleave\b.*\b(at|with|to) ((the|my|our|a) )?(vets?|veterinarian|veterinary|animal (hospital|clinic))\b/,
  'pt-PT': /\bdeixar\b.*\b(no|na|num|numa|ao|a|com o|com a) ((meu|minha) )?((clinica|hospital|centro|consultorio) )?(vet|veterinari[oa])\b/,
};

/** Whether the text names a vet as the place a pet is being left. */
export function isVetDropOff(text: string, lang: SupportedLang): boolean {
  return VET_DROP_OFF[lang].test(normalize(text));
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Infer a POI type from a task title using the keyword dictionary.
 *
 * Matching is whole-word/phrase against the normalized title. When multiple
 * keywords match, the longest keyword wins (most specific); ties resolve to the
 * learned layer over the seed. Returns `null` when nothing matches — callers
 * must treat `null` as "no POI", never as an error.
 */
export function inferPoiFromRules(
  title: string,
  lang: SupportedLang | 'both' = DEFAULT_LANG,
): PoiMatch | null {
  if (!title) { return null; }
  const normalized = normalize(title);
  if (!normalized) { return null; }
  const haystack = ` ${normalized} `;
  let bestLength = 0;
  let best: PoiResolution[] | null = null;
  const languages = lang === 'both' ? ALL_LANGS : [lang];
  for (const language of languages) {
    if (isVetDropOff(title, language)) { return 'veterinary_care'; }
    for (const [kw, types] of lookupEntries(language)) {
      if (kw.length > bestLength && haystack.includes(` ${kw} `)) {
        bestLength = kw.length;
        best = types;
      }
    }
  }
  if (!best) { return null; }
  return best.length === 1 ? best[0] : [...best];
}
