/**
 * Every place type the app can tag must be accepted by the security rules.
 * A missing one saves on the phone and is then refused by the server.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { POI_CATALOG } from '../../src/types';

const rules = readFileSync(join(__dirname, '../../firestore.rules'), 'utf8');
const list = rules.slice(rules.indexOf('function validPoiType'), rules.indexOf('function validRequiredPoiType'));
const allowed = new Set([...list.matchAll(/'([a-z_]+)'/g)].map(match => match[1]));

it('the rules accept every place type in the catalog', () => {
  expect(POI_CATALOG.map(entry => entry.type).filter(type => !allowed.has(type))).toEqual([]);
});
