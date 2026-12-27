/** KAN-641 — "I can't see where you are": when it shows, and that hiding it is for good. */
let mockAccess: { allowed: boolean | null; asking: boolean };
const mockTurnOn = jest.fn();
jest.mock('../../src/services/locationAccess', () => ({
  useLocationAccess: () => mockAccess,
  turnOnLocation: () => mockTurnOn(),
}));
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt:  (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));

import { act, renderHook } from '@testing-library/react-native';
import { useLocationRow } from '../../src/hooks/useLocationRow';

const row = (input: Partial<Parameters<typeof useLocationRow>[0]> = {}) =>
  renderHook(() => useLocationRow({ uid: 'u1', hasPlaceTask: true, ...input }));

beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.clear();
  mockAccess = { allowed: false, asking: false };
});

it('shows while location is off and an open task has a place', () => {
  const { result } = row();
  act(() => result.current?.turnOn());
  expect(mockTurnOn).toHaveBeenCalledTimes(1);
});

it('stays away without an open task that has a place', () => {
  expect(row({ hasPlaceTask: false }).result.current).toBeNull();
});

it.each([
  ['location is on', { allowed: true, asking: false }],
  ['the phone has not answered yet', { allowed: null, asking: false }],
  ['the question is on the screen', { allowed: false, asking: true }],
])('stays away while %s', (_when, access) => {
  mockAccess = access;
  expect(row().result.current).toBeNull();
});

it('goes away once location is on', () => {
  const { result, rerender } = row();
  expect(result.current).not.toBeNull();
  mockAccess = { allowed: true, asking: false };
  rerender({});
  expect(result.current).toBeNull();
});

it('hidden, it stays hidden, also after a restart', () => {
  const first = row();
  act(() => first.result.current?.hide());
  expect(first.result.current).toBeNull();
  first.unmount();
  expect(row().result.current).toBeNull();
});
