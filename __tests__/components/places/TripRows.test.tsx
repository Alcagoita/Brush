/**
 * KAN-417 AC 5 — existing Trip rows keep their look while days out take the
 * Trips tab. Snapshots of TripCard and PastTripRow as they are.
 */
import React from 'react';
import { render } from '@testing-library/react-native';
import { lightPalette } from '../../../src/theme/tokens';

jest.mock('../../../src/components/AppIcon', () => ({ PinIcon: () => null, CloseIcon: () => null }));

import TripCard from '../../../src/components/places/TripCard';
import PastTripRow from '../../../src/components/places/PastTripRow';
import type { Trip } from '../../../src/types';

const trip = { id: 't1', destination: 'Faro', startDate: '2026-12-20', endDate: '2026-12-23', kind: 'trip' } as unknown as Trip;

it('keeps the planned trip card unchanged', () => {
  const tree = render(
    <TripCard trip={trip} nextUp palette={lightPalette} onEditDates={jest.fn()} onEditArea={jest.fn()} onRemove={jest.fn()} />,
  ).toJSON();
  expect(tree).toMatchSnapshot();
});

it('keeps the past trip row unchanged', () => {
  const tree = render(<PastTripRow trip={trip} palette={lightPalette} onRemove={jest.fn()} />).toJSON();
  expect(tree).toMatchSnapshot();
});
