/**
 * shareImage — KAN-531
 *
 * Opens the system share sheet with an image file. Never a link: the picture
 * goes from the phone to the app the user picks, and nowhere else. Throws when
 * sharing is not available, so the caller can say so.
 */

import * as Sharing from 'expo-sharing';

export async function shareImage(uri: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device');
  }
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}
