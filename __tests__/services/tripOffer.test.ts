/**
 * tripOffer — KAN-524: far from home, outside a centre, the app asks once.
 * The decision, the quiet window and the three-showings rule.
 */
import {
  NO_TRIP_OFFER_MEMORY, TRIP_OFFER_MIN_M, ignoredToday, resolveTripOffer, showingCounted, tripCoversHere, withAnswer, withShowing,
  type TripOfferInput, type TripOfferMemory,
} from '../../src/services/tripOffer';
import type { Trip } from '../../src/types';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 10, 12);
const HERE = { lat: 38.5, lng: -9.1 };
// One degree of latitude is about 111 km.
const NORTH_40_KM = { lat: HERE.lat + 0.36, lng: HERE.lng };

const trip = (over: Partial<Trip> = {}): Trip =>
  ({
    id: 't', destination: 'Faro', placeRef: '', centerLat: HERE.lat, centerLng: HERE.lng,
    startDate: '2026-12-09', endDate: '2026-12-12', areaRadius: 10_000, ...over,
  } as unknown as Trip);

const base = (over: Partial<TripOfferInput> = {}): TripOfferInput => ({
  lantern: 'outside',
  coords: HERE,
  homeDistanceM: 150_000,
  trips: [],
  today: '2026-12-10',
  firstSession: false,
  areaNotice: false,
  answers: [],
  now: NOW,
  ...over,
});

describe('resolveTripOffer', () => {
  it('asks when far from home, outside, with no trip and nothing answered', () => {
    expect(resolveTripOffer(base())).toBe('known');
  });

  it('the distance is 100 km: 99.9 km is next door, 100 km is a trip', () => {
    expect(TRIP_OFFER_MIN_M).toBe(100_000);
    expect(resolveTripOffer(base({ homeDistanceM: 99_900 }))).toBeNull();
    expect(resolveTripOffer(base({ homeDistanceM: 100_000 }))).toBe('known');
  });

  it('never without a home or a fix', () => {
    expect(resolveTripOffer(base({ homeDistanceM: null }))).toBeNull();
    expect(resolveTripOffer(base({ coords: null }))).toBeNull();
  });

  it.each(['mall', 'trip', 'home', 'locating', 'unavailable', 'unset'] as const)(
    'never in the %s state, however far',
    lantern => { expect(resolveTripOffer(base({ lantern, homeDistanceM: 300_000 }))).toBeNull(); },
  );

  it('never during the first session', () => {
    expect(resolveTripOffer(base({ firstSession: true }))).toBeNull();
  });

  it('the wording follows the area notice: an area still being learned is "unknown"', () => {
    expect(resolveTripOffer(base({ areaNotice: true }))).toBe('unknown');
    expect(resolveTripOffer(base({ areaNotice: false }))).toBe('known');
  });

  describe('a trip that covers today here', () => {
    it('silences it', () => {
      expect(resolveTripOffer(base({ trips: [trip()] }))).toBeNull();
    });
    it('not when its dates are past, or not yet', () => {
      expect(resolveTripOffer(base({ trips: [trip({ startDate: '2026-12-01', endDate: '2026-12-09' })] }))).toBe('known');
      expect(resolveTripOffer(base({ trips: [trip({ startDate: '2026-12-11', endDate: '2026-12-14' })] }))).toBe('known');
    });
    it('not when its area is somewhere else', () => {
      expect(resolveTripOffer(base({ trips: [trip({ centerLat: HERE.lat + 1 })] }))).toBe('known');
    });
    it('a trip without dates does not cover a day', () => {
      expect(tripCoversHere([trip({ startDate: undefined, endDate: undefined })], HERE, '2026-12-10')).toBe(false);
    });
  });

  describe('the quiet window: 14 days, 30 km', () => {
    const answered = (daysAgo: number, at = HERE) =>
      [{ ...at, answeredAt: NOW - daysAgo * DAY, answer: 'notNow' as const }];

    it('answered 13 days ago within 30 km: nothing', () => {
      expect(resolveTripOffer(base({ answers: answered(13) }))).toBeNull();
    });
    it('answered 15 days ago: shown again', () => {
      expect(resolveTripOffer(base({ answers: answered(15) }))).toBe('known');
    });
    it('answered 10 days ago, 40 km away: a different place, shown', () => {
      expect(resolveTripOffer(base({ answers: answered(10, NORTH_40_KM) }))).toBe('known');
    });
    it.each(['trip', 'today', 'notNow'] as const)('any answer ("%s") silences the place', answer => {
      expect(resolveTripOffer(base({ answers: [{ ...HERE, answeredAt: NOW - DAY, answer }] }))).toBeNull();
    });
  });
});

describe('withAnswer', () => {
  it('remembers the answer and drops entries past the window', () => {
    const old = { ...HERE, answeredAt: NOW - 15 * DAY, answer: 'trip' as const };
    const memory: TripOfferMemory = { answers: [old], showing: { ...HERE, days: ['2026-12-09'] } };
    const next = withAnswer(memory, NORTH_40_KM, 'today', NOW);
    expect(next.answers).toEqual([{ ...NORTH_40_KM, answeredAt: NOW, answer: 'today' }]);
    expect(next.showing).toBeNull();
  });
});

describe('withShowing: three days unanswered, then "not now"', () => {
  const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;

  it('counts each day once', () => {
    const once = withShowing(NO_TRIP_OFFER_MEMORY, HERE, day(8));
    expect(once.showing?.days).toEqual([day(8)]);
    expect(withShowing(once, HERE, day(8))).toBe(once);
    expect(showingCounted(once, HERE, day(8))).toBe(true);
    expect(showingCounted(once, HERE, day(9))).toBe(false);
  });

  it('the row is seen on all three days; the fourth is the ignore', () => {
    let memory = NO_TRIP_OFFER_MEMORY;
    for (const n of [8, 9, 10]) {
      expect(ignoredToday(memory, HERE, day(n))).toBe(false);
      memory = withShowing(memory, HERE, day(n));
    }
    expect(ignoredToday(memory, HERE, day(10))).toBe(false);
    expect(ignoredToday(memory, HERE, day(11))).toBe(true);
    const answered = withAnswer(memory, HERE, 'notNow', NOW);
    expect(answered.showing).toBeNull();
    expect(resolveTripOffer(base({ answers: answered.answers }))).toBeNull();
  });

  it('a new place starts the count again', () => {
    let memory = withShowing(NO_TRIP_OFFER_MEMORY, HERE, day(8));
    memory = withShowing(memory, HERE, day(9));
    memory = withShowing(memory, NORTH_40_KM, day(10));
    expect(memory.showing?.days).toEqual([day(10)]);
    expect(ignoredToday(memory, NORTH_40_KM, day(11))).toBe(false);
  });
});
