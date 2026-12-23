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

const mockGetTask = jest.fn();
jest.mock('../../src/services/firestore', () => ({ getTask: (...args: unknown[]) => mockGetTask(...args) }));

import { brushFromNotification } from '../../src/services/notificationBrush';
import { onBrushedFromNotification } from '../../src/services/brushSignal';

const open = { id: 't1', done: false, scheduledDate: '2026-12-24' };
const heard = jest.fn();
let stop: () => void;

beforeEach(() => {
  jest.clearAllMocks();
  mockGetTask.mockResolvedValue(open);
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
  mockGetTask.mockRejectedValue(new Error('offline'));

  await brushFromNotification('uid-1', 't1');

  expect(mockBrushTask).toHaveBeenCalledWith('uid-1', 't1', true, { task: undefined });
});

it.each([['already done', { ...open, done: true }], ['deleted', null]])(
  'does nothing for a task that is %s', async (_label, task) => {
    mockGetTask.mockResolvedValue(task);

    await brushFromNotification('uid-1', 't1');

    expect(mockBrushTask).not.toHaveBeenCalled();
    expect(heard).not.toHaveBeenCalled();
  });
