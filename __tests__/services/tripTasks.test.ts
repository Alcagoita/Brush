/**
 * KAN-601 — tasks that belong to a trip: saved with it, hidden before its first
 * day, and taken away when it is over.
 */
const mockGetDocs = jest.fn();
const mockWhere = jest.fn();
const mockTx = { get: jest.fn(), delete: jest.fn(), update: jest.fn() };
const mockRunTransaction = jest.fn();
const mockBatch = { set: jest.fn(), update: jest.fn(), delete: jest.fn(), commit: jest.fn() };
const mockForgetSeen = jest.fn();
jest.mock('../../src/services/seenPlaces', () => ({ forgetSeen: (...args: unknown[]) => mockForgetSeen(...args) }));
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  query: jest.fn(),
  where: (...args: unknown[]) => mockWhere(...args),
  runTransaction: (...args: unknown[]) => mockRunTransaction(...args),
  writeBatch: () => mockBatch,
  doc: () => 'tasks/new',
  Timestamp: { now: () => 'now' },
}));
jest.mock('../../src/services/firestore/refs', () => ({
  tasksRef: jest.fn(),
  taskRef: (_uid: string, id: string) => `tasks/${id}`,
  tripRef: (_uid: string, id: string) => `trips/${id}`,
}));
const mockGetTrips = jest.fn();
jest.mock('../../src/services/firestore/trips', () => ({ getTrips: () => mockGetTrips() }));
const mockGetUser = jest.fn();
jest.mock('../../src/services/firestore/users', () => ({ getUser: () => mockGetUser() }));
const mockPosition = jest.fn();
jest.mock('../../src/services/geolocation', () => ({ getLastKnownPosition: () => mockPosition() }));

import { getTripThings, saveTripThings, reconcileTripTasks } from '../../src/services/tripTasks';

const HOME = { address: 'Home', lat: 38.7, lng: -9.1 };
const NEAR_HOME = { lat: 38.701, lng: -9.1 };
const AWAY = { lat: 37.0, lng: -7.9 };

type Doc = Record<string, unknown>;
const TRIP = { id: 'trip-1', startDate: '2026-07-01', endDate: '2026-07-10' };
const TASK = { id: 'trip-task', tripId: 'trip-1', tripStartDate: '2026-07-01', done: false };

/** What the phone holds, and what the server answers inside a transaction. */
let server: Record<string, Doc>;
const phoneHolds = (tasks: Doc[], trips: Doc[]) => {
  mockGetDocs.mockResolvedValue({ docs: tasks.map(t => ({ id: t.id, data: () => t })) });
  mockGetTrips.mockResolvedValue(trips);
};
const serverHolds = (tasks: Doc[], trips: Doc[]) => {
  server = {};
  tasks.forEach(t => { server[`tasks/${t.id}`] = t; });
  trips.forEach(t => { server[`trips/${t.id}`] = t; });
};
const both = (tasks: Doc[], trips: Doc[]) => { phoneHolds(tasks, trips); serverHolds(tasks, trips); };
const removed = () => mockTx.delete.mock.calls.map(call => call[0]);

beforeEach(() => {
  jest.clearAllMocks();
  mockTx.get.mockImplementation(async (ref: string) => ({ exists: () => ref in server, data: () => server[ref] }));
  mockRunTransaction.mockImplementation(async (_db: unknown, run: (tx: typeof mockTx) => unknown) => run(mockTx));
  both([TASK], [TRIP]);
  mockGetUser.mockResolvedValue({ home: HOME });
  mockPosition.mockResolvedValue(NEAR_HOME);
});

describe('the trip\'s things', () => {
  it('reads the waiting ones, oldest first', async () => {
    const at = (ms: number) => ({ toMillis: () => ms });
    phoneHolds([{ id: 'b', createdAt: at(2) }, { id: 'brushed', done: true }, { id: 'a', createdAt: at(1) }], []);
    await expect(getTripThings('uid', 'trip-1')).resolves.toEqual([expect.objectContaining({ id: 'a' }), expect.objectContaining({ id: 'b' })]);
  });

  it('saves what changed in one write, the new ones carrying the trip and its first day', async () => {
    mockBatch.commit.mockResolvedValue(undefined);
    await saveTripThings('uid', TRIP, {
      added: [{ title: 'Sunscreen', poi: 'pharmacy' }], renamed: [{ id: 'r', title: 'Bread' }], removed: ['x'],
    });
    expect(mockBatch.set).toHaveBeenCalledWith('tasks/new', {
      title: 'Sunscreen', poi: 'pharmacy', category: 'personal', done: false, createdAt: 'now',
      tripId: 'trip-1', tripStartDate: '2026-07-01',
    });
    expect(mockBatch.update).toHaveBeenCalledWith('tasks/r', { title: 'Bread' });
    expect(mockBatch.delete).toHaveBeenCalledWith('tasks/x');
    expect(mockForgetSeen.mock.calls).toEqual([['uid', 'x']]);
    expect(mockBatch.commit).toHaveBeenCalledTimes(1);
  });

  it('refuses a trip without a start date', async () => {
    await expect(saveTripThings('uid', { id: 'trip-1' }, { added: [], renamed: [], removed: [] })).rejects.toThrow('start date');
    expect(mockBatch.commit).not.toHaveBeenCalled();
  });
});

