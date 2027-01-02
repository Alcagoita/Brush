/** KAN-650 — the app asks the server; it never writes to another user. */
const mockCall = jest.fn();
const mockGetDocs = jest.fn();
const mockPending = jest.fn();
const mockSnapshot = jest.fn();
jest.mock('@react-native-firebase/functions', () => ({
  getFunctions: jest.fn(() => ({})),
  httpsCallable: (_: unknown, name: string) => (data: unknown) => mockCall(name, data),
}));
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  initializeFirestore: jest.fn(),
  CACHE_SIZE_UNLIMITED: -1,
  collection: (_: unknown, ...path: string[]) => path.join('/'),
  getDocs: (ref: string) => mockGetDocs(ref),
  onSnapshot: (_: string, next: unknown) => { mockSnapshot(next); return jest.fn(); },
  waitForPendingWrites: () => mockPending(),
}));
const mockFetch = jest.fn();
jest.mock('@react-native-community/netinfo', () => ({ __esModule: true, default: { fetch: () => mockFetch() } }));

import { renderHook } from '@testing-library/react-native';
import { COPY } from '../../src/constants/copy';
import { APP_VERSION, useUpdateNeeded } from '../../src/services/appUpdate';
import {
  answerTask, friendsErrorMessage, getFriends, getRequests, isNobody, searchPeople, sendTask, subscribeToRequests,
} from '../../src/services/friends';
import { consumeTasksDirty } from '../../src/services/taskMutationSignal';

const docs = (...rows: { id: string }[]) => ({ docs: rows.map(({ id, ...data }) => ({ id, data: () => data })) });

beforeEach(() => {
  jest.clearAllMocks();
  consumeTasksDirty();
  mockFetch.mockResolvedValue({ isConnected: true, isInternetReachable: true });
  mockPending.mockResolvedValue(undefined);
});

it('reads only the user\'s own lists: friends by name, requests newest first', async () => {
  mockGetDocs.mockResolvedValueOnce(docs({ id: 'u2', username: 'rui' } as never, { id: 'u1', username: 'ana' } as never));
  expect((await getFriends('me')).map(f => [f.uid, f.username])).toEqual([['u1', 'ana'], ['u2', 'rui']]);
  mockGetDocs.mockResolvedValueOnce(docs(
    { id: 'old', type: 'invite', createdAt: { toMillis: () => 1 } } as never, { id: 'new', type: 'invite', createdAt: { toMillis: () => 2 } } as never,
  ));
  expect((await getRequests('me')).map(r => r.id)).toEqual(['new', 'old']);
  expect(mockGetDocs.mock.calls).toEqual([['users/me/friends'], ['users/me/requests']]);
});

it('leaves out a request of a kind this app does not know, read once or live', async () => {
  const held = docs(
    { id: 'invite', type: 'invite' } as never, { id: 'task', type: 'task' } as never,
    { id: 'goal', type: 'challenge', challenge: { type: 'goal', goalCount: 5 } } as never,
    { id: 'day', type: 'challenge', challenge: { type: 'time', until: '2026-12-31' } } as never,
    { id: 'painting', type: 'challenge', challenge: { type: 'painting' } } as never,
    { id: 'empty', type: 'challenge' } as never, { id: 'other', type: 'something' } as never,
  );
  const known = ['invite', 'task', 'goal', 'day'];
  mockGetDocs.mockResolvedValueOnce(held);
  expect((await getRequests('me')).map(r => r.id)).toEqual(known);
  const next = jest.fn();
  subscribeToRequests('me', next, jest.fn());
  mockSnapshot.mock.calls[0][0](held);
  expect(next.mock.calls[0][0].map((r: { id: string }) => r.id)).toEqual(known);
});

it('searches through the server', async () => {
  mockCall.mockResolvedValue({ data: { people: [{ uid: 'u1', username: 'ana', photoURL: null, relation: 'none' }] } });
  expect(await searchPeople('ana', jest.fn())).toHaveLength(1);
  expect(mockCall).toHaveBeenCalledWith('friends', { action: 'search', appVersion: APP_VERSION, query: 'ana' });
});

it('offline, asks nothing and says it needs a connection', async () => {
  mockFetch.mockResolvedValue({ isConnected: false });
  const failed = await sendTask('u1', 't1', jest.fn()).catch(err => err);
  expect(mockCall).not.toHaveBeenCalled();
  expect(friendsErrorMessage(failed)).toBe(COPY.connection.needed);
});

it('sends a task only once the server has it, and Today reads again', async () => {
  let saved = () => {};
  mockPending.mockReturnValue(new Promise<void>(resolve => { saved = resolve; }));
  mockCall.mockResolvedValue({ data: {} });
  const sending = sendTask('u1', 't1', jest.fn());
  await new Promise(process.nextTick);
  expect(mockCall).not.toHaveBeenCalled();
  saved();
  await sending;
  expect(mockCall).toHaveBeenCalledWith('friends', { action: 'sendTask', appVersion: APP_VERSION, uid: 'u1', taskId: 't1' });
  expect(consumeTasksDirty()).toBe(true);
});

it('gives up on a send when the phone\'s own changes never reach the server', async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick'] });
  mockPending.mockReturnValue(new Promise(() => {}));
  const failed = sendTask('u1', 't1', jest.fn()).catch(err => err);
  await new Promise(process.nextTick);
  await jest.advanceTimersByTimeAsync(20_000);
  expect(friendsErrorMessage(await failed)).toBe(COPY.connection.needed);
  expect(mockCall).not.toHaveBeenCalled();
  jest.useRealTimers();
});

it('a failed answer changes nothing on Today', async () => {
  mockCall.mockRejectedValue(new Error('down'));
  await expect(answerTask('u1', 't1', true, jest.fn())).rejects.toThrow('down');
  expect(consumeTasksDirty()).toBe(false);
});

it('says why it did not work', () => {
  expect(friendsErrorMessage({ code: 'functions/resource-exhausted' })).toBe(COPY.friends.tooMany);
  expect(friendsErrorMessage({ code: 'internal' })).toBe(COPY.friends.actionFailed);
  expect(isNobody({ code: 'functions/not-found' })).toBe(true);
  expect(isNobody(new Error('down'))).toBe(false);
});

it('refused because this Brush is too old, says it needs an update and Today knows', async () => {
  mockCall.mockRejectedValue(Object.assign(new Error('update_needed'), {
    code: 'functions/failed-precondition', details: { updateNeeded: true },
  }));
  const failed = await searchPeople('ana', jest.fn()).catch(err => err);
  expect(friendsErrorMessage(failed, 'something else')).toBe(COPY.appUpdate.refused);
  expect(renderHook(() => useUpdateNeeded()).result.current).toEqual({ any: true, nearby: false });
});

it('a list too long to share says how many it holds', () => {
  expect(friendsErrorMessage({ code: 'functions/failed-precondition', details: { listFull: true } }, 'other')).toBe(COPY.taskList.sharedFull);
});
