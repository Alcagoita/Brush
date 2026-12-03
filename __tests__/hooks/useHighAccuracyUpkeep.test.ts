/**
 * KAN-521 — when the battery turns low with the window open, ask once.
 */
import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

const mockLow = jest.fn();
let mockPowerChange: () => void = () => {};
jest.mock('../../src/services/battery', () => ({
  isBatteryLow: () => mockLow(),
  onPowerChange: (listener: () => void) => { mockPowerChange = listener; return jest.fn(); },
  subscribeBatterySaver: () => jest.fn(),
}));
let mockUntil: number | null = 1_000;
let mockAnswered = false;
const mockClose = jest.fn();
const mockCheck = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/highAccuracy', () => ({
  useHighAccuracyUntil: () => mockUntil,
  getHighAccuracyUntil: () => mockUntil,
  isBatteryAnswered: () => mockAnswered,
  markBatteryAnswered: () => { mockAnswered = true; },
  closeHighAccuracyWindow: (...args: unknown[]) => mockClose(...args),
  checkHighAccuracyOnForeground: () => mockCheck(),
}));

import { useHighAccuracyUpkeep } from '../../src/hooks/useHighAccuracyUpkeep';

const mockDialog = jest.fn();
const alert = mockDialog;
jest.mock('../../src/services/dialog', () => ({ showDialog: (...args: unknown[]) => mockDialog(...args) }));
const flush = () => act(async () => { for (let i = 0; i < 5; i++) { await Promise.resolve(); } });

beforeEach(() => {
  jest.clearAllMocks();
  mockUntil = 1_000;
  mockAnswered = false;
  mockLow.mockResolvedValue(false);
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
});

it('asks whether to keep it on when the battery turns low, only once', async () => {
  renderHook(() => useHighAccuracyUpkeep('uid-1'));
  await flush();
  expect(alert).not.toHaveBeenCalled();

  mockLow.mockResolvedValue(true);
  act(() => { mockPowerChange(); });
  await flush();
  act(() => { mockPowerChange(); });
  await flush();

  expect(alert).toHaveBeenCalledTimes(1);
  const buttons = alert.mock.calls[0][0].actions as { label: string; onPress?: () => void }[];
  expect(buttons.map(b => b.label)).toEqual(['Turn it off', 'Keep it on']);
  act(() => { buttons[0].onPress?.(); });
  expect(mockClose).toHaveBeenCalledWith('uid-1');
});

it('leaves it unanswered when the app left the screen during the battery read', async () => {
  renderHook(() => useHighAccuracyUpkeep('uid-1'));
  await flush();
  mockLow.mockImplementation(async () => {
    Object.defineProperty(AppState, 'currentState', { value: 'background', configurable: true });
    return true;
  });
  act(() => { mockPowerChange(); });
  await flush();
  expect(alert).not.toHaveBeenCalled();
  expect(mockAnswered).toBe(false);

  // Back on screen: asked then.
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  mockLow.mockResolvedValue(true);
  act(() => { mockPowerChange(); });
  await flush();
  expect(alert).toHaveBeenCalledTimes(1);
});

it('does not ask when the user was already warned', async () => {
  mockAnswered = true;
  mockLow.mockResolvedValue(true);
  renderHook(() => useHighAccuracyUpkeep('uid-1'));
  await flush();
  expect(alert).not.toHaveBeenCalled();
});

it('asks nothing, and watches nothing, with no window open', async () => {
  mockUntil = null;
  mockLow.mockResolvedValue(true);
  renderHook(() => useHighAccuracyUpkeep('uid-1'));
  await flush();
  expect(mockLow).not.toHaveBeenCalled();
});

it('checks the window on return to the app', async () => {
  const add = jest.spyOn(AppState, 'addEventListener');
  renderHook(() => useHighAccuracyUpkeep('uid-1'));
  const listener = add.mock.calls.at(-1)?.[1] as (state: string) => void;
  await act(async () => { listener('active'); });
  expect(mockCheck).toHaveBeenCalled();
});
