/**
 * KAN-649: a brush is counted by the server when it arrives.
 * KAN-644: the rules no longer check a task's fields, so only what the function
 * can read is counted.
 */

import type { Firestore, Timestamp } from 'firebase-admin/firestore';
import { brushToCount, onTaskBrushedRewards, runTaskCompletionRewards } from '../rewards';

const at = (ms: number) => ({ toMillis: () => ms }) as Timestamp;
const writes = { update: jest.fn(), set: jest.fn() };

interface World {
  /** The task as the server holds it now; undefined when it is gone. */
  task?: object;
  /** Tasks counted before KAN-684. */
  claims?: number;
  claimed?: boolean;
  user?: object | null;
  challenges?: { id: string; data: object }[];
}

function database({ task, claims = 0, claimed = false, user = {}, challenges = [] }: World): Firestore {
  const doc = (path: string) => ({ path, collection: (name: string) => collection(`${path}/${name}`) });
  const collection = (path: string) => ({
    doc: (id: string) => doc(`${path}/${id}`),
    where: (_field: unknown, _op: string, value: unknown) => {
      // The real one refuses an undefined value: that was the KAN-649 crash.
      if (value === undefined) { throw new Error('Cannot use "undefined" as a Firestore value'); }
      return { query: path, count: () => ({ count: path }) };
    },
  });
  const found: Record<string, object | undefined> = {
    'users/u1': user ?? undefined,
    'users/u1/tasks/t1': task,
    'users/u1/rewardClaims/task_completion_t1': claimed ? {} : undefined,
  };
  const tx = {
    get: async (ref: { path?: string; query?: string; count?: string }) => {
      if (ref.query === 'challenges') {
        return { docs: challenges.map(c => ({ ref: { path: `challenges/${c.id}` }, data: () => c.data })) };
      }
      if (ref.count) { return { data: () => ({ count: claims }) }; }
      const data = found[ref.path!];
      return { exists: !!data, data: () => data };
    },
    ...writes,
  };
  return { collection, runTransaction: (run: (t: unknown) => unknown) => run(tx) } as unknown as Firestore;
}

const brushed = { title: 'Milk', done: true, completedAt: at(10) };
const run = (world: World, deleted?: object) =>
  runTaskCompletionRewards('u1', 't1', deleted as never, database(world));

const written = (path: string) =>
  [...writes.update.mock.calls, ...writes.set.mock.calls]
    .find(([ref]) => (ref as { path: string }).path === path)?.[1];
const userUpdates = () => written('users/u1');
const message = () => written('pendingNotifications/u1/items/achievement_t1');

beforeEach(() => jest.clearAllMocks());

it('counts a task with no date: achievement, points, claim and a word to the app', async () => {
  await run({ task: brushed });

  expect(userUpdates()).toHaveProperty(['achievements.first_brush']);
  expect(userUpdates()).toHaveProperty('totalPoints');
  expect(written('users/u1/rewardClaims/task_completion_t1')).toBeDefined();
  expect(message()).toMatchObject({ type: 'achievement' });
});

it('says nothing to the app when nothing new was earned', async () => {
  await run({ task: brushed, user: { achievements: { first_brush: { earnCount: 1 } } } });

  expect(message()).toBeUndefined();
  expect(written('users/u1/rewardClaims/task_completion_t1')).toBeDefined();
});

it('counts nothing for a task that is gone, unless its deletion is what is being read', async () => {
  await run({ task: undefined });
  expect(writes.set).not.toHaveBeenCalled();
  expect(writes.update).not.toHaveBeenCalled();

  await run({ task: undefined }, brushed);
  expect(userUpdates()).toHaveProperty(['achievements.first_brush']);
});

it('writes nothing for a missing account on deletion or a delayed brush', async () => {
  await run({ user: null }, brushed);
  await run({ user: null, task: brushed });
  expect(writes.update).not.toHaveBeenCalled();
  expect(writes.set).not.toHaveBeenCalled();
});

