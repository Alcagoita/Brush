/**
 * KAN-35 / KAN-38 — wearSync service unit tests.
 *
 * Covers:
 *   - syncTasksToWatch sends the newest list, for the signed-in account only
 *   - syncTasksToWatch no-ops on iOS
 */

import type { WatchTask } from '../../src/services/watchTasks';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockTake = jest.fn();
const mockPaints = jest.fn((_uid: string) => Promise.resolve([] as string[]));
const mockDeletes = jest.fn((_uid: string) => Promise.resolve([] as { id: string; date?: string }[]));
const mockForget = jest.fn();
const onDeleted = jest.fn((_task: { id: string }) => Promise.resolve(true));
const readTask = jest.fn((_taskId: string) => Promise.resolve());
const mockEvent = jest.fn();
const mockState = jest.fn();
const mockSyncTasks = jest.fn();

jest.mock('../../src/native/WearSyncModule', () => ({
  __esModule: true,
  default: { takeWatchChange: (uid: string) => mockTake(uid), takeWatchPaints: (uid: string) => mockPaints(uid),
    getWatchDeletes: (uid: string) => mockDeletes(uid), forgetWatchDelete: (...a: unknown[]) => mockForget(...a), syncTasks: (...args: unknown[]) => mockSyncTasks(...args) },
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

function makeTask(overrides: Partial<WatchTask> = {}): WatchTask {
  return { id: 'task-1', title: 'Buy groceries', done: false, ...overrides };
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

  afterEach(() => {
    jest.useRealTimers();
    Object.defineProperty(Platform, 'OS', { value: 'android', writable: true });
  });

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

  it('sends the list as it was built', () => {
    const list = [makeTask({ id: 't1', icon: 'cafe', places: [{ name: 'A', distance: '40 m' }], near: true, nearAt: 1 }), makeTask({ id: 't2' })];
    syncTasksToWatch(list, 'one');
    expect(mockSyncTasks).toHaveBeenCalledTimes(1);
    expect(JSON.parse(mockSyncTasks.mock.calls[0][0])).toEqual(list);
  });

  it('no-ops on iOS', () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', writable: true });
    syncTasksToWatch([makeTask()], 'one');
    expect(mockSyncTasks).not.toHaveBeenCalled();
  });
});

it('refreshes Today for saved, live and background brushes only for this account', async () => {
  const refresh = jest.fn().mockResolvedValue(true);
  const remove = jest.fn();
  const settle = () => new Promise(resolve => setImmediate(resolve));
  mockState.mockReturnValue({ remove });
  mockEvent.mockReturnValue({ remove });
  mockTake.mockResolvedValue(true);
  const stop = onWatchChange('one', refresh, readTask, onDeleted);
  await settle();
  expect(refresh).toHaveBeenCalledTimes(1);
  const event = mockEvent.mock.calls[0][1];
  const state = mockState.mock.calls[0][1];
  event('two');
  state('background');
  event('one');
  expect(mockTake).toHaveBeenCalledTimes(1);
  state('active');
  await settle();
  expect(refresh).toHaveBeenCalledTimes(2);
  event('one');
  await settle();
  expect(refresh).toHaveBeenCalledTimes(3);
  mockTake.mockResolvedValueOnce(false);
  state('active');
  await settle();
  event('one');
  stop?.();
  await settle();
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
  const stop = onWatchChange('retry', refresh, readTask, onDeleted);
  await settle();
  stop?.();
  const other = onWatchChange('other', refresh, readTask, onDeleted);
  await settle();
  expect(refresh).toHaveBeenCalledTimes(1);
  other?.();
  const again = onWatchChange('retry', refresh, readTask, onDeleted);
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

it('a line painted on the watch reads only its task again, and Today is not reloaded (KAN-710)', async () => {
  const refresh = jest.fn().mockResolvedValue(true);
  mockState.mockReset().mockReturnValue({ remove: jest.fn() });
  mockEvent.mockReset().mockReturnValue({ remove: jest.fn() });
  mockTake.mockReset().mockResolvedValue(false);
  readTask.mockClear();
  const settle = () => new Promise(resolve => setImmediate(resolve));
  mockPaints.mockResolvedValueOnce(['t1', 't2']);
  const stop = onWatchChange('painter', refresh, readTask, onDeleted);
  await settle();
  expect(readTask.mock.calls.map(([id]) => id)).toEqual(['t1', 't2']);
  mockPaints.mockResolvedValueOnce(['t1']);
  mockEvent.mock.calls[0][1]('painter');
  await settle();
  expect(readTask).toHaveBeenCalledTimes(3);
  expect(refresh).not.toHaveBeenCalled();
  stop?.();
});

describe('painted and brushed on the watch together (KAN-722)', () => {
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const refresh = jest.fn();
  let stop: (() => void) | undefined;
  beforeEach(() => {
    refresh.mockReset().mockResolvedValue(true);
    mockState.mockReset().mockReturnValue({ remove: jest.fn() });
    mockEvent.mockReset().mockReturnValue({ remove: jest.fn() });
    mockTake.mockReset().mockResolvedValueOnce(true).mockResolvedValue(false);
  });
  afterEach(() => { stop?.(); readTask.mockReset().mockResolvedValue(undefined); });

  it('reads the list only once every painted task has been read, a failed one included', async () => {
    let finish!: () => void;
    mockPaints.mockResolvedValueOnce(['t1', 't2']);
    readTask.mockReset().mockRejectedValueOnce(new Error('cache'))
      .mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    stop = onWatchChange('both', refresh, readTask, onDeleted);
    await settle();
    expect(readTask).toHaveBeenCalledTimes(2);
    expect(refresh).not.toHaveBeenCalled();
    finish();
    await settle();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('an earlier event does not read the list before a later one has read its painted task', async () => {
    const finish: Record<string, () => void> = {};
    readTask.mockReset().mockImplementation(id => new Promise<void>(resolve => { finish[id] = resolve; }));
    mockTake.mockReset().mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockResolvedValue(false);
    mockPaints.mockResolvedValueOnce(['a']).mockResolvedValueOnce(['b']);
    stop = onWatchChange('both', refresh, readTask, onDeleted);
    await settle();
    mockEvent.mock.calls[0][1]('both');
    await settle();
    finish.a();
    await settle();
    expect(refresh).not.toHaveBeenCalled();
    finish.b();
    await settle();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('still reads the list when the painted tasks cannot be asked for', async () => {
    mockPaints.mockRejectedValueOnce(new Error('bridge'));
    stop = onWatchChange('both', refresh, readTask, onDeleted);
    await settle();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('keeps the brush for the next time when Today closes during the painted read', async () => {
    let finish!: () => void;
    mockPaints.mockResolvedValueOnce(['t1']);
    readTask.mockReset().mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    stop = onWatchChange('both', refresh, readTask, onDeleted);
    await settle();
    stop?.();
    finish();
    await settle();
    expect(refresh).not.toHaveBeenCalled();
    stop = onWatchChange('both', refresh, readTask, onDeleted);
    await settle();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

it('a task deleted on the watch is kept until all of it is done, and Today is not reloaded (KAN-710)', async () => {
  const refresh = jest.fn().mockResolvedValue(true);
  mockState.mockReset().mockReturnValue({ remove: jest.fn() });
  mockEvent.mockReset().mockReturnValue({ remove: jest.fn() });
  mockTake.mockReset().mockResolvedValue(false);
  mockDeletes.mockResolvedValueOnce([{ id: 't1', date: '2027-01-02' }, { id: 't2' }]);
  onDeleted.mockImplementation(({ id }) => Promise.resolve(id === 't1'));
  const stop = onWatchChange('deleter', refresh, readTask, onDeleted);
  await new Promise(resolve => setImmediate(resolve));
  mockEvent.mock.calls[0][1]('deleter');
  await new Promise(resolve => setImmediate(resolve));
  expect(onDeleted.mock.calls.map(([task]) => task)).toEqual([{ id: 't1', date: '2027-01-02' }, { id: 't2' }]);
  // The second one failed, so the phone's note of it stays.
  expect(mockForget.mock.calls).toEqual([['deleter', 't1']]);
  expect(refresh).not.toHaveBeenCalled();
  stop?.();
});
