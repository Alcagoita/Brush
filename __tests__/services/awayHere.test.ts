/**
 * awayHere — KAN-532 part 1: far from home, outside a centre, what on the
 * list can be done around here. Rules and pacing.
 */
import {
  AWAY_IGNORE_LIMIT, AWAY_MIN_M, AWAY_QUIET_DAYS, NO_PACE, awayKinds, awayTasks, paceForToday, paceTapped,
  type AwayInput,
} from '../../src/services/awayHere';
import type { NearbyPlace } from '../../src/services/maps';
import type { Task } from '../../src/types';
import { addLocalDays } from '../../src/utils/date';

const task = (id: string, poi: string, over: Partial<Task> = {}): Task =>
  ({ id, title: id, category: 'errands', done: false, poi, createdAt: {}, ...over } as unknown as Task);
const place = (id: string, distanceMeters: number, brand?: string): NearbyPlace =>
  ({ placeId: id, name: id, lat: 0, lng: 0, distanceMeters, brand } as NearbyPlace);

const base = (over: Partial<AwayInput> = {}): AwayInput => ({
  lantern: 'outside',
  homeDistanceM: 6_000,
  hasDayToday: false,
  areaNotice: false,
  areaName: 'Sintra',
  tasks: [task('cash', 'atm'), task('meds', 'pharmacy'), task('bread', 'bakery')],
  nearby: {},
  inReach: { atm: [place('a', 800)], pharmacy: [place('p', 1_200)], bakery: [] },
  ...over,
});

describe('awayTasks', () => {
  it('names the tasks a known place within reach can do', () => {
    expect(awayTasks(base())?.map(t => t.id)).toEqual(['cash', 'meds']);
  });

  it('is null inside a centre, and in every state but outside', () => {
    for (const lantern of ['mall', 'home', 'trip', 'locating', 'unavailable', 'unset'] as const) {
      expect(awayTasks(base({ lantern }))).toBeNull();
    }
  });

  it('is null 4 km from home, and without a home', () => {
    expect(awayTasks(base({ homeDistanceM: 4_000 }))).toBeNull();
    expect(awayTasks(base({ homeDistanceM: null }))).toBeNull();
    expect(awayTasks(base({ homeDistanceM: AWAY_MIN_M }))).not.toBeNull();
  });

  it('is null for one matching task', () => {
    expect(awayTasks(base({ inReach: { atm: [place('a', 800)] } }))).toBeNull();
  });

  it('does not count a task Nearby already shows', () => {
    expect(awayTasks(base({ nearby: { atm: [place('a', 150)] } }))).toBeNull();
  });

  it('is null with a day live or waiting today', () => {
    expect(awayTasks(base({ hasDayToday: true }))).toBeNull();
  });

  it('is null while the app is on its fallback or still learning the area', () => {
    expect(awayTasks(base({ areaNotice: true }))).toBeNull();
  });

  it('is null without an area name to give the card', () => {
    expect(awayTasks(base({ areaName: null }))).toBeNull();
  });

  it('a brand task needs a place of that brand', () => {
    const tasks = [task('cash', 'atm'), task('gym', 'gym', { poiBrand: 'Fitness Hut' })];
    expect(awayTasks(base({ tasks, inReach: { atm: [place('a', 800)], gym: [place('g', 900, 'Solinca')] } }))).toBeNull();
    expect(awayTasks(base({ tasks, inReach: { atm: [place('a', 800)], gym: [place('g', 900, 'Fitness Hut')] } }))?.length).toBe(2);
  });

  it('never counts done tasks or tasks already on a day', () => {
    const tasks = [task('cash', 'atm', { done: true }), task('meds', 'pharmacy', { outingId: 'o-1' }), task('x', 'atm')];
    expect(awayTasks(base({ tasks }))).toBeNull();
  });
});

describe('awayKinds', () => {
  it('asks the cache only for the open kinds, and nothing when the row cannot show', () => {
    expect(awayKinds(base()).sort()).toEqual(['atm', 'bakery', 'pharmacy']);
    expect(awayKinds(base({ lantern: 'mall' }))).toEqual([]);
  });
});

describe('pacing', () => {
  const TODAY = '2026-12-07';
  const day = (n: number) => addLocalDays(TODAY, n)!;

  it('shows once per calendar day', () => {
    const first = paceForToday(NO_PACE, TODAY);
    expect(first.show).toBe(true);
    const again = paceForToday(first.next, TODAY);
    expect(again.show).toBe(true);
    expect(again.next).toBe(first.next);
  });

  it(`rests ${AWAY_QUIET_DAYS} days after ${AWAY_IGNORE_LIMIT} days shown and not tapped`, () => {
    let pace = NO_PACE;
    for (let i = 0; i < AWAY_IGNORE_LIMIT; i++) {
      const r = paceForToday(pace, day(i));
      expect(r.show).toBe(true);
      pace = r.next;
    }
    const rest = paceForToday(pace, day(AWAY_IGNORE_LIMIT));
    expect(rest.show).toBe(false);
    expect(paceForToday(rest.next, day(AWAY_IGNORE_LIMIT + AWAY_QUIET_DAYS - 1)).show).toBe(false);
    expect(paceForToday(rest.next, day(AWAY_IGNORE_LIMIT + AWAY_QUIET_DAYS)).show).toBe(true);
  });

  it('a tap means nothing is being ignored', () => {
    let pace = paceForToday(NO_PACE, day(0)).next;
    pace = paceForToday(pace, day(1)).next;
    pace = paceTapped(pace, day(1));
    for (let i = 2; i < 2 + AWAY_IGNORE_LIMIT; i++) {
      const r = paceForToday(pace, day(i));
      expect(r.show).toBe(true);
      pace = r.next;
    }
  });
});
