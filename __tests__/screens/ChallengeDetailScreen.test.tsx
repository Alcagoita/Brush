/** KAN-651 — one challenge: counts, the result, and the way out. */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockBack = jest.fn();
let mockParams: object | undefined = { challengeId: 'c1' };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockBack }), useRoute: () => ({ params: mockParams }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({ getAuth: () => ({ currentUser: { uid: 'me' } }) }));
jest.mock('../../src/theme', () => ({ useTheme: () => ({ palette: {} }) }));
jest.mock('../../src/components/AppIcon', () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? (t as never)[k] : () => null) }));
jest.mock('../../src/components/Avatar', () => () => null);
const mockToast = jest.fn();
jest.mock('../../src/store/toastStore', () => ({ useToastStore: { getState: () => ({ showToast: mockToast }) } }));
const mockDialog = jest.fn();
jest.mock('../../src/services/dialog', () => ({ showDialog: (d: unknown) => mockDialog(d) }));
jest.mock('../../src/services/friends', () => ({ friendsErrorMessage: () => 'failed' }));
let mockNext: (c: unknown) => void = () => {};
const mockLeave = jest.fn();
const mockCancel = jest.fn();
const mockSeen = jest.fn();
jest.mock('../../src/services/challenges', () => ({
  subscribeToChallenge: (_: string, next: (c: unknown) => void) => { mockNext = next; return jest.fn(); },
  leaveChallenge: (id: string) => mockLeave(id),
  cancelChallenge: (id: string) => mockCancel(id),
  markResultSeen: (...a: unknown[]) => mockSeen(...a),
}));

import ChallengeDetailScreen from '../../src/screens/ChallengeDetailScreen';
import { COPY } from '../../src/constants/copy';

const t = COPY.challenges;
const person = (username: string, completedCount = 0, status = 'accepted') => ({ username, completedCount, status, photoURL: null });
const two = { me: person('olly', 3), ana: person('ana', 5) };
const three = { ...two, rui: person('rui', 1) };
const show = (more: object) => {
  render(<ChallengeDetailScreen />);
  act(() => mockNext({ id: 'c1', type: 'goal', goalCount: 10, status: 'active', createdBy: 'ana', participants: two, ...more }));
};
const press = async (label: string) => { await act(async () => { fireEvent.press(screen.getByText(label)); }); };
const confirm = async () => { await act(async () => { mockDialog.mock.calls[0][0].actions[0].onPress(); }); };

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { challengeId: 'c1' };
  mockLeave.mockResolvedValue({});
  mockCancel.mockResolvedValue({});
});

it('shows each count, and leaving one with two people ends it', async () => {
  show({});
  expect(screen.getByLabelText('3 tasks')).toBeTruthy();
  expect(screen.getByLabelText('5 tasks')).toBeTruthy();
  expect(screen.queryByText(t.cancel)).toBeNull();
  await press(t.leave);
  expect(mockDialog.mock.calls[0][0].body).toBe(t.leaveBodyTwo);
  expect(mockLeave).not.toHaveBeenCalled();
  await confirm();
  expect(mockLeave).toHaveBeenCalledWith('c1');
  expect(mockBack).toHaveBeenCalled();
});

it('in a group the others go on, and the one who made it can do both', async () => {
  show({ participants: three, createdBy: 'me' });
  expect(screen.getByText(t.cancel)).toBeTruthy();
  await press(t.leave);
  expect(mockDialog.mock.calls[0][0].body).toBe(t.leaveBodyGroup);
});

it('with two, the one who made it only cancels; a failure keeps the screen', async () => {
  mockCancel.mockRejectedValue(new Error('down'));
  show({ createdBy: 'me' });
  expect(screen.queryByText(t.leave)).toBeNull();
  await press(t.cancel);
  await confirm();
  expect(mockToast).toHaveBeenCalledWith('failed');
  expect(mockBack).not.toHaveBeenCalled();
});

it('before it starts, says who is in and who has not answered, with no counts', () => {
  show({ status: 'waiting', createdBy: 'me', participants: { ...two, rui: person('rui', 0, 'pending') } });
  expect(screen.getAllByText(t.isIn)).toHaveLength(2);
  expect(screen.getByText(t.notAnswered)).toBeTruthy();
  expect(screen.queryByLabelText('3 tasks')).toBeNull();
});

it('once ended says so, offers no way out, and leaves the list', () => {
  show({ status: 'ended', result: 'won', top: ['ana'] });
  expect(screen.getByText('@ana got to 10 first.')).toBeTruthy();
  expect(screen.queryByText(t.leave)).toBeNull();
  expect(mockSeen).toHaveBeenCalledWith('me', 'c1');
});

it('says when it is not there, without waiting forever', () => {
  render(<ChallengeDetailScreen />);
  act(() => mockNext(null));
  expect(screen.getByText(t.gone)).toBeTruthy();
});

it('changes when its day ends, with nothing new to read', () => {
  jest.useFakeTimers();
  try {
    const end = Date.now() + 60_000;
    show({ type: 'time', until: '2027-01-04', endsAt: { toMillis: () => end } });
    expect(screen.getByText(t.leave)).toBeTruthy();
    act(() => { jest.advanceTimersByTime(60_001); });
    expect(screen.getByText(t.dayOver)).toBeTruthy();
    expect(screen.queryByText(t.leave)).toBeNull();
  } finally { jest.useRealTimers(); }
});

it('never takes the ended one before it for the one just opened', () => {
  show({ status: 'ended', result: 'won', top: ['ana'] });
  mockSeen.mockClear();
  mockParams = { challengeId: 'c2' };
  screen.rerender(<ChallengeDetailScreen />);
  expect(mockSeen).not.toHaveBeenCalled();
  expect(screen.queryByText('@ana got to 10 first.')).toBeNull();
});

it('says so too when opened without knowing which one', () => {
  mockParams = undefined;
  render(<ChallengeDetailScreen />);
  expect(screen.getByText(t.gone)).toBeTruthy();
});
