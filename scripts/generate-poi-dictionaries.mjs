import fs from 'fs';
import path from 'path';

// KAN-477. The place picker's dictionary is the catalog: every PoiType in
// POI_CATALOG, labelled with the same copy the rest of the app shows
// (COPY.poiCatalog, en and pt-PT). The picker saves the chosen key as the
// task's place, so a key outside the catalog is either a second spelling of
// one of our types (the offline cache only knows ours) or a place we never
// serve. Neither belongs here, and a catalog type left out cannot be asked
// for at all. __tests__/constants/poiDictionary.test.ts holds both rules.

const repoRoot = process.cwd();
const typesPath = path.join(repoRoot, 'src/types/index.ts');
const copyPath = path.join(repoRoot, 'src/constants/copy.ts');
const outEnPath = path.join(repoRoot, 'src/constants/poiDictionary.en.json');
const outPtPath = path.join(repoRoot, 'src/constants/poiDictionary.pt-PT.json');

// Catalog types the picker deliberately does not offer, with the reason.
// Empty today; a type added here must say why.
const EXCLUDED_CATALOG_TYPES = {};

function catalogTypes(source) {
  const start = source.indexOf('export const POI_CATALOG');
  if (start === -1) { throw new Error('POI_CATALOG not found in src/types/index.ts'); }
  const body = source.slice(start, source.indexOf('];', start));
  return [...body.matchAll(/\{ type: '([a-z_]+)'/g)].map(match => match[1]);
}

// The n-th `poiCatalog: {` block of copy.ts: 0 is en, 1 is pt-PT.
function catalogLabels(source, index) {
  let start = -1;
  for (let i = 0; i <= index; i++) {
    start = source.indexOf('  poiCatalog: {', start + 1);
    if (start === -1) { throw new Error(`poiCatalog block ${index} not found in copy.ts`); }
  }
  const body = source.slice(start, source.indexOf('\n  },', start));
  const entries = [...body.matchAll(/^\s+([a-z_]+):\s+'((?:[^'\\]|\\.)*)'/gm)];
  return Object.fromEntries(entries.map(([, key, value]) => [key, value.replace(/\\'/g, "'")]));
}

const types = catalogTypes(fs.readFileSync(typesPath, 'utf8'));
const copySource = fs.readFileSync(copyPath, 'utf8');
const enLabels = catalogLabels(copySource, 0);
const ptLabels = catalogLabels(copySource, 1);

const enDictionary = {};
const ptDictionary = {};
for (const type of types) {
  if (type in EXCLUDED_CATALOG_TYPES) { continue; }
  const en = enLabels[type];
  const pt = ptLabels[type];
  if (!en || !pt) { throw new Error(`COPY.poiCatalog has no ${!en ? 'en' : 'pt-PT'} label for "${type}"`); }
  enDictionary[type] = en;
  ptDictionary[type] = pt;
}

fs.writeFileSync(outEnPath, JSON.stringify(enDictionary, null, 2) + '\n');
fs.writeFileSync(outPtPath, JSON.stringify(ptDictionary, null, 2) + '\n');

console.log(`Wrote ${Object.keys(enDictionary).length} POI labels to ${path.relative(repoRoot, outEnPath)} and ${path.relative(repoRoot, outPtPath)}`);
