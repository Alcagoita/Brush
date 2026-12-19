/**
 * KAN-414 — outings.ts: /users/{uid}/outings/{outingId}.
 *
 * Covers:
 *   - createOuting writes the day, its new lines with outingId, and attaches
 *     ticked tasks, in one batch (AC 1, AC 5)
 *   - getOuting / getOutings read it back (AC 1)
 *   - a task from the normal form carries no outingId (AC 5)
 *   - Outing cannot express a span, and nothing carries a place id (AC 2, AC 7)
 *   - an outingId on a task changes no existing task filter (AC 6)
 */

const mockBatchSet = jest.fn();
const mockBatchUpdate = jest.fn();
const mockBatchCommit = jest.fn();
const mockBatchDelete = jest.fn();
const mockGetDoc = jest.fn();
const mockGetDocs = jest.fn();
const mockAddDoc = jest.fn();
const mockSetDoc = jest.fn();
let mockDocSeq = 0;

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  collection:   jest.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
  doc:          jest.fn((parent: { path?: string } | unknown, ...segments: string[]) => {
    const base = (parent as { path?: string })?.path ?? '';
    const id = segments.length > 0 ? segments[segments.length - 1] : `auto-${++mockDocSeq}`;
    return { id, path: [base, ...segments].filter(Boolean).join('/') || `${base}/${id}` };
  }),
  writeBatch:   jest.fn(() => ({ set: mockBatchSet, delete: (...a: unknown[]) => mockBatchDelete(...a), update: mockBatchUpdate, commit: mockBatchCommit })),
  getDoc:       (...args: unknown[]) => mockGetDoc(...args),
  getDocs:      (...args: unknown[]) => mockGetDocs(...args),
  // KAN-581: the day's open lines are read from the phone's copy.
  getDocsFromCache: (...args: unknown[]) => mockGetDocs(...args),
  addDoc:       (...args: unknown[]) => mockAddDoc(...args),
  setDoc:       (...args: unknown[]) => mockSetDoc(...args),
  Timestamp:    { now: jest.fn(() => ({ _now: true })) },
  increment:    jest.fn((by: number) => ({ _increment: by })),
  query:        jest.fn((ref: unknown, ...clauses: unknown[]) => ({ ref, clauses })),
  where:        jest.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  updateDoc:    (...args: unknown[]) => mockUpdateDoc(...args),
  deleteField:  jest.fn(() => ({ _delete: true })),
  deleteDoc:    (...args: unknown[]) => mockDeleteDoc(...args),
}));
const mockDeleteDoc = jest.fn();
const mockUpdateDoc = jest.fn();

const mockMarkTasksDirty = jest.fn();
jest.mock('../../../src/services/taskMutationSignal', () => ({
  markTasksDirty: () => mockMarkTasksDirty(),
}));

import { addOutingLine, addTask, createOuting, updateOuting, forgetOuting, getAllOutingTasks, endOuting, getOuting, getOutings, getOutingTasks, markOutingArrived, releaseOpenLines, addKeepsake, setKeepsakeCount, answerKeepsakes, setNearPlaces, dismissLeisure } from '../../../src/services/firestore';
import { onOutingRefused } from '../../../src/services/firestore/outings';
import { filterActiveTasksForDate } from '../../../src/services/firestore/tasks';
import type { NewOutingLine } from '../../../src/services/firestore';
import type { Outing, Task } from '../../../src/types';

const PLACE_ID_FIELD = /place.?id|placeRef|fsq|osm.?id|google.?id/i;

beforeEach(() => {
  jest.clearAllMocks();
  mockDocSeq = 0;
  mockBatchCommit.mockResolvedValue(undefined);
});

