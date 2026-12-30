/**
 * KAN-527 — the day card: one component, four states, paper tone and date
 * block; DayLine; DayCardRow.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import Svg from 'react-native-svg';
import { lightPalette, darkPalette } from '../../../src/theme/tokens';

const mockTheme: { palette: typeof lightPalette | typeof darkPalette; language: 'en' | 'pt-PT' } = {
  palette: {} as typeof lightPalette,
  language: 'en',
};
jest.mock('../../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('../../../src/components/AppIcon', () => ({ ChevronRightIcon: () => null }));

import { DateBlock, DayCard, DayCardFooterText, DayCardRow, DayCardText, DayLine } from '../../../src/components/day';
import type { DayCardState } from '../../../src/components/day';

// 21 November 2026 is a Saturday.
const DATE = '2026-11-21';

beforeEach(() => {
  mockTheme.palette = lightPalette;
  mockTheme.language = 'en';
});

function renderCard(state: DayCardState, extra: Partial<React.ComponentProps<typeof DayCard>> = {}) {
  return render(
    <DayCard
      state={state}
      date={DATE}
      place="Belém"
      caption="Saturday afternoon"
      footer={state === 'memory' ? <DayCardFooterText>Anything else from today?</DayCardFooterText> : undefined}
      {...extra}>
      {state === 'memory'
        ? <DayCardText>You brushed three things.</DayCardText>
        : <DayLine title="Pastéis de nata" sub="Café" />}
    </DayCard>,
  );
}

describe('DayCard snapshots', () => {
  const states: DayCardState[] = ['making', 'waiting', 'live', 'memory'];
  it.each(states)('%s, light', state => {
    expect(renderCard(state).toJSON()).toMatchSnapshot();
  });
  it.each(states)('%s, dark', state => {
    mockTheme.palette = darkPalette;
    expect(renderCard(state).toJSON()).toMatchSnapshot();
  });
});

describe('DayCard', () => {
  it('uses the paper tone and paper line, with no shadow', () => {
    renderCard('waiting');
    const style = StyleSheet.flatten(screen.getByTestId('day-card').props.style);
    expect(style.backgroundColor).toBe(lightPalette.dayPaper);
    expect(style.borderColor).toBe(lightPalette.dayPaperLine);
    expect(style.borderWidth).toBe(1);
    expect(style.shadowOpacity).toBeUndefined();
    expect(style.elevation).toBeUndefined();
  });

  it('has no outer border while making', () => {
    renderCard('making');
    expect(StyleSheet.flatten(screen.getByTestId('day-card').props.style).borderWidth).toBe(0);
  });

  it('shows the same head row in every state', () => {
    for (const state of ['making', 'waiting', 'live', 'memory'] as DayCardState[]) {
      const { unmount } = renderCard(state);
      expect(screen.getByText('Belém')).toBeTruthy();
      expect(screen.getByText('Saturday afternoon')).toBeTruthy();
      expect(screen.getByText('Sat')).toBeTruthy();
      expect(screen.getByText('21')).toBeTruthy();
      unmount();
    }
  });

  it('fires onPressDate only in making', () => {
    for (const state of ['making', 'waiting', 'live', 'memory'] as DayCardState[]) {
      const onPressDate = jest.fn();
      const { unmount } = renderCard(state, { onPressDate });
      const button = screen.queryByLabelText('Saturday 21 November, change day');
      if (state === 'making') {
        fireEvent.press(button!);
        expect(onPressDate).toHaveBeenCalledTimes(1);
      } else {
        expect(button).toBeNull();
        expect(onPressDate).not.toHaveBeenCalled();
      }
      unmount();
    }
  });

  it('is pressable as a whole when given onPress', () => {
    const onPress = jest.fn();
    renderCard('waiting', { onPress });
    fireEvent.press(screen.getByRole('button', { name: 'Belém, Saturday 21 November, Saturday afternoon' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('tells a screen reader what the pressable card holds', () => {
    renderCard('waiting', { onPress: jest.fn(), accessibilitySummary: 'Four things' });
    expect(screen.getByRole('button', { name: 'Belém, Saturday 21 November, Saturday afternoon, Four things' })).toBeTruthy();
  });

  it('pins the footer to the bottom behind a paper-line divider', () => {
    renderCard('memory');
    const footer = screen.getByTestId('day-card-footer');
    const style = StyleSheet.flatten(footer.props.style);
    expect(style.marginTop).toBe('auto');
    expect(style.borderTopWidth).toBe(1);
    expect(style.borderTopColor).toBe(lightPalette.dayPaperLine);
    expect(style.justifyContent).toBe('space-between');
    expect(StyleSheet.flatten(screen.getByText('Anything else from today?').props.style).color).toBe(lightPalette.muted);
  });

  it('keeps the footer outside a pressable card, so its controls are reachable on their own', () => {
    render(<DayCard state="memory" date="2026-12-05" place="Belém" onPress={jest.fn()} footer={<Text>send</Text>} />);
    const footer = screen.getByTestId('day-card-footer');
    let node = footer.parent;
    while (node) { expect(node.props.testID).not.toBe('day-card'); node = node.parent; }
  });

  it('renders no footer row when none is given', () => {
    renderCard('live');
    expect(screen.queryByText('Anything else from today?')).toBeNull();
  });
});

describe('DateBlock', () => {
  it('shows the weekday and day in English', () => {
    render(<DateBlock date={DATE} />);
    expect(screen.getByText('Sat')).toBeTruthy();
    expect(screen.getByText('21')).toBeTruthy();
    expect(screen.getByLabelText('Saturday 21 November')).toBeTruthy();
  });

  it('shows the weekday and day in pt-PT', () => {
    mockTheme.language = 'pt-PT';
    render(<DateBlock date={DATE} />);
    expect(screen.getByText('sáb')).toBeTruthy();
    expect(screen.getByText('21')).toBeTruthy();
    expect(screen.getByLabelText('sábado, 21 de novembro')).toBeTruthy();
  });

  it('uses tabular numerals for the day', () => {
    render(<DateBlock date={DATE} />);
    expect(StyleSheet.flatten(screen.getByText('21').props.style).fontVariant).toEqual(['tabular-nums']);
  });
  it('in ink (KAN-573) is 48 x 52, filled with text, the day in bg', () => {
    render(<DateBlock date={DATE} ink />);
    const block = StyleSheet.flatten(screen.getByTestId('date-block-ink').props.style);
    expect(block).toEqual(expect.objectContaining({ width: 48, height: 52, backgroundColor: lightPalette.text }));
    const dayStyle = StyleSheet.flatten(screen.getByText('21').props.style);
    expect(dayStyle).toEqual(expect.objectContaining({ fontSize: 20, color: lightPalette.bg, fontVariant: ['tabular-nums'] }));
    expect(StyleSheet.flatten(screen.getByText('Sat').props.style).color).toBe(lightPalette.faint);
  });

  it('is plain by default: on bg, 40 wide, no ink', () => {
    render(<DateBlock date={DATE} />);
    expect(screen.queryByTestId('date-block-ink')).toBeNull();
    expect(StyleSheet.flatten(screen.getByText('21').props.style).color).toBe(lightPalette.text);
  });
});

describe('DayLine', () => {
  it('open: title in text, circle empty, no stroke', () => {
    render(<DayLine title="Pastéis de nata" />);
    expect(StyleSheet.flatten(screen.getByText('Pastéis de nata').props.style).color).toBe(lightPalette.text);
    expect(screen.queryByTestId('brush-dab')).toBeNull();
    expect(screen.queryByTestId('day-line-stroke')).toBeNull();
  });

  it('brushed: title in muted with the stroke, never a line-through', () => {
    render(<DayLine title="Pastéis de nata" brushed />);
    const title = StyleSheet.flatten(screen.getByText('Pastéis de nata').props.style);
    expect(title.color).toBe(lightPalette.muted);
    expect(title.textDecorationLine).toBeUndefined();
    // The stroke is drawn once the title has a width; the circle's dab at once.
    expect(screen.UNSAFE_getAllByType(Svg)).toHaveLength(1);
    fireEvent(screen.getByText('Pastéis de nata'), 'layout', { nativeEvent: { layout: { width: 120, height: 20 } } });
    // The title's paint, with room for the bristles that reach past it.
    expect(Math.max(...screen.UNSAFE_getAllByType(Svg).map(svg => svg.props.width))).toBeGreaterThan(120);
    expect(screen.getByTestId('brush-dab')).toBeTruthy();
  });

  it('renders the sub-line only when given', () => {
    const { rerender } = render(<DayLine title="Playground" sub="There's one a short walk from here" />);
    expect(StyleSheet.flatten(screen.getByText("There's one a short walk from here").props.style).color).toBe(lightPalette.muted);
    rerender(<DayLine title="Playground" />);
    expect(screen.queryByText("There's one a short walk from here")).toBeNull();
  });

  it('an open line never draws the stroke, even with a width', () => {
    render(<DayLine title="Pastéis de nata" />);
    fireEvent(screen.getByText('Pastéis de nata'), 'layout', { nativeEvent: { layout: { width: 120, height: 20 } } });
    expect(screen.UNSAFE_queryByType(Svg)).toBeNull();
  });

  it('the circle is a checkbox when onToggle is given', () => {
    const onToggle = jest.fn();
    render(<DayLine title="Playground" onToggle={onToggle} />);
    fireEvent.press(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});

describe('DayCardRow', () => {
  it('shows the date block, title and sub-line on paper, and is pressable', () => {
    const onPress = jest.fn();
    render(<DayCardRow date={DATE} title="Belém on Saturday" sub="Four things" onPress={onPress} />);
    expect(screen.getByText('Sat')).toBeTruthy();
    expect(screen.getByText('Four things')).toBeTruthy();
    const style = StyleSheet.flatten(screen.getByTestId('day-card-row').props.style);
    expect(style.backgroundColor).toBe(lightPalette.dayPaper);
    fireEvent.press(screen.getByRole('button', { name: 'Belém on Saturday, Four things' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders without a sub-line', () => {
    render(<DayCardRow date={DATE} title="Belém tomorrow" />);
    expect(screen.getByText('Belém tomorrow')).toBeTruthy();
    expect(screen.queryByText('Four things')).toBeNull();
    expect(screen.getByTestId('day-card-row').props.accessibilityLabel).toBe('Belém tomorrow');
  });
});

describe('a card that opens and closes (KAN-604)', () => {
  it('says whether it is open, and keeps its × as a control of its own', () => {
    const onPressHead = jest.fn();
    const onForget = jest.fn();
    render(
      <DayCard state="memory" date="2026-12-05" place="Belém" open={false} onPressHead={onPressHead}
        headAction={<Text onPress={onForget}>×</Text>} />,
    );
    const head = screen.getByTestId('day-card-head');
    expect(head.props.accessibilityState).toEqual(expect.objectContaining({ expanded: false }));
    fireEvent.press(head);
    fireEvent.press(screen.getByText('×'));
    expect(onPressHead).toHaveBeenCalledTimes(1);
    expect(onForget).toHaveBeenCalledTimes(1);
  });
});
