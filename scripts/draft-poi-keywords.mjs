// Run from the repository root with node --experimental-strip-types scripts/draft-poi-keywords.mjs
// The app never imports these proposals. Keep each shared phrase in a single group.
import { readFileSync, writeFileSync } from 'node:fs';
import { inferPoiFromRules, normalize } from '../src/services/poiInference.ts';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const labels = read('src/constants/poiDictionary.en.json');
const pt = read('src/constants/poiDictionary.pt-PT.json');
const groups = read('scripts/poi-keywords.draft.json');
const catalog = readFileSync('src/types/index.ts', 'utf8').split('export const POI_CATALOG')[1].split('];')[0];
const types = [...catalog.matchAll(/\{ type: '([a-z_]+)'/g)].map(match => match[1]);
if (!types.length) throw Error('Empty POI_CATALOG');

const retired = Object.values(read('cloudflare/src/brandRebrands.json'))
  .filter(country => typeof country === 'object')
  .flatMap(country => Object.values(country).flatMap(names => Object.keys(names).map(normalize)));
const seen = new Set();
const rows = new Map(types.map(type => [type, []]));
const changes = [];
const counts = { en: 0, 'pt-PT': 0 };

function phrases(words, lang, targets) {
  if (!words.length) throw Error('Missing ' + lang + ' for ' + targets);
  return words.map(word => {
    const key = normalize(word);
    const id = lang + '/' + key;
    if (!key || seen.has(id) || retired.some(name => (' ' + key + ' ').includes(' ' + name + ' '))) {
      throw Error('Empty, repeated or retired keyword: ' + id);
    }
    seen.add(id);
    const current = inferPoiFromRules(word, 'both');
    const previous = Array.isArray(current) ? current : [current];
    if (!current) counts[lang]++;
    if (current && (previous.length !== targets.length || previous.some(t => !targets.includes(t)))) {
      changes.push([lang, word, current, targets.join(', ')].join(' | '));
    }
    return current ? word : '**' + word + '**';
  }).join(', ');
}

for (const { types: targets, en, 'pt-PT': portuguese } of groups) {
  if (!targets.length || new Set(targets).size !== targets.length || targets.some(t => !rows.has(t))) {
    throw Error('Invalid place types: ' + targets);
  }
  const pair = [phrases(en, 'en', targets), phrases(portuguese, 'pt-PT', targets)];
  for (const type of targets) {
    const others = targets.filter(t => t !== type).join(', ') || '—';
    rows.get(type).push([labels[type] + ' / ' + pt[type], ...pair, others].join(' | '));
  }
}

const lines = [
  '# Place keyword review', '',
  types.length + ' place types, ' + counts.en + ' unmatched English terms and ' + counts['pt-PT'] + ' unmatched Portuguese terms.',
  'Bold phrases have no match in the current rule dictionary. Plain terms already have a match. See the table below for any differences in the proposed destinations.',
  'Shared terms appear under each proposed type and count once per language.', '',
  'Place | English | Português (Portugal) | Also matches',
  '--- | --- | --- | ---',
];
for (const [type, entries] of rows) {
  if (!labels[type] || !pt[type] || !entries.length) throw Error('Missing coverage for ' + type);
  lines.push(...entries);
}
lines.push('', '## Changes to existing suggestions', '');
if (changes.length) {
  lines.push('Language | Phrase | Current | Proposed', '--- | --- | --- | ---', ...changes);
} else {
  lines.push('All matched examples agree with the proposed destinations.');
}
writeFileSync('docs/evidence/poi-keywords.draft.md', lines.join('\n') + '\n');
