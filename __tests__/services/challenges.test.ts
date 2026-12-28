/** KAN-651 — the user's own challenges, and what the app asks the server. */
const mockDocs = jest.fn();
const mockSnapshot = jest.fn();
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(), collection: jest.fn(() => 'challenges'), doc: jest.fn(() => ({ id: 'new-id' })),
  where: (...a: unknown[]) => a, query: (...a: unknown[]) => a,
  getDocs: (q: unknown) => mockDocs(q),
  onSnapshot: (_: unknown, next: unknown) => { mockSnapshot(next); return jest.fn(); },
}));
const mockChange = jest.fn(async () => ({}));
jest.mock('../../src/services/friends', () => ({
  change: (...a: unknown[]) => mockChange(...(a as [])), answered: (p: unknown) => p,
}));
const mockSeen = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, otherwise: unknown) => mockSeen.get(key) ?? otherwise,
  writePrompt: (key: string, value: unknown) => mockSeen.set(key, value),
}));

import {
  answerChallenge, getChallenges, markResultSeen, notFriendIn, sendChallenge, subscribeToChallenge,
} from '../../src/services/challenges';

const at = (ms: number) => ({ toMillis: () => ms });
const DAY = 86_400_000;
const held = (id: string, more: object = {}, mine = 'accepted') => ({
  id, data: () => ({ type: 'goal', status: 'active', createdAt: at(1), participants: { me: { status: mine } }, ...more }),
});
const listed = async (...docs: object[]) => {
  mockDocs.mockResolvedValue({ docs });
  return (await getChallenges('me')).map(c => c.id);
};
const wait = jest.fn();

beforeEach(() => { jest.clearAllMocks(); mockSeen.clear(); });

it('asks only for the user\'s own, and lists the newest first', async () => {
  expect(await listed(held('old'), held('new', { createdAt: at(2) }))).toEqual(['new', 'old']);
  expect(mockDocs).toHaveBeenCalledWith(['challenges', ['members', 'array-contains', 'me']]);
});

it('leaves out an invite, which waits in Notifications', async () => {
  expect(await listed(held('invited', {}, 'pending'))).toEqual([]);
});

it('keeps a result until it is read or a week old, and never a cancelled one', async () => {
  const ended = (result: string, daysAgo: number) => ({ status: 'ended', result, endedAt: at(Date.now() - daysAgo * DAY) });
  const docs = [held('fresh', ended('won', 1)), held('old', ended('won', 8)), held('off', ended('cancelled', 0))];
  expect(await listed(...docs)).toEqual(['fresh']);
  markResultSeen('me', 'fresh');
  expect(await listed(...docs)).toEqual([]);
});

it('says when a challenge is not there', () => {
  const next = jest.fn();
  subscribeToChallenge('c1', next, jest.fn());
  mockSnapshot.mock.calls[0][0]({ exists: () => false });
  expect(next).toHaveBeenCalledWith(null);
});

it('leaves out a kind this app does not know, in the list and on its own screen', async () => {
  expect(await listed(held('painting', { type: 'painting' }), held('goal'), held('day', { type: 'time' }))).toEqual(['goal', 'day']);
  const next = jest.fn();
  subscribeToChallenge('c1', next, jest.fn());
  const show = (type: string) => mockSnapshot.mock.calls[0][0]({ exists: () => true, id: 'c1', data: () => ({ type }) });
  show('painting');
  expect(next).toHaveBeenLastCalledWith(null);
  show('time');
  expect(next).toHaveBeenLastCalledWith({ type: 'time', id: 'c1' });
});

it('sends a day with the moment it ends on this phone', async () => {
  await sendChallenge({ id: 'c1', uids: ['ana'], type: 'time', until: '2026-12-31' }, wait);
  expect(mockChange).toHaveBeenCalledWith('challenge', {
    id: 'c1', uids: ['ana'], type: 'time', until: '2026-12-31', endsAt: new Date(2027, 0, 1).getTime(),
  }, wait);
});

it('sends a number as it is, and an answer by id', async () => {
  await sendChallenge({ id: 'c1', uids: ['ana'], type: 'goal', goalCount: 5 }, wait);
  expect(mockChange).toHaveBeenLastCalledWith('challenge', { id: 'c1', uids: ['ana'], type: 'goal', goalCount: 5 }, wait);
  await answerChallenge('c1', false, wait);
  expect(mockChange).toHaveBeenLastCalledWith('answerChallenge', { id: 'c1', accept: false }, wait);
});

it('reads who is not a friend any more from the refusal', () => {
  expect(notFriendIn({ details: { notFriend: 'ana' } })).toBe('ana');
  expect(notFriendIn(new Error('down'))).toBeNull();
});
