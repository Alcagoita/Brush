/**
 * KAN-528 — the rules behind "Not sure where?": what an area's sentence says,
 * where its city shows, and which reach steps exist. Both languages.
 */
import { getCopyLanguage, setCopyLanguage, COPY } from '../../src/constants/copy';
import {
  FIND_BASE_KINDS, FIND_MORE_KINDS, FIND_REACH_DEFAULT_M, FIND_REACH_STEPS_M,
  areaLine, areaRow, cityPlacement, reachLine, snapReach, stepReach,
} from '../../src/services/findWhere';
import type { CloudflareArea } from '../../src/services/cloudflarePoiFunctions';

const LABELS: Record<string, string> = {
  cafe: 'coffee', playground: 'playground', historical_landmark: 'landmark', pharmacy: 'pharmacy', park: 'park',
};
const label = (kind: string) => LABELS[kind] ?? kind;

function area(overrides: Partial<CloudflareArea> = {}): CloudflareArea {
  return {
    id: 'a1', name: 'Arroios', city: 'Lisboa', lat: 38.72, lng: -9.13, distance: 6100,
    found: ['cafe', 'playground', 'historical_landmark'], missing: [], span: 420, ...overrides,
  };
}

describe('the chips', () => {
  it('always offer playground and landmark, in the first row', () => {
    expect(FIND_BASE_KINDS).toEqual(expect.arrayContaining(['playground', 'historical_landmark', 'cafe']));
  });
  it('never list a kind twice', () => {
    expect(new Set([...FIND_BASE_KINDS, ...FIND_MORE_KINDS]).size).toBe(FIND_BASE_KINDS.length + FIND_MORE_KINDS.length);
  });
});

describe('the reach steps', () => {
  it('start at 15 km, which is one of the steps', () => {
    expect(FIND_REACH_DEFAULT_M).toBe(15_000);
    expect(FIND_REACH_STEPS_M).toContain(FIND_REACH_DEFAULT_M);
  });
  it('snap to the nearest step and move one step at a time, stopping at the ends', () => {
    expect(snapReach(14_000)).toBe(15_000);
    expect(snapReach(100_000)).toBe(50_000);
    expect(stepReach(15_000, 1)).toBe(25_000);
    expect(stepReach(15_000, -1)).toBe(10_000);
    expect(stepReach(50_000, 1)).toBe(50_000);
    expect(stepReach(2_000, -1)).toBe(2_000);
  });
});

describe('where the city shows', () => {
  it('is left out for a town, ignoring accents and case, and when unknown', () => {
    expect(cityPlacement('Alcobaça', 'Alcobaca')).toBe('none');
    expect(cityPlacement('SINTRA', 'Sintra')).toBe('none');
    expect(cityPlacement('Arroios', null)).toBe('none');
  });
  it('sits after a short name, and leads the quiet line for a long pair', () => {
    expect(cityPlacement('Arroios', 'Lisboa')).toBe('afterName');
    expect(cityPlacement('Cedofeita, Santo Ildefonso, Sé, Miragaia, São Nicolau e Vitória', 'Porto')).toBe('firstOnLine');
    expect(cityPlacement('Santa Maria Maior', 'Lisboa')).toBe('firstOnLine');
  });
});

