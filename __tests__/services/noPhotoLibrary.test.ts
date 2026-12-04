/**
 * KAN-416, AC 6 — keepsakes are counted by the user, never read from the
 * phone: no photo library module is installed or imported, and no photo
 * permission is declared.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../..');
const MEDIA = /expo-media-library|@react-native-camera-roll|react-native-image-picker|expo-image-picker|react-native-photo|CameraRoll/;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { return sourceFiles(full); }
    return /\.(ts|tsx|js)$/.test(entry.name) ? [full] : [];
  });
}

it('installs no photo library module', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  expect(deps.filter(dep => MEDIA.test(dep))).toEqual([]);
});

it('imports no photo library module anywhere in the app', () => {
  const importing = sourceFiles(path.join(ROOT, 'src')).filter(file => MEDIA.test(fs.readFileSync(file, 'utf8')));
  expect(importing).toEqual([]);
});

it('declares no photo permission', () => {
  const ios = fs.existsSync(path.join(ROOT, 'ios'))
    ? fs.readdirSync(path.join(ROOT, 'ios')).map(dir => path.join(ROOT, 'ios', dir, 'Info.plist'))
    : [];
  const files = [path.join(ROOT, 'app.json'), path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), ...ios]
    .filter(file => fs.existsSync(file));
  for (const file of files) {
    expect(fs.readFileSync(file, 'utf8')).not.toMatch(/READ_MEDIA_IMAGES|READ_EXTERNAL_STORAGE|NSPhotoLibrary/);
  }
});
