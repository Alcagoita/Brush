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
}));

import FadeIn from '../../../src/components/day/FadeIn';

beforeEach(() => { mockWithTiming.mockClear(); });

it('fades in when it mounts, and again only for a new answer', () => {
  mockReduce = false;
  const view = render(<FadeIn trigger={1}><Text>Rows</Text></FadeIn>);
  expect(screen.getByText('Rows')).toBeTruthy();
  expect(mockWithTiming).toHaveBeenCalledTimes(1);
  view.rerender(<FadeIn trigger={1}><Text>Rows</Text></FadeIn>);
  expect(mockWithTiming).toHaveBeenCalledTimes(1);
  view.rerender(<FadeIn trigger={2}><Text>Rows</Text></FadeIn>);
  expect(mockWithTiming).toHaveBeenCalledTimes(2);
});

it('does not animate under Reduce Motion', () => {
  mockReduce = true;
  const view = render(<FadeIn trigger={1}><Text>Rows</Text></FadeIn>);
  view.rerender(<FadeIn trigger={2}><Text>Rows</Text></FadeIn>);
  expect(screen.getByText('Rows')).toBeTruthy();
  expect(mockWithTiming).not.toHaveBeenCalled();
});
