/**
 * brushTask — KAN-415: one brush for Today and the opened day.
 * KAN-649: it asks for no points; the server counts the brush.
 */
const mockSetTaskDone = jest.fn();
const mockCancelReminder = jest.fn();
const mockRefreshHandoff = jest.fn();
const mockPutBack = jest.fn();
const mockHideMoment = jest.fn();
jest.mock('../../src/services/firestore', () => ({ setTaskDone: (...a: unknown[]) => mockSetTaskDone(...a) }));
jest.mock('../../src/services/proximity', () => ({ getActivePlaceContext: () => null }));
jest.mock('../../src/services/tripStamp', () => ({ completedTripIdFor: () => undefined }));
jest.mock('../../src/services/notifications', () => ({ cancelTaskReminder: (...a: unknown[]) => mockCancelReminder(...a) }));
jest.mock('../../src/services/datedTaskHandoff', () => ({ refreshDatedTaskHandoff: (...a: unknown[]) => mockRefreshHandoff(...a) }));
jest.mock('../../src/services/strokeFacts', () => ({ noteStroke: () => ({ facts: { fromHomeM: 3000 }, putBack: mockPutBack }) }));
jest.mock('../../src/services/moments', () => ({ hideMoment: (...a: unknown[]) => mockHideMoment(...a) }));
const mockKeepRest = jest.fn();
const mockBringRestBack = jest.fn();
jest.mock('../../src/services/listRest', () => ({
  saving: new Set(),
  keepRest: (...a: unknown[]) => mockKeepRest(...a), bringRestBack: (...a: unknown[]) => mockBringRestBack(...a),
}));

import { brushTask } from '../../src/services/brushTask';

beforeEach(() => {
  jest.clearAllMocks();
  mockSetTaskDone.mockResolvedValue({ synced: Promise.resolve() });
  mockCancelReminder.mockResolvedValue(undefined);
  mockKeepRest.mockResolvedValue(undefined);
  mockBringRestBack.mockResolvedValue(undefined);
  mockRefreshHandoff.mockResolvedValue(undefined);
});

it('saves the brush, cancels its reminder and rebuilds the dated handoff', async () => {
  await brushTask('u1', 't1', true, { task: { scheduledDate: '2026-12-05' } });
  expect(mockSetTaskDone).toHaveBeenCalledWith('u1', 't1', true, undefined, undefined, { fromHomeM: 3000 });
  expect(mockCancelReminder).toHaveBeenCalledWith('t1');
  expect(mockRefreshHandoff).toHaveBeenCalledWith('u1', '2026-12-05');
});

it('keeps the reminder when un-brushing', async () => {
  await brushTask('u1', 't1', false);
  expect(mockCancelReminder).not.toHaveBeenCalled();
});

it('carries on while the server has not answered: reminder cancelled, synced handed back (KAN-580)', async () => {
  const synced = new Promise<void>(() => {}); // offline: never answers
  mockSetTaskDone.mockResolvedValueOnce({ synced });
  const write = await brushTask('u1', 't1', true, { task: { scheduledDate: '2026-12-05' } });
  expect(write.synced).toBe(synced);
  expect(mockCancelReminder).toHaveBeenCalledWith('t1');
  expect(mockRefreshHandoff).toHaveBeenCalledWith('u1', '2026-12-05');
});

it('rebuilds the handoff when the server refuses the brush', async () => {
  mockSetTaskDone.mockResolvedValueOnce({ synced: Promise.reject(new Error('permission-denied')) });
  await brushTask('u1', 't1', true, { task: { scheduledDate: '2026-12-05' } });
  await new Promise(process.nextTick);
  expect(mockRefreshHandoff).toHaveBeenCalledTimes(2);
});

it('throws when the write fails, with no side effects', async () => {
  mockSetTaskDone.mockRejectedValueOnce(new Error('offline'));
  await expect(brushTask('u1', 't1', true)).rejects.toThrow('offline');
  expect(mockCancelReminder).not.toHaveBeenCalled();
});

it('does nothing for a keepsake: no write (KAN-416, AC 3, AC 4)', async () => {
  await brushTask('u1', 'k1', true, { task: { kind: 'keepsake' } });
  expect(mockSetTaskDone).not.toHaveBeenCalled();
});

it('puts back what it noted when the brush does not hold, now or later (KAN-684)', async () => {
  mockSetTaskDone.mockRejectedValueOnce(new Error('full'));
  await expect(brushTask('u1', 't1', true)).rejects.toThrow('full');
  expect(mockPutBack).toHaveBeenCalledTimes(1);

  mockSetTaskDone.mockResolvedValueOnce({ synced: Promise.reject(new Error('permission-denied')) });
  await brushTask('u1', 't1', true);
  await new Promise(process.nextTick);
  expect(mockPutBack).toHaveBeenCalledTimes(2);
  expect(mockHideMoment).toHaveBeenCalledWith('t1');
});

it('an undo takes its moment away, on whichever screen it happens (KAN-684)', async () => {
  await brushTask('u1', 't1', false);
  expect(mockHideMoment).toHaveBeenCalledWith('t1');
});

it('keeps the rest of a list on a brush, brings it back on undo or a refusal, and never waits on its errors (KAN-706)', async () => {
  mockKeepRest.mockRejectedValueOnce(new Error('full'));
  await brushTask('u1', 't1', true);
  expect(mockSetTaskDone).toHaveBeenCalledTimes(1);
  await brushTask('u1', 't1', false);
  expect(mockBringRestBack).toHaveBeenCalledWith('u1', 't1');

  mockBringRestBack.mockClear();
  mockSetTaskDone.mockRejectedValueOnce(new Error('full'));
  await expect(brushTask('u1', 't1', true)).rejects.toThrow('full');
  expect(mockBringRestBack).toHaveBeenCalledTimes(1);
});

it('a late refusal leaves the list to a newer brush (KAN-706)', async () => {
  let refuse!: (err: Error) => void;
  mockSetTaskDone.mockResolvedValueOnce({ synced: new Promise((_, reject) => { refuse = reject; }) });
  await brushTask('u1', 't1', true);
  await brushTask('u1', 't1', false);
  await brushTask('u1', 't1', true);
  mockBringRestBack.mockClear();
  refuse(new Error('permission-denied'));
  await new Promise(process.nextTick);
  expect(mockPutBack).toHaveBeenCalledTimes(1);
  expect(mockBringRestBack).not.toHaveBeenCalled();
});
