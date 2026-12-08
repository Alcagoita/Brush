/**
 * ClusterRow — KAN-504: the quiet row when Nearby is silent. Neutral, never
 * amber; the cluster form opens One trip for exactly its tasks, the nearest
 * form opens that place in Maps.
 */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import type { Task } from '../../src/types';
import type { NearbyPlace } from '../../src/services/maps';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

// Every near*/accent token is a sentinel: none may reach the row.
const SENTINEL = '#ff00ff';
jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg: '#fff', surface: '#f6f5f1', surface2: '#efeeea', text: '#000', muted: '#999', faint: '#ccc', line: '#ddd',
      accent: SENTINEL, nearTint: SENTINEL, nearTint2: SENTINEL, nearBorder: SENTINEL, nearText: SENTINEL,
    },
  }),
}));

const mockOpenInMaps = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/maps', () => ({
  ...jest.requireActual('../../src/services/maps'),
  openInMaps: (...args: unknown[]) => mockOpenInMaps(...args),
}));
jest.mock('../../src/services/placesFunctions', () => ({
  searchNearbyPlacesProxy: jest.fn(), placesAutocompleteProxy: jest.fn(), getPlaceDetailsProxy: jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(), cloudflarePoiAllProxy: jest.fn(),
}));
jest.mock('../../src/components/AppIcon', () => ({
  ChevronRightIcon: () => null, NavigateIcon: () => null, PinIcon: () => null,
}));

import ClusterRow from '../../src/components/ClusterRow';
import { COPY } from '../../src/constants/copy';
import { useToastStore } from '../../src/store/toastStore';

const task = (id: string, poi: string): Task =>
  ({ id, title: id, category: 'errands', done: false, poi, createdAt: {} } as unknown as Task);
const ORIGIN = { lat: 38.7, lng: -9.14 };
const PHARMACY = { placeId: 'ph-1', name: 'Farmácia Central', lat: 38.706, lng: -9.14, distanceMeters: 640 } as NearbyPlace;

function colours(): string[] {
  const found: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') { return; }
    const n = node as { props?: { style?: unknown; color?: string }; children?: unknown[] };
    const flat = StyleSheet.flatten(n.props?.style as never) as Record<string, unknown> | undefined;
    for (const v of Object.values(flat ?? {})) { if (typeof v === 'string') { found.push(v); } }
    (n.children ?? []).forEach(walk);
  };
  walk(screen.toJSON());
  return found;
}

beforeEach(() => { mockNavigate.mockClear(); mockOpenInMaps.mockClear(); });

describe('ClusterRow — cluster form', () => {
  const tasks = [task('cash', 'atm'), task('meds', 'pharmacy'), task('bread', 'bakery')];

  it('says how many and about how far', () => {
    render(<ClusterRow row={{ kind: 'cluster', tasks, distanceM: 905 }} origin={ORIGIN} />);
    expect(screen.getByText('Three of these are close together')).toBeTruthy();
    expect(screen.getByText('about 900 m')).toBeTruthy();
  });

  it('opens One trip for exactly the tasks it counted', () => {
    render(<ClusterRow row={{ kind: 'cluster', tasks, distanceM: 905 }} origin={ORIGIN} />);
    fireEvent.press(screen.getByTestId('cluster-row'));
    expect(mockNavigate).toHaveBeenCalledWith('ItineraryOptions', {
      tasks, origin: ORIGIN, farTaskIds: ['cash', 'meds', 'bread'],
    });
  });

  it('uses no Nearby tint and no amber', () => {
    render(<ClusterRow row={{ kind: 'cluster', tasks, distanceM: 905 }} origin={ORIGIN} />);
    expect(colours()).not.toContain(SENTINEL);
  });
});

describe('ClusterRow — nearest form', () => {
  const row = { kind: 'nearest' as const, task: task('meds', 'pharmacy'), place: PHARMACY, distanceM: 640 };

  it('names the kind and about how far', () => {
    render(<ClusterRow row={row} origin={ORIGIN} />);
    expect(screen.getByText('Nearest is a pharmacy')).toBeTruthy();
    expect(screen.getByText('about 600 m')).toBeTruthy();
    expect(screen.getByLabelText(COPY.clusterRow.nearestA11y('Pharmacy', '600 m'))).toBeTruthy();
  });

  it('opens that place in Maps, not a search', () => {
    render(<ClusterRow row={row} origin={ORIGIN} />);
    fireEvent.press(screen.getByTestId('cluster-row'));
    expect(mockOpenInMaps).toHaveBeenCalledWith(PHARMACY.lat, PHARMACY.lng, 'Farmácia Central');
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('says so when Maps cannot open, and stays quiet when it can', async () => {
    useToastStore.getState().hideToast();
    render(<ClusterRow row={row} origin={ORIGIN} />);
    fireEvent.press(screen.getByTestId('cluster-row'));
    await waitFor(() => expect(mockOpenInMaps).toHaveBeenCalled());
    expect(useToastStore.getState().message).toBeNull();

    mockOpenInMaps.mockRejectedValueOnce(new Error('no maps'));
    fireEvent.press(screen.getByTestId('cluster-row'));
    await waitFor(() => expect(useToastStore.getState().message).toBe(COPY.itineraryOptionsScreen.mapsOpenFailed));
  });

  it('uses no Nearby tint and no amber', () => {
    render(<ClusterRow row={row} origin={ORIGIN} />);
    expect(colours()).not.toContain(SENTINEL);
  });
});
