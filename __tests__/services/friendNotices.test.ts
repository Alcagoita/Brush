/** KAN-650 — a notice is shown once, on the right account, and then removed. */
const mockDisplay = jest.fn();
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: { createChannel: jest.fn().mockResolvedValue('social'), displayNotification: (n: unknown) => mockDisplay(n) },
  AndroidImportance: { HIGH: 4 },
}));
const mockDelete = jest.fn();
let mockOnNext: (snap: unknown) => void = () => {};
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: (_: unknown, ...path: string[]) => path.join('/'),
  doc: (parent: string, id: string) => `${parent}/${id}`,
  deleteDoc: (ref: string) => mockDelete(ref),
  onSnapshot: (_: string, next: (snap: unknown) => void) => { mockOnNext = next; return jest.fn(); },
}));
let mockUid: string | undefined = 'me';
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: mockUid ? { uid: mockUid } : null }),
}));

import { handleNoticePush, showNotice, subscribeToNotices } from '../../src/services/friendNotices';
import { onListsChanged } from '../../src/services/taskMutationSignal';

const push = { noticeId: 'invite_ana', uid: 'me', type: 'friend_invite', title: 'T', body: 'B', screen: 'SharedTaskInbox' };
const flush = () => new Promise(resolve => setImmediate(resolve));

beforeEach(() => {
  jest.clearAllMocks();
  mockUid = 'me';
  mockDisplay.mockResolvedValue('');
  mockDelete.mockResolvedValue(undefined);
});

it('a push shows the notice under its own id, then removes it', async () => {
  await handleNoticePush(push);
  expect(mockDisplay).toHaveBeenCalledWith(expect.objectContaining({
    id: 'invite_ana', title: 'T', body: 'B', data: expect.objectContaining({ screen: 'SharedTaskInbox' }),
    android: expect.objectContaining({ onlyAlertOnce: true }),
  }));
  expect(mockDelete).toHaveBeenCalledWith('pendingNotifications/me/items/invite_ana');
});

it.each([['another account', 'someone'], ['nobody signed in', undefined]])('shows nothing with %s', async (_, uid) => {
  mockUid = uid;
  await handleNoticePush(push);
  expect(mockDisplay).not.toHaveBeenCalled();
  expect(mockDelete).not.toHaveBeenCalled();
});

it('ignores a push that is not a notice', async () => {
  await handleNoticePush({ some: 'thing' });
  await handleNoticePush(undefined);
  expect(mockDisplay).not.toHaveBeenCalled();
});

it('a silent notice shows nothing, and Today still reads again', async () => {
  const changed = jest.fn();
  const stop = onListsChanged(changed);
  await showNotice({ id: 'n', type: 'friend_task_brushed', title: '', body: '', silent: true });
  stop();
  expect(mockDisplay).not.toHaveBeenCalled();
  expect(changed).toHaveBeenCalledTimes(1);
});

it('opens Notifications for a screen it does not know', async () => {
  await showNotice({ id: 'n', type: 'friend_task', title: 'T', body: 'B', data: { screen: 'Settings' } });
  expect(mockDisplay.mock.calls[0][0].data.screen).toBe('SharedTaskInbox');
});

it('from the mailbox: removed once shown, kept when showing failed', async () => {
  const change = (id: string) => ({ type: 'added', doc: { id, ref: id, data: () => ({ type: 'friend_task' }) } });
  const onNotice = jest.fn((n: { id: string }) => (n.id === 'bad' ? Promise.reject(new Error('no')) : Promise.resolve()));
  subscribeToNotices('me', onNotice);
  mockOnNext({ docChanges: () => [change('good'), change('bad'), { ...change('old'), type: 'removed' }] });
  await flush();
  expect(onNotice.mock.calls.map(([n]) => n.id)).toEqual(['good', 'bad']);
  expect(mockDelete.mock.calls).toEqual([['good']]);
});
