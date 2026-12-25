/** KAN-87 / KAN-650 — Notifications: invites and tasks, each until it is answered. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'me' } }) }));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/AppIcon', () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? (t as never)[k] : () => null) }));
jest.mock('../../src/components/Avatar', () => () => null);
const mockToast = jest.fn();
jest.mock('../../src/store/toastStore', () => ({ useToastStore: { getState: () => ({ showToast: mockToast }) } }));
let mockNext: (requests: unknown[]) => void = () => {};
const mockStop = jest.fn();
const mockAnswerInvite = jest.fn();
const mockAnswerTask = jest.fn();
jest.mock('../../src/services/friends', () => ({
  subscribeToRequests: (_: string, next: (requests: unknown[]) => void) => { mockNext = next; return mockStop; },
  answerInvite: (...a: unknown[]) => mockAnswerInvite(...a.slice(0, 2)),
  answerTask: (...a: unknown[]) => mockAnswerTask(...a.slice(0, 3)),
  friendsErrorMessage: () => 'failed',
}));

import SharedTaskInboxScreen from '../../src/screens/SharedTaskInboxScreen';
import { COPY } from '../../src/constants/copy';

const createdAt = { toDate: () => new Date(), toMillis: () => Date.now() };
const invite = { id: 'invite_u1', type: 'invite', from: 'u1', username: 'ana', photoURL: null, createdAt };
const task = {
  id: 'task_u2_t1', type: 'task', from: 'u2', username: 'rui', photoURL: null, taskId: 't1', createdAt,
  task: { title: 'Buy bread', category: 'abc123' }, categoryName: 'Weekend',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAnswerInvite.mockResolvedValue({});
  mockAnswerTask.mockResolvedValue({});
});

const show = (...requests: unknown[]) => { render(<SharedTaskInboxScreen />); act(() => mockNext(requests)); };

it('says nothing is waiting only once it knows', () => {
  render(<SharedTaskInboxScreen />);
  expect(screen.queryByText(COPY.emptyState.inboxNoShared)).toBeNull();
  act(() => mockNext([]));
  expect(screen.getByText(COPY.emptyState.inboxNoShared)).toBeTruthy();
});

it('answers an invite', async () => {
  let answered = (_: unknown) => {};
  mockAnswerInvite.mockReturnValueOnce(new Promise(resolve => { answered = resolve; }));
  show(invite);
  const accept = screen.getByLabelText(COPY.friends.acceptInviteA11y('@ana'));
  await act(async () => { fireEvent.press(accept); });
  expect(mockAnswerInvite).toHaveBeenCalledWith('u1', true);
  expect(accept).toBeDisabled();
  expect(screen.getByLabelText(COPY.friends.declineInviteA11y('@ana'))).toBeDisabled();
  await act(async () => { answered({}); });
  act(() => mockNext([]));
  expect(screen.queryByText(/@ana/)).toBeNull();
});

it('shows a task with the name of the sender\'s own category, and declines it', async () => {
  show(task);
  expect(screen.getByText('Buy bread')).toBeTruthy();
  expect(screen.getByText('Weekend')).toBeTruthy();
  expect(screen.queryByText('abc123')).toBeNull();
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.sharedTaskInbox.declineTaskA11y)); });
  expect(mockAnswerTask).toHaveBeenCalledWith('u2', 't1', false);
});

it('says so when the task was already gone', async () => {
  mockAnswerTask.mockResolvedValue({ gone: true });
  show(task);
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.sharedTaskInbox.acceptTaskA11y)); });
  expect(mockToast).toHaveBeenCalledWith(COPY.friends.requestGone);
  expect(screen.getByLabelText(COPY.sharedTaskInbox.acceptTaskA11y)).toBeEnabled();
});

it('a failed answer says so and can be given again', async () => {
  mockAnswerInvite.mockRejectedValueOnce(new Error('down'));
  show(invite);
  const accept = () => screen.getByLabelText(COPY.friends.acceptInviteA11y('@ana'));
  await act(async () => { fireEvent.press(accept()); });
  expect(mockToast).toHaveBeenCalledWith('failed');
  await act(async () => { fireEvent.press(accept()); });
  expect(mockAnswerInvite).toHaveBeenCalledTimes(2);
});

it('stops listening when it closes', () => {
  show(invite);
  screen.unmount();
  expect(mockStop).toHaveBeenCalled();
});
