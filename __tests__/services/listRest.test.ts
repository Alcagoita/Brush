/** KAN-706 — brushing, undoing and what is kept, against a small copy of the phone's own data. */
const mockDocs = new Map<string, Record<string, any>>();
const mockGone = Symbol('delete');
const mockSet = (path: string, patch: Record<string, any>) => {
  const next = structuredClone(mockDocs.get(path) ?? {});
  for (const [key, value] of Object.entries(patch)) {
    const parts = key.split('.');
    const last = parts.pop()!;
    const at = parts.reduce((into, part) => (into[part] ??= {}), next);
    if (value === mockGone) { delete at[last]; } else { at[last] = value; }
  }
  mockDocs.set(path, next);
};
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: () => ({}),
  collection: (_db: unknown, ...path: string[]) => path.join('/'),
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  getDocFromCache: async (path: string) => {
    if (!mockDocs.has(path)) { throw new Error('not on the phone'); }
    return { id: path.split('/').pop(), exists: () => true, data: () => mockDocs.get(path) };
  },
  updateDoc: async (path: string, patch: Record<string, any>) => mockSet(path, patch),
  deleteDoc: async (path: string) => { mockDocs.delete(path); },
  deleteField: () => mockGone,
  increment: (by: number) => by,
  writeBatch: () => {
    const all: (() => void)[] = [];
    return {
      set: (path: string, data: Record<string, any>, options?: { merge: boolean }) => all.push(() => {
        const old = options?.merge ? mockDocs.get(path) : undefined;
        mockDocs.set(path, { ...old, ...data, list: { ...old?.list, ...data.list } });
      }),
      update: (path: string, patch: Record<string, any>) => all.push(() => mockSet(path, patch)),
      delete: (path: string) => all.push(() => mockDocs.delete(path)),
      commit: async () => all.forEach(write => write()),
    };
  },
  Timestamp: { now: () => 5 },
}));
jest.mock('../../src/services/proximity', () => ({ getActivePlaceContext: () => null }));
jest.mock('../../src/services/tripStamp', () => ({ completedTripIdFor: () => undefined }));
const mockCancelReminder = jest.fn(async (..._a: unknown[]) => {});
const mockRemind = jest.fn(async (..._a: unknown[]) => {});
jest.mock('../../src/services/notifications', () => ({
  cancelTaskReminder: (...a: unknown[]) => mockCancelReminder(...a), scheduleTaskReminder: (...a: unknown[]) => mockRemind(...a),
}));
const mockPrompts = new Map<string, unknown>();
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, other: unknown) => mockPrompts.get(key) ?? other,
  writePrompt: (key: string, value: unknown) => { mockPrompts.set(key, value); },
}));
jest.mock('../../src/services/datedTaskHandoff', () => ({ refreshDatedTaskHandoff: async () => {} }));
jest.mock('../../src/services/strokeFacts', () => ({ noteStroke: () => ({ facts: {}, putBack: () => {} }) }));
jest.mock('../../src/services/moments', () => ({ hideMoment: () => {} }));

import { brushTask } from '../../src/services/brushTask';
import { onBrushAsked, onTasksChanged } from '../../src/services/brushSignal';
import { editListLines, setLinePainted } from '../../src/services/firestore/taskLists';
import { bringRestBack, keepRest, saving } from '../../src/services/listRest';
import { finishPaintedList, leaveList, listChanged } from '../../src/services/leaveList';
import { useToastStore } from '../../src/store/toastStore';

const at = (id: string) => `users/u/tasks/${id}`;
const kept = () => mockDocs.get(at('t~2'));
const texts = (doc?: Record<string, any>) => Object.values(doc?.list ?? {}).map((l: any) => `${l.painted ? '✓' : ''}${l.text}`);
const toast = () => useToastStore.getState();
const write = (...words: string[]) => mockDocs.set(at('t'), {
  title: 'Go to the supermarket', poi: 'supermarket', done: false,
  list: Object.fromEntries(words.map((w, i) => [`l${i}`, { text: w.replace('✓', ''), at: i, ...(w[0] === '✓' && { painted: true }) }])),
});

beforeEach(() => { mockDocs.clear(); mockPrompts.clear(); jest.clearAllMocks(); toast().hideToast(); });

it('keeps the two not painted as a new task named by the place', async () => {
  write('✓Milk', '✓Eggs', '✓Bread', '✓Soap', 'Rice', 'Tomatoes');
  const told: any[] = [];
  const stop = onTasksChanged(change => told.push(change));
  await brushTask('u', 't', true);
  stop();
  expect(kept()).toMatchObject({ title: 'Supermarket', poi: 'supermarket', done: false });
  expect(texts(kept())).toEqual(['Rice', 'Tomatoes']);
  expect(mockDocs.get(at('t'))!.done).toBe(true);
  expect(toast().message).toBe('I kept rice and tomatoes for next time.');
  expect(told).toEqual([{ added: expect.objectContaining({ id: 't~2' }) }]);
});

