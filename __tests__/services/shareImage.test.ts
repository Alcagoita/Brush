/**
 * shareImage — KAN-531: the system share sheet gets the file, as a PNG.
 */
const mockAvailable = jest.fn();
const mockShare = jest.fn();
jest.mock('expo-sharing', () => ({
  isAvailableAsync: (...a: unknown[]) => mockAvailable(...a),
  shareAsync: (...a: unknown[]) => mockShare(...a),
}));

import { shareImage } from '../../src/services/shareImage';

beforeEach(() => { jest.clearAllMocks(); mockShare.mockResolvedValue(undefined); });

it('opens the share sheet with the image file', async () => {
  mockAvailable.mockResolvedValue(true);
  await shareImage('file:///tmp/day.png');
  expect(mockShare).toHaveBeenCalledWith('file:///tmp/day.png', { mimeType: 'image/png', UTI: 'public.png' });
});

it('throws, and opens nothing, when sharing is not available', async () => {
  mockAvailable.mockResolvedValue(false);
  await expect(shareImage('file:///tmp/day.png')).rejects.toThrow();
  expect(mockShare).not.toHaveBeenCalled();
});
