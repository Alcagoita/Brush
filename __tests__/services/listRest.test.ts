/** KAN-706 — brushing, undoing and leaving the list, against a small copy of the phone's own data. */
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
  Timestamp: { now: () => 5, fromDate: (date: Date) => date.getTime() },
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
import { brushing, onBrushAsked } from '../../src/services/brushSignal';
import { editListLines, joinTask, setLinePainted } from '../../src/services/firestore/taskLists';
import { listLines } from '../../src/services/taskList';
import { doneListChanged, finishPaintedList, leaveDoneList, leaveList, listChanged } from '../../src/services/leaveList';
import { useToastStore } from '../../src/store/toastStore';

const at = (id: string) => `users/u/tasks/${id}`;
const tasks = () => [...mockDocs.keys()].filter(path => path.startsWith(at('')));
const texts = (doc?: Record<string, any>) => Object.values(doc?.list ?? {}).map((l: any) => `${l.painted ? '✓' : ''}${l.text}`);
const toast = () => useToastStore.getState();
const write = (...words: string[]) => mockDocs.set(at('t'), {
  title: 'Go to the supermarket', poi: 'supermarket', done: false,
  list: Object.fromEntries(words.map((w, i) => [`l${i}`, { text: w.replace('✓', ''), at: i, ...(w[0] === '✓' && { painted: true }) }])),
});

beforeEach(() => { mockDocs.clear(); mockPrompts.clear(); jest.clearAllMocks(); toast().hideToast(); });

it.each([
  ['none', ['Milk', 'Rice']], ['some', ['✓Milk', 'Rice']], ['all', ['✓Milk', '✓Rice']],
])('brushing the task with %s of it painted is done: nothing kept or said, and an undo has the same lines', async (_, words) => {
  write(...words);
  const before = structuredClone(mockDocs.get(at('t'))!.list);
  await brushTask('u', 't', true);
  expect(mockDocs.get(at('t'))).toMatchObject({ done: true, list: before });
  expect(tasks()).toEqual([at('t')]);
  expect(toast().message).toBeNull();
  await brushTask('u', 't', false);
  expect(mockDocs.get(at('t'))).toMatchObject({ done: false, list: before });
  expect(tasks()).toEqual([at('t')]);
});

it('a brush and its undo at once: still being saved until both are on the phone', async () => {
  write('Milk');
  const both = [brushTask('u', 't', true), brushTask('u', 't', false)];
  expect(brushing.get('t')).toBe(2);
  await Promise.all(both);
  expect(brushing.has('t')).toBe(false);
});

it('paints one line by its own path, so another phone\'s change stays', async () => {
  write('Milk', 'Eggs');
  setLinePainted('u', 't', 'l0', true);
  setLinePainted('u', 't', 'l1', true);
  setLinePainted('u', 't', 'l0', false);
  expect(texts(mockDocs.get(at('t')))).toEqual(['Milk', '✓Eggs']);
});

it('joins two tasks in the one waiting: its notes and its painted things stay, and it is one task (KAN-707)', () => {
  mockDocs.set(at('t'), { title: 'Buy shoes', poi: 'store', done: false, description: 'size 42', list: { a: { text: 'Laces', at: 1, painted: true } } });
  joinTask('u', { id: 't', ...mockDocs.get(at('t')) } as any,
    { title: 'Shoe shop', things: ['Polish', 'Insoles'], place: { poi: 'store', storeSubtype: 'shoes' } });
  expect(tasks()).toEqual([at('t')]);
  expect(mockDocs.get(at('t'))).toMatchObject({ title: 'Shoe shop', poi: 'store', storeSubtype: 'shoes', done: false, description: 'size 42' });
  expect(texts(mockDocs.get(at('t')))).toEqual(['✓Laces', 'Polish', 'Insoles']);
  joinTask('u', { id: 't', ...mockDocs.get(at('t')) } as any, { title: 'Shoe shop', things: ['Socks'], notes: 'size 42\nBuy shoes', place: { poi: 'store' } });
  expect(mockDocs.get(at('t'))!.description).toBe('size 42\nBuy shoes');
});

