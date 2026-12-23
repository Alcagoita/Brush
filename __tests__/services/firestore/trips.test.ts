/**
 * KAN-234 — trips.ts: CRUD for /users/{uid}/trips/{tripId}.
 *
 * Covers:
 *   - addTrip stamps createdAt and returns the new doc id
 *   - getTrips maps docs into Trip objects, including optional startDate/endDate/preRefreshedAt
 *   - getTrip maps one trip doc
 *   - updateTrip writes mutable trip metadata
 *   - deleteTrip removes the doc (habitat_places cleanup is the caller's job — see module docs)
 */

const mockAddDoc    = jest.fn();
const mockGetDocs   = jest.fn();
const mockGetDoc    = jest.fn();
const mockUpdateDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockSetDoc = jest.fn();
const mockBatch = { set: jest.fn(), update: jest.fn(), delete: jest.fn(), commit: jest.fn() };
const mockDeleteField = jest.fn((..._args: unknown[]) => ({ _type: 'deleteField' }));

const mockDoc = jest.fn((..._args: unknown[]): unknown => ({ _type: 'doc' }));
const mockQuery = jest.fn();
const mockWhere = jest.fn();

const NOW_TIMESTAMP = { _isNow: true };

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  collection:   jest.fn(() => ({ _type: 'collection' })),
  doc:          (...args: unknown[]) => mockDoc(...args),
	  addDoc:       (...args: unknown[]) => mockAddDoc(...args),
	  getDocs:      (...args: unknown[]) => mockGetDocs(...args),
  // The trip's tasks are read from the phone's copy (KAN-582).
  getDocsFromCache: (...args: unknown[]) => mockGetDocs(...args),
	  getDoc:       (...args: unknown[]) => mockGetDoc(...args),
	  updateDoc:    (...args: unknown[]) => mockUpdateDoc(...args),
	  deleteDoc:    (...args: unknown[]) => mockDeleteDoc(...args),
	  deleteField:  (...args: unknown[]) => mockDeleteField(...args),
  setDoc:       (...args: unknown[]) => mockSetDoc(...args),
  writeBatch:   () => mockBatch,
  increment:    (by: number) => ({ _increment: by }),
  query:        (...args: unknown[]) => mockQuery(...args),
  where:        (...args: unknown[]) => mockWhere(...args),
	  Timestamp:    { now: jest.fn(() => NOW_TIMESTAMP) },
	}));

import { act } from '@testing-library/react-native';
import { addTrip, getTrips, getTrip, updateTrip, deleteTrip } from '../../../src/services/firestore';
import type { Trip } from '../../../src/types';
import { __resetTasksDirtyForTests, consumeTasksDirty } from '../../../src/services/taskMutationSignal';

function fakeSnap(docs: Array<{ id: string; data: Record<string, unknown> }>) {
  return { docs: docs.map(d => ({ id: d.id, data: () => d.data })) };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetDocs.mockResolvedValue({ docs: [] });
  mockUpdateDoc.mockResolvedValue(undefined);
  mockDeleteDoc.mockResolvedValue(undefined);
  mockBatch.commit.mockResolvedValue(undefined);
  mockSetDoc.mockResolvedValue(undefined);
});

describe('addTrip', () => {
  it('stamps createdAt and returns the new doc id', async () => {
    mockAddDoc.mockResolvedValue({ id: 'trip-1' });

    const tripData: Omit<Trip, 'id' | 'createdAt'> = {
      destination: 'Faro, Portugal',
      placeRef: 'place-abc',
      centerLat: 37.0179,
      centerLng: -7.9304,
      areaRadius: 15_000,
      cacheAreaId: 'ta_123',
      expiresAt: 1_800_000_000_000,
    };

    const id = await addTrip('uid-1', tripData);

    expect(id).toBe('trip-1');
    expect(mockAddDoc).toHaveBeenCalledWith(
      { _type: 'collection' },
      { ...tripData, createdAt: NOW_TIMESTAMP },
    );
  });

  it('accepts explicit undefined startDate/endDate keys (real caller shape when dates are skipped)', async () => {
    // useTripPlanner.confirmDownload always includes startDate/endDate keys
    // in the object it passes to addTrip, even when the user skipped dates
    // (skipDates sets both to undefined rather than omitting them) — this
    // must not throw. addTrip does no filtering of its own; Firestore's
    // ignoreUndefinedProperties (set globally in firebase.ts) is what
    // drops these before the write actually reaches the server.
    mockAddDoc.mockResolvedValue({ id: 'trip-2' });

    const tripData: Omit<Trip, 'id' | 'createdAt'> = {
      destination: 'Lisbon', placeRef: 'place-xyz',
      centerLat: 38.7223, centerLng: -9.1393,
      startDate: undefined, endDate: undefined,
      areaRadius: 5_000, cacheAreaId: 'ta_456', expiresAt: 1_900_000_000_000,
    };

    const id = await addTrip('uid-1', tripData);

    expect(id).toBe('trip-2');
    expect(mockAddDoc).toHaveBeenCalledWith(
      { _type: 'collection' },
      { ...tripData, createdAt: NOW_TIMESTAMP },
    );
  });
});