describe('createOuting', () => {
  it('writes the day, its lines with outingId, and the ticked tasks in one batch', async () => {
    const { outing: { id } } = createOuting(
      'uid-1',
      { destination: 'Belém', centerLat: 38.6971, centerLng: -9.2063, date: '2026-12-05', window: 'afternoon' },
      [
        { title: 'Withdraw cash', category: 'personal', poi: 'atm' },
        { title: 'See Jerónimos', category: 'personal', poi: 'historical_landmark' },
      ],
      ['task-old'],
    );

    expect(id).toBe('auto-1');
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);

    const [outingSet, cashSet, landmarkSet] = mockBatchSet.mock.calls;
    expect(outingSet[0].path).toContain('users/uid-1/outings');
    expect(outingSet[1]).toEqual({
      destination: 'Belém', centerLat: 38.6971, centerLng: -9.2063, date: '2026-12-05', window: 'afternoon',
      createdAt: { _now: true },
    });
    expect(cashSet[1]).toEqual({
      title: 'Withdraw cash', category: 'personal', poi: 'atm', done: false, outingId: 'auto-1', createdAt: { _now: true },
    });
    // AC 8: the landmark line is written exactly like the errand.
    expect(Object.keys(landmarkSet[1]).sort()).toEqual(Object.keys(cashSet[1]).sort());
    expect(landmarkSet[1].outingId).toBe('auto-1');

    expect(mockBatchUpdate).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate.mock.calls[0][0].path).toBe('users/uid-1/tasks/task-old');
    expect(mockBatchUpdate.mock.calls[0][1]).toEqual({ outingId: 'auto-1' });
    expect(mockMarkTasksDirty).toHaveBeenCalledTimes(1);
  });

  it('allows an empty list', async () => {
    await createOuting('uid-1', { destination: 'Belém', centerLat: 1, centerLng: 2, date: '2026-12-05' }, [], []);
    expect(mockBatchSet).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate).not.toHaveBeenCalled();
    expect(mockMarkTasksDirty).not.toHaveBeenCalled();
  });

  it('writes no place id on the day or its lines (AC 7)', async () => {
    await createOuting(
      'uid-1',
      { destination: 'Belém', centerLat: 1, centerLng: 2, date: '2026-12-05' },
      [{ title: 'See the tower', category: 'personal', poi: 'historical_landmark' }],
      [],
    );
    for (const [, data] of mockBatchSet.mock.calls) {
      for (const key of Object.keys(data)) { expect(key).not.toMatch(PLACE_ID_FIELD); }
    }
  });
});

describe('reading a day back', () => {
  it('getOuting maps the doc', async () => {
    mockGetDoc.mockResolvedValue({
      id: 'o-1',
      exists: () => true,
      data: () => ({ destination: 'Belém', centerLat: 1, centerLng: 2, date: '2026-12-05' }),
    });
    expect(await getOuting('uid-1', 'o-1')).toEqual({
      id: 'o-1', destination: 'Belém', centerLat: 1, centerLng: 2, date: '2026-12-05',
    });
  });

  it('getOuting returns null for a missing doc', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });
    expect(await getOuting('uid-1', 'gone')).toBeNull();
  });

  it('getOutings maps every doc', async () => {
    mockGetDocs.mockResolvedValue({
      docs: [{ id: 'o-1', data: () => ({ destination: 'Belém', date: '2026-12-05' }) }],
    });
    expect(await getOutings('uid-1')).toEqual([{ id: 'o-1', destination: 'Belém', date: '2026-12-05' }]);
  });
});

describe('the normal task form', () => {
  it('creates a task with no outingId (AC 5)', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    await addTask('uid-1', { title: 'Buy milk', category: 'errands', done: false, poi: 'supermarket' } as Parameters<typeof addTask>[1]);
    expect(mockSetDoc.mock.calls[0][1]).not.toHaveProperty('outingId');
  });
});

describe('the Outing shape', () => {
  it('has a single date and no way to express a span (AC 2)', () => {
    type Keys = keyof Outing;
    // Compile-time: these must be `never` while Outing has no such fields.
    const noEndDate: Extract<Keys, 'endDate' | 'startDate' | 'areaRadius' | 'expiresAt' | 'cacheAreaId'> extends never ? true : false = true;
    expect(noEndDate).toBe(true);

    const day: Outing = {
      id: 'o', destination: 'Belém', centerLat: 1, centerLng: 2, date: '2026-12-05', createdAt: {} as Outing['createdAt'],
    };
    expect(Object.keys(day)).not.toContain('endDate');
    expect(Object.keys(day)).not.toContain('areaRadius');
  });

  it('carries no place id field, and neither does a line it creates (AC 7)', () => {
    // A line is written from NewOutingLine plus done/outingId/createdAt (see createOuting).
    const noPlaceId: Extract<keyof Outing | keyof NewOutingLine, `${string}PlaceId` | `${string}placeId` | 'placeId' | 'placeRef'> extends never ? true : false = true;
    expect(noPlaceId).toBe(true);
  });
});

