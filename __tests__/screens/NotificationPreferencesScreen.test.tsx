/**
 * KAN-637 — "Nearby nudges" also decides whether Brush watches off screen, so
 * the switch has to reach the tracking at once, not on the next Today load.
 */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockUpdate = jest.fn();
const mockApply = jest.fn();

jest.mock('../../src/services/firestore', () => ({
  getUserPreferences: jest.fn().mockResolvedValue({ notif_nearby_enabled: true }),
  updateUserPreferences: (...args: unknown[]) => mockUpdate(...args),
}));
jest.mock('../../src/services/proximity', () => ({
  updateNotifNearbyEnabled: (on: boolean) => mockApply(on),
}));
jest.mock('../../src/services/notifications', () => ({
  scheduleEodReminder: jest.fn().mockResolvedValue(undefined),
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

import NotificationPreferencesScreen from '../../src/screens/NotificationPreferencesScreen';

async function turnNudgesOff() {
  await render(<NotificationPreferencesScreen />);
  // The first switch on the screen is Nearby nudges.
  const [nudges] = await screen.findAllByRole('switch');
  await act(async () => { fireEvent(nudges, 'valueChange', false); });
}

beforeEach(() => { jest.clearAllMocks(); });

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
