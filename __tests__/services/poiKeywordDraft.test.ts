import { POI_CATALOG } from '../../src/types';
import { inferPoiFromRules } from '../../src/services/poiInference';
import groups from '../../scripts/poi-keywords.draft.json';

test('covers the whole catalogue and only supported types', () => {
  expect(new Set(groups.flatMap(group => group.types))).toEqual(new Set(POI_CATALOG.map(p => p.type)));
});

for (const lang of ['en', 'pt-PT'] as const) {
  test.each(groups)('$types in ' + lang, group => {
    expect(group[lang].length).toBeGreaterThan(0);
    for (const word of group[lang]) {
      const expected = group.types.length === 1 ? group.types[0] : group.types;
      expect([word, inferPoiFromRules(word, lang)]).toEqual([word, expected]);
      expect([word, inferPoiFromRules(word, 'both')]).toEqual([word, expected]);
    }
  });
}

test('specific errands beat shorter keywords in either language', () => {
  expect(inferPoiFromRules('buy ground coffee', 'both')).toEqual(['supermarket', 'mini_market']);
  expect(inferPoiFromRules('comprar cafe moido', 'both')).toEqual(['supermarket', 'mini_market']);
  expect(inferPoiFromRules('comprar pasta de dentes', 'both')).toEqual(['supermarket', 'pharmacy']);
});

test.each(['call mum', 'ligar à mãe', 'pasta de trabalho', 'send the file', 'ticket', 'carta'])(
  'does not guess a destination for %s',
  title => expect(inferPoiFromRules(title, 'both')).toBeNull(),
);

test.each([
  ['ligar à Mel', 'supermarket'],
  ['ver uma peça para o carro', 'theatre'],
  ['trocar o fecho de correr da mala', 'clothing_repair'],
  ['montar a tenda no jardim', 'campground'],
  ['encher o depósito de água', 'gas'],
])('avoids a misleading suggestion for %s', (title, wrong) => {
  expect([inferPoiFromRules(title, 'both')].flat()).not.toContain(wrong);
});
