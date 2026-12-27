/** KAN-682 — "I need an update": the row, and the mark that takes its place once hidden. */
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt:  (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));

import { act, renderHook } from '@testing-library/react-native';
import { useUpdateRow } from '../../src/hooks/useUpdateRow';
import { __resetAppUpdateForTests, noteUpdateNeeded } from '../../src/services/appUpdate';

const run = () => renderHook(() => useUpdateRow());

beforeEach(() => {
  mockPrompts.clear();
  __resetAppUpdateForTests();
});

it('shows nothing until something is refused', () => {
  const { result } = run();
  expect(result.current).toEqual({ row: null, hidden: false });
  act(() => noteUpdateNeeded());
  expect(result.current.row).not.toBeNull();
  expect(result.current.hidden).toBe(false);
});

it('hidden, the mark takes its place, also after a restart', () => {
  noteUpdateNeeded();
  const first = run();
  act(() => first.result.current.row?.hide());
  expect(first.result.current).toEqual({ row: null, hidden: true });
  first.unmount();
  expect(run().result.current).toEqual({ row: null, hidden: true });
});

it('hidden in an older version, the row comes back when this one needs an update too', () => {
  mockPrompts.set('updateRowHidden', '0.1.0');
  noteUpdateNeeded();
  expect(run().result.current.row).not.toBeNull();
});
