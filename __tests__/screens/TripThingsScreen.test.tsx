/**
 * KAN-602 — the things for a trip: the end of the trip flow, and a saved trip.
 */
import React from 'react';
import { BackHandler } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { COPY } from '../../src/constants/copy';

const mockNav = { popTo: jest.fn(), goBack: jest.fn() };
let mockParams: Record<string, unknown>;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'u1' } }) }));
jest.mock('@react-native-firebase/auth', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/LoadingDots', () => () => null);
jest.mock('../../src/components/AppIcon', () => ({ ChevronLeftIcon: () => null, PoiIcon: () => null }));
jest.mock('../../src/utils/date', () => ({ ...jest.requireActual('../../src/utils/date'), todayISO: () => '2026-07-05' }));
const mockGetTrip = jest.fn();
jest.mock('../../src/services/firestore/trips', () => ({ getTrip: () => mockGetTrip() }));
const mockGetUser = jest.fn();
jest.mock('../../src/services/firestore/users', () => ({ getUser: () => mockGetUser() }));
const mockThings = jest.fn();
const mockSave = jest.fn();
jest.mock('../../src/services/tripTasks', () => ({
  getTripThings: () => mockThings(),
  saveTripThings: (...args: unknown[]) => mockSave(...args),
}));
const mockLearning = jest.fn();
jest.mock('../../src/services/tripAreaLearning', () => ({ useTripAreaLearning: () => mockLearning() }));

import TripThingsScreen from '../../src/screens/TripThingsScreen';

const AHEAD = { id: 't1', destination: 'Faro', cacheAreaId: 'a1', startDate: '2026-07-20', endDate: '2026-07-27' };

async function open(params: Record<string, unknown> = { tripId: 't1', fromFlow: true, returnTo: 'Places' }) {
  mockParams = params;
  render(<TripThingsScreen />);
  await act(async () => {});
}
const pick = (kind: string) => fireEvent.press(screen.getByTestId(`trip-kind-${kind}`));
const button = (name: string) => screen.queryByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  mockGetTrip.mockResolvedValue(AHEAD);
  mockGetUser.mockResolvedValue({ home: { lat: 1, lng: 1 } });
  mockThings.mockResolvedValue([]);
  mockSave.mockResolvedValue(undefined);
  mockLearning.mockReturnValue(true);
});

describe('at the end of the trip flow', () => {
  it('can be skipped, saving nothing, and has no way back', async () => {
    await open();
    expect(screen.getByText(COPY.tripPlanner.downloadStartedToast('Faro'))).toBeTruthy();
    expect(button(COPY.tripPlannerScreen.backA11y)).toBeNull();
    expect(button(COPY.tripThings.keep)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: COPY.tripThings.nothing }));
    expect(mockNav.popTo).toHaveBeenCalledWith('Places', { tab: 'trips' });
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('takes Android back as "Nothing for now"', async () => {
    const spy = jest.spyOn(BackHandler, 'addEventListener');
    await open();
    const handler = spy.mock.calls[spy.mock.calls.length - 1][1] as () => boolean;
    expect(handler()).toBe(true);
    expect(mockNav.popTo).toHaveBeenCalledWith('Places', { tab: 'trips' });
    spy.mockRestore();
  });

  it('saves a picked kind under its own name, or under the title written for it', async () => {
    await open();
    pick('beach');
    pick('pharmacy');
    fireEvent.changeText(screen.getByLabelText(COPY.tripThings.lineA11y('Pharmacy')), 'Sunscreen');
    fireEvent.press(screen.getByRole('button', { name: COPY.tripThings.keep }));
    expect(mockSave).toHaveBeenCalledWith('u1', AHEAD, {
      added: [{ poi: 'beach', title: 'Beach' }, { poi: 'pharmacy', title: 'Sunscreen' }], renamed: [], removed: [],
    });
    expect(mockNav.popTo).toHaveBeenCalledWith('Places', { tab: 'trips' });
  });

  it('adds a written kind, and offers no gym or bank', async () => {
    await open();
    const field = screen.getByLabelText(COPY.tripThings.fieldA11y);
    fireEvent.changeText(field, 'gym');
    expect(screen.queryByText('Gym')).toBeNull();
    fireEvent.changeText(field, 'laundry');
    fireEvent.press(screen.getByRole('button', { name: /laundry/i }));
    expect(screen.getByTestId('trip-line-laundry')).toBeTruthy();
  });

  it('takes a picked kind back', async () => {
    await open();
    pick('beach');
    pick('beach');
    expect(screen.queryByTestId('trip-line-beach')).toBeNull();
    expect(button(COPY.tripThings.nothing)).toBeTruthy();
  });

  it('says it is learning only while the area is being learned', async () => {
    mockLearning.mockReturnValue(false);
    await open();
    expect(screen.queryByText(COPY.tripPlanner.downloadStartedToast('Faro'))).toBeNull();
  });
});

