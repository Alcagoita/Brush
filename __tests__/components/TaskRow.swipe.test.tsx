/**
 * KAN-640 — swiping across a task brushes it, exactly as the circle does.
 *
 * Which drags reach the row (sideways, not a scroll) is decided by the native
 * gesture; here its limits are checked, and everything after it has started.
 */

import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import TaskRow from '../../src/components/TaskRow';
import { logTap } from '../../src/services/analytics';
import type { Task } from '../../src/types';

jest.mock('../../src/theme', () => ({
  useTheme: () => ({ palette: new Proxy({}, { get: () => '#111111' }), language: 'en' }),
}));

// Shared values that survive a render, and animations that wait to be ended, so
// the paint can be looked at mid-way.
const mockEndings: Array<() => void> = [];
const mockTimings: number[] = [];
let mockWrites = 0;
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const Reanimated = require('react-native-reanimated/mock');
  return {
    ...Reanimated,
    useSharedValue: (initial: unknown) => {
      const ref = useRef(null);
      if (!ref.current) {
        let held = initial;
        ref.current = { get value() { return held; }, set value(next) { mockWrites += 1; held = next; } };
      }
      return ref.current;
    },
    withTiming: (to: number, _config: unknown, ended?: (finished: boolean) => void) => {
      mockTimings.push(to);
      if (ended) { mockEndings.push(() => ended(true)); }
      return to;
    },
  };
});

jest.mock('../../src/components/PoiChip', () => () => null);
jest.mock('../../src/services/takeMeThere', () => ({
  openTakeMeThereMaps: jest.fn(),
  getPlacePillA11yLabel: () => 'Far',
}));
jest.mock('../../src/services/analytics', () => ({ logTap: jest.fn() }));
jest.mock('../../src/components/TitleBristles', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: () => <View testID="stroke" /> };
});
jest.mock('../../src/components/BrushCircle', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: ({ done }: { done: boolean }) => <View testID={done ? 'circle-done' : 'circle-open'} /> };
});
jest.mock('../../src/components/BrushWash', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: ({ width, height }: { width: number; height: number }) => <View testID="wash" accessibilityLabel={`${width}x${height}`} /> };
});

const TASK = { id: 't1', title: 'Buy milk', category: 'errands', done: false } as unknown as Task;
const ROW = 300;
const BODY_LEFT = 34;

const onToggle = jest.fn();
const onPress = jest.fn();

function show(task: Task = TASK) {
  const view = render(<TaskRow task={task} onToggle={onToggle} onPress={onPress} />);
  const layout = (x: number, width: number) => ({ nativeEvent: { layout: { x, y: 0, width, height: 40 } } });
  const body = screen.getByLabelText(task.done ? 'Buy milk' : 'Change Buy milk');
  // The row's own layout: the first host view that holds the circle and the body.
  fireEvent(screen.getByRole('checkbox').parent!.parent!, 'layout', layout(0, ROW));
  fireEvent(body, 'layout', layout(BODY_LEFT, ROW - BODY_LEFT));
  fireEvent(screen.getByText('Buy milk'), 'layout', layout(0, 100));
  return view;
}

/** Touch at `from`, drag sideways by `by`, then let go (or have the touch taken away). */
function swipe(by: number, end: State = State.END, from = 20) {
  act(() => {
    fireGestureHandler(getByGestureTestId('brush-swipe-t1'), [
      { state: State.BEGAN, x: from },
      { state: State.ACTIVE, x: from + Math.min(by, 17) },
      { state: State.ACTIVE, x: from + by },
      { state: end, x: from + by },
    ]);
  });
}

const paintEnds = () => act(() => { mockEndings.splice(0).forEach(end => end()); });

