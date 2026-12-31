/**
 * KAN-650: two accounts, from search to brush, on the Firestore emulator. The
 * jobs Firebase would start on a write are called here with that write.
 *
 * Needs the emulator: `npm run test:rules` at the root. Skipped without one.
 */
import * as admin from 'firebase-admin';

const live = !!process.env.FIRESTORE_EMULATOR_HOST;
if (!live && process.env.REQUIRE_FIRESTORE_EMULATOR) { throw new Error('No Firestore emulator.'); }
if (live) { admin.initializeApp({ projectId: 'demo-friends' }); }
// The first call waits for the emulator to warm up.
jest.setTimeout(30_000);

const files = new Map<string, { contentType: string; size: number; timeCreated: string }>();
const picture = (size: number, timeCreated = new Date().toISOString()) => ({ contentType: 'image/jpeg', size, timeCreated });
jest.mock('firebase-admin/storage', () => ({ getDownloadURL: async (file: { name: string }) => `https://files/${file.name}` }));

import * as friends from '../friends';
import { onTaskChanged } from '../friendTasks';
import { NOTICE_WORDS, pushNotice } from '../friendNotices';

const db = () => admin.firestore();
const read = async (path: string) => (await db().doc(path).get()).data();
const ids = async (path: string) => (await db().collection(path).get()).docs.map(d => d.id).sort();
const notices = async (uid: string) =>
  (await db().collection(`pendingNotifications/${uid}/items`).get()).docs.map(d => d.data().type).sort();

/** A phone's write, and the job Firebase starts for it. */
async function write(uid: string, taskId: string, change: object | null) {
  const ref = db().doc(`users/${uid}/tasks/${taskId}`);
  const before = (await ref.get()).data();
  if (change === null) { await ref.delete(); } else { await ref.set(change, { merge: true }); }
  const after = (await ref.get()).data();
  // Firebase may run a job twice.
  await onTaskChanged(uid, taskId, before, after);
  await onTaskChanged(uid, taskId, before, after);
}
/** The job for a task the server itself removed. */
const removedByServer = (uid: string, taskId: string, before: object) =>
  onTaskChanged(uid, taskId, before as never, undefined);

const brush = { done: true, completedAt: new Date(), completedHour: 12 };
const undo = { done: false, completedAt: admin.firestore.FieldValue.delete() };

async function befriended() {
  await friends.invite(db(), 'ana', { uid: 'bob' });
  await friends.answerInvite(db(), 'bob', { uid: 'ana', accept: true });
}
async function shared() {
  await befriended();
  await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' });
  await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 't1', accept: true });
  return (await ids('users/bob/tasks'))[0];
}

