/** KAN-650 — a task goes to one friend. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'me' } }) }));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/AppIcon', () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? (t as never)[k] : () => null) }));
jest.mock('../../src/components/Avatar', () => () => null);
const mockToast = jest.fn();
jest.mock('../../src/store/toastStore', () => ({ useToastStore: { getState: () => ({ showToast: mockToast }) } }));
const mockFriends = jest.fn();
const mockSend = jest.fn();
jest.mock('../../src/services/friends', () => ({
  getFriends: () => mockFriends(),
  sendTask: (uid: string, taskId: string) => mockSend(uid, taskId),
  friendsErrorMessage: (_: unknown, otherwise: string) => otherwise,
}));

import FriendPickerSheet from '../../src/components/FriendPickerSheet';
import { COPY } from '../../src/constants/copy';

const onClose = jest.fn();
const onSent = jest.fn();
async function open() {
  render(<FriendPickerSheet visible onClose={onClose} onSent={onSent} task={{ id: 't1', title: 'Buy bread' }} uid="me" />);
  await act(async () => {});
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFriends.mockResolvedValue([{ uid: 'u1', username: 'ana', photoURL: null }, { uid: 'u2', username: 'rui', photoURL: null }]);
  mockSend.mockResolvedValue(undefined);
});

it('offers Send only once someone is picked, and picks one at a time', async () => {
  await open();
  expect(screen.queryByText(COPY.share.sendButton('@ana'))).toBeNull();
  fireEvent.press(screen.getByLabelText('@ana'));
  fireEvent.press(screen.getByLabelText('@rui'));
  expect(screen.queryByText(COPY.share.sendButton('@ana'))).toBeNull();
  await act(async () => { fireEvent.press(screen.getByText(COPY.share.sendButton('@rui'))); });
  expect(mockSend.mock.calls).toEqual([['u2', 't1']]);
  expect(mockToast).toHaveBeenCalledWith(COPY.friendPicker.sent('@rui'));
  expect(onSent).toHaveBeenCalledWith('t1');
  expect(onClose).toHaveBeenCalled();
});

it('stays open with the reason when it could not send', async () => {
  mockSend.mockRejectedValueOnce(new Error('down'));
  await open();
  fireEvent.press(screen.getByLabelText('@ana'));
  await act(async () => { fireEvent.press(screen.getByText(COPY.share.sendButton('@ana'))); });
  expect(screen.getByText(COPY.friendPicker.sendFailed('@ana'))).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
});

it('says so with no friends yet', async () => {
  mockFriends.mockResolvedValue([]);
  await open();
  expect(screen.getByText(COPY.friends.none)).toBeTruthy();
});

it('offers nobody for a list longer than a shared one holds (KAN-711)', async () => {
  const list = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`n${i}`, { text: `Thing ${i}`, at: i }]));
  render(<FriendPickerSheet visible onClose={onClose} task={{ id: 't1', title: 'Shop', list }} uid="me" />);
  await act(async () => {});
  expect(screen.getByText(COPY.taskList.sharedFull)).toBeTruthy();
  expect(screen.queryByLabelText('@ana')).toBeNull();
  expect(screen.queryByLabelText(COPY.friendPicker.searchA11y)).toBeNull();
});
