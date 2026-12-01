/**
 * mallSnapshots.ts — a stored shopping-centre snapshot is still read (KAN-237).
 */

const mockGetDoc = jest.fn();

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  collection:   jest.fn(() => ({ _type: 'collection' })),
  doc:          jest.fn(() => ({ _type: 'doc' })),
  getDoc:       (...args: unknown[]) => mockGetDoc(...args),
}));

import { getMallSnapshot } from '../../src/services/mallSnapshots';

beforeEach(() => { jest.clearAllMocks(); });

describe('getMallSnapshot', () => {
  it('returns null when no snapshot doc exists', async () => {
    mockGetDoc.mockResolvedValue({ data: () => undefined });
    expect(await getMallSnapshot('uid-1')).toBeNull();
  });

  it('returns the snapshot data when a doc exists', async () => {
    const data = { placeId: 'mall-1', name: 'Test Centre' };
    mockGetDoc.mockResolvedValue({ data: () => data });
    expect(await getMallSnapshot('uid-1')).toEqual(data);
  });
});
