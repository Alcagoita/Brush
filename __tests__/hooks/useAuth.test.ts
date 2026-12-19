/**
 * KAN-583 — useAuth: the first screen never waits long for a fresh sign-in token.
 */
import { act, renderHook } from '@testing-library/react-native';

let mockListener: ((user: unknown) => Promise<void>) | null = null;
jest.mock('@react-native-firebase/auth', () => ({}));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({}),
  onAuthStateChanged: (_auth: unknown, listener: (user: unknown) => Promise<void>) => {
    mockListener = listener;
    return () => {};
  },
}));
jest.mock('../../src/services/crashlytics', () => ({ setCrashlyticsUser: jest.fn() }));

import { TOKEN_WAIT_MS, useAuth } from '../../src/hooks/useAuth';

beforeEach(() => {
  jest.useFakeTimers();
  mockListener = null;
});
afterEach(() => jest.useRealTimers());

it('stops waiting for a token that never comes after TOKEN_WAIT_MS', async () => {
  const user = { uid: 'u1', getIdToken: () => new Promise(() => {}) };
  const { result } = renderHook(() => useAuth());
  act(() => { void mockListener!(user); });
  expect(result.current.loading).toBe(true);

  await act(async () => { jest.advanceTimersByTime(TOKEN_WAIT_MS); });
  expect(result.current.loading).toBe(false);
  expect(result.current.user).toBe(user);
});

it('goes on at once when the token is ready', async () => {
  const user = { uid: 'u1', getIdToken: () => Promise.resolve('token') };
  const { result } = renderHook(() => useAuth());
  await act(async () => { await mockListener!(user); });
  expect(result.current.loading).toBe(false);
});

it('a failed token read still lets the app go on', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const user = { uid: 'u1', getIdToken: () => Promise.reject(new Error('network')) };
  const { result } = renderHook(() => useAuth());
  await act(async () => { await mockListener!(user); });
  expect(result.current.loading).toBe(false);
  warn.mockRestore();
});

it('an older event still waiting never replaces a newer sign-out', async () => {
  const user = { uid: 'u1', getIdToken: () => new Promise(() => {}) };
  const { result } = renderHook(() => useAuth());
  act(() => { void mockListener!(user); });
  await act(async () => { await mockListener!(null); });
  expect(result.current.user).toBeNull();

  await act(async () => { jest.advanceTimersByTime(TOKEN_WAIT_MS); });
  expect(result.current.user).toBeNull();
});

it('clears its wait when unmounted', async () => {
  const user = { uid: 'u1', getIdToken: () => new Promise(() => {}) };
  const { unmount } = renderHook(() => useAuth());
  act(() => { void mockListener!(user); });
  unmount();
  expect(jest.getTimerCount()).toBe(0);
});
