/**
 * KAN-417 AC 5 — existing Trip rows keep their look while days out take the
 * Trips tab. Snapshots of TripCard and PastTripRow as they are.
 */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { lightPalette } from '../../../src/theme/tokens';

const mockOnPhone = jest.fn(() => true);
jest.mock('../../../src/services/habitatCache', () => ({ tripAreaOnPhone: () => mockOnPhone() }));
jest.mock('../../../src/utils/date', () => ({ ...jest.requireActual('../../../src/utils/date'), todayISO: () => '2026-12-12' }));
jest.mock('../../../src/services/tripDownload', () => ({ refreshTripArea: jest.fn() }));
jest.mock('../../../src/components/AppIcon', () => ({ PinIcon: () => null, CloseIcon: () => null }));

import TripCard from '../../../src/components/places/TripCard';
import PastTripRow from '../../../src/components/places/PastTripRow';
import { mark } from '../../../src/services/tripAreaLearning';
import { COPY } from '../../../src/constants/copy';
import type { Trip } from '../../../src/types';

const trip = { id: 't1', cacheAreaId: 'area-1', destination: 'Faro', startDate: '2026-12-20', endDate: '2026-12-23', kind: 'trip' } as unknown as Trip;

it('keeps the planned trip card unchanged', () => {
  const tree = render(
    <TripCard trip={trip} nextUp palette={lightPalette} onEditDates={jest.fn()} onEditArea={jest.fn()} onRemove={jest.fn()} onThings={jest.fn()} />,
  ).toJSON();
  expect(tree).toMatchSnapshot();
});

it('keeps the past trip row unchanged', () => {
  const tree = render(<PastTripRow trip={trip} palette={lightPalette} onRemove={jest.fn()} />).toJSON();
  expect(tree).toMatchSnapshot();
});

describe('TripCard — what the area is doing (KAN-600)', () => {
  const card = (onRetry = jest.fn()) => render(
    <TripCard trip={trip} nextUp={false} palette={lightPalette} onEditDates={jest.fn()} onEditArea={jest.fn()} onRemove={jest.fn()} onThings={jest.fn()} onRetry={onRetry} />,
  );
  afterEach(() => { mockOnPhone.mockReturnValue(true); mark('area-1', null); });

  it('says it is learning, and offers no edits, while the area downloads', () => {
    mark('area-1', { cancelled: false });
    const { getByText, queryByText } = card();
    expect(getByText(COPY.tripPlanner.learningLine)).toBeTruthy();
    expect(queryByText(COPY.tripPlanner.changeTripDates)).toBeNull();
    expect(queryByText(COPY.tripPlanner.learnRetry)).toBeNull();
  });

  it('says it could not finish, with one way to try again, when no places are on the phone', () => {
    mockOnPhone.mockReturnValue(false);
    const onRetry = jest.fn();
    const { getByText, queryByText } = card(onRetry);
    expect(getByText(COPY.tripPlanner.learnFailedLine)).toBeTruthy();
    expect(queryByText(COPY.tripPlanner.changeTripDates)).toBeNull();
    fireEvent.press(getByText(COPY.tripPlanner.learnRetry));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('goes back to learning at once when a retry starts, and to ready when it ends', () => {
    mockOnPhone.mockReturnValue(false);
    const { getByText, queryByText } = card();
    act(() => { mark('area-1', { cancelled: false }); });
    expect(getByText(COPY.tripPlanner.learningLine)).toBeTruthy();
    mockOnPhone.mockReturnValue(true);
    act(() => { mark('area-1', null); });
    expect(queryByText(COPY.tripPlanner.learningLine)).toBeNull();
    expect(getByText(COPY.tripPlanner.changeTripDates)).toBeTruthy();
  });

  it('never calls an off-grid trip unfinished', () => {
    mockOnPhone.mockReturnValue(false);
    const { queryByText } = render(
      <TripCard trip={{ ...trip, kind: 'offgrid' } as Trip} nextUp={false} palette={lightPalette} onEditDates={jest.fn()} onEditArea={jest.fn()} onRemove={jest.fn()} onThings={jest.fn()} />,
    );
    expect(queryByText(COPY.tripPlanner.learnFailedLine)).toBeNull();
  });
});

describe('TripCard — the things for the trip (KAN-602)', () => {
  const card = (patch: Partial<Trip> = {}, onThings = jest.fn()) => render(
    <TripCard trip={{ ...trip, ...patch } as Trip} nextUp={false} palette={lightPalette} onEditDates={jest.fn()} onEditArea={jest.fn()} onRemove={jest.fn()} onThings={onThings} />,
  );
  afterEach(() => mark('area-1', null));

  it('opens them, also while the area is being learned', () => {
    mark('area-1', { cancelled: false });
    const onThings = jest.fn();
    fireEvent.press(card({}, onThings).getByText(COPY.tripThings.entry));
    expect(onThings).toHaveBeenCalledTimes(1);
  });

  it.each([{ endDate: '2026-12-11' }, { kind: 'offgrid' as const }, { startDate: undefined }])('is not offered on a finished, off-grid or undated trip (%o)', patch => {
    expect(card(patch).queryByText(COPY.tripThings.entry)).toBeNull();
  });
});
