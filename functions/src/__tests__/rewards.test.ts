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
  dayTasks?: object[];
  claimed?: boolean;
  user?: object;
  challenges?: { id: string; data: object }[];
}

function database({ task, dayTasks = [], claimed = false, user = {}, challenges = [] }: World): Firestore {
  const doc = (path: string) => ({ path, collection: (name: string) => collection(`${path}/${name}`) });
  const collection = (path: string) => ({
    doc: (id: string) => doc(`${path}/${id}`),
    where: (_field: unknown, _op: string, value: unknown) => {
      // The real one refuses an undefined value: that was the KAN-649 crash.
      if (value === undefined) { throw new Error('Cannot use "undefined" as a Firestore value'); }
      return { query: path };
    },
  });
  const found: Record<string, object | undefined> = {
    'users/u1': user,
    'users/u1/tasks/t1': task,
    'users/u1/rewardClaims/task_completion_t1': claimed ? {} : undefined,
  };
  const tx = {
    get: async (ref: { path?: string; query?: string }) => {
      if (ref.query === 'challenges') {
        return { docs: challenges.map(c => ({ ref: { path: `challenges/${c.id}` }, data: () => c.data })) };
      }
      if (ref.query) { return { docs: dayTasks.map(item => ({ data: () => item })) }; }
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
  expect(userUpdates()).not.toHaveProperty(['achievements.day_complete']);
  expect(written('users/u1/rewardClaims/task_completion_t1')).toBeDefined();
  expect(message()).toMatchObject({ type: 'achievement' });
});

it('still judges "Day complete" for a task that carries a date', async () => {
  const dated = { ...brushed, date: '2026-12-24' };

  await run({ task: dated, dayTasks: [dated] });

  expect(userUpdates()).toHaveProperty(['achievements.day_complete']);
});

it('says nothing to the app when nothing new was earned', async () => {
  await run({ task: brushed, user: { achievements: { first_brush: { earnCount: 1 } } } });

  expect(message()).toBeUndefined();
  expect(written('users/u1/rewardClaims/task_completion_t1')).toBeDefined();
});

it('reads the early bird hour from the task', async () => {
  const early = { ...brushed, completedHour: 7 };

  await run({ task: early });

  expect(userUpdates()).toHaveProperty(['achievements.early_bird']);
});

it.each([-1, 7.5, '7', 30])('gives no early bird for the hour %p, and keeps the rest', async completedHour => {
  await run({ task: { ...brushed, completedHour } });

  expect(userUpdates()).not.toHaveProperty(['achievements.early_bird']);
  expect(userUpdates()).toHaveProperty(['achievements.first_brush']);
});

it('counts nothing for a task that is gone, unless its deletion is what is being read', async () => {
  await run({ task: undefined });
  expect(writes.set).not.toHaveBeenCalled();
  expect(writes.update).not.toHaveBeenCalled();

  await run({ task: undefined }, brushed);
  expect(userUpdates()).toHaveProperty(['achievements.first_brush']);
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

describe('challenges', () => {
  const challenge = (data: object) => ({
    id: 'c1',
    data: { status: 'active', type: 'time', participants: { u1: { completedCount: 2 } }, ...data },
  });

  it('adds the brush to an active one', async () => {
    await run({ task: brushed, challenges: [challenge({})] });

    expect(written('challenges/c1')).toEqual({ 'participants.u1.completedCount': 3 });
  });

  it('closes a goal challenge the brush reaches', async () => {
    await run({ task: brushed, challenges: [challenge({ type: 'goal', goalCount: 3 })] });

    expect(written('challenges/c1')).toEqual({
      'participants.u1.completedCount': 3,
      'participants.u1.won': true,
      status: 'completed',
    });
  });

  it('leaves a finished one alone', async () => {
    await run({ task: brushed, challenges: [challenge({ status: 'completed' })] });

    expect(written('challenges/c1')).toBeUndefined();
  });
});

it('is retried by Firebase when it fails', () => {
  expect(onTaskBrushedRewards.__endpoint.eventTrigger?.retry).toBe(true);
});
