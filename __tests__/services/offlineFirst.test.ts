/**
 * KAN-198 — Offline-first architecture tests.
 *
 * Verifies:
 *   1. addTask uses Timestamp.now() (not serverTimestamp) for createdAt
 *   2. setTaskDone uses Timestamp.now() (not serverTimestamp) for completedAt
 *   3. rolloverIncompleteTasks uses Timestamp.now() for createdAt
 *   4. KAN-580: add, change, brush and forget return before the server answers,
 *      and a failed sync never reaches the caller as a thrown error
 */

// ─── Firestore mocks ─────────────────────────────────────────────────────────

const mockSetDoc      = jest.fn();
const mockUpdateDoc   = jest.fn();
const mockDeleteDoc   = jest.fn();
const mockGetDocs     = jest.fn();
const mockBatchUpdate = jest.fn();
const mockBatchCommit = jest.fn().mockResolvedValue(undefined);
const mockWhere       = jest.fn((...a: unknown[]) => a);
const mockQuery       = jest.fn((...a: unknown[]) => a);

// setTaskDone (KAN-580) reads the task from the phone's copy and writes it; this stub reports a task with no prior place.
const mockGetDocFromCache = jest.fn().mockResolvedValue({ exists: () => false, data: () => undefined });

const NOW_TIMESTAMP = { seconds: 1_700_000_000, nanoseconds: 0, _isNow: true };

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore:    jest.fn(),
  collection:      jest.fn(() => ({ _type: 'collection' })),
  doc:             jest.fn(() => ({ _type: 'doc', id: 'new-task-id' })),
  getDoc:          jest.fn(),
  getDocFromCache: (...args: unknown[]) => mockGetDocFromCache(...args),
  getDocs:         (...args: unknown[]) => mockGetDocs(...args),
  updateDoc:       (...args: unknown[]) => mockUpdateDoc(...args),
  deleteDoc:       (...args: unknown[]) => mockDeleteDoc(...args),
  deleteField:     jest.fn(() => ({ _delete: true })),
  setDoc:          (...args: unknown[]) => mockSetDoc(...args),
  writeBatch:      jest.fn(() => ({ update: mockBatchUpdate, set: jest.fn(), commit: mockBatchCommit })),
  query:           (...args: unknown[]) => mockQuery(...args),
  where:           (...args: unknown[]) => mockWhere(...args),
  orderBy:         jest.fn(),
  onSnapshot:      jest.fn(),
  serverTimestamp: jest.fn(() => ({ _serverTimestamp: true })),
  increment:       jest.fn(),
  Timestamp:       { now: jest.fn(() => NOW_TIMESTAMP) },
}));

jest.mock('../../src/services/poiInference', () => ({
  registerLearnedKeyword:   jest.fn(),
  normalize:                jest.fn((s: string) => s),
}));

jest.mock('../../src/utils/date', () => ({
  getCurrentWeekBoundaries: jest.fn(),
  todayISO: jest.fn(() => '2026-06-26'),
}));

import { addTask, setTaskDone, updateTask, deleteTask, rolloverIncompleteTasks } from '../../src/services/firestore';

/** A server that never answers, as in airplane mode. */
const never = () => new Promise<void>(() => {});

const TODAY = '2026-06-26';

// ─── addTask ─────────────────────────────────────────────────────────────────

