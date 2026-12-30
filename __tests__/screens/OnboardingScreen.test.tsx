/**
 * OnboardingScreen — KAN-641: the practice run. Each screen leads to the next,
 * nothing in it is saved, and both endings close it.
 */

import React from 'react';
import { AccessibilityInfo, BackHandler } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const Reanimated = require('react-native-reanimated/mock');
  return {
    ...Reanimated,
    // Kept across renders, as the real ones are.
    useSharedValue: (initial: unknown) => useRef({ value: initial }).current,
  };
});
jest.mock('../../src/theme', () => ({
  useTheme: () => ({ palette: jest.requireActual('../../src/theme/tokens').lightPalette, language: 'en' }),
}));
jest.mock('../../src/components/AppIcon', () => ({ PoiIcon: () => null, ChevronRightIcon: () => null }));
jest.mock('../../src/components/TitleBristles', () => () => null);
jest.mock('../../src/components/BrushWash', () => () => null);

const mockAddTask = jest.fn();
const mockSetTaskDone = jest.fn();
const mockUpsertUser = jest.fn();
jest.mock('../../src/services/firestore', () => ({
  addTask:     (...args: unknown[]) => mockAddTask(...args),
  setTaskDone: (...args: unknown[]) => mockSetTaskDone(...args),
  upsertUser:  (...args: unknown[]) => mockUpsertUser(...args),
}));
const mockLogTap = jest.fn();
jest.mock('../../src/services/analytics', () => ({ logTap: (...args: unknown[]) => mockLogTap(...args) }));
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

import * as Location from 'expo-location';
import OnboardingScreen from '../../src/screens/OnboardingScreen';
import { COPY, setCopyLanguage } from '../../src/constants/copy';
import { useNewTaskSheetStore } from '../../src/store/newTaskSheetStore';

const C = () => COPY.onboarding;
const onComplete = jest.fn();
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
/** Timers that start other timers need their turns: step through the walk. */
const walkEnds = () => { for (let i = 0; i < 20; i++) { wait(200); } };

async function open() {
  render(<OnboardingScreen uid="u1" onComplete={onComplete} />);
  await act(async () => {});
}
async function toNear(pick: keyof typeof COPY.onboarding.picks = 'supermarket') {
  await open();
  fireEvent.press(screen.getByText(C().letsBegin));
  fireEvent.press(screen.getByText(C().picks[pick].task));
  fireEvent.press(screen.getByText(C().walk));
  walkEnds();
}
async function toDone() {
  await toNear();
  fireEvent.press(screen.getByTestId('practice-circle'));
  wait(1300);
}
async function swipe(by: number) {
  // The gesture takes its new settings in a microtask.
  await act(async () => {});
  fireEvent(screen.getByTestId('practice-circle').parent!.parent!, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 60 } } });
  act(() => {
    fireGestureHandler(getByGestureTestId('practice-swipe'), [
      { state: State.BEGAN, x: 10 },
      { state: State.ACTIVE, x: 27 },
      { state: State.ACTIVE, x: 10 + by },
      { state: State.END, x: 10 + by },
    ]);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockUpsertUser.mockResolvedValue(undefined);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  useNewTaskSheetStore.setState({ visible: false });
});
afterEach(() => {
  jest.useRealTimers();
  setCopyLanguage('en');
});

