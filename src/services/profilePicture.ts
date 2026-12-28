/**
 * profilePicture.ts — KAN-650: the picture friends see.
 *
 * Chosen from the phone, cropped to a square, made small, uploaded to the
 * user's own folder. The server then checks it, keeps it and tells friends.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { getStorage, putFile, ref } from '@react-native-firebase/storage';
import { useOwnPhotoStore } from '../store/ownPhotoStore';
import { setPicture } from './friends';

const SIDE_PX = 512;
const MAX_BYTES = 100 * 1024;
const QUALITIES = [0.8, 0.6, 0.4, 0.2];

/** The file to upload, or null when the user chose nothing. */
export async function choosePicture(): Promise<string | null> {
  const chosen = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  if (chosen.canceled) { return null; }
  const { uri, width, height } = chosen.assets[0];
  // Cropped here too: not every phone's editor keeps the square.
  const side = Math.min(width, height);
  const image = await ImageManipulator.manipulate(uri)
    .crop({ originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side })
    .resize({ width: SIDE_PX, height: SIDE_PX })
    .renderAsync();
  for (const compress of QUALITIES) {
    const saved = await image.saveAsync({ compress, format: SaveFormat.JPEG, base64: true });
    if ((saved.base64?.length ?? 0) * 0.75 <= MAX_BYTES) { return saved.uri; }
  }
  throw new Error('picture_too_big');
}

export async function uploadPicture(uid: string, file: string): Promise<void> {
  const id = String(Date.now());
  await putFile(ref(getStorage(), `profilePictures/${uid}/${id}.jpg`), file, { contentType: 'image/jpeg' });
  const { photoURL } = await setPicture(id);
  useOwnPhotoStore.getState().set(uid, photoURL);
}

export async function removePicture(uid: string): Promise<void> {
  await setPicture(null);
  useOwnPhotoStore.getState().set(uid, null);
}
