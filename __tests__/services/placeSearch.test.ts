const mockPost = jest.fn();
jest.mock('../../src/services/poiApi', () => ({
  poiApiPost: (...args: unknown[]) => mockPost(...args),
}));
jest.mock('../../src/services/reverseGeocodeCache', () => ({}));

import { searchDestinationAutocomplete, searchAddressAutocomplete } from '../../src/services/maps';

beforeEach(() => { mockPost.mockReset(); });

it('keeps the submitted address out of the URL and preserves the street coordinates', async () => {
  const match = { name: 'Rua de Belém', address: 'Lisboa', placeId: 'locationiq:1', lat: 38.7, lng: -9.2 };
  mockPost.mockResolvedValue({ results: [match] });
  expect(await searchAddressAutocomplete(' Rua de Belém 84 ')).toEqual([match]);
  expect(mockPost).toHaveBeenCalledWith('/search', { kind: 'address', text: 'Rua de Belém 84' });
});

it('sends a coarse day-out bias, returns at most five and ignores blank searches', async () => {
  expect(await searchDestinationAutocomplete('   ')).toEqual([]);
  expect(mockPost).not.toHaveBeenCalled();
  mockPost.mockResolvedValue({ results: Array(6).fill({ name: 'Faro' }) });
  expect(await searchDestinationAutocomplete('Faro', 38.7131, -9.131)).toHaveLength(5);
  expect(mockPost).toHaveBeenCalledWith('/search', { kind: 'destination', text: 'Faro', near: { lat: 38.71, lng: -9.13 } });
});

it('distinguishes no matches from a disabled service or invalid answer', async () => {
  mockPost.mockResolvedValueOnce({ results: [] }).mockRejectedValueOnce(new Error('disabled')).mockResolvedValueOnce({});
  expect(await searchAddressAutocomplete('test')).toEqual([]);
  await expect(searchAddressAutocomplete('test')).rejects.toThrow();
  await expect(searchAddressAutocomplete('test')).rejects.toThrow();
});