describe('the sentence under an area (en)', () => {
  beforeAll(() => setCopyLanguage('en'));

  it('says a complete, close area is a short walk apart', () => {
    expect(areaLine(area(), 3, label)).toBe('All three, a short walk apart. About 6 km.');
  });
  it('says a complete, far-apart area is spread out', () => {
    expect(areaLine(area({ span: 3000, distance: 9100 }), 3, label)).toBe('All three, spread out. About 9 km.');
  });
  it('names what is there and the first thing that is not', () => {
    const partial = area({ found: ['cafe', 'playground'], missing: ['historical_landmark'], distance: 3200 });
    expect(areaLine(partial, 3, label)).toBe('Coffee, playground. No landmark I know there. About 3 km.');
  });
  it('opens by how many kinds were chosen: one, two, four', () => {
    expect(areaLine(area({ found: ['cafe'], missing: [] }), 1, label)).toBe("It's there. About 6 km.");
    expect(areaLine(area({ found: ['cafe', 'park'], missing: [] }), 2, label)).toBe('Both, a short walk apart. About 6 km.');
    expect(areaLine(area({ found: ['cafe', 'park', 'pharmacy', 'playground'], missing: [] }), 4, label)).toBe('All four, a short walk apart. About 6 km.');
  });
  it('words a short distance in metres and always says About', () => {
    expect(COPY.goOut.find.about(450)).toBe('About 500 m');
    expect(COPY.goOut.find.about(20)).toBe('About 100 m');
    expect(COPY.goOut.find.about(14_400)).toBe('About 14 km');
  });
  it('puts a city that does not fit beside the name first on the quiet line', () => {
    const row = areaRow(area({ name: 'Santa Maria Maior' }), 3, label);
    expect(row.cityAfterName).toBeNull();
    expect(row.line).toBe('Lisboa. All three, a short walk apart. About 6 km.');
    expect(areaRow(area(), 3, label)).toMatchObject({ cityAfterName: 'Lisboa', line: 'All three, a short walk apart. About 6 km.' });
  });
  it('states the reach as the user\'s limit and never lies about the origin', () => {
    expect(reachLine(15_000, null)).toBe('Up to about 15 km from here');
    expect(reachLine(15_000, 'Alcobaça')).toBe('Up to about 15 km from Alcobaça');
    expect(reachLine(50_000, null)).toBe('Up to about 50 km from here, as far as I look');
  });
});

describe('the sentence under an area (pt-PT)', () => {
  let before: ReturnType<typeof getCopyLanguage>;
  beforeAll(() => { before = getCopyLanguage(); setCopyLanguage('pt-PT'); });
  afterAll(() => setCopyLanguage(before));

  it('uses the masculine counts and the site wording', () => {
    expect(areaLine(area(), 3, label)).toBe('Os três, a poucos passos uns dos outros. Cerca de 6 km.');
    expect(areaLine(area({ span: 3000 }), 3, label)).toBe('Os três, espalhados. Cerca de 6 km.');
    expect(areaLine(area({ found: ['cafe', 'park'], missing: [] }), 2, label)).toBe('Os dois, a poucos passos uns dos outros. Cerca de 6 km.');
    expect(areaLine(area({ found: ['cafe'], missing: [] }), 1, label)).toBe('Está lá. Cerca de 6 km.');
  });
  it('names what is missing', () => {
    const partial = area({ found: ['cafe'], missing: ['pharmacy'], distance: 3200 });
    expect(areaLine(partial, 2, label)).toBe('Coffee. Sem pharmacy que eu conheça. Cerca de 3 km.');
  });
  it('says zona, never bairro, and states the reach', () => {
    expect(COPY.goOut.find.otherAreas).toBe('Mostrar outras zonas');
    expect(reachLine(15_000, null)).toBe('Até cerca de 15 km daqui');
    expect(reachLine(15_000, 'Alcobaça')).toBe('Até cerca de 15 km de Alcobaça');
  });
});

describe('the words', () => {
  it.each(['en', 'pt-PT'] as const)('carry no banned word in %s', language => {
    const before = getCopyLanguage();
    setCopyLanguage(language);
    const find = COPY.goOut.find;
    const text = [
      find.knowTitle, find.knowSub, find.notSureTitle, find.notSureSub, find.question, find.more, find.fewer,
      find.takesLonger, find.stillLooking, find.noneNearby, find.offline, find.otherAreas, find.backToFirst,
      find.thatsAll, find.reachAction, find.reachA11y, find.reachLine(15, null, false),
    ].join(' ').toLowerCase();
    setCopyLanguage(before);
    for (const banned of ['best', 'top', 'popular', 'recommended', 'interesting', 'perfect', 'ideal', 'optimal', 'passeio', 'outing', 'bairro']) {
      expect(text).not.toMatch(new RegExp(`\\b${banned}\\b`));
    }
  });
});
