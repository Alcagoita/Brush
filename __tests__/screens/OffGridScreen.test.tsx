/**
 * KAN-599 — OffGridScreen: "Pick a time".
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'test-uid' } }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
// The picker's columns follow the phone's clock: pin 24h so the hour ids are fixed.
jest.mock('../../src/utils/date', () => ({
  ...jest.requireActual('../../src/utils/date'),
  uses12HourClock: () => false,
}));
jest.mock('../../src/theme', () => ({
  useTheme: () => ({ palette: require('../../src/theme/tokens').lightPalette }),
}));
jest.mock('../../src/services/maps', () => ({ searchDestinationAutocomplete: jest.fn() }));
jest.mock('../../src/services/firestore', () => ({ addTrip: jest.fn() }));
jest.mock('../../src/services/tripDownload', () => ({
  downloadTripAreaWithCloudflare: jest.fn(),
  TRIP_RADIUS_PRESETS: [{ key: 'town_and_around', radiusMeters: 15_000 }],
}));
jest.mock('../../src/services/habitatCache', () => ({ deleteTripAreaPlaces: jest.fn() }));
jest.mock('../../src/services/geolocation', () => ({ getCurrentPosition: jest.fn() }));
jest.mock('../../src/store/toastStore', () => ({ useToastStore: { getState: () => ({ showToast: jest.fn() }) } }));

import OffGridScreen from '../../src/screens/OffGridScreen';
import { COPY } from '../../src/constants/copy';
import { formatClockTime } from '../../src/utils/date';

const confirmButton = () => screen.getByRole('button', { name: COPY.offGrid.confirmButton });
const at = (iso: string) => formatClockTime(new Date(iso).getTime());

beforeEach(() => { jest.useFakeTimers({ now: new Date('2026-07-15T15:00:00') }); });
afterEach(() => { jest.useRealTimers(); });

function openPicker() {
  render(<OffGridScreen />);
  fireEvent.press(screen.getByRole('radio', { name: COPY.offGrid.durationPickTime }));
}

it('shows the picker only for "Pick a time", with the button off until a time is picked', () => {
  render(<OffGridScreen />);
  expect(screen.queryByTestId('time-minute-30')).toBeNull();

  fireEvent.press(screen.getByRole('radio', { name: COPY.offGrid.durationPickTime }));

  expect(screen.getByTestId('time-minute-30')).toBeTruthy();
  expect(confirmButton().props.accessibilityState?.disabled ?? confirmButton().props.disabled).toBe(true);
});

it('says when the window ends, and says tomorrow for a time already gone', () => {
  openPicker();

  fireEvent.press(screen.getByTestId('time-hour24-18'));
  expect(screen.getByText(COPY.offGrid.sheetBody(at('2026-07-15T18:00:00')))).toBeTruthy();

  fireEvent.press(screen.getByTestId('time-hour24-9'));
  expect(screen.getByText(COPY.offGrid.untilTomorrow(at('2026-07-16T09:00:00')))).toBeTruthy();
});

it('turns to tomorrow once the picked time passes on screen', () => {
  openPicker();
  fireEvent.press(screen.getByTestId('time-hour24-16'));

  act(() => { jest.advanceTimersByTime(61 * 60 * 1_000); });

  expect(screen.getByText(COPY.offGrid.untilTomorrow(at('2026-07-16T16:00:00')))).toBeTruthy();
});

it('drops "tomorrow" at midnight', () => {
  openPicker();
  fireEvent.press(screen.getByTestId('time-hour24-9'));
  expect(screen.getByText(COPY.offGrid.untilTomorrow(at('2026-07-16T09:00:00')))).toBeTruthy();

  act(() => { jest.advanceTimersByTime(9 * 60 * 60 * 1_000 + 2_000); });

  expect(screen.getByText(COPY.offGrid.sheetBody(at('2026-07-16T09:00:00')))).toBeTruthy();
});
