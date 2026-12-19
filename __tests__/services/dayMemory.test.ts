/**
 * dayMemory — KAN-416: what a day out leaves behind, written only from what
 * the app knows.
 */
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import { COPY, setCopyLanguage } from '../../src/constants/copy';
import {
  dayMemoryCaption,
  dayPart,
  isKeepsake,
  MEMORY_NAMES_MAX,
  NEAR_PLACES_MAX,
  nearPlacesFrom,
  writeDayMemory,
} from '../../src/services/dayMemory';
import type { NearbyPlace } from '../../src/services/maps';
import type { NearPlace, Outing, Task } from '../../src/types';

// Saturday 5 December 2026.
const DATE = '2026-12-05';
const at = (hour: number) => ({ toDate: () => new Date(2026, 11, 5, hour, 0) }) as unknown as FirebaseFirestoreTypes.Timestamp;
const day = (over: Partial<Outing> = {}): Pick<Outing, 'date' | 'arrivedAt' | 'endedAt'> => ({
  date: DATE, arrivedAt: at(15), endedAt: at(17), ...over,
});
type Brushed = Pick<Task, 'done' | 'kind' | 'completedPlaceName'>;
const brushed = (n: number, place?: string): Brushed[] =>
  Array.from({ length: n }, () => ({ done: true, completedPlaceName: place }));

afterEach(() => setCopyLanguage('en'));

describe('the sentences', () => {
  it('says what was brushed and where the user was', () => {
    const memory = writeDayMemory(day(), [...brushed(3), { done: true, completedPlaceName: 'Pastéis de Belém' }],
      [{ name: 'Torre de Belém', poiType: 'historical_landmark' }, { name: 'Jerónimos', poiType: 'museum' }]);
    expect(memory.text).toBe('You brushed four things. You were near: Pastéis de Belém, Torre de Belém and Jerónimos.');
  });

  it('names no place the user was never near or brushed at (AC 7)', () => {
    // The only names the memory may use are these two.
    const memory = writeDayMemory(day(), brushed(1, 'Café A'), [{ name: 'Park B', poiType: 'park' }]);
    expect(memory.text).toContain('Café A');
    expect(memory.text).toContain('Park B');
    expect(memory.text).not.toMatch(/Torre|Jerónimos|river/);
  });

  it('says nothing at all when nothing was brushed and nothing was near (AC 8)', () => {
    const memory = writeDayMemory(day(), [], []);
    expect(memory.text).toBeNull();
    expect(memory.caption).toBe('Saturday afternoon');
  });

  it('counts only brushed lines, never keepsakes or open ones', () => {
    const memory = writeDayMemory(day(), [
      { done: true }, { done: false }, { done: false, kind: 'keepsake' },
    ], []);
    expect(memory.text).toBe('You brushed one thing.');
  });

  it('names each place once, and counts the rest past four', () => {
    const near: NearPlace[] = ['A', 'B', 'C', 'D', 'E', 'F'].map(name => ({ name, poiType: 'park' }));
    const memory = writeDayMemory(day(), brushed(1, 'A'), near);
    expect(MEMORY_NAMES_MAX).toBe(4);
    expect(memory.text).toBe('You brushed one thing. You were near: A, B, C, D and 2 more.');
  });

  it('shows served names exactly as served, and skips a blank one', () => {
    const memory = writeDayMemory(day(), brushed(1, '   '), [{ name: 'café Lisboa ', poiType: 'cafe' }]);
    expect(memory.text).toBe('You brushed one thing. You were near: café Lisboa .');
  });

  it('spells counts out to nine and uses digits from ten, in both languages (AC 13)', () => {
    expect(COPY.dayMemory.brushed(1)).toBe('You brushed one thing.');
    expect(COPY.dayMemory.brushed(9)).toBe('You brushed nine things.');
    expect(COPY.dayMemory.brushed(10)).toBe('You brushed 10 things.');
    setCopyLanguage('pt-PT');
    expect(COPY.dayMemory.brushed(1)).toBe('Deste uma pincelada.');
    expect(COPY.dayMemory.brushed(2)).toBe('Deste duas pinceladas.');
    expect(COPY.dayMemory.brushed(12)).toBe('Deste 12 pinceladas.');
  });
});

