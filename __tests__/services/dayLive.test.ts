/**
 * dayLive — KAN-415: arriving, leaving, ending, and the order of things.
 */
import {
  arrivalFor,
  dayFirst,
  dayState,
  daysToClose,
  DAY_ARRIVE_M,
  DAY_LEAVE_M,
  hasLeft,
  lastLineBrushed,
  orderDayLines,
  shownDay,
} from '../../src/services/dayLive';
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import type { Outing, Task } from '../../src/types';

const TODAY = '2026-12-05';
// Only toMillis is read by the code under test.
const stamp = (ms: number) => ({ toMillis: () => ms }) as unknown as FirebaseFirestoreTypes.Timestamp;

// Belém, and points due north of it at a given distance.
const CENTRE = { lat: 38.6971, lng: -9.2063 };
const north = (metres: number) => ({ lat: CENTRE.lat + metres / 111_320, lng: CENTRE.lng });

function day(over: Partial<Outing> = {}): Outing {
  return {
    id: 'o-1', destination: 'Belém', centerLat: CENTRE.lat, centerLng: CENTRE.lng,
    date: TODAY, createdAt: stamp(0), ...over,
  };
}

describe('the thresholds', () => {
  it('arrives within 1 500 m and leaves beyond 3 000 m', () => {
    expect(DAY_ARRIVE_M).toBe(1_500);
    expect(DAY_LEAVE_M).toBe(3_000);
  });
});

describe('arriving (AC 2)', () => {
  it('waits at 10 km, arrives within 1 500 m, stays live at 2 000 m, ends beyond 3 000 m', () => {
    let outing = day();
    expect(arrivalFor([outing], TODAY, north(10_000))).toBeNull();
    expect(dayState(outing, TODAY)).toBe('waiting');
    expect(shownDay([outing], TODAY)).toBeNull();

    expect(arrivalFor([outing], TODAY, north(1_200))?.id).toBe('o-1');
    outing = { ...outing, arrivedAt: stamp(1) };
    expect(dayState(outing, TODAY)).toBe('live');
    expect(shownDay([outing], TODAY)?.id).toBe('o-1');

    expect(hasLeft(outing, TODAY, north(2_000))).toBe(false);
    expect(hasLeft(outing, TODAY, north(3_200))).toBe(true);
  });

  it('is live at once when the day was made already there', () => {
    expect(arrivalFor([day()], TODAY, north(50))?.id).toBe('o-1');
  });

  it('arrives at nothing on another date', () => {
    expect(arrivalFor([day({ date: '2026-12-06' })], TODAY, north(10))).toBeNull();
  });

  it('arrives at the nearest of two days, and at none while one is live', () => {
    const near = day({ id: 'near', centerLat: north(100).lat });
    const far = day({ id: 'far', centerLat: north(900).lat });
    expect(arrivalFor([far, near], TODAY, CENTRE)?.id).toBe('near');
    expect(arrivalFor([{ ...near, arrivedAt: stamp(1) }, far], TODAY, CENTRE)).toBeNull();
  });

  it('never arrives without a fix', () => {
    expect(arrivalFor([day()], TODAY, null)).toBeNull();
  });
});

describe('never arrived (AC 3)', () => {
  it('does not end at 20 km, and closes with no memory once the date passed', () => {
    const outing = day();
    expect(hasLeft(outing, TODAY, north(20_000))).toBe(false);
    expect(dayState(outing, TODAY)).toBe('waiting');
    expect(daysToClose([outing], '2026-12-06').map(o => o.id)).toEqual(['o-1']);
    // No memory: a day never arrived at shows nothing.
    expect(shownDay([{ ...outing, endedAt: stamp(2) }], TODAY)).toBeNull();
  });
});

describe('ending (AC 10)', () => {
  const live = day({ arrivedAt: stamp(1) });

  it('ends when the user ends it', () => {
    expect(dayState({ ...live, endedAt: stamp(2) }, TODAY)).toBe('ended');
  });

  it('ends when the last open line is brushed, and not before', () => {
    expect(lastLineBrushed([{ done: true }, { done: false }])).toBe(false);
    expect(lastLineBrushed([{ done: true }, { done: true }])).toBe(true);
    expect(lastLineBrushed([])).toBe(false);
  });

  it('ends when the user leaves after arriving', () => {
    expect(hasLeft(live, TODAY, north(3_500))).toBe(true);
  });

  it('is over when the day rolls over', () => {
    expect(dayState(live, '2026-12-06')).toBe('over');
    expect(daysToClose([live], '2026-12-06')).toHaveLength(1);
  });

  it("does not end when the named window's hour passes while still there", () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-05T21:30:00'));
    const morning = { ...live, window: 'morning' as const };
    expect(dayState(morning, TODAY)).toBe('live');
    expect(hasLeft(morning, TODAY, north(300))).toBe(false);
    jest.useRealTimers();
  });

  it('keeps showing an ended day, after arriving, until the day rolls over', () => {
    const ended = { ...live, endedAt: stamp(2) };
    expect(shownDay([ended], TODAY)?.id).toBe('o-1');
    expect(shownDay([ended], '2026-12-06')).toBeNull();
  });
});

describe('the lines (AC 8)', () => {
  it('puts brushed lines first in the order brushed, then the open ones', () => {
    const lines = [
      { id: 'a', done: false, createdAt: stamp(1) },
      { id: 'b', done: true, createdAt: stamp(2), completedAt: stamp(30) },
      { id: 'c', done: true, createdAt: stamp(3), completedAt: stamp(10) },
      { id: 'd', done: false, createdAt: stamp(0) },
    ];
    expect(orderDayLines(lines as Pick<Task, 'id' | 'done' | 'createdAt' | 'completedAt'>[]).map(l => l.id))
      .toEqual(['c', 'b', 'd', 'a']);
  });
});

describe('sort, never filter (AC 4)', () => {
  it("puts the day's things first and drops nothing", () => {
    const items = [{ id: 'near', outingId: undefined }, { id: 'day', outingId: 'o-1' }, { id: 'other', outingId: 'o-2' }];
    const sorted = dayFirst(items, 'o-1');
    expect(sorted.map(i => i.id)).toEqual(['day', 'near', 'other']);
    expect(sorted).toHaveLength(items.length);
  });

  it('keeps the order without a live day', () => {
    const items = [{ id: 'a', outingId: 'o-1' }, { id: 'b', outingId: undefined }];
    expect(dayFirst(items, null)).toEqual(items);
  });
});
