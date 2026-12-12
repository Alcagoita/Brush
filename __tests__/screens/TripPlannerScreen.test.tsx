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
jest.mock('../../src/services/maps', () => ({ computeTripPreviewZoom: () => null, buildTripPreviewCircle: () => null }));
jest.mock('../../src/services/tripDownload', () => ({ TRIP_RADIUS_PRESETS: [], formatTripSizeMb: () => '1 MB' }));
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

/** Holds the step the way the hook does, so the screen really moves. */
function onDatesStep(hasDates: boolean) {
  mockPlanner.mockImplementation(() => {
    const [step, setStep] = React.useState('dates');
    return {
      step, goToRadius: () => setStep('radius'), hasDates,
      query: '', suggestions: [], destination: { name: 'Faro', lat: 37, lng: -8 },
      isEditing: false, editInitialStep: null, radiusKey: 'town', radiusMeters: 5_000,
      estimatedBytes: 1, exactDownloadBytes: null,
    };
  });
  render(<TripPlannerScreen />);
}
const next = () => screen.getByRole('button', { name: COPY.tripPlannerScreen.continueA11y });
const onRadiusStep = () => screen.queryByRole('button', { name: COPY.tripPlanner.downloadButton });

beforeEach(() => jest.clearAllMocks());

it('does not move on without both dates, and offers no way to skip them', () => {
  onDatesStep(false);
  fireEvent.press(next());

  expect(onRadiusStep()).toBeNull();
  expect(next().props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  expect(screen.queryByText(/skip|optional/i)).toBeNull();
});

it('moves on to the area step once both dates are set', () => {
  onDatesStep(true);
  fireEvent.press(next());

  expect(onRadiusStep()).not.toBeNull();
});