describe('from a saved trip', () => {
  const saved = [{ id: 'k1', title: 'Sunscreen', poi: 'pharmacy' }];
  beforeEach(() => mockThings.mockResolvedValue(saved));

  it('shows what is saved, with no button until something changes', async () => {
    await open({ tripId: 't1' });
    expect(screen.getByDisplayValue('Sunscreen')).toBeTruthy();
    expect(screen.queryByText(COPY.tripPlanner.downloadStartedToast('Faro'))).toBeNull();
    expect(button(COPY.tripThings.keep)).toBeNull();
    expect(button(COPY.tripThings.nothing)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: COPY.tripPlannerScreen.backA11y }));
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  it('saves a removal and a new title', async () => {
    mockThings.mockResolvedValue([...saved, { id: 'k2', title: 'Beach', poi: 'beach' }]);
    await open({ tripId: 't1' });
    fireEvent.press(screen.getByRole('button', { name: COPY.tripThings.removeA11y('Sunscreen') }));
    fireEvent.changeText(screen.getByDisplayValue('Beach'), 'Pastel de nata');
    fireEvent.press(screen.getByRole('button', { name: COPY.tripThings.keep }));
    expect(mockSave).toHaveBeenCalledWith('u1', AHEAD, {
      added: [], renamed: [{ id: 'k2', title: 'Pastel de nata' }], removed: ['k1'],
    });
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});

describe('the going-away line', () => {
  const lines = COPY.tripThings.goingAway;
  const started = { ...AHEAD, startDate: '2026-07-01' };

  it.each([
    ['home set, not started', AHEAD, { home: {} }, lines.homeAhead],
    ['no home, not started', AHEAD, {}, lines.noHomeAhead],
    ['home set, started', started, { home: {} }, lines.homeStarted],
    ['no home, started', started, {}, lines.noHomeStarted],
  ])('%s', async (_case, trip, user, expected) => {
    mockGetTrip.mockResolvedValue(trip);
    mockGetUser.mockResolvedValue(user);
    await open();
    expect(screen.queryByText(expected)).toBeNull();
    pick('beach');
    expect(screen.getByText(expected)).toBeTruthy();
  });

  it.each([
    ['the trip is finished', () => mockGetTrip.mockResolvedValue({ ...AHEAD, startDate: '2026-07-01', endDate: '2026-07-04' })],
    ['home is unknown', () => mockGetUser.mockResolvedValue(null)],
  ])('is not said when %s', async (_case, arrange) => {
    arrange();
    await open();
    pick('beach');
    Object.values(lines).forEach(line => expect(screen.queryByText(line)).toBeNull());
  });
});

describe('loading and saving', () => {
  const toast = () => require('../../src/store/toastStore').useToastStore.getState();

  it('offers nothing to pick until what is saved has been read', async () => {
    mockThings.mockReturnValue(new Promise(() => {}));
    await open();
    expect(screen.queryByTestId('trip-kind-beach')).toBeNull();
    expect(button(COPY.tripThings.keep)).toBeNull();
    expect(button(COPY.tripThings.nothing)).toBeTruthy();
  });

  it.each([
    ['the trip is missing', () => mockGetTrip.mockResolvedValueOnce(null)],
    ['its things cannot be read', () => mockThings.mockRejectedValueOnce(new Error('offline'))],
  ])('says so when %s, and reads again on request', async (_case, arrange) => {
    arrange();
    await open();
    expect(screen.getByText(COPY.tripThings.loadFailed)).toBeTruthy();
    expect(screen.queryByTestId('trip-kind-beach')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: COPY.tripPlanner.learnRetry }));
    await act(async () => {});
    expect(screen.getByTestId('trip-kind-beach')).toBeTruthy();
  });

  it('keeps what was picked for another try when a save is refused', async () => {
    mockSave.mockRejectedValueOnce(new Error('permission-denied'));
    await open();
    pick('beach');
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: COPY.tripThings.keep })); });
    expect(toast().message).toBe(COPY.tripThings.saveFailed);
    await act(async () => { toast().action.onPress(); });
    expect(mockSave).toHaveBeenCalledTimes(2);
    expect(mockSave.mock.calls[1]).toEqual(mockSave.mock.calls[0]);
  });
});

it('suggests holiday places, not the day-out ones', async () => {
  await open();
  ['beach', 'water_park', 'luggage_storage'].forEach(kind => expect(screen.getByTestId(`trip-kind-${kind}`)).toBeTruthy());
  expect(screen.queryByTestId('trip-kind-playground')).toBeNull();
  expect(screen.queryByTestId('trip-kind-zoo')).toBeNull();
  fireEvent.press(screen.getByTestId('trip-kind-more'));
  expect(screen.getByTestId('trip-kind-zoo')).toBeTruthy();
});
