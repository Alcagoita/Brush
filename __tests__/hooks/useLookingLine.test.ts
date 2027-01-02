/** KAN-720 — the Lantern says it is still checking, or that it couldn't. */
import { act, renderHook } from '@testing-library/react-native';
import { LOOKING_DELAY_MS, useLookingLine } from '../../src/hooks/useLookingLine';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

const base = { waiting: true, looking: true, noAnswer: false, search: () => Promise.resolve(true) };
const show = (over: Partial<typeof base> = {}) => renderHook((props: typeof base) => useLookingLine(props), { initialProps: { ...base, ...over } });
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

it('says it is checking only once the search takes a moment', () => {
  const { result } = show();
  wait(LOOKING_DELAY_MS - 1);
  expect(result.current.line).toBeNull();
  wait(1);
  expect(result.current.line).toBe('looking');
});

it('leaves as soon as the search ends, or Nearby has something', () => {
  const { result, rerender } = show();
  wait(LOOKING_DELAY_MS);
  rerender({ ...base, looking: false });
  expect(result.current.line).toBeNull();
  rerender(base);
  expect(result.current.line).toBeNull();
  wait(LOOKING_DELAY_MS);
  rerender({ ...base, waiting: false });
  expect(result.current.line).toBeNull();
});

it('says it could not check, only while Nearby is empty', () => {
  const { result, rerender } = show({ looking: false, noAnswer: true });
  expect(result.current.line).toBe('noAnswer');
  rerender({ ...base, looking: false, noAnswer: true, waiting: false });
  expect(result.current.line).toBeNull();
});

it('answers "Try again" at once', async () => {
  let end: (ok: boolean) => void = () => {};
  const search = jest.fn(() => new Promise<boolean>(resolve => { end = resolve; }));
  const { result, rerender } = show({ looking: false, noAnswer: true, search });
  act(() => { result.current.tryAgain(); });
  expect(search).toHaveBeenCalledTimes(1);
  rerender({ ...base, noAnswer: true, search });
  expect(result.current.line).toBe('looking');
  await act(async () => { end(true); });
  rerender({ ...base, looking: false, noAnswer: true, search });
  expect(result.current.line).toBe('noAnswer');
});
