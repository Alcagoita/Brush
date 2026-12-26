/** KAN-640 — the circle beside a task: an outline, with a dab of paint once brushed. */

import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import BrushCircle from '../../src/components/BrushCircle';
import { darkPalette, lightPalette } from '../../src/theme/tokens';

let mockPalette: typeof lightPalette | typeof darkPalette = lightPalette;
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: mockPalette }) }));

const mockTimings: number[] = [];
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  return {
    ...require('react-native-reanimated/mock'),
    useSharedValue: (value: unknown) => {
      const ref = useRef(null);
      if (!ref.current) {
        // Only a move from one value to another is something the user sees.
        let held = value;
        ref.current = { get value() { return held; }, set value(next) { if (next !== held) { mockTimings.push(next as number); } held = next; } };
      }
      return ref.current;
    },
    withTiming: (to: number) => to,
  };
});

const circle = () => StyleSheet.flatten(screen.getByTestId('circle').props.style);

beforeEach(() => { mockTimings.length = 0; mockPalette = lightPalette; });

describe('BrushCircle', () => {
  it.each([['light', lightPalette], ['dark', darkPalette]])('open: an outline and nothing in it (%s)', (_name, palette) => {
    mockPalette = palette;
    render(<BrushCircle done={false} testID="circle" />);
    expect(circle().borderColor).toBe(palette.text);
    expect(screen.queryByTestId('brush-dab')).toBeNull();
  });

  it.each([['light', lightPalette], ['dark', darkPalette]])('done: a dab of paint, never a filled disc (%s)', (_name, palette) => {
    mockPalette = palette;
    render(<BrushCircle done testID="circle" />);
    expect(circle().borderColor).toBe(palette.muted);
    expect(circle().backgroundColor).toBeUndefined();
    expect(screen.getByTestId('brush-dab')).toBeTruthy();
  });

  it('plays the dab when brushed, not when the list opens with it already done', async () => {
    const { unmount } = render(<BrushCircle done testID="circle" />);
    expect(mockTimings).toEqual([]);
    unmount();
    render(<BrushCircle done={false} testID="circle" />);
    await act(async () => { screen.rerender(<BrushCircle done testID="circle" />); });
    expect(mockTimings).toEqual([1]);
  });

  it('undoing takes the dab away at once', () => {
    render(<BrushCircle done testID="circle" />);
    screen.rerender(<BrushCircle done={false} testID="circle" />);
    expect(screen.queryByTestId('brush-dab')).toBeNull();
    expect(circle().borderColor).toBe(lightPalette.text);
  });

  it('is fainter while it cannot be brushed yet', () => {
    render(<BrushCircle done={false} quiet testID="circle" />);
    expect(circle().borderColor).toBe(lightPalette.faint);
  });
});