describe('leaving the list screen', () => {
  const list = () => mockDocs.get(at('t'))!.list;
  const task = () => ({ id: 't', ...mockDocs.get(at('t')) }) as any;
  const settle = () => new Promise(resolve => setTimeout(resolve, 0));
  const brush = jest.fn(async (id: string, done: boolean) => { await brushTask('u', id, done); return true; });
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
    expect(tasks()).toEqual([at('t')]);
    expect(toast().message).toBeNull();
  });

  it('some painted: the same task waits, and says so', async () => {
    write('Milk', 'Rice', 'Tomatoes');
    const opened = list();
    setLinePainted('u', 't', 'l0', true);
    await leaveList('u', 't', opened, list());
    expect(brush).not.toHaveBeenCalled();
    expect(tasks()).toEqual([at('t')]);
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
    expect(tasks()).toEqual([at('t')]);
    await brushTask('u', 't', false);
    expect(texts(mockDocs.get(at('t')))).toEqual(['✓Milk', 'Rice']);
  });

  it('brushed from Today while the message is up: the message goes', async () => {
    write('Milk', 'Rice');
    const opened = list();
    setLinePainted('u', 't', 'l0', true);
    await leaveList('u', 't', opened, list());
    await brushTask('u', 'other', true);
    expect(toast().message).toBe('I kept rice for next time.');
    await brushTask('u', 't', true);
    expect(toast().message).toBeNull();
    expect(tasks()).toContain(at('t'));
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

  it('the app closed with two lists painted, one over the other: both are done', async () => {
    write('✓Milk');
    mockDocs.set(at('o'), structuredClone(mockDocs.get(at('t'))!));
    const open = (id: string) => ({ ...task(), id, list: { l0: { text: 'Milk', at: 0 } } });
    listChanged('u', open('t'), task());
    listChanged('u', open('o'), { ...task(), id: 'o' });
    await finishPaintedList('u');
    expect([mockDocs.get(at('t'))!.done, mockDocs.get(at('o'))!.done]).toEqual([true, true]);
    await finishPaintedList('u');
    expect(brush).toHaveBeenCalledTimes(2);
  });

  it('the phone could not read the task: tried again at the next opening', async () => {
    write('✓Milk');
    listChanged('u', { ...task(), list: { l0: { text: 'Milk', at: 0 } } }, task());
    const saved = mockDocs.get(at('t'))!;
    mockDocs.delete(at('t')); // the read throws
    await finishPaintedList('u');
    expect(brush).not.toHaveBeenCalled();
    mockDocs.set(at('t'), saved);
    await finishPaintedList('u');
    expect(mockDocs.get(at('t'))!.done).toBe(true);
  });

  it('a reminder set on the form with everything still painted is cancelled again', () => {
    write('✓Milk');
    listChanged('u', task(), { ...task(), scheduledDate: '2027-01-02', time: '10:00' });
    expect(mockCancelReminder).toHaveBeenCalledWith('t');
    expect(mockRemind).not.toHaveBeenCalled();
  });

  // KAN-713: the summary of a done task.
  describe('a done task', () => {
    const done = (...words: string[]) => { write(...words); mockSet(at('t'), { done: true }); };
    const change = (opened: any, id: string, painted: boolean) => {
      setLinePainted('u', 't', id, painted);
      doneListChanged('u', 't', opened, list());
    };

    it('paint taken off one thing: the task waits again, once, with that thing still to get', async () => {
      done('✓Milk', '✓Rice');
      const opened = list();
      change(opened, 'l1', false);
      expect(mockDocs.get(at('t'))!.done).toBe(true);
      await leaveDoneList('u', 't', opened, list());
      expect(mockDocs.get(at('t'))!.done).toBe(false);
      expect(texts(mockDocs.get(at('t')))).toEqual(['✓Milk', 'Rice']);
      await finishPaintedList('u');
      expect(brush.mock.calls).toEqual([['t', false]]);
    });

    it.each([
      ['painted again before leaving', ['✓Milk', '✓Rice'], [['l1', false], ['l1', true]]],
      ['one never painted is painted now', ['✓Milk', 'Rice'], [['l1', true]]],
      ['nothing touched, with one never painted', ['✓Milk', 'Rice'], []],
    ] as [string, string[], [string, boolean][]][])('%s: it stays done', async (_, words, changes) => {
      done(...words);
      const opened = list();
      changes.forEach(([id, painted]) => change(opened, id, painted));
      await leaveDoneList('u', 't', opened, list());
      await finishPaintedList('u');
      expect(brush).not.toHaveBeenCalled();
      expect(mockDocs.get(at('t'))!.done).toBe(true);
    });

    it('the app closed with paint taken off: it waits again at the next opening', async () => {
      done('✓Milk');
      change(list(), 'l0', false);
      await finishPaintedList('u');
      expect(mockDocs.get(at('t'))!.done).toBe(false);
      await finishPaintedList('u');
      expect(brush).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['painted again', ['✓Milk', '✓Rice', 'Salt']], ['taken out', ['✓Milk']],
    ])('the app closed, and the thing was %s elsewhere: it stays done, for good', async (_, words) => {
      done('✓Milk', '✓Rice', 'Salt');
      change(list(), 'l1', false);
      done(...words);
      await finishPaintedList('u');
      done('✓Milk', 'Rice');
      await finishPaintedList('u');
      expect(brush).not.toHaveBeenCalled();
    });

    it('marked as not done meanwhile: left alone', async () => {
      done('✓Milk');
      const opened = list();
      change(opened, 'l0', false);
      mockSet(at('t'), { done: false });
      await leaveDoneList('u', 't', opened, list());
      expect(brush).not.toHaveBeenCalled();
    });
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
  editListLines('u', 't', before, { l0: before.l0, l1: { ...before.l1, text: 'Brown eggs' }, n: { text: 'Salt', at: 9 } }, 'mini_market');
  expect(texts(mockDocs.get(at('t')))).toEqual(['Milk', '✓Brown eggs', 'Salt']);
  // Where it was written for, so it does not follow the task to another place.
  expect(mockDocs.get(at('t'))!.list.n).toEqual({ text: 'Salt', at: 9, for: 'supermarket' });
});

it('a line corrected here and taken out on another phone stays out', () => {
  write('Milk', 'Eggs');
  const before = structuredClone(mockDocs.get(at('t'))!.list);
  mockSet(at('t'), { 'list.l1': mockGone });
  editListLines('u', 't', before, { ...before, l1: { ...before.l1, text: 'Brown eggs' } }, 'supermarket');
  expect(listLines(mockDocs.get(at('t')) as never).map(line => line.text)).toEqual(['Milk']);
});