describe('brushToCount', () => {
  const open = { done: false };
  const done = { done: true, completedAt: at(10), completedHour: 10 };

  it('counts a new brush from the task itself', () => {
    expect(brushToCount(open, done)).toEqual({});
  });

  it('counts the deletion of a brushed task from the deleted copy', () => {
    expect(brushToCount(done, undefined)).toEqual({ deleted: done });
  });

  it.each([
    ['an undo', done, open],
    ['deleting an undone task', open, undefined],
    ['deleting a task brushed before the hour was saved', { done: true, completedAt: at(10) }, undefined],
    ['another change to a brushed task', done, { ...done, title: 'Oat milk' }],
  ])('counts nothing for %s', (_name, before, after) => {
    expect(brushToCount(before, after)).toBeNull();
  });
});

it.each([
  ['already counted', { task: brushed, claimed: true }],
  ['undone again', { task: { title: 'Milk', done: false } }],
  ['a birthday', { task: { ...brushed, kind: 'birthday' } }],
  ['done is not a boolean', { task: { ...brushed, done: 'yes' } }],
  ['completedAt is not a time', { task: { ...brushed, completedAt: 'yesterday' } }],
])('gives nothing, without failing, when %s', async (_name, world) => {
  await run(world);

  expect(writes.update).not.toHaveBeenCalled();
  expect(writes.set).not.toHaveBeenCalled();
});

it('counts other fields it cannot read as nothing, without throwing', async () => {
  const task = { ...brushed, createdAt: 'long ago', poi: { not: 'a type' } };

  await run({ task }, task);

  expect(userUpdates()).not.toHaveProperty('brushedPoiTypes');
});

it('counts the brush in a running challenge', async () => {
  const data = { status: 'active', type: 'time', startsAt: at(1), participants: { u1: { completedCount: 2, joinedAt: at(5) } } };

  await run({ task: brushed, challenges: [{ id: 'c1', data }] });

  expect(written('challenges/c1')).toEqual({ 'participants.u1.completedCount': 3 });
});

// ─── KAN-684 ──────────────────────────────────────────────────────────────────

const DAY = 86_400_000;
const earned = () => Object.entries(userUpdates() ?? {})
  .filter(([key, value]) => key.startsWith('achievements.') && (value as { earnCount: number }).earnCount === 1)
  .map(([key]) => key.slice('achievements.'.length));
const near = (poi: string, more: object = {}) =>
  ({ ...brushed, poi, completedPoiType: poi, completedPlaceId: 'p1', ...more });

it.each([
  ['sushi', near('restaurant', { completedFood: 'sushi' })],
  ['pizza', near('restaurant', { completedFood: 'italian' })],
  ['bakery', near('bakery')],
  ['fresh_cut', near('hairdresser')],
  ['landmark', near('heritage_landmark')],
  ['coffee_first', near('cafe', { completedHour: 8 })],
  ['coffee_first', near('cafe', { completedHour: 3 })],
  ['before_birds', { ...brushed, completedHour: 4 }],
  ['night_owl', { ...brushed, completedHour: 0 }],
  ['night_owl', { ...brushed, completedHour: 22 }],
  ['long_wait', { ...brushed, createdAt: at(0), completedAt: at(30 * DAY) }],
  ['far_10', { ...brushed, strokeFromHomeM: 10_001 }],
  ['far_100', { ...brushed, strokeFromHomeM: 100_001 }],
  ['all_over', { ...brushed, strokeApartM: 8_001 }],
  ['trip_task', { ...brushed, tripId: 'trip1' }],
  ['day_out', { ...brushed, outingId: 'o1' }],
])('gives %s', async (id, task) => {
  await run({ task });
  expect(earned()).toContain(id);
});

it.each([
  ['a place only on the task, not near it', { ...brushed, poi: 'bakery' }, 'bakery'],
  ['a restaurant that does not serve it', near('restaurant'), 'sushi'],
  ['half past three at night', { ...brushed, completedHour: 3 }, 'before_birds'],
  ['exactly 10 km, which is not more than 10', { ...brushed, strokeFromHomeM: 10_000 }, 'far_10'],
  ['7 in the morning', { ...brushed, completedHour: 7 }, 'before_birds'],
  ['an hour that is no hour', { ...brushed, completedHour: 30 }, 'night_owl'],
  ['a distance that is no number', { ...brushed, strokeFromHomeM: '200000' }, 'far_100'],
])('gives nothing for %s', async (_name, task, id) => {
  await run({ task });
  expect(earned()).toContain('first_brush');
  expect(earned()).not.toContain(id);
});