describe('existing task filters (AC 6)', () => {
  it('return the same tasks whether or not they carry an outingId', () => {
    const base: Task[] = [
      { id: 'a', title: 'A', category: 'errands', done: false, createdAt: {} } as Task,
      { id: 'b', title: 'B', category: 'errands', done: false, date: '2026-12-09', createdAt: {} } as Task,
      { id: 'c', title: 'C', category: 'errands', done: false, date: '2026-12-01', createdAt: {} } as Task,
    ];
    const withDay = base.map(t => ({ ...t, outingId: 'o-1' }));
    const ids = (tasks: Task[]) => filterActiveTasksForDate(tasks, '2026-12-03').map(t => t.id);
    expect(ids(withDay)).toEqual(ids(base));
  });
});

// ─── KAN-415 ──────────────────────────────────────────────────────────────────

describe('a day on its day (KAN-415)', () => {
  it("reads every task of the day, brushed or not", async () => {
    mockGetDocs.mockResolvedValue({ docs: [
      { id: 't1', data: () => ({ title: 'Cash', done: false, outingId: 'o-1' }) },
      { id: 't2', data: () => ({ title: 'Pastéis', done: true, outingId: 'o-1' }) },
    ] });
    const tasks = await getOutingTasks('uid-1', 'o-1');
    expect(tasks.map(t => t.id)).toEqual(['t1', 't2']);
    const q = mockGetDocs.mock.calls[0][0];
    expect(q.clauses).toEqual([{ field: 'outingId', op: '==', value: 'o-1' }]);
  });

  it('marks the arrival once with a timestamp', async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await markOutingArrived('uid-1', 'o-1');
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      expect.objectContaining({ path: expect.stringContaining('outings/o-1') }),
      { arrivedAt: { _now: true } },
    );
  });

  const dayLines = () => mockGetDocs.mockResolvedValue({ docs: [
    { id: 't1', data: () => ({ title: 'Cash', done: false, outingId: 'o-1' }) },
    { id: 't2', data: () => ({ title: 'Pastéis', done: true, outingId: 'o-1' }) },
    { id: 't3', data: () => ({ title: 'Flowers', done: false, outingId: 'o-1' }) },
  ] });

  it('ends the day and sends its open tasks home in one batch, deleting nothing (AC 11)', async () => {
    dayLines();
    await endOuting('uid-1', 'o-1');
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: expect.stringContaining('outings/o-1') }),
      { endedAt: { _now: true } },
    );
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }), { outingId: { _delete: true } });
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 't3' }), { outingId: { _delete: true } });
    expect(mockBatchUpdate).toHaveBeenCalledTimes(3);
    expect(mockBatchSet).not.toHaveBeenCalled();
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
    expect(mockMarkTasksDirty).toHaveBeenCalled();
  });

  it('reads the open lines itself when ending, so a line it never loaded still goes home', async () => {
    dayLines();
    await endOuting('uid-1', 'o-1');
    const q = mockGetDocs.mock.calls[0][0];
    expect(q.clauses).toEqual([{ field: 'outingId', op: '==', value: 'o-1' }]);
    expect(mockBatchUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ id: 't2' }), expect.anything());
  });

  it('releases the open lines still linked to an ended day, and only those', async () => {
    dayLines();
    await expect(releaseOpenLines('uid-1', 'o-1')).resolves.toBe(2);
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }), { outingId: { _delete: true } });
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 't3' }), { outingId: { _delete: true } });
    expect(mockBatchUpdate).toHaveBeenCalledTimes(2);
    expect(mockMarkTasksDirty).toHaveBeenCalled();
  });

  it('writes nothing when an ended day has no open line', async () => {
    mockGetDocs.mockResolvedValue({ docs: [{ id: 't2', data: () => ({ title: 'Pastéis', done: true, outingId: 'o-1' }) }] });
    await expect(releaseOpenLines('uid-1', 'o-1')).resolves.toBe(0);
    expect(mockBatchCommit).not.toHaveBeenCalled();
    expect(mockMarkTasksDirty).not.toHaveBeenCalled();
  });

  it('adds a line to a live day as an ordinary task with its id', async () => {
    const { id } = addOutingLine('uid-1', 'o-1', { title: 'Ice cream', category: 'personal' });
    expect(mockBatchSet).toHaveBeenCalledWith(
      expect.objectContaining({ id }),
      expect.objectContaining({ title: 'Ice cream', done: false, outingId: 'o-1' }),
    );
    expect(mockMarkTasksDirty).toHaveBeenCalled();
  });
});

