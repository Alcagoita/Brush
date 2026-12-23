/**
 * KAN-644: the server never refuses what the phone did.
 *
 * The app's own save functions run against a recorder, and what they send is
 * replayed against `firestore.rules` on the Firestore emulator. A refusal here
 * is a brushed task coming back to someone's list.
 *
 * Needs the emulator: `npm run test:rules`. Skipped without one.
 */
import { request } from 'http';
import {
  addTask, updateTask, deleteTask, setTaskDone, markPoiAlertSeen, markAllPoiAlertsSeen,
  markExitPromptSeen, resolveDatedTaskHandoff,
} from '../../src/services/firestore/tasks';
import {
  createOuting, createUnplannedOuting, updateOuting, endOuting, releaseOpenLines, forgetOuting,
  addOutingLine, addKeepsake, setKeepsakeCount,
} from '../../src/services/firestore/outings';
import { updateTrip, deleteTrip } from '../../src/services/firestore/trips';
import { saveTripThings } from '../../src/services/tripTasks';
import { acceptSharedTask } from '../../src/services/sharing';
import brandDictionary from '../../src/constants/brandDictionary.json';
import restaurantFoodDictionary from '../../src/constants/restaurantFoodDictionary.json';
import storeSubtypeDictionary from '../../src/constants/storeSubtypeDictionary.json';
import financialServiceKindDictionary from '../../src/constants/financialServiceKindDictionary.json';
import { POI_CATALOG } from '../../src/types';

// ─── A Firestore that only records ───────────────────────────────────────────

type Data = Record<string, any>;
type Write =
  | { op: 'set'; path: string; data: Data; merge?: boolean }
  | { op: 'update'; path: string; data: Data }
  | { op: 'delete'; path: string };

const mockCommits: Write[][] = [];
/** The phone's copy: what `getDocFromCache` and `getDocsFromCache` answer. */
const mockPhone = new Map<string, Data>();

// tripTasks reads the phone's position elsewhere; nothing here asks for it.
jest.mock('../../src/services/geolocation', () => ({ getLastKnownPosition: jest.fn() }));

jest.mock('@react-native-firebase/firestore', () => {
  let nextId = 0;
  class Timestamp {
    millis: number;
    constructor(ms: number) { this.millis = ms; }
    static now() { return new Timestamp(Date.now()); }
    static fromMillis(millis: number) { return new Timestamp(millis); }
    static fromDate(date: Date) { return new Timestamp(date.getTime()); }
    toMillis() { return this.millis; }
    toDate() { return new Date(this.millis); }
  }
  const save = (...writes: unknown[]) => { mockCommits.push(writes as never); return Promise.resolve(); };
  const collection = (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') });
  const doc = (base: any, ...parts: string[]) => {
    if (base?.path) { return { path: `${base.path}/${parts[0] ?? `new${++nextId}`}`, id: parts[0] ?? `new${nextId}` }; }
    return { path: parts.join('/'), id: parts[parts.length - 1] };
  };
  const snapshot = (path: string) => ({
    id: path.split('/').pop(),
    exists: () => mockPhone.has(path),
    data: () => mockPhone.get(path),
  });
  const list = async (ref: any) => ({
    docs: [...mockPhone.keys()]
      .filter(path => path.startsWith(`${ref.path}/`))
      .filter(path => (ref.filters ?? []).every(([field, value]: [string, unknown]) => mockPhone.get(path)![field] === value))
      .map(snapshot),
  });
  return {
    getFirestore: () => ({}),
    CACHE_SIZE_UNLIMITED: -1,
    Timestamp,
    collection,
    doc,
    query: (ref: any, ...clauses: any[]) => ({ path: ref.path, filters: clauses.filter(Boolean) }),
    where: (field: string, operator: string, value: unknown) => (operator === '==' ? [field, value] : null),
    orderBy: () => null,
    getDoc: async (ref: any) => snapshot(ref.path),
    getDocFromCache: async (ref: any) => snapshot(ref.path),
    getDocs: list,
    getDocsFromCache: list,
    getDocsFromServer: list,
    deleteField: () => ({ remove: true }),
    increment: (by: number) => ({ increment: by }),
    serverTimestamp: () => Timestamp.now(),
    setDoc: (ref: any, data: any, options?: any) => save({ op: 'set', path: ref.path, data, merge: options?.merge }),
    addDoc: (ref: any, data: any) => {
      const added = doc(ref);
      return save({ op: 'set', path: added.path, data }).then(() => added);
    },
    updateDoc: (ref: any, data: any) => save({ op: 'update', path: ref.path, data }),
    deleteDoc: (ref: any) => save({ op: 'delete', path: ref.path }),
    writeBatch: () => {
      const writes: unknown[] = [];
      return {
        set: (ref: any, data: any, options?: any) => writes.push({ op: 'set', path: ref.path, data, merge: options?.merge }),
        update: (ref: any, data: any) => writes.push({ op: 'update', path: ref.path, data }),
        delete: (ref: any) => writes.push({ op: 'delete', path: ref.path }),
        commit: () => save(...writes),
      };
    },
    runTransaction: jest.fn(),
  };
});

const { Timestamp } = jest.requireMock('@react-native-firebase/firestore');

// ─── The emulator ────────────────────────────────────────────────────────────

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host && process.env.REQUIRE_FIRESTORE_EMULATOR) { throw new Error('No Firestore emulator to test the rules on'); }

