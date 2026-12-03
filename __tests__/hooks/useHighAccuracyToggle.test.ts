/**
 * KAN-515 / KAN-521 — the Profile switch opens and closes the window, and
 * warns first when the battery is low.
 */
import { act, renderHook } from '@testing-library/react-native';

const mockOpen = jest.fn();
const mockClose = jest.fn();
let mockUntil: number | null = null;
jest.mock('../../src/services/highAccuracy', () => ({
  openHighAccuracyWindow: (...args: unknown[]) => mockOpen(...args),
  closeHighAccuracyWindow: (...args: unknown[]) => mockClose(...args),
  useHighAccuracyUntil: () => mockUntil,
}));
const mockLow = jest.fn();
jest.mock('../../src/services/battery', () => ({ isBatteryLow: () => mockLow() }));
let mockSignedIn: string | null = 'uid-1';
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: mockSignedIn ? { uid: mockSignedIn } : null }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));

import { useHighAccuracyToggle } from '../../src/hooks/useHighAccuracyToggle';

const mockShowDialog = jest.fn();
jest.mock('../../src/services/dialog', () => ({ showDialog: (...args: unknown[]) => mockShowDialog(...args) }));
const buttons = () => mockShowDialog.mock.calls[0][0].actions as { label: string; onPress?: () => void }[];

beforeEach(() => {
  jest.clearAllMocks();
  mockUntil = null;
  mockSignedIn = 'uid-1';
  mockLow.mockResolvedValue(false);
});

const flip = async (value: boolean) => {
  const { result } = renderHook(() => useHighAccuracyToggle());
  await act(async () => { await result.current.toggle(value); });
  return result;
};

it('is on exactly while a window is open', () => {
  expect(renderHook(() => useHighAccuracyToggle()).result.current.enabled).toBe(false);
  mockUntil = 123;
  const { result } = renderHook(() => useHighAccuracyToggle());
  expect(result.current).toMatchObject({ enabled: true, until: 123 });
});

it('opens the window straight away with a healthy battery', async () => {
  await flip(true);
  expect(mockOpen).toHaveBeenCalledWith('uid-1');
  expect(mockShowDialog).not.toHaveBeenCalled();
});

it('closes it when switched off', async () => {
  await flip(false);
  expect(mockClose).toHaveBeenCalledWith('uid-1');
});

it('warns first when the battery is low, and opens nothing until the user says so', async () => {
  mockLow.mockResolvedValue(true);
  await flip(true);
  expect(mockShowDialog.mock.calls[0][0].title).toBe('Careful with your battery');
  expect(mockOpen).not.toHaveBeenCalled();
  expect(buttons().map(b => b.label)).toEqual(['Not now', 'Turn it on']);

  act(() => { buttons()[1].onPress?.(); });
  expect(mockOpen).toHaveBeenCalledWith('uid-1', { batteryWarned: true });
});

it('does not open when the switch went off while the battery was being read', async () => {
  let resolve: (low: boolean) => void = () => {};
  mockLow.mockReturnValueOnce(new Promise<boolean>(r => { resolve = r; }));
  const { result } = renderHook(() => useHighAccuracyToggle());
  let pending: Promise<void> = Promise.resolve();
  act(() => { pending = result.current.toggle(true); });
  await act(async () => { await result.current.toggle(false); });
  await act(async () => { resolve(false); await pending; });
  expect(mockOpen).not.toHaveBeenCalled();
});

it('opens nothing when the account changed while the battery was being read', async () => {
  let resolve: (low: boolean) => void = () => {};
  mockLow.mockReturnValueOnce(new Promise<boolean>(r => { resolve = r; }));
  const { result } = renderHook(() => useHighAccuracyToggle());
  let pending: Promise<void> = Promise.resolve();
  act(() => { pending = result.current.toggle(true); });
  mockSignedIn = 'someone-else';
  await act(async () => { resolve(false); await pending; });
  expect(mockOpen).not.toHaveBeenCalled();
});

it('opens nothing when the account changed while the warning was open', async () => {
  mockLow.mockResolvedValue(true);
  await flip(true);
  mockSignedIn = null;
  act(() => { buttons()[1].onPress?.(); });
  expect(mockOpen).not.toHaveBeenCalled();
});
