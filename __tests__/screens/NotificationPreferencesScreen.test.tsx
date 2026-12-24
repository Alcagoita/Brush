/**
 * KAN-637 — "Nearby nudges" also decides whether Brush watches off screen, so
 * the switch has to reach the tracking at once, not on the next Today load.
 */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockUpdate = jest.fn();
const mockApply = jest.fn();
const mockAllowed = jest.fn();
const mockTurnOn = jest.fn();
const mockOpenSettings = jest.fn();
let mockTell: (allowed: boolean) => void = () => {};
function mockUsePermission() {
  const [allowed, setAllowed] = require('react').useState(null);
  mockTell = setAllowed;
  return { allowed, refused: false };
}

jest.mock('../../src/services/firestore', () => ({
  getUserPreferences: jest.fn().mockResolvedValue({ notif_nearby_enabled: true }),
  updateUserPreferences: (...args: unknown[]) => mockUpdate(...args),
}));
jest.mock('../../src/services/proximity', () => ({
  updateNotifNearbyEnabled: (on: boolean) => mockApply(on),
  updateNotificationsAllowed: jest.fn(),
}));
jest.mock('../../src/services/notifications', () => ({
  scheduleEodReminder: jest.fn().mockResolvedValue(undefined),
  notificationsAllowed: async () => { mockTell(await mockAllowed()); },
  useNotificationPermission: () => mockUsePermission(),
  turnOnNotifications: () => mockTurnOn(),
  openNotificationSettings: () => mockOpenSettings(),
}));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'u1' } }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../src/theme', () => ({
  useTheme: () => ({ palette: require('../../src/theme/tokens').lightPalette, dark: false }),
}));

import { getUserPreferences } from '../../src/services/firestore';
import { COPY } from '../../src/constants/copy';
import NotificationPreferencesScreen from '../../src/screens/NotificationPreferencesScreen';

async function turnNudgesOff() {
  await render(<NotificationPreferencesScreen />);
  const nudges = await screen.findByLabelText(COPY.notificationPreferences.proximityLabel);
  await act(async () => { fireEvent(nudges, 'valueChange', false); });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAllowed.mockResolvedValue(true);
  mockOpenSettings.mockResolvedValue(undefined);
});

describe('Nearby nudges switch', () => {
  it('stops the watching at once, before the write has come back', async () => {
    mockUpdate.mockReturnValue(new Promise(() => {}));
    await turnNudgesOff();

    expect(mockApply).toHaveBeenCalledWith(false);
  });

  it('puts the watching back when the write fails', async () => {
    mockUpdate.mockRejectedValue(new Error('denied'));
    await turnNudgesOff();

    expect(mockApply.mock.calls).toEqual([[false], [true]]);
  });
});

describe('Allow notifications (KAN-656)', () => {
  const T = COPY.notificationPreferences;
  const isOn = (label: string) => screen.getByLabelText(label).props.accessibilityState.checked;
  const turn = async (label: string, on: boolean) => {
    await act(async () => { fireEvent(screen.getByLabelText(label), 'valueChange', on); });
  };
  const open = async () => {
    await render(<NotificationPreferencesScreen />);
    await screen.findByLabelText(T.allowedLabel);
  };

  it('is on, with no line under it, when the phone allows them', async () => {
    await open();
    expect(isOn(T.allowedLabel)).toBe(true);
    expect(isOn(T.proximityLabel)).toBe(true);
    expect(screen.queryByText(T.allowedOffSublabel)).toBeNull();
  });

  it('claims nothing is on while the phone does not allow them', async () => {
    mockAllowed.mockResolvedValue(false);
    await open();
    for (const label of [T.allowedLabel, T.proximityLabel, T.eodLabel, T.sharedTasksLabel]) {
      expect(isOn(label)).toBe(false);
    }
    expect(screen.getByText(T.allowedOffSublabel)).toBeTruthy();
  });

  it('turns on after a yes', async () => {
    mockAllowed.mockResolvedValue(false);
    await open();
    mockTurnOn.mockImplementation(async () => { mockTell(true); return true; });
    await turn(T.allowedLabel, true);
    expect(isOn(T.allowedLabel)).toBe(true);
    expect(isOn(T.proximityLabel)).toBe(true);
  });

  it('turning Nearby nudges on asks too, and stays off after a no', async () => {
    mockAllowed.mockResolvedValue(false);
    mockTurnOn.mockResolvedValue(false);
    mockUpdate.mockResolvedValue(undefined);
    await open();
    await turn(T.proximityLabel, true);
    expect(mockTurnOn).toHaveBeenCalledTimes(1);
    // Already saved as on: nothing to write, so nothing to undo if a write failed.
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockApply).not.toHaveBeenCalled();
    expect(isOn(T.proximityLabel)).toBe(false);
  });

  it('saves the choice when it was off, and asks', async () => {
    mockAllowed.mockResolvedValue(false);
    mockTurnOn.mockResolvedValue(false);
    mockUpdate.mockResolvedValue(undefined);
    (getUserPreferences as jest.Mock).mockResolvedValueOnce({ notif_nearby_enabled: false });
    await open();
    await turn(T.proximityLabel, true);
    expect(mockTurnOn).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledWith('u1', { notif_nearby_enabled: true });
  });

  it('opens the phone settings to turn them off', async () => {
    await open();
    await turn(T.allowedLabel, false);
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
    expect(isOn(T.allowedLabel)).toBe(true);
  });
});
