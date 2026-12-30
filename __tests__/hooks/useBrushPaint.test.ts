/**
 * KAN-703 — the paint must keep following the finger.
 *
 * Reanimated runs a style again only when a shared value the style itself uses
 * changes (`extractInputs` in its mappers). One used only inside a helper is not
 * seen, and the paint stays where it was first drawn. The mock runs every style on
 * each render, so only what the styles hold can show it here.
 */

import { AccessibilityInfo } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';

const mockHeld: string[][] = [];

jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  // Never finishes, so a paint stays under way.
  withTiming: (toValue: unknown) => toValue,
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

it('a row resized while painted keeps its paint, at the new size', async () => {
  const reduced = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const { result, rerender } = renderHook(
    ({ done }: { done: boolean }) => useBrushPaint({ done, onSwiped: jest.fn() }),
    { initialProps: { done: false } },
  );
  const measure = (height: number) => act(() => {
    result.current.onRowLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height } } } as any);
  });

  measure(70);
  expect(result.current.painting).toBeNull();

  await act(async () => { rerender({ done: true }); });
  expect(result.current.painting).toEqual({ width: 300, height: 70 });

  measure(95);
  expect(result.current.painting).toEqual({ width: 300, height: 95 });
  reduced.mockRestore();
});
