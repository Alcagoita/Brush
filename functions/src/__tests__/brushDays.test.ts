import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';
import { syncBrushDay } from '../brushDays';

const today = '2026-12-30';
const tomorrow = '2026-12-31';
const brush = { done: true, completedDay: today, completedAt: Timestamp.fromDate(new Date('2026-12-31T02:00:00Z')) };
const undo = { done: false, completedDay: null };
const taskPath = 'users/u/tasks/t';
const claimPath = 'users/u/brushDayClaims/t';
const dayPath = (date: string) => `users/u/brushDays/${date}`;

const rows = new Map<string, DocumentData>();
function doc(path: string) {
  return { path, collection: (name: string) => ({ doc: (id: string) => doc(`${path}/${name}/${id}`) }) };
}
const get = ({ path }: { path: string }) => ({
  exists: rows.has(path),
  data: () => rows.get(path),
  get: (field: string) => rows.get(path)?.[field],
});
const tx = {
  get,
  getAll: (...refs: { path: string }[]) => refs.map(get),
  set: ({ path }: { path: string }, value: DocumentData) => rows.set(path, value),
};
const db = {
  collection: (name: string) => ({ doc: (id: string) => doc(`${name}/${id}`) }),
  runTransaction: (run: (transaction: typeof tx) => Promise<void>) => run(tx),
} as unknown as Firestore;
const send = (before?: DocumentData, after?: DocumentData) => syncBrushDay(db, 'u', 't', before, after);
const count = (date: string) => rows.get(dayPath(date))?.count;

beforeEach(() => { rows.clear(); });

it('counts the local day once across UTC midnight and takes it back once even on late delivery', async () => {
  rows.set(taskPath, brush);
  await send(undo, brush);
  await send(undo, brush);
  expect(count(today)).toBe(1);
  expect(count(tomorrow)).toBeUndefined();

  rows.set(taskPath, undo);
  await send(undo, brush);
  await send(brush, undo);
  expect(count(today)).toBe(0);
  expect(rows.get(claimPath)).toEqual({ date: null });
});

it('moves one contribution when an offline re-brush wins before the undo job runs', async () => {
  rows.set(dayPath(today), { count: 2 });
  rows.set(taskPath, brush);
  await send(undo, brush);
  const later = { ...brush, completedDay: tomorrow };
  rows.set(taskPath, later);
  await send(brush, later);
  await send(brush, undo);
  expect(count(today)).toBe(2);
  expect(count(tomorrow)).toBe(1);
});

it.each([{}, { tripId: 'trip' }, { outingId: 'outing' }])('keeps the final brush on deletion %j', async extra => {
  const deleted = { ...brush, ...extra };
  await send(deleted, undefined);
  await send(undo, deleted);
  await send(deleted, undefined);
  expect(count(today)).toBe(1);
  expect(rows.get(claimPath)).toEqual({ date: today });
});

it('does not resurrect a brush deleted after an undo', async () => {
  rows.set(taskPath, brush);
  await send(undo, brush);
  rows.delete(taskPath);
  await send(undo, undefined);
  await send(undo, brush);
  expect(count(today)).toBe(0);
});

it.each([0, 1])('adopts an older count of %i on undo without going negative', async initial => {
  const old = { done: true, countedOn: today, completedAt: brush.completedAt };
  rows.set(taskPath, old);
  rows.set(dayPath(today), { count: initial });
  await send(undefined, old);
  await send(old, { ...old, title: 'Milk' });
  expect(count(today)).toBe(initial);
  rows.set(taskPath, { ...undo, countedOn: today });
  await send(old, undo);
  await send(old, undo);
  expect(count(today)).toBe(0);
  rows.set(taskPath, { ...brush, countedOn: today });
  await send(undo, brush);
  expect(count(today)).toBe(1);
});

it.each([
  { completedDay: undefined }, { completedDay: '2026-02-29' }, { completedDay: 'x/y' },
  { completedDay: 42 }, { completedAt: null }, { kind: 'keepsake' },
])('ignores a brush without usable evidence %j', async fields => {
  const invalid = { ...brush, ...fields };
  rows.set(taskPath, invalid);
  await send({ done: false }, invalid);
  expect(rows.size).toBe(1);
});