describe('OnboardingScreen — the way through', () => {
  it('consumes Android Back throughout onboarding and releases it on unmount', async () => {
    const remove = jest.fn();
    const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove });
    try {
      await open();
      expect(listen).toHaveBeenCalledWith('hardwareBackPress', expect.any(Function));
      const back = listen.mock.calls[0][1];
      expect(back()).toBe(true);
      fireEvent.press(screen.getByText(C().letsBegin));
      expect(back()).toBe(true);
      expect(screen.getByText(C().pickTitle)).toBeTruthy();
      expect(onComplete).not.toHaveBeenCalled();
      expect(mockUpsertUser).not.toHaveBeenCalled();
      expect(remove).not.toHaveBeenCalled();
      screen.unmount();
      expect(remove).toHaveBeenCalledTimes(1);
    } finally {
      listen.mockRestore();
    }
  });

  it('starts with what the app does, and that nothing is saved', async () => {
    await open();
    expect(screen.getByRole('header').props.children).toBe(C().welcomeTitle);
    expect(screen.getByText(C().nothingSaved)).toBeTruthy();
  });

  it('offers four things to pick', async () => {
    await open();
    fireEvent.press(screen.getByText(C().letsBegin));
    expect(screen.getByText(C().pickTitle)).toBeTruthy();
    for (const { task, place } of Object.values(C().picks)) {
      expect(screen.getByLabelText(`${task}, ${place}`)).toBeTruthy();
    }
  });

  it('puts the pick on the list, walks 600 m to 40 m, and arrives by itself', async () => {
    await open();
    fireEvent.press(screen.getByText(C().letsBegin));
    fireEvent.press(screen.getByText(C().picks.atm.task));
    expect(screen.getByText(C().waitingTitle)).toBeTruthy();
    expect(screen.getByText('600 m')).toBeTruthy();

    fireEvent.press(screen.getByText(C().walk));
    expect(screen.queryByText(C().walk)).toBeNull();
    wait(170);
    expect(screen.getByText('560 m')).toBeTruthy();
    walkEnds();
    expect(screen.getByText(C().picks.atm.near)).toBeTruthy();
    expect(screen.getByText(/ · 40 m$/)).toBeTruthy();
  });

  it.each(['en', 'pt-PT'] as const)('says the whole sentence of each pick (%s)', async language => {
    setCopyLanguage(language);
    for (const pick of Object.keys(C().picks) as Array<keyof typeof COPY.onboarding.picks>) {
      await toNear(pick);
      expect(screen.getByText(C().picks[pick].near)).toBeTruthy();
      screen.unmount();
    }
  });

  it('brushes with a tap on the circle, and ends after the paint', async () => {
    await toNear();
    expect(screen.getByText(C().swipeHint)).toBeTruthy();
    fireEvent.press(screen.getByLabelText(COPY.taskRow.brushAway(C().picks.supermarket.task)));
    expect(screen.queryByText(C().doneTitle)).toBeNull();
    wait(1300);
    expect(screen.getByText(C().doneTitle)).toBeTruthy();
    expect(screen.getByText(C().onlyPractice)).toBeTruthy();
  });

  it('brushes with a swipe across the task', async () => {
    await toNear();
    await swipe(200);
    wait(1300);
    expect(screen.getByText(C().doneTitle)).toBeTruthy();
  });

  it('stays where it is after a short swipe', async () => {
    await toNear();
    await swipe(60);
    wait(3000);
    expect(screen.queryByText(C().doneTitle)).toBeNull();
    expect(screen.getByText(C().swipeHint)).toBeTruthy();
  });

  it('cannot be brushed before the walk', async () => {
    await open();
    fireEvent.press(screen.getByText(C().letsBegin));
    fireEvent.press(screen.getByText(C().picks.cafe.task));
    fireEvent.press(screen.getByTestId('practice-circle', { includeHiddenElements: true }));
    await swipe(200);
    wait(3000);
    expect(screen.getByText(C().waitingTitle)).toBeTruthy();
  });

  it('shows a fingertip crossing the task, and nothing moving with reduced motion', async () => {
    await toNear();
    expect(screen.getByTestId('practice-fingertip')).toBeTruthy();
    screen.unmount();

    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await open();
    fireEvent.press(screen.getByText(C().letsBegin));
    fireEvent.press(screen.getByText(C().picks.supermarket.task));
    fireEvent.press(screen.getByText(C().walk));
    // Straight there: no walk to wait for.
    expect(screen.getByText(C().picks.supermarket.near)).toBeTruthy();
    expect(screen.queryByTestId('practice-fingertip')).toBeNull();
  });
});

describe('OnboardingScreen — the end', () => {
  it('"Later" closes it with no sheet', async () => {
    await toDone();
    fireEvent.press(screen.getByText(C().later));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(useNewTaskSheetStore.getState().visible).toBe(false);
    expect(mockUpsertUser.mock.calls).toEqual([['u1', { onboardingDone: true }]]);
  });

  it('"Add something you need" leaves the add sheet open for Today', async () => {
    await toDone();
    fireEvent.press(screen.getByText(C().addSomething));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(useNewTaskSheetStore.getState().visible).toBe(true);
    expect(mockUpsertUser.mock.calls).toEqual([['u1', { onboardingDone: true }]]);
  });

  it('never waits for the server, and a failed save does not hold the user (KAN-582)', async () => {
    mockUpsertUser.mockRejectedValue(new Error('offline'));
    await toDone();
    fireEvent.press(screen.getByText(C().later));
    expect(onComplete).toHaveBeenCalledTimes(1);
    await act(async () => {});
  });

  it('saves nothing before the end, and never a task, a log or a position', async () => {
    await toDone();
    expect(mockUpsertUser).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText(C().later));
    expect(mockAddTask).not.toHaveBeenCalled();
    expect(mockSetTaskDone).not.toHaveBeenCalled();
    expect(mockLogTap).not.toHaveBeenCalled();
    expect(Location.getForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
  });
});