const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-brush';
const ROOT = `projects/${PROJECT}/databases/(default)/documents`;
const UID = 'u1';
const OWNER = 'owner';

const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const tokenFor = (uid: string) => `${base64({ alg: 'none', typ: 'JWT' })}.${base64({
  sub: uid, user_id: uid, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, iat: 0, exp: 4102444800,
})}.`;

function call(method: string, path: string, body: unknown, token: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const [hostname, port] = host!.split(':');
    const req = request(
      { hostname, port, method, path: encodeURI(path), headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' } },
      res => { res.resume(); res.on('end', () => resolve(res.statusCode!)); },
    );
    req.on('error', reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

function toValue(value: any): object {
  if (value === null) { return { nullValue: null }; }
  if (value instanceof Timestamp) { return { timestampValue: value.toDate().toISOString() }; }
  if (typeof value === 'boolean') { return { booleanValue: value }; }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (typeof value === 'string') { return { stringValue: value }; }
  if (Array.isArray(value)) { return { arrayValue: { values: value.map(toValue) } }; }
  return { mapValue: { fields: toFields(value) } };
}

const isRemove = (value: any) => value?.remove === true;
const isIncrement = (value: any) => typeof value?.increment === 'number';

function toFields(data: Data) {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => value !== undefined && !isRemove(value) && !isIncrement(value))
      .map(([key, value]) => [key, toValue(value)]),
  );
}

/**
 * `increment()` reaches the server as a decimal from the Android library and as
 * an integer from others. The web SDK's integer is what hid this bug.
 */
function toRest(write: Write, incrementAs: 'doubleValue' | 'integerValue') {
  const name = `${ROOT}/${write.path}`;
  if (write.op === 'delete') { return { delete: name }; }
  const entries = Object.entries(write.data).filter(([, value]) => value !== undefined);
  const masked = entries.filter(([, value]) => !isIncrement(value)).map(([key]) => key);
  return {
    update: { name, fields: toFields(write.data) },
    ...(write.op === 'update' || write.merge ? { updateMask: { fieldPaths: masked } } : {}),
    ...(write.op === 'update' ? { currentDocument: { exists: true } } : {}),
    updateTransforms: entries.filter(([, value]) => isIncrement(value))
      .map(([key, value]: [string, any]) => ({ fieldPath: key, increment: { [incrementAs]: value.increment } })),
  };
}

const commit = (writes: Write[], incrementAs: 'doubleValue' | 'integerValue' = 'doubleValue', uid = UID) =>
  call('POST', `/v1/${ROOT}:commit`, { writes: writes.map(write => toRest(write, incrementAs)) }, tokenFor(uid));

/** The fields the server holds for one document. */
function read(path: string): Promise<Data> {
  return new Promise((resolve, reject) => {
    const [hostname, port] = host!.split(':');
    request({ hostname, port, path: encodeURI(`/v1/${ROOT}/${path}`), headers: { authorization: `Bearer ${OWNER}` } }, res => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve(JSON.parse(body).fields));
    }).on('error', reject).end();
  });
}

/** A document the server already holds, written past the rules, and on the phone too. */
async function stored(path: string, data: Data) {
  mockPhone.set(path, data);
  expect(await call('PATCH', `/v1/${ROOT}/${path}`, { fields: toFields(data) }, OWNER)).toBe(200);
}

