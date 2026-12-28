/** KAN-650 — Friends: finding someone, who is there, who is blocked. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockNavigate = jest.fn();
let mockFocus: (() => void)[] = [];
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useFocusEffect: (effect: () => void) => require('react').useEffect(() => { mockFocus.push(effect); return effect(); }, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'me' } }) }));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/AppIcon', () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? (t as never)[k] : () => null) }));
jest.mock('../../src/components/Avatar', () => () => null);
const mockToast = jest.fn();
jest.mock('../../src/store/toastStore', () => ({ useToastStore: { getState: () => ({ showToast: mockToast }) } }));
const mockFriends = jest.fn();
const mockRequests = jest.fn();
const mockBlocked = jest.fn();
const mockSearch = jest.fn();
const mockInvite = jest.fn();
const mockAnswer = jest.fn();
const mockUnblock = jest.fn();
jest.mock('../../src/services/friends', () => ({
  SEARCH_MIN: 3,
  getFriends: () => mockFriends(),
  getRequests: () => mockRequests(),
  getBlocked: () => mockBlocked(),
  searchPeople: (q: string) => mockSearch(q),
  invite: (uid: string) => mockInvite(uid),
  answerInvite: (uid: string, yes: boolean) => mockAnswer(uid, yes),
  unblockPerson: (uid: string) => mockUnblock(uid),
  friendsErrorMessage: (_: unknown, otherwise = 'failed') => otherwise,
}));

const mockChallenges = jest.fn();
jest.mock('../../src/services/challenges', () => ({ getChallenges: () => mockChallenges() }));

import SocialHubScreen from '../../src/screens/SocialHubScreen';
import { COPY } from '../../src/constants/copy';

const person = (username: string, relation = 'none') => ({ uid: `u-${username}`, username, photoURL: null, relation });

beforeEach(() => {
  mockFocus = [];
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockFriends.mockResolvedValue([]);
  mockRequests.mockResolvedValue([]);
  mockBlocked.mockResolvedValue([]);
  mockChallenges.mockResolvedValue([]);
});
afterEach(() => { jest.useRealTimers(); });

async function open() {
  render(<SocialHubScreen />);
  await act(async () => {});
}
async function type(text: string) {
  fireEvent.press(screen.getByLabelText(COPY.friends.addA11y));
  fireEvent.changeText(screen.getByLabelText(COPY.friends.searchPlaceholder), text);
  await act(async () => { jest.advanceTimersByTime(300); });
}

it('with no friends, points to finding one and offers nothing to send', async () => {
  await open();
  expect(screen.getByText(COPY.friends.none)).toBeTruthy();
  expect(screen.queryByText(COPY.socialHub.brushToDoAction)).toBeNull();
  expect(screen.queryByText(COPY.friends.blockedSection)).toBeNull();
});

it('lists friends by @username and opens a profile', async () => {
  mockFriends.mockResolvedValue([person('ana')]);
  await open();
  fireEvent.press(screen.getByLabelText(COPY.friends.openA11y('@ana')));
  expect(mockNavigate).toHaveBeenCalledWith('PublicProfile', { username: 'ana' });
  expect(screen.getByText(COPY.socialHub.brushToDoAction)).toBeTruthy();
});

it('asks nothing under three letters, and drops the @', async () => {
  await open();
  await type('@an');
  expect(mockSearch).not.toHaveBeenCalled();
  mockSearch.mockResolvedValue([person('ana')]);
  fireEvent.changeText(screen.getByLabelText(COPY.friends.searchPlaceholder), '@Ana');
  await act(async () => { jest.advanceTimersByTime(300); });
  expect(mockSearch).toHaveBeenCalledWith('ana');
});

it('Add turns into Invited; someone who invited the user is accepted instead', async () => {
  mockSearch.mockResolvedValue([person('ana'), person('anabel', 'invitedYou'), person('anton', 'friend')]);
  mockInvite.mockResolvedValue({ relation: 'invited' });
  mockAnswer.mockResolvedValue({ relation: 'friend' });
  await open();
  await type('ana');
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.friends.addPersonA11y('@ana'))); });
  expect(mockInvite).toHaveBeenCalledWith('u-ana');
  expect(screen.getByText(COPY.friends.invited)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.friends.acceptInviteA11y('@anabel'))); });
  expect(mockAnswer).toHaveBeenCalledWith('u-anabel', true);
  // The two rows, under the screen's own title.
  expect(screen.getAllByText(COPY.friends.isFriend).length).toBe(3);
});

it('an older answer never replaces a newer one', async () => {
  let late = (_: unknown) => {};
  mockSearch.mockReturnValueOnce(new Promise(resolve => { late = resolve; })).mockResolvedValueOnce([person('rui_b')]);
  await open();
  await type('rui');
  fireEvent.changeText(screen.getByLabelText(COPY.friends.searchPlaceholder), 'rui_');
  await act(async () => { jest.advanceTimersByTime(300); });
  await act(async () => { late([person('rui_a')]); });
  expect(screen.getByText('@rui_b')).toBeTruthy();
  expect(screen.queryByText('@rui_a')).toBeNull();
});

it('looks again on return, so someone just blocked is gone', async () => {
  mockSearch.mockResolvedValueOnce([person('ana', 'friend')]).mockResolvedValueOnce([]);
  await open();
  await type('ana');
  expect(screen.getByText('@ana')).toBeTruthy();
  await act(async () => { mockFocus.forEach(effect => effect()); jest.advanceTimersByTime(300); });
  await act(async () => { jest.advanceTimersByTime(300); });
  expect(screen.queryByText('@ana')).toBeNull();
});

it('says when there is nobody, and when it could not look', async () => {
  mockSearch.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('down'));
  await open();
  await type('nobody');
  expect(screen.getByText(COPY.friends.nobody('@nobody'))).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText(COPY.friends.searchPlaceholder), 'someone');
  await act(async () => { jest.advanceTimersByTime(300); });
  expect(screen.getByText(COPY.friends.searchFailed)).toBeTruthy();
});

it('unblocks, and the section goes with the last one', async () => {
  mockBlocked.mockResolvedValueOnce([{ uid: 'u9', username: 'eve' }]);
  mockUnblock.mockResolvedValue({});
  await open();
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.friends.unblockA11y('@eve'))); });
  expect(mockUnblock).toHaveBeenCalledWith('u9');
  expect(screen.queryByText(COPY.friends.blockedSection)).toBeNull();
});

it('a failed load offers another try', async () => {
  mockFriends.mockRejectedValueOnce(new Error('down'));
  await open();
  expect(screen.getByText(COPY.friends.loadError)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.socialHub.retry)); });
  expect(screen.getByText(COPY.friends.none)).toBeTruthy();
});

describe('challenges (KAN-651)', () => {
  const challenge = {
    id: 'c1', type: 'goal', goalCount: 10, status: 'active', createdBy: 'me',
    participants: {
      ana: { username: 'ana', status: 'accepted', completedCount: 7 },
      me:  { username: 'olly', status: 'accepted', completedCount: 6 },
    },
  };

  it('lists each one with everyone\'s count, the user first, and opens it', async () => {
    mockChallenges.mockResolvedValue([challenge]);
    await open();
    expect(screen.getByText('you 6 · @ana 7')).toBeTruthy();
    fireEvent.press(screen.getByText('First to 10 tasks'));
    expect(mockNavigate).toHaveBeenCalledWith('ChallengeDetail', { challengeId: 'c1' });
  });

  it('opens Friends when the challenges never answer', async () => {
    jest.useFakeTimers();
    try {
      mockFriends.mockResolvedValue([person('rui')]);
      mockChallenges.mockReturnValue(new Promise(() => {}));
      render(<SocialHubScreen />);
      await act(async () => { await jest.advanceTimersByTimeAsync(5_000); });
      expect(screen.getByText('@rui')).toBeTruthy();
    } finally { jest.useRealTimers(); }
  });

  it('shows no section without one, and still opens Friends when they cannot be read', async () => {
    mockFriends.mockResolvedValue([person('rui')]);
    mockChallenges.mockRejectedValue(new Error('refused'));
    await open();
    expect(screen.queryByText(COPY.challenges.section)).toBeNull();
    expect(screen.getByText('@rui')).toBeTruthy();
  });
});
