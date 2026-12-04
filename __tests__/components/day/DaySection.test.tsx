/**
 * DaySection — KAN-415: Today's section for a day out.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { lightPalette } from '../../../src/theme/tokens';

const mockTheme = { palette: lightPalette, language: 'en' as const };
jest.mock('../../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('../../../src/components/AppIcon', () => ({ ChevronRightIcon: () => null }));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('../../../src/services/poiTypeCache', () => ({ localPoiLabel: (t: string) => t }));

import DaySection, { dayLiveCaption } from '../../../src/components/day/DaySection';
import { COPY } from '../../../src/constants/copy';
import type { Outing, Task } from '../../../src/types';

const day: Outing = {
  id: 'o-1', destination: 'Belém', centerLat: 38.69, centerLng: -9.2,
  date: '2026-12-05', window: 'afternoon', createdAt: {} as any,
};
const lines = [
  { id: 'b', title: 'Pastéis', category: 'personal', done: true, createdAt: {} },
  { id: 'a', title: 'Withdraw cash', category: 'personal', done: false, poi: 'atm', createdAt: {} },
] as unknown as Task[];

describe('DaySection', () => {
  it("heads the section with the day card's head row: place and window (AC 13)", () => {
    render(<DaySection day={day} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText('Belém')).toBeTruthy();
    expect(screen.getByText(COPY.dayLive.windowAfternoon)).toBeTruthy();
  });

  it('says Today with no window', () => {
    expect(dayLiveCaption(undefined)).toBe(COPY.dayLive.noWindow);
  });

  it('opens the day from the head row', () => {
    const onOpen = jest.fn();
    render(<DaySection day={day} state="live" lines={lines} onToggle={jest.fn()} onOpen={onOpen} />);
    fireEvent.press(screen.getByTestId('day-card-head'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('brushes and un-brushes a line while live', () => {
    const onToggle = jest.fn();
    render(<DaySection day={day} state="live" lines={lines} onToggle={onToggle} onOpen={jest.fn()} />);
    fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash')));
    expect(onToggle).toHaveBeenCalledWith('a', true);
    fireEvent.press(screen.getByLabelText(COPY.taskRow.unbrush('Pastéis')));
    expect(onToggle).toHaveBeenCalledWith('b', false);
  });

  it('draws the stroke on a brushed line and shows no count or fraction (AC 8)', () => {
    render(<DaySection day={day} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getAllByTestId('day-line-stroke')).toHaveLength(1);
    expect(screen.queryByText(/\d+\s*(of|\/|de)\s*\d+/)).toBeNull();
  });

  it('keeps the struck lines once ended, with nothing to press', () => {
    render(<DaySection day={day} state="ended" lines={lines.filter(l => l.done)} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText('Pastéis')).toBeTruthy();
    expect(screen.queryByTestId('day-card-head')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