// ─── KAN-416 ──────────────────────────────────────────────────────────────────

describe('what a day leaves behind (KAN-416)', () => {
  it('stores a keepsake as a task of its own kind, inside the day, with no place (AC 1)', async () => {
    await addKeepsake('uid-1', 'o-1', 'Take some pictures');
    const [, data] = mockBatchSet.mock.calls[0];
    expect(data).toEqual(expect.objectContaining({
      title: 'Take some pictures', kind: 'keepsake', keepsakeCount: 0, done: false, outingId: 'o-1',
    }));
    expect(data).not.toHaveProperty('poi');
    expect(data).not.toHaveProperty('poiBrand');
    // No target, ever (AC 5).
    expect(Object.keys(data).filter(k => /goal|target|max|percent|best/i.test(k))).toEqual([]);
    expect(mockMarkTasksDirty).not.toHaveBeenCalled();
  });

  it('never sends a keepsake to the list when the day ends', async () => {
    mockGetDocs.mockResolvedValue({ docs: [
      { id: 't1', data: () => ({ title: 'Cash', done: false, outingId: 'o-1' }) },
      { id: 'k1', data: () => ({ title: 'Pictures', done: false, kind: 'keepsake', outingId: 'o-1' }) },
    ] });
    await endOuting('uid-1', 'o-1');
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }), { outingId: { _delete: true } });
    expect(mockBatchUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ id: 'k1' }), expect.anything());
  });

  it('keeps a whole count of 0 or more, with no maximum', async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await setKeepsakeCount('uid-1', 'k1', 140);
    await setKeepsakeCount('uid-1', 'k1', -2);
    expect(mockUpdateDoc.mock.calls.map(([, patch]) => patch)).toEqual([{ keepsakeCount: 140 }, { keepsakeCount: 0 }]);
  });

  it('puts the landmark line away for the day with one field', async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await dismissLeisure('uid-1', 'o-1');
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    expect(mockUpdateDoc.mock.calls[0][1]).toEqual({ leisureDismissed: true });
  });

  it('marks the question answered, and stores near places as names and kinds only', async () => {
    mockUpdateDoc.mockResolvedValue(undefined);
    await answerKeepsakes('uid-1', 'o-1');
    await setNearPlaces('uid-1', 'o-1', [{ name: 'Jerónimos', poiType: 'museum', lat: 1 } as never]);
    expect(mockUpdateDoc.mock.calls[0][1]).toEqual({ keepsakesAnswered: true });
    expect(mockUpdateDoc.mock.calls[1][1]).toEqual({ nearPlaces: [{ name: 'Jerónimos', poiType: 'museum' }] });
  });

  it('keeps a keepsake out of the active task list (AC 2, Today list)', () => {
    const tasks = [
      { id: 'a', title: 'A', category: 'personal', done: false },
      { id: 'k', title: 'K', category: 'personal', done: false, kind: 'keepsake', outingId: 'o-1' },
    ] as Task[];
    expect(filterActiveTasksForDate(tasks, '2026-12-03').map(t => t.id)).toEqual(['a']);
  });
});

