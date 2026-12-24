/** KAN-363 — active tasks are filtered, never rolled or deleted by time. */

const mockGetDocs = jest.fn();
const mockGetDocsFromCache = jest.fn();
const mockUpdateDoc = jest.fn().mockResolvedValue(undefined);
const mockWhere = jest.fn((...args: unknown[]) => args);
const mockQuery = jest.fn((...args: unknown[]) => args);

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  collection: jest.fn(() => ({ _type: 'collection' })),
  doc: jest.fn(() => ({ _type: 'doc' })),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  getDocsFromCache: (...args: unknown[]) => mockGetDocsFromCache(...args),
  getDoc: jest.fn(),
  addDoc: jest.fn(),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  deleteDoc: jest.fn(),
  deleteField: jest.fn(),
  setDoc: jest.fn(),
  writeBatch: jest.fn(),
  query: (...args: unknown[]) => mockQuery(...args),
  where: (...args: unknown[]) => mockWhere(...args),
  orderBy: jest.fn(),
  Timestamp: { now: jest.fn(() => ({ _isNow: true })), fromDate: (date: Date) => date },
  runTransaction: jest.fn(),
}));

import { ensureCurrentDay, getSavedActiveTasks, resolveDatedTaskHandoff, rolloverIncompleteTasks } from '../../src/services/firestore';

function doc(id: string, data: Record<string, unknown>) {
  return { id, data: () => data };
}

describe('KAN-475 legacy hair_care tasks', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads a task saved as Google hair_care as the catalog hairdresser', async () => {
    mockGetDocs.mockResolvedValue({ docs: [
      doc('old', { title: 'Cabeleireiro', category: 'personal', done: false, poi: 'hair_care', createdAt: { toMillis: () => 1 } }),
      doc('new', { title: 'Barbearia', category: 'personal', done: false, poi: 'barber', createdAt: { toMillis: () => 2 } }),
    ] });

    const result = await ensureCurrentDay('uid-1', '2026-06-16');

    expect(result.tasks.map(task => [task.id, task.poi])).toEqual([['old', 'hairdresser'], ['new', 'barber']]);
  });

  it('reads every old Google spelling as our type (KAN-477)', async () => {
    const legacy: [string, string][] = [
      ['gas_station', 'gas'], ['post_office', 'post'], ['coffee_shop', 'cafe'],
      ['grocery_store', 'supermarket'], ['fitness_center', 'gym'], ['pub', 'bar'],
      ['ice_cream_shop', 'ice_cream'], ['beauty_salon', 'salon'], ['bus_station', 'bus'],
      ['doctor', 'clinic'], ['dentist', 'dentist'],
    ];
    mockGetDocs.mockResolvedValue({ docs: legacy.map(([poi], i) =>
      doc(`t${i}`, { title: poi, category: 'errands', done: false, poi, createdAt: { toMillis: () => i } })) });

    const result = await ensureCurrentDay('uid-1', '2026-06-16');

    expect(result.tasks.map(task => task.poi)).toEqual(legacy.map(([, expected]) => expected));
  });

  it('never treats an inherited name as a legacy mapping', async () => {
    mockGetDocs.mockResolvedValue({ docs: [
      doc('odd', { title: 'Odd', category: 'personal', done: false, poi: 'constructor', createdAt: { toMillis: () => 1 } }),
    ] });

    const result = await ensureCurrentDay('uid-1', '2026-06-16');

    expect(result.tasks[0].poi).toBe('constructor');
  });
});

describe('KAN-363 active-list date behavior', () => {
  const TODAY = '2026-06-16';

  beforeEach(() => jest.clearAllMocks());

  it('keeps a legacy task active even when its old required date has passed', async () => {
    mockGetDocs.mockResolvedValue({ docs: [doc('legacy', {
      title: 'Buy milk', category: 'errands', done: false,
      date: '2026-06-01', createdAt: { toMillis: () => 1 },
    })] });

    const result = await ensureCurrentDay('uid-1', TODAY);

    expect(result.tasks.map(task => task.id)).toEqual(['legacy']);
    await expect(result.persistence).resolves.toBeUndefined();
  });

  it('shows a task on its selected day and hides it only after that day passes', async () => {
    mockGetDocs.mockResolvedValue({ docs: [
      doc('today', { title: 'Today', category: 'errands', done: false, scheduledDate: TODAY, createdAt: { toMillis: () => 1 } }),
      doc('future', { title: 'Future', category: 'errands', done: false, scheduledDate: '2026-06-17', createdAt: { toMillis: () => 2 } }),
      doc('past', { title: 'Past', category: 'errands', done: false, scheduledDate: '2026-06-15', createdAt: { toMillis: () => 3 } }),
    ] });

    const result = await ensureCurrentDay('uid-1', TODAY);

    expect(result.tasks.map(task => task.id)).toEqual(['today', 'future']);
    expect(mockWhere).toHaveBeenCalledWith('done', '==', false);
  });

  it('does not delete a task merely because time passed, including birthdays', async () => {
    mockGetDocs.mockResolvedValue({ docs: [doc('birthday', {
      title: 'Happy birthday', category: 'personal', done: false,
      kind: 'birthday', scheduledDate: '2026-06-15', createdAt: { toMillis: () => 1 },
    })] });

    const result = await ensureCurrentDay('uid-1', TODAY);

    expect(result.tasks).toEqual([]);
    await expect(result.persistence).resolves.toBeUndefined();
  });

  it('keeps the retired rollover export as a no-op for legacy callers', async () => {
    await rolloverIncompleteTasks('uid-1', TODAY);
    expect(mockGetDocs).not.toHaveBeenCalled();
  });

  it('uses a normal queued write for an end-of-day action instead of a transaction', async () => {
    await resolveDatedTaskHandoff('uid-1', 'task-1', TODAY, 'tomorrow', '2026-06-17', TODAY);

    expect(mockUpdateDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        scheduledDate: '2026-06-17',
        originalScheduledDate: TODAY,
        dateHandoff: expect.objectContaining({ date: TODAY, outcome: 'tomorrow' }),
      }),
    );
  });
});