it('"No need" lets them go', async () => {
  write('✓Milk', 'Rice');
  await brushTask('u', 't', true);
  toast().action!.onPress();
  expect(kept()).toBeUndefined();
});

it.each([['none', ['Milk', 'Rice']], ['every one', ['✓Milk', '✓Rice']]])('keeps nothing with %s painted', async (_, words) => {
  write(...words);
  await brushTask('u', 't', true);
  expect(mockDocs.size).toBe(1 + 1); // the task and the day's count
  expect(kept()).toBeUndefined();
  expect(toast().message).toBeNull();
});

it('undoing brings the task back once, with its lines, and no second copy', async () => {
  write('✓Milk', 'Rice', 'Salt');
  await brushTask('u', 't', true);
  setLinePainted('u', 't~2', 'l1', true); // painted there meanwhile
  await brushTask('u', 't', false);
  expect(kept()).toBeUndefined();
  expect(texts(mockDocs.get(at('t')))).toEqual(['✓Milk', '✓Rice', 'Salt']);
  expect(mockDocs.get(at('t'))).toMatchObject({ done: false });
  expect(mockDocs.get(at('t'))).not.toHaveProperty('restKept');
  expect(toast().message).toBeNull();
  await brushTask('u', 't', true);
  expect(texts(kept())).toEqual(['Salt']);
});

it('leaves a kept task that was brushed itself', async () => {
  write('✓Milk', 'Rice');
  await brushTask('u', 't', true);
  await brushTask('u', 't~2', true);
  await brushTask('u', 't', false);
  expect(kept()).toMatchObject({ done: true });
  mockSet(at('t'), { 'list.l1.painted': false });
  await brushTask('u', 't', true);
  expect(kept()).toMatchObject({ done: true });
  expect(texts(mockDocs.get(at('t~3')))).toEqual(['Rice']);
});

it('keeps once, however often it is asked (a brush from the watch)', async () => {
  write('✓Milk', 'Rice');
  await keepRest('u', 't', true); // not brushed: nothing yet
  expect(kept()).toBeUndefined();
  mockSet(at('t'), { done: true });
  await keepRest('u', 't', true);
  expect(texts(kept())).toEqual(['Rice']);
  toast().action!.onPress();
  await keepRest('u', 't', true);
  expect(kept()).toBeUndefined();
});

it('puts the lines back after an undo on the watch, but never in the middle of a brush', async () => {
  write('✓Milk', 'Rice');
  await brushTask('u', 't', true);
  await bringRestBack('u', 't', true); // still brushed
  expect(texts(kept())).toEqual(['Rice']);
  mockSet(at('t'), { done: false });
  saving.add('t');
  await bringRestBack('u', 't', true);
  expect(texts(kept())).toEqual(['Rice']);
  saving.delete('t');
  await bringRestBack('u', 't', true);
  expect(kept()).toBeUndefined();
  expect(mockDocs.get(at('t'))).not.toHaveProperty('restKept');
});

it('undoing one task leaves the message of another', async () => {
  write('✓Milk', 'Rice');
  mockDocs.set(at('o'), structuredClone(mockDocs.get(at('t'))!));
  await brushTask('u', 't', true);
  await brushTask('u', 'o', true);
  await brushTask('u', 't', false);
  expect(toast().message).toBe('I kept rice for next time.');
  await brushTask('u', 'o', false);
  expect(toast().message).toBeNull();
});

it('paints one line by its own path, so another phone\'s change stays', async () => {
  write('Milk', 'Eggs');
  setLinePainted('u', 't', 'l0', true);
  setLinePainted('u', 't', 'l1', true);
  setLinePainted('u', 't', 'l0', false);
  expect(texts(mockDocs.get(at('t')))).toEqual(['Milk', '✓Eggs']);
});

