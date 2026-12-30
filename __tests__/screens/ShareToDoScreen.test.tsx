/** KAN-646 — today's brushed tasks are in the day's list, never in the share list. */

import React from 'react';
import { render, screen, within } from '@testing-library/react-native';
import ShareToDoScreen from '../../src/screens/ShareToDoScreen';
import { COPY } from '../../src/constants/copy';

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
  ensureCurrentDay: jest.fn().mockResolvedValue({
    tasks: [
      { id: 'a', title: 'Get cash', category: 'errands', done: false },
      { id: 'f', title: 'Buy stamps', done: false },
      { id: 'b', title: 'Buy bread', category: 'errands', done: true },
      { id: 'c', title: 'Return the drill', category: 'errands', done: false, sharedWith: { uid: 'u1', username: 'rui', state: 'waiting' } },
      { id: 'd', title: 'Pick up the cake', category: 'errands', done: false, sharedFrom: { uid: 'u1', username: 'rui', taskId: 'x' } },
      { id: 'e', title: 'Eva', category: 'personal', done: false, kind: 'birthday' },
    ],
  }),
}));

it('offers only open tasks that are with no friend and are no birthday (KAN-650)', async () => {
  render(<ShareToDoScreen />);

  expect(await screen.findByText('Get cash')).toBeTruthy();
  for (const title of ['Buy bread', 'Return the drill', 'Pick up the cake', 'Eva']) {
    expect(screen.queryByText(title)).toBeNull();
  }
});

it('offers a task without a category, with no label under it (KAN-705)', async () => {
  render(<ShareToDoScreen />);

  const row = await screen.findByLabelText(COPY.shareToDo.shareA11y('Buy stamps'));
  expect(within(row).queryAllByText(/./).map(text => text.props.children)).toEqual(['Buy stamps', '›']);
});
