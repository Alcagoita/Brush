/**
 * KAN-644: the rules no longer check a task's fields, so points are only given
 * for a brush the function can read.
 */

import type { Firestore, Timestamp } from 'firebase-admin/firestore';
import { runTaskCompletionRewards } from '../rewards';

const at = (ms: number) => ({ toMillis: () => ms }) as Timestamp;
const writes = { update: jest.fn(), set: jest.fn() };

/** One user with one task, and the tasks sharing its day. */
function database(task: object, dayTasks: object[] = [task]): Firestore {
  const doc = (path: string) => ({ path, collection: (name: string) => collection(`${path}/${name}`) });
  const collection = (path: string) => ({ doc: (id: string) => doc(`${path}/${id}`), where: () => ({ query: true }) });
  const tx = {
    get: async (ref: { path?: string; query?: boolean }) => {
      if (ref.query) { return { docs: dayTasks.map(item => ({ data: () => item })) }; }
      const found = ref.path === 'users/u1/tasks/t1' ? task : undefined;
      return { exists: !!found, data: () => found };
    },
    ...writes,
  };
  return { collection, runTransaction: (run: (t: unknown) => unknown) => run(tx) } as unknown as Firestore;
}

const run = (db: Firestore) => runTaskCompletionRewards('u1', { taskId: 't1', completedHour: 12 }, db);

beforeEach(() => jest.clearAllMocks());

it.each([
  ['done is not a boolean', { done: 'yes', completedAt: at(1) }],
  ['completedAt is not a time', { done: true, completedAt: 'yesterday' }],
])('gives nothing when %s', async (_name, task) => {
  await expect(run(database(task))).rejects.toMatchObject({ code: 'failed-precondition' });
  expect(writes.update).not.toHaveBeenCalled();
  expect(writes.set).not.toHaveBeenCalled();
});

it('rewards a real brush whose other fields cannot be read, without throwing', async () => {
  const task = { done: true, completedAt: at(10), createdAt: 'long ago', poi: { not: 'a type' } };

  const result = await run(database(task, [task, { done: 'yes' }]));

  expect(result.totalPoints).toBeGreaterThan(0);
  const [, updates] = writes.update.mock.calls[0];
  expect(updates).toHaveProperty(['achievements.first_brush']);
  // The other task of the day is not brushed, and a junk type counts for none.
  expect(updates).not.toHaveProperty(['achievements.day_complete']);
  expect(updates).not.toHaveProperty('brushedPoiTypes');
});
