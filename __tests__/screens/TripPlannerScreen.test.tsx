/**
 * KAN-598 — the dates step: no way past it without a start and an end date.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { COPY } from '../../src/constants/copy';

const mockPlanner = jest.fn();
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), popTo: jest.fn(), replace: jest.fn() };
let mockParams: Record<string, unknown> = {};
jest.mock('../../src/hooks/useTripPlanner', () => ({
  useTripPlanner: (...args: unknown[]) => mockPlanner(...args),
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
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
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

beforeEach(() => { jest.clearAllMocks(); mockParams = {}; });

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

/** What the screen does when the planner says it is finished. */
function finish(newTripId?: string, params: Record<string, unknown> = {}) {
  mockParams = params;
  onDatesStep(true);
  const onDone = mockPlanner.mock.calls[0][0] as (id?: string) => void;
  onDone(newTripId);
}

it('goes back to the Trips tab after an edit, leaving nothing of itself behind', () => {
  finish();
  expect(mockNav.popTo).toHaveBeenCalledWith('Places', { tab: 'trips' });
  expect(mockNav.navigate).not.toHaveBeenCalled();
});

it('goes back to the list it was opened from', () => {
  finish(undefined, { doneReturnTo: 'PlacesIKnow' });
  expect(mockNav.popTo).toHaveBeenCalledWith('PlacesIKnow');
});

it('ends a new trip on the things screen, in place of this one', () => {
  finish('t1');
  expect(mockNav.replace).toHaveBeenCalledWith('TripThings', { tripId: 't1', fromFlow: true, returnTo: 'Places' });
});