it('counts up to the fifth café, and gives each achievement once', async () => {
  await run({ task: near('cafe'), user: { achievements: { the_usual: { earnCount: 0, progress: 3 } } } });
  expect(userUpdates()).toMatchObject({ 'achievements.the_usual': { earnCount: 0, progress: 4, earnedAt: null } });

  jest.clearAllMocks();
  await run({ task: near('cafe'), user: { achievements: { the_usual: { earnCount: 0, progress: 4 } } } });
  expect(earned()).toContain('the_usual');

  jest.clearAllMocks();
  await run({ task: near('cafe'), user: { achievements: { the_usual: { earnCount: 1, progress: 5 } } } });
  expect(userUpdates()).not.toHaveProperty(['achievements.the_usual']);
});

it('keeps learning kinds of place after the third (it used to stop there)', async () => {
  const brushedPoiTypes = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  await run({ task: { ...brushed, poi: 'park' }, user: { brushedPoiTypes, achievements: { out_about: { earnCount: 1, progress: 3 } } } });
  expect(userUpdates()).toMatchObject({ brushedPoiTypes: [...brushedPoiTypes, 'park'] });
  expect(earned()).toContain('ten_kinds');
});

it('counts the tasks brushed before there were stroke achievements', async () => {
  await run({ task: brushed, claims: 49 });
  expect(earned()).toEqual(expect.arrayContaining(['strokes_10', 'strokes_50']));
  expect(userUpdates()).toMatchObject({ 'achievements.strokes_250': { progress: 50, earnCount: 0 } });
});

it('finds three within an hour, also when they arrive out of order', async () => {
  const minutes = (n: number) => n * 60_000;
  await run({ task: { ...brushed, completedAt: at(minutes(130)) }, user: { lastStrokes: [minutes(100), minutes(155)] } });
  expect(earned()).toContain('three_in_one');

  jest.clearAllMocks();
  await run({ task: { ...brushed, completedAt: at(minutes(200)) }, user: { lastStrokes: [minutes(100), minutes(155)] } });
  expect(earned()).not.toContain('three_in_one');
});

it('finds a late one that belongs beside the oldest it holds', async () => {
  const lastStrokes = [0, 20, 120, 240, 360, 480, 600, 720, 840, 960].map(n => n * 60_000);
  await run({ task: { ...brushed, completedAt: at(40 * 60_000) }, user: { lastStrokes } });
  expect(earned()).toContain('three_in_one');
});

it('never lets the kinds of place grow without end, nor a bad list stop the rest', async () => {
  await run({ task: { ...brushed, poi: 'park' }, user: { brushedPoiTypes: ['a'], achievements: { twenty_kinds: { earnCount: 1 } } } });
  expect(userUpdates()).not.toHaveProperty('brushedPoiTypes');

  jest.clearAllMocks();
  await run({ task: { ...brushed, poi: 'x'.repeat(65) } });
  expect(userUpdates()).not.toHaveProperty('brushedPoiTypes');

  jest.clearAllMocks();
  await run({ task: { ...brushed, poi: 'park' }, user: { lastStrokes: 5, brushedPoiTypes: 'park' } });
  expect(earned()).toContain('first_brush');
  expect(userUpdates()).toMatchObject({ brushedPoiTypes: ['park'] });
});

it('gives nothing any more for the retired ones', async () => {
  await run({ task: { ...brushed, date: '2026-12-24', completedHour: 7, poi: 'park' }, user: { currentStreak: 5, totalPoints: 500 } });
  for (const id of ['early_bird', 'day_complete', 'on_a_roll', 'explorer', 'centurion']) {
    expect(userUpdates()).not.toHaveProperty([`achievements.${id}`]);
  }
});

it('is retried by Firebase when it fails', () => {
  expect(onTaskBrushedRewards.__endpoint.eventTrigger?.retry).toBe(true);
});
