/**
 * DaySection — KAN-415: Today's section for a day out.
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import { lightPalette } from '../../../src/theme/tokens';

const mockTheme = { palette: lightPalette, language: 'en' as const };
jest.mock('../../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('../../../src/components/AppIcon', () => ({ ChevronRightIcon: () => null, PlusIcon: () => null, MinusIcon: () => null }));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('../../../src/services/poiTypeCache', () => ({ localPoiLabel: (t: string) => t }));

import DaySection, { dayLiveCaption } from '../../../src/components/day/DaySection';
import { COPY } from '../../../src/constants/copy';
import type { Outing, Task } from '../../../src/types';

const stamp = (hour: number) => ({ toDate: () => new Date(2026, 11, 5, hour), toMillis: () => hour }) as unknown as FirebaseFirestoreTypes.Timestamp;
const day: Outing = {
  id: 'o-1', destination: 'Belém', centerLat: 38.69, centerLng: -9.2,
  date: '2026-12-05', window: 'afternoon', createdAt: stamp(9),
};
const ended: Outing = { ...day, arrivedAt: stamp(15), endedAt: stamp(17) };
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

  it('shows keepsakes below the lines, quiet, with no circle to brush', () => {
    const keepsake = { id: 'k', title: 'Take some pictures', category: 'personal', kind: 'keepsake', done: false, createdAt: stamp(1) } as Task;
    render(<DaySection day={day} state="live" lines={lines} keepsakes={[keepsake]} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByTestId('keepsake-k')).toBeTruthy();
    expect(screen.queryByLabelText(COPY.taskRow.brushAway('Take some pictures'))).toBeNull();
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });
});

describe('DaySection — the memory (KAN-416)', () => {
  const brushed = [{ ...lines[0], completedPlaceName: 'Pastéis de Belém' }] as Task[];
  const keepsake = { id: 'k', title: 'Take some pictures', category: 'personal', kind: 'keepsake', keepsakeCount: 0, done: false, createdAt: stamp(1) } as Task;

  function memory(over: Partial<React.ComponentProps<typeof DaySection>> = {}) {
    const props = {
      day: { ...ended, nearPlaces: [{ name: 'Jerónimos', poiType: 'museum' }] },
      state: 'ended' as const, lines: brushed, keepsakes: [keepsake],
      onToggle: jest.fn(), onOpen: jest.fn(), onAddKeepsake: jest.fn().mockResolvedValue(undefined),
      onKeepsakeCount: jest.fn(), onAnswer: jest.fn(), ...over,
    };
    render(<DaySection {...props} />);
    return props;
  }

  it('turns the same card into the memory, in place, with nothing to press on the lines (AC 10, AC 11)', () => {
    memory();
    expect(screen.getByTestId('day-section')).toBeTruthy();
    expect(screen.getByTestId('day-card')).toBeTruthy();
    expect(screen.getByText('Saturday afternoon')).toBeTruthy();
    expect(screen.getByText('You brushed one thing. You were near Pastéis de Belém and Jerónimos.')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByTestId('day-card-head')).toBeNull();
  });

  it('says only what is true when nothing was brushed or near: no apology, no empty state (AC 8)', () => {
    memory({ day: ended, lines: [], keepsakes: [] });
    expect(screen.getByText('Belém')).toBeTruthy();
    expect(screen.getByText('Saturday afternoon')).toBeTruthy();
    expect(screen.queryByText(/brushed|near|nothing|no /i)).toBeNull();
    expect(screen.getByText(COPY.dayMemory.question)).toBeTruthy();
  });

  it('asks once in the footer, with no close button (AC 12)', () => {
    const props = memory();
    const footer = screen.getByTestId('day-card-footer');
    expect(footer).toBeTruthy();
    expect(screen.getByTestId('day-memory-question')).toBeTruthy();
    expect(screen.queryByLabelText(/close|fechar|dismiss/i)).toBeNull();

    fireEvent.press(screen.getByTestId('day-memory-question'));
    fireEvent.press(screen.getByTestId('keepsake-more-k'));
    expect(props.onKeepsakeCount).toHaveBeenCalledWith('k', 1);
    fireEvent.press(screen.getByTestId('day-memory-answered'));
    expect(props.onAnswer).toHaveBeenCalledTimes(1);
  });

  it('does not ask again once answered, and shows counted keepsakes quietly', () => {
    memory({
      day: { ...ended, keepsakesAnswered: true },
      keepsakes: [{ ...keepsake, keepsakeCount: 12 }, { ...keepsake, id: 'k2', title: 'The weather', keepsakeCount: 0 }],
    });
    expect(screen.queryByText(COPY.dayMemory.question)).toBeNull();
    expect(screen.queryByTestId('day-card-footer')).toBeNull();
    expect(screen.getByText('Take some pictures')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.queryByText('The weather')).toBeNull();
  });

  it('adds a keepsake from the question', async () => {
    const props = memory();
    fireEvent.press(screen.getByTestId('day-memory-question'));
    fireEvent.changeText(screen.getByTestId('keepsake-add'), 'The weather');
    await act(async () => { fireEvent.press(screen.getByTestId('keepsake-add-button')); });
    expect(props.onAddKeepsake).toHaveBeenCalledWith('The weather');
    expect(screen.getByTestId('keepsake-add').props.value).toBe('');
  });

  it('puts the typed keepsake back when adding it fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const props = memory({ onAddKeepsake: jest.fn().mockRejectedValue(new Error('offline')) });
    fireEvent.press(screen.getByTestId('day-memory-question'));
    fireEvent.changeText(screen.getByTestId('keepsake-add'), 'The weather');
    await act(async () => { fireEvent.press(screen.getByTestId('keepsake-add-button')); });
    expect(props.onAddKeepsake).toHaveBeenCalledWith('The weather');
    expect(screen.getByTestId('keepsake-add').props.value).toBe('The weather');
    warn.mockRestore();
  });

  it('never lowers a count below zero', () => {
    const props = memory();
    fireEvent.press(screen.getByTestId('day-memory-question'));
    fireEvent.press(screen.getByTestId('keepsake-less-k'));
    expect(props.onKeepsakeCount).not.toHaveBeenCalled();
  });
});
