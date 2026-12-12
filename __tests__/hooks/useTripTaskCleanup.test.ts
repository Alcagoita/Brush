/**
 * KAN-601 — finished trips are checked each time the app is opened.
 */
import { renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

const mockEnd = jest.fn();
jest.mock('../../src/services/tripTasks', () => ({ reconcileTripTasks: (uid: string) => mockEnd(uid) }));
jest.mock('../../src/services/taskMutationSignal', () => ({ consumeTasksDirty: jest.fn() }));

import { useTripTaskCleanup } from '../../src/hooks/useTripTaskCleanup';

const flush = () => new Promise(resolve => setImmediate(resolve));
let onChange: (state: string) => void;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    onChange = listener as (state: string) => void;
    return { remove: jest.fn() } as never;
  });
});

it('checks on mount and on return to the foreground, and refreshes only when tasks changed', async () => {
  mockEnd.mockResolvedValueOnce(0).mockResolvedValueOnce(2);
  const onRemoved = jest.fn();
  renderHook(() => useTripTaskCleanup('uid', false, onRemoved));
  await flush();
  expect(onRemoved).not.toHaveBeenCalled();

  onChange('active');
  await flush();
  expect(mockEnd).toHaveBeenCalledTimes(2);
  expect(onRemoved).toHaveBeenCalledTimes(1);

  onChange('background');
  expect(mockEnd).toHaveBeenCalledTimes(2);
});

it('does nothing when signed out', () => {
  renderHook(() => useTripTaskCleanup(undefined, false, jest.fn()));
  expect(mockEnd).not.toHaveBeenCalled();
});

it('checks once more when the first position is in', () => {
  mockEnd.mockResolvedValue(0);
  const onChanged = jest.fn();
  const { rerender } = renderHook((located: boolean) => useTripTaskCleanup('uid', located, onChanged), { initialProps: false });
  rerender(true);
  rerender(true);
  expect(mockEnd).toHaveBeenCalledTimes(2);
});
