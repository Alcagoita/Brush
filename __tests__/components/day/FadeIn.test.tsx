/**
 * FadeIn — KAN-573: opacity only, on arrival, and nothing under Reduce Motion.
 */
import React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';

let mockReduce = false;
const mockWithTiming = jest.fn((v: number) => v);
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: () => mockReduce,
  withTiming: (v: number) => mockWithTiming(v),
  // A shared value that lives across renders, so the style shows where the animation ended.
  useSharedValue: (v: number) => require('react').useRef({ value: v }).current,
  useAnimatedStyle: (fn: () => object) => fn(),
}));

import FadeIn from '../../../src/components/day/FadeIn';

beforeEach(() => { mockWithTiming.mockClear(); });

it('fades in when it mounts, and again only for a new answer', () => {
  mockReduce = false;
  const view = render(<FadeIn trigger={1} testID="fade"><Text>Rows</Text></FadeIn>);
  expect(screen.getByText('Rows')).toBeTruthy();
  expect(mockWithTiming).toHaveBeenCalledTimes(1);
  view.rerender(<FadeIn trigger={1} testID="fade"><Text>Rows</Text></FadeIn>);
  expect(mockWithTiming).toHaveBeenCalledTimes(1);
  // The animation (mocked to land at once) ends fully visible.
  expect(screen.getByTestId('fade')).toHaveStyle({ opacity: 1 });
  view.rerender(<FadeIn trigger={2} testID="fade"><Text>Rows</Text></FadeIn>);
  expect(mockWithTiming).toHaveBeenCalledTimes(2);
  view.rerender(<FadeIn trigger={2} testID="fade"><Text>Rows</Text></FadeIn>);
  expect(screen.getByTestId('fade')).toHaveStyle({ opacity: 1 });
});

it('does not animate under Reduce Motion', () => {
  mockReduce = true;
  const view = render(<FadeIn trigger={1} testID="fade"><Text>Rows</Text></FadeIn>);
  expect(screen.getByTestId('fade')).toHaveStyle({ opacity: 1 });
  view.rerender(<FadeIn trigger={2} testID="fade"><Text>Rows</Text></FadeIn>);
  expect(screen.getByText('Rows')).toBeTruthy();
  expect(screen.getByTestId('fade')).toHaveStyle({ opacity: 1 });
  expect(mockWithTiming).not.toHaveBeenCalled();
});