/** Sends everything the app saved, in order, and names what was refused. */
async function refused(incrementAs: 'doubleValue' | 'integerValue' = 'doubleValue'): Promise<string[]> {
  await new Promise(resolve => setImmediate(resolve));
  const refusals: string[] = [];
  for (const writes of mockCommits.splice(0)) {
    const status = await commit(writes, incrementAs);
    if (status !== 200) { refusals.push(`${status} ${writes.map(w => `${w.op} ${w.path} ${JSON.stringify('data' in w ? w.data : {})}`).join(' + ')}`); }
  }
  return refusals;
}

// ─── Stored tasks ────────────────────────────────────────────────────────────

const task = (extra: Data = {}): Data => ({
  title: 'Dinner', category: 'personal', done: false, createdAt: Timestamp.now(), poi: 'restaurant', ...extra,
});
const path = (id: string) => `users/${UID}/tasks/${id}`;
const place = { placeId: 'p1', name: 'A place', poiType: 'restaurant' };

/** Stored tasks that would not pass as new ones. None may block a later save. */
const LEGACY: Record<string, Data> = {
  'gym with no brand': task({ poi: 'gym' }),
  'bank with no brand': task({ poi: 'bank' }),
  'completedAt stored empty': task({ completedAt: null }),
  'a field no longer known': task({ poiPlaceId: 'x' }),
  'a cuisine no longer listed': task({ restaurantFoodType: 'gone' }),
  'a type no longer listed': task({ poi: 'gone_type' }),
  'a title longer than allowed': task({ title: 'x'.repeat(900) }),
  'kind of store on a non-store': task({ storeSubtype: 'books' }),
};

