/**
 * KAN-528 — the rules behind "Not sure where?": what an area's sentence says,
 * where its city shows, and which reach steps exist. Both languages.
 */
import { getCopyLanguage, setCopyLanguage, COPY } from '../../src/constants/copy';
import {
  FIND_BASE_KINDS, FIND_MAX_KINDS, FIND_MAX_SHOWN, FIND_MORE_KINDS, FIND_REACH_DEFAULT_M, FIND_REACH_STEPS_M,
  areaLine, areaRow, cityPlacement, reachFloor, reachLine, snapReach, stepReach,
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
  it('offer Historic sites beside Landmarks, as two kinds (KAN-578)', () => {
    const at = (kind: string) => FIND_BASE_KINDS.indexOf(kind);
    expect(at('historical_landmark')).toBeGreaterThanOrEqual(0);
    expect(at('heritage_landmark')).toBe(at('historical_landmark') + 1);
    expect(FIND_BASE_KINDS.length).toBeLessThanOrEqual(FIND_MAX_KINDS);
  });
  it('never list a kind twice', () => {
    expect(new Set([...FIND_BASE_KINDS, ...FIND_MORE_KINDS]).size).toBe(FIND_BASE_KINDS.length + FIND_MORE_KINDS.length);
  });
});

describe('the reach steps', () => {
  it('start at 15 km, which is one of the steps', () => {
    expect(FIND_REACH_DEFAULT_M).toBe(5_000);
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
    expect(reachLine(5_000, null)).toBe('Up to about 5 km from here');
    expect(reachLine(2_000, 'Alcobaça')).toBe('Up to about 2 km from Alcobaça');
  });
  it('names the floor past 5 km, so a band is never silent', () => {
    expect(reachLine(10_000, null)).toBe('Between about 5 and 10 km from here');
    expect(reachLine(25_000, null)).toBe('Between about 15 and 25 km from here');
    expect(reachLine(50_000, null)).toBe('Between about 25 and 50 km from here, as far as I look');
    // "Include the closer ones" drops the floor for that search.
    expect(reachLine(25_000, null, 0)).toBe('Up to about 25 km from here');
  });
  it('starts a band at the stop before it, and nothing closer than 5 km is ever hidden', () => {
    expect([2_000, 5_000, 10_000, 15_000, 25_000, 50_000].map(reachFloor)).toEqual([0, 0, 5_000, 10_000, 15_000, 25_000]);
    expect(FIND_REACH_DEFAULT_M).toBe(5_000);
  });
  it('words an empty band without claiming nothing exists', () => {
    expect(COPY.goOut.find.noneBand(15, 25, false)).toBe("I don't know a place with all of that between 15 and 25 km.");
    expect(COPY.goOut.find.noneBand(25, 50, true)).toBe("I don't know a place with all of that between 25 and 50 km, and that's as far as I look.");
  });
  it('reads a distance of 950 m and up in km, never "1000 m"', () => {
    expect(COPY.goOut.find.about(960)).toBe('About 1 km');
    expect(COPY.goOut.find.about(940)).toBe('About 900 m');
    expect(COPY.goOut.find.about(3200)).toBe('About 3 km');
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
    expect(reachLine(5_000, null)).toBe('Até cerca de 5 km daqui');
    expect(reachLine(2_000, 'Alcobaça')).toBe('Alcobaça, até cerca de 2 km à volta');
    expect(reachLine(25_000, null)).toBe('Entre cerca de 15 e 25 km daqui');
    expect(reachLine(50_000, null)).toBe('Entre cerca de 25 e 50 km daqui, o mais longe que procuro');
    expect(COPY.goOut.find.about(960)).toBe('Cerca de 1 km');
  });
});

describe('the Worker\'s limits', () => {
  it('are met by the app, so no request is refused', () => {
    expect(FIND_MAX_KINDS).toBe(8);
    expect(FIND_MAX_SHOWN).toBe(50);
  });
});

describe('the words', () => {
  it.each(['en', 'pt-PT'] as const)('carry no banned word in %s', language => {
    const before = getCopyLanguage();
    setCopyLanguage(language);
    const find = COPY.goOut.find;
    const text = [
      find.knowTitle, find.knowSub, find.notSureTitle, find.notSureSub, find.question, find.more, find.fewer,
      find.pickToLook, find.takesLonger, find.stillLooking, find.noneWithin(5, false), find.noneWithin(50, true), find.offline, find.otherAreas, find.backToFirst,
      find.thatsAll, find.reachAction, find.reachA11y, find.reachLine(15, 10, null, false), find.reachCloser, find.reachFurther, find.noneBand(5, 10, false),
    ].join(' ').toLowerCase();
    setCopyLanguage(before);
    for (const banned of ['best', 'top', 'popular', 'recommended', 'interesting', 'perfect', 'ideal', 'optimal', 'passeio', 'outing', 'bairro']) {
      expect(text).not.toMatch(new RegExp(`\\b${banned}\\b`));
    }
  });
});