describe('the Trips tab (KAN-417)', () => {
  it('keeps "Tell me that morning" when on and clears it when off (KAN-530)', async () => {
    const base = { destination: 'Sintra', centerLat: 38.8, centerLng: -9.39, date: '2026-12-12' };
    await updateOuting('u1', 'o-1', { ...base, notifyMorning: true }, [], [], []);
    expect(mockBatchUpdate.mock.calls[0][1]).toMatchObject({ notifyMorning: true });
    mockBatchUpdate.mockClear();
    await updateOuting('u1', 'o-1', base, [], [], []);
    expect(mockBatchUpdate.mock.calls[0][1]).toMatchObject({ notifyMorning: { _delete: true } });
  });

  it('updates a waiting day in one batch: place, day, new lines, lines taken off, ticked tasks', async () => {
    await updateOuting(
      'u1', 'o-1',
      { destination: 'Sintra', centerLat: 38.8, centerLng: -9.39, date: '2026-12-12' },
      [{ title: 'Travesseiros', category: 'personal' }],
      ['t-removed'],
      ['t-ticked'],
    );
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
    const [dayRef, dayChanges] = mockBatchUpdate.mock.calls[0];
    expect(dayRef.path).toBe('users/u1/outings/o-1');
    // No window chosen: the old one is cleared, never left behind.
    expect(dayChanges).toEqual({ destination: 'Sintra', centerLat: 38.8, centerLng: -9.39, date: '2026-12-12', window: { _delete: true }, notifyMorning: { _delete: true } });
    expect(mockBatchSet).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ title: 'Travesseiros', done: false, outingId: 'o-1' }));
    // Taken off: back to the list, not deleted.
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 't-removed' }), { outingId: { _delete: true } });
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: 't-ticked' }), { outingId: 'o-1' });
    expect(mockDeleteDoc).not.toHaveBeenCalled();
    expect(mockMarkTasksDirty).toHaveBeenCalled();
  });

  it('keeps the window it is given', async () => {
    await updateOuting('u1', 'o-1', { destination: 'Belém', centerLat: 1, centerLng: 2, date: '2026-12-12', window: 'afternoon' }, [], [], []);
    expect(mockBatchUpdate.mock.calls[0][1].window).toBe('afternoon');
    expect(mockMarkTasksDirty).not.toHaveBeenCalled();
  });

  it('forgets a day with what was brushed or kept for it; an open line goes back to the list (KAN-604)', async () => {
    const held = (id: string, over: Record<string, unknown>) => ({ id, data: () => ({ title: id, outingId: 'o-1', done: false, ...over }) });
    mockGetDocs.mockResolvedValue({ docs: [held('brushed', { done: true }), held('keep', { kind: 'keepsake' }), held('open', {})] });
    const deleted: string[] = [];
    mockBatchDelete.mockImplementation((ref: { path: string }) => { deleted.push(ref.path); });
    await forgetOuting('u1', 'o-1');
    expect(deleted).toEqual(['users/u1/tasks/brushed', 'users/u1/tasks/keep', 'users/u1/outings/o-1']);
    expect(mockBatchUpdate).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate.mock.calls[0][0].path).toBe('users/u1/tasks/open');
    expect(mockBatchUpdate.mock.calls[0][1]).toEqual({ outingId: { _delete: true } });
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('counts a brush not yet counted in the batch that forgets it (KAN-604)', async () => {
    const completedAt = { toDate: () => new Date('2026-10-01T12:00:00') };
    const held = (id: string, over: Record<string, unknown>) => ({ id, data: () => ({ title: id, outingId: 'o-1', done: true, completedAt, ...over }) });
    mockGetDocs.mockResolvedValue({ docs: [held('uncounted', {}), held('counted', { countedOn: '2026-10-01' })] });
    await forgetOuting('u1', 'o-1');
    expect(mockBatchSet).toHaveBeenCalledTimes(1);
    expect(mockBatchSet.mock.calls[0][0].path).toBe('users/u1/brushDays/2026-10-01');
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('reads every task that belongs to some day in one query', async () => {
    mockGetDocs.mockResolvedValue({ docs: [{ id: 't1', data: () => ({ title: 'Cash', outingId: 'o-1', done: false }) }] });
    const tasks = await getAllOutingTasks('u1');
    expect(mockGetDocs).toHaveBeenCalledTimes(1);
    expect(mockGetDocs.mock.calls[0][0].clauses).toEqual([{ field: 'outingId', op: '!=', value: null }]);
    expect(tasks.map(t => t.id)).toEqual(['t1']);
  });
});

describe('createUnplannedOuting (KAN-532)', () => {
  it('writes one memory per date, ended at the last brush, with its brushes, and returns it before the server answers', () => {
    const { createUnplannedOuting } = require('../../../src/services/firestore/outings');
    const { Timestamp } = require('@react-native-firebase/firestore');
    Timestamp.fromMillis = jest.fn((ms: number) => ({ _ms: ms }));
    mockBatchCommit.mockReturnValue(new Promise(() => {})); // offline: never lands

    const { outing } = createUnplannedOuting('uid-1', { destination: 'Sintra', centerLat: 38.8, centerLng: -9.38, date: '2026-12-06' }, 5_000, ['a', 'b', 'c']);

    expect(outing).toEqual(expect.objectContaining({ id: 'unplanned-2026-12-06', unplanned: true, destination: 'Sintra', endedAt: { _ms: 5_000 } }));
    expect(outing.arrivedAt).toBeUndefined();
    const [ref, data] = mockBatchSet.mock.calls[0];
    expect(ref.id).toBe('unplanned-2026-12-06');
    expect(data).not.toHaveProperty('arrivedAt');
    expect(mockBatchUpdate.mock.calls.map(([r, d]) => [r.id, d])).toEqual([
      ['a', { outingId: 'unplanned-2026-12-06' }],
      ['b', { outingId: 'unplanned-2026-12-06' }],
      ['c', { outingId: 'unplanned-2026-12-06' }],
    ]);
    expect(mockMarkTasksDirty).toHaveBeenCalled();
  });
});

// ─── KAN-581: offline first ──────────────────────────────────────────────────

describe('day-out writes never wait for the server (KAN-581)', () => {
  /** A server that never answers, as in airplane mode. */
  const never = () => new Promise<void>(() => {});
  const NEW_DAY = { destination: 'Belém', centerLat: 1, centerLng: 2, date: '2026-12-05' };

  it('keep, change, add a line and add a keepsake return with the server silent', async () => {
    mockBatchCommit.mockImplementation(never);

    const kept = createOuting('uid-1', NEW_DAY, [{ title: 'Cash', category: 'personal', poi: 'atm' }], []);
    expect(kept.outing).toEqual(expect.objectContaining({ id: 'auto-1', destination: 'Belém' }));
    expect(updateOuting('uid-1', 'o-1', NEW_DAY, [], [], [])).toHaveProperty('saved');
    expect(addOutingLine('uid-1', 'o-1', { title: 'Ice cream', category: 'personal' })).toHaveProperty('id');
    expect(addKeepsake('uid-1', 'o-1', 'Pictures')).toHaveProperty('id');
  });

  it('ends a day and sends its lines home with the server silent', async () => {
    mockBatchCommit.mockImplementation(never);
    mockGetDocs.mockResolvedValue({ docs: [{ id: 't1', data: () => ({ title: 'Cash', done: false, outingId: 'o-1' }) }] });

    await expect(endOuting('uid-1', 'o-1')).resolves.toHaveProperty('saved');
    await expect(releaseOpenLines('uid-1', 'o-1')).resolves.toBe(1);
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({ path: expect.stringContaining('t1') }), { outingId: { _delete: true } });
  });

  it('still ends the day when the phone holds none of its lines', async () => {
    mockGetDocs.mockRejectedValue(new Error('Failed to get documents from cache'));
    await endOuting('uid-1', 'o-1');
    expect(mockBatchUpdate).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate.mock.calls[0][1]).toEqual({ endedAt: { _now: true } });
  });

  it('a refused write is handed back through saved, and the list is read again', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockBatchCommit.mockRejectedValue(new Error('permission-denied'));
    const { saved } = addOutingLine('uid-1', 'o-1', { title: 'Ice cream', category: 'personal' });
    mockMarkTasksDirty.mockClear();

    await expect(saved).rejects.toThrow('permission-denied');
    expect(mockMarkTasksDirty).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('tells whoever shows the day which day and which write was refused', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockBatchCommit.mockRejectedValue(new Error('permission-denied'));
    const heard = jest.fn();
    const stop = onOutingRefused(heard);
    mockGetDocs.mockResolvedValue({ docs: [] });

    const { saved } = await endOuting('uid-1', 'o-1');
    await expect(saved).rejects.toThrow();
    expect(heard).toHaveBeenCalledWith('o-1', 'end');

    stop();
    await expect(addKeepsake('uid-1', 'o-1', 'Pictures').saved).rejects.toThrow();
    expect(heard).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
