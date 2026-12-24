/** KAN-646 — today's brushed tasks are in the day's list, never in the share list. */

import React from 'react';
import { render, screen } from '@testing-library/react-native';
import ShareToDoScreen from '../../src/screens/ShareToDoScreen';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
  useRoute: () => ({ params: {} }),
}));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'uid-1', displayName: 'Ana' } }),
}));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/AppIcon', () => ({ ChevronLeftIcon: () => null }));
jest.mock('../../src/components/FriendPickerSheet', () => () => null);
jest.mock('../../src/services/firestore', () => ({
  getUser: jest.fn().mockResolvedValue(null),
  ensureCurrentDay: jest.fn().mockResolvedValue({
    tasks: [
      { id: 'a', title: 'Get cash', category: 'errands', done: false },
      { id: 'b', title: 'Buy bread', category: 'errands', done: true },
    ],
  }),
}));

it('offers only the tasks still open', async () => {
  render(<ShareToDoScreen />);

  expect(await screen.findByText('Get cash')).toBeTruthy();
  expect(screen.queryByText('Buy bread')).toBeNull();
});
