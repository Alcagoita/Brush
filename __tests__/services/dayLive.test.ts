/**
 * dayLive — KAN-415: arriving, leaving, ending, and the order of things.
 */
import {
  arrivalFor,
  endsAtHome,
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
import { __resetHomeLocation, setHomeLocation } from '../../src/services/home';

const TODAY = '2026-12-05';
// A moment on Saturday 5 December 2026 (ms past midnight), or on another date.
const stamp = (ms: number, date = TODAY) => {
  const [y, m, d] = date.split('-').map(Number);
  const at = new Date(y, m - 1, d, 0, 0, 0, ms);
  return { toMillis: () => at.getTime(), toDate: () => at } as unknown as FirebaseFirestoreTypes.Timestamp;
};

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

  it('is not over at midnight once arrived at, and is over after the next date (KAN-566)', () => {
    expect(dayState(live, '2026-12-06')).toBe('live');
    expect(daysToClose([live], '2026-12-06')).toHaveLength(0);
    expect(dayState(live, '2026-12-07')).toBe('over');
    expect(daysToClose([live], '2026-12-07')).toHaveLength(1);
  });

  it("does not end when the named window's hour passes while still there", () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-05T21:30:00'));
    const morning = { ...live, window: 'morning' as const };
    expect(dayState(morning, TODAY)).toBe('live');
    expect(hasLeft(morning, TODAY, north(300))).toBe(false);
    jest.useRealTimers();
  });

  it('keeps showing an ended day, after arriving, until the date it ended on changes', () => {
    const ended = { ...live, endedAt: stamp(2) };
    expect(shownDay([ended], TODAY)?.id).toBe('o-1');
    expect(shownDay([ended], '2026-12-06')).toBeNull();
    // Ended on Sunday: its memory is shown through Sunday.
    const endedSunday = { ...live, endedAt: stamp(2, '2026-12-06') };
    expect(dayState(endedSunday, '2026-12-06')).toBe('ended');
    expect(shownDay([endedSunday], '2026-12-06')?.id).toBe('o-1');
    expect(shownDay([endedSunday], '2026-12-07')).toBeNull();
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

describe('past midnight (KAN-566)', () => {
  const SUNDAY = '2026-12-06';
  // Arrived Saturday 18:30.
  const camping = day({ arrivedAt: stamp(18.5 * 3_600_000) });
  // Home 2 km north of the day's centre.
  const HOME = north(2_000);

  afterEach(() => __resetHomeLocation());

  it('Sunday 08:00, 200 m away: still live, and shown (AC 1)', () => {
    expect(dayState(camping, SUNDAY)).toBe('live');
    expect(shownDay([camping], SUNDAY)?.id).toBe('o-1');
    expect(hasLeft(camping, SUNDAY, north(200))).toBe(false);
  });

  it('Sunday 08:00, at 4 km: left (AC 2)', () => {
    expect(hasLeft(camping, SUNDAY, north(4_000))).toBe(true);
  });

  it('never arrived: over at 00:01, closed with no memory (AC 3)', () => {
    const waiting = day();
    expect(dayState(waiting, SUNDAY)).toBe('over');
    expect(daysToClose([waiting], SUNDAY).map(o => o.id)).toEqual(['o-1']);
    expect(shownDay([{ ...waiting, endedAt: stamp(1, SUNDAY) }], SUNDAY)).toBeNull();
  });

  it('closes on Monday, and shows its memory there (AC 4)', () => {
    expect(daysToClose([camping], '2026-12-08')).toHaveLength(1);
    const closed = { ...camping, endedAt: stamp(9 * 3_600_000, '2026-12-07') };
    expect(shownDay([closed], '2026-12-07')?.id).toBe('o-1');
  });

  it('ends at Home on the next date, never on its own date (AC 5)', () => {
    setHomeLocation({ address: 'Home', ...HOME });
    expect(endsAtHome(camping, SUNDAY, HOME)).toBe(true);
    expect(endsAtHome(camping, TODAY, HOME)).toBe(false);
    expect(endsAtHome(camping, SUNDAY, north(200))).toBe(false);
  });

  it('does not end at Home when the day itself is inside the home area (AC 5)', () => {
    setHomeLocation({ address: 'Home', ...north(300) });
    expect(endsAtHome(camping, SUNDAY, north(300))).toBe(false);
  });

  it('does not end at Home without a home set', () => {
    expect(endsAtHome(camping, SUNDAY, HOME)).toBe(false);
  });

  describe('two days in a row', () => {
    it('same spot both days: the new date starts as soon as the user is there', () => {
      const sunday = day({ id: 'sun', date: SUNDAY });
      expect(arrivalFor([camping, sunday], SUNDAY, north(50))?.id).toBe('sun');
      expect(shownDay([camping, { ...sunday, arrivedAt: stamp(1, SUNDAY) }], SUNDAY)?.id).toBe('sun');
    });

    it("close spots: yesterday's lasts until the user is nearer today's", () => {
      // Sunday's spot 1 200 m north of Saturday's: inside each other's arrival radius.
      const sunday = day({ id: 'sun', date: SUNDAY, centerLat: north(1_200).lat });
      // Still at Saturday's spot: 1 200 m from Sunday's, yet nearer Saturday's.
      expect(arrivalFor([camping, sunday], SUNDAY, north(100))).toBeNull();
      expect(dayState(camping, SUNDAY)).toBe('live');
      // Walked over: nearer Sunday's now.
      expect(arrivalFor([camping, sunday], SUNDAY, north(700))?.id).toBe('sun');
    });

    it("far spots: yesterday's ends by leaving, today's starts on arriving", () => {
      const sunday = day({ id: 'sun', date: SUNDAY, centerLat: north(20_000).lat });
      expect(hasLeft(camping, SUNDAY, north(19_000))).toBe(true);
      expect(arrivalFor([camping, sunday], SUNDAY, north(19_000))?.id).toBe('sun');
      expect(arrivalFor([camping, sunday], SUNDAY, north(200))).toBeNull();
    });

    it('never switches on the wrong day: Belém both days, at the second spot on the first', () => {
      // Saturday: Jerónimos and the playground. Sunday: Padrão dos Descobrimentos, 1 km away.
      const saturday = day({ arrivedAt: stamp(10 * 3_600_000) });
      const sunday = day({ id: 'sun', date: SUNDAY, centerLat: north(1_000).lat });
      // Saturday, standing at the Padrão: Saturday stays live, Sunday waits.
      expect(arrivalFor([saturday, sunday], TODAY, north(1_000))).toBeNull();
      expect(dayState(saturday, TODAY)).toBe('live');
      expect(dayState(sunday, TODAY)).toBe('waiting');
      expect(shownDay([saturday, sunday], TODAY)?.id).toBe('o-1');
      // Sunday, at the Padrão: now it changes.
      expect(arrivalFor([saturday, sunday], SUNDAY, north(1_000))?.id).toBe('sun');
    });

    it('without yesterday live, today arrives within 1 500 m as before', () => {
      const sunday = day({ id: 'sun', date: SUNDAY, centerLat: north(1_200).lat });
      expect(arrivalFor([{ ...camping, endedAt: stamp(1, SUNDAY) }, sunday], SUNDAY, north(100))?.id).toBe('sun');
    });
  });

  it('the window never ends a day, and neither does midnight once arrived (AC 10)', () => {
    const morning = { ...camping, window: 'morning' as const };
    expect(dayState(morning, TODAY)).toBe('live');
    expect(dayState(morning, SUNDAY)).toBe('live');
  });
});
