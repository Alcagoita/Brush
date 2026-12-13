/**
 * KAN-604 — tidyBrushedTasks: what stays of a brushed task is the day and the
 * number. A task is kept only while a trip or a day out needs it.
 */

const mockDocs: Record<string, Array<Record<string, unknown>>> = {};
const mockWrites: Array<[string, string, unknown?]> = [];
const mockGetDocsFromServer = jest.fn(async (ref: { path: string }) => ({
  docs: (mockDocs[ref.path] ?? []).map(row => ({ id: row.id, data: () => row })),
}));
const mockCommit = jest.fn(() => Promise.resolve());

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: jest.fn((_db: unknown, ...path: string[]) => ({ path: path[path.length - 1] })),
  doc: jest.fn((_db: unknown, ...path: string[]) => ({ path: path.slice(2).join('/') })),
  query: jest.fn((ref: unknown) => ref),
  where: jest.fn(),
  increment: jest.fn((by: number) => by),
  getDocsFromServer: (ref: { path: string }) => mockGetDocsFromServer(ref),
  writeBatch: jest.fn(() => ({
    set: (ref: { path: string }, data: unknown) => mockWrites.push(['set', ref.path, data]),
    update: (ref: { path: string }, data: unknown) => mockWrites.push(['update', ref.path, data]),
    delete: (ref: { path: string }) => mockWrites.push(['delete', ref.path]),
    commit: () => mockCommit(),
  })),
}));

import { tidyBrushedTasks } from '../../../src/services/firestore/brushDays';

const TODAY = '2026-10-24';
const at = (date: string) => ({ toDate: () => new Date(`${date}T12:00:00`), toMillis: () => new Date(`${date}T12:00:00`).getTime() });
const brushed = (id: string, date: string, extra: Record<string, unknown> = {}) => ({ id, done: true, completedAt: at(date), ...extra });
const removed = () => mockWrites.filter(w => w[0] === 'delete').map(w => w[1]);
const counted = () => mockWrites.filter(w => w[0] === 'set').map(w => w[1]);

beforeEach(() => {
  jest.clearAllMocks();
  mockWrites.length = 0;
  Object.keys(mockDocs).forEach(key => delete mockDocs[key]);
});

it('counts an old brushed task into its day and removes it', async () => {
  mockDocs.tasks = [brushed('old', '2026-10-20')];

  await tidyBrushedTasks('uid', TODAY);

  expect(removed()).toEqual(['tasks/old']);
  expect(mockWrites).toContainEqual(['set', 'brushDays/2026-10-20', { date: '2026-10-20', count: 1 }]);
});

it('does not count a task twice', async () => {
  mockDocs.tasks = [brushed('old', '2026-10-20', { countedOn: '2026-10-20' })];

  await tidyBrushedTasks('uid', TODAY);

  expect(removed()).toEqual(['tasks/old']);
  expect(counted()).toEqual([]);
});

it('keeps today and yesterday, counting what the watch brushed', async () => {
  mockDocs.tasks = [brushed('today', TODAY), brushed('yesterday', '2026-10-23', { countedOn: '2026-10-23' })];

  await tidyBrushedTasks('uid', TODAY);

  expect(removed()).toEqual([]);
  expect(mockWrites).toContainEqual(['update', 'tasks/today', { countedOn: TODAY }]);
  expect(counted()).toEqual([`brushDays/${TODAY}`]);
});

it('keeps the tasks of a trip and of a day with a memory', async () => {
  mockDocs.trips = [{ id: 'porto' }, { id: 'gone-quiet', kind: 'offgrid' }];
  mockDocs.outings = [
    { id: 'arrived', date: '2026-10-01', arrivedAt: at('2026-10-01') },
    { id: 'unplanned-2026-10-02', date: '2026-10-02', unplanned: true },
    { id: 'coming', date: '2026-11-01' },
    { id: 'never-went', date: '2026-10-01' },
  ];
  const c = { countedOn: '2026-10-01' };
  mockDocs.tasks = [
    brushed('a', '2026-10-01', { ...c, tripId: 'porto' }),
    brushed('b', '2026-10-01', { ...c, outingId: 'arrived' }),
    brushed('c', '2026-10-01', { ...c, outingId: 'unplanned-2026-10-02' }),
    brushed('d', '2026-10-01', { ...c, outingId: 'coming' }),
    brushed('e', '2026-10-01', { ...c, outingId: 'never-went' }),
    brushed('f', '2026-10-01', { ...c, tripId: 'gone-quiet' }),
    brushed('g', '2026-10-01', { ...c, tripId: 'forgotten' }),
  ];

  await tidyBrushedTasks('uid', TODAY);

  expect(removed()).toEqual(['tasks/e', 'tasks/f', 'tasks/g']);
});

it('leaves keepsakes alone', async () => {
  mockDocs.tasks = [brushed('k', '2026-10-01', { kind: 'keepsake', outingId: 'x' })];

  await tidyBrushedTasks('uid', TODAY);

  expect(mockWrites).toEqual([]);
});

it('removes nothing when the server cannot be read', async () => {
  mockGetDocsFromServer.mockRejectedValueOnce(new Error('unavailable'));

  await expect(tidyBrushedTasks('uid', TODAY)).rejects.toThrow('unavailable');
  expect(mockWrites).toEqual([]);
});

it('carries on when one old task cannot be marked', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockDocs.tasks = [brushed('a', TODAY), brushed('b', TODAY)];
  mockCommit.mockRejectedValueOnce(new Error('permission-denied'));

  await tidyBrushedTasks('uid', TODAY);

  expect(mockCommit).toHaveBeenCalledTimes(2);
});