describe('getTrips', () => {
  it('maps docs into Trip objects, including optional date fields when present', async () => {
    mockGetDocs.mockResolvedValue(fakeSnap([
      {
        id: 'trip-1',
        data: {
          destination: 'Faro, Portugal', placeRef: 'place-abc',
          centerLat: 37.0179, centerLng: -7.9304,
          startDate: '2026-07-20', endDate: '2026-07-27',
          areaRadius: 15_000, cacheAreaId: 'ta_123', expiresAt: 1_800_000_000_000,
          createdAt: NOW_TIMESTAMP,
        },
      },
    ]));

    const trips = await getTrips('uid-1');

    expect(trips).toEqual([{
      id: 'trip-1',
      destination: 'Faro, Portugal', placeRef: 'place-abc',
      centerLat: 37.0179, centerLng: -7.9304,
      startDate: '2026-07-20', endDate: '2026-07-27',
      areaRadius: 15_000, cacheAreaId: 'ta_123', expiresAt: 1_800_000_000_000,
      createdAt: NOW_TIMESTAMP,
    }]);
  });

  it('maps a dateless trip (no startDate/endDate) correctly', async () => {
    mockGetDocs.mockResolvedValue(fakeSnap([
      {
        id: 'trip-2',
        data: {
          destination: 'Lisbon', placeRef: 'place-xyz',
          centerLat: 38.7223, centerLng: -9.1393,
          areaRadius: 5_000, cacheAreaId: 'ta_456', expiresAt: 1_900_000_000_000,
          createdAt: NOW_TIMESTAMP,
        },
      },
    ]));

    const trips = await getTrips('uid-1');

    expect(trips[0].startDate).toBeUndefined();
    expect(trips[0].endDate).toBeUndefined();
  });

  it('returns an empty array when the user has no trips', async () => {
    mockGetDocs.mockResolvedValue(fakeSnap([]));
    expect(await getTrips('uid-1')).toEqual([]);
  });
});

describe('getTrip', () => {
  it('maps one trip doc by id', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      id: 'trip-1',
      data: () => ({
        destination: 'Faro', placeRef: 'place-abc',
        centerLat: 37.0179, centerLng: -7.9304,
        areaRadius: 15_000, cacheAreaId: 'ta_123', expiresAt: 1_800_000_000_000,
        createdAt: NOW_TIMESTAMP,
      }),
    });

    await expect(getTrip('uid-1', 'trip-1')).resolves.toEqual({
      id: 'trip-1',
      destination: 'Faro', placeRef: 'place-abc',
      centerLat: 37.0179, centerLng: -7.9304,
      areaRadius: 15_000, cacheAreaId: 'ta_123', expiresAt: 1_800_000_000_000,
      createdAt: NOW_TIMESTAMP,
    });
  });

  it('returns null when the trip does not exist', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });

    await expect(getTrip('uid-1', 'missing')).resolves.toBeNull();
  });
});

describe('updateTrip', () => {
  it('writes mutable trip fields', async () => {
    mockUpdateDoc.mockResolvedValue(undefined);

    await updateTrip('uid-1', 'trip-1', {
      startDate: '2026-07-24',
      endDate: '2026-07-28',
      areaRadius: 40_000,
      expiresAt: 1_700_000_000_000,
    });

    expect(mockUpdateDoc).toHaveBeenCalledWith({ _type: 'doc' }, {
      startDate: '2026-07-24',
      endDate: '2026-07-28',
      areaRadius: 40_000,
      expiresAt: 1_700_000_000_000,
    });
  });

  it('deletes date fields when an edit clears them', async () => {
    mockUpdateDoc.mockResolvedValue(undefined);

    await updateTrip('uid-1', 'trip-1', { endDate: undefined });

    expect(mockUpdateDoc).toHaveBeenCalledWith({ _type: 'doc' }, {
      endDate: { _type: 'deleteField' },
    });
  });
});

describe('deleteTrip', () => {
  it('deletes the trip document', async () => {
    mockDeleteDoc.mockResolvedValue(undefined);

    await deleteTrip('uid-1', 'trip-1');

    expect(mockDeleteDoc).toHaveBeenCalledWith({ _type: 'doc' });
  });

  it('counts a brush not yet counted when it deletes it, outside the batch (KAN-604, KAN-644)', async () => {
    const completedAt = { toDate: () => new Date('2026-10-01T12:00:00') };
    mockGetDocs.mockResolvedValue(fakeSnap([
      { id: 'uncounted', data: { done: true, completedAt } },
      { id: 'counted', data: { done: true, completedAt, countedOn: '2026-10-01' } },
      { id: 'open', data: { done: false } },
    ]));

    await deleteTrip('uid-1', 'trip-1');

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    expect(mockSetDoc.mock.calls[0][1]).toEqual({ date: '2026-10-01', count: { _increment: 1 } });
    expect(mockBatch.set).not.toHaveBeenCalled();
    expect(mockBatch.delete).toHaveBeenCalledTimes(4);
  });
});

