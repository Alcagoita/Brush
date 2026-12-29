/**
 * KAN-35 / KAN-38 — wearSync service unit tests.
 *
 * Covers:
 *   - syncTasksToWatch filters out done tasks before serialising
 *   - syncTasksToWatch sends only id/title/category/done fields
 *   - syncTasksToWatch no-ops on iOS
 */

import { Task } from '../../src/types';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockTake = jest.fn();
const mockEvent = jest.fn();
const mockState = jest.fn();
const mockSyncTasks = jest.fn();

jest.mock('../../src/native/WearSyncModule', () => ({
  __esModule: true,
  default: { takeWatchChange: (uid: string) => mockTake(uid), syncTasks: (...args: unknown[]) => mockSyncTasks(...args) },
}));

jest.mock('@react-native-firebase/firestore', () => () => ({}));

// Platform.OS default is 'android'; individual tests override via spy below.
jest.mock('react-native', () => ({
  Platform:      { OS: 'android' },
  NativeModules: {},
  DeviceEventEmitter: { addListener: (...args: unknown[]) => mockEvent(...args) },
  AppState: { addEventListener: (...args: unknown[]) => mockState(...args) },
}));

import { onWatchChange, setWatchOwner, syncTasksToWatch } from '../../src/services/wearSync';
import { Platform } from 'react-native';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id:        'task-1',
    title:     'Buy groceries',
    category:  'errands',
    done:      false,
    date:      '2026-06-10',
    createdAt: { seconds: 0, nanoseconds: 0 } as unknown as Task['createdAt'],
    ...overrides,
  } as Task;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('syncTasksToWatch', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    mockSyncTasks.mockReset().mockResolvedValue(true);
    // Reset to Android before each test.
    Object.defineProperty(Platform, 'OS', { value: 'android', writable: true });
    setWatchOwner('one');
    await Promise.resolve();
    jest.clearAllMocks();
  });

  afterEach(() => jest.useRealTimers());

  it('clears on sign-out and ignores late changes from the outgoing Today screen', () => {
    setWatchOwner(null);
    syncTasksToWatch([makeTask()], 'one');
    expect(mockSyncTasks.mock.calls).toEqual([['[]', '']]);
  });

  it('only publishes the new account after an account switch', async () => {
    setWatchOwner('two');
    syncTasksToWatch([makeTask()], 'one');
    syncTasksToWatch([makeTask({ id: 'new' })], 'two');
    await Promise.resolve();
    expect(mockSyncTasks).toHaveBeenCalledTimes(2);
    expect(mockSyncTasks).toHaveBeenNthCalledWith(1, '[]', '');
    expect(mockSyncTasks.mock.calls[1][1]).toBe('two');
    expect(JSON.parse(mockSyncTasks.mock.calls[1][0])[0].id).toBe('new');
  });

  it('backs off after failed clears and stops retrying after success', async () => {
    mockSyncTasks.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('bridge'));
    setWatchOwner(null);
    await jest.advanceTimersByTimeAsync(2_999);
    expect(mockSyncTasks).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1_000_000);
    setWatchOwner(null);
    expect(mockSyncTasks.mock.calls).toEqual([['[]', ''], ['[]', ''], ['[]', '']]);
  });

  it('retries a failed clear on another signed-out callback', async () => {
    mockSyncTasks.mockResolvedValueOnce(false);
    setWatchOwner(null);
    await Promise.resolve();
    setWatchOwner(null);
    await jest.advanceTimersByTimeAsync(10_000);
    expect(mockSyncTasks.mock.calls).toEqual([['[]', ''], ['[]', '']]);
  });

  it('queues the new list behind a retry and never clears it afterwards', async () => {
    let finish!: (ok: boolean) => void;
    mockSyncTasks.mockResolvedValueOnce(false)
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    setWatchOwner(null);
    await jest.advanceTimersByTimeAsync(1_000);
    setWatchOwner('two');
    syncTasksToWatch([makeTask({ id: 'new' })], 'two');
    syncTasksToWatch([makeTask()], 'one');
    expect(mockSyncTasks.mock.calls).toEqual([['[]', ''], ['[]', '']]);
    finish(true);
    await jest.advanceTimersByTimeAsync(10_000);
    expect(mockSyncTasks).toHaveBeenCalledTimes(3);
    expect(JSON.parse(mockSyncTasks.mock.calls[2][0])[0].id).toBe('new');
  });

  it('discards the outgoing queued list before clearing an in-flight publish', async () => {
    syncTasksToWatch([makeTask()], 'one');
    syncTasksToWatch([makeTask({ id: 'stale' })], 'one');
    setWatchOwner(null);
    await jest.advanceTimersByTimeAsync(0);
    expect(mockSyncTasks).toHaveBeenCalledTimes(2);
    expect(mockSyncTasks).toHaveBeenLastCalledWith('[]', '');
  });

  it('calls syncTasks with JSON of undone tasks', () => {
    const tasks = [
      makeTask({ id: 't1', title: 'Buy groceries', done: false }),
      makeTask({ id: 't2', title: 'Call dentist',  done: false }),
    ];

    syncTasksToWatch(tasks, 'one');

    expect(mockSyncTasks).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(mockSyncTasks.mock.calls[0][0]);
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual({ id: 't1', title: 'Buy groceries', category: 'errands', done: false });
    expect(sent[1]).toEqual({ id: 't2', title: 'Call dentist',  category: 'errands', done: false });
  });

  it('sends the latest watch receipt with a reopened task', () => {
    syncTasksToWatch([makeTask({ lastWatchBrushAt: 123 })], 'one');
    expect(JSON.parse(mockSyncTasks.mock.calls[0][0])[0].lastWatchBrushAt).toBe(123);
  });

  it('filters out done tasks', () => {
    const tasks = [
      makeTask({ id: 't1', done: false }),
      makeTask({ id: 't2', done: true }),
    ];

    syncTasksToWatch(tasks, 'one');

    const sent = JSON.parse(mockSyncTasks.mock.calls[0][0]);
    expect(sent).toHaveLength(1);
    expect(sent[0].id).toBe('t1');
  });

  it('sends an empty array when all tasks are done', () => {
    syncTasksToWatch([makeTask({ done: true })], 'one');

    const sent = JSON.parse(mockSyncTasks.mock.calls[0][0]);
    expect(sent).toHaveLength(0);
  });

  it('sends an empty array when the task list is empty', () => {
    syncTasksToWatch([], 'one');

    const sent = JSON.parse(mockSyncTasks.mock.calls[0][0]);
    expect(sent).toHaveLength(0);
  });

  it('does not include extra fields beyond id/title/category/done', () => {
    syncTasksToWatch([makeTask({ id: 't1', done: false })], 'one');

    const sent = JSON.parse(mockSyncTasks.mock.calls[0][0]);
    expect(Object.keys(sent[0]).sort()).toEqual(['category', 'done', 'id', 'title']);
  });

  it('no-ops on iOS', () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', writable: true });
    syncTasksToWatch([makeTask()], 'one');
    expect(mockSyncTasks).not.toHaveBeenCalled();
  });

  it('excludes a task that was just marked done', () => {
    const tasks = [
      makeTask({ id: 't1', done: false }),
      makeTask({ id: 't2', done: true }), // marked done by watch
    ];
    syncTasksToWatch(tasks, 'one');
    const sent = JSON.parse(mockSyncTasks.mock.calls[0][0]);
    expect(sent).toHaveLength(1);
    expect(sent[0].id).toBe('t1');
  });
});

