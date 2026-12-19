/**
 * KAN-620 — the favourite close by: a route in Maps, or "Not today".
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { COPY } from '../../src/constants/copy';
import FavouriteNearSheet from '../../src/components/FavouriteNearSheet';
import { useToastStore } from '../../src/store/toastStore';

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: { bg: '#fff', surface2: '#eee', text: '#000', muted: '#999', scrim: 'rgba(0,0,0,0.2)' },
    language: 'en',
  }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('../../src/components/AppIcon', () => ({ CloseIcon: () => null, PoiIcon: () => null }));
const mockLogTap = jest.fn();
jest.mock('../../src/services/analytics', () => ({ logTap: (...args: unknown[]) => mockLogTap(...args) }));
const mockRoute = jest.fn();
jest.mock('../../src/services/maps', () => ({ openMultiStopDirections: (...args: unknown[]) => mockRoute(...args) }));

const FAV = { key: 'cafe starbucks', name: 'Starbucks', poiType: 'cafe', lat: 38.71, lng: -9.11, closeMin: null };

describe('FavouriteNearSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRoute.mockResolvedValue(undefined);
    useToastStore.getState().hideToast();
  });

  it('stays closed with no favourite', () => {
    render(<FavouriteNearSheet favourite={null} onClose={jest.fn()} onNotToday={jest.fn()} />);
    expect(screen.queryByTestId('favourite-near-sheet')).toBeNull();
  });

  it('names the place and the fact, and shows no distance', () => {
    render(<FavouriteNearSheet favourite={FAV} onClose={jest.fn()} onNotToday={jest.fn()} />);
    expect(screen.getByText('Starbucks')).toBeTruthy();
    expect(screen.getByText(COPY.favouriteNearSheet.fact)).toBeTruthy();
    expect(screen.queryByText(/\d+\s?m\b/)).toBeNull();
  });

  it('"Show me the way" routes to the branch from where the phone is, and keeps the call', () => {
    const onNotToday = jest.fn();
    const onClose = jest.fn();
    render(<FavouriteNearSheet favourite={FAV} onClose={onClose} onNotToday={onNotToday} />);
    const route = screen.getByTestId('favourite-near-route');
    expect(route.props.accessibilityLabel).toBe(COPY.favouriteNearSheet.routeA11y('Starbucks'));
    fireEvent.press(route);
    expect(mockRoute).toHaveBeenCalledWith(null, [{ lat: 38.71, lng: -9.11 }]);
    expect(onNotToday).not.toHaveBeenCalled();
    expect(mockLogTap).toHaveBeenCalledWith('favourite_near_route');
  });

  it('says so when Maps cannot open, stepping aside so the message is seen', async () => {
    mockRoute.mockRejectedValue(new Error('no app'));
    const onClose = jest.fn();
    const onNotToday = jest.fn();
    render(<FavouriteNearSheet favourite={FAV} onClose={onClose} onNotToday={onNotToday} />);
    fireEvent.press(screen.getByTestId('favourite-near-route'));
    await waitFor(() => expect(useToastStore.getState().message).toBe(COPY.itineraryOptionsScreen.mapsOpenFailed));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onNotToday).not.toHaveBeenCalled();
  });

  it('"Not today" ends the call', () => {
    const onNotToday = jest.fn();
    render(<FavouriteNearSheet favourite={FAV} onClose={jest.fn()} onNotToday={onNotToday} />);
    const button = screen.getByTestId('favourite-near-not-today');
    expect(button.props.accessibilityLabel).toBe(COPY.favouriteNearSheet.notTodayA11y('Starbucks'));
    fireEvent.press(button);
    expect(onNotToday).toHaveBeenCalledTimes(1);
  });

  it('the × closes and records nothing', () => {
    const onClose = jest.fn();
    const onNotToday = jest.fn();
    render(<FavouriteNearSheet favourite={FAV} onClose={onClose} onNotToday={onNotToday} />);
    fireEvent.press(screen.getAllByLabelText(COPY.favouriteNearSheet.closeA11y)[1]);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onNotToday).not.toHaveBeenCalled();
  });
});
