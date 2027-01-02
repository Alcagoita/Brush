/**
 * KAN-685: a surprise painting from the turn to the deletion, on the Firestore
 * emulator. The model and Storage are stand-ins; the jobs Firebase would start
 * on a write are called here.
 *
 * Needs the emulator: `npm run test:rules` at the root. Skipped without one.
 */
import * as admin from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';

const live = !!process.env.FIRESTORE_EMULATOR_HOST;
if (!live && process.env.REQUIRE_FIRESTORE_EMULATOR) { throw new Error('No Firestore emulator.'); }
if (live) { admin.initializeApp({ projectId: 'demo-paintings' }); }
jest.setTimeout(30_000);

const mockAsk = jest.fn();
jest.mock('../cloudflarePoi', () => ({ askForPicture: (words: string) => mockAsk(words), cloudflarePoiApiKey: {} }));

import * as challenges from '../challenges';
import type { Challenge } from '../challenges';
import * as friends from '../friends';
import { tellEveryone } from '../onChallengeNotifications';
import { clear, followUp, paint, wakePaintings } from '../paintings';
import { dayOf, holdPlace, myTurn } from '../paintingTurns';
import { runTaskCompletionRewards } from '../rewards';

const db = () => admin.firestore();
const read = async (path: string) => (await db().doc(path).get()).data();
const held = async (id = 'p1') => (await read(`challenges/${id}`)) as unknown as Challenge;
const DAY = 24 * 3_600_000;

/** What is in Storage. */
const files = new Map<string, string>();
const bucket = {
  file: (name: string) => ({
    name,
    exists: async () => [files.has(name)],
    save: async (bytes: Buffer) => { files.set(name, String(bytes)); },
    copy: async (to: { name: string }) => { files.set(to.name, files.get(name)!); },
    delete: async () => { files.delete(name); },
  }),
};

const WORDS = 'Three aliens taking a selfie';
const start = async (uids = ['bob'], data: object = { words: WORDS }, { id = 'p1', uid = 'ana', total = 5 } = {}) => {
  await friends.challenge(db(), uid, { id, type: 'painting', total, uids, ...data });
  await followUp(db(), id, undefined, await held(id));
};
const answer = (uid: string, accept = true, id = 'p1') => friends.answerChallenge(db(), uid, { id, accept });
/** As the job after a write: what people are told, and the clearing of one called off. */
const job = async (id = 'p1') => { await tellEveryone(id, db()); const c = await held(id); await followUp(db(), id, c, c); };

let tasks = 0;
async function brush(uid: string, at = Date.now()) {
  const id = `t${tasks += 1}`;
  await db().doc(`users/${uid}/tasks/${id}`).set({ title: 'Milk', done: true, completedAt: new Date(at) });
  await runTaskCompletionRewards(uid, id, undefined, db());
}
const brushes = async (uid: string, times: number) => { for (let i = 0; i < times; i += 1) { await brush(uid); } };
const told = async (uid: string) => (await db().collection(`pendingNotifications/${uid}/items`).get()).docs
  .map(d => d.data()).filter(d => String(d.type).startsWith('challenge_')).map(d => d.title).sort();
const why = (promise: Promise<unknown>) => promise.then(() => 'sent', err => err.details?.painting ?? err.message);
/** A whole painting by ana and bob. */
const finish = async () => { await start(); await answer('bob'); await brushes('ana', 3); await brushes('bob', 2); await job(); };
const earlierDay = (uid = 'ana') => db().doc(`paintingTurns/${uid}`).set({ day: '2020-01-01' }, { merge: true });

