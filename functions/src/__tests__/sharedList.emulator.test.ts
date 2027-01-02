/**
 * KAN-711: a shared task stays the same on both sides, on the Firestore emulator.
 * Every write to a task, by a phone or by the server, starts its job as Firebase
 * would, until none has anything left to do: a loop never ends the test.
 *
 * Needs the emulator: `npm run test:rules` at the root. Skipped without one.
 */
import * as admin from 'firebase-admin';

const live = !!process.env.FIRESTORE_EMULATOR_HOST;
if (!live && process.env.REQUIRE_FIRESTORE_EMULATOR) { throw new Error('No Firestore emulator.'); }
if (live) { admin.initializeApp({ projectId: 'demo-lists' }); }
jest.setTimeout(30_000);

const mockEnqueue = jest.fn(async (..._a: unknown[]) => {});
jest.mock('firebase-admin/functions', () => ({ getFunctions: () => ({ taskQueue: () => ({ enqueue: mockEnqueue }) }) }));

import * as friends from '../friends';
import { PHARMACY_SENT_WORDS } from '../friendNotices';
import { onTaskChanged } from '../friendTasks';
import { tellListAdded, type AlertAsk } from '../listAlerts';

type Data = Record<string, any>;
const GONE = admin.firestore.FieldValue.delete();
const db = () => admin.firestore();
const read = async (path: string) => (await db().doc(path).get()).data() as Data;
const ids = async (path: string) => (await db().collection(path).get()).docs.map(d => d.id).sort();

const everyTask = async () => new Map((await Promise.all(['ana', 'bob'].map(async uid =>
  (await db().collection(`users/${uid}/tasks`).get()).docs.map(d => [`${uid}/${d.id}`, d.data()] as const)))).flat());

/** Does something, then runs the jobs of what it wrote, twice each, until all is quiet. */
let jobs = 0;
async function after(doing: () => Promise<unknown>, reversed = false) {
  let before = await everyTask();
  await doing();
  for (let round = 0; ; round++) {
    if (round > 4) { throw new Error('The copies never settle.'); }
    const now = await everyTask();
    const written = [...new Set([...before.keys(), ...now.keys()])]
      .filter(key => JSON.stringify(before.get(key)) !== JSON.stringify(now.get(key)));
    if (written.length === 0) { return; }
    for (const key of reversed ? written.reverse() : written) {
      const [uid, id] = key.split('/');
      for (let twice = 0; twice < 2; twice++) { await onTaskChanged(uid, id, before.get(key), now.get(key)); }
      jobs++;
    }
    before = now;
  }
}
const phone = (uid: string, id: string, change: Data) => db().doc(`users/${uid}/tasks/${id}`).update(change);
const paint = (uid: string, id: string, line: string, painted = true, at = Date.now()) =>
  phone(uid, id, { [`list.${line}.painted`]: painted, [`list.${line}.paintedAt`]: at });
/** What the app writes on its own copy of the list, offline or not. */
const change = (uid: string, id: string, { add = {}, edit = {}, remove = [], ...rest }: Data) => phone(uid, id, {
  ...Object.fromEntries(Object.entries(add).map(([line, value]) => [`list.${line}`, value])),
  ...Object.fromEntries(Object.entries(edit).map(([line, text]) => [`list.${line}.text`, text])),
  ...Object.fromEntries(remove.map((line: string) => [`list.${line}`, GONE])),
  ...rest,
});
const ask = (uid: string, id: string, what: Data) => after(() => change(uid, id, what));
const words = (task: Data) => Object.entries(task.list ?? {}).sort()
  .map(([, l]: [string, any]) => `${l.painted ? '✓' : ''}${l.text}`);
const changedNotice = (uid: string, id: string) => read(`pendingNotifications/${uid}/items/changed_${id}`);

let copy = '';
const both = async () => [await read('users/ana/tasks/t1'), await read(`users/bob/tasks/${copy}`)];
async function share(taskId = 't1') {
  await friends.sendTask(db(), 'ana', { uid: 'bob', taskId });
  const had = await ids('users/bob/tasks');
  await friends.answerTask(db(), 'bob', { uid: 'ana', taskId, accept: true });
  return (await ids('users/bob/tasks')).find(id => !had.includes(id))!;
}

