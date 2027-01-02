/**
 * OnboardingScreen — KAN-641: the practice run. Each screen leads to the next,
 * nothing in it is saved, and both endings close it.
 */

import React from 'react';
import { AccessibilityInfo, BackHandler, I18nManager } from 'react-native';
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
jest.mock('../../src/components/AppIcon', () => ({ PoiIcon: () => null, ChevronRightIcon: () => null, WalkerIcon: () => null }));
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
  describe('Android Back', () => {
    let back: (() => boolean | null | undefined) | undefined;

    beforeEach(() => {
      jest.spyOn(BackHandler, 'addEventListener').mockImplementation((event, handler) => {
        expect(event).toBe('hardwareBackPress');
        back = handler;
        return { remove: () => { back = undefined; } };
      });
    });

    afterEach(() => {
      jest.mocked(BackHandler.addEventListener).mockRestore();
    });

    function pressBack() {
      act(() => { expect(back?.()).toBe(true); });
    }

    it('leaves the first screen to Android and goes back one screen at a time', async () => {
      await open();
      expect(back).toBeUndefined();
      fireEvent.press(screen.getByText(C().letsBegin));
      fireEvent.press(screen.getByText(C().picks.atm.task));
      fireEvent.press(screen.getByText(C().walk));
      walkEnds();
      fireEvent.press(screen.getByTestId('practice-circle'));
      wait(1300);
      expect(screen.getByText(C().doneTitle)).toBeTruthy();

      pressBack();
      expect(screen.getByText(C().picks.atm.near)).toBeTruthy();
      expect(screen.getByTestId('practice-circle')).toBeEnabled();
      pressBack();
      expect(screen.getByText(C().walk)).toBeTruthy();
      pressBack();
      expect(screen.getByText(C().pickTitle)).toBeTruthy();
      pressBack();
      expect(screen.getByText(C().letsBegin)).toBeTruthy();
      expect(back).toBeUndefined();
      expect(onComplete).not.toHaveBeenCalled();
      expect(mockUpsertUser).not.toHaveBeenCalled();
    });

    it('cancels pending transitions and releases Back when onboarding closes', async () => {
      await toNear();
      fireEvent.press(screen.getByTestId('practice-circle'));
      pressBack();
      wait(1500);
      fireEvent.press(screen.getByText(C().walk));
      wait(170);
      pressBack();
      walkEnds();
      expect(screen.getByText(C().pickTitle)).toBeTruthy();
      fireEvent.press(screen.getByText(C().picks.cafe.task));
      expect(screen.getByText(C().walk)).toBeTruthy();
      screen.unmount();
      expect(back).toBeUndefined();
    });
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

  it.each([
    { rtl: false, travel: 58 },
    { rtl: true, travel: -58 },
  ])('moves toward the place even when both labels wrap (RTL: $rtl)', async ({ rtl, travel }) => {
    const original = I18nManager.isRTL;
    I18nManager.isRTL = rtl;
    try {
      await open();
      fireEvent.press(screen.getByText(C().letsBegin));
      fireEvent.press(screen.getByText(C().picks.supermarket.task));
      const walker = screen.getByTestId('walker');
      const place = screen.getByTestId('walk-place');
      expect(walker).toHaveStyle({ maxWidth: '35%' });
      expect(place).toHaveStyle({ maxWidth: '40%' });

      // Simulate both labels at their maximum widths on a 280-point street.
      const layout = (width: number) => ({ nativeEvent: { layout: { width } } });
      fireEvent(screen.getByTestId('walk-street'), 'layout', layout(280));
      fireEvent(walker, 'layout', layout(98));
      fireEvent(place, 'layout', layout(112));
      fireEvent.press(screen.getByText(C().walk));
      wait(3000);
      expect(walker).toHaveStyle({ transform: [{ translateX: travel }] });
    } finally {
      I18nManager.isRTL = original;
    }
  });

  it('says who is walking, walks, and arrives by itself', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await open();
    fireEvent.press(screen.getByText(C().letsBegin));
    fireEvent.press(screen.getByText(C().picks.atm.task));
    expect(screen.getByText(C().waitingTitle)).toBeTruthy();
    expect(screen.getByText(C().you)).toBeTruthy();
    expect(screen.getByLabelText(C().walkSceneA11y(COPY.poiCatalog.atm!))).toBeTruthy();
    // The street goes past the place: nothing counts down to it.
    expect(screen.queryByText(/\d m$/)).toBeNull();

    fireEvent.press(screen.getByText(C().walk));
    expect(announce).toHaveBeenLastCalledWith(C().walkingA11y);
    expect(screen.queryByText(C().walk)).toBeNull();
    wait(3000);
    expect(screen.getByText(C().waitingTitle)).toBeTruthy();
    wait(700);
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

  it('shows the task only after the walk, so there is one thing to do', async () => {
    await open();
    fireEvent.press(screen.getByText(C().letsBegin));
    fireEvent.press(screen.getByText(C().picks.cafe.task));
    expect(screen.queryByTestId('practice-circle', { includeHiddenElements: true })).toBeNull();
    fireEvent.press(screen.getByText(C().walk));
    expect(screen.queryByTestId('practice-circle', { includeHiddenElements: true })).toBeNull();
    walkEnds();
    expect(screen.getByTestId('practice-circle')).toBeEnabled();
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
    expect(mockAddTask).not.toHaveBeenCalled();
    expect(mockSetTaskDone).not.toHaveBeenCalled();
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
