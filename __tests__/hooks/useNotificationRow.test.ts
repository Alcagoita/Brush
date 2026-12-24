/** KAN-656 — "Shall I tell you when you're near?": when it shows, and that a no is for good. */
const mockUpsertUser = jest.fn().mockResolvedValue(undefined);
const mockAllowed = jest.fn();
const mockTurnOn = jest.fn();
let mockRefused = false;
let mockNudges = true;
// What the service does with the phone's answer: one state, every reader told.
let mockTell: (allowed: boolean) => void = () => {};
function mockUsePermission() {
  const [allowed, setAllowed] = require('react').useState(null);
  mockTell = setAllowed;
  return { allowed, refused: mockRefused };
}
jest.mock('../../src/services/firestore', () => ({
  upsertUser: (...args: unknown[]) => mockUpsertUser(...args),
}));
jest.mock('../../src/services/notifications', () => ({
  notificationsAllowed: async () => { mockTell(await mockAllowed()); },
  notificationsRefused: () => mockRefused,
  useNotificationPermission: () => mockUsePermission(),
  turnOnNotifications: () => mockTurnOn(),
}));
const mockUpdateAllowed = jest.fn();
jest.mock('../../src/services/proximity', () => ({
  isNotifNearbyEnabled: () => mockNudges,
  updateNotificationsAllowed: (...args: unknown[]) => mockUpdateAllowed(...args),
}));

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
    expect((await row()).result.current.row).not.toBeNull();
  });

  it.each<[string, Partial<Input>]>([
    ['in the first session', { firstSession: { known: true, isFirstSession: true, user: null } }],
    ['later on the first day', { firstSession: seenOn(24) }],
    ['before the user is read', { firstSession: { known: false, isFirstSession: false, user: null } }],
    ['without location', { locationAllowed: false }],
    ['without an open task that has a place', { hasPlaceTask: false }],
    ['after a no, on any phone', { firstSession: seenOn(23, { notificationRowDeclined: true }) }],
  ])('stays away %s', async (_when, input) => {
    expect((await row(input)).result.current.row).toBeNull();
  });

  it('stays away when notifications are already allowed', async () => {
    mockAllowed.mockResolvedValue(true);
    expect((await row()).result.current.row).toBeNull();
  });

  it('stays away with Nearby nudges off: a yes would bring nothing', async () => {
    mockNudges = false;
    expect((await row()).result.current.row).toBeNull();
  });

  it('stays away when the phone question was already refused elsewhere', async () => {
    mockRefused = true;
    expect((await row()).result.current.row).toBeNull();
  });

  it('× is for good', async () => {
    const { result } = await row();
    act(() => result.current.row!.decline());
    expect(result.current.row).toBeNull();
    expect(mockUpsertUser).toHaveBeenCalledWith('u1', { notificationRowDeclined: true });
  });

  it('a no to the phone question is for good too', async () => {
    mockTurnOn.mockImplementation(async () => { mockRefused = true; return false; });
    const { result } = await row();
    await act(async () => result.current.row!.accept());
    expect(result.current.row).toBeNull();
    expect(mockUpsertUser).toHaveBeenCalledWith('u1', { notificationRowDeclined: true });
  });

  it('a yes takes the row away and records no refusal', async () => {
    mockTurnOn.mockImplementation(async () => { mockTell(true); return true; });
    const { result } = await row();
    await act(async () => result.current.row!.accept());
    expect(result.current.row).toBeNull();
    expect(mockUpsertUser).not.toHaveBeenCalled();
  });

  describe('the mark on the greeting line', () => {
    it('stays away while nobody has said no, and while the row can still come', async () => {
      expect((await row()).result.current.off).toBe(false);
      expect((await row({ hasPlaceTask: false })).result.current.off).toBe(false);
    });

    it('shows after ×, in the row\'s place', async () => {
      const { result } = await row();
      act(() => result.current.row!.decline());
      expect(result.current).toEqual({ row: null, off: true });
    });

    it('shows after a no on this phone or on another one', async () => {
      expect((await row({ firstSession: seenOn(23, { notificationRowDeclined: true }) })).result.current.off).toBe(true);
      mockRefused = true;
      expect((await row()).result.current.off).toBe(true);
    });

    it('goes once notifications are allowed', async () => {
      mockRefused = true;
      const { result } = await row();
      await act(async () => mockTell(true));
      expect(result.current.off).toBe(false);
    });
  });

  it('tells the nearby search what the phone answered', async () => {
    await row();
    expect(mockUpdateAllowed).toHaveBeenLastCalledWith(false);
    await act(async () => mockTell(true));
    expect(mockUpdateAllowed).toHaveBeenLastCalledWith(true);
  });
});
