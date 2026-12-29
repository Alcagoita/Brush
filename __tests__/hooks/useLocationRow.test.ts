/** KAN-641 — "I can't see where you are": when it shows, and that hiding it is for good. */
let mockAccess: { allowed: boolean | null; asking: boolean };
const mockTurnOn = jest.fn();
const mockAskFromLantern = jest.fn();
jest.mock('../../src/services/locationAccess', () => ({
  useLocationAccess: () => mockAccess,
  turnOnLocation: () => mockTurnOn(),
  askLocationFromLantern: () => mockAskFromLantern(),
}));
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt:  (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));

import { act, renderHook } from '@testing-library/react-native';
import { useLocationRow } from '../../src/hooks/useLocationRow';

const row = (input: Partial<Parameters<typeof useLocationRow>[0]> = {}) =>
  renderHook(() => useLocationRow({ uid: 'u1', tasksLoading: false, hasPlaceTask: true, ...input }));

beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.clear();
  mockAccess = { allowed: false, asking: false };
});

it('shows while location is off and an open task has a place', () => {
  const { result } = row();
  act(() => result.current.row?.turnOn());
  expect(mockTurnOn).toHaveBeenCalledTimes(1);
});

it('stays away without an open task that has a place', () => {
  expect(row({ hasPlaceTask: false }).result.current.row).toBeNull();
});

it.each([
  ['location is on', { allowed: true, asking: false }],
  ['the phone has not answered yet', { allowed: null, asking: false }],
  ['the question is on the screen', { allowed: false, asking: true }],
])('stays away while %s', (_when, access) => {
  mockAccess = access;
  expect(row().result.current.row).toBeNull();
});

it('goes away once location is on', () => {
  const { result, rerender } = row();
  expect(result.current.row).not.toBeNull();
  mockAccess = { allowed: true, asking: false };
  rerender({});
  expect(result.current.row).toBeNull();
});

it('hidden, it stays hidden, also after a restart', () => {
  const first = row();
  act(() => first.result.current.row?.hide());
  expect(first.result.current.row).toBeNull();
  first.unmount();
  expect(row().result.current.row).toBeNull();
});

describe('the mark beside the greeting', () => {
  it('takes the place of the hidden row, and goes once location is on', () => {
    const { result, rerender } = row();
    expect(result.current.off).toBe(false); // the row itself says it
    act(() => result.current.row?.hide());
    expect(result.current.off).toBe(true);
    mockAccess = { allowed: true, asking: false };
    rerender({});
    expect(result.current.off).toBe(false);
  });

  it('stays away when the row was never hidden, with or without a task for it', () => {
    expect(row({ hasPlaceTask: false }).result.current.off).toBe(false);
  });
});

describe('the Lantern offering it (KAN-695)', () => {
  it('only without an open task that has a place, and a tap asks', () => {
    expect(row().result.current.ask).toBeNull();
    const { result } = row({ hasPlaceTask: false });
    act(() => result.current.ask?.());
    expect(mockAskFromLantern).toHaveBeenCalledTimes(1);
  });

  it('waits until the tasks are known', () => {
    expect(row({ hasPlaceTask: false, tasksLoading: true }).result.current.ask).toBeNull();
  });

  it.each([
    ['location is on', { allowed: true, asking: false }],
    ['the phone has not answered yet', { allowed: null, asking: false }],
    ['the question is on the screen', { allowed: false, asking: true }],
  ])('stays away while %s', (_when, access) => {
    mockAccess = access;
    expect(row({ hasPlaceTask: false }).result.current.ask).toBeNull();
  });

  it('leaves it to the mark once the row was hidden', () => {
    const first = row();
    act(() => first.result.current.row?.hide());
    first.unmount();
    const { result } = row({ hasPlaceTask: false });
    expect([result.current.ask, result.current.off]).toEqual([null, true]);
  });
});
