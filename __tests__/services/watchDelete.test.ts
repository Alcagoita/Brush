/** KAN-710: a task deleted on the watch leaves the phone as if deleted there. */
const mockGone = jest.fn();
const mockCancel = jest.fn();
const mockHandoff = jest.fn();
const mockReport = jest.fn();
const mockForgetSeen = jest.fn();
jest.mock('../../src/services/seenPlaces', () => ({ forgetSeen: (...args: unknown[]) => mockForgetSeen(...args) }));
jest.mock('../../src/services/sharedTasks', () => ({ tellTaskGone: (...a: unknown[]) => mockGone(...a) }));
jest.mock('../../src/services/notifications', () => ({ cancelTaskReminder: (...a: unknown[]) => mockCancel(...a) }));
jest.mock('../../src/services/datedTaskHandoff', () => ({ refreshDatedTaskHandoff: (...a: unknown[]) => mockHandoff(...a) }));
jest.mock('../../src/services/crashlytics', () => ({ reportHandledError: (...a: unknown[]) => mockReport(...a) }));

import { deletedOnWatch } from '../../src/services/watchDelete';

beforeEach(() => {
  jest.clearAllMocks();
  mockCancel.mockResolvedValue(undefined);
  mockHandoff.mockResolvedValue(undefined);
});

it('takes its row off, and its reminder and the evening notice of its day with it', async () => {
  expect(await deletedOnWatch('u', { id: 't', date: '2027-01-02' })).toBe(true);
  expect(mockForgetSeen).toHaveBeenCalledWith('u', 't');
  expect(mockGone).toHaveBeenCalledWith('t');
  expect(mockCancel).toHaveBeenCalledWith('t');
  expect(mockHandoff).toHaveBeenCalledWith('u', '2027-01-02');
});

it('has no evening notice to change without a day', async () => {
  expect(await deletedOnWatch('u', { id: 't' })).toBe(true);
  expect(mockHandoff).not.toHaveBeenCalled();
});

it('a reminder that cannot be cancelled is reported, and nothing else stops', async () => {
  mockCancel.mockRejectedValue(new Error('notifee'));
  expect(await deletedOnWatch('u', { id: 't', date: '2027-01-02' })).toBe(false);
  expect(mockReport).toHaveBeenCalledTimes(1);
  expect(mockHandoff).toHaveBeenCalled();
});
