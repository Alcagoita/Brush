/**
 * tripOffer — KAN-524: far from home, the row waits four hours in a new area,
 * stays a day, and "Not for this area" is the one answer kept for good.
 */
import {
  NO_TRIP_OFFER_MEMORY, TRIP_OFFER_MIN_M, TRIP_OFFER_SHOWN_MS, TRIP_OFFER_STALE_MS, TRIP_OFFER_WAIT_MS,
  isBlocked, mergeMemory, nextTripOfferCheck, stepTripOffer, tripCoversHere, withAnswered, withBlocked,
  type TripOfferInput, type TripOfferMemory, type TripOfferNote,
} from '../../src/services/tripOffer';
import type { Trip } from '../../src/types';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 10, 12);
const HERE = { lat: 38.5, lng: -9.1 };
// One degree of latitude is about 111 km.
const NORTH_4_KM = { lat: HERE.lat + 0.036, lng: HERE.lng };
const NORTH_6_KM = { lat: HERE.lat + 0.054, lng: HERE.lng };

const trip = (over: Partial<Trip> = {}): Trip =>
  ({
    id: 't', destination: 'Faro', placeRef: '', centerLat: HERE.lat, centerLng: HERE.lng,
    startDate: '2026-12-09', endDate: '2026-12-12', areaRadius: 10_000, ...over,
  } as unknown as Trip);

const note = (over: Partial<TripOfferNote> = {}): TripOfferNote =>
  ({ name: 'Vila Serena', ...HERE, firstSeenAt: NOW - 5 * HOUR, ...over });
const memory = (n: TripOfferNote | null = note(), blocked: { lat: number; lng: number }[] = []): TripOfferMemory => ({ note: n, blocked });

const base = (over: Partial<TripOfferInput> = {}): TripOfferInput => ({
  lantern: 'outside',
  coords: HERE,
  areaName: 'Vila Serena',
  online: true,
  homeDistanceM: 150_000,
  trips: [],
  today: '2026-12-10',
  firstSession: false,
  dayOutToday: false,
  slotFree: true,
  memory: memory(),
  now: NOW,
  ...over,
});

describe('a new area', () => {
  it('starts a note and waits: nothing shows the first time', () => {
    const step = stepTripOffer(base({ memory: NO_TRIP_OFFER_MEMORY }));
    expect(step.show).toBe(false);
    expect(step.note).toEqual({ name: 'Vila Serena', ...HERE, firstSeenAt: NOW });
  });

  it('more than 5 km from the noted place is a new area: the note is replaced', () => {
    const old = note({ answered: true, shownAt: NOW - 2 * HOUR });
    const step = stepTripOffer(base({ coords: NORTH_6_KM, areaName: 'Sintra', memory: memory(old) }));
    expect(step.show).toBe(false);
    expect(step.note).toEqual({ name: 'Sintra', ...NORTH_6_KM, firstSeenAt: NOW });
  });

  it('within 5 km it is the same place: the note stays', () => {
    const step = stepTripOffer(base({ coords: NORTH_4_KM }));
    expect(step.note).toEqual({ ...note(), shownAt: NOW });
    expect(step.show).toBe(true);
  });

  it('a note a fortnight old is a stay long over: the same city starts again', () => {
    const old = note({ firstSeenAt: NOW - TRIP_OFFER_STALE_MS, answered: true });
    const step = stepTripOffer(base({ memory: memory(old) }));
    expect(step.show).toBe(false);
    expect(step.note).toEqual({ name: 'Vila Serena', ...HERE, firstSeenAt: NOW });
  });
});

describe('the wait and the day', () => {
  it('shows only once four hours have passed since the first sighting', () => {
    expect(stepTripOffer(base({ memory: memory(note({ firstSeenAt: NOW - TRIP_OFFER_WAIT_MS + 1 })) })).show).toBe(false);
    expect(stepTripOffer(base({ memory: memory(note({ firstSeenAt: NOW - TRIP_OFFER_WAIT_MS })) })).show).toBe(true);
  });

  it('the first showing is written down', () => {
    expect(stepTripOffer(base()).note).toEqual({ ...note(), shownAt: NOW });
  });

  it('a row hidden behind another is no showing: the day does not start', () => {
    const mem = memory();
    const step = stepTripOffer(base({ slotFree: false, memory: mem }));
    expect(step.show).toBe(false);
    expect(step.note).toBe(mem.note);
  });

  it('stays up to 24 hours from the first showing, then it is ignored for the stay', () => {
    const shown = (ago: number) => memory(note({ shownAt: NOW - ago }));
    expect(stepTripOffer(base({ memory: shown(TRIP_OFFER_SHOWN_MS - 1) })).show).toBe(true);
    expect(stepTripOffer(base({ memory: shown(TRIP_OFFER_SHOWN_MS) })).show).toBe(false);
  });

  it('an answer keeps it away for the rest of the stay', () => {
    expect(stepTripOffer(base({ memory: withAnswered(memory()) })).show).toBe(false);
  });
});

