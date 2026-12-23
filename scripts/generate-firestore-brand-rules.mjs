#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const RULES_PATH = resolve(ROOT, 'firestore.rules');
const DICTIONARY_PATH = resolve(ROOT, 'src/constants/brandDictionary.json');
const START = '    // BEGIN GENERATED POI BRAND ALLOWLIST';
const END = '    // END GENERATED POI BRAND ALLOWLIST';
const BRAND_TYPES = ['gym', 'bank', 'store'];

// KAN-644: every value list the rules check is built from the app's own
// dictionaries, so a choice the app offers is never refused by the server.
const VALUES_START = '    // BEGIN GENERATED VALUE LISTS';
const VALUES_END = '    // END GENERATED VALUE LISTS';

// Types that are in no dictionary but can sit on a stored task (Google's
// spellings from before the catalog). Never remove one.
const LEGACY_POI_TYPES = [
  'accounting', 'airport', 'beauty_salon', 'bicycle_store', 'book_store',
  'bus_station', 'car_dealer', 'car_repair', 'city_hall', 'clothing_store',
  'coffee_shop', 'convenience_store', 'courthouse', 'dentist', 'doctor',
  'electronics_store', 'embassy', 'ferry_terminal', 'fire_station', 'fitness_center',
  'furniture_store', 'gas_station', 'grocery_store', 'hair_care', 'hardware_store',
  'home_goods_store', 'hospital', 'hotel', 'ice_cream_shop', 'jewelry_store',
  'liquor_store', 'local_government_office', 'lodging', 'medical_lab', 'movie_rental',
  'parking', 'pet_store', 'physiotherapist', 'police', 'post_office',
  'primary_school', 'pub', 'shopping_mall', 'subway_station', 'taxi_stand',
  'train_station', 'transit_station', 'university',
];

function quoteRuleString(value) {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

function renderList(values, indent) {
  return values
    .map(quoteRuleString)
    .reduce((lines, value, index) => {
      const line = Math.floor(index / 5);
      lines[line] = `${lines[line] ?? ''}${lines[line] ? ', ' : ''}${value}`;
      return lines;
    }, [])
    .map(line => `${indent}${line}`)
    .join(',\n');
}

export function renderPoiBrandRules(dictionary) {
  const predicates = BRAND_TYPES.map(type => {
    const brands = dictionary[type];
    if (!Array.isArray(brands) || brands.length === 0) {
      throw new Error(`Expected a non-empty ${type} brand catalogue`);
    }
    const names = brands.map(brand => brand.name);
    if (names.some(name => typeof name !== 'string' || !name)) {
      throw new Error(`Invalid canonical ${type} brand`);
    }
    return `(poi == '${type}' && brand in [\n${renderList(names, '        ')}\n      ])`;
  });

  return [
    START,
    '    // Source: src/constants/brandDictionary.json. Run npm run rules:brands after editing it.',
    '    function validPoiBrand(poi, brand) {',
    `      return ${predicates.join(' ||\n        ')};`,
    '    }',
    END,
  ].join('\n');
}

/** The place types of `POI_CATALOG`, read from the source of `src/types/index.ts`. */
export function catalogPoiTypes(source) {
  const start = source.indexOf('export const POI_CATALOG');
  const end = source.indexOf('\n];', start);
  const types = start < 0 || end < 0
    ? []
    : [...source.slice(start, end).matchAll(/type: '([a-z_]+)'/g)].map(match => match[1]);
  if (types.length === 0) { throw new Error('POI_CATALOG not found in src/types/index.ts'); }
  return types;
}

function renderValueCheck(name, values, guard = '') {
  if (values.length === 0) { throw new Error(`Expected a non-empty list for ${name}`); }
  return [
    `    function ${name}(value) {`,
    `      return ${guard}value in [`,
    `${renderList(values, '        ')}`,
    '      ];',
    '    }',
  ].join('\n');
}

export function renderValueListRules({ cuisines, storeKinds, financialKinds, poiTypes }) {
  return [
    VALUES_START,
    '    // Sources: the app\'s dictionaries and POI_CATALOG. Run npm run rules:brands after editing them.',
    renderValueCheck('validRestaurantFoodType', cuisines),
    '',
    renderValueCheck('validStoreSubtype', storeKinds),
    '',
    renderValueCheck('validFinancialServiceKind', financialKinds),
    '',
    renderValueCheck('validPoiType', [...new Set([...poiTypes, ...LEGACY_POI_TYPES])].sort(), 'value == null || '),
    VALUES_END,
  ].join('\n');
}

function replaceGeneratedBlock(rules, markers, block) {
  const start = rules.indexOf(markers[0]);
  const end = rules.indexOf(markers[1]);
  if (start < 0 || end < 0 || end < start) {
    throw new Error(`Generated block markers are missing or malformed: ${markers[0].trim()}`);
  }
  const afterEnd = end + markers[1].length;
  return `${rules.slice(0, start)}${block}${rules.slice(afterEnd)}`;
}

const mode = process.argv[2] ?? '--check';
if (!['--check', '--write'].includes(mode)) {
  throw new Error('Usage: node scripts/generate-firestore-brand-rules.mjs [--check|--write]');
}

const readJson = name => JSON.parse(readFileSync(resolve(ROOT, `src/constants/${name}.json`), 'utf8'));
const dictionary = JSON.parse(readFileSync(DICTIONARY_PATH, 'utf8'));
const rules = readFileSync(RULES_PATH, 'utf8');
const expected = replaceGeneratedBlock(
  replaceGeneratedBlock(rules, [START, END], renderPoiBrandRules(dictionary)),
  [VALUES_START, VALUES_END],
  renderValueListRules({
    cuisines: Object.keys(readJson('restaurantFoodDictionary')),
    storeKinds: Object.keys(readJson('storeSubtypeDictionary')),
    financialKinds: Object.keys(readJson('financialServiceKindDictionary')),
    poiTypes: catalogPoiTypes(readFileSync(resolve(ROOT, 'src/types/index.ts'), 'utf8')),
  }),
);

if (mode === '--write') {
  writeFileSync(RULES_PATH, expected);
} else if (rules !== expected) {
  throw new Error('firestore.rules is out of sync with the app\'s dictionaries; run npm run rules:brands');
}
