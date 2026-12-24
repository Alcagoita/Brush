/** KAN-656 — "Shall I tell you when you're near?": when it shows, and that a no is for good. */
const mockUpsertUser = jest.fn().mockResolvedValue(undefined);
const mockAllowed = jest.fn();
const mockTurnOn = jest.fn();
let mockRefused = false;
let mockNudges = true;
jest.mock('../../src/services/firestore', () => ({
  upsertUser: (...args: unknown[]) => mockUpsertUser(...args),
}));
jest.mock('../../src/services/notifications', () => ({
  notificationsAllowed: () => mockAllowed(),
  notificationsRefused: () => mockRefused,
  turnOnNotifications: () => mockTurnOn(),
}));
jest.mock('../../src/services/proximity', () => ({ isNotifNearbyEnabled: () => mockNudges }));

import { Platform } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useNotificationRow } from '../../src/hooks/useNotificationRow';
import type { FirstSessionState } from '../../src/hooks/useTodayScreen/useFirstSessionGate';
import type { User } from '../../src/types';

const TODAY = '2026-12-24';
const seenOn = (day: number, user: Partial<User> = {}): FirstSessionState => ({
  known: true,
  isFirstSession: false,
  user: { firstSessionSeenAt: { toDate: () => new Date(2026, 11, day, 10) }, ...user } as unknown as User,
});
const READY = { uid: 'u1', firstSession: seenOn(23), today: TODAY, locationAllowed: true, hasPlaceTask: true };

type Input = Parameters<typeof useNotificationRow>[0];
async function row(input: Partial<Input> = {}) {
  const props: Input = { ...READY, ...input };
  const hook = renderHook(() => useNotificationRow(props));
  await act(async () => {});
  return hook;
}

const realOS = Platform.OS;
beforeEach(() => {
  jest.clearAllMocks();
  Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
  mockAllowed.mockResolvedValue(false);
  mockRefused = false;
  mockNudges = true;
});
afterAll(() => Object.defineProperty(Platform, 'OS', { value: realOS, configurable: true }));

describe('useNotificationRow', () => {
  it('shows on a later day, with location, a task with a place and no permission', async () => {
    expect((await row()).result.current).not.toBeNull();
  });

  it.each<[string, Partial<Input>]>([
    ['in the first session', { firstSession: { known: true, isFirstSession: true, user: null } }],
    ['later on the first day', { firstSession: seenOn(24) }],
    ['before the user is read', { firstSession: { known: false, isFirstSession: false, user: null } }],
    ['without location', { locationAllowed: false }],
    ['without an open task that has a place', { hasPlaceTask: false }],
    ['after a no, on any phone', { firstSession: seenOn(23, { notificationRowDeclined: true }) }],
  ])('stays away %s', async (_when, input) => {
    expect((await row(input)).result.current).toBeNull();
  });

  it('stays away when notifications are already allowed', async () => {
    mockAllowed.mockResolvedValue(true);
    expect((await row()).result.current).toBeNull();
  });

  it('stays away with Nearby nudges off: a yes would bring nothing', async () => {
    mockNudges = false;
    expect((await row()).result.current).toBeNull();
  });

  it('stays away when the phone question was already refused elsewhere', async () => {
    mockRefused = true;
    expect((await row()).result.current).toBeNull();
  });

  it('× is for good', async () => {
    const { result } = await row();
    act(() => result.current!.decline());
    expect(result.current).toBeNull();
    expect(mockUpsertUser).toHaveBeenCalledWith('u1', { notificationRowDeclined: true });
  });

  it('a no to the phone question is for good too', async () => {
    mockTurnOn.mockImplementation(async () => { mockRefused = true; return false; });
    const { result } = await row();
    await act(async () => result.current!.accept());
    expect(result.current).toBeNull();
    expect(mockUpsertUser).toHaveBeenCalledWith('u1', { notificationRowDeclined: true });
  });

  it('a yes takes the row away and records no refusal', async () => {
    mockTurnOn.mockImplementation(async () => { mockAllowed.mockResolvedValue(true); return true; });
    const { result } = await row();
    await act(async () => result.current!.accept());
    expect(result.current).toBeNull();
    expect(mockUpsertUser).not.toHaveBeenCalled();
  });
});