describe('a finished trip, with a home set', () => {
  it('removes its waiting tasks once the user is home', async () => {
    await expect(reconcileTripTasks('uid', '2026-07-11')).resolves.toBe(1);
    expect(mockWhere).toHaveBeenCalledWith('tripId', '>', '');
    expect(removed()).toEqual(['tasks/trip-task']);
    expect(mockForgetSeen).toHaveBeenCalledWith('uid', 'trip-task');
  });

  it('keeps the brushed ones', async () => {
    both([{ ...TASK, done: true }], [TRIP]);
    await expect(reconcileTripTasks('uid', '2026-07-11')).resolves.toBe(0);
    expect(removed()).toEqual([]);
    expect(mockForgetSeen).not.toHaveBeenCalled();
  });

  it.each([
    ['the user is still away', () => mockPosition.mockResolvedValue(AWAY)],
    ['the position is unknown', () => mockPosition.mockResolvedValue(null)],
    ['the account cannot be read', () => mockGetUser.mockResolvedValue(null)],
    ['the server cannot be reached', () => mockRunTransaction.mockRejectedValue(new Error('unavailable'))],
    ['it was brushed elsewhere meanwhile', () => serverHolds([{ ...TASK, done: true }], [TRIP])],
    ['the trip was made longer elsewhere', () => serverHolds([TASK], [{ ...TRIP, endDate: '2026-07-30' }])],
  ])('keeps them when %s', async (_name, arrange) => {
    arrange();
    await expect(reconcileTripTasks('uid', '2026-07-20')).resolves.toBe(0);
    expect(removed()).toEqual([]);
    expect(mockForgetSeen).not.toHaveBeenCalled();
  });

  it('keeps them on the last day of the trip, without asking where the user is', async () => {
    await expect(reconcileTripTasks('uid', '2026-07-10')).resolves.toBe(0);
    expect(mockPosition).not.toHaveBeenCalled();
  });
});

describe('a finished trip, with no home set', () => {
  beforeEach(() => mockGetUser.mockResolvedValue({}));

  it('keeps the tasks for a full day after the last one', async () => {
    await expect(reconcileTripTasks('uid', '2026-07-11')).resolves.toBe(0);
  });

  it('removes them after that day, wherever the user is', async () => {
    await expect(reconcileTripTasks('uid', '2026-07-12')).resolves.toBe(1);
    expect(mockPosition).not.toHaveBeenCalled();
  });
});

describe('a task an edit made offline did not reach', () => {
  it.each([false, true])('goes with a deleted trip (brushed: %s)', async done => {
    both([{ ...TASK, done }], []);
    await expect(reconcileTripTasks('uid', '2026-07-05')).resolves.toBe(1);
    expect(removed()).toEqual(['tasks/trip-task']);
    expect(mockForgetSeen).toHaveBeenCalledWith('uid', 'trip-task');
  });

  it('stays when the trip is only missing from this phone', async () => {
    phoneHolds([TASK], []);
    await expect(reconcileTripTasks('uid', '2026-07-05')).resolves.toBe(0);
    expect(removed()).toEqual([]);
    expect(mockForgetSeen).not.toHaveBeenCalled();
  });

  it('takes the trip\'s new first day', async () => {
    both([TASK], [{ ...TRIP, startDate: '2026-07-03' }]);
    await expect(reconcileTripTasks('uid', '2026-07-05')).resolves.toBe(1);
    expect(mockTx.update).toHaveBeenCalledWith('tasks/trip-task', { tripStartDate: '2026-07-03' });
  });
});

it('reads no trips and takes no position when there is no trip task', async () => {
  phoneHolds([], [TRIP]);
  await expect(reconcileTripTasks('uid', '2026-07-20')).resolves.toBe(0);
  expect(mockGetTrips).not.toHaveBeenCalled();
  expect(mockPosition).not.toHaveBeenCalled();
});

describe('the active list', () => {
  const { filterActiveTasksForDate } = jest.requireActual('../../src/services/firestore/tasks');
  const task = { id: 't', done: false, tripId: 'trip-1', tripStartDate: '2026-07-10' };
  const listed = (today: string) => filterActiveTasksForDate([task, { id: 'n', done: false }], today).map((t: { id: string }) => t.id);

  it('does not list a trip task before the trip\'s first day', () => {
    expect(listed('2026-07-09')).toEqual(['n']);
  });

  it('lists it from the first day on, and after the trip until it is taken away', () => {
    expect(listed('2026-07-10')).toEqual(['t', 'n']);
    expect(listed('2026-08-01')).toEqual(['t', 'n']);
  });
});
