/**
 * KAN-703 — the paint must keep following the finger.
 *
 * Reanimated runs a style again only when a shared value the style itself uses
 * changes (`extractInputs` in its mappers). One used only inside a helper is not
 * seen, and the paint stays where it was first drawn. The mock runs every style on
 * each render, so only what the styles hold can show it here.
 */

import { renderHook } from '@testing-library/react-native';

const mockHeld: string[][] = [];

jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useAnimatedStyle: (style: any) => {
    mockHeld.push(Object.keys(style.__closure));
    return {};
  },
}));

import { useBrushPaint } from '../../src/hooks/useBrushPaint';

it('every moving style watches the swipe itself', () => {
  renderHook(() => useBrushPaint({ done: false, onSwiped: jest.fn() }));
  // The title's stroke, and the wash: its fade, its slide, and what stays still in it.
  expect(mockHeld).toHaveLength(4);
  for (const held of mockHeld) { expect(held).toContain('wash'); }
});
