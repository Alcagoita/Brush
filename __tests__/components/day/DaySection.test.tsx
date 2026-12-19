/**
 * DaySection — KAN-415: Today's section for a day out.
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import { lightPalette } from '../../../src/theme/tokens';

const mockTheme = { palette: lightPalette, language: 'en' as const };
jest.mock('../../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('../../../src/components/AppIcon', () => ({ ChevronRightIcon: () => null, PlusIcon: () => null, MinusIcon: () => null, ShareIcon: () => null }));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('../../../src/services/poiName', () => ({ displayPlaceName: (p: { name: string }) => p.name }));
jest.mock('../../../src/services/poiTypeCache', () => ({ localPoiLabel: (t: string) => t }));

import DaySection, { dayLiveCaption } from '../../../src/components/day/DaySection';
import { COPY, setCopyLanguage } from '../../../src/constants/copy';
import type { Outing, Task } from '../../../src/types';

const stamp = (hour: number) => ({ toDate: () => new Date(2026, 11, 5, hour), toMillis: () => hour }) as unknown as FirebaseFirestoreTypes.Timestamp;
const TODAY = '2026-12-05';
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
    render(<DaySection day={day} today={TODAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText('Belém')).toBeTruthy();
    expect(screen.getByText(COPY.dayLive.windowAfternoon)).toBeTruthy();
  });

  it('says Today with no window', () => {
    expect(dayLiveCaption({ ...day, window: undefined }, TODAY)).toBe(COPY.dayLive.noWindow);
  });

  it('opens the day from the head row', () => {
    const onOpen = jest.fn();
    render(<DaySection day={day} today={TODAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={onOpen} />);
    fireEvent.press(screen.getByTestId('day-card-head'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('brushes and un-brushes a line while live', () => {
    const onToggle = jest.fn();
    render(<DaySection day={day} today={TODAY} state="live" lines={lines} onToggle={onToggle} onOpen={jest.fn()} />);
    fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway('Withdraw cash')));
    expect(onToggle).toHaveBeenCalledWith('a', true);
    fireEvent.press(screen.getByLabelText(COPY.taskRow.unbrush('Pastéis')));
    expect(onToggle).toHaveBeenCalledWith('b', false);
  });

  it('draws the stroke on a brushed line and shows no count or fraction (AC 8)', () => {
    render(<DaySection day={day} today={TODAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getAllByTestId('day-line-stroke')).toHaveLength(1);
    expect(screen.queryByText(/\d+\s*(of|\/|de)\s*\d+/)).toBeNull();
  });

  it('shows keepsakes below the lines, quiet, with no circle to brush', () => {
    const keepsake = { id: 'k', title: 'Take some pictures', category: 'personal', kind: 'keepsake', done: false, createdAt: stamp(1) } as Task;
    render(<DaySection day={day} today={TODAY} state="live" lines={lines} keepsakes={[keepsake]} onToggle={jest.fn()} onOpen={jest.fn()} />);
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
      today: TODAY, state: 'ended' as const, lines: brushed, keepsakes: [keepsake],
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
    expect(screen.getByText('You brushed one thing. You were near: Pastéis de Belém and Jerónimos.')).toBeTruthy();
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
    expect(screen.getByText('Anything else from today?')).toBeTruthy();
    expect(screen.queryByLabelText(/close|fechar|dismiss/i)).toBeNull();
    // The send action sits in the same row (KAN-531), and goes while the user is answering.
    expect(screen.getByLabelText(COPY.dayMemory.sendA11y)).toBeTruthy();

    fireEvent.press(screen.getByTestId('day-memory-question'));
    expect(screen.queryByLabelText(COPY.dayMemory.sendA11y)).toBeNull();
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
    // The question is gone; the send action stays (KAN-531).
    expect(screen.queryByTestId('day-memory-question')).toBeNull();
    expect(screen.getByLabelText(COPY.dayMemory.sendA11y)).toBeTruthy();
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

describe('DaySection — past midnight (KAN-566)', () => {
  const SUNDAY = '2026-12-06';
  const arrived = (hour: number): Outing => ({ ...day, window: 'evening', arrivedAt: stamp(hour) });

  afterEach(() => setCopyLanguage('en'));

  it('says since when, from the arrival, never the window (AC 6)', () => {
    expect(dayLiveCaption(arrived(18), SUNDAY)).toBe('Since yesterday evening');
    expect(dayLiveCaption(arrived(15), SUNDAY)).toBe('Since yesterday afternoon');
    expect(dayLiveCaption(arrived(9), SUNDAY)).toBe('Since yesterday morning');
    expect(dayLiveCaption(arrived(18), TODAY)).toBe(COPY.dayLive.windowEvening);
    setCopyLanguage('pt-PT');
    expect(dayLiveCaption(arrived(18), SUNDAY)).toBe('Desde ontem à noite');
    expect(dayLiveCaption(arrived(15), SUNDAY)).toBe('Desde ontem à tarde');
    expect(dayLiveCaption(arrived(9), SUNDAY)).toBe('Desde ontem de manhã');
  });

  it('keeps the lines on the card after midnight', () => {
    render(<DaySection day={arrived(18)} today={SUNDAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText('Since yesterday evening')).toBeTruthy();
    expect(screen.getByText('Withdraw cash')).toBeTruthy();
  });

  it('asks about the weekday when the memory is shown on a later date (AC 8)', () => {
    render(<DaySection day={ended} today={SUNDAY} state="ended" lines={[]} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText('Anything else from Saturday?')).toBeTruthy();
  });

  it('in pt-PT too', () => {
    setCopyLanguage('pt-PT');
    render(<DaySection day={ended} today={SUNDAY} state="ended" lines={[]} onToggle={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText('Mais alguma coisa de sábado?')).toBeTruthy();
  });
});

describe('DaySection — "Is that the day?" (KAN-566)', () => {
  const live: Outing = { ...day, arrivedAt: stamp(15) };

  afterEach(() => setCopyLanguage('en'));

  it('asks under the head row, inside the card, with two answers', () => {
    const onLeftAnswer = jest.fn();
    render(<DaySection day={live} today={TODAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} leftAsked onLeftAnswer={onLeftAnswer} />);
    expect(screen.getByText("Looks like you've left Belém. Is that the day?")).toBeTruthy();
    fireEvent.press(screen.getByTestId('day-left-not-yet'));
    expect(onLeftAnswer).toHaveBeenCalledWith(false);
    fireEvent.press(screen.getByTestId('day-left-end'));
    expect(onLeftAnswer).toHaveBeenCalledWith(true);
    expect(screen.getByText("That's the day")).toBeTruthy();
    expect(screen.getByText('Not yet')).toBeTruthy();
  });

  it('shows nothing when not asked', () => {
    render(<DaySection day={live} today={TODAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} onLeftAnswer={jest.fn()} />);
    expect(screen.queryByTestId('day-left-question')).toBeNull();
  });

  it('in pt-PT too', () => {
    setCopyLanguage('pt-PT');
    render(<DaySection day={live} today={TODAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} leftAsked onLeftAnswer={jest.fn()} />);
    expect(screen.getByText('Parece que já saíste de Belém. Acabou o dia por lá?')).toBeTruthy();
    expect(screen.getByText('Por hoje é tudo')).toBeTruthy();
    expect(screen.getByText('Ainda não')).toBeTruthy();
  });

  describe('the landmark line (KAN-418)', () => {
    const landmark = { place: { placeId: 'j', name: 'Jardim da Torre', lat: 0, lng: 0, distanceMeters: 0 }, type: 'park', distanceToStopMeters: 40 } as never;
    const keepsakes = [{ id: 'k', title: 'The weather', category: 'personal', done: false, kind: 'keepsake', keepsakeCount: 0, createdAt: {} }] as unknown as Task[];

    it('says only that the place is right there, with one "Not today" action, after the lines and keepsakes', () => {
      const onDismiss = jest.fn();
      render(<DaySection day={day} today={TODAY} state="live" lines={lines} keepsakes={keepsakes} onToggle={jest.fn()} onOpen={jest.fn()} landmark={landmark} onDismissLandmark={onDismiss} />);
      expect(screen.getByText(COPY.dayLive.landmarkLine('Jardim da Torre'))).toBeTruthy();
      fireEvent.press(screen.getByLabelText(COPY.dayLive.landmarkDismissA11y('Jardim da Torre')));
      expect(onDismiss).toHaveBeenCalledTimes(1);
      const row = screen.getByTestId('day-landmark');
      const all = JSON.stringify(screen.toJSON());
      expect(all.indexOf('The weather')).toBeLessThan(all.indexOf(COPY.dayLive.landmarkLine('Jardim da Torre')));
      expect(row).toBeTruthy();
      // No distance, ticket or add action rides with it.
      expect(all).not.toMatch(/\d+\s?(m|km|min)\b|ticket|add to/i);
    });

    it('renders nothing in its place when there is no landmark, the day has ended, or the "left" question is showing', () => {
      const { rerender } = render(<DaySection day={day} today={TODAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} landmark={null} onDismissLandmark={jest.fn()} />);
      expect(screen.queryByTestId('day-landmark')).toBeNull();
      rerender(<DaySection day={ended} today={TODAY} state="ended" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} landmark={landmark} onDismissLandmark={jest.fn()} />);
      expect(screen.queryByTestId('day-landmark')).toBeNull();
      rerender(<DaySection day={day} today={TODAY} state="live" lines={lines} onToggle={jest.fn()} onOpen={jest.fn()} landmark={landmark} onDismissLandmark={jest.fn()} leftAsked onLeftAnswer={jest.fn()} />);
      expect(screen.queryByTestId('day-landmark')).toBeNull();
      expect(screen.getByTestId('day-left-question')).toBeTruthy();
    });

    it('has no banned word in en or pt-PT', () => {
      const banned = /\b(best|optimal|recommended|popular|top)\b|you should|melhor|recomendad|popular|deves/i;
      for (const lang of ['en', 'pt-PT'] as const) {
        setCopyLanguage(lang);
        const strings = [COPY.dayLive.landmarkLine('X'), COPY.dayLive.landmarkDismiss, COPY.dayLive.landmarkDismissA11y('X')];
        for (const text of strings) {
          expect(text).not.toMatch(banned);
          expect(text).not.toContain('\u2014');
        }
      }
      setCopyLanguage('en');
    });
  });
});
