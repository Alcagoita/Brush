/**
 * places.ts — KAN-304 split + next-up selection.
 *
 * Covers: Favourites (taught) vs Your usuals (learned) never merge and dedup by
 * brand (AC4), and the single "Next up" trip selection (AC9).
 */
import { splitPlaces, nextUpTripId, nextUp, pastOutingGroups, upcomingOutings } from '../../src/services/places';
import type { LearnedBrand } from '../../src/services/learnedPlaces';
import type { TaughtPlace } from '../../src/services/firestore/taughtPlaces';
import type { Outing, Trip } from '../../src/types';

const ts = { toMillis: () => 0 } as unknown as TaughtPlace['createdAt'];
const taught = (id: string, poiType: string, name: string): TaughtPlace => ({ id, poiType, name, createdAt: ts });
const learned = (poiType: string, name: string, visitCount = 3): LearnedBrand => ({ poiType, name, visitCount });
const trip = (id: string, startDate?: string): Trip => ({ id, destination: id, startDate } as unknown as Trip);

describe('splitPlaces', () => {
  it('keeps Favourites (taught) and Your usuals (learned) as separate lists (AC4)', () => {
    const { favourites, usuals } = splitPlaces([taught('t1', 'cafe', 'Sightglass')], [learned('supermarket', 'Whole Foods')]);
    expect(favourites).toEqual([{ poiType: 'cafe', name: 'Sightglass', taught: true, id: 't1' }]);
    expect(usuals).toEqual([{ poiType: 'supermarket', name: 'Whole Foods', taught: false }]);
  });

  it('a taught brand does not also appear under usuals (explicit beats inferred)', () => {
    const { favourites, usuals } = splitPlaces([taught('t1', 'cafe', 'Sightglass')], [learned('cafe', 'sightglass', 9)]);
    expect(favourites).toHaveLength(1);
    expect(usuals).toHaveLength(0);
  });

  it('returns two empty lists for the all-empty fixture', () => {
    expect(splitPlaces([], [])).toEqual({ favourites: [], usuals: [] });
  });
});

describe('nextUpTripId', () => {
  it('returns null for no planned trips', () => {
    expect(nextUpTripId([])).toBeNull();
  });

  it('returns the only trip when there is one', () => {
    expect(nextUpTripId([trip('a', '2026-08-01')])).toBe('a');
  });

  it('picks the earliest-starting trip among several', () => {
    expect(nextUpTripId([trip('late', '2026-09-10'), trip('soon', '2026-08-02'), trip('mid', '2026-08-20')])).toBe('soon');
  });

  it('sorts trips without a start date last', () => {
    expect(nextUpTripId([trip('nodate'), trip('dated', '2026-08-02')])).toBe('dated');
  });
});

// ─── KAN-417: days out in the Trips tab ──────────────────────────────────────

const TODAY = '2026-12-04';
const at = { toMillis: () => 0, toDate: () => new Date(2026, 11, 1, 15) } as unknown as Outing['createdAt'];
const day = (id: string, date: string, over: Partial<Outing> = {}): Outing =>
  ({ id, destination: id, centerLat: 0, centerLng: 0, date, createdAt: at, ...over }) as Outing;

describe('upcomingOutings', () => {
  it('lists days not yet arrived at or ended, today or later, soonest first (AC 1, AC 3)', () => {
    const list = upcomingOutings([
      day('sat', '2026-12-05'),
      day('today', TODAY),
      day('live', TODAY, { arrivedAt: at }),
      day('ended', '2026-12-06', { endedAt: at }),
      day('gone', '2026-12-01'),
      day('later', '2027-01-10'),
    ], TODAY);
    expect(list.map(o => o.id)).toEqual(['today', 'sat', 'later']);
  });
});

describe('pastOutingGroups', () => {
  it('lists days that left a memory, by year, most recent first; never one not arrived at (AC 1, AC 6)', () => {
    const groups = pastOutingGroups([
      day('belem', '2026-11-22', { arrivedAt: at, endedAt: at }),
      day('sintra', '2026-10-03', { arrivedAt: at, endedAt: at, unplanned: true }),
      day('porto', '2025-06-01', { arrivedAt: at, endedAt: at }),
      day('never', '2026-11-20', { endedAt: at }),
      day('waiting', '2026-12-20'),
    ], TODAY);
    expect(groups.map(g => [g.year, g.outings.map(o => o.id)])).toEqual([
      ['2026', ['belem', 'sintra']],
      ['2025', ['porto']],
    ]);
  });
  it('keeps the memory of a day nobody set up, never arrived at (KAN-532)', () => {
    const groups = pastOutingGroups([day('unplanned-2026-12-01', '2026-12-01', { endedAt: at, unplanned: true })], TODAY);
    expect(groups.map(g => g.outings.map(o => o.id))).toEqual([['unplanned-2026-12-01']]);
  });
});

describe('nextUp', () => {
  it('flags the nearest waiting day (AC 2)', () => {
    expect(nextUp([trip('faro', '2026-12-20')], [day('b', '2026-12-12'), day('a', '2026-12-06')])).toEqual({ kind: 'outing', id: 'a' });
  });

  it('flags a trip that starts sooner, and only one thing ever', () => {
    expect(nextUp([trip('faro', '2026-12-05')], [day('a', '2026-12-06')])).toEqual({ kind: 'trip', id: 'faro' });
  });

  it('gives a tie to the day; a trip with no start date never beats a day', () => {
    expect(nextUp([trip('faro', '2026-12-06')], [day('a', '2026-12-06')])).toEqual({ kind: 'outing', id: 'a' });
    expect(nextUp([trip('somewhere')], [day('a', '2027-05-01')])).toEqual({ kind: 'outing', id: 'a' });
    expect(nextUp([], [])).toBeNull();
  });
});
