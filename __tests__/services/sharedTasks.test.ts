/** KAN-711: a shared list changes on the server, and one changed task is read alone. */
const mockAsk = jest.fn();
const mockRead = jest.fn();
const mockSaved = jest.fn();
jest.mock('../../src/services/friends', () => ({
  change: (action: string, data: object) => mockAsk(action, data), friendsErrorMessage: () => 'too many', isListFull: (err: any) => !!err?.details?.listFull,
}));
jest.mock('../../src/services/firestore/tasks', () => ({
  getTaskFromServer: (...a: unknown[]) => mockRead(...a), getSavedTask: (...a: unknown[]) => mockSaved(...a),
}));
const mockReport = jest.fn();
jest.mock('../../src/services/crashlytics', () => ({ reportHandledError: (...a: unknown[]) => mockReport(...a) }));

import { COPY } from '../../src/constants/copy';
import { NeedsConnectionError } from '../../src/services/connection';
import {
  changeSharedList, isShared, listChangeBetween, onSharedTaskRead, readPaintedTask, readSharedTask, sharedListProblem, TaskGoneError, tellTaskGone,
} from '../../src/services/sharedTasks';
import { __resetTasksDirtyForTests, consumeTasksDirty, onListsChanged } from '../../src/services/taskMutationSignal';

beforeEach(() => {
  jest.clearAllMocks();
  __resetTasksDirtyForTests();
  mockAsk.mockResolvedValue({});
  mockRead.mockResolvedValue({ id: 't', title: 'Shop' });
});

it('is shared from the friend\'s yes, on both sides', () => {
  expect(isShared({ sharedFrom: { uid: 'ana' } } as never)).toBe(true);
  expect(isShared({ sharedWith: { state: 'accepted' } } as never)).toBe(true);
  expect(isShared({ sharedWith: { state: 'waiting' } } as never)).toBe(false);
  expect(isShared({})).toBe(false);
});

it('settles once the server has it, and the screens get the task as it is there', async () => {
  const heard = jest.fn();
  const stop = onSharedTaskRead(heard);
  await changeSharedList('u', 't', { remove: ['a'] }, 'c1');
  stop();
  expect(mockAsk).toHaveBeenCalledWith('changeList', { taskId: 't', changeId: 'c1', remove: ['a'] });
  expect(heard).toHaveBeenCalledWith('t', { id: 't', title: 'Shop' });
});

it('no answer in time is no connection; a late one still reaches the screens', async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick'] });
  const heard = jest.fn();
  const stop = onSharedTaskRead(heard);
  let answer!: (value: object) => void;
  mockAsk.mockReturnValue(new Promise(resolve => { answer = resolve; }));
  const failed = changeSharedList('u', 't', { remove: ['a'] }, 'c1').catch(err => err);
  await jest.advanceTimersByTimeAsync(5_000);
  expect(await failed).toBeInstanceOf(NeedsConnectionError);
  expect(sharedListProblem(await failed)).toBe(COPY.taskList.needsConnection);
  answer({});
  await jest.advanceTimersByTimeAsync(0);
  expect(heard).toHaveBeenCalledTimes(1);
  stop();
  jest.useRealTimers();
});

it('a task that is gone was not changed: the screens hear it, and so does whoever asked', async () => {
  mockAsk.mockResolvedValue({ gone: true });
  mockRead.mockResolvedValue(null);
  const heard = jest.fn();
  const stop = onSharedTaskRead(heard);
  await expect(changeSharedList('u', 't', { remove: ['a'] }, 'c1')).rejects.toBeInstanceOf(TaskGoneError);
  stop();
  expect(heard).toHaveBeenCalledWith('t', null);
});

it('says a refusal as what it is, and a server that is down as no connection', () => {
  expect(sharedListProblem({ code: 'functions/resource-exhausted' })).toBe('too many');
  expect(sharedListProblem({ code: 'functions/failed-precondition', details: { listFull: true } })).toBe('too many');
  expect(sharedListProblem({ code: 'functions/internal' })).toBe(COPY.taskList.needsConnection);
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

describe('what a form changed', () => {
  const before = { a: { text: 'Milk', at: 1, painted: true, paintedAt: 5 }, b: { text: 'Eggs', at: 2 } };
  it('nothing', () => expect(listChangeBetween(before, before)).toBeNull());
  it('only what differs', () => {
    const n = { text: 'Salt', at: 3 };
    expect(listChangeBetween(before, { a: { ...before.a, text: 'Oat milk' }, n })).toEqual({ add: { n }, edit: { a: 'Oat milk' }, remove: ['b'] });
  });
  it('another place takes the list with it, unless there is none on either side', () => {
    expect(listChangeBetween(before, {}, { poi: 'cafe' })).toEqual({ place: { poi: 'cafe' }, add: {} });
    expect(listChangeBetween(undefined, {}, { poi: 'cafe' })).toBeNull();
  });
});
