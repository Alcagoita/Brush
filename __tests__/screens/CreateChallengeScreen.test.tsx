/** KAN-651 — making a challenge on one screen. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockBack = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: mockBack }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'me' } }) }));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/AppIcon', () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? (t as never)[k] : () => null) }));
jest.mock('../../src/components/Avatar', () => () => null);
let mockCalendar: { value: string; minimumDate: string; maximumDate: string; onChange: (iso: string) => void };
jest.mock('../../src/components/MiniCalendar', () => (props: never) => { mockCalendar = props; return null; });
jest.mock('../../src/services/analytics', () => ({ logTap: jest.fn() }));
const mockToast = jest.fn();
jest.mock('../../src/store/toastStore', () => ({ useToastStore: { getState: () => ({ showToast: mockToast }) } }));
const mockFriends = jest.fn();
jest.mock('../../src/services/friends', () => ({ getFriends: () => mockFriends(), friendsErrorMessage: () => 'failed' }));
const mockSend = jest.fn();
let mockIds = 0;
jest.mock('../../src/services/challenges', () => ({
  MIN_GOAL: 2, MAX_GOAL: 100, MAX_INVITED: 10,
  newChallengeId: () => `id${mockIds += 1}`,
  notFriendIn: (err: { who?: string }) => err.who ?? null,
  sendChallenge: (c: unknown) => mockSend(c),
}));

import CreateChallengeScreen from '../../src/screens/CreateChallengeScreen';
import { COPY } from '../../src/constants/copy';
import { addLocalDays, todayISO } from '../../src/utils/date';

const t = COPY.challenges;
const names = ['ana', 'rui', 'eva'];
const open = async (friends = names) => {
  mockFriends.mockResolvedValue(friends.map(username => ({ uid: `u-${username}`, username, photoURL: null })));
  render(<CreateChallengeScreen />);
  await act(async () => {});
};
const tap = (label: string) => fireEvent.press(screen.getByLabelText(label));
const choose = (kind: 'goal' | 'time') =>
  tap(kind === 'goal' ? `${t.goalKind}. ${t.goalLine}` : `${t.dayKind}. ${t.dayLine}`);
const send = async () => { await act(async () => { tap(t.send); }); };

beforeEach(() => { jest.clearAllMocks(); mockSend.mockResolvedValue({}); });

it('offers to send only once there is a kind, a number and someone', async () => {
  await open();
  expect(screen.queryByText(t.who)).toBeNull();
  choose('goal');
  expect(screen.queryByLabelText(t.send)).toBeNull();
  tap('@ana');
  expect(screen.getByText(t.oneStart('@ana'))).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText(t.otherNumberA11y), '1');
  expect(screen.getByText(t.goalRange(2, 100))).toBeTruthy();
  expect(screen.queryByLabelText(t.send)).toBeNull();
  fireEvent.changeText(screen.getByLabelText(t.otherNumberA11y), '12');
  await send();
  expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ type: 'goal', goalCount: 12, uids: ['u-ana'] }));
  expect(mockBack).toHaveBeenCalled();
});

it('takes several friends, names them, and gives a group time to join before its day', async () => {
  await open();
  choose('time');
  act(() => mockCalendar.onChange(todayISO()));
  tap('@ana');
  expect(mockCalendar.minimumDate).toBe(todayISO());
  expect(mockCalendar.maximumDate).toBe(addLocalDays(todayISO(), 364));
  tap('@rui');
  expect(screen.getByText(t.groupStart('@ana and @rui'))).toBeTruthy();
  const first = addLocalDays(todayISO(), 2);
  expect(mockCalendar).toMatchObject({ minimumDate: first, value: first });
  await send();
  expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ type: 'time', until: first, uids: ['u-ana', 'u-rui'] }));
});

it('sends the same challenge again after a failure, and a new one once it changed', async () => {
  mockSend.mockRejectedValue(new Error('lost'));
  await open();
  choose('goal');
  tap('@ana');
  await send();
  expect(screen.getByText('failed')).toBeTruthy();
  await send();
  tap('@rui');
  await send();
  const [one, again, changed] = mockSend.mock.calls.map(([c]) => c.id);
  expect(again).toBe(one);
  expect(changed).not.toBe(one);
});

it('names the one who is not a friend any more', async () => {
  mockSend.mockRejectedValue({ who: 'u-rui' });
  await open();
  choose('goal');
  tap('@ana');
  tap('@rui');
  await send();
  expect(screen.getByText(t.notFriend('@rui'))).toBeTruthy();
});

it('invites ten at most, and searches a long list', async () => {
  await open(Array.from({ length: 11 }, (_, i) => `friend${i}`));
  choose('goal');
  for (let i = 0; i < 10; i += 1) { tap(`@friend${i}`); }
  fireEvent.changeText(screen.getByLabelText(COPY.friendPicker.searchA11y), '@friend10');
  tap('@friend10');
  expect(mockToast).toHaveBeenCalledWith(t.tooMany(10));
  expect(screen.getByLabelText('@friend10')).not.toBeChecked();
  expect(screen.queryByLabelText('@friend1')).toBeNull();
});
