import { readFileSync } from 'fs';
import { join } from 'path';

const mockGetDoc = jest.fn();
const mockSetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockDeleteField = jest.fn(() => '__delete__');

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: () => ({}),
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  getDoc: (...a: unknown[]) => mockGetDoc(...a),
  setDoc: (...a: unknown[]) => mockSetDoc(...a),
  updateDoc: (...a: unknown[]) => mockUpdateDoc(...a),
  deleteField: () => mockDeleteField(),
  serverTimestamp: jest.fn(),
}));

import { getTripOfferMemory, setTripOfferMemory } from '../../../src/services/firestore/preferences';

const MEMORY = { note: { lat: 41.1, lng: -8.6, name: 'Porto', firstSeenAt: 1 }, blocked: [{ lat: 40, lng: -8 }] };

beforeEach(() => {
  jest.clearAllMocks();
  mockSetDoc.mockResolvedValue(undefined);
  mockUpdateDoc.mockResolvedValue(undefined);
});

describe('trip offer memory (KAN-606)', () => {
  it('reads from the owner-only private document', async () => {
    mockGetDoc.mockResolvedValue({ data: () => MEMORY });
    await expect(getTripOfferMemory('u1')).resolves.toEqual(MEMORY);
    expect(mockGetDoc).toHaveBeenCalledWith({ path: 'users/u1/private/tripOffer' });
  });

  it('returns null when nothing is stored', async () => {
    mockGetDoc.mockResolvedValue({ data: () => undefined });
    await expect(getTripOfferMemory('u1')).resolves.toBeNull();
  });

  it('writes to the private document and clears the old root field', async () => {
    await setTripOfferMemory('u1', MEMORY);
    expect(mockSetDoc).toHaveBeenCalledWith({ path: 'users/u1/private/tripOffer' }, MEMORY);
    expect(mockUpdateDoc).toHaveBeenCalledWith({ path: 'users/u1' }, { tripOffer: '__delete__' });
  });

  it('still saves when the root document cannot be cleaned', async () => {
    mockUpdateDoc.mockRejectedValue(new Error('not-found'));
    await expect(setTripOfferMemory('u1', MEMORY)).resolves.toBeUndefined();
    expect(mockSetDoc).toHaveBeenCalled();
  });

  it('does not write the memory to the root document', async () => {
    await setTripOfferMemory('u1', MEMORY);
    for (const call of mockUpdateDoc.mock.calls) {
      expect(call[1]).not.toHaveProperty('note');
      expect(call[1]).not.toHaveProperty('blocked');
    }
  });
});

describe('trip offer rules (KAN-606)', () => {
  const rules = readFileSync(join(__dirname, '../../../firestore.rules'), 'utf8');
  const block = rules.slice(rules.indexOf('match /private/tripOffer'), rules.indexOf('match /userPreferences/prefs'));

  it('is readable and writable by the owner only, and never deletable', () => {
    expect(block).toContain('allow read: if isOwner(userId);');
    expect(block).toContain('allow create, update: if isOwner(userId)');
    expect(block).toContain('allow delete: if false;');
    expect(block).not.toMatch(/request\.auth != null\s*;/);
  });

  it('accepts only a note and a bounded blocked list', () => {
    const fn = rules.slice(rules.indexOf('function validTripOfferMemory'), rules.indexOf('function validUserPreferencesData'));
    expect(fn).toContain("hasOnly(['note', 'blocked'])");
    expect(fn).toContain('data.blocked.size() <= 200');
  });
});