describe('addTask — offline-first timestamps', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetDoc.mockResolvedValue(undefined);
  });

  it('uses Timestamp.now() for createdAt, not serverTimestamp()', async () => {
    await addTask('uid-1', {
      title: 'Buy milk',
      category: 'errands',
      done: false,
      date: TODAY,
    });

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const payload = mockSetDoc.mock.calls[0][1];
    expect(payload.createdAt).toBe(NOW_TIMESTAMP);
    expect(payload.createdAt).not.toEqual({ _serverTimestamp: true });
  });

  it('returns the id made on the phone before the server answers (KAN-580)', async () => {
    mockSetDoc.mockImplementation(never);
    const id = await addTask('uid-1', {
      title: 'Test task',
      category: 'work',
      done: false,
      date: TODAY,
    });
    expect(id).toBe('new-task-id');
  });

  it('never throws when the sync fails later (KAN-580)', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSetDoc.mockRejectedValue(new Error('permission-denied'));
    await expect(addTask('uid-1', { title: 'T', category: 'work', done: false })).resolves.toBe('new-task-id');
    await Promise.resolve();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

// ─── setTaskDone ─────────────────────────────────────────────────────────────

describe('setTaskDone — offline-first timestamps', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateDoc.mockResolvedValue(undefined);
    mockBatchCommit.mockResolvedValue(undefined);
  });

  it('uses Timestamp.now() for completedAt when marking done', async () => {
    await setTaskDone('uid-1', 'task-1', true);

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const payload = mockUpdateDoc.mock.calls[0][1];
    expect(payload.done).toBe(true);
    expect(payload.completedAt).toBe(NOW_TIMESTAMP);
    expect(payload.completedAt).not.toEqual({ _serverTimestamp: true });
  });

  it('removes completedAt when marking undone — the rules refuse null (KAN-580)', async () => {
    await setTaskDone('uid-1', 'task-1', false);

    const payload = mockUpdateDoc.mock.calls[0][1];
    expect(payload.done).toBe(false);
    expect(payload.completedAt).toEqual({ _delete: true });
  });

  it('returns before the server answers (KAN-580)', async () => {
    mockUpdateDoc.mockReturnValueOnce(never());
    await expect(setTaskDone('uid-1', 'task-1', true)).resolves.toHaveProperty('synced');
  });
});

describe('updateTask / deleteTask — offline first (KAN-580)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('updateTask returns before the server answers', async () => {
    mockUpdateDoc.mockImplementation(never);
    await expect(updateTask('uid-1', 'task-1', { title: 'New' })).resolves.toBeUndefined();
    expect(mockUpdateDoc).toHaveBeenCalledWith(expect.anything(), { title: 'New' });
  });

  it('deleteTask returns before the server answers', async () => {
    mockDeleteDoc.mockImplementation(never);
    await expect(deleteTask('uid-1', 'task-1')).resolves.toBeUndefined();
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1);
  });

  it('a refused write asks Today to read the list again, since Firestore undid it on the phone', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const signal = jest.requireActual('../../src/services/taskMutationSignal');
    signal.consumeTasksDirty();
    let refuse: (e: Error) => void = () => {};
    mockUpdateDoc.mockImplementation(() => new Promise((_, reject) => { refuse = reject; }));
    await updateTask('uid-1', 'task-1', { title: 'New' });
    expect(signal.consumeTasksDirty()).toBe(true); // the queue-time signal, consumed by a refresh

    refuse(new Error('permission-denied'));
    await new Promise(process.nextTick);
    expect(signal.consumeTasksDirty()).toBe(true);
    warn.mockRestore();
  });

  it('a failed sync is logged, never thrown to the screen', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockUpdateDoc.mockRejectedValue(new Error('unavailable'));
    mockDeleteDoc.mockRejectedValue(new Error('unavailable'));
    await expect(updateTask('uid-1', 'task-1', { title: 'New' })).resolves.toBeUndefined();
    await expect(deleteTask('uid-1', 'task-1')).resolves.toBeUndefined();
    await Promise.resolve();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

// ─── rolloverIncompleteTasks ─────────────────────────────────────────────────

describe('rolloverIncompleteTasks — offline-first timestamps', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBatchCommit.mockResolvedValue(undefined);
  });

  it('writes nothing even when incomplete tasks exist (KAN-363 removed rollover)', async () => {
    const docs = [{ ref: { id: 't1' }, data: () => ({}) }, { ref: { id: 't2' }, data: () => ({}) }];
    mockGetDocs.mockResolvedValue({ empty: false, docs });

    await rolloverIncompleteTasks('uid-1', TODAY);

    expect(mockBatchUpdate).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  it('does nothing when no stale tasks', async () => {
    mockGetDocs.mockResolvedValue({ empty: true, docs: [] });

    await rolloverIncompleteTasks('uid-1', TODAY);

    expect(mockBatchUpdate).not.toHaveBeenCalled();
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });
});