describe('the label: what happened, not what was chosen (AC 9)', () => {
  it('a morning window that stayed in the morning says morning', () => {
    expect(dayMemoryCaption({ ...day({ arrivedAt: at(9), lastSeenAt: at(11) }), window: 'morning' } as Outing))
      .toBe('Saturday morning');
  });

  it('an afternoon window that ran into the evening says so', () => {
    expect(dayMemoryCaption({ ...day({ arrivedAt: at(15), lastSeenAt: at(21) }), window: 'afternoon' } as Outing))
      .toBe('Saturday, afternoon into evening');
  });

  it('in pt-PT too', () => {
    setCopyLanguage('pt-PT');
    expect(dayMemoryCaption(day({ arrivedAt: at(15), lastSeenAt: at(16) }))).toBe('Sábado à tarde');
    expect(dayMemoryCaption(day({ arrivedAt: at(10), lastSeenAt: at(20) }))).toBe('Sábado, da manhã à noite');
  });

  it('never takes the end hour from a backstop on a later date', () => {
    // Closed on Monday morning, when the app was next opened: only the arrival is known.
    const monday = { toDate: () => new Date(2026, 11, 7, 9, 0) } as unknown as FirebaseFirestoreTypes.Timestamp;
    expect(dayMemoryCaption(day({ arrivedAt: at(15), endedAt: monday }))).toBe('Saturday afternoon');
  });

  it('never takes the end hour from the tap that ended the day (KAN-566)', () => {
    // Left at 17:00 (last fix there), answered "That's the day" at 21:00 from elsewhere.
    expect(dayMemoryCaption(day({ arrivedAt: at(15), lastSeenAt: at(17), endedAt: at(21) }))).toBe('Saturday afternoon');
  });

  it('places the hours in parts of the day', () => {
    expect([4, 5, 11, 12, 17, 18, 23].map(dayPart))
      .toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening']);
  });
});

describe('near places (AC 15)', () => {
  const CENTRE = { lat: 38.6971, lng: -9.2063 };
  const north = (metres: number) => ({ lat: CENTRE.lat + metres / 111_320, lng: CENTRE.lng });
  const place = (name: string, metres: number): NearbyPlace =>
    ({ placeId: `id-${name}`, name, ...north(metres), distanceMeters: metres }) as unknown as NearbyPlace;

  it("keeps a place of a line's kind within 100 m, and not one at 250 m", () => {
    const next = nearPlacesFrom(undefined, { pharmacy: [place('Farmácia', 80), place('Far', 250)] }, CENTRE, ['pharmacy']);
    expect(next).toEqual([{ name: 'Farmácia', poiType: 'pharmacy' }]);
  });

  it('keeps leisure kinds, and ignores kinds the day has no line for', () => {
    const next = nearPlacesFrom(undefined, { park: [place('Jardim', 50)], atm: [place('ATM', 20)] }, CENTRE, ['pharmacy']);
    expect(next).toEqual([{ name: 'Jardim', poiType: 'park' }]);
  });

  it('stores no id and no coordinates', () => {
    const [kept] = nearPlacesFrom(undefined, { park: [place('Jardim', 50)] }, CENTRE, []) ?? [];
    expect(Object.keys(kept).sort()).toEqual(['name', 'poiType']);
  });

  it('writes nothing when nothing new was seen', () => {
    expect(nearPlacesFrom([{ name: 'Jardim', poiType: 'park' }], { park: [place('Jardim', 50)] }, CENTRE, [])).toBeNull();
  });

  it('keeps names exactly as served: no trimming, no case-folding, no blanks', () => {
    const next = nearPlacesFrom([{ name: 'Jardim', poiType: 'park' }],
      { park: [place('jardim ', 50), place('  ', 40)] }, CENTRE, []);
    expect(next).toEqual([{ name: 'Jardim', poiType: 'park' }, { name: 'jardim ', poiType: 'park' }]);
  });

  it('stops at 20, in first-seen order', () => {
    const many = Array.from({ length: 25 }, (_, i) => place(`P${i}`, 10));
    const next = nearPlacesFrom(undefined, { park: many }, CENTRE, []) ?? [];
    expect(NEAR_PLACES_MAX).toBe(20);
    expect(next).toHaveLength(20);
    expect(next[0].name).toBe('P0');
    expect(nearPlacesFrom(next, { park: [place('Later', 10)] }, CENTRE, [])).toBeNull();
  });
});

