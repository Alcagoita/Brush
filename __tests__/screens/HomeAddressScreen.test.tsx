import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import HomeAddressScreen from '../../src/screens/HomeAddressScreen';
import { COPY } from '../../src/constants/copy';

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('../../src/theme', () => ({
  useTheme: () => ({ palette: require('../../src/theme/tokens').lightPalette }),
}));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'user' } }),
}));
const mockSearch = jest.fn();
const mockSave = jest.fn();
jest.mock('../../src/services/maps', () => ({ searchAddressAutocomplete: (q: string) => mockSearch(q) }));
jest.mock('../../src/services/firestore', () => ({
  getUser: async () => null, setHome: (...args: unknown[]) => mockSave(...args),
}));
jest.mock('../../src/services/home', () => ({ setHomeLocation: jest.fn() }));
jest.mock('../../src/services/homeArea', () => ({ refreshHomeArea: async () => {} }));
jest.mock('../../src/services/locationAccess', () => ({ turnOnLocation: async () => true }));
jest.mock('../../src/services/geolocation', () => ({ getCurrentPositionIfPermitted: async () => ({ lat: 38, lng: -9 }) }));

it('saves the phone position from the Home button without a search', async () => {
  render(<HomeAddressScreen />);
  fireEvent.press(await screen.findByRole('button', { name: COPY.home.useHere }));
  expect(await screen.findByText(COPY.home.savedHere)).toBeTruthy();
  expect(mockSave).toHaveBeenCalledWith('user', { lat: 38, lng: -9, address: COPY.home.savedHere });
  expect(mockSearch).not.toHaveBeenCalled();
});

it('supports Enter and an explicit retry after an outage', async () => {
  mockSearch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
  render(<HomeAddressScreen />);
  const field = await screen.findByPlaceholderText(COPY.home.searchPlaceholder);
  fireEvent.changeText(field, 'Rua de Belém');
  expect(mockSearch).not.toHaveBeenCalled();
  fireEvent(field, 'submitEditing');
  expect(await screen.findByText(COPY.placeSearch.failed)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: COPY.placeSearch.submit }));
  await waitFor(() => expect(screen.getByText(COPY.placeSearch.empty)).toBeTruthy());
  expect(mockSearch).toHaveBeenCalledTimes(2);
});

it('rejects 201 characters locally and announces the search after shortening to 200', async () => {
  mockSearch.mockClear().mockResolvedValueOnce([{ placeId: 'p1', name: 'Faro', address: 'Portugal' }]);
  render(<HomeAddressScreen />);
  const field = await screen.findByPlaceholderText(COPY.home.searchPlaceholder);
  fireEvent.changeText(field, 'a'.repeat(201));
  fireEvent(field, 'submitEditing');
  expect(screen.getByText(COPY.placeSearch.tooLong)).toBeVisible();
  expect(mockSearch).not.toHaveBeenCalled();

  fireEvent.changeText(field, 'a'.repeat(200));
  fireEvent(field, 'submitEditing');
  expect(screen.getByText(COPY.placeSearch.searching)).toBeVisible();
  expect(await screen.findByRole('link', { name: COPY.placeSearch.attribution })).toBeVisible();
  expect(mockSearch).toHaveBeenCalledWith('a'.repeat(200));
});
