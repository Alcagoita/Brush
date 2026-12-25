/**
 * KAN-416, AC 6 — keepsakes are counted by the user, never read from the phone.
 * KAN-650 adds the one place a photo is ever opened: the profile picture, which
 * the user picks one by one in the system's own picker. Nothing else may import
 * a photo module, and Android asks for no photo permission.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../..');
const MEDIA = /expo-media-library|@react-native-camera-roll|react-native-image-picker|expo-image-picker|react-native-photo|CameraRoll/;
const PICTURE = path.join(ROOT, 'src/services/profilePicture.ts');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { return sourceFiles(full); }
    return /\.(ts|tsx|js)$/.test(entry.name) ? [full] : [];
  });
}

it('installs the picker and no other photo module', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  expect(deps.filter(dep => MEDIA.test(dep))).toEqual(['expo-image-picker']);
});

it('opens it for the profile picture only', () => {
  const importing = sourceFiles(path.join(ROOT, 'src')).filter(file => MEDIA.test(fs.readFileSync(file, 'utf8')));
  expect(importing).toEqual([PICTURE]);
});

it('never asks for the library itself', () => {
  const source = fs.readFileSync(PICTURE, 'utf8');
  expect(source).not.toMatch(/requestMediaLibraryPermissions|requestCameraPermissions|launchCamera/);
});

it('takes out the permissions the picker package brings to Android', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  expect(manifest).not.toMatch(/READ_MEDIA_IMAGES/);
  for (const permission of ['CAMERA', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE']) {
    expect(manifest).toContain(`android.permission.${permission}" tools:node="remove"`);
  }
  expect(manifest.match(/EXTERNAL_STORAGE|permission\.CAMERA/g)).toHaveLength(3);
});
