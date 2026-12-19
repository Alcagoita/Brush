/**
 * KAN-240 — getLearnedPlaceCounts: reads the small, bounded
 * `/users/{uid}/learnedPlaceCounts` collection (one doc per distinct venue,
 * kept current by setTaskDone's counter batch) for learnedPlaces.ts to rank —
 * replaces the old getCompletedTasksWithPlace, which re-scanned the user's
 * entire completed-task history on every call.
 */

const mockGetDocs = jest.fn();
const mockDeleteDoc = jest.fn().mockResolvedValue(undefined);

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  collection:   jest.fn(() => ({ _type: 'collection' })),
  doc:          jest.fn(() => ({ _type: 'doc' })),
  getDocs:      (...args: unknown[]) => mockGetDocs(...args),
  deleteDoc:    (...args: unknown[]) => mockDeleteDoc(...args),
  query:        jest.fn(),
  where:        jest.fn(),
  orderBy:      jest.fn(),
  Timestamp:    { now: jest.fn(), fromDate: jest.fn() },
}));

import { getLearnedPlaceCounts, removeLearnedBrand } from '../../../src/services/firestore';

function fakeSnap(docs: Array<{ id: string; data: Record<string, unknown> }>) {
  return { docs: docs.map(d => ({ id: d.id, data: () => d.data })) };
}

describe('getLearnedPlaceCounts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('maps returned docs into LearnedPlace objects keyed by placeId', async () => {
    mockGetDocs.mockResolvedValue(fakeSnap([
      { id: 'hp_1', data: { name: 'Corner ATM', poiType: 'atm', visitCount: 3 } },
      { id: 'hp_2', data: { name: 'Sightglass', poiType: 'cafe', visitCount: 5 } },
    ]));

    const counts = await getLearnedPlaceCounts('uid-1');

    expect(counts).toEqual([
      { placeId: 'hp_1', name: 'Corner ATM', poiType: 'atm', visitCount: 3 },
      { placeId: 'hp_2', name: 'Sightglass', poiType: 'cafe', visitCount: 5 },
    ]);
  });

  it('skips places whose visits were all taken back (KAN-580: counts at 0 or below stay)', async () => {
    mockGetDocs.mockResolvedValue(fakeSnap([
      { id: 'hp_1', data: { name: 'Corner ATM', poiType: 'atm', visitCount: 0 } },
      { id: 'hp_2', data: { name: 'Sightglass', poiType: 'cafe', visitCount: -1 } },
      { id: 'hp_3', data: { name: 'Pingo Doce', poiType: 'supermarket', visitCount: 2 } },
    ]));

    const counts = await getLearnedPlaceCounts('uid-1');

    expect(counts.map(c => c.placeId)).toEqual(['hp_3']);
  });

  it('returns an empty array when the user has no counted places yet', async () => {
    mockGetDocs.mockResolvedValue(fakeSnap([]));
    const counts = await getLearnedPlaceCounts('uid-1');
    expect(counts).toEqual([]);
  });
});

describe('removeLearnedBrand', () => {
  it('forgets every branch of the brand, spent ones included (KAN-580)', async () => {
    mockGetDocs.mockResolvedValue(fakeSnap([
      { id: 'pd_1', data: { name: 'Pingo Doce', poiType: 'supermarket', visitCount: 3 } },
      { id: 'pd_2', data: { name: 'Pingo Doce', poiType: 'supermarket', visitCount: -1 } },
      { id: 'ct_1', data: { name: 'Continente', poiType: 'supermarket', visitCount: 2 } },
    ]));

    await removeLearnedBrand('uid-1', 'supermarket', 'Pingo Doce');

    expect(mockDeleteDoc).toHaveBeenCalledTimes(2);
  });
});