describe('trip writes mark Today for a re-read (KAN-507)', () => {
  beforeEach(() => __resetTasksDirtyForTests());

  it('marks after add, update and delete', async () => {
    mockAddDoc.mockResolvedValue({ id: 'trip-1' });
    await addTrip('u1', { destination: 'Faro' } as Omit<Trip, 'id' | 'createdAt'>);
    expect(consumeTasksDirty()).toBe(true);
    mockUpdateDoc.mockResolvedValue(undefined);
    await updateTrip('u1', 'trip-1', { startDate: '2026-12-11' });
    expect(consumeTasksDirty()).toBe(true);
    mockDeleteDoc.mockResolvedValue(undefined);
    await deleteTrip('u1', 'trip-1');
    expect(consumeTasksDirty()).toBe(true);
  });

  it('a refused delete is only logged, and Today reads again', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    let refuse: (error: Error) => void = () => {};
    mockDeleteDoc.mockReturnValue(new Promise<void>((_resolve, reject) => { refuse = reject; }));
    await expect(deleteTrip('u1', 'trip-1')).resolves.toBeUndefined();
    // Today has already read again after the delete itself.
    expect(consumeTasksDirty()).toBe(true);
    expect(consumeTasksDirty()).toBe(false);
    await act(async () => { refuse(new Error('permission-denied')); });
    expect(warn).toHaveBeenCalledWith('[trips] delete sync failed', expect.any(Error));
    expect(consumeTasksDirty()).toBe(true);
    warn.mockRestore();
  });
});

describe('trip writes finish on the phone (KAN-582)', () => {
  const never = () => new Promise<void>(() => {});

  it('updateTrip returns before the server answers', async () => {
    mockUpdateDoc.mockReturnValue(never());
    await expect(updateTrip('u1', 'trip-1', { expiresAt: 1 })).resolves.toBeUndefined();
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
  });

  it('deleteTrip returns before the server answers', async () => {
    mockDeleteDoc.mockReturnValue(never());
    await expect(deleteTrip('u1', 'trip-1')).resolves.toBeUndefined();
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1);
  });

  it('a trip with tasks: the batch is started, not awaited', async () => {
    mockGetDocs.mockResolvedValue(fakeSnap([{ id: 'a', data: {} }]));
    mockBatch.commit.mockReturnValue(never());
    await expect(updateTrip('u1', 'trip-1', { startDate: '2026-08-01' })).resolves.toBeUndefined();
    await expect(deleteTrip('u1', 'trip-1')).resolves.toBeUndefined();
    expect(mockBatch.commit).toHaveBeenCalledTimes(2);
  });
});

describe('a trip and its tasks (KAN-601)', () => {
  beforeEach(() => {
    // Keep each reference's path, so the writes can be told apart.
    mockDoc.mockImplementation((_db: unknown, ...path: unknown[]) => path.join('/'));
    mockWhere.mockImplementation((...args: unknown[]) => args.join(' '));
    mockGetDocs.mockResolvedValue(fakeSnap([{ id: 'a', data: {} }, { id: 'b', data: {} }]));
  });
  afterEach(() => mockDoc.mockImplementation(() => ({ _type: 'doc' })));

  it('moves them with its first day, in the same write', async () => {
    await updateTrip('uid-1', 'trip-1', { startDate: '2026-08-01', endDate: '2026-08-05' });

    expect(mockQuery).toHaveBeenCalledWith(expect.anything(), 'tripId == trip-1');
    expect(mockBatch.update.mock.calls).toEqual([
      ['users/uid-1/trips/trip-1', { startDate: '2026-08-01', endDate: '2026-08-05' }],
      ['users/uid-1/tasks/a', { tripStartDate: '2026-08-01' }],
      ['users/uid-1/tasks/b', { tripStartDate: '2026-08-01' }],
    ]);
    expect(mockBatch.commit).toHaveBeenCalledTimes(1);
    expect(mockUpdateDoc).not.toHaveBeenCalled();
  });

  it('leaves them alone when the dates do not change', async () => {
    await updateTrip('uid-1', 'trip-1', { areaRadius: 5_000 });

    expect(mockBatch.update).not.toHaveBeenCalled();
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
  });

  it('deletes them with the trip', async () => {
    await deleteTrip('uid-1', 'trip-1');

    expect(mockQuery).toHaveBeenCalledWith(expect.anything(), 'tripId == trip-1');
    expect(mockBatch.delete.mock.calls).toEqual([
      ['users/uid-1/tasks/a'], ['users/uid-1/tasks/b'], ['users/uid-1/trips/trip-1'],
    ]);
    expect(mockBatch.commit).toHaveBeenCalledTimes(1);
  });
});
