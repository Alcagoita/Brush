/**
 * Unit tests for CompareAchievementsScreen (KAN-105).
 *
 * Covers:
 *   - Loading spinner shown while data fetches
 *   - Comparison table renders once data is available
 *   - Leading value highlighted in accent colour
 *   - Error state shown when fetch fails
 */

import React from 'react';
import { render, waitFor } from '@testing-library/react-native';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockSummary = jest.fn();
const mockProfile = jest.fn();
jest.mock('../../src/services/firestore', () => ({ getUserPointsSummary: (uid: string) => mockSummary(uid) }));
jest.mock('../../src/services/friends', () => ({ getProfile: (who: unknown) => mockProfile(who) }));

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'me-uid' } }),
}));

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
  useRoute: () => ({
    params: { friendUid: 'friend-uid', friendUsername: 'bob' },
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg: '#fff', surface: '#f6f5f1', surface2: '#efeeea', text: '#1a1a18',
      muted: '#8a8a85', faint: '#bdbdb7', accent: '#e8a86a', line: 'rgba(20,20,18,0.08)',
      nearTint2: '#f9ede0', nearBorder: '#e8c9a0', nearText: '#7a4a20',
    },
  }),
}));

jest.mock('../../src/components/AppIcon', () => ({
  ChevronLeftIcon: () => null,
}));

import CompareAchievementsScreen from '../../src/screens/CompareAchievementsScreen';

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('CompareAchievementsScreen', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('shows no rows while data is in flight', () => {
    mockSummary.mockReturnValue(new Promise(() => {}));
    mockProfile.mockReturnValue(new Promise(() => {}));
    const { queryByText } = render(<CompareAchievementsScreen />);
    expect(queryByText('Total points')).toBeNull();
  });

  it('compares points and the achievements the app still gives, and no streak (KAN-650)', async () => {
    mockSummary.mockResolvedValue({
      totalPoints: 100, currentStreak: 7,
      achievements: { first_task: { earnCount: 1 }, first_brush: { earnCount: 2 }, early_bird: { earnCount: 1 } },
    });
    mockProfile.mockResolvedValue({ totalPoints: 60, achievements: [{ type: 'first_task', earnedAt: 1 }] });
    const { getByText, queryByText } = render(<CompareAchievementsScreen />);
    await waitFor(() => { expect(getByText('100')).toBeTruthy(); });
    expect(getByText('60')).toBeTruthy();
    expect(getByText('2')).toBeTruthy();
    expect(getByText('1')).toBeTruthy();
    expect(queryByText('7')).toBeNull();
    expect(mockSummary).toHaveBeenCalledWith('me-uid');
    expect(mockProfile).toHaveBeenCalledWith({ uid: 'friend-uid' });
  });

  it('shows an error message when the fetch fails', async () => {
    mockSummary.mockResolvedValue({ totalPoints: 0, currentStreak: 0, achievements: {} });
    mockProfile.mockRejectedValue(new Error('network error'));
    const { getByText } = render(<CompareAchievementsScreen />);
    await waitFor(() => { expect(getByText(/Could not load comparison/i)).toBeTruthy(); });
  });
});
