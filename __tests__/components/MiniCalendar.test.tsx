/**
 * MiniCalendar — the selected day's colour (KAN-526).
 * Go out passes `ink`: the selected day is drawn in ink, never amber; every
 * other calendar keeps amber.
 */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { lightPalette } from '../../src/theme/tokens';

jest.mock('../../src/theme', () => ({
  useTheme: () => ({ palette: jest.requireActual('../../src/theme/tokens').lightPalette, language: 'en' }),
}));
jest.mock('../../src/components/AppIcon', () => ({ ChevronLeftIcon: () => null, ChevronRightIcon: () => null }));

import MiniCalendar from '../../src/components/MiniCalendar';

function selectedBackground() {
  const cell = screen.getByRole('button', { selected: true });
  return StyleSheet.flatten(cell.props.style).backgroundColor;
}

it('takes no day outside the first and last allowed (KAN-651)', () => {
  render(<MiniCalendar value="2099-12-05" minimumDate="2099-12-04" maximumDate="2099-12-06" onChange={jest.fn()} />);
  const open = [3, 4, 6, 7].filter(day => !screen.getByLabelText(new RegExp(` ${day}, 2099$`)).props.accessibilityState.disabled);
  expect(open).toEqual([4, 6]);
});

it('keeps Saturday and the following Sunday in separate seven-day rows', () => {
  render(<MiniCalendar value="2026-08-01" onChange={jest.fn()} />);
  const saturday = screen.getByLabelText('August 1, 2026');
  const sunday = screen.getByLabelText('August 2, 2026');
  const firstWeek = screen.getByTestId('calendar-week-0');
  expect(firstWeek).toHaveStyle({ flexDirection: 'row' });
  expect(firstWeek.children).toHaveLength(7);
  expect(firstWeek).toContainElement(saturday);
  expect(screen.getByTestId('calendar-week-1')).toContainElement(sunday);
});

describe('MiniCalendar selected day', () => {
  it('is amber by default', () => {
    render(<MiniCalendar value="2099-12-05" onChange={jest.fn()} />);
    expect(selectedBackground()).toBe(lightPalette.accent);
  });

  it('is ink with `ink`, its number in the background colour', () => {
    render(<MiniCalendar ink value="2099-12-05" onChange={jest.fn()} />);
    expect(selectedBackground()).toBe(lightPalette.text);
    expect(StyleSheet.flatten(screen.getByText('5').props.style).color).toBe(lightPalette.bg);
  });
});
