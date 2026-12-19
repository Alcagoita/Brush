/** KAN-508 — the light's first-days hint: when it shows, and what it writes. */
const mockUpsertUser = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/firestore', () => ({
  upsertUser: (...args: unknown[]) => mockUpsertUser(...args),
}));

import { act, renderHook } from '@testing-library/react-native';
import { LANTERN_HINT_OPENS, lanternHintOwed, useLanternHint } from '../../src/hooks/useLanternHint';
import type { FirstSessionState } from '../../src/hooks/useTodayScreen/useFirstSessionGate';
import type { User } from '../../src/types';

const seen = (user: Partial<User> = {}): FirstSessionState => ({ known: true, isFirstSession: false, user: user as User });

beforeEach(() => jest.clearAllMocks());

describe('lanternHintOwed', () => {
  it('owes the hint for opens 1 to 5 after the first session, not the 6th', () => {
    expect(LANTERN_HINT_OPENS).toBe(5);
    for (let opens = 0; opens < 5; opens++) { expect(lanternHintOwed(opens, false)).toBe(true); }
    expect(lanternHintOwed(5, false)).toBe(false);
  });

  it('owes nothing once the light was tapped', () => {
    expect(lanternHintOwed(0, true)).toBe(false);
  });
});

describe('useLanternHint', () => {
  it('shows nothing in the first session, and writes nothing', () => {
    const { result } = renderHook(() => useLanternHint('u1', { known: true, isFirstSession: true, user: null }, true));
    expect(result.current.show).toBe(false);
    expect(mockUpsertUser).not.toHaveBeenCalled();
  });

  it('waits for the first-session read to answer', () => {
    const { result } = renderHook(() => useLanternHint('u1', { known: false, isFirstSession: false, user: null }, true));
    expect(result.current.show).toBe(false);
    expect(mockUpsertUser).not.toHaveBeenCalled();
  });

  it('shows on an open after it and counts that open, once', () => {
    const { result, rerender } = renderHook(
      ({ resolved }: { resolved: boolean }) => useLanternHint('u1', seen({ lanternHintOpens: 2 }), resolved),
      { initialProps: { resolved: true } },
    );
    expect(result.current.show).toBe(true);
    rerender({ resolved: false });
    rerender({ resolved: true });
    expect(mockUpsertUser).toHaveBeenCalledTimes(1);
    expect(mockUpsertUser).toHaveBeenCalledWith('u1', { lanternHintOpens: 3 });
  });

  it('does not count, or show, while the light has no place (unset, locating)', () => {
    const { result } = renderHook(() => useLanternHint('u1', seen(), false));
    expect(result.current.show).toBe(false);
    expect(mockUpsertUser).not.toHaveBeenCalled();
  });

  it('shows nothing on the sixth open', () => {
    const { result } = renderHook(() => useLanternHint('u1', seen({ lanternHintOpens: 5 }), true));
    expect(result.current.show).toBe(false);
    expect(mockUpsertUser).not.toHaveBeenCalled();
  });

  it('shows nothing after a tap on an earlier open', () => {
    const { result } = renderHook(() => useLanternHint('u1', seen({ lanternHintOpens: 1, lanternTapped: true }), true));
    expect(result.current.show).toBe(false);
  });

  it('goes on the first tap, and remembers it once', () => {
    const { result } = renderHook(() => useLanternHint('u1', seen({ lanternHintOpens: 0 }), true));
    expect(result.current.show).toBe(true);
    act(() => result.current.onLanternTap());
    act(() => result.current.onLanternTap());
    expect(result.current.show).toBe(false);
    expect(mockUpsertUser).toHaveBeenCalledWith('u1', { lanternTapped: true });
    expect(mockUpsertUser.mock.calls.filter(c => (c[1] as Partial<User>).lanternTapped)).toHaveLength(1);
  });
});