(host ? describe : describe.skip)('every task save the app sends is accepted (KAN-644)', () => {
  jest.setTimeout(120_000);

  beforeEach(async () => {
    mockCommits.length = 0;
    mockPhone.clear();
    expect(await call('DELETE', `/emulator/v1/${ROOT}`, null, OWNER)).toBe(200);
  });

  it('creates a task for every choice the app offers', async () => {
    const make = (data: Data) => addTask(UID, { title: 'x', category: 'personal', done: false, ...data } as never);
    for (const { type } of POI_CATALOG) {
      await make({ poi: type, ...(type === 'bank' ? { poiBrand: brandDictionary.bank[0].name } : {}) });
    }
    for (const restaurantFoodType of Object.keys(restaurantFoodDictionary)) { await make({ poi: 'restaurant', restaurantFoodType }); }
    for (const storeSubtype of Object.keys(storeSubtypeDictionary)) { await make({ poi: 'store', storeSubtype }); }
    for (const financialServiceKind of Object.keys(financialServiceKindDictionary)) { await make({ poi: 'financial_service', financialServiceKind }); }
    for (const poi of ['gym', 'bank', 'store'] as const) {
      for (const { name } of brandDictionary[poi]) { await make({ poi, poiBrand: name }); }
    }
    await make({ poi: 'gym', poiNameQuery: 'My gym' });
    await make({ kind: 'birthday', scheduledDate: '2026-12-30', originalScheduledDate: '2026-12-30', time: '09:30', description: 'note' });

    expect(await refused()).toEqual([]);
  });

  it('accepts every change the edit screen makes', async () => {
    const remove = { remove: true };
    const edits: Data[] = [
      { title: 'Lunch', category: 'errands', description: 'note' },
      ...Object.keys(restaurantFoodDictionary).map(restaurantFoodType => ({ poi: 'restaurant', restaurantFoodType })),
      { poi: 'store', restaurantFoodType: remove, storeSubtype: 'books' },
      { poi: 'store', storeSubtype: remove, poiBrand: brandDictionary.store[0].name },
      { poi: 'financial_service', financialServiceKind: Object.keys(financialServiceKindDictionary)[0], poiBrand: remove },
      { poi: 'gym', financialServiceKind: remove, poiNameQuery: 'My gym' },
      { poi: 'gym', poiNameQuery: remove, poiBrand: brandDictionary.gym[0].name },
      { poi: 'bank', poiBrand: brandDictionary.bank[0].name },
      { poi: 'cafe', poiBrand: remove },
      { scheduledDate: '2026-12-30', originalScheduledDate: '2026-12-30', time: '09:30' },
      { scheduledDate: remove, originalScheduledDate: remove, time: remove },
      { kind: 'birthday', poi: remove, scheduledDate: '2026-12-30' },
      { kind: remove, poi: 'cafe' },
    ];
    await stored(path('t'), task());
    for (const edit of edits) { await updateTask(UID, 't', edit as never); }

    expect(await refused()).toEqual([]);
  });

  it('sushi changed to Italian and brushed offline ends Italian and done', async () => {
    await stored(path('t'), task({ restaurantFoodType: 'sushi' }));
    await updateTask(UID, 't', { restaurantFoodType: 'italian' });
    await setTaskDone(UID, 't', true, place);

    expect(await refused()).toEqual([]);
    expect(await read(path('t'))).toMatchObject({
      restaurantFoodType: { stringValue: 'italian' },
      done: { booleanValue: true },
    });
  });

  describe.each(['doubleValue', 'integerValue'] as const)('brush and undo, count sent as %s', incrementAs => {
    it('brushes and undoes a task', async () => {
      await stored(path('t'), task());
      await setTaskDone(UID, 't', true, place, 'trip1');
      mockPhone.set(path('t'), task({ done: true, countedOn: '2026-12-23', completedPlaceId: 'p1' }));
      await setTaskDone(UID, 't', false);

      expect(await refused(incrementAs)).toEqual([]);
    });

    it('undoes when the day has no count yet', async () => {
      await stored(path('t'), task({ done: true, completedAt: Timestamp.now(), countedOn: '2026-12-01' }));
      await setTaskDone(UID, 't', false);

      expect(await refused(incrementAs)).toEqual([]);
    });
  });

  it.each(Object.keys(LEGACY))('never blocks a stored task with %s', async name => {
    await stored(path('t'), LEGACY[name]);
    await updateTask(UID, 't', { category: 'errands' });
    await setTaskDone(UID, 't', true, place);
    mockPhone.set(path('t'), { ...LEGACY[name], done: true, countedOn: '2026-12-23' });
    await setTaskDone(UID, 't', false);
    await markPoiAlertSeen(UID, 't', '2026-12-23');

    expect(await refused()).toEqual([]);
  });

  it('accepts the small marks, a dated answer, a shared task and a delete', async () => {
    await stored(path('a'), task({ scheduledDate: '2026-12-23' }));
    await stored(path('b'), task({ scheduledDate: '2026-12-23' }));
    await markPoiAlertSeen(UID, 'a', '2026-12-23');
    await markAllPoiAlertsSeen(UID, ['a', 'b'], '2026-12-24');
    await markExitPromptSeen(UID, 'a', '2026-12-23');
    await resolveDatedTaskHandoff(UID, 'a', '2026-12-23', 'forgotten', undefined, '2026-12-23');
    await resolveDatedTaskHandoff(UID, 'b', '2026-12-23', 'tomorrow', '2026-12-24', '2026-12-23');
    await acceptSharedTask(UID, { id: 's1', title: 'Shared', category: 'personal', poi: 'cafe' } as never);
    await deleteTask(UID, 'a');

    // The inbox entry belongs to sharing, not to tasks.
    mockCommits.splice(0, mockCommits.length, ...mockCommits.filter(w => !w[0].path.startsWith('sharedTasks/')));
    expect(await refused()).toEqual([]);
  });

  it('accepts what a day out saves', async () => {
    const day = { destination: 'Sintra', centerLat: 38.8, centerLng: -9.39, date: '2026-12-30' };
    await stored(path('open'), task());
    const { outing } = createOuting(UID, day, [{ title: 'Walk', category: 'personal' }], ['open']);
    addOutingLine(UID, outing.id, { title: 'Eat', category: 'personal', poi: 'restaurant' });
    const keepsake = addKeepsake(UID, outing.id, 'Photos');
    await setKeepsakeCount(UID, keepsake.id, 4);
    updateOuting(UID, outing.id, { ...day, window: 'morning' }, [{ title: 'Swim', category: 'personal' }], ['open'], []);
    mockPhone.set(path('open'), task({ outingId: outing.id }));
    await endOuting(UID, outing.id);
    await releaseOpenLines(UID, outing.id);
    createUnplannedOuting(UID, { ...day, date: '2026-12-20' }, Date.now(), ['open']);
    await stored(path('brushed'), task({ done: true, completedAt: Timestamp.now(), outingId: outing.id }));
    await forgetOuting(UID, outing.id);

    expect(await refused()).toEqual([]);
  });

  it('accepts what a trip saves', async () => {
    const trip = {
      destination: 'Porto', placeRef: 'r1', centerLat: 41.1, centerLng: -8.6, startDate: '2026-12-30',
      areaRadius: 5000, cacheAreaId: 'area', expiresAt: Date.now(), createdAt: Timestamp.now(),
    };
    await stored(`users/${UID}/trips/trip1`, trip);
    await saveTripThings(UID, { id: 'trip1', startDate: '2026-12-30' }, { added: [{ title: 'Port', poi: 'store' }], renamed: [], removed: [] });
    await stored(path('t'), task({ tripId: 'trip1', tripStartDate: '2026-12-30' }));
    await saveTripThings(UID, { id: 'trip1', startDate: '2026-12-30' }, { added: [], renamed: [{ id: 't', title: 'Wine' }], removed: [] });
    await updateTrip(UID, 'trip1', { startDate: '2027-01-02' });
    await stored(path('done'), task({ done: true, completedAt: Timestamp.now(), tripId: 'trip1', tripStartDate: '2026-12-30' }));
    await deleteTrip(UID, 'trip1');

    expect(await refused()).toEqual([]);
  });

  // Phones update when they like, so what 0.24.0 sends must keep working.
  describe('saves from the released app (0.24.0) and the watch', () => {
    const day = `users/${UID}/brushDays/2026-12-23`;
    const count = (by: number): Write => ({ op: 'set', path: day, data: { date: '2026-12-23', count: { increment: by } }, merge: true });
    const visits = `users/${UID}/learnedPlaceCounts/p1`;
    const placeFields = (value: unknown) => ({ completedPlaceId: value, completedPlaceName: value, completedPoiType: value, completedTripId: { remove: true } });

    it('brush and undo, each with its counts in one batch', async () => {
      await stored(path('t'), task());
      const brush = await commit([
        { op: 'update', path: path('t'), data: { done: true, completedAt: Timestamp.now(), countedOn: '2026-12-23', completedPlaceId: 'p1', completedPlaceName: 'A place', completedPoiType: 'a_new_type', completedTripId: { remove: true } } },
        count(1),
        { op: 'set', path: visits, data: { placeId: 'p1', name: 'A place', poiType: 'a_new_type', visitCount: 1 } },
      ]);
      const undo = await commit([
        { op: 'update', path: path('t'), data: { done: false, completedAt: null, countedOn: { remove: true }, ...placeFields({ remove: true }) } },
        count(-1),
        { op: 'delete', path: visits },
      ]);
      expect([brush, undo]).toEqual([200, 200]);
    });

    it('a brush from the watch', async () => {
      await stored(path('t'), task({ poi: 'bank' }));
      expect(await commit([{ op: 'update', path: path('t'), data: { done: true, completedAt: Timestamp.now() } }])).toBe(200);
    });
  });

  // The server still refuses what the app never sends.
  describe('what is still refused', () => {
    const update = (data: Data): Write[] => [{ op: 'update', path: path('t'), data }];
    beforeEach(() => stored(path('t'), task({ scheduledDate: '2026-12-23' })));

    it.each([
      ['a field nobody knows', { anything: 'x' }],
      ['a title that is too long', { title: 'x'.repeat(900) }],
      ['a removed title', { title: { remove: true } }],
      ['a cuisine nobody offers', { restaurantFoodType: 'nonsense' }],
      ['a brand nobody offers', { poi: 'gym', poiBrand: 'nonsense' }],
      ['done as text', { done: 'yes' }],
    ] as [string, Data][])('%s', async (_name, data) => {
      expect(await commit(update(data))).toBe(403);
    });

    it('another user brushing the task', async () => {
      expect(await commit(update({ done: true }), 'doubleValue', 'u2')).toBe(403);
    });

    it('a new task with a type nobody offers', async () => {
      expect(await commit([{ op: 'set', path: path('new'), data: task({ poi: 'gone_type' }) }])).toBe(403);
    });

    it('a late dated answer for a task already brushed', async () => {
      expect(await commit(update({ done: true }))).toBe(200);
      expect(await commit(update({ dateHandoff: { date: '2026-12-23', outcome: 'forgotten', resolvedAt: Timestamp.now() } }))).toBe(403);
    });
  });
});
