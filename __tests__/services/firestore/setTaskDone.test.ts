/**
 * KAN-226 / KAN-240 / KAN-604 / KAN-580 — setTaskDone.
 *
 * completedPlaceId/Name/PoiType are a snapshot of the current completion:
 * written on a `done: true` call with a place, deleted in every other case.
 *
 * KAN-580: offline first. The task is read from the phone's copy
 * (`getDocFromCache`), the task and its day count go in one batch whose server
 * answer is `synced`, and nothing waits for the server. The learned-place
 * counters move by increment(±1) in a batch of their own.
 *
 * The fake Firestore below keeps a path -> data store. A batch applies its
 * writes to the store as soon as `commit` is called (the phone's copy), and
 * the commit promise is the server's answer, which a test can hold open or
 * refuse.
 */

const NOW_TIMESTAMP = { _isNow: true };
const DELETE_FIELD_SENTINEL = { _delete: true };

type Data = Record<string, unknown>;
let mockStore: Record<string, Data | undefined>;
let mockServer: () => Promise<void>;
const mockBatchUpdate = jest.fn();
const mockBatchSet = jest.fn();
const mockGetDocFromCache = jest.fn();
/** Paths each batch wrote, in the order the batches were made. */
let mockBatches: string[][];

function mockApply(path: string, data: Data, merge: boolean) {
  const current: Data = merge ? { ...(mockStore[path] ?? {}) } : {};
  for (const [key, value] of Object.entries(data)) {
    if (value === DELETE_FIELD_SENTINEL) {
      delete current[key];
    } else if (value && typeof value === 'object' && '_increment' in value) {
      const prev = typeof current[key] === 'number' ? (current[key] as number) : 0;
      current[key] = prev + (value as { _increment: number })._increment;
    } else {
      current[key] = value;
    }
  }
  mockStore[path] = current;
}

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore:    jest.fn(() => ({ _type: 'db' })),
  collection:      jest.fn(),
  doc:             jest.fn((...args: unknown[]) => ({ _type: 'doc', path: args.slice(1).join('/') })),
  getDoc:          jest.fn(),
  getDocFromCache: (ref: { path: string }) => mockGetDocFromCache(ref),
  getDocs:         jest.fn(),
  updateDoc:       jest.fn(),
  deleteDoc:       jest.fn(),
  deleteField:     jest.fn(() => DELETE_FIELD_SENTINEL),
  setDoc:          jest.fn(),
  writeBatch:      jest.fn(() => {
    const ops: Array<() => void> = [];
    const paths: string[] = [];
    mockBatches.push(paths);
    return {
      update: (ref: { path: string }, data: Data) => {
        paths.push(ref.path);
        mockBatchUpdate(ref.path, data);
        ops.push(() => mockApply(ref.path, data, true));
      },
      set: (ref: { path: string }, data: Data, options?: { merge?: boolean }) => {
        paths.push(ref.path);
        mockBatchSet(ref.path, data, options);
        ops.push(() => mockApply(ref.path, data, !!options?.merge));
      },
      delete: jest.fn(),
      commit: () => {
        ops.forEach(op => op());
        return mockServer();
      },
    };
  }),
  query:           jest.fn(),
  where:           jest.fn(),
  orderBy:         jest.fn(),
  increment:       jest.fn((by: number) => ({ _increment: by })),
  Timestamp:       { now: jest.fn(() => NOW_TIMESTAMP) },
}));

import { setTaskDone } from '../../../src/services/firestore';

const TASK_PATH    = 'users/uid-1/tasks/task-1';
const COUNTER_PATH = (placeId: string) => `users/uid-1/learnedPlaceCounts/${placeId}`;
const PLACE_A = { placeId: 'place-a', name: 'Pingo Doce', poiType: 'supermarket' };
const PLACE_B = { placeId: 'place-b', name: 'Continente', poiType: 'supermarket' };