describe('leaving the list screen', () => {
  const list = () => mockDocs.get(at('t'))!.list;
  const task = () => ({ id: 't', ...mockDocs.get(at('t')) }) as any;
  const settle = () => new Promise(resolve => setTimeout(resolve, 0));
  const brush = jest.fn(async (id: string) => { await brushTask('u', id, true); return true; });
  let stop: () => void;
  beforeEach(() => { stop = onBrushAsked(brush); });
  afterEach(() => stop());

  it('everything painted: the task is done, once, and nothing is kept', async () => {
    write('Milk', 'Rice');
    const opened = list();
    setLinePainted('u', 't', 'l0', true);
    setLinePainted('u', 't', 'l1', true);
    await leaveList('u', 't', opened, list());
    expect(brush).toHaveBeenCalledTimes(1);
    expect(mockDocs.get(at('t'))!.done).toBe(true);
    expect(kept()).toBeUndefined();
    expect(toast().message).toBeNull();
  });

  it('some painted: the same task waits, and says so', async () => {
    write('Milk', 'Rice', 'Tomatoes');
    const opened = list();
    setLinePainted('u', 't', 'l0', true);
    await leaveList('u', 't', opened, list());
    expect(brush).not.toHaveBeenCalled();
    expect(kept()).toBeUndefined();
    expect(texts(mockDocs.get(at('t')))).toEqual(['✓Milk', 'Rice', 'Tomatoes']);
    expect(toast().message).toBe('I kept rice and tomatoes for next time.');
  });

  it('"No need" ends it with nothing kept, and an undo brings every line back', async () => {
    write('Milk', 'Rice');
    const opened = list();
    setLinePainted('u', 't', 'l0', true);
    await leaveList('u', 't', opened, list());
    toast().action!.onPress();
    await settle();
    expect(mockDocs.get(at('t'))!.done).toBe(true);
    expect(kept()).toBeUndefined();
    await brushTask('u', 't', false);
    expect(texts(mockDocs.get(at('t')))).toEqual(['✓Milk', 'Rice']);
    // Brushed again without "No need", the rest is kept as always.
    await brushTask('u', 't', true);
    expect(texts(kept())).toEqual(['Rice']);
  });

  it.each([
    ['nothing painted', ['Milk', 'Rice'], ['Milk', 'Rice']],
    ['only added to, with nothing painted', ['Milk'], ['Milk', 'Rice']],
    ['opened again and left as it was', ['✓Milk', 'Rice'], ['✓Milk', 'Rice']],
    ['paint taken off', ['✓Milk', '✓Eggs', 'Rice'], ['✓Milk', 'Eggs', 'Rice']],
  ])('%s: nothing happens and nothing is said', async (_, before, after) => {
    write(...before);
    const opened = list();
    write(...after);
    await leaveList('u', 't', opened, list());
    expect(brush).not.toHaveBeenCalled();
    expect(toast().message).toBeNull();
  });

  it('a thing added to a half-painted list is said', async () => {
    write('✓Milk');
    const opened = list();
    write('✓Milk', 'Rice');
    await leaveList('u', 't', opened, list());
    expect(toast().message).toBe('I kept rice for next time.');
  });

  it('a task deleted or brushed elsewhere meanwhile is left alone', async () => {
    write('✓Milk');
    const last = list();
    mockSet(at('t'), { done: true });
    await leaveList('u', 't', {}, last);
    mockDocs.clear();
    await leaveList('u', 't', {}, last);
    expect(brush).not.toHaveBeenCalled();
  });

  it('the app closed with everything painted: done at the next opening, and only then', async () => {
    write('Milk');
    const before = task();
    setLinePainted('u', 't', 'l0', true);
    listChanged('u', before, task());
    await finishPaintedList('someone else');
    expect(brush).not.toHaveBeenCalled();
    await finishPaintedList('u');
    expect(mockDocs.get(at('t'))!.done).toBe(true);
    // Undone on Today, it is not brushed again by itself.
    await brushTask('u', 't', false);
    await finishPaintedList('u');
    expect(brush).toHaveBeenCalledTimes(1);
    expect(mockDocs.get(at('t'))!.done).toBe(false);
  });

  it('paint taken off before the app closed: still waiting', async () => {
    write('✓Milk');
    const before = task();
    write('Milk');
    listChanged('u', task(), before);
    listChanged('u', before, task());
    await finishPaintedList('u');
    expect(brush).not.toHaveBeenCalled();
    expect(toast().message).toBeNull();
  });

  it('sends no reminder while everything is painted, and puts it back after', () => {
    const open = { id: 't', title: 'Shop', scheduledDate: '2027-01-02', time: '10:00', list: { a: { text: 'Milk', at: 1 } } } as any;
    const painted = { ...open, list: { a: { text: 'Milk', at: 1, painted: true } } };
    listChanged('u', open, painted);
    expect(mockCancelReminder).toHaveBeenCalledWith('t');
    listChanged('u', painted, open);
    expect(mockRemind).toHaveBeenCalledWith({ taskId: 't', taskTitle: 'Shop', date: '2027-01-02', time: '10:00' });
  });
});

it('the form writes only what it changed, so paint from another phone stays', () => {
  write('Milk', 'Eggs', 'Rice');
  const before = structuredClone(mockDocs.get(at('t'))!.list);
  setLinePainted('u', 't', 'l1', true);
  editListLines('u', 't', before, { l0: before.l0, l1: { ...before.l1, text: 'Brown eggs' }, n: { text: 'Salt', at: 9 } });
  expect(texts(mockDocs.get(at('t')))).toEqual(['Milk', '✓Brown eggs', 'Salt']);
});
