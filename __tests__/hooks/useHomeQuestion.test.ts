/** KAN-678 — whether the Lantern may ask "Where's home?", and what ends it. */
const mockSaveClosed = jest.fn();
const mockReadClosed = jest.fn();
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt:  (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));
jest.mock('../../src/services/firestore', () => ({
  getHomeQuestionClosed: (...args: unknown[]) => mockReadClosed(...args),
  setHomeQuestionClosed: (...args: unknown[]) => mockSaveClosed(...args),
}));
let mockOffline = false;
jest.mock('../../src/hooks/useOfflineCoverage', () => ({ useOfflineCoverage: () => ({ offline: mockOffline }) }));

import { act, renderHook } from '@testing-library/react-native';
import { useHomeQuestion } from '../../src/hooks/useHomeQuestion';
import { __resetHomeLocation, setHomeLocation } from '../../src/services/home';

const HOME = { address: 'Rua A', lat: 38.7, lng: -9.1 };
async function question() {
  const hook = renderHook(() => useHomeQuestion('u1'));
  await act(async () => {});
  return hook;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.clear();
  mockOffline = false;
  mockSaveClosed.mockResolvedValue(undefined);
  mockReadClosed.mockResolvedValue(false);
  __resetHomeLocation();
  setHomeLocation(null);
});

it('asks without a home', async () => {
  expect((await question()).result.current.ask).toBe(true);
});

it('does not ask until we know there is no home, nor before the account has answered', async () => {
  __resetHomeLocation();
  expect((await question()).result.current.ask).toBe(false);
  setHomeLocation(null);
  mockReadClosed.mockReturnValue(new Promise(() => {}));
  expect((await question()).result.current.ask).toBe(false);
});

it('waits for a connection, then asks', async () => {
  mockOffline = true;
  const { result, rerender } = await question();
  expect(result.current.ask).toBe(false);
  mockOffline = false;
  await act(async () => rerender({}));
  expect(result.current.ask).toBe(true);
});

it('a no is for good, on the phone and on the account', async () => {
  const first = await question();
  act(() => first.result.current.decline());
  expect(first.result.current.ask).toBe(false);
  expect(mockSaveClosed).toHaveBeenCalledWith('u1');
  first.unmount();
  expect((await question()).result.current.ask).toBe(false);
});

it('a no from another phone holds here', async () => {
  mockReadClosed.mockResolvedValue(true);
  expect((await question()).result.current.ask).toBe(false);
});

it('a home ends it, and clearing the home later does not bring it back', async () => {
  const { result } = await question();
  act(() => setHomeLocation(HOME));
  expect(result.current.ask).toBe(false);
  expect(mockSaveClosed).toHaveBeenCalledTimes(1);
  act(() => setHomeLocation(null));
  expect(result.current.ask).toBe(false);
});
