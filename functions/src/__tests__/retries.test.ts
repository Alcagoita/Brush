/**
 * KAN-671: a job that failed is run again by Firebase, so a second run may not
 * give a second achievement. What a second run of the friend jobs does is in
 * friends.emulator.test.ts.
 */

const store = new Map<string, Record<string, unknown>>();

const doc = (path: string): Record<string, unknown> => ({
  path,
  collection: (name: string) => collection(`${path}/${name}`),
  get: async () => ({ exists: store.has(path), data: () => store.get(path), ref: { path }, id: path.split('/').pop() }),
  set: async (data: Record<string, unknown>) => { store.set(path, data); },
});
const collection = (path: string) => ({ doc: (id: string) => doc(`${path}/${id}`) });
const tx = {
  get: (ref: { get: () => unknown }) => ref.get(),
  set: (ref: { path: string }, data: Record<string, unknown>) => { store.set(ref.path, data); },
  update: (ref: { path: string }, data: Record<string, unknown>) => {
    // As the real one: updating a document that is not there fails.
    if (!store.has(ref.path)) { throw new Error('NOT_FOUND'); }
    updates.push(data);
    const kept = store.get(ref.path) as { achievements?: object };
    const earned = Object.entries(data).filter(([key]) => key.startsWith('achievements.'));
    kept.achievements = { ...kept.achievements, ...Object.fromEntries(earned.map(([key, value]) => [key.slice(13), value])) };
  },
};
const updates: Record<string, unknown>[] = [];

jest.mock('firebase-admin', () => {
  const actual = jest.requireActual('firebase-admin');
  const firestore = Object.assign(
    () => ({ collection, runTransaction: (run: (t: unknown) => unknown) => run(tx) }),
    { FieldValue: actual.firestore.FieldValue, FieldPath: actual.firestore.FieldPath },
  );
  return { firestore };
});

import { onFriendNotice } from '../friendNotices';
import { onFriendTaskChanged } from '../friendTasks';
import { onUsernameClaimed } from '../friends';
import { awardOnboardingBonus, onCategoryCreatedRewards, onTaskBrushedRewards, onTaskCreatedRewards } from '../rewards';

const JOBS = { onTaskCreatedRewards, onCategoryCreatedRewards, onFriendNotice, onFriendTaskChanged, onUsernameClaimed };

const runTwice = async (job: { run: (event: never) => unknown }, params: object, data: object) => {
  const event = { params, data: { data: () => data } } as never;
  await job.run(event);
  await job.run(event);
};

beforeEach(() => { store.clear(); updates.length = 0; });

it.each(Object.entries(JOBS))('%s is run again when it fails', (_name, job) => {
  expect(job.__endpoint.eventTrigger?.retry).toBe(true);
});

const task = { title: 'Milk', done: false, createdAt: { toMillis: () => 1000 } };

it('acknowledges older onboarding calls without points, achievements or notices', async () => {
  store.set('users/u1', { onboardingDone: true });
  store.set('users/u1/tasks/t1', task);
  const request = { auth: { uid: 'u1' }, data: { taskId: 't1' } } as never;

  await expect(awardOnboardingBonus.run(request)).resolves.toEqual({ ok: true });

  expect(updates).toEqual([]);
  expect(store.size).toBe(2);
});

it.each([
  { kind: 'keepsake' },
  { kind: 'birthday' },
  { title: '   ' },
  { title: 42 },
  { done: undefined },
  { createdAt: null },
])('does not award or announce a first task for %j, even on retry', async invalid => {
  store.set('users/u1', {});

  await runTwice(onTaskCreatedRewards, { uid: 'u1' }, { ...task, ...invalid });

  expect(updates).toEqual([]);
  expect(store.size).toBe(1);
});

it.each([
  ['first_task', onTaskCreatedRewards, task],
  ['custom_cat', onCategoryCreatedRewards, { name: 'Garden', isBuiltIn: false }],
])('gives "%s" once', async (id, job, data) => {
  store.set('users/u1', {});

  await runTwice(job, { uid: 'u1' }, data);

  expect(updates).toHaveLength(1);
  expect(updates[0]).toHaveProperty([`achievements.${id}`]);
});

it.each([
  ['first task', onTaskCreatedRewards],
  ['own category', onCategoryCreatedRewards],
])('ends quietly for the %s of a deleted account', async (_name, job) => {
  await runTwice(job, { uid: 'gone' }, { ...task, isBuiltIn: false });

  expect(updates).toEqual([]);
  expect(store.size).toBe(0);
});

it.each([{}, { completedDay: '2026-12-29', completedDayAtMs: 1000 }])(
  'acknowledges a deleted account’s uncounted brush twice without writes %j', async day => {
    const before = { ...task, done: true, completedHour: 10, completedAt: { toMillis: () => 1000 }, ...day };
    const event = {
      params: { uid: 'gone', taskId: 't1' },
      data: { before: { data: () => before }, after: { data: () => undefined } },
    } as never;

    await onTaskBrushedRewards.run(event);
    await onTaskBrushedRewards.run(event);
    expect(updates).toEqual([]);
    expect(store.size).toBe(0);
  },
);
