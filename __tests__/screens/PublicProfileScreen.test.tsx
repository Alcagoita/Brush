/** KAN-105 / KAN-650 — someone else's profile: what each relation may see and do. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
  useRoute: () => ({ params: { username: 'ana' } }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'me' } }) }));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/AppIcon', () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? (t as never)[k] : () => null) }));
jest.mock('../../src/components/Avatar', () => () => null);
const mockToast = jest.fn();
jest.mock('../../src/store/toastStore', () => ({ useToastStore: { getState: () => ({ showToast: mockToast }) } }));
const mockProfile = jest.fn();
const mockInvite = jest.fn();
const mockRemove = jest.fn();
const mockAnswer = jest.fn();
const mockBlock = jest.fn();
const mockReport = jest.fn();
jest.mock('../../src/services/friends', () => ({
  getProfile: (who: unknown) => mockProfile(who),
  invite: (uid: string) => mockInvite(uid),
  answerInvite: (uid: string, yes: boolean) => mockAnswer(uid, yes),
  removeFriend: (uid: string) => mockRemove(uid),
  blockPerson: (uid: string) => mockBlock(uid),
  reportPerson: (uid: string, what: string) => mockReport(uid, what),
  isNobody: (err: { code?: string }) => err.code === 'not-found',
  friendsErrorMessage: () => 'failed',
}));

import PublicProfileScreen from '../../src/screens/PublicProfileScreen';
import { COPY } from '../../src/constants/copy';
import { dismissDialog, getCurrentDialog } from '../../src/services/dialog';

const stranger = { uid: 'u1', username: 'ana', photoURL: null, relation: 'none' };
const friend = {
  ...stranger, relation: 'friend', totalPoints: 50,
  achievements: [{ type: 'first_task', earnedAt: 1_700_000_000_000 }, { type: 'early_bird', earnedAt: null }],
};

async function open(person: object) {
  mockProfile.mockResolvedValue(person);
  render(<PublicProfileScreen />);
  await act(async () => {});
}
const answerDialog = async (label: string) => {
  await act(async () => { getCurrentDialog()!.actions.find(a => a.label === label)!.onPress!(); });
};

beforeEach(() => { jest.clearAllMocks(); while (getCurrentDialog()) { dismissDialog(); } });

it('a stranger shows the @username and Add, and nothing of theirs', async () => {
  await open(stranger);
  expect(screen.queryByText(COPY.publicProfile.points)).toBeNull();
  expect(screen.queryByText(COPY.friends.remove)).toBeNull();
  mockInvite.mockResolvedValue({ relation: 'invited' });
  mockProfile.mockResolvedValue({ ...stranger, relation: 'invited' });
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.friends.addPersonA11y('@ana'))); });
  expect(mockInvite).toHaveBeenCalledWith('u1');
  expect(screen.getByText(COPY.friends.invited)).toBeTruthy();
});

it('an accepted invite shows at once, and says when the rest could not be read', async () => {
  await open({ ...stranger, relation: 'invitedYou' });
  mockAnswer.mockResolvedValue({ relation: 'friend' });
  mockProfile.mockRejectedValue(new Error('down'));
  await act(async () => { fireEvent.press(screen.getByLabelText(COPY.friends.acceptInviteA11y('@ana'))); });
  expect(screen.getByText(COPY.friends.isFriend)).toBeTruthy();
  expect(screen.queryByLabelText(COPY.friends.declineInviteA11y('@ana'))).toBeNull();
  expect(mockToast).toHaveBeenCalledWith('failed');
});

it('a friend shows points and achievements, earned ones unlocked, and can be compared', async () => {
  await open(friend);
  expect(screen.getByText('50')).toBeTruthy();
  expect(screen.getAllByLabelText(/achievement, earned/i)).toHaveLength(1);
  expect(screen.getAllByLabelText(/achievement, locked/i).length).toBeGreaterThan(0);
  fireEvent.press(screen.getByText(COPY.publicProfile.compareAchievements));
  expect(mockNavigate).toHaveBeenCalledWith('CompareAchievements', { friendUid: 'u1', friendUsername: 'ana' });
});

it('the user\'s own link offers nothing to do', async () => {
  await open({ ...friend, relation: 'self' });
  expect(screen.queryByText(COPY.friends.block)).toBeNull();
  expect(screen.queryByText(COPY.publicProfile.compareAchievements)).toBeNull();
});

it('removes and blocks only after a yes', async () => {
  await open(friend);
  fireEvent.press(screen.getByText(COPY.friends.remove));
  expect(mockRemove).not.toHaveBeenCalled();
  await answerDialog(COPY.friends.removeConfirm);
  expect(mockRemove).toHaveBeenCalledWith('u1');
  expect(mockGoBack).toHaveBeenCalled();
  dismissDialog();
  fireEvent.press(screen.getByText(COPY.friends.block));
  await answerDialog(COPY.friends.block);
  expect(mockBlock).toHaveBeenCalledWith('u1');
});

it('reports the picture or the username, and says thanks', async () => {
  await open(stranger);
  fireEvent.press(screen.getByText(COPY.friends.report));
  await answerDialog(COPY.friends.reportPicture);
  expect(mockReport).toHaveBeenCalledWith('u1', 'picture');
  expect(mockToast).toHaveBeenCalledWith(COPY.friends.reportThanks);
});

it('says there is nobody, and tells it apart from a failure', async () => {
  mockProfile.mockRejectedValueOnce({ code: 'not-found' });
  render(<PublicProfileScreen />);
  expect(await screen.findByText(COPY.friends.nobody('@ana'))).toBeTruthy();
  screen.unmount();
  mockProfile.mockRejectedValueOnce(new Error('down'));
  render(<PublicProfileScreen />);
  expect(await screen.findByText('failed')).toBeTruthy();
});