describe('the gates', () => {
  it('asks when everything holds', () => {
    expect(stepTripOffer(base()).show).toBe(true);
  });

  it('the distance is 100 km: 99.9 km is next door, 100 km is a trip', () => {
    expect(TRIP_OFFER_MIN_M).toBe(100_000);
    expect(stepTripOffer(base({ homeDistanceM: 99_900 })).show).toBe(false);
    expect(stepTripOffer(base({ homeDistanceM: 100_000 })).show).toBe(true);
  });

  it.each([
    ['without a home', { homeDistanceM: null }],
    ['without a fix', { coords: null }],
    ['without a place name', { areaName: null }],
    ['offline', { online: false }],
    ['on the first session', { firstSession: true }],
    ['while a day out is live or waiting for today', { dayOutToday: true }],
  ] as const)('never %s', (_label, over) => {
    expect(stepTripOffer(base(over as Partial<TripOfferInput>))).toEqual({ note: base().memory.note, show: false });
  });

  it.each(['mall', 'trip', 'home', 'locating', 'unavailable', 'unset'] as const)(
    'never in the %s state, however far',
    lantern => { expect(stepTripOffer(base({ lantern, homeDistanceM: 300_000 })).show).toBe(false); },
  );

  describe('a trip that covers today here', () => {
    it('silences it', () => {
      expect(stepTripOffer(base({ trips: [trip()] })).show).toBe(false);
    });
    it('not when its dates are past, or not yet', () => {
      expect(stepTripOffer(base({ trips: [trip({ startDate: '2026-12-01', endDate: '2026-12-09' })] })).show).toBe(true);
      expect(stepTripOffer(base({ trips: [trip({ startDate: '2026-12-11', endDate: '2026-12-14' })] })).show).toBe(true);
    });
    it('not when its area is somewhere else', () => {
      expect(stepTripOffer(base({ trips: [trip({ centerLat: HERE.lat + 1 })] })).show).toBe(true);
    });
    it('a trip without dates does not cover a day', () => {
      expect(tripCoversHere([trip({ startDate: undefined, endDate: undefined })], HERE, '2026-12-10')).toBe(false);
    });
  });
});

describe('leaving the stay', () => {
  it('a position outside the noted area clears the note, even where no new note can start', () => {
    const near = stepTripOffer(base({ coords: NORTH_6_KM, homeDistanceM: 20_000 }));
    expect(near).toEqual({ note: null, show: false });
    expect(stepTripOffer(base({ coords: NORTH_6_KM, online: false })).note).toBeNull();
  });

  it('the same area keeps the note, whatever else blocks the row', () => {
    const mem = memory();
    expect(stepTripOffer(base({ homeDistanceM: 20_000, memory: mem })).note).toBe(mem.note);
  });
});

describe('nextTripOfferCheck', () => {
  it('names the next moment the clock alone changes the answer', () => {
    expect(nextTripOfferCheck(note({ firstSeenAt: NOW - HOUR }), NOW)).toBe(3 * HOUR);
    expect(nextTripOfferCheck(note({ shownAt: NOW - 2 * HOUR }), NOW)).toBe(22 * HOUR);
  });
  it('nothing pending without a note or after an answer', () => {
    expect(nextTripOfferCheck(null, NOW)).toBeNull();
    expect(nextTripOfferCheck(note({ answered: true }), NOW)).toBeNull();
  });
});

describe('"Not for this area"', () => {
  it('is kept for good: the row never shows within 5 km of it, and no note is started there', () => {
    const blocked = withBlocked(NO_TRIP_OFFER_MEMORY, HERE);
    const step = stepTripOffer(base({ memory: blocked, coords: NORTH_4_KM }));
    expect(step).toEqual({ note: null, show: false });
  });

  it('another area still shows it', () => {
    const blocked = withBlocked(memory(), HERE);
    const step = stepTripOffer(base({ memory: blocked, coords: NORTH_6_KM }));
    expect(step.note?.firstSeenAt).toBe(NOW);
  });

  it('is remembered once, and ends the stay', () => {
    const once = withBlocked(memory(), HERE);
    expect(once.blocked).toEqual([HERE]);
    expect(once.note?.answered).toBe(true);
    expect(withBlocked(once, NORTH_4_KM).blocked).toHaveLength(1);
    expect(isBlocked(once.blocked, NORTH_6_KM)).toBe(false);
  });
});

describe('mergeMemory: the phone and Firebase as one', () => {
  it('keeps every dismissed centre, once: identical ones are one, near ones both stay', () => {
    const merged = mergeMemory(memory(null, [HERE]), memory(null, [HERE, NORTH_4_KM, NORTH_6_KM]));
    expect(merged.blocked).toEqual([HERE, NORTH_4_KM, NORTH_6_KM]);
  });

  it('two copies of one stay keep the answer and the earliest showing', () => {
    const a = note({ shownAt: NOW - 3 * HOUR });
    const b = note({ shownAt: NOW - 4 * HOUR, answered: true });
    expect(mergeMemory(memory(a), memory(b)).note).toEqual({ ...a, shownAt: NOW - 4 * HOUR, answered: true });
    expect(mergeMemory(memory(b), memory(a)).note).toEqual({ ...a, shownAt: NOW - 4 * HOUR, answered: true });
  });

  it('keeps the newer note', () => {
    const older = note({ firstSeenAt: NOW - 2 * HOUR });
    const newer = note({ name: 'Sintra', ...NORTH_6_KM, firstSeenAt: NOW });
    expect(mergeMemory(memory(older), memory(newer)).note).toBe(newer);
    expect(mergeMemory(memory(newer), memory(older)).note).toBe(newer);
    expect(mergeMemory(memory(null), memory(older)).note).toBe(older);
  });

  it('nothing remote leaves the phone as it is', () => {
    const local = memory();
    expect(mergeMemory(local, null)).toBe(local);
  });
});
