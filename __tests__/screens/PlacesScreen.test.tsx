/**
 * PlacesScreen — KAN-304 two-tab UI contract.
 *
 * Mocks usePlaces so we test rendering. Covers: exactly two tabs + switching
 * (AC1), no cap (AC2), Favourites/Your usuals separate with correct two-line
 * secondaries (AC4/AC6), no visible remove control (AC7), add-button placement
 * (AC8), single Next-up (AC9), separation band (AC10), and per-section empty
 * lines (AC13).
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { COPY } from '../../src/constants/copy';
import { poiCatalogLabel } from '../../src/types';

let mockReturn: ReturnType<typeof base>;
function base() {
  return {
    loading: false,
    favourites: [] as Array<{ poiType: string; name: string; taught: boolean; id?: string }>,
    usuals: [] as Array<{ poiType: string; name: string; taught: boolean; id?: string }>,
    activeTrips: [] as unknown[],
    pastTripGroups: [] as unknown[],
    refreshingTripId: null as string | null,
    addPlace: jest.fn(), removePlace: jest.fn(), removeUsual: jest.fn(),
    forgetTrip: jest.fn(), refreshTrip: jest.fn(), refresh: jest.fn(),
    waitingDays: [] as unknown[],
    pastDayGroups: [] as unknown[],
    dayTasks: {} as Record<string, unknown[]>,
    forgetDay: jest.fn(),
  };
}
function makeState(over: Partial<ReturnType<typeof base>> = {}) { return { ...base(), ...over }; }

jest.mock('../../src/services/habitatCache', () => ({ tripAreaOnPhone: () => true }));
jest.mock('../../src/hooks/usePlaces', () => ({ usePlaces: () => mockReturn }));
jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg: '#fff', surface: '#f6f5f1', surface2: '#efeeea', text: '#000', muted: '#999',
      faint: '#ccc', line: '#ddd', accent: '#e8a86a', onAccent: '#fff', scrim: 'rgba(0,0,0,0.2)',
      nearTint: '#fdf7f0', nearBorder: '#e8c9a0', nearText: '#7a4a20',
    },
  }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
const mockNavigate = jest.fn();
let mockRouteParams: { tab?: 'trips' } | undefined;
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }), useRoute: () => ({ params: mockRouteParams }), useIsFocused: () => true }));
jest.mock('@react-navigation/native-stack', () => ({}));
jest.mock('../../src/components/AppIcon', () => ({
  ChevronLeftIcon: () => null, PlusIcon: () => null, StarIcon: () => null, RefreshIcon: () => null,
  SuitcaseIcon: () => null, PinIcon: () => null, PoiIcon: () => null, CloseIcon: () => null,
  TripMapIcon: () => null, FootstepsIcon: () => null, ChevronRightIcon: () => null, MinusIcon: () => null, ShareIcon: () => null,
}));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('../../src/components/NewTaskSheetHost', () => () => null);
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'u1' } }) }));
jest.mock('../../src/services/firestore', () => ({ getCategories: jest.fn().mockResolvedValue([]) }));

import PlacesScreen from '../../src/screens/PlacesScreen';
import { act } from '@testing-library/react-native';
import { useFavouriteCallStore } from '../../src/store/favouriteCallStore';
import { brandKey } from '../../src/services/places';
import { useNewTaskSheetStore } from '../../src/store/newTaskSheetStore';
import * as dialog from '../../src/services/dialog';

const trip = (id: string, destination: string, startDate?: string, endDate?: string) =>
  ({ id, destination, startDate, endDate, kind: 'trip', cacheAreaId: id } as unknown as never);

describe('PlacesScreen — tabs', () => {
  it('renders exactly two tabs (Places, Trips) and no Planner (AC1)', () => {
    mockReturn = makeState();
    render(<PlacesScreen />);
    expect(screen.getByText(COPY.places.tabPlaces)).toBeTruthy();
    expect(screen.getByText(COPY.places.tabTrips)).toBeTruthy();
    expect(screen.queryByText(/planner/i)).toBeNull();
  });

  it('starts on Places and switches to Trips (AC1)', () => {
    mockReturn = makeState();
    render(<PlacesScreen />);
    expect(screen.getByText(COPY.places.sectionFavourites)).toBeTruthy();
    expect(screen.queryByText(COPY.places.sectionWhereBeen)).toBeNull();

    fireEvent.press(screen.getByText(COPY.places.tabTrips));
    expect(screen.getByText(COPY.places.sectionWhereBeen)).toBeTruthy();
    expect(screen.queryByText(COPY.places.sectionFavourites)).toBeNull();
  });
});

describe('PlacesScreen — opened on the Trips tab (KAN-507)', () => {
  afterEach(() => { mockRouteParams = undefined; });

  it("opens on Trips when Today's trip row asks for it", () => {
    mockReturn = makeState();
    mockRouteParams = { tab: 'trips' };
    render(<PlacesScreen />);
    expect(screen.getByText(COPY.places.sectionWhereBeen)).toBeTruthy();
    expect(screen.queryByText(COPY.places.sectionFavourites)).toBeNull();
  });
});

describe('PlacesScreen — Places tab', () => {
  it('renders Favourites and Your usuals with the correct two-line secondaries (AC4/AC6)', () => {
    mockReturn = makeState({
      favourites: [{ poiType: 'supermarket', name: 'Colombo', taught: true, id: 'f1' }],
      usuals: [{ poiType: 'supermarket', name: 'Pingo Doce', taught: false }],
    });
    render(<PlacesScreen />);
    const label = poiCatalogLabel('supermarket' as never).toLowerCase();
    expect(screen.getByText('Colombo')).toBeTruthy();
    expect(screen.getByText(label)).toBeTruthy();                              // favourite: plain type
    expect(screen.getByText(COPY.places.usualSecondary(label))).toBeTruthy();  // usual: "your usual …"
  });

  it('does not cap the list — 40 favourites render 40 rows (AC2)', () => {
    const favourites = Array.from({ length: 40 }, (_, i) => ({ poiType: 'cafe', name: `Brand ${i}`, taught: true, id: `f${i}` }));
    mockReturn = makeState({ favourites });
    render(<PlacesScreen />);
    expect(screen.getByText('Brand 0')).toBeTruthy();
    expect(screen.getByText('Brand 39')).toBeTruthy();
  });

  it('removes a favourite from its × control', () => {
    const removePlace = jest.fn();
    mockReturn = makeState({ favourites: [{ poiType: 'cafe', name: 'Sightglass', taught: true, id: 'f1' }], removePlace });
    render(<PlacesScreen />);
    fireEvent.press(screen.getByLabelText(COPY.places.forgetA11y('Sightglass')));
    expect(removePlace).toHaveBeenCalledWith('f1');
  });

  it('removes a usual by (poiType, name) from its × control', () => {
    const removeUsual = jest.fn();
    mockReturn = makeState({ usuals: [{ poiType: 'supermarket', name: 'Pingo Doce', taught: false }], removeUsual });
    render(<PlacesScreen />);
    fireEvent.press(screen.getByLabelText(COPY.places.forgetA11y('Pingo Doce')));
    expect(removeUsual).toHaveBeenCalledWith('supermarket', 'Pingo Doce');
  });

  it('puts the teach button above the (empty) Favourites section (AC8)', () => {
    mockReturn = makeState();
    render(<PlacesScreen />);
    expect(screen.getByText(COPY.places.teachAction)).toBeTruthy();
  });

  it('renders per-section empty lines (AC13)', () => {
    mockReturn = makeState();
    render(<PlacesScreen />);
    expect(screen.getByText(COPY.places.emptyFavourites)).toBeTruthy();
    expect(screen.getByText(COPY.places.emptyUsuals)).toBeTruthy();
  });
});

describe('PlacesScreen — Trips tab', () => {
  const goToTrips = () => fireEvent.press(screen.getByText(COPY.places.tabTrips));

  it('flags exactly one planned trip as Next up — the earliest (AC9)', () => {
    mockReturn = makeState({ activeTrips: [trip('a', 'Faro', '2026-09-01'), trip('b', 'Porto', '2026-08-10')] });
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.getAllByText(COPY.places.nextUp)).toHaveLength(1);
  });

  it('exposes the KAN-266 edit-dates and edit-area actions on a planned trip', () => {
    mockReturn = makeState({ activeTrips: [trip('a', 'Faro', '2026-09-01')] });
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.getByText(COPY.tripPlanner.changeTripDates)).toBeTruthy();
    expect(screen.getByText(COPY.tripPlanner.learnBiggerArea)).toBeTruthy();
  });

  it('shows the planned + past empty states with their own lines (AC13)', () => {
    mockReturn = makeState();
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.getByText(COPY.places.emptyPlanned)).toBeTruthy();
    expect(screen.getByText(COPY.places.emptyPastTrips)).toBeTruthy();
    // Planned-trips empty state carries the add action as a pill.
    expect(screen.getByText(COPY.places.tripsAddAction)).toBeTruthy();
  });
});

// ─── KAN-417: days out take the Trips tab ────────────────────────────────────

describe('PlacesScreen — days out in the Trips tab (KAN-417)', () => {
  const goToTrips = () => fireEvent.press(screen.getByText(COPY.places.tabTrips));
  const stamp = { toMillis: () => 0, toDate: () => new Date(2026, 10, 22, 15) };
  const day = (id: string, date: string, over: Record<string, unknown> = {}) =>
    ({ id, destination: id, centerLat: 0, centerLng: 0, date, createdAt: stamp, ...over });
  const line = (id: string, outingId: string, over: Record<string, unknown> = {}) =>
    ({ id, title: id, category: 'personal', done: false, outingId, createdAt: stamp, ...over });

  afterEach(() => { useNewTaskSheetStore.setState({ visible: false, editOutingId: undefined }); });

  it('shows a day made for later right away, before its date (AC 3)', () => {
    mockReturn = makeState({ waitingDays: [day('Belém', '2026-12-12', { window: 'afternoon' })] });
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.getByTestId('waiting-day-Belém')).toBeTruthy();
    expect(screen.getByText('Belém')).toBeTruthy();
  });

  it('a waiting card with four lines says "Four things" and the promise; with none, the promise alone (AC 13)', () => {
    mockReturn = makeState({
      waitingDays: [day('Belém', '2026-12-12'), day('Sintra', '2026-12-19')],
      dayTasks: { 'Belém': ['a', 'b', 'c', 'd'].map(id => line(id, 'Belém')) },
    });
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.getByText('Four things')).toBeTruthy();
    expect(screen.getAllByText(COPY.goOut.footerAhead)).toHaveLength(2);
    expect(screen.queryByText(/^Zero/)).toBeNull();
  });

  it('flags only the nearest waiting day as Next up (AC 2)', () => {
    mockReturn = makeState({
      waitingDays: [day('Belém', '2026-12-12'), day('Sintra', '2026-12-19')],
      activeTrips: [trip('t', 'Faro', '2027-01-10')],
    });
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.getAllByText(COPY.places.nextUp)).toHaveLength(1);
  });

  it('"Going somewhere?" under the list opens the trip planner, never the Go out sheet (KAN-597)', () => {
    mockReturn = makeState({ waitingDays: [day('Belém', '2026-12-12')] });
    render(<PlacesScreen />);
    goToTrips();
    fireEvent.press(screen.getByText(COPY.places.tripsAddAction));
    expect(mockNavigate).toHaveBeenCalledWith('TripPlanner', { doneReturnTo: 'Places' });
    expect(useNewTaskSheetStore.getState().visible).toBe(false);
  });

  it('"Going somewhere?" in the empty state opens the trip planner too (KAN-597)', () => {
    mockReturn = makeState({});
    render(<PlacesScreen />);
    goToTrips();
    fireEvent.press(screen.getByText(COPY.places.tripsAddAction));
    expect(mockNavigate).toHaveBeenCalledWith('TripPlanner', { doneReturnTo: 'Places' });
    expect(useNewTaskSheetStore.getState().visible).toBe(false);
  });

  it('a tap on a waiting day opens the Go out tab editing that day (AC 14)', () => {
    mockReturn = makeState({ waitingDays: [day('Belém', '2026-12-12')] });
    render(<PlacesScreen />);
    goToTrips();
    fireEvent.press(screen.getByTestId('day-card'));
    expect(useNewTaskSheetStore.getState()).toMatchObject({ visible: true, tab: 'goOut', editOutingId: 'Belém' });
  });

  it('shows an unplanned memory like any other, closed until tapped, and its × forgets it (AC 6, AC 7)', () => {
    const forgetDay = jest.fn();
    const showDialog = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});
    const memory = day('Cascais', '2026-11-22', { arrivedAt: stamp, endedAt: stamp, unplanned: true });
    mockReturn = makeState({
      pastDayGroups: [{ year: '2026', outings: [memory] }],
      dayTasks: { Cascais: [line('gelado', 'Cascais', { done: true, completedAt: stamp })] },
      forgetDay,
    });
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.getByTestId('past-day-Cascais')).toBeTruthy();
    expect(screen.queryByText(COPY.dayMemory.brushed(1))).toBeNull();
    fireEvent.press(screen.getByTestId('day-card-head'));
    expect(screen.getByText(COPY.dayMemory.brushed(1))).toBeTruthy();
    // The memory can be sent as a picture (KAN-531).
    expect(screen.getByLabelText(COPY.dayMemory.sendA11y)).toBeTruthy();

    fireEvent.press(screen.getByLabelText(COPY.places.forgetA11y('Cascais')));
    expect(showDialog).toHaveBeenCalledWith(expect.objectContaining({
      title: COPY.places.forgetTripTitle('Cascais'),
      body: COPY.places.forgetTripBody,
    }));
    showDialog.mock.calls[0][0].actions.find(a => a.label === COPY.places.forgetDayConfirm)?.onPress?.();
    expect(forgetDay).toHaveBeenCalledWith(memory);
    showDialog.mockRestore();
  });

  it('shows no radius, area size or download figure for a day (AC 8)', () => {
    mockReturn = makeState({
      waitingDays: [day('Belém', '2026-12-12')],
      pastDayGroups: [{ year: '2026', outings: [day('Cascais', '2026-11-22', { arrivedAt: stamp, endedAt: stamp })] }],
    });
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.queryByText(/\d\s?(km|m|MB|KB)\b/)).toBeNull();
    expect(screen.queryByText(COPY.tripPlanner.learnBiggerArea)).toBeNull();
  });

  it('with no days and no trips, shows the sentence and the add action (AC 11)', () => {
    mockReturn = makeState();
    render(<PlacesScreen />);
    goToTrips();
    expect(screen.getByText("Tell me where you're going and I'll get to know it first.")).toBeTruthy();
    expect(screen.getByText(COPY.places.tripsAddAction)).toBeTruthy();
  });
});

describe('PlacesScreen — the favourite close by (KAN-620)', () => {
  const call = (name: string) => ({ key: brandKey('cafe', name), name, poiType: 'cafe', lat: 1, lng: 2, closeMin: null });
  beforeEach(() => {
    mockReturn = makeState({ favourites: [
      { poiType: 'cafe', name: 'Starbucks', taught: true, id: 'a' },
      { poiType: 'cafe', name: 'Delta', taught: true, id: 'b' },
    ] });
  });
  afterEach(() => { act(() => useFavouriteCallStore.getState().publish(null, () => {})); });

  it('opens the sheet for the call, and a different call takes it away', () => {
    act(() => useFavouriteCallStore.getState().publish(call('Starbucks'), jest.fn()));
    render(<PlacesScreen />);
    fireEvent.press(screen.getByTestId('place-row-close-by'));
    expect(screen.getByTestId('favourite-near-sheet')).toBeTruthy();
    act(() => useFavouriteCallStore.getState().publish(call('Delta'), jest.fn()));
    expect(screen.queryByTestId('favourite-near-sheet')).toBeNull();
  });

  it('"Not today" ends the call it was opened for', () => {
    const dismiss = jest.fn();
    act(() => useFavouriteCallStore.getState().publish(call('Starbucks'), dismiss));
    render(<PlacesScreen />);
    fireEvent.press(screen.getByTestId('place-row-close-by'));
    fireEvent.press(screen.getByTestId('favourite-near-not-today'));
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('favourite-near-sheet')).toBeNull();
  });
});
