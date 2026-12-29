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

const mockSyncTasks = jest.fn();

jest.mock('../../src/native/WearSyncModule', () => ({
  __esModule: true,
  default: { syncTasks: (...args: unknown[]) => mockSyncTasks(...args) },
}));

jest.mock('@react-native-firebase/firestore', () => () => ({}));

// Platform.OS default is 'android'; individual tests override via spy below.
jest.mock('react-native', () => ({
  Platform:      { OS: 'android' },
  NativeModules: {},
}));

import { setWatchOwner, syncTasksToWatch } from '../../src/services/wearSync';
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
  beforeEach(() => {
    setWatchOwner('one');
    jest.clearAllMocks();
    // Reset to Android before each test.
    Object.defineProperty(Platform, 'OS', { value: 'android', writable: true });
  });

  it('clears on sign-out and ignores late changes from the outgoing Today screen', () => {
    setWatchOwner(null);
    syncTasksToWatch([makeTask()], 'one');
    expect(mockSyncTasks.mock.calls).toEqual([['[]']]);
  });

  it('only publishes the new account after an account switch', () => {
    setWatchOwner('two');
    syncTasksToWatch([makeTask()], 'one');
    syncTasksToWatch([makeTask({ id: 'new' })], 'two');
    expect(mockSyncTasks).toHaveBeenCalledTimes(2);
    expect(mockSyncTasks).toHaveBeenNthCalledWith(1, '[]');
    expect(JSON.parse(mockSyncTasks.mock.calls[1][0])[0].id).toBe('new');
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