describe('setTaskDone', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStore = {};
    mockBatches = [];
    mockServer = () => Promise.resolve();
    mockGetDocFromCache.mockImplementation((ref: { path: string }) => {
      const data = mockStore[ref.path];
      return Promise.resolve({ exists: () => data !== undefined, data: () => data });
    });
  });

  it('marks done and deletes completedPlace* fields when completedPlace is omitted', async () => {
    mockStore[TASK_PATH] = { completedPlaceName: 'stale' };
    await setTaskDone('uid-1', 'task-1', true);

    expect(mockStore[TASK_PATH]).toMatchObject({ done: true, completedAt: NOW_TIMESTAMP });
    expect(mockStore[TASK_PATH]).not.toHaveProperty('completedPlaceName');
    expect(mockStore[COUNTER_PATH('place-a')]).toBeUndefined();
  });

  it('persists the place and creates its counter at 1', async () => {
    mockStore[TASK_PATH] = {};
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    expect(mockStore[TASK_PATH]).toMatchObject({
      completedPlaceId: 'place-a', completedPlaceName: 'Pingo Doce', completedPoiType: 'supermarket',
    });
    expect(mockStore[COUNTER_PATH('place-a')]).toEqual({ ...PLACE_A, visitCount: 1 });
  });

  it('adds to an existing counter rather than overwriting the visit history', async () => {
    mockStore[TASK_PATH] = {};
    mockStore[COUNTER_PATH('place-a')] = { ...PLACE_A, visitCount: 4 };
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    expect(mockStore[COUNTER_PATH('place-a')]?.visitCount).toBe(5);
    expect(mockBatchSet).toHaveBeenCalledWith(COUNTER_PATH('place-a'), { ...PLACE_A, visitCount: { _increment: 1 } }, { merge: true });
  });

  it('never reads a counter before writing it', async () => {
    mockStore[TASK_PATH] = { done: true, completedPlaceId: 'place-a', completedPlaceName: 'Pingo Doce', completedPoiType: 'supermarket' };
    await setTaskDone('uid-1', 'task-1', true, PLACE_B);

    expect(mockGetDocFromCache).toHaveBeenCalledTimes(1);
    expect(mockGetDocFromCache).toHaveBeenCalledWith(expect.objectContaining({ path: TASK_PATH }));
  });

  it('deletes completedPlace* fields when undone, even if a place is passed, and takes the visit back', async () => {
    mockStore[TASK_PATH] = {};
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);
    await setTaskDone('uid-1', 'task-1', false, PLACE_A);

    expect(mockStore[TASK_PATH]).toMatchObject({ done: false });
    // Removed, never null: the rules take a timestamp or no field.
    expect(mockStore[TASK_PATH]).not.toHaveProperty('completedAt');
    expect(mockStore[TASK_PATH]).not.toHaveProperty('completedPlaceId');
    // Left at 0 rather than deleted; readers skip it.
    expect(mockStore[COUNTER_PATH('place-a')]?.visitCount).toBe(0);
  });

  it('keeps counts right across brush, undo and re-brush at another place', async () => {
    mockStore[TASK_PATH] = {};
    mockStore[COUNTER_PATH('place-a')] = { ...PLACE_A, visitCount: 2 };

    await setTaskDone('uid-1', 'task-1', true, PLACE_A);   // A: 3
    await setTaskDone('uid-1', 'task-1', false);           // A: 2
    await setTaskDone('uid-1', 'task-1', true, PLACE_B);   // B: 1
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);   // B: 0, A: 3 (re-brush without undo)

    expect(mockStore[COUNTER_PATH('place-a')]?.visitCount).toBe(3);
    expect(mockStore[COUNTER_PATH('place-b')]?.visitCount).toBe(0);
  });

  it('moves no counter when re-brushing at the same place', async () => {
    mockStore[TASK_PATH] = { done: true, completedPlaceId: 'place-a', completedPlaceName: 'Pingo Doce', completedPoiType: 'supermarket' };
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    expect(mockBatchSet).not.toHaveBeenCalledWith(COUNTER_PATH('place-a'), expect.anything(), expect.anything());
  });

  it('takes a visit back from a forgotten brand with a valid document', async () => {
    // The counter doc is gone (KAN-304 forget); the write still carries the
    // name and type, so the rules accept it as a create.
    mockStore[TASK_PATH] = { done: true, completedPlaceId: 'place-a', completedPlaceName: 'Pingo Doce', completedPoiType: 'supermarket' };
    await setTaskDone('uid-1', 'task-1', false);

    expect(mockStore[COUNTER_PATH('place-a')]).toEqual({ ...PLACE_A, visitCount: -1 });
  });

  it('writes the task without touching counts when the phone has no copy of it', async () => {
    mockGetDocFromCache.mockRejectedValueOnce(new Error('Failed to get document from cache'));
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    expect(mockBatchUpdate).toHaveBeenCalledWith(TASK_PATH, expect.objectContaining({ done: true }));
    expect(mockStore[COUNTER_PATH('place-a')]?.visitCount).toBe(1);
  });

  it('returns before the server answers, with the change already on the phone', async () => {
    mockServer = () => new Promise(() => {}); // offline: never answers
    mockStore[TASK_PATH] = {};

    const write = await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    expect(mockStore[TASK_PATH]?.done).toBe(true);
    let settled = false;
    write.synced.then(() => { settled = true; }, () => { settled = true; });
    await Promise.resolve();
    expect(settled).toBe(false);
  });

  it('hands back the server refusing the brush through synced, never by throwing', async () => {
    const refused = new Error('permission-denied');
    // Only the task and day batch is refused; its answer is synced.
    let commits = 0;
    mockServer = () => (++commits === 1 ? Promise.reject(refused) : Promise.resolve());
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockStore[TASK_PATH] = {};

    const write = await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    await expect(write.synced).rejects.toBe(refused);
    warn.mockRestore();
  });

  it('a refused counter never touches the brush: task and day still sync', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    // The second batch is the counters'; the server refuses only that one.
    let commits = 0;
    mockServer = () => (++commits === 2 ? Promise.reject(new Error('permission-denied')) : Promise.resolve());
    mockStore[TASK_PATH] = {};

    const write = await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    await expect(write.synced).resolves.toBeUndefined();
    const day = mockStore[TASK_PATH]?.countedOn as string;
    expect(mockBatches).toEqual([
      [TASK_PATH, `users/uid-1/brushDays/${day}`],
      [COUNTER_PATH('place-a')],
    ]);
    expect(commits).toBe(2);
    warn.mockRestore();
  });

  // KAN-604 — the number brushed per day, which outlives the task.
  it('adds one to the day when brushing, and takes it from that day on undo', async () => {
    mockStore[TASK_PATH] = {};
    await setTaskDone('uid-1', 'task-1', true);
    const day = mockStore[TASK_PATH]?.countedOn as string;
    expect(mockBatchSet).toHaveBeenCalledWith(`users/uid-1/brushDays/${day}`, { date: day, count: { _increment: 1 } }, { merge: true });

    mockStore[TASK_PATH] = { done: true, countedOn: '2026-10-01' };
    mockBatchSet.mockClear();
    await setTaskDone('uid-1', 'task-1', false);
    expect(mockBatchSet).toHaveBeenCalledWith('users/uid-1/brushDays/2026-10-01', { date: '2026-10-01', count: { _increment: -1 } }, { merge: true });
    expect(mockStore[TASK_PATH]?.countedOn).toBeUndefined();
  });

  it('does not count a task already counted', async () => {
    mockStore[TASK_PATH] = { done: true, countedOn: '2026-10-01' };

    await setTaskDone('uid-1', 'task-1', true);

    expect(mockBatchSet).not.toHaveBeenCalled();
  });

  it('counts the brush on the day it was made, even when the read ends after midnight', async () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 9, 1, 23, 59, 59));
    mockStore[TASK_PATH] = {};
    mockGetDocFromCache.mockImplementationOnce(() => {
      jest.setSystemTime(new Date(2026, 9, 2, 0, 0, 1));
      return Promise.resolve({ exists: () => true, data: () => ({}) });
    });

    await setTaskDone('uid-1', 'task-1', true);
    jest.useRealTimers();

    expect(mockStore[TASK_PATH]?.countedOn).toBe('2026-10-01');
  });
});
