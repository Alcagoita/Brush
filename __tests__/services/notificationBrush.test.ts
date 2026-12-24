/**
 * KAN-648 — "Already done" on a nearby alert brushes like the app does.
 */

const mockCancel = jest.fn().mockResolvedValue(undefined);
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: { cancelNotification: (...args: unknown[]) => mockCancel(...args) },
}));

const mockBrushTask = jest.fn().mockResolvedValue({ synced: Promise.resolve() });
jest.mock('../../src/services/brushTask', () => ({ brushTask: (...args: unknown[]) => mockBrushTask(...args) }));

const mockGetSavedTask = jest.fn();
jest.mock('../../src/services/firestore', () => ({ getSavedTask: (...args: unknown[]) => mockGetSavedTask(...args) }));

import { brushFromNotification } from '../../src/services/notificationBrush';
import { onBrushedFromNotification } from '../../src/services/brushSignal';

const open = { id: 't1', done: false, scheduledDate: '2026-12-24' };
const heard = jest.fn();
let stop: () => void;

beforeEach(() => {
  jest.clearAllMocks();
  mockGetSavedTask.mockResolvedValue(open);
  stop = onBrushedFromNotification(heard);
});
afterEach(() => stop());

it('brushes the task with no place, clears the alert and tells the screens', async () => {
  await brushFromNotification('uid-1', 't1', 'nearby-places');

  expect(mockBrushTask).toHaveBeenCalledWith('uid-1', 't1', true, { task: open });
  expect(mockCancel).toHaveBeenCalledWith('nearby-places');
  expect(heard).toHaveBeenCalledWith('t1');
});

it('still brushes when the task cannot be read', async () => {
  mockGetSavedTask.mockRejectedValue(new Error('offline'));

  await brushFromNotification('uid-1', 't1');

  expect(mockBrushTask).toHaveBeenCalledWith('uid-1', 't1', true, { task: undefined });
});

it('writes nothing for a task done elsewhere, but tells the screens', async () => {
  mockGetSavedTask.mockResolvedValue({ ...open, done: true });

  await brushFromNotification('uid-1', 't1');

  expect(mockBrushTask).not.toHaveBeenCalled();
  expect(heard).toHaveBeenCalledWith('t1');
});

it('does nothing for a deleted task', async () => {
  mockGetSavedTask.mockResolvedValue(null);

  await brushFromNotification('uid-1', 't1');

  expect(mockBrushTask).not.toHaveBeenCalled();
  expect(heard).not.toHaveBeenCalled();
});

it('holds the handler until points are in, so a closed app is not ended first', async () => {
  let pointsIn!: () => void;
  mockBrushTask.mockResolvedValueOnce({
    synced: Promise.resolve(),
    rewarded: new Promise<void>(resolve => { pointsIn = resolve; }),
  });
  let returned = false;
  const call = brushFromNotification('uid-1', 't1').then(() => { returned = true; });
  await new Promise(resolve => setImmediate(resolve));
  expect(returned).toBe(false);
  expect(heard).toHaveBeenCalled();

  pointsIn();
  await call;
  expect(returned).toBe(true);
});
