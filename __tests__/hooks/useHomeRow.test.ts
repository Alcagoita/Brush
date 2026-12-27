/** KAN-678 — "Help around home, even offline?": when it shows, and when it is done for good. */
const mockSaveClosed = jest.fn();
const mockReadClosed = jest.fn();
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt:  (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));
jest.mock('../../src/services/firestore', () => ({
  getHomeRowClosed: (...args: unknown[]) => mockReadClosed(...args),
  setHomeRowClosed: (...args: unknown[]) => mockSaveClosed(...args),
}));
let mockOffline = false;
jest.mock('../../src/hooks/useOfflineCoverage', () => ({ useOfflineCoverage: () => ({ offline: mockOffline }) }));

import { act, renderHook } from '@testing-library/react-native';
import { useHomeRow } from '../../src/hooks/useHomeRow';
import { __resetHomeLocation, setHomeLocation } from '../../src/services/home';
import { __resetTodayAsksForTests, noteAskAnswered } from '../../src/services/todayAsks';
import type { FirstSessionState } from '../../src/hooks/useTodayScreen/useFirstSessionGate';

const TODAY = '2026-12-24';
const HOME = { address: 'Rua A', lat: 38.7, lng: -9.1 };
const seenOn = (day: number): FirstSessionState => ({ known: true, isFirstSession: false, user: null, firstDay: `2026-12-${day}` });
type Input = Parameters<typeof useHomeRow>[0];
const READY: Input = {
  uid: 'u1', firstSession: seenOn(21), today: TODAY, locationAllowed: true, lantern: 'outside',
  hasPlaceTask: true, dayOutToday: false, hintShowing: false, slotFree: true,
};
async function row(input: Partial<Input> = {}) {
  const hook = renderHook((props: Input) => useHomeRow(props), { initialProps: { ...READY, ...input } });
  await act(async () => {});
  return hook;
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(`${TODAY}T10:00:00`), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.clearAllMocks();
  mockPrompts.clear();
  mockOffline = false;
  mockSaveClosed.mockResolvedValue(undefined);
  mockReadClosed.mockResolvedValue(false);
  __resetTodayAsksForTests();
  __resetHomeLocation();
  setHomeLocation(null);
});
afterEach(() => jest.useRealTimers());

it('comes on the fourth day, without a home', async () => {
  expect((await row()).result.current).not.toBeNull();
});

it.each<[string, Partial<Input>]>([
  ['on the third day', { firstSession: seenOn(22) }],
  ['before the user is read', { firstSession: { known: false, isFirstSession: false, user: null } }],
  ['without location', { locationAllowed: false }],
  ['in a centre', { lantern: 'mall' }],
  ['on a trip', { lantern: 'trip' }],
  ['without an open task that has a place', { hasPlaceTask: false }],
  ['with a day out today', { dayOutToday: true }],
  ['while the Lantern shows its own hint', { hintShowing: true }],
])('stays away %s', async (_when, input) => {
  expect((await row(input)).result.current).toBeNull();
});

it('stays away with no connection: the address search needs one', async () => {
  mockOffline = true;
  expect((await row()).result.current).toBeNull();
});

it('stays away until we know there is no home', async () => {
  __resetHomeLocation();
  expect((await row()).result.current).toBeNull();
});

it('× is for good, on the phone and on the account', async () => {
  const first = await row();
  act(() => first.result.current!.decline());
  expect(first.result.current).toBeNull();
  expect(mockSaveClosed).toHaveBeenCalledWith('u1');
  first.unmount();
  expect((await row({ today: '2026-12-26' })).result.current).toBeNull();
});

it('a no from another phone holds here', async () => {
  mockReadClosed.mockResolvedValue(true);
  expect((await row()).result.current).toBeNull();
});

it('opening the search and coming back without an address is not a no', async () => {
  const { result, rerender } = await row();
  act(() => result.current!.opened());
  rerender({ ...READY });
  expect(result.current).not.toBeNull();
  expect(mockSaveClosed).not.toHaveBeenCalled();
});

it('leaves when a home is set, and clearing it later does not bring it back', async () => {
  const { result } = await row();
  act(() => setHomeLocation(HOME));
  expect(result.current).toBeNull();
  expect(mockSaveClosed).toHaveBeenCalledTimes(1);
  act(() => setHomeLocation(null));
  expect(result.current).toBeNull();
});

it('stops after three days on which it really showed', async () => {
  const { result, rerender } = await row();
  rerender({ ...READY, today: '2026-12-25', slotFree: false });
  rerender({ ...READY, today: '2026-12-26' });
  rerender({ ...READY, today: '2026-12-27' });
  expect(result.current).not.toBeNull();
  rerender({ ...READY, today: '2026-12-28' });
  expect(result.current).toBeNull();
  expect(mockSaveClosed).toHaveBeenCalledTimes(1);
});

it('waits for another day once a different question was answered', async () => {
  noteAskAnswered('u1', 'notifications');
  const { result, rerender } = await row();
  expect(result.current).toBeNull();
  rerender({ ...READY, today: '2026-12-25' });
  expect(result.current).not.toBeNull();
});
