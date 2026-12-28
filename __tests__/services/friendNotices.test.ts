/** KAN-650 — a notice is shown once, on the right account, and then removed. */
const mockDisplay = jest.fn();
const mockCancel = jest.fn();
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: { createChannel: jest.fn().mockResolvedValue('social'), displayNotification: (n: unknown) => mockDisplay(n), cancelNotification: (id: string) => mockCancel(id) },
  AndroidImportance: { HIGH: 4 },
}));
const mockDelete = jest.fn();
const mockWaiting = jest.fn();
let mockOnNext: (snap: unknown) => void = () => {};
let mockOnError: (err: unknown) => void = () => {};
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: (_: unknown, ...path: string[]) => path.join('/'),
  doc: (parent: string, id: string) => `${parent}/${id}`,
  deleteDoc: (ref: string) => mockDelete(ref),
  getDocFromServer: async (ref: string) => { const data = mockWaiting(ref); return { ref, exists: () => !!data, data: () => data }; },
  onSnapshot: (_: string, next: (snap: unknown) => void, error: (err: unknown) => void) => { mockOnNext = next; mockOnError = error; return jest.fn(); },
}));
let mockUid: string | undefined = 'me';
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: mockUid ? { uid: mockUid } : null }),
}));

import { handleNoticePush, showNotice, subscribeToNotices } from '../../src/services/friendNotices';
import { __resetTasksDirtyForTests, onListsChanged } from '../../src/services/taskMutationSignal';

const mockReport = jest.fn();
jest.mock('../../src/services/crashlytics', () => ({ reportHandledError: (...a: unknown[]) => mockReport(...a) }));

const push = { noticeId: 'invite_ana', uid: 'me', type: 'friend_invite', title: 'Old', body: 'Old', screen: 'SharedTaskInbox' };
const flush = () => new Promise(resolve => setImmediate(resolve));

beforeEach(() => {
  jest.clearAllMocks();
  __resetTasksDirtyForTests();
  mockUid = 'me';
  mockDisplay.mockResolvedValue('');
  mockDelete.mockResolvedValue(undefined);
  mockWaiting.mockReturnValue({ type: 'friend_invite', title: 'T', body: 'B', data: { screen: 'SharedTaskInbox' } });
});

it('a push shows what waits in the mailbox, then removes it', async () => {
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

it('a late push for a notice already shown shows nothing', async () => {
  mockWaiting.mockReturnValue(undefined);
  await handleNoticePush(push);
  expect(mockDisplay).not.toHaveBeenCalled();
  expect(mockDelete).not.toHaveBeenCalled();
});

it('Today reads again even when the notice cannot be shown', async () => {
  const changed = jest.fn();
  const stop = onListsChanged(changed);
  mockDisplay.mockRejectedValueOnce(new Error('no'));
  await expect(handleNoticePush(push)).rejects.toThrow('no');
  stop();
  expect(changed).toHaveBeenCalledTimes(1);
  expect(mockDelete).not.toHaveBeenCalled();
});

it('a change that came before Today was there reaches it once', async () => {
  await showNotice({ id: 'n', type: 'friend_task', title: 'T', body: 'B' });
  const [first, second] = [jest.fn(), jest.fn()];
  onListsChanged(first)();
  onListsChanged(second)();
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).not.toHaveBeenCalled();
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

it('an undo takes the notice off the phone, and Today reads again', async () => {
  const changed = jest.fn();
  const stop = onListsChanged(changed);
  await showNotice({ id: 'n', type: 'friend_lists', title: '', body: '', silent: true, data: { undoes: 'brushed_me_t1' } });
  stop();
  expect(mockCancel).toHaveBeenCalledWith('brushed_me_t1');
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

it('a mailbox refused after sign-out is not reported; one refused while signed in is', () => {
  subscribeToNotices('me', jest.fn());
  mockUid = undefined;
  mockOnError(new Error('permission-denied'));
  expect(mockReport).not.toHaveBeenCalled();
  mockUid = 'me';
  mockOnError(new Error('permission-denied'));
  expect(mockReport).toHaveBeenCalledTimes(1);
});