(live ? describe : describe.skip)('a shared list', () => {
  beforeEach(async () => {
    jest.spyOn(admin, 'auth').mockReturnValue({ getUsers: async () => ({ users: [] }) } as never);
    mockEnqueue.mockClear();
    await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-lists/databases/(default)/documents`, { method: 'DELETE' });
    for (const [uid, username] of [['ana', 'ana'], ['bob', 'bob']]) {
      await db().doc(`users/${uid}`).set({ username, totalPoints: 0 });
    }
    await db().doc('users/ana/tasks/t1').set({
      title: 'Go to the supermarket', category: 'errands', poi: 'supermarket', done: false, scheduledDate: '2026-12-31', time: '10:00',
      list: { a: { text: 'Milk', at: 1, painted: true, paintedAt: 5 }, b: { text: 'Eggs', at: 2 }, c: { text: 'Rice', at: 3 } },
    });
    await friends.invite(db(), 'ana', { uid: 'bob' });
    await friends.answerInvite(db(), 'bob', { uid: 'ana', accept: true });
    copy = await share();
    jobs = 0;
  });
  afterAll(() => Promise.all(admin.apps.map(app => app?.delete())));

  it('the friend has the whole list when they accept, painted things too, and nothing of it is in a request', async () => {
    const [mine, theirs] = await both();
    expect(theirs.list).toEqual(mine.list);
    expect(theirs).not.toHaveProperty('time');
  });

  it('takes the task as it is when the friend accepts, not as it was sent', async () => {
    await db().doc('users/ana/tasks/t2').set({ title: 'Old', poi: 'bakery', description: 'Notes', done: false });
    await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't2' });
    expect(JSON.stringify(await read('users/bob/requests/task_ana_t2'))).not.toContain('Rolls');
    await db().doc('users/ana/tasks/t2').update({
      title: 'New', description: admin.firestore.FieldValue.delete(), list: { r: { text: 'Rolls', at: 1 }, gone: { painted: true } },
    });
    await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 't2', accept: true });
    const taken = (await everyTask()).get(`bob/${(await ids('users/bob/tasks')).find(id => id !== copy)}`);
    expect(taken).toMatchObject({ title: 'New', poi: 'bakery', list: { r: { text: 'Rolls', at: 1 } } });
    expect(taken).not.toHaveProperty('description');
  });

  it('a thing added by one is on both, and only the other phone is told which task', async () => {
    await after(() => change('ana', 't1', { add: { d: { text: 'Butter', at: 4 } } }));
    expect((await both()).map(words)).toEqual([['✓Milk', 'Eggs', 'Rice', 'Butter'], ['✓Milk', 'Eggs', 'Rice', 'Butter']]);
    expect(await changedNotice('bob', copy)).toMatchObject({ type: 'friend_lists', silent: true, data: { taskId: copy } });
    expect(await changedNotice('ana', 't1')).toBeUndefined();
    // The phone's write and the server's: each started a job, and the second wrote nothing.
    expect(jobs).toBe(2);
  });

  it('the friend corrects and takes out, and both have it', async () => {
    await after(() => change('bob', copy, { edit: { b: 'Brown eggs' }, remove: ['c'] }));
    expect((await both()).map(words)).toEqual([['✓Milk', 'Brown eggs'], ['✓Milk', 'Brown eggs']]);
  });

  it('paint by one shows for the other, and so does taking it off', async () => {
    await after(() => paint('bob', copy, 'b'));
    expect(words((await both())[0])).toEqual(['✓Milk', '✓Eggs', 'Rice']);
    expect(await changedNotice('ana', 't1')).toMatchObject({ data: { taskId: 't1' } });
    await after(() => paint('ana', 't1', 'b', false));
    expect((await both()).map(words)).toEqual([['✓Milk', 'Eggs', 'Rice'], ['✓Milk', 'Eggs', 'Rice']]);
  });

  it('many changes while a phone is away leave it one notice', async () => {
    for (const id of ['b', 'c']) { await after(() => paint('bob', copy, id)); }
    expect((await ids('pendingNotifications/ana/items')).filter(id => id.startsWith('changed_'))).toEqual(['changed_t1']);
  });

  it('one paints offline while the other adds bread and takes the eggs out', async () => {
    await after(() => change('ana', 't1', { add: { n: { text: 'Bread', at: 9 } }, remove: ['b'] }));
    // Bob's phone is back, with paint on both made before he knew.
    await after(async () => { await paint('bob', copy, 'b'); await paint('bob', copy, 'c'); });
    const [mine, theirs] = await both();
    expect(words(mine)).toEqual(['✓Milk', '✓Rice', 'Bread']);
    expect(friendsSees(theirs)).toEqual(['✓Milk', '✓Rice', 'Bread']);
  });
  /** What an app shows: a line with no words is none. */
  const friendsSees = (task: Data) => words({ list: Object.fromEntries(Object.entries(task.list as Data).filter(([, l]) => l.text)) });

  it.each([false, true])('both change at once, jobs in either order (%s): the same on both', async reversed => {
    await after(async () => {
      await phone('ana', 't1', { title: 'Market' });
      await paint('ana', 't1', 'b', true, 100);
      await phone('bob', copy, { description: 'Oat, please' });
      await paint('bob', copy, 'b', false, 200);
      await paint('bob', copy, 'c', true, 50);
    }, reversed);
    for (const task of await both()) {
      expect(task).toMatchObject({ title: 'Market', description: 'Oat, please' });
      expect(words(task)).toEqual(['✓Milk', 'Eggs', '✓Rice']);
    }
  });

  it('title, place and notes pass; date, category and reminder stay each one\'s own', async () => {
    await after(() => phone('bob', copy, { title: 'Corner shop', poi: 'mini_market', description: 'Near work', category: 'personal', scheduledDate: '2027-01-09' }));
    const [mine, theirs] = await both();
    expect(mine).toMatchObject({ title: 'Corner shop', poi: 'mini_market', description: 'Near work', category: 'errands', scheduledDate: '2026-12-31', time: '10:00' });
    expect(words(mine)).toEqual(words(theirs));
  });

  it('a change to what is each one\'s own passes nothing on', async () => {
    await after(() => phone('bob', copy, { category: 'personal', time: '09:00' }));
    expect(jobs).toBe(1);
    expect(await changedNotice('ana', 't1')).toBeUndefined();
  });

  it('another kind of place ends the list on both, with the new one\'s things', async () => {
    await after(() => change('ana', 't1', { poi: 'pharmacy', list: { p: { text: 'Plasters', at: 1 } } }));
    for (const task of await both()) { expect([task.poi, words(task)]).toEqual(['pharmacy', ['Plasters']]); }
    await after(() => change('ana', 't1', { poi: 'cafe', list: GONE }));
    for (const task of await both()) { expect(task.poi).toBe('cafe'); expect(task).not.toHaveProperty('list'); }
  });

  describe('what each saw on a walk (KAN-708)', () => {
    const mark = (uid: string, id: string, mark_: string, name: string, at = 1) => after(() => phone(uid, id, { [`seen.${mark_}`]: { name, at } }));

    beforeEach(async () => {
      await after(() => phone('ana', 't1', { poi: 'church', asYouGo: true, list: GONE }));
    });

    it('stops sharing marks when the task stops being a walk', async () => {
      await mark('ana', 't1', 'a', 'Sé');
      await after(() => phone('bob', copy, { asYouGo: GONE }));
      await mark('ana', 't1', 'b', 'Torre');
      expect((await both())[1]).not.toHaveProperty('friendSeen');
    });

    it('shows on the other one, each keeping their own, and one taken back goes there too', async () => {
      await mark('ana', 't1', 'a', 'Sé');
      await mark('bob', copy, 'b', 'Sé', 2);
      let [mine, theirs] = await both();
      expect([mine.seen, mine.friendSeen]).toEqual([{ a: { name: 'Sé', at: 1 } }, { b: { name: 'Sé', at: 2 } }]);
      expect([theirs.seen, theirs.friendSeen]).toEqual([{ b: { name: 'Sé', at: 2 } }, { a: { name: 'Sé', at: 1 } }]);
      await after(() => phone('ana', 't1', { 'seen.a': GONE }));
      [mine, theirs] = await both();
      expect(theirs).not.toHaveProperty('friendSeen');
      expect(mine.friendSeen).toEqual({ b: { name: 'Sé', at: 2 } });
    });

    it('goes when the friend deletes their copy, and the task is one\'s own again', async () => {
      await mark('ana', 't1', 'a', 'Sé');
      await mark('bob', copy, 'b', 'Torre');
      await after(() => db().doc(`users/bob/tasks/${copy}`).delete());
      const mine = await read('users/ana/tasks/t1');
      expect(mine).not.toHaveProperty('friendSeen');
      expect(mine.seen).toEqual({ a: { name: 'Sé', at: 1 } });
    });
  });

  describe('done', () => {
    it('one paints the rest and leaves: done for both, once; undone, both have it as it was last', async () => {
      await after(() => paint('ana', 't1', 'b'));
      await after(async () => { await paint('bob', copy, 'c'); await phone('bob', copy, { done: true }); });
      expect(await ids('users/ana/tasks')).toEqual([]);
      expect(await read('users/bob')).toMatchObject({ achievements: { friend_task: { earnCount: 1 } }, totalPoints: 10 });
      await after(() => phone('bob', copy, { done: false }));
      expect((await both()).map(words)).toEqual([['✓Milk', '✓Eggs', '✓Rice'], ['✓Milk', '✓Eggs', '✓Rice']]);
      await after(() => paint('ana', 't1', 'c', false));
      expect(words((await both())[1])).toEqual(['✓Milk', '✓Eggs', 'Rice']);
    });

    it('the same when the sender is the one who brushes and undoes', async () => {
      await after(async () => { await paint('ana', 't1', 'b'); await phone('ana', 't1', { done: true }); });
      expect(await ids('users/bob/tasks')).toEqual([]);
      expect(await ids('pendingNotifications/bob/items')).toContain('brushed_ana_t1');
      await after(() => phone('ana', 't1', { done: false }));
      const [mine, theirs] = await both();
      expect(theirs).toMatchObject({ done: false, sharedFrom: { uid: 'ana', taskId: 't1' } });
      expect([words(mine), words(theirs)]).toEqual([['✓Milk', '✓Eggs', 'Rice'], ['✓Milk', '✓Eggs', 'Rice']]);
      expect(await ids('pendingNotifications/bob/items')).not.toContain('brushed_ana_t1');
      await after(() => paint('bob', copy, 'c'));
      expect(words((await both())[0])).toEqual(['✓Milk', '✓Eggs', '✓Rice']);
      expect((await read('users/bob')).totalPoints).toBe(0);
    });

    // Firebase promises neither order nor speed: every job of a brush and its undo, in every order.
    const orders = <T,>(all: T[]): T[][] => (all.length < 2 ? [all]
      : all.flatMap((one, i) => orders([...all.slice(0, i), ...all.slice(i + 1)]).map(rest => [one, ...rest])));
    it.each(['ana', 'bob'])('brushed and undone by %s, with every job late and in any order: still shared', async uid => {
      const id = () => (uid === 'ana' ? 't1' : copy);
      const other = uid === 'ana' ? 'bob' : 'ana';
      for (let order = 0; order < 24; order++) {
        const start = await everyTask();
        const mine = start.get(`${uid}/${id()}`)!;
        const theirs = start.get(`${other}/${uid === 'ana' ? copy : 't1'}`)!;
        // The brush runs, so the server takes the other copy away. Its own job is held back.
        await phone(uid, id(), { done: true });
        const brushed = await read(`users/${uid}/tasks/${id()}`);
        await onTaskChanged(uid, id(), mine, brushed);
        await phone(uid, id(), { done: false });
        const undone = await read(`users/${uid}/tasks/${id()}`);
        const otherId = uid === 'ana' ? copy : 't1';
        const late = [
          () => onTaskChanged(uid, id(), brushed, undone),
          () => onTaskChanged(uid, id(), mine, brushed),
          () => onTaskChanged(other, otherId, theirs, undefined),
          async () => onTaskChanged(other, otherId, undefined, await read(`users/${other}/tasks/${otherId}`)),
        ];
        for (const job of orders(late)[order]) { await job(); }
        const share = await read('shares/ana_t1');
        expect([order, share?.state]).toEqual([order, 'accepted']);
        const [original, taken] = await both();
        expect([original.sharedWith?.state, taken.sharedFrom?.uid, original.done, taken.done]).toEqual(['accepted', 'ana', false, false]);
      }
      await after(() => change('ana', 't1', { add: { d: { text: 'Butter', at: 4 } } }));
      expect((await both()).map(words)).toEqual([['✓Milk', 'Eggs', 'Rice', 'Butter'], ['✓Milk', 'Eggs', 'Rice', 'Butter']]);
    });

    it('a copy the friend really threw away still ends it', async () => {
      await after(() => db().doc(`users/bob/tasks/${copy}`).delete());
      expect(await ids('shares')).toEqual([]);
      expect(await read('users/ana/tasks/t1')).not.toHaveProperty('sharedWith');
    });

    it('a late change never reopens it', async () => {
      const open = await read(`users/bob/tasks/${copy}`);
      await after(() => phone('bob', copy, { done: true }));
      await onTaskChanged('bob', copy, open, { ...open, title: 'Late' });
      expect(await ids('users/ana/tasks')).toEqual([]);
      expect((await read(`users/bob/tasks/${copy}`)).done).toBe(true);
    });
  });

  it('the friendship ends: nothing passes either way, and each changes their own', async () => {
    await friends.remove(db(), 'ana', { uid: 'bob' });
    await after(() => paint('bob', copy, 'b'));
    await after(() => change('ana', 't1', { add: { d: { text: 'Butter', at: 4 } } }));
    expect((await both()).map(words)).toEqual([['✓Milk', 'Eggs', 'Rice', 'Butter'], ['✓Milk', '✓Eggs', 'Rice']]);
    expect(mockEnqueue).not.toHaveBeenCalled();
  });

  it('the friendship ends after the sender\'s undo, before its job: the friend keeps theirs', async () => {
    await after(() => phone('ana', 't1', { done: true }));
    await phone('ana', 't1', { done: false });
    await friends.remove(db(), 'bob', { uid: 'ana' });
    const [mine, theirs] = await both();
    expect(theirs.title).toBe('Go to the supermarket');
    expect([mine.sharedWith, theirs.sharedFrom]).toEqual([undefined, undefined]);
  });

  it('a mark a phone wrote by itself reaches nobody\'s list', async () => {
    await db().doc('users/bob/tasks/fake').set({ title: 'x', done: false, sharedFrom: { uid: 'ana', taskId: 't1' } });
    await after(() => phone('bob', 'fake', { title: 'Mine now' }));
    await ask('bob', 'fake', { add: { z: { text: 'Junk', at: 1 } } });
    expect(await read('users/ana/tasks/t1')).toMatchObject({ title: 'Go to the supermarket' });
    expect(words(await read('users/ana/tasks/t1'))).not.toContain('Junk');
  });

  it('one moves it to another place while the other adds to the old list: the old list ends on both', async () => {
    await after(async () => {
      await change('ana', 't1', { poi: 'bakery', list: { m: { text: 'Rolls', at: 1 } } });
      await change('bob', copy, { add: { t: { text: 'Tea', at: 2 } } });
    });
    expect((await both()).map(task => [task.poi, words(task)])).toEqual([['bakery', ['Rolls']], ['bakery', ['Rolls']]]);
  });

  it('a late correction does not bring back what the friend took out', async () => {
    await after(() => change('bob', copy, { remove: ['c'] }));
    await after(() => change('ana', 't1', { edit: { c: 'Brown rice' } }));
    expect(words((await both())[1])).toEqual(['✓Milk', 'Eggs']);
    expect(words(await read(`users/bob/tasks/${copy}`))).not.toContain('Brown rice');
  });

  it('something written for a pharmacy after the friend moved the task: on neither list, and in no alert', async () => {
    await after(() => change('ana', 't1', { poi: 'pharmacy', list: { p: { text: 'Plasters', at: 1 } } }));
    await after(() => change('bob', copy, { poi: 'bakery', list: { r: { text: 'Rolls', at: 2 } } }));
    mockEnqueue.mockClear();
    await after(() => change('ana', 't1', { add: { m: { text: 'Cough medicine', at: 3, for: 'pharmacy' } } }));
    expect((await both()).map(words)).toEqual([['Rolls'], ['Rolls']]);
    expect(mockEnqueue).not.toHaveBeenCalled();
    expect(JSON.stringify([await everyTask(), await read('shares/ana_t1')].map(all => (all instanceof Map ? [...all] : all)))).not.toContain('Cough');
  });

  it('shared before the copies were kept the same: the first thing taken out stays out', async () => {
    await db().doc('shares/ana_t1').update({ synced: GONE });
    await after(() => change('bob', copy, { remove: ['c'] }));
    expect((await both()).map(words)).toEqual([['✓Milk', 'Eggs'], ['✓Milk', 'Eggs']]);
  });

  describe('up to 20 things (owner, 2026-12-31)', () => {
    const things = (from: number, to: number) => Object.fromEntries(
      Array.from({ length: to - from }, (_, i) => [`n${from + i}`, { text: `Thing ${from + i}`, at: 10 + from + i }]));
    const full = { code: 'failed-precondition', details: { listFull: true } };

    it('both add at the same moment and go past it: nothing is lost', async () => {
      await after(() => change('ana', 't1', { add: things(0, 16) }));
      await after(async () => { await change('ana', 't1', { add: things(16, 17) }); await change('bob', copy, { add: things(17, 18) }); });
      expect((await both()).map(task => words(task).length)).toEqual([21, 21]);
    });

    it('hundreds written past the app stay on that account, and the rest passes once they go', async () => {
      await after(() => change('bob', copy, { add: things(0, 300) }));
      expect(words((await both())[0])).toHaveLength(3);
      await after(() => change('bob', copy, { list: { r: { text: 'Rolls', at: 1 } } }));
      expect((await both()).map(words)).toEqual([['Rolls'], ['Rolls']]);
    });

    it('a longer one is not sent', async () => {
      const task = (n: number) => ({ title: 'Go to the bakery', poi: 'bakery', done: false, list: things(0, n) });
      await db().doc('users/ana/tasks/t5').set(task(21));
      await expect(friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't5' })).rejects.toMatchObject(full);
      expect(await read('shares/ana_t5')).toBeUndefined();
      await db().doc('users/ana/tasks/t5').set(task(20));
      await expect(friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't5' })).resolves.toEqual({});
    });

    it('one that grew while it waited crosses whole, and can still be made shorter', async () => {
      await db().doc('users/ana/tasks/t6').set({ title: 'Go to the bakery', poi: 'bakery', done: false, list: things(0, 20) });
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't6' });
      await phone('ana', 't6', { list: things(0, 23) });
      const had = await ids('users/bob/tasks');
      await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 't6', accept: true });
      const id = (await ids('users/bob/tasks')).find(task => !had.includes(task))!;
      expect(words(await read(`users/bob/tasks/${id}`))).toHaveLength(23);
      await after(() => change('bob', id, { edit: { n1: 'Rolls' }, remove: ['n0'] }));
      expect(words(await read('users/ana/tasks/t6'))).toHaveLength(22);
    });
  });

  describe('what a phone wrote by itself, past the app', () => {
    it('stays on its own account, and the rest still passes', async () => {
      await after(() => phone('ana', 't1', { title: { evil: 1 }, storeSubtype: 'nothing', 'list.b.text': ['x'], description: 'Fine' }));
      const [mine, theirs] = await both();
      expect(theirs).toMatchObject({ title: 'Go to the supermarket', poi: 'supermarket', description: 'Fine' });
      expect(theirs).not.toHaveProperty('storeSubtype');
      expect(words(theirs)).toEqual(['✓Milk', 'Eggs', 'Rice']);
      expect(mine.title).toEqual({ evil: 1 });
    });

    it('does not cross when the task is sent or accepted either', async () => {
      const bad = { poi: 'bakery', done: false, category: { evil: 1 } };
      await db().doc('users/ana/tasks/t4').set({ ...bad, title: { evil: 1 } });
      await expect(friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't4' })).rejects.toMatchObject({ code: 'invalid-argument' });
      await db().doc('users/ana/tasks/t4').set({ ...bad, title: 'Rolls', description: { evil: 1 } });
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't4' });
      expect((await read('users/bob/requests/task_ana_t4')).task).toEqual({ title: 'Rolls', poi: 'bakery' });
      await phone('ana', 't4', { title: ['evil'] });
      const had = await ids('users/bob/tasks');
      await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 't4', accept: true });
      const id = (await ids('users/bob/tasks')).find(task => !had.includes(task));
      expect((await read(`users/bob/tasks/${id}`)).title).toBe('Rolls');
    });
  });

  it('shared before the copies were kept the same: they become so, and no line is lost', async () => {
    await db().doc('shares/ana_t1').update({ synced: admin.firestore.FieldValue.delete() });
    await db().doc(`users/bob/tasks/${copy}`).update({ list: { z: { text: 'Tea', at: 8 } } });
    await after(() => phone('ana', 't1', { title: 'Market' }));
    for (const task of await both()) {
      expect(task.title).toBe('Market');
      expect(words(task)).toEqual(['✓Milk', 'Eggs', 'Rice', 'Tea']);
    }
  });

  describe('the alert when something is added', () => {
    const add = (id: string, text: string, at: number) => ask('ana', 't1', { add: { [id]: { text, at } } });
    /** The timer Google holds goes off. */
    const minuteLater = () => tellListAdded(mockEnqueue.mock.calls.at(-1)![0] as AlertAsk, db());
    const alert = async (uid = 'bob') => (await db().collection(`pendingNotifications/${uid}/items`).where('type', '==', 'friend_list_added').get()).docs.map(d => d.data());

    it('one thing: named, and a tap opens that list', async () => {
      await add('d', 'butter', 4);
      expect(await alert()).toEqual([]);
      expect(mockEnqueue).toHaveBeenCalledWith({ shareId: 'ana_t1', to: 'bob' }, { scheduleDelaySeconds: 60 });
      await minuteLater();
      await minuteLater();
      expect(await alert()).toEqual([expect.objectContaining({
        title: '@ana added to your shared list', body: 'Butter', data: { type: 'friend_list_added', screen: 'TaskList', taskId: copy },
      })]);
      expect(await alert('ana')).toEqual([]);
    });

    it('several close together: one alert, in both languages', async () => {
      await add('d', 'Butter', 4);
      await add('e', 'Bread', 5);
      await ask('ana', 't1', { add: { f: { text: 'Salt', at: 6 }, g: { text: 'Tea', at: 7 } } });
      expect(mockEnqueue).toHaveBeenCalledTimes(1);
      await db().doc('users/bob').update({ language: 'pt-PT' });
      await minuteLater();
      expect(await alert()).toEqual([expect.objectContaining({
        title: '@ana acrescentou algo à vossa lista', body: 'Butter, bread e mais duas coisas',
      })]);
    });

    it('something taken out and put back is on both again, with no alert (KAN-712)', async () => {
      await after(() => change('ana', 't1', { remove: ['b'] }));
      expect(words((await both())[1])).toEqual(['✓Milk', 'Rice']);
      await after(() => change('ana', 't1', { add: { b: { text: 'Eggs', at: 2 } } }));
      for (const task of await both()) { expect(words(task)).toEqual(['✓Milk', 'Eggs', 'Rice']); }
      expect(mockEnqueue).not.toHaveBeenCalled();
    });

    it('both add at the same moment: each is told of the other\'s', async () => {
      await after(async () => {
        await change('ana', 't1', { add: { d: { text: 'Butter', at: 4 } } });
        await change('bob', copy, { add: { e: { text: 'Bread', at: 5 } } });
      });
      for (const [asked] of mockEnqueue.mock.calls) { await tellListAdded(asked as AlertAsk, db()); }
      expect((await alert()).map(a => a.body)).toEqual(['Butter']);
      expect((await alert('ana')).map(a => a.body)).toEqual(['Bread']);
    });

    it('works the other way too', async () => {
      await ask('bob', copy, { add: { d: { text: 'Butter', at: 4 }, e: { text: 'Bread', at: 5 } } });
      await minuteLater();
      expect(await alert('ana')).toEqual([expect.objectContaining({ title: '@bob added to your shared list', body: 'Butter and bread', data: expect.objectContaining({ taskId: 't1' }) })]);
    });

    it('names only what is still to get, and says nothing when nothing is', async () => {
      await add('d', 'Butter', 4);
      await add('e', 'Bread', 5);
      await ask('ana', 't1', { remove: ['d'] });
      await after(() => paint('bob', copy, 'e'));
      await minuteLater();
      expect(await alert()).toEqual([]);
      await add('f', 'Salt', 6);
      expect(mockEnqueue).toHaveBeenCalledTimes(2);
      await minuteLater();
      expect((await alert()).map(a => a.body)).toEqual(['Salt']);
    });

    it('with two shared lists, says which one', async () => {
      await db().doc('users/ana/tasks/t2').set({ title: 'Go to the bakery', poi: 'bakery', done: false, list: { r: { text: 'Rolls', at: 1 } } });
      await share('t2');
      await add('d', 'Butter', 4);
      await minuteLater();
      expect((await alert()).map(a => a.body)).toEqual(['Butter · Go to the supermarket']);
    });

    it('a pharmacy list never says what', async () => {
      await db().doc('users/ana/tasks/t3').set({ title: 'Go to the pharmacy', poi: 'pharmacy', done: false, list: { r: { text: 'Plasters', at: 1 } } });
      await share('t3');
      await ask('ana', 't3', { add: { m: { text: 'Cough medicine', at: 2 } } });
      await minuteLater();
      const [said] = await alert();
      expect(said).toMatchObject({ title: '@ana added to your shared list', body: '' });
      expect(JSON.stringify(said)).not.toMatch(/Cough|Go to/);
    });

    it.each([[true, 'en'], [false, 'en'], [true, 'pt-PT'], [false, 'pt-PT']] as const)(
      'a pharmacy task arrives with no title and nothing on its list (list: %s, %s)', async (hasList, language) => {
        await db().doc('users/bob').update({ language });
        await db().doc('users/ana/tasks/t7').set({
          title: 'Collect insulin', poi: 'pharmacy', done: false, ...(hasList ? { list: { r: { text: 'Needles', at: 1 } } } : {}),
        });
        await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't7' });
        const said = await read('pendingNotifications/bob/items/task_ana_t7');
        expect(said).toMatchObject({ ...PHARMACY_SENT_WORDS[language]('ana', hasList), data: { type: 'friend_task', screen: 'SharedTaskInbox' } });
        expect(JSON.stringify(said)).not.toMatch(/insulin|Needles/i);
      });

    it('silent with "From people" switched off; none for paint, corrections or a finished task', async () => {
      await after(() => paint('ana', 't1', 'b'));
      await ask('ana', 't1', { edit: { b: 'Six eggs' }, remove: ['c'] });
      expect(mockEnqueue).not.toHaveBeenCalled();
      await db().doc('users/bob/userPreferences/prefs').set({ sharedTasks: false });
      await add('d', 'Butter', 4);
      await minuteLater();
      expect(await alert()).toEqual([expect.objectContaining({ silent: true })]);
      await add('e', 'Bread', 5);
      await after(() => phone('bob', copy, { done: true }));
      await minuteLater();
      expect(await alert()).toHaveLength(1);
    });

    it('a timer that can\'t be set does not undo the thing', async () => {
      const log = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockEnqueue.mockRejectedValueOnce(new Error('down'));
      await add('d', 'Butter', 4);
      expect(words((await both())[1])).toContain('Butter');
      expect(log).toHaveBeenCalled();
      log.mockRestore();
    });
  });
});