beforeEach(() => {
  jest.clearAllMocks();
  mockEndings.length = 0;
  mockTimings.length = 0;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

describe('TaskRow — swipe to brush (KAN-640)', () => {
  it('brushes once when let go past 40% of the row, and logs it once', () => {
    show();
    swipe(ROW * 0.4);
    expect(onToggle.mock.calls).toEqual([['t1', true]]);
    expect((logTap as jest.Mock).mock.calls).toEqual([['task_complete', { category: 'errands' }]]);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('does nothing when let go sooner, and takes the paint back', () => {
    show();
    swipe(ROW * 0.39);
    expect(screen.queryByTestId('wash')).not.toBeNull();
    expect(mockTimings.every(to => to === 0)).toBe(true);
    paintEnds();
    expect(screen.queryByTestId('wash')).toBeNull();
    expect(screen.queryByTestId('stroke')).toBeNull();
    expect(onToggle).not.toHaveBeenCalled();
    expect(logTap).not.toHaveBeenCalled();
  });

  it('counts how far the finger went, not where on the row it is', () => {
    show();
    swipe(ROW * 0.2, State.END, 220);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('does not brush when the system takes the touch away', () => {
    show();
    swipe(ROW * 0.8, State.CANCELLED);
    paintEnds();
    expect(onToggle).not.toHaveBeenCalled();
    expect(screen.queryByTestId('wash')).toBeNull();
  });

  it('leaves up and down to the list, and starts only to the right', () => {
    show();
    const { config } = getByGestureTestId('brush-swipe-t1') as unknown as { config: Record<string, number> };
    expect(config.activeOffsetXEnd).toBeGreaterThan(config.failOffsetYEnd);
    expect(config.failOffsetYStart).toBe(-config.failOffsetYEnd);
    expect(config.failOffsetXStart).toBeLessThan(0);
    expect(config.activeOffsetXStart).toBeUndefined();
  });

  it('ends the swipe when a second finger comes down', () => {
    show();
    const { config } = getByGestureTestId('brush-swipe-t1') as unknown as { config: Record<string, number> };
    expect(config.maxPointers).toBe(1);
  });

  it('paint that has gone back is not written again, so a new swipe keeps its own', () => {
    show();
    swipe(ROW * 0.2);
    const before = mockWrites;
    paintEnds();
    expect(mockWrites).toBe(before);
  });

  it('a late answer about reduced motion does not play the wash over a later swipe', async () => {
    let answer: (reduced: boolean) => void = () => {};
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(new Promise(resolve => { answer = resolve; }));
    const view = show();
    const to = (done: boolean) => act(async () => {
      view.rerender(<TaskRow task={{ ...TASK, done }} onToggle={onToggle} onPress={onPress} />);
    });
    await to(true);
    await to(false);
    swipe(ROW * 0.5);
    await to(true);
    const before = mockTimings.length;
    await act(async () => { answer(false); });
    expect(mockTimings).toHaveLength(before);
  });

  it('is off on a brushed task; the circle still undoes it', () => {
    show({ ...TASK, done: true });
    expect((getByGestureTestId('brush-swipe-t1') as unknown as { config: { enabled: boolean } }).config.enabled).toBe(false);
    swipe(ROW * 0.8);
    expect(onToggle).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledWith('t1', false);
  });

  it('goes on from the finger: the paint does not play again once the task is done', async () => {
    const view = show();
    swipe(ROW * 0.5);
    const started = mockTimings.filter(to => to === 1).length;
    await act(async () => {
      view.rerender(<TaskRow task={{ ...TASK, done: true }} onToggle={onToggle} onPress={onPress} />);
    });
    expect(mockTimings.filter(to => to === 1)).toHaveLength(started);
    expect(screen.getByTestId('circle-done')).toBeTruthy();
    expect(AccessibilityInfo.isReduceMotionEnabled).not.toHaveBeenCalled();
    paintEnds();
    expect(screen.queryByTestId('wash')).toBeNull();
    expect(screen.queryByTestId('stroke')).not.toBeNull();
  });

  it('leaves no paint when the save fails, and can be swiped again', async () => {
    const view = show();
    swipe(ROW * 0.5);
    const to = (done: boolean) => act(async () => {
      view.rerender(<TaskRow task={{ ...TASK, done }} onToggle={onToggle} onPress={onPress} />);
    });
    await to(true);
    await to(false);
    expect(screen.queryByTestId('wash')).toBeNull();
    expect(screen.queryByTestId('stroke')).toBeNull();
    swipe(ROW * 0.5);
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it('paints the row at its measured size', () => {
    show();
    swipe(ROW * 0.2);
    expect(screen.getByTestId('wash').props.accessibilityLabel).toBe(`${ROW}x40`);
  });

  it('puts the row back when the brush was not taken at all', () => {
    show();
    swipe(ROW * 0.5);
    paintEnds();
    expect(screen.queryByTestId('wash')).toBeNull();
    expect(screen.queryByTestId('stroke')).toBeNull();
  });

  it('a tap still opens the task, and the circle still brushes it', () => {
    show();
    fireEvent.press(screen.getByLabelText('Change Buy milk'));
    expect(onPress).toHaveBeenCalledWith(TASK);
    expect(screen.getByTestId('circle-open')).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledWith('t1', true);
  });
});