describe('KAN-646 a brushed task stays until its day ends', () => {
  const TODAY = '2026-06-16';
  const at = (day: number, hour: number) => ({ toDate: () => new Date(2026, 5, day, hour) });
  const open = doc('open', { title: 'Open', done: false, createdAt: { toMillis: () => 2 } });
  const brushedToday = doc('brushed', { title: 'Brushed', done: true, completedAt: at(16, 0), createdAt: { toMillis: () => 1 } });
  const brushedYesterday = doc('old', { title: 'Old', done: true, completedAt: at(15, 23), createdAt: { toMillis: () => 3 } });
  const keepsake = doc('memory', { title: 'Memory', done: true, kind: 'keepsake', completedAt: at(16, 9), createdAt: { toMillis: () => 4 } });

  /** The open-tasks query filters on `done`; the other one is the brushed-today range. */
  const answer = async (q: unknown[]) => ({
    docs: JSON.stringify(q).includes('completedAt') ? [brushedToday, brushedYesterday, keepsake] : [open],
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetDocs.mockImplementation(answer);
    mockGetDocsFromCache.mockImplementation(answer);
  });

  it('is still there when the server list is read again', async () => {
    const result = await ensureCurrentDay('uid-1', TODAY);

    expect(result.tasks.map(task => task.id)).toEqual(['brushed', 'open']);
    expect(mockWhere).toHaveBeenCalledWith('completedAt', '>=', new Date(2026, 5, 16));
    expect(mockWhere).toHaveBeenCalledWith('completedAt', '<', new Date(2026, 5, 17));
  });

  it('is there in the phone\'s own copy too', async () => {
    const tasks = await getSavedActiveTasks('uid-1', TODAY);

    expect(tasks.map(task => task.id)).toEqual(['brushed', 'open']);
  });

  it('still gives the open tasks when the brushed read fails', async () => {
    const failBrushed = async (q: unknown[]) => {
      if (JSON.stringify(q).includes('completedAt')) { throw new Error('unavailable'); }
      return { docs: [open] };
    };
    mockGetDocs.mockImplementation(failBrushed);
    mockGetDocsFromCache.mockImplementation(failBrushed);

    expect((await ensureCurrentDay('uid-1', TODAY)).tasks.map(task => task.id)).toEqual(['open']);
    expect((await getSavedActiveTasks('uid-1', TODAY)).map(task => task.id)).toEqual(['open']);
  });

  it('takes the brushed ones from the phone when the server read of them fails', async () => {
    mockGetDocs.mockImplementation(async (q: unknown[]) => {
      if (JSON.stringify(q).includes('completedAt')) { throw new Error('unavailable'); }
      return { docs: [open] };
    });

    const result = await ensureCurrentDay('uid-1', TODAY);

    expect(result.tasks.map(task => task.id)).toEqual(['brushed', 'open']);
  });

  it('shows a task as open when the two reads disagree', async () => {
    const reopened = doc('brushed', { title: 'Brushed', done: false, createdAt: { toMillis: () => 1 } });
    mockGetDocs.mockImplementation(async (q: unknown[]) => ({
      docs: JSON.stringify(q).includes('completedAt') ? [brushedToday] : [reopened],
    }));

    const result = await ensureCurrentDay('uid-1', TODAY);

    expect(result.tasks.map(task => [task.id, task.done])).toEqual([['brushed', false]]);
  });

  it('is gone the next day', async () => {
    const result = await ensureCurrentDay('uid-1', '2026-06-17');

    expect(result.tasks.map(task => task.id)).toEqual(['open']);
  });
});
