/** KAN-650 — a small square JPEG, uploaded to the user's own folder. */
const mockPick = jest.fn();
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: (o: unknown) => mockPick(o) }));
const mockCrop = jest.fn();
const mockSave = jest.fn();
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: () => {
      const steps = { crop: (c: unknown) => { mockCrop(c); return steps; }, resize: () => steps, renderAsync: async () => ({ saveAsync: mockSave }) };
      return steps;
    },
  },
}));
const mockPut = jest.fn();
jest.mock('@react-native-firebase/storage', () => ({
  getStorage: jest.fn(() => ({})),
  ref: (_: unknown, path: string) => path,
  putFile: (...a: unknown[]) => mockPut(...a),
}));
const mockSetPicture = jest.fn();
jest.mock('../../src/services/friends', () => ({ setPicture: (id: unknown) => mockSetPicture(id) }));

import { choosePicture, removePicture, uploadPicture } from '../../src/services/profilePicture';
import { useOwnPhotoStore } from '../../src/store/ownPhotoStore';

const kb = (n: number) => 'x'.repeat(Math.ceil((n * 1024) / 0.75));

beforeEach(() => {
  jest.clearAllMocks();
  mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file://a', width: 1000, height: 600 }] });
});

it('nothing chosen is nothing to upload', async () => {
  mockPick.mockResolvedValue({ canceled: true, assets: null });
  expect(await choosePicture()).toBeNull();
});

it('crops to the middle square and presses harder until it is small enough', async () => {
  mockSave.mockResolvedValueOnce({ uri: 'big', base64: kb(150) }).mockResolvedValueOnce({ uri: 'small', base64: kb(80) });
  expect(await choosePicture()).toBe('small');
  expect(mockCrop).toHaveBeenCalledWith({ originX: 200, originY: 0, width: 600, height: 600 });
});

it('never uploads one that stays too big', async () => {
  mockSave.mockResolvedValue({ uri: 'big', base64: kb(150) });
  await expect(choosePicture()).rejects.toThrow('picture_too_big');
});

it('a profile read never puts back the picture the user just changed', () => {
  const { set, seed } = useOwnPhotoStore.getState();
  seed('me', 'https://read');
  expect(useOwnPhotoStore.getState().photoURL).toBe('https://read');
  set('me', null);
  seed('me', 'https://read');
  expect(useOwnPhotoStore.getState().photoURL).toBeNull();
  seed('someone', 'https://theirs');
  expect(useOwnPhotoStore.getState()).toMatchObject({ uid: 'someone', photoURL: 'https://theirs' });
});

it('uploads, then the server keeps it and the app shows it', async () => {
  mockSetPicture.mockResolvedValue({ photoURL: 'https://pic' });
  await uploadPicture('me', 'file://small');
  const [path, file, meta] = mockPut.mock.calls[0];
  expect(path).toMatch(/^profilePictures\/me\/\d+\.jpg$/);
  expect([file, meta]).toEqual(['file://small', { contentType: 'image/jpeg' }]);
  expect(path).toContain(mockSetPicture.mock.calls[0][0]);
  expect(useOwnPhotoStore.getState()).toMatchObject({ uid: 'me', photoURL: 'https://pic' });
});

it('a refused upload leaves the picture as it was', async () => {
  useOwnPhotoStore.getState().set('me', 'https://old');
  mockPut.mockRejectedValueOnce(new Error('refused'));
  await expect(uploadPicture('me', 'file://small')).rejects.toThrow('refused');
  expect(mockSetPicture).not.toHaveBeenCalled();
  expect(useOwnPhotoStore.getState().photoURL).toBe('https://old');
});

it('removed means none, not the Google one again', async () => {
  mockSetPicture.mockResolvedValue({ photoURL: null });
  await removePicture('me');
  expect(mockSetPicture).toHaveBeenCalledWith(null);
  expect(useOwnPhotoStore.getState().photoURL).toBeNull();
});