it('refreshes Today for saved, live and background brushes only for this account', async () => {
  const refresh = jest.fn().mockResolvedValue(true);
  const remove = jest.fn();
  mockState.mockReturnValue({ remove });
  mockEvent.mockReturnValue({ remove });
  mockTake.mockResolvedValue(true);
  const stop = onWatchChange('one', refresh);
  await Promise.resolve();
  expect(refresh).toHaveBeenCalledTimes(1);
  const event = mockEvent.mock.calls[0][1];
  const state = mockState.mock.calls[0][1];
  event('two');
  state('background');
  event('one');
  expect(mockTake).toHaveBeenCalledTimes(1);
  state('active');
  await Promise.resolve();
  expect(refresh).toHaveBeenCalledTimes(2);
  event('one');
  await Promise.resolve();
  expect(refresh).toHaveBeenCalledTimes(3);
  mockTake.mockResolvedValueOnce(false);
  state('active');
  await Promise.resolve();
  event('one');
  stop?.();
  await Promise.resolve();
  expect(refresh).toHaveBeenCalledTimes(3);
  expect(remove).toHaveBeenCalledTimes(2);
});

it('retries a failed task read only for its owner until a reload succeeds', async () => {
  const refresh = jest.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValue(true);
  const remove = jest.fn();
  mockState.mockReturnValue({ remove });
  mockEvent.mockReturnValue({ remove });
  mockTake.mockResolvedValueOnce(true).mockResolvedValue(false);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const stop = onWatchChange('retry', refresh);
  await settle();
  stop?.();
  const other = onWatchChange('other', refresh);
  await settle();
  expect(refresh).toHaveBeenCalledTimes(1);
  other?.();
  const again = onWatchChange('retry', refresh);
  await settle();
  expect(refresh).toHaveBeenCalledTimes(2);
  const activate = mockState.mock.calls[mockState.mock.calls.length - 1][1];
  activate('active');
  await settle();
  expect(refresh).toHaveBeenCalledTimes(3);
  activate('active');
  await settle();
  expect(refresh).toHaveBeenCalledTimes(3);
  again?.();
});
