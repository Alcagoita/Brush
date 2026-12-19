/**
 * KAN-582 — categories.ts: writes land in the phone's copy and never wait for the server.
 */
const mockDoc = jest.fn((..._args: unknown[]) => ({ id: 'cat-new' }));
const mockSetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockDeleteDoc = jest.fn();

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  collection: jest.fn(() => ({ _type: 'collection' })),
  doc: (...args: unknown[]) => mockDoc(...args),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: unknown[]) => mockDeleteDoc(...args),
  getDocs: jest.fn(),
  query: jest.fn(),
  orderBy: jest.fn(),
}));

import { addCategory, updateCategory, deleteCategory } from '../../../src/services/firestore/categories';

const never = () => new Promise<void>(() => {});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('category writes finish on the phone (KAN-582)', () => {
  it('addCategory makes the id on the phone and returns before the server answers', async () => {
    mockSetDoc.mockReturnValue(never());
    await expect(addCategory('uid-1', { name: 'Gym', color: '#fff' })).resolves.toBe('cat-new');
    expect(mockSetDoc).toHaveBeenCalledWith({ id: 'cat-new' }, { name: 'Gym', color: '#fff', isBuiltIn: false });
  });

  it('updateCategory and deleteCategory return before the server answers', async () => {
    mockUpdateDoc.mockReturnValue(never());
    mockDeleteDoc.mockReturnValue(never());
    await expect(updateCategory('uid-1', 'c1', { name: 'Climbing' })).resolves.toBeUndefined();
    await expect(deleteCategory('uid-1', 'c1')).resolves.toBeUndefined();
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1);
  });

  it('a refused write is only logged', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDeleteDoc.mockRejectedValue(new Error('permission-denied'));
    await expect(deleteCategory('uid-1', 'c1')).resolves.toBeUndefined();
    await Promise.resolve();
    expect(warn).toHaveBeenCalledWith('[categories] delete sync failed', expect.any(Error));
    warn.mockRestore();
  });
});
