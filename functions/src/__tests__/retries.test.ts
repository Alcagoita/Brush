/**
 * KAN-671: a job that failed is run again by Firebase, so a second run may not
 * give a second achievement or a second notice.
 */

const store = new Map<string, Record<string, unknown>>();
const sets: string[] = [];

const doc = (path: string): Record<string, unknown> => ({
  path,
  collection: (name: string) => collection(`${path}/${name}`),
  get: async () => ({ exists: store.has(path), data: () => store.get(path) }),
  set: async (data: Record<string, unknown>) => { sets.push(path); store.set(path, data); },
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

import { onFollowRequest } from '../onFollowRequest';
import { onSharedTaskCreated } from '../onSharedTaskCreated';
import { onCategoryCreatedRewards, onTaskCreatedRewards } from '../rewards';

const JOBS = { onTaskCreatedRewards, onCategoryCreatedRewards, onSharedTaskCreated, onFollowRequest };

const runTwice = async (job: { run: (event: never) => unknown }, params: object, data: object) => {
  const event = { params, data: { data: () => data } } as never;
  await job.run(event);
  await job.run(event);
};

beforeEach(() => { store.clear(); sets.length = 0; updates.length = 0; });

it.each(Object.entries(JOBS))('%s is run again when it fails', (_name, job) => {
  expect(job.__endpoint.eventTrigger?.retry).toBe(true);
});

it.each([
  ['first_task', onTaskCreatedRewards, { title: 'Milk' }],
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
  await runTwice(job, { uid: 'gone' }, { isBuiltIn: false });

  expect(updates).toEqual([]);
  expect(store.size).toBe(0);
});

it('leaves one notice of a shared task', async () => {
  await runTwice(onSharedTaskCreated, { recipientUid: 'u1', docId: 's1' }, { title: 'Milk', sentBy: 'u2', sentByName: 'Bob' });

  expect([...new Set(sets)]).toEqual(['pendingNotifications/u1/items/s1']);
});

it('leaves one notice of a new follower', async () => {
  await runTwice(onFollowRequest, { uid: 'u1', entryId: 'e1' }, { type: 'follow_request', fromUid: 'u2', fromDisplayName: 'Bob' });

  expect([...new Set(sets)]).toEqual(['pendingNotifications/u1/items/follow_u2']);
});
