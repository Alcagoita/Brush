/**
 * brushTask — KAN-415: one brush for Today and the opened day.
 */
const mockSetTaskDone = jest.fn();
const mockCancelReminder = jest.fn();
const mockRefreshHandoff = jest.fn();
const mockRewards = jest.fn();
const mockChallenges = jest.fn();
jest.mock('../../src/services/firestore', () => ({ setTaskDone: (...a: unknown[]) => mockSetTaskDone(...a) }));
jest.mock('../../src/services/proximity', () => ({ getActivePlaceContext: () => null }));
jest.mock('../../src/services/tripStamp', () => ({ completedTripIdFor: () => undefined }));
jest.mock('../../src/services/notifications', () => ({ cancelTaskReminder: (...a: unknown[]) => mockCancelReminder(...a) }));
jest.mock('../../src/services/datedTaskHandoff', () => ({ refreshDatedTaskHandoff: (...a: unknown[]) => mockRefreshHandoff(...a) }));
jest.mock('../../src/services/rewardFunctions', () => ({ processTaskCompletionRewards: (...a: unknown[]) => mockRewards(...a) }));
jest.mock('../../src/services/challenges', () => ({
  getActiveChallengesForUser: (...a: unknown[]) => mockChallenges(...a),
  incrementCompletedCount: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../src/hooks/useTodayScreen/debugFlags', () => ({ DEBUG_DISABLE_BACKGROUND: false }));

import { InteractionManager } from 'react-native';
import { brushTask } from '../../src/services/brushTask';

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(InteractionManager, 'runAfterInteractions').mockImplementation(((cb: () => void) => { cb(); }) as never);
  mockSetTaskDone.mockResolvedValue({ synced: Promise.resolve() });
  mockCancelReminder.mockResolvedValue(undefined);
  mockRefreshHandoff.mockResolvedValue(undefined);
  mockRewards.mockResolvedValue({ totalPoints: 12 });
  mockChallenges.mockResolvedValue([]);
});

it('saves the brush, cancels its reminder, rebuilds the dated handoff and awards points', async () => {
  const onPoints = jest.fn();
  await brushTask('u1', 't1', true, { task: { scheduledDate: '2026-12-05' }, onPoints });
  expect(mockSetTaskDone).toHaveBeenCalledWith('u1', 't1', true, undefined, undefined);
  expect(mockCancelReminder).toHaveBeenCalledWith('t1');
  expect(mockRefreshHandoff).toHaveBeenCalledWith('u1', '2026-12-05');
  expect(mockRewards).toHaveBeenCalledWith('t1', expect.any(Number));
  await new Promise(process.nextTick);
  expect(onPoints).toHaveBeenCalledWith(12);
});

it('awards nothing for a birthday task, nor for un-brushing', async () => {
  await brushTask('u1', 't1', true, { task: { kind: 'birthday' } });
  await brushTask('u1', 't1', false);
  expect(mockRewards).not.toHaveBeenCalled();
  expect(mockCancelReminder).toHaveBeenCalledTimes(1);
});

it('carries on while the server has not answered: reminder cancelled, synced handed back (KAN-580)', async () => {
  const synced = new Promise<void>(() => {}); // offline: never answers
  mockSetTaskDone.mockResolvedValueOnce({ synced });
  const write = await brushTask('u1', 't1', true, { task: { scheduledDate: '2026-12-05' } });
  expect(write.synced).toBe(synced);
  expect(mockCancelReminder).toHaveBeenCalledWith('t1');
  expect(mockRefreshHandoff).toHaveBeenCalledWith('u1', '2026-12-05');
});

it('asks for points and challenges only once the server holds the brush (KAN-580)', async () => {
  let answer: () => void = () => {};
  mockSetTaskDone.mockResolvedValueOnce({ synced: new Promise<void>(resolve => { answer = resolve; }) });
  await brushTask('u1', 't1', true);
  await new Promise(process.nextTick);
  expect(mockRewards).not.toHaveBeenCalled();
  expect(mockChallenges).not.toHaveBeenCalled();

  answer();
  await new Promise(process.nextTick);
  expect(mockRewards).toHaveBeenCalledWith('t1', expect.any(Number));
  expect(mockChallenges).toHaveBeenCalledWith('u1');
});

it('never asks for points or challenges when the server refuses the brush, and rebuilds the handoff', async () => {
  mockSetTaskDone.mockResolvedValueOnce({ synced: Promise.reject(new Error('permission-denied')) });
  await brushTask('u1', 't1', true, { task: { scheduledDate: '2026-12-05' } });
  await new Promise(process.nextTick);
  expect(mockRewards).not.toHaveBeenCalled();
  expect(mockChallenges).not.toHaveBeenCalled();
  expect(mockRefreshHandoff).toHaveBeenCalledTimes(2);
});

it('throws when the write fails, with no side effects', async () => {
  mockSetTaskDone.mockRejectedValueOnce(new Error('offline'));
  await expect(brushTask('u1', 't1', true)).rejects.toThrow('offline');
  expect(mockCancelReminder).not.toHaveBeenCalled();
  expect(mockRewards).not.toHaveBeenCalled();
});

it('does nothing for a keepsake: no write, no points (KAN-416, AC 3, AC 4)', async () => {
  await brushTask('u1', 'k1', true, { task: { kind: 'keepsake' } });
  expect(mockSetTaskDone).not.toHaveBeenCalled();
  expect(mockRewards).not.toHaveBeenCalled();
  expect(mockChallenges).not.toHaveBeenCalled();
});
