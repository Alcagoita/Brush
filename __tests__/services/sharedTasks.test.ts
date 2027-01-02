/** KAN-711: one changed task is read alone. */
const mockRead = jest.fn();
const mockSaved = jest.fn();
jest.mock('../../src/services/firestore/tasks', () => ({
  getTaskFromServer: (...a: unknown[]) => mockRead(...a), getSavedTask: (...a: unknown[]) => mockSaved(...a),
}));
const mockReport = jest.fn();
jest.mock('../../src/services/crashlytics', () => ({ reportHandledError: (...a: unknown[]) => mockReport(...a) }));

import { isShared, onSharedTaskRead, readPaintedTask, readSharedTask, tellTaskGone } from '../../src/services/sharedTasks';
import { __resetTasksDirtyForTests, consumeTasksDirty, onListsChanged } from '../../src/services/taskMutationSignal';

beforeEach(() => {
  jest.clearAllMocks();
  __resetTasksDirtyForTests();
  mockRead.mockResolvedValue({ id: 't', title: 'Shop' });
});

it('is shared from the friend\'s yes, on both sides', () => {
  expect(isShared({ sharedFrom: { uid: 'ana' } } as never)).toBe(true);
  expect(isShared({ sharedWith: { state: 'accepted' } } as never)).toBe(true);
  expect(isShared({ sharedWith: { state: 'waiting' } } as never)).toBe(false);
  expect(isShared({})).toBe(false);
});

it('a change by the friend reaches the screens, as the task is on the server', async () => {
  const heard = jest.fn();
  const stop = onSharedTaskRead(heard);
  await readSharedTask('u', 't');
  stop();
  expect(heard).toHaveBeenCalledWith('t', { id: 't', title: 'Shop' });
});

it('before Today is there, it reads everything when it opens', async () => {
  await readSharedTask('u', 't');
  expect(mockRead).not.toHaveBeenCalled();
  const reload = jest.fn();
  onListsChanged(reload)();
  expect(reload).toHaveBeenCalledTimes(1);
});

it('one painted on the watch is read from this phone, so it needs no internet (KAN-710)', async () => {
  mockSaved.mockResolvedValue({ id: 't', title: 'Shop', done: false });
  const heard = jest.fn();
  const stop = onSharedTaskRead(heard);
  await readPaintedTask('u', 't');
  stop();
  expect(heard).toHaveBeenCalledWith('t', { id: 't', title: 'Shop', done: false });
  expect(mockRead).not.toHaveBeenCalled();
});

it('one deleted on the watch leaves the screens without a read (KAN-710)', () => {
  const reload = jest.fn();
  tellTaskGone('t');
  onListsChanged(reload)();
  expect(reload).toHaveBeenCalledTimes(1);
  const heard = jest.fn();
  const stop = onSharedTaskRead(heard);
  tellTaskGone('t');
  stop();
  expect(heard).toHaveBeenCalledWith('t', null);
  expect(mockRead).not.toHaveBeenCalled();
  expect(mockSaved).not.toHaveBeenCalled();
});

it('a read that fails is made up the next time Today is on screen', async () => {
  mockRead.mockRejectedValue(new Error('offline'));
  const heard = jest.fn();
  const stop = onSharedTaskRead(heard);
  await readSharedTask('u', 't');
  stop();
  expect(heard).not.toHaveBeenCalled();
  expect(consumeTasksDirty()).toBe(true);
  expect(mockReport).toHaveBeenCalled();
});
