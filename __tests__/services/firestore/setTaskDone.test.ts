/**
 * KAN-226 / KAN-240 / KAN-604 / KAN-580 — setTaskDone.
 *
 * completedPlaceId/Name/PoiType are a snapshot of the current completion:
 * written on a `done: true` call with a place, deleted in every other case.
 *
 * The fake Firestore below keeps a path -> data store. A write reaches the
 * store at once (the phone's copy), and its promise is the server's answer,
 * which a test can hold open or refuse.
 */

const DELETE_FIELD_SENTINEL = { _delete: true };

type Data = Record<string, unknown>;
let mockStore: Record<string, Data | undefined>;
let mockServer: () => Promise<void>;
const mockUpdate = jest.fn();
const mockBatch = jest.fn();
const mockGetDocFromCache = jest.fn();

function mockApply(path: string, data: Data) {
  const current: Data = { ...mockStore[path] };
  for (const [key, value] of Object.entries(data)) {
    if (value === DELETE_FIELD_SENTINEL) {
      delete current[key];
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
  // A write lands in the phone's copy at once; its promise is the server's answer.
  updateDoc:       (ref: { path: string }, data: Data) => {
    mockUpdate(ref.path, data);
    mockApply(ref.path, data);
    return mockServer();
  },
  deleteDoc:       jest.fn(),
  deleteField:     jest.fn(() => DELETE_FIELD_SENTINEL),
  setDoc:          jest.fn(),
  writeBatch:      () => mockBatch(),
  query:           jest.fn(),
  where:           jest.fn(),
  orderBy:         jest.fn(),
  Timestamp:       { fromDate: (date: Date) => date },
}));

import { setTaskDone } from '../../../src/services/firestore';

const TASK_PATH    = 'users/uid-1/tasks/task-1';
const PLACE_A = { placeId: 'place-a', name: 'Pingo Doce', poiType: 'supermarket' };

describe('setTaskDone', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStore = {};
    mockServer = () => Promise.resolve();
  });

  it('marks done and deletes completedPlace* fields when completedPlace is omitted', async () => {
    mockStore[TASK_PATH] = { completedPlaceName: 'stale' };
    await setTaskDone('uid-1', 'task-1', true);

    expect(mockStore[TASK_PATH]).toMatchObject({ done: true, completedAt: expect.any(Date) });
    // The local hour and day accompany the same timestamp.
    expect(mockStore[TASK_PATH].completedHour).toEqual(expect.any(Number));
    expect(mockStore[TASK_PATH]).not.toHaveProperty('completedPlaceName');
  });

  it('keeps the place on the task and counts no visit (KAN-627)', async () => {
    mockStore[TASK_PATH] = {};
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    expect(mockStore[TASK_PATH]).toMatchObject({
      completedPlaceId: 'place-a', completedPlaceName: 'Pingo Doce', completedPoiType: 'supermarket',
    });
    expect(Object.keys(mockStore).filter(path => path.includes('learnedPlaceCounts'))).toEqual([]);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('deletes completedPlace* fields when undone, even if a place is passed', async () => {
    mockStore[TASK_PATH] = {};
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);
    await setTaskDone('uid-1', 'task-1', false, PLACE_A);

    expect(mockStore[TASK_PATH]).toMatchObject({ done: false });
    // Removed, never null: the rules take a timestamp or no field.
    expect(mockStore[TASK_PATH]).not.toHaveProperty('completedAt');
    expect(mockStore[TASK_PATH]).not.toHaveProperty('completedHour');
    expect(mockStore[TASK_PATH]?.completedDay).toBeNull();
    expect(mockStore[TASK_PATH]).not.toHaveProperty('completedDayAtMs');
    expect(mockStore[TASK_PATH]).not.toHaveProperty('completedPlaceId');
  });

  it('writes the task when the phone has no copy of it', async () => {
    mockGetDocFromCache.mockRejectedValueOnce(new Error('Failed to get document from cache'));
    await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    expect(mockStore[TASK_PATH]).toMatchObject({ done: true, completedPlaceId: 'place-a', completedPlaceName: 'Pingo Doce' });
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
    mockServer = () => Promise.reject(refused);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockStore[TASK_PATH] = {};

    const write = await setTaskDone('uid-1', 'task-1', true, PLACE_A);

    await expect(write.synced).rejects.toBe(refused);
    warn.mockRestore();
  });

  it('writes only the task, even offline with an old countedOn and no cached read', async () => {
    mockStore[TASK_PATH] = { countedOn: '2026-10-01' };
    mockServer = () => new Promise(() => {});
    await setTaskDone('uid-1', 'task-1', false);
    await setTaskDone('uid-1', 'task-1', true);

    expect(mockGetDocFromCache).not.toHaveBeenCalled();
    expect(mockBatch).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledTimes(2);
    for (const [path, patch] of mockUpdate.mock.calls) {
      expect(path).toBe(TASK_PATH);
      expect(patch).not.toHaveProperty('countedOn');
    }
  });

  it('sends the local calendar day of each brush across midnight', async () => {
    jest.useFakeTimers();
    try {
      for (const [at, day] of [
        [new Date(2026, 9, 1, 23, 59, 59), '2026-10-01'],
        [new Date(2026, 9, 2, 0, 0, 1), '2026-10-02'],
      ] as const) {
        jest.setSystemTime(at);
        await setTaskDone('uid-1', 'task-1', true);
        expect(mockStore[TASK_PATH]).toMatchObject({
          completedAt: at, completedHour: at.getHours(), completedDay: day, completedDayAtMs: at.getTime(),
        });
      }
    } finally {
      jest.useRealTimers();
    }
  });
});
