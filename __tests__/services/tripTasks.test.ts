/**
 * KAN-601 — tasks that belong to a trip: saved with it, hidden before its first
 * day, and taken away when it is over.
 */
const mockGetDocs = jest.fn();
const mockBatch = { delete: jest.fn(), update: jest.fn(), commit: jest.fn() };
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  query: jest.fn(),
  where: jest.fn(),
  writeBatch: () => mockBatch,
}));
jest.mock('../../src/services/firestore/refs', () => ({
  tasksRef: jest.fn(),
  taskRef: (_uid: string, id: string) => id,
}));
const mockAddTask = jest.fn().mockResolvedValue('task-1');
jest.mock('../../src/services/firestore/tasks', () => ({ addTask: (...args: unknown[]) => mockAddTask(...args) }));
const mockGetTrips = jest.fn();
jest.mock('../../src/services/firestore/trips', () => ({ getTrips: () => mockGetTrips() }));
const mockGetUser = jest.fn();
jest.mock('../../src/services/firestore/users', () => ({ getUser: () => mockGetUser() }));
const mockPosition = jest.fn();
jest.mock('../../src/services/geolocation', () => ({ getCurrentPositionIfPermitted: () => mockPosition() }));

import { addTripTask, endTripTasks } from '../../src/services/tripTasks';

const HOME = { address: 'Home', lat: 38.7, lng: -9.1 };
const NEAR_HOME = { lat: 38.701, lng: -9.1 };
const AWAY = { lat: 37.0, lng: -7.9 };

const openTasks = (...tasks: Array<Record<string, unknown>>) =>
  mockGetDocs.mockResolvedValue({ docs: tasks.map(t => ({ id: t.id, data: () => t })) });
const removed = () => mockBatch.delete.mock.calls.map(call => call[0]);

beforeEach(() => {
  jest.clearAllMocks();
  mockBatch.commit.mockResolvedValue(undefined);
  openTasks({ id: 'trip-task', tripId: 'trip-1' }, { id: 'normal' });
  mockGetTrips.mockResolvedValue([{ id: 'trip-1', endDate: '2026-07-10' }]);
  mockGetUser.mockResolvedValue({ home: HOME });
  mockPosition.mockResolvedValue(NEAR_HOME);
});

describe('addTripTask', () => {
  it('saves the task with its trip and first day', async () => {
    await addTripTask('uid', { id: 'trip-1', startDate: '2026-07-01' }, { title: 'Sunscreen', category: 'personal', done: false });
    expect(mockAddTask).toHaveBeenCalledWith('uid', expect.objectContaining({ tripId: 'trip-1', tripStartDate: '2026-07-01' }));
  });

  it('refuses a trip without a start date', async () => {
    await expect(addTripTask('uid', { id: 'trip-1' }, { title: 'x', category: 'personal', done: false })).rejects.toThrow('start date');
  });
});

describe('endTripTasks with a home set', () => {
  it('removes the trip\'s waiting tasks once it is over and the user is home, and no others', async () => {
    await expect(endTripTasks('uid', '2026-07-11')).resolves.toBe(1);
    expect(removed()).toEqual(['trip-task']);
  });

  it.each([
    ['the user is still away', () => mockPosition.mockResolvedValue(AWAY)],
    ['the position is unknown', () => mockPosition.mockResolvedValue(null)],
    ['the account cannot be read', () => mockGetUser.mockResolvedValue(null)],
  ])('keeps them while %s', async (_name, arrange) => {
    arrange();
    await expect(endTripTasks('uid', '2026-07-20')).resolves.toBe(0);
    expect(removed()).toEqual([]);
  });

  it('keeps them on the last day of the trip, without asking where the user is', async () => {
    await expect(endTripTasks('uid', '2026-07-10')).resolves.toBe(0);
    expect(mockPosition).not.toHaveBeenCalled();
  });
});

describe('endTripTasks with no home set', () => {
  beforeEach(() => mockGetUser.mockResolvedValue({}));

  it('keeps them for a full day after the last one', async () => {
    await expect(endTripTasks('uid', '2026-07-11')).resolves.toBe(0);
  });

  it('removes them after that day, wherever the user is', async () => {
    await expect(endTripTasks('uid', '2026-07-12')).resolves.toBe(1);
    expect(mockPosition).not.toHaveBeenCalled();
  });
});

it('reads no trips and takes no position when no trip task is waiting', async () => {
  openTasks({ id: 'normal' });
  await expect(endTripTasks('uid', '2026-07-20')).resolves.toBe(0);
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
