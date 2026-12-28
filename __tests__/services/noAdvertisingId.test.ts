/** KAN-693: Brush has no ads, so it never asks for the phone's advertising ID. */
import fs from 'fs';
import path from 'path';

const read = (file: string) => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');

it('takes out the advertising permissions Firebase Analytics brings to Android', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  for (const permission of [
    'com.google.android.gms.permission.AD_ID',
    'android.permission.ACCESS_ADSERVICES_AD_ID',
    'android.permission.ACCESS_ADSERVICES_ATTRIBUTION',
  ]) {
    expect(manifest).toContain(`"${permission}" tools:node="remove"`);
  }
});

it('keeps Analytics from collecting the advertising ID', () => {
  expect(JSON.parse(read('firebase.json'))['react-native'].google_analytics_adid_collection_enabled).toBe(false);
});