(live ? describe : describe.skip)('friends', () => {
  beforeEach(async () => {
    files.clear();
    jest.spyOn(admin, 'auth').mockReturnValue({
      getUsers: async () => ({ users: [
        { uid: 'ana', providerData: [{ providerId: 'google.com', photoURL: 'https://google/ana' }] },
        { uid: 'bob', photoURL: 'https://typed-by-the-app', providerData: [{ providerId: 'password' }] },
      ] }),
    } as never);
    const bucket = {
      file: (name: string) => ({
        name,
        exists: async () => [files.has(name)],
        metadata: files.get(name),
        getMetadata: async () => [files.get(name)],
        delete: async () => { files.delete(name); },
      }),
      getFiles: async ({ prefix }: { prefix: string }) => [[...files.keys()].filter(n => n.startsWith(prefix)).map(bucket.file)],
    };
    jest.spyOn(admin, 'storage').mockReturnValue({ bucket: () => bucket } as never);

    await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-friends/databases/(default)/documents`, { method: 'DELETE' });
    for (const [uid, username] of [['ana', 'ana_silva'], ['bob', 'bobby'], ['eve', 'ana_eve']]) {
      await db().doc(`users/${uid}`).set({ username, displayName: `Real ${uid}`, email: `${uid}@mail.test`, totalPoints: 0 });
      await db().doc(`usernames/${username}`).set({ uid });
    }
    await db().doc('users/ana/tasks/t1').set({
      title: 'Buy bread', category: 'errands', poi: 'bakery', description: 'Rye', done: false,
      scheduledDate: '2026-12-31', tripId: 'trip1',
    });
  });
  afterAll(() => Promise.all(admin.apps.map(app => app?.delete())));

  describe('finding', () => {
    it('answers the start of a username, with nothing but picture, username and how they stand', async () => {
      expect(await friends.search(db(), 'bob', { query: '@Ana' })).toEqual({ people: [
        { uid: 'eve', username: 'ana_eve', photoURL: null, relation: 'none' },
        { uid: 'ana', username: 'ana_silva', photoURL: 'https://google/ana', relation: 'none' },
      ] });
      expect(await friends.search(db(), 'bob', { query: 'an' })).toEqual({ people: [] });
      expect(await friends.search(db(), 'bob', { query: 'Real ana' })).toEqual({ people: [] });
      expect((await friends.search(db(), 'ana', { query: 'ana' })).people.map(p => p.uid)).toEqual(['eve']);
    });

    it('never shows a picture address the account typed itself', async () => {
      expect((await friends.search(db(), 'ana', { query: 'bob' })).people[0].photoURL).toBeNull();
    });

    it('shows points and achievements to friends only', async () => {
      await db().doc('users/ana').update({ totalPoints: 40, achievements: {
        first_brush: { earnCount: 1, earnedAt: new Date(5) }, the_usual: { earnCount: 0, progress: 3 },
        // KAN-684: it would say when Ana is away from home.
        far_100: { earnCount: 1, earnedAt: new Date(6) },
      } });
      expect(await friends.profile(db(), 'bob', { username: 'ana_silva' }))
        .toEqual({ uid: 'ana', username: 'ana_silva', photoURL: 'https://google/ana', relation: 'none' });
      await befriended();
      expect(await friends.profile(db(), 'bob', { uid: 'ana' })).toMatchObject({
        relation: 'friend', totalPoints: 40, achievements: [{ type: 'first_brush', earnedAt: 5 }],
      });
      const own = await friends.profile(db(), 'ana', { uid: 'ana' });
      expect('achievements' in own && own.achievements).toHaveLength(2);
    });
  });

  describe('inviting', () => {
    it('waits for an answer, then both are friends', async () => {
      expect(await friends.invite(db(), 'ana', { uid: 'bob' })).toEqual({ relation: 'invited' });
      expect(await friends.invite(db(), 'ana', { uid: 'bob' })).toEqual({ relation: 'invited' });
      expect(await ids('users/bob/friends')).toEqual([]);
      expect(await read('users/bob/requests/invite_ana')).toMatchObject({ type: 'invite', from: 'ana', username: 'ana_silva' });
      expect(await notices('bob')).toEqual(['friend_invite']);
      expect((await friends.search(db(), 'bob', { query: 'ana_s' })).people[0].relation).toBe('invitedYou');

      expect(await friends.answerInvite(db(), 'bob', { uid: 'ana', accept: true })).toEqual({ relation: 'friend' });
      expect(await friends.answerInvite(db(), 'bob', { uid: 'ana', accept: true })).toEqual({ relation: 'friend' });
      expect(await read('users/ana/friends/bob')).toMatchObject({ username: 'bobby', photoURL: null });
      expect(await read('users/bob/friends/ana')).toMatchObject({ username: 'ana_silva', photoURL: 'https://google/ana' });
      expect(await ids('users/bob/requests')).toEqual([]);
      expect(await notices('bob')).toEqual([]);
      expect(await notices('ana')).toEqual(['friend_accepted']);
    });

    it('leaves nothing after a no', async () => {
      await friends.invite(db(), 'ana', { uid: 'bob' });
      expect(await friends.answerInvite(db(), 'bob', { uid: 'ana', accept: false })).toEqual({ relation: 'none' });
      expect([await ids('users/ana/friends'), await ids('users/bob/requests'), await notices('ana')]).toEqual([[], [], []]);
    });

    it('takes asking back as a yes', async () => {
      await friends.invite(db(), 'ana', { uid: 'bob' });
      expect(await friends.invite(db(), 'bob', { uid: 'ana' })).toEqual({ relation: 'friend' });
      expect(await ids('users/bob/requests')).toEqual([]);
    });

    it('cannot befriend someone who never asked, or yourself', async () => {
      expect(await friends.answerInvite(db(), 'bob', { uid: 'ana', accept: true })).toEqual({ relation: 'none' });
      expect(await ids('users/bob/friends')).toEqual([]);
      await expect(friends.invite(db(), 'ana', { uid: 'ana' })).rejects.toMatchObject({ code: 'invalid-argument' });
      await expect(friends.invite(db(), 'ana', { uid: 'x/tasks/y' })).rejects.toMatchObject({ code: 'invalid-argument' });
    });
  });

  describe('blocking and reporting', () => {
    it('ends it both ways, and neither finds the other', async () => {
      const copy = await shared();
      await friends.block(db(), 'bob', { uid: 'ana' });

      for (const [one, other, name] of [['ana', 'bob', 'bobby'], ['bob', 'ana', 'ana_silva']]) {
        expect(await ids(`users/${one}/friends`)).toEqual([]);
        expect((await friends.search(db(), one, { query: name })).people).toEqual([]);
        await expect(friends.profile(db(), one, { username: name })).rejects.toMatchObject({ code: 'not-found', message: 'nobody' });
        await expect(friends.invite(db(), one, { uid: other })).rejects.toMatchObject({ code: 'not-found', message: 'nobody' });
      }
      await expect(friends.profile(db(), 'ana', { username: 'no_one' })).rejects.toMatchObject({ code: 'not-found', message: 'nobody' });
      // Each keeps the task, as their own.
      expect(await read('users/ana/tasks/t1')).not.toHaveProperty('sharedWith');
      expect(await read(`users/bob/tasks/${copy}`)).not.toHaveProperty('sharedFrom');
      expect(await ids('shares')).toEqual([]);
      // Nothing says so; the phone only reads its list again.
      expect((await db().collection('pendingNotifications/ana/items').where('type', '==', 'friend_lists').get()).docs.map(d => d.data()))
        .toEqual([expect.objectContaining({ silent: true, title: '', body: '' })]);

      await friends.unblock(db(), 'bob', { uid: 'ana' });
      expect(await friends.invite(db(), 'ana', { uid: 'bob' })).toEqual({ relation: 'invited' });
    });

    it('keeps what was reported, once per person', async () => {
      await friends.report(db(), 'bob', { uid: 'ana', what: 'picture' });
      await friends.report(db(), 'bob', { uid: 'ana', what: 'picture' });
      expect(await ids('reports')).toHaveLength(1);
      expect(await read('reports/ana_picture_bob')).toMatchObject({ about: 'ana', by: 'bob', photoURL: 'https://google/ana' });
      await expect(friends.report(db(), 'bob', { uid: 'ana', what: 'x' })).rejects.toMatchObject({ code: 'invalid-argument' });
    });
  });

  describe('sending a task', () => {
    it('is for friends only, one at a time, and open tasks only', async () => {
      await expect(friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' })).rejects.toMatchObject({ message: 'not_friends' });
      await befriended();
      await friends.invite(db(), 'ana', { uid: 'eve' });
      await friends.answerInvite(db(), 'eve', { uid: 'ana', accept: true });
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' });
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' });
      await expect(friends.sendTask(db(), 'ana', { uid: 'eve', taskId: 't1' })).rejects.toMatchObject({ message: 'already_shared' });
      await db().doc('users/ana/tasks/t2').set({ title: 'Done', done: true });
      await expect(friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't2' })).rejects.toMatchObject({ message: 'not_open' });
      await db().doc('users/ana/tasks/t3').set({ title: 'From Eve', done: false, sharedFrom: { uid: 'eve' } });
      await expect(friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't3' })).rejects.toMatchObject({ message: 'not_open' });
    });

    it('stays with the sender, and reaches the friend without dates or trips', async () => {
      await befriended();
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' });
      expect(await read('users/ana/tasks/t1')).toMatchObject({ done: false, sharedWith: { uid: 'bob', username: 'bobby', state: 'waiting' } });

      await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 't1', accept: true });
      expect(await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 't1', accept: true })).toEqual({ gone: true });
      const [copy] = await ids('users/bob/tasks');
      expect(await read(`users/bob/tasks/${copy}`)).toEqual({
        title: 'Buy bread', category: 'errands', poi: 'bakery', description: 'Rye', done: false,
        createdAt: expect.anything(), sharedFrom: { uid: 'ana', username: 'ana_silva', taskId: 't1' },
      });
      expect(await read('users/ana/tasks/t1')).toHaveProperty('sharedWith.state', 'accepted');
      expect(await read('users/ana')).toMatchObject({ totalPoints: 10, achievements: { task_shared: { earnCount: 1 } } });
      expect(await notices('ana')).toEqual(['achievement', 'friend_accepted', 'friend_task_accepted']);
    });

    it('stays unmarked with the sender after a no', async () => {
      await befriended();
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' });
      await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 't1', accept: false });
      expect(await read('users/ana/tasks/t1')).not.toHaveProperty('sharedWith');
      expect([await ids('shares'), await ids('users/bob/tasks'), await ids('users/bob/requests')]).toEqual([[], [], []]);
      expect(await read('pendingNotifications/ana/items/declined_ana_t1')).toMatchObject({
        ...NOTICE_WORDS.en.friend_task_declined('bobby', 'Buy bread'), data: { screen: 'Today' },
      });
    });

    it('puts a category of the sender\'s own under the friend\'s of that name, or errands', async () => {
      await befriended();
      await db().doc('users/ana/categories/c1').set({ name: 'Garden' });
      await db().doc('users/bob/categories/c9').set({ name: 'garden' });
      await db().doc('users/ana/categories/c2').set({ name: 'Boat' });
      for (const [id, category] of [['g', 'c1'], ['h', 'c2']]) {
        await db().doc(`users/ana/tasks/${id}`).set({ title: id, category, done: false });
        await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: id });
        await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: id, accept: true });
      }
      const copies = (await db().collection('users/bob/tasks').get()).docs.map(d => [d.data().title, d.data().category]).sort();
      expect(copies).toEqual([['g', 'c9'], ['h', 'errands']]);
    });

    it('is taken without a category when the sender chose none (KAN-705)', async () => {
      await befriended();
      await db().doc('users/ana/tasks/n').set({ title: 'Stamps', poi: 'post', done: false });
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 'n' });
      expect(await read('users/bob/requests/' + (await ids('users/bob/requests'))[0])).not.toHaveProperty('categoryName');
      await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 'n', accept: true });
      const [copy] = await ids('users/bob/tasks');
      expect(await read(`users/bob/tasks/${copy}`)).toEqual({
        title: 'Stamps', poi: 'post', done: false,
        createdAt: expect.anything(), sharedFrom: { uid: 'ana', username: 'ana_silva', taskId: 'n' },
      });
    });
  });

  it('the friend\'s copy has what is on the list when they accept, without what is painted (KAN-706)', async () => {
    await befriended();
    const line = (text: string, at: number, painted?: boolean) => ({ text, at, ...(painted === undefined ? {} : { painted }) });
    await db().doc('users/ana/tasks/t1').update({ list: { a: line('Rye', 1, true), b: line('Rolls', 2), c: line('Cake', 3, false) } });
    await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' });
    expect(JSON.stringify(await read('users/bob/requests/' + (await ids('users/bob/requests'))[0]))).not.toContain('Rolls');
    // Added after sending, a line with no words left, and one with no time.
    await db().doc('users/ana/tasks/t1').update({ 'list.d': line('Butter', 4), 'list.e': { painted: false }, 'list.f': { text: 'Jam' } });
    await friends.answerTask(db(), 'bob', { uid: 'ana', taskId: 't1', accept: true });
    const [copy] = await ids('users/bob/tasks');
    expect((await read(`users/bob/tasks/${copy}`))!.list).toEqual({ b: line('Rolls', 2), c: line('Cake', 3), d: line('Butter', 4), f: line('Jam', 0) });
  });

  it('a list with everything painted is no list for the friend (KAN-706)', async () => {
    await db().doc('users/ana/tasks/t1').update({ list: { a: { text: 'Rye', at: 1, painted: true } } });
    expect(await read(`users/bob/tasks/${await shared()}`)).not.toHaveProperty('list');
  });

  describe('brushing a shared task', () => {
    it('friend first: it leaves the sender\'s list, and the friend earns it', async () => {
      const copy = await shared();
      const mine = (await read('users/ana/tasks/t1'))!;
      await write('bob', copy, brush);
      await removedByServer('ana', 't1', mine);

      expect(await read('users/ana/tasks/t1')).toBeUndefined();
      expect(await read(`users/bob/tasks/${copy}`)).toMatchObject({ done: true });
      expect(await read('users/bob')).toMatchObject({ totalPoints: 10, achievements: { friend_task: { earnCount: 1 } } });
      expect(await notices('ana')).toContain('friend_task_brushed');
      expect(await notices('bob')).not.toContain('friend_task_brushed');

      // Tidied away days later.
      await write('bob', copy, null);
      expect(await ids('shares')).toEqual([]);
    });

    it('friend first, with a list half painted: the friend gets the rest, nothing is kept, and an undo has the sender\'s own lines (KAN-706)', async () => {
      const list = { a: { text: 'Rye', at: 1, painted: true }, b: { text: 'Rolls', at: 2 } };
      await db().doc('users/ana/tasks/t1').update({ list });
      const copy = await shared();
      expect((await read(`users/bob/tasks/${copy}`))!.list).toEqual({ b: { text: 'Rolls', at: 2 } });
      await write('bob', copy, brush);
      expect(await ids('users/ana/tasks')).toEqual([]);
      await write('bob', copy, undo);
      expect(await read('users/ana/tasks/t1')).toMatchObject({ list, done: false });
    });

    it('friend takes it back: the sender has it again, as it was', async () => {
      const copy = await shared();
      const mine = await read('users/ana/tasks/t1');
      await write('bob', copy, brush);
      await write('bob', copy, undo);
      await removedByServer('ana', 't1', mine!);

      expect(await read('users/ana/tasks/t1')).toEqual(mine);
      expect(await read(`users/bob/tasks/${copy}`)).toMatchObject({ done: false });
      expect(await notices('ana')).not.toContain('friend_task_brushed');
      // Without a word, the phone reads its list again and drops what it had said.
      expect(await read('pendingNotifications/ana/items/undone_brushed_ana_t1'))
        .toMatchObject({ type: 'friend_lists', silent: true, data: { undoes: 'brushed_ana_t1' } });

      await write('bob', copy, brush);
      expect(await read('users/ana/tasks/t1')).toBeUndefined();
      expect(await notices('ana')).toContain('friend_task_brushed');
      expect(await notices('ana')).not.toContain('friend_lists');
      // KAN-684: taken back and brushed again is still one task from a friend.
      expect(await read('users/bob')).toMatchObject({ totalPoints: 10, achievements: { friends_3: { progress: 1, earnCount: 0 } } });
    });

    it('sender first: it leaves the friend\'s list and they are told', async () => {
      const copy = await shared();
      await write('ana', 't1', brush);
      expect(await read(`users/bob/tasks/${copy}`)).toBeUndefined();
      expect(await notices('bob')).toEqual(['friend_task_brushed']);
      expect(await read('users/ana/tasks/t1')).not.toHaveProperty('sharedWith');
      expect(await read('users/bob')).toHaveProperty('totalPoints', 0);
    });

    it('sender deletes it: the same, in other words', async () => {
      const copy = await shared();
      await write('ana', 't1', null);
      expect(await read(`users/bob/tasks/${copy}`)).toBeUndefined();
      expect(await notices('bob')).toEqual(['friend_task_taken_back']);
    });

    it('before an answer, it is withdrawn and nobody is told in words', async () => {
      await befriended();
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' });
      await write('ana', 't1', brush);
      expect([await ids('users/bob/requests'), await notices('bob'), await ids('shares')]).toEqual([[], ['friend_lists'], []]);
    });

    it('both at once: each keeps their own', async () => {
      const copy = await shared();
      const [mine, theirs] = [await read('users/ana/tasks/t1'), await read(`users/bob/tasks/${copy}`)];
      await db().doc('users/ana/tasks/t1').update(brush);
      await db().doc(`users/bob/tasks/${copy}`).update(brush);
      await onTaskChanged('ana', 't1', mine, await read('users/ana/tasks/t1'));
      await onTaskChanged('bob', copy, theirs, await read(`users/bob/tasks/${copy}`));
      expect(await read('users/ana/tasks/t1')).toMatchObject({ done: true });
      expect(await read(`users/bob/tasks/${copy}`)).toMatchObject({ done: true });
      expect(await read('users/bob')).toHaveProperty('achievements.friend_task');
      expect(await ids('shares')).toEqual([]);
    });

    it('brushed, undone and deleted before any job ran: the sender keeps theirs', async () => {
      const copy = await shared();
      const open = (await read(`users/bob/tasks/${copy}`))!;
      await db().doc(`users/bob/tasks/${copy}`).delete();
      await onTaskChanged('bob', copy, open, { ...open, done: true });
      await onTaskChanged('bob', copy, { ...open, done: true }, open);
      await onTaskChanged('bob', copy, open, undefined);
      expect(await read('users/ana/tasks/t1')).toMatchObject({ title: 'Buy bread', done: false });
      expect(await read('users/ana/tasks/t1')).not.toHaveProperty('sharedWith');
      expect(await read('users/bob')).toHaveProperty('totalPoints', 0);
    });

    it('undone, then deleted before the undo was seen: the sender has it again', async () => {
      const copy = await shared();
      const open = (await read(`users/bob/tasks/${copy}`))!;
      await write('bob', copy, brush);
      await db().doc(`users/bob/tasks/${copy}`).delete();
      await onTaskChanged('bob', copy, { ...open, done: true }, open);
      await onTaskChanged('bob', copy, open, undefined);
      expect(await read('users/ana/tasks/t1')).toMatchObject({ title: 'Buy bread', done: false });
      expect(await read('users/ana/tasks/t1')).not.toHaveProperty('sharedWith');
      expect(await notices('ana')).not.toContain('friend_task_brushed');
    });

    it('friendship ends after an undo: the sender has it again; after a brush, it stays brushed', async () => {
      const copy = await shared();
      await write('bob', copy, brush);
      await db().doc(`users/bob/tasks/${copy}`).update(undo);
      await friends.remove(db(), 'ana', { uid: 'bob' });
      expect(await read('users/ana/tasks/t1')).toMatchObject({ title: 'Buy bread', done: false });
      expect(await read('users/ana/tasks/t1')).not.toHaveProperty('sharedWith');

      await db().doc(`users/bob/tasks/${copy}`).delete();
      const again = await shared();
      await write('bob', again, brush);
      await friends.block(db(), 'bob', { uid: 'ana' });
      expect(await read('users/ana/tasks/t1')).toBeUndefined();
    });

    it('friend deletes theirs: the sender\'s stays, free to send again', async () => {
      const copy = await shared();
      await write('bob', copy, null);
      const mine = await read('users/ana/tasks/t1');
      expect(mine).toMatchObject({ done: false });
      expect(mine).not.toHaveProperty('sharedWith');
      expect(await notices('ana')).toContain('friend_lists');
      expect(await read('users/bob')).toHaveProperty('totalPoints', 0);
      await friends.sendTask(db(), 'ana', { uid: 'bob', taskId: 't1' });
    });

    it('a mark a phone wrote by itself moves nothing', async () => {
      await befriended();
      await db().doc('users/bob/tasks/fake').set({ title: 'x', done: false, sharedFrom: { uid: 'ana', taskId: 't1' } });
      await write('bob', 'fake', brush);
      await write('bob', 'fake', undo);
      await write('bob', 'fake', null);
      expect(await read('users/ana/tasks/t1')).toMatchObject({ title: 'Buy bread', done: false });
      expect(await read('users/bob')).toHaveProperty('totalPoints', 0);
    });
  });

  describe('notices', () => {
    it('speak the language chosen, or else the newest phone\'s', async () => {
      await db().doc('users/bob/tokens/old').set({ createdAt: new Date(1), lang: 'en' });
      await db().doc('users/bob/tokens/new').set({ createdAt: new Date(2), lang: 'pt-PT' });
      await friends.invite(db(), 'ana', { uid: 'bob' });
      expect((await read('pendingNotifications/bob/items/invite_ana'))!.title).toBe(NOTICE_WORDS['pt-PT'].friend_invite('ana_silva', '').title);
      await db().doc('users/bob').update({ language: 'en' });
      await friends.invite(db(), 'eve', { uid: 'bob' });
      expect((await read('pendingNotifications/bob/items/invite_eve'))!.title).toBe(NOTICE_WORDS.en.friend_invite('ana_eve', '').title);
    });

    it('stay silent when switched off, with the request still waiting', async () => {
      await db().doc('users/bob/userPreferences/prefs').set({ sharedTasks: false });
      await db().doc('users/bob/tokens/phone').set({ createdAt: new Date() });
      await friends.invite(db(), 'ana', { uid: 'bob' });
      expect(await ids('users/bob/requests')).toEqual(['invite_ana']);
      expect(await read('pendingNotifications/bob/items/invite_ana')).toMatchObject({ silent: true });
      const send = jest.fn();
      await pushNotice('bob', 'invite_ana', db(), { send } as never);
      expect(send).not.toHaveBeenCalled();
    });

    it('wake each phone, forget dead ones, and try again after a failure', async () => {
      for (const phone of ['good', 'dead']) { await db().doc(`users/bob/tokens/${phone}`).set({ createdAt: new Date() }); }
      await friends.invite(db(), 'ana', { uid: 'bob' });
      const send = jest.fn(async ({ token }: { token: string }) => {
        if (token === 'dead') { throw Object.assign(new Error('x'), { code: 'messaging/registration-token-not-registered' }); }
        return 'ok';
      });
      await pushNotice('bob', 'invite_ana', db(), { send } as never);
      expect(send).toHaveBeenCalledWith(expect.objectContaining({ token: 'good', data: expect.objectContaining({ noticeId: 'invite_ana', uid: 'bob' }) }));
      expect(await ids('users/bob/tokens')).toEqual(['good']);
      await expect(pushNotice('bob', 'invite_ana', db(), { send: async () => { throw new Error('down'); } } as never)).rejects.toThrow('down');

      send.mockClear();
      await db().doc('pendingNotifications/bob/items/invite_ana').delete();
      await pushNotice('bob', 'invite_ana', db(), { send } as never);
      expect(send).not.toHaveBeenCalled();
    });
  });

  it('puts a new picture on every friend\'s list, keeps one file, and takes it away again', async () => {
    await befriended();
    files.set('profilePictures/bob/old.jpg', picture(10, '2026-01-01T00:00:00Z'));
    files.set('profilePictures/bob/new.jpg', picture(90_000));
    files.set('profilePictures/bob/big.jpg', picture(900_000));
    await expect(friends.setPicture(db(), 'bob', { id: 'big' })).rejects.toMatchObject({ code: 'invalid-argument' });
    await friends.setPicture(db(), 'bob', { id: 'new' });
    expect(await read('users/ana/friends/bob')).toHaveProperty('photoURL', 'https://files/profilePictures/bob/new.jpg');
    expect([...files.keys()]).toEqual(['profilePictures/bob/new.jpg']);
    await friends.setPicture(db(), 'bob', {});
    expect(await read('users/ana/friends/bob')).toHaveProperty('photoURL', null);
    expect(files.size).toBe(0);
    // A Google account that removed its picture shows none, not Google's.
    await friends.setPicture(db(), 'ana', {});
    expect((await friends.search(db(), 'bob', { query: 'ana_s' })).people[0].photoURL).toBeNull();
  });

  it('leaves another phone\'s upload alone, and removes the picture it replaced', async () => {
    await befriended();
    for (const id of ['a', 'b']) { files.set(`profilePictures/bob/${id}.jpg`, picture(10)); }
    await friends.setPicture(db(), 'bob', { id: 'a' });
    expect(files.has('profilePictures/bob/b.jpg')).toBe(true);
    await friends.setPicture(db(), 'bob', { id: 'b' });
    expect([...files.keys()]).toEqual(['profilePictures/bob/b.jpg']);
    expect(await read('users/ana/friends/bob')).toHaveProperty('photoURL', 'https://files/profilePictures/bob/b.jpg');
  });

  it('a picture that is saved is not called a failure when tidying fails', async () => {
    files.set('profilePictures/bob/a.jpg', picture(10));
    const bucket = admin.storage().bucket();
    jest.spyOn(bucket, 'getFiles').mockImplementation(async () => { throw new Error('down'); });
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(await friends.setPicture(db(), 'bob', { id: 'a' })).toEqual({ photoURL: 'https://files/profilePictures/bob/a.jpg' });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
