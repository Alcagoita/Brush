/**
 * KAN-644: the server never refuses what the phone did. KAN-667: nor a setting.
 *
 * The app's own save functions run against a recorder, and what they send is
 * replayed against `firestore.rules` on the Firestore emulator. A refusal here
 * is a brushed task coming back to someone's list. The app validates; the
 * server only asks whose the data is, so a value check added to the rules has
 * to fail here.
 *
 * Needs the emulator: `npm run test:rules`. Skipped without one.
 */
import { request } from 'http';
import {
  addTask, updateTask, deleteTask, setTaskDone, markPoiAlertSeen, markAllPoiAlertsSeen,
  resolveDatedTaskHandoff,
} from '../../src/services/firestore/tasks';
import {
  createOuting, createUnplannedOuting, updateOuting, endOuting, releaseOpenLines, forgetOuting,
  addOutingLine, addKeepsake, setKeepsakeCount,
} from '../../src/services/firestore/outings';
import { updateUserPreferences, markLastOpenedAt, setHomeQuestionClosed, setNotificationRowDeclined } from '../../src/services/firestore/preferences';
import { updateTrip, deleteTrip } from '../../src/services/firestore/trips';
import { saveTripThings } from '../../src/services/tripTasks';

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

// Its own: it empties it between cases, and the storage rules read the shared one.
const PROJECT = 'demo-task-saves';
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

  it('isolates alternatives from scalar-only clients and validates every type', async () => {
    const single = `users/${UID}/learnedPoiKeywords/en:sunscreen`;
    const multiple = `users/${UID}/learnedPoiChoices/en:sunscreen`;
    const save = (target: string, poi: unknown, uid = UID) => call('PATCH', `/v1/${ROOT}/${target}`, {
      fields: toFields({ keyword: 'sunscreen', lang: 'en', source: 'user', updatedAt: Timestamp.now(), poi }),
    }, tokenFor(uid));
    const choices = ['pharmacy', 'supermarket'];
    expect(await save(single, choices)).toBe(403);
    expect(await save(single, ['pharmacy'])).toBe(403);
    expect(await save(multiple, choices)).toBe(200);
    expect(await save(multiple, 'pharmacy')).toBe(403);
    expect(await save(multiple, [])).toBe(403);
    expect(await save(multiple, ['pharmacy'])).toBe(403);
    expect(await save(multiple, ['pharmacy', 'unknown_place'])).toBe(403);
    expect(await save(multiple, ['pharmacy', 'pharmacy'])).toBe(403);
    expect(await save(multiple, choices, 'other')).toBe(403);
    expect(await call('GET', `/v1/${ROOT}/${multiple}`, null, tokenFor('other'))).toBe(403);
    expect(await save(single, 'pharmacy')).toBe(200);
    expect((await read(multiple)).poi).toEqual(toValue(choices));
  });

  it('accepts a new task, whatever the app put on it', async () => {
    const make = (data: Data) => addTask(UID, { title: 'x', category: 'personal', done: false, ...data } as never);
    await make({ poi: 'restaurant', restaurantFoodType: 'italian' });
    await make({ kind: 'birthday', scheduledDate: '2026-12-30', originalScheduledDate: '2026-12-30', time: '09:30', description: 'note' });
    // Nothing below is something the app should save. If it ever does, that is
    // an app bug, and the task still has to stay on the phone.
    await make({ poi: 'a_new_type', restaurantFoodType: 'a_new_cuisine', poiBrand: 'A new brand' });
    await make({ title: 'x'.repeat(900), aNewField: true });

    expect(await refused()).toEqual([]);
  });

  it('accepts every change the edit screen makes', async () => {
    const remove = { remove: true };
    const edits: Data[] = [
      { title: 'Lunch', category: 'errands', description: 'note' },
      { poi: 'restaurant', restaurantFoodType: 'italian' },
      { restaurantFoodType: 'a_new_cuisine' },
      { poi: 'store', restaurantFoodType: remove, storeSubtype: 'books' },
      { poi: 'store', storeSubtype: remove, poiBrand: 'Zara' },
      { poi: 'financial_service', financialServiceKind: 'insurance', poiBrand: remove },
      { poi: 'gym', financialServiceKind: remove, poiNameQuery: 'My gym' },
      { poi: 'gym', poiNameQuery: remove, poiBrand: 'Solinca' },
      { poi: 'bank', poiBrand: 'Santander' },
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

  it('saves the local day on the task and clears it on undo without a count batch', async () => {
    await stored(path('t'), task());
    await setTaskDone(UID, 't', true, place, 'trip1');
    expect(mockCommits).toHaveLength(1);
    expect(await refused()).toEqual([]);
    expect((await read(path('t'))).completedDay).toEqual({ stringValue: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });

    await setTaskDone(UID, 't', false);
    expect(mockCommits).toHaveLength(1);
    expect(await refused()).toEqual([]);
    expect((await read(path('t'))).completedDay).toEqual({ nullValue: null });
  });

  it('undoes a legacy task without changing its countedOn marker', async () => {
    await stored(path('t'), task({ done: true, completedAt: Timestamp.now(), countedOn: '2026-12-01' }));
    await setTaskDone(UID, 't', false);
    expect(await refused()).toEqual([]);
    expect((await read(path('t'))).countedOn).toEqual({ stringValue: '2026-12-01' });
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

  // A deleted task refuses just one write. There is no separate count batch.
  it('leaves no count behind when the brushed task was deleted elsewhere', async () => {
    mockPhone.set(path('gone'), task());
    await setTaskDone(UID, 'gone', true);

    expect(await refused()).toHaveLength(1);
    expect(await read(`users/${UID}/brushDays/${new Date().toLocaleDateString('en-CA')}`)).toBeUndefined();
  });

  it('accepts the small marks, a dated answer and a delete', async () => {
    await stored(path('a'), task({ scheduledDate: '2026-12-23' }));
    await stored(path('b'), task({ scheduledDate: '2026-12-23' }));
    await markPoiAlertSeen(UID, 'a', '2026-12-23');
    await markAllPoiAlertsSeen(UID, ['a', 'b'], '2026-12-24');
    await resolveDatedTaskHandoff(UID, 'a', '2026-12-23', 'forgotten', undefined, '2026-12-23');
    await resolveDatedTaskHandoff(UID, 'b', '2026-12-23', 'tomorrow', '2026-12-24', '2026-12-23');
    await deleteTask(UID, 'a');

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

  // KAN-667: the server kept a list of allowed settings, and "Shared tasks" was
  // never on it, so that switch went back on by itself.
  it('accepts every setting on the Notifications screen, and one it has never heard of', async () => {
    const prefs = `users/${UID}/userPreferences/prefs`;
    await updateUserPreferences(UID, { sharedTasks: false });
    await updateUserPreferences(UID, { notif_nearby_enabled: false });
    await updateUserPreferences(UID, { eodReminder: { enabled: false, time: '08:30' } });
    await markLastOpenedAt(UID);
    await updateUserPreferences(UID, { aNewSetting: true } as never);
    await setNotificationRowDeclined(UID);
    await setHomeQuestionClosed(UID);

    expect(await refused()).toEqual([]);
    expect(await read(prefs)).toMatchObject({
      sharedTasks: { booleanValue: false },
      notif_nearby_enabled: { booleanValue: false },
      aNewSetting: { booleanValue: true },
    });
  });

  it('keeps the settings private, and never deletes them', async () => {
    const prefs = `users/${UID}/userPreferences/prefs`;
    await stored(prefs, { sharedTasks: false });
    expect(await call('GET', `/v1/${ROOT}/${prefs}`, null, tokenFor(UID))).toBe(200);
    expect(await call('GET', `/v1/${ROOT}/${prefs}`, null, tokenFor('u2'))).toBe(403);
    expect(await commit([{ op: 'delete', path: prefs }])).toBe(403);
  });

  it('keeps the server day claim private even from the owner', async () => {
    const claim = `users/${UID}/brushDayClaims/t`;
    await stored(claim, { date: '2026-12-23' });
    expect(await call('GET', `/v1/${ROOT}/${claim}`, null, tokenFor(UID))).toBe(403);
    expect(await commit([{ op: 'set', path: claim, data: { date: null } }])).toBe(403);
    expect(await commit([{ op: 'delete', path: claim }])).toBe(403);
  });

  // Phones update when they like, so what 0.24.0 sends must keep working.
  describe('saves from the released app (0.24.0) and the watch', () => {
    const day = `users/${UID}/brushDays/2026-12-23`;
    const count = (by: number): Write => ({ op: 'set', path: day, data: { date: '2026-12-23', count: { increment: by } }, merge: true });
    const visits = `users/${UID}/learnedPlaceCounts/p1`;
    const placeFields = (value: unknown) => ({ completedPlaceId: value, completedPlaceName: value, completedPoiType: value, completedTripId: { remove: true } });

    it.each(['doubleValue', 'integerValue'] as const)('brush and undo with %s counts in one batch', async incrementAs => {
      await stored(path('t'), task());
      const brush = await commit([
        { op: 'update', path: path('t'), data: { done: true, completedAt: Timestamp.now(), countedOn: '2026-12-23', completedPlaceId: 'p1', completedPlaceName: 'A place', completedPoiType: 'a_new_type', completedTripId: { remove: true } } },
        count(1),
        { op: 'set', path: visits, data: { placeId: 'p1', name: 'A place', poiType: 'a_new_type', visitCount: 1 } },
      ], incrementAs);
      const undo = await commit([
        { op: 'update', path: path('t'), data: { done: false, completedAt: null, countedOn: { remove: true }, ...placeFields({ remove: true }) } },
        count(-1),
        { op: 'delete', path: visits },
      ], incrementAs);
      expect([brush, undo]).toEqual([200, 200]);
    });

    it('a brush from the watch', async () => {
      await stored(path('t'), task({ poi: 'bank' }));
      expect(await commit([{ op: 'update', path: path('t'), data: { done: true, completedAt: Timestamp.now() } }])).toBe(200);
    });
  });

  // Ownership is the one thing the server does judge.
  describe('another user', () => {
    beforeEach(() => stored(path('t'), task()));

    it.each([
      ['brushing the task', { op: 'update', path: path('t'), data: { done: true } }],
      ['adding a task', { op: 'set', path: path('new'), data: task() }],
      ['deleting the task', { op: 'delete', path: path('t') }],
      ['writing the day count', { op: 'set', path: `users/${UID}/brushDays/2026-12-23`, data: { date: '2026-12-23', count: 1 } }],
      ['writing a trip', { op: 'set', path: `users/${UID}/trips/x`, data: { destination: 'x' } }],
      ['changing a setting', { op: 'set', path: `users/${UID}/userPreferences/prefs`, data: { sharedTasks: false }, merge: true }],
      ['writing a day out', { op: 'set', path: `users/${UID}/outings/x`, data: { destination: 'x' } }],
    ] as [string, Write][])('is refused %s', async (_name, write) => {
      expect(await commit([write], 'doubleValue', 'u2')).toBe(403);
    });
  });
});