(live ? describe : describe.skip)('surprise paintings', () => {
  const now = jest.spyOn(Date, 'now');
  beforeEach(async () => {
    now.mockRestore();
    jest.spyOn(admin, 'auth').mockReturnValue({ getUsers: async () => ({ users: [] }) } as never);
    jest.spyOn(admin, 'storage').mockReturnValue({ bucket: () => bucket } as never);
    files.clear();
    files.set('readyPictures/r42.jpg', 'ours');
    mockAsk.mockReset().mockResolvedValue(Buffer.from('painted'));
    await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-paintings/databases/(default)/documents`, { method: 'DELETE' });
    for (const uid of ['ana', 'bob', 'rui']) { await db().doc(`users/${uid}`).set({ username: uid, totalPoints: 0 }); }
    for (const [a, b] of [['ana', 'bob'], ['ana', 'rui'], ['bob', 'rui']]) {
      await db().doc(`users/${a}/friends/${b}`).set({ username: b });
      await db().doc(`users/${b}/friends/${a}`).set({ username: a });
    }
  });
  afterAll(() => Promise.all(admin.apps.map(app => app?.delete())));

  it('own words: made, joined, counted together, finished, and gone after 7 days', async () => {
    await start(['bob', 'rui']);
    // Nobody waits for the picture, and nobody but ana has the idea.
    expect(mockAsk).toHaveBeenCalledWith(WORDS);
    expect(files.get('paintings/p1.jpg')).toBe('painted');
    expect(await held()).toMatchObject({ type: 'painting', status: 'waiting', picture: 'ready', total: 5, painted: 0 });
    expect(await held()).not.toHaveProperty('startsAt');
    const seen = JSON.stringify([await held(), await read('users/bob/requests/challenge_p1'), (await db().collection('pendingNotifications/bob/items').get()).docs.map(d => d.data())]);
    expect(seen).not.toMatch(/alien/i);
    expect(await read('challenges/p1/secret/idea')).toMatchObject({ createdBy: 'ana', idea: { words: WORDS } });
    expect(await told('bob')).toEqual(['@ana has a surprise painting for you']);

    // Before the first yes nothing counts.
    await brush('ana');
    await answer('bob');
    await job();
    expect(await held()).toMatchObject({ status: 'active', counting: ['ana', 'bob'], painted: 0 });
    expect(await told('ana')).toEqual(['@bob is in']);

    await brushes('ana', 2);
    // Rui joins late, and counts from their own yes.
    await answer('rui');
    await brush('rui', Date.now() - DAY);
    await brush('rui');
    await brush('bob');
    expect(await held()).toMatchObject({ status: 'active', painted: 4 });
    await brush('bob');
    await job();
    await brush('ana');

    const done = await held();
    expect(done).toMatchObject({ status: 'ended', result: 'finished', painted: 5, counting: [], top: [], idea: { words: WORDS } });
    expect(['ana', 'bob', 'rui'].map(uid => done.participants[uid].completedCount)).toEqual([2, 2, 1]);
    for (const uid of ['ana', 'bob', 'rui']) { expect(await told(uid)).toContain('Your painting is finished'); }
    // No race: nothing earned for it.
    expect(Object.keys((await read('users/bob'))?.achievements ?? {}).filter(key => key.startsWith('challenge_'))).toEqual([]);

    await wakePaintings(db(), Date.now() + 7 * DAY - 60_000);
    expect(files.has('paintings/p1.jpg')).toBe(true);
    await wakePaintings(db(), Date.now() + 7 * DAY);
    expect(files.has('paintings/p1.jpg')).toBe(false);
    expect(await held()).toMatchObject({ picture: 'gone', result: 'finished' });
    for (const field of ['idea', 'wakeAt']) { expect(await held()).not.toHaveProperty(field); }
    expect(await read('challenges/p1/secret/idea')).toBeUndefined();
  });

  it('a ready picture: no model and no place, and the shared one is never deleted', async () => {
    await start(['bob'], { ready: 'r42' });
    expect(mockAsk).not.toHaveBeenCalled();
    expect(files.get('paintings/p1.jpg')).toBe('ours');
    expect(JSON.stringify(await held())).not.toContain('r42');
    expect(await read(`paintingDays/${dayOf(Date.now())}`)).toBeUndefined();
    await answer('bob');
    await brushes('bob', 5);
    await job();
    expect((await held()).idea).toEqual({ ready: 'r42' });
    await wakePaintings(db(), Date.now() + 8 * DAY);
    expect([...files.keys()]).toEqual(['readyPictures/r42.jpg']);
  });

  it('two brushes arriving together at the last task: one finishes it, and it is not passed', async () => {
    await start();
    await answer('bob');
    await brushes('ana', 4);
    await Promise.all([brush('ana'), brush('bob')]);
    const c = await held();
    expect(c).toMatchObject({ status: 'ended', result: 'finished', painted: 5 });
    expect(c.participants.ana.completedCount + c.participants.bob.completedCount).toBe(5);
  });

  it('sent twice is one painting, one turn and one place', async () => {
    await start();
    await start();
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect((await read(`paintingDays/${dayOf(Date.now())}`))?.used).toBe(1);
  });

  describe('the turns', () => {
    it('one unfinished at a time, and one a day', async () => {
      expect(await myTurn(db(), 'ana')).toEqual({ start: 'yes', own: true });
      await start();
      expect(await myTurn(db(), 'ana')).toEqual({ start: 'unfinished', own: false });
      expect(await why(start(['rui'], { ready: 'r42' }, { id: 'p2' }))).toBe('unfinished');
      // Another day, and still going.
      await earlierDay();
      expect(await why(start(['rui'], { ready: 'r42' }, { id: 'p2' }))).toBe('unfinished');
    });

    it('called off, it is still today\'s; a friend who was in it can start one', async () => {
      await start();
      await answer('bob');
      await friends.cancelChallenge(db(), 'ana', { id: 'p1' });
      expect(await why(start(['rui'], { ready: 'r42' }, { id: 'p2' }))).toBe('today');
      await start(['rui'], { ready: 'r42' }, { id: 'p2', uid: 'bob' });
      await earlierDay();
      expect((await myTurn(db(), 'ana')).start).toBe('yes');
    });

    it('whoever started it and left may start another, and its end does not free that one', async () => {
      await start(['bob', 'rui']);
      await answer('bob');
      await friends.leaveChallenge(db(), 'ana', { id: 'p1' });
      await earlierDay();
      await start(['rui'], { ready: 'r42' }, { id: 'p2' });
      await brushes('bob', 5);
      expect((await held()).result).toBe('finished');
      expect((await myTurn(db(), 'ana')).start).toBe('unfinished');
    });

    it('a refused idea uses nothing up, and says so', async () => {
      expect(await why(start(['bob'], { words: 'Naked woman on a bed' }))).toBe('unkind');
      expect(await why(start(['bob'], { words: 'Three very happy aliens taking a selfie' }))).toBe('long');
      expect(await why(start(['bob'], { words: '  ' }))).toBe('empty');
      expect(await held()).toBeUndefined();
      expect(await myTurn(db(), 'ana')).toEqual({ start: 'yes', own: true });
      expect(mockAsk).not.toHaveBeenCalled();
    });

    it.each([4, 16, 7.5, '10', undefined])('a total of %p is not taken', async total => {
      await expect(friends.challenge(db(), 'ana', { id: 'p1', type: 'painting', total, uids: ['bob'], words: WORDS })).rejects.toThrow('total');
    });

    it('a full day: only own ideas are missing, and a held place still holds', async () => {
      const day = `paintingDays/${dayOf(Date.now())}`;
      expect(await holdPlace(db(), 'ana')).toEqual({ start: 'yes', own: true });
      await db().doc(day).update({ used: 60 });
      expect(await myTurn(db(), 'ana')).toEqual({ start: 'yes', own: true });
      expect(await holdPlace(db(), 'bob')).toEqual({ start: 'yes', own: false });
      expect(await why(start(['rui'], { words: WORDS }, { uid: 'bob', id: 'p2' }))).toBe('own');
      await start(['rui'], { ready: 'r42' }, { uid: 'bob', id: 'p3' });
      await start();
      expect(await read(day)).toEqual({ used: 61, holds: {} });
    });

    it('a place held before midnight is still theirs after it', async () => {
      const midnight = Math.ceil(Date.now() / DAY) * DAY;
      await db().doc(`paintingDays/${dayOf(midnight)}`).set({ used: 60 });
      expect((await holdPlace(db(), 'ana', midnight - 10 * 60_000)).own).toBe(true);
      expect((await myTurn(db(), 'ana', midnight + 5 * 60_000)).own).toBe(true);
      expect((await myTurn(db(), 'bob', midnight + 5 * 60_000)).own).toBe(false);
      expect((await myTurn(db(), 'ana', midnight + 30 * 60_000)).own).toBe(false);
    });

    it('people opening it together never hold more than there is', async () => {
      const day = `paintingDays/${dayOf(Date.now())}`;
      await db().doc(day).set({ used: 0, holds: {} });
      // Two minutes into a day there is one place.
      const early = Math.floor(Date.now() / DAY) * DAY + 2 * 60_000;
      const answers = await Promise.all(['ana', 'bob', 'rui'].map(uid => holdPlace(db(), uid, early)));
      expect(answers.filter(mine => mine.own)).toHaveLength(1);
    });
  });

  describe('the picture does not come', () => {
    it('is asked for again by itself, and the end waits for it', async () => {
      mockAsk.mockResolvedValue('later');
      await start();
      await answer('bob');
      await brushes('bob', 5);
      await job();
      expect(await held()).toMatchObject({ status: 'ended', result: 'finished', picture: 'making' });
      expect(await told('ana')).not.toContain('Your painting is finished');
      mockAsk.mockResolvedValue(Buffer.from('painted'));
      await wakePaintings(db(), Date.now() + 3_600_000);
      await job();
      expect(await told('ana')).toContain('Your painting is finished');
      expect(await held()).toMatchObject({ picture: 'ready', idea: { words: WORDS } });
    });

    it.each([['refused by the model', 'refused', 0], ['a whole day later', 'later', DAY + 3_600_000]])(
      '%s: it ends, everyone hears, and the turn and the place are back', async (_case, result, after) => {
        mockAsk.mockResolvedValue(result);
        await start();
        await wakePaintings(db(), Date.now() + after);
        await job();
        expect(await held()).toMatchObject({ status: 'ended', result: 'no_picture', picture: 'gone' });
        expect(await told('ana')).toContain('I couldn’t make the picture');
        expect(await myTurn(db(), 'ana')).toEqual({ start: 'yes', own: true });
        expect(await read(`paintingDays/${dayOf(Date.now())}`)).toMatchObject({ used: 0 });
        expect(await read('challenges/p1/secret/idea')).toBeUndefined();
      },
    );

    it('two tries at once ask once', async () => {
      await friends.challenge(db(), 'ana', { id: 'p1', type: 'painting', total: 5, uids: ['bob'], words: WORDS });
      await Promise.all([paint(db(), 'p1'), paint(db(), 'p1')]);
      await paint(db(), 'p1');
      expect(mockAsk).toHaveBeenCalledTimes(1);
    });

    it('called off while it was being made, and the file could not be deleted: the next hour deletes it', async () => {
      const broken = jest.spyOn(bucket, 'file');
      mockAsk.mockImplementation(async () => {
        await friends.cancelChallenge(db(), 'ana', { id: 'p1' });
        await job();
        expect((await held()).picture).toBe('gone');
        const real = bucket.file('paintings/p1.jpg');
        broken.mockReturnValue({ ...real, delete: async () => { throw new Error('no storage'); } });
        return Buffer.from('painted');
      });
      const log = jest.spyOn(console, 'error').mockImplementation();
      await start();
      expect(files.has('paintings/p1.jpg')).toBe(true);
      // Still broken: it stays due.
      await expect(wakePaintings(db(), Date.now() + 1000)).rejects.toThrow('no storage');
      broken.mockRestore();
      await wakePaintings(db(), Date.now() + 3_600_000);
      expect(files.has('paintings/p1.jpg')).toBe(false);
      expect(await held()).toMatchObject({ status: 'ended', result: 'cancelled', picture: 'gone' });
      expect(await held()).not.toHaveProperty('wakeAt');
      log.mockRestore();
    });

    it('called off while it was being made: no file stays', async () => {
      mockAsk.mockImplementation(async () => {
        await friends.cancelChallenge(db(), 'ana', { id: 'p1' });
        await job();
        return Buffer.from('painted');
      });
      await start();
      expect(files.has('paintings/p1.jpg')).toBe(false);
      expect((await held()).picture).toBe('gone');
    });
  });

  describe('it goes at once', () => {
    const gone = async () => [files.has('paintings/p1.jpg'), (await held()).picture, await read('challenges/p1/secret/idea')];

    it('when it is called off', async () => {
      await start();
      await answer('bob');
      await friends.cancelChallenge(db(), 'ana', { id: 'p1' });
      await job();
      expect(await gone()).toEqual([false, 'gone', undefined]);
      expect(await told('bob')).toContain('@ana cancelled the painting');
      expect(await told('ana')).not.toContain('@ana cancelled the painting');
    });

    it('when everyone has left, and not before: one alone can finish it', async () => {
      await start();
      await answer('bob');
      await brush('ana');
      await friends.leaveChallenge(db(), 'ana', { id: 'p1' });
      // What ana painted stays painted.
      expect(await held()).toMatchObject({ status: 'active', counting: ['bob'], painted: 1 });
      await brush('bob');
      expect((await held()).painted).toBe(2);
      await friends.leaveChallenge(db(), 'bob', { id: 'p1' });
      await job();
      expect(await gone()).toEqual([false, 'gone', undefined]);
    });

    it('when nobody said yes', async () => {
      await start();
      await answer('bob', false);
      await job();
      expect(await gone()).toEqual([false, 'gone', undefined]);
      expect(await told('ana')).toEqual(['Your painting didn’t start']);
    });
  });

  it('60 days without a stroke: gone, without a word, and a stroke starts the 60 again', async () => {
    await start();
    await answer('bob');
    await job();
    await db().doc('challenges/p1').update({ wakeAt: Timestamp.fromMillis(Date.now() + 1000) });
    await brush('bob');
    await wakePaintings(db(), Date.now() + 59 * DAY);
    expect(await held()).toMatchObject({ status: 'active', picture: 'ready' });
    // Listed as due, and a stroke came meanwhile: it is not touched.
    await clear(db(), 'p1');
    expect(files.has('paintings/p1.jpg')).toBe(true);
    const before = [await told('ana'), await told('bob')];
    await wakePaintings(db(), Date.now() + 60 * DAY);
    await job();
    expect(await held()).toMatchObject({ status: 'ended', result: 'none', picture: 'gone' });
    expect(files.has('paintings/p1.jpg')).toBe(false);
    expect([await told('ana'), await told('bob')]).toEqual(before);
  });

  it('two yeses at once: only its creator hears, and never of a race', async () => {
    await start(['bob', 'rui']);
    await answer('bob');
    await answer('rui');
    await job();
    expect(await told('ana')).toEqual(['@bob is in']);
    for (const uid of ['bob', 'rui']) { expect(await told(uid)).toEqual([]); }
  });

  it('a late yes starts the 60 days again', async () => {
    await start(['bob', 'rui']);
    await answer('bob');
    await db().doc('challenges/p1').update({ wakeAt: Timestamp.fromMillis(Date.now() + DAY) });
    await answer('rui');
    await wakePaintings(db(), Date.now() + 2 * DAY);
    expect(await held()).toMatchObject({ status: 'active', picture: 'ready' });
  });

  it('the last stroke while the hourly job lets it go: finished, and its picture stays', async () => {
    await start();
    await answer('bob');
    await brushes('bob', 4);
    const due = Date.now() - 1000;
    await db().doc('challenges/p1').update({ wakeAt: Timestamp.fromMillis(due) });
    // It is listed, and the stroke comes before the job reaches it.
    const real = db().collection('challenges');
    const listed = jest.spyOn(db(), 'collection').mockReturnValueOnce({
      where: () => ({ get: async () => { const found = await real.where('wakeAt', '<=', Timestamp.now()).get(); await brush('bob'); return found; } }),
    } as never);
    await wakePaintings(db());
    listed.mockRestore();
    expect(await held()).toMatchObject({ status: 'ended', result: 'finished', picture: 'ready' });
    expect(files.has('paintings/p1.jpg')).toBe(true);
  });

  it('the other kinds\' hourly job leaves paintings alone', async () => {
    await start();
    const before = await held();
    await challenges.wakeDue(db(), Date.now() + 90 * DAY);
    expect(await held()).toEqual(before);
  });

  it('the words are in no log', async () => {
    const logs = (['log', 'warn', 'error', 'info'] as const).map(level => jest.spyOn(console, level).mockImplementation());
    mockAsk.mockRejectedValueOnce(new Error(WORDS));
    await finish();
    await wakePaintings(db(), Date.now() + 3_600_000);
    expect(JSON.stringify(logs.flatMap(log => log.mock.calls))).not.toMatch(/alien/i);
    logs.forEach(log => log.mockRestore());
  });
});