describe('keepsakes, no target ever (AC 5)', () => {
  it('knows a keepsake by its kind', () => {
    expect(isKeepsake({ kind: 'keepsake' })).toBe(true);
    expect(isKeepsake({ kind: 'birthday' })).toBe(false);
    expect(isKeepsake({})).toBe(false);
  });

  it('has no copy that sets a target or compares with another day', () => {
    for (const language of ['en', 'pt-PT'] as const) {
      setCopyLanguage(language);
      const strings = [
        COPY.dayMemory.question, COPY.dayMemory.keepsakePlaceholder, COPY.dayMemory.answered,
        COPY.dayMemory.raiseA11y('X'), COPY.dayMemory.lowerA11y('X'), COPY.dayMemory.addKeepsakeA11y,
        COPY.dayMemory.brushed(4), COPY.dayMemory.near(['A'], 0),
      ];
      for (const text of strings) {
        expect(text).not.toMatch(/goal|target|max|best|record|last time|%|meta|objetivo|máximo|melhor|recorde|da última vez/i);
        expect(text).not.toMatch(/outing|plan|itinerary|passeio/i);
      }
    }
  });
});

describe('past midnight (KAN-566)', () => {
  const sunday = (hour: number) => ({ toDate: () => new Date(2026, 11, 6, hour, 0) }) as unknown as FirebaseFirestoreTypes.Timestamp;
  const monday = { toDate: () => new Date(2026, 11, 7, 9, 0) } as unknown as FirebaseFirestoreTypes.Timestamp;
  // Arrived Saturday 18:00; closed by a backstop on Monday 09:00.
  const camping = (lastSeen: FirebaseFirestoreTypes.Timestamp) =>
    day({ arrivedAt: at(18), endedAt: monday, lastSeenAt: lastSeen });

  it('follows the copy table, one row each, in both languages (AC 7)', () => {
    expect(dayMemoryCaption(camping(sunday(2)))).toBe('Saturday, evening into the night');
    expect(dayMemoryCaption(camping(sunday(8)))).toBe('Saturday evening into Sunday morning');
    expect(dayMemoryCaption(camping(sunday(14)))).toBe('Saturday evening into Sunday afternoon');
    setCopyLanguage('pt-PT');
    expect(dayMemoryCaption(camping(sunday(2)))).toBe('Sábado, da noite à madrugada');
    expect(dayMemoryCaption(camping(sunday(8)))).toBe('De sábado à noite a domingo de manhã');
    expect(dayMemoryCaption(camping(sunday(14)))).toBe('De sábado à noite a domingo à tarde');
  });

  it('takes its end hour from lastSeenAt, not from the backstop (AC 4)', () => {
    expect(dayMemoryCaption(camping(at(22)))).toBe('Saturday evening');
  });

  it('takes the latest brush when it is later than lastSeenAt', () => {
    const memory = writeDayMemory(camping(at(22)), [{ done: true, completedAt: sunday(9) }], []);
    expect(memory.caption).toBe('Saturday evening into Sunday morning');
  });

  it('says nothing about the night without a fix or a brush after midnight', () => {
    expect(dayMemoryCaption(day({ arrivedAt: at(18), endedAt: monday }))).toBe('Saturday evening');
  });
});
