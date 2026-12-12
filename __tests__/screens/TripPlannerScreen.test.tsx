/**
 * KAN-598 — the dates step: no way past it without a start and an end date.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { COPY } from '../../src/constants/copy';

const mockPlanner = jest.fn();
jest.mock('../../src/hooks/useTripPlanner', () => ({
  useTripPlanner: () => mockPlanner(),
  TRIP_PREVIEW_WIDTH: 320,
  TRIP_PREVIEW_HEIGHT: 200,
}));
jest.mock('@maplibre/maplibre-react-native', () => ({}));
jest.mock('../../src/services/maps', () => ({}));
jest.mock('../../src/services/tripDownload', () => ({ TRIP_RADIUS_PRESETS: [] }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: {} }),
}));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/AppIcon', () => ({ ChevronLeftIcon: () => null, SuitcaseIcon: () => null }));
jest.mock('../../src/components/LoadingDots', () => () => null);
jest.mock('../../src/components/MiniCalendar', () => () => null);

import TripPlannerScreen from '../../src/screens/TripPlannerScreen';

const goToRadius = jest.fn();
function onDatesStep(hasDates: boolean) {
  mockPlanner.mockReturnValue({
    step: 'dates', query: '', suggestions: [], destination: null,
    hasDates, goToRadius, isEditing: false, editInitialStep: null, radiusKey: 'town',
  });
  render(<TripPlannerScreen />);
}
const next = () => screen.getByRole('button', { name: COPY.tripPlannerScreen.continueA11y });

beforeEach(() => jest.clearAllMocks());

it('does not move on without both dates, and offers no way to skip them', () => {
  onDatesStep(false);
  fireEvent.press(next());

  expect(goToRadius).not.toHaveBeenCalled();
  expect(next().props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  expect(screen.queryByText(/skip|optional/i)).toBeNull();
});

it('moves on once both dates are set', () => {
  onDatesStep(true);
  fireEvent.press(next());

  expect(goToRadius).toHaveBeenCalled();
});
