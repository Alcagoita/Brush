/** KAN-656 — "Shall I tell you when you're near?": when it shows, and that a no is for good. */
const mockSaveNo = jest.fn();
const mockReadNo = jest.fn();
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt:  (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));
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
  getNotificationRowDeclined: (...args: unknown[]) => mockReadNo(...args),
  setNotificationRowDeclined: (...args: unknown[]) => mockSaveNo(...args),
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
import { __resetTodayAsksForTests, noteAskAnswered } from '../../src/services/todayAsks';
import type { FirstSessionState } from '../../src/hooks/useTodayScreen/useFirstSessionGate';

const TODAY = '2026-12-24';
const seenOn = (day: number): FirstSessionState => ({
  known: true, isFirstSession: false, user: null, firstDay: `2026-12-${day}`,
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
  mockPrompts.clear();
  __resetTodayAsksForTests();
  mockSaveNo.mockResolvedValue(undefined);
  mockReadNo.mockResolvedValue(false);
});
afterAll(() => Object.defineProperty(Platform, 'OS', { value: realOS, configurable: true }));

describe('useNotificationRow', () => {
  it('shows on a later day, with location, a task with a place and no permission', async () => {
    expect((await row()).result.current.row).not.toBeNull();
  });

  it.each<[string, Partial<Input>]>([
    ['in the first session', { firstSession: { known: true, isFirstSession: true, user: null, firstDay: TODAY } }],
    ['later on the first day', { firstSession: seenOn(24) }],
    ['before the user is read', { firstSession: { known: false, isFirstSession: false, user: null } }],
    ['without location', { locationAllowed: false }],
    ['without an open task that has a place', { hasPlaceTask: false }],
  ])('stays away %s', async (_when, input) => {
    expect((await row(input)).result.current.row).toBeNull();
  });

  it('waits for another day once a different question was answered (KAN-678)', async () => {
    noteAskAnswered('u1', 'home');
    const { todayISO } = require('../../src/utils/date');
    expect((await row({ today: todayISO() })).result.current.row).toBeNull();
    expect((await row({ today: '2999-01-01' })).result.current.row).not.toBeNull();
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
    expect(mockSaveNo).toHaveBeenCalledWith('u1');
  });

  it('× holds on this phone even if the account save fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSaveNo.mockRejectedValue(new Error('denied'));
    const first = await row();
    await act(async () => first.result.current.row!.decline());
    first.unmount();
    expect((await row()).result.current).toEqual({ row: null, off: true });
  });

  it('stays away when the account cannot say whether there was a no', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockReadNo.mockRejectedValue(new Error('offline'));
    expect((await row()).result.current).toEqual({ row: null, off: false });
  });

  it('comes the next day in an app left open since the first', async () => {
    const firstSession: FirstSessionState = { known: true, isFirstSession: true, user: null, firstDay: TODAY };
    const { result, rerender } = renderHook(
      ({ today }: { today: string }) => useNotificationRow({ ...READY, firstSession, today }),
      { initialProps: { today: TODAY } },
    );
    await act(async () => {});
    expect(result.current.row).toBeNull();
    rerender({ today: '2026-12-25' });
    expect(result.current.row).not.toBeNull();
  });

  it('a no to the phone question is for good too', async () => {
    mockTurnOn.mockImplementation(async () => { mockRefused = true; return false; });
    const { result } = await row();
    await act(async () => result.current.row!.accept());
    expect(result.current.row).toBeNull();
    expect(mockSaveNo).toHaveBeenCalledWith('u1');
  });

  it('a yes takes the row away and records no refusal', async () => {
    mockTurnOn.mockImplementation(async () => { mockTell(true); return true; });
    const { result } = await row();
    await act(async () => result.current.row!.accept());
    expect(result.current.row).toBeNull();
    expect(mockSaveNo).not.toHaveBeenCalled();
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
      mockReadNo.mockResolvedValue(true);
      expect((await row()).result.current).toEqual({ row: null, off: true });
      mockPrompts.clear();
  __resetTodayAsksForTests();
      mockReadNo.mockResolvedValue(false);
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
