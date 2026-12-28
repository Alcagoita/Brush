/**
 * KAN-651: challenges from invite to result, on the Firestore emulator. The jobs
 * Firebase would start on a write are called here, twice, as Firebase may.
 *
 * Needs the emulator: `npm run test:rules` at the root. Skipped without one.
 */
import * as admin from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';

const live = !!process.env.FIRESTORE_EMULATOR_HOST;
if (!live && process.env.REQUIRE_FIRESTORE_EMULATOR) { throw new Error('No Firestore emulator.'); }
if (live) { admin.initializeApp({ projectId: 'demo-challenges' }); }
jest.setTimeout(30_000);

import * as challenges from '../challenges';
import * as friends from '../friends';
import { wakeDue, type Challenge } from '../challenges';
import { tellEveryone } from '../onChallengeNotifications';
import { runTaskCompletionRewards } from '../rewards';

const db = () => admin.firestore();
const read = async (path: string) => (await db().doc(path).get()).data();
const held = async () => (await read('challenges/c1')) as unknown as Challenge;
const HOUR = 3_600_000;
const day = (offset: number) => new Date(Date.now() + offset * 24 * HOUR).toISOString().slice(0, 10);
const endOf = (date: string) => Date.parse(`${date}T00:00:00Z`) + 24 * HOUR;

const goal = (uids: string[], goalCount = 2) => friends.challenge(db(), 'ana', { id: 'c1', type: 'goal', goalCount, uids });
const byDay = (uids: string[], until = day(3)) =>
  friends.challenge(db(), 'ana', { id: 'c1', type: 'time', until, endsAt: endOf(until), uids });
const answer = (uid: string, accept = true) => friends.answerChallenge(db(), uid, { id: 'c1', accept });

/** The job Firebase starts on every write to it, in what follows a change. */
const job = () => tellEveryone('c1', db());
/** As if the group's day to join had gone by. */
const dayGoesBy = async () => {
  await db().doc('challenges/c1').update({ startsAt: Timestamp.fromMillis(Date.now() - 1), wakeAt: Timestamp.fromMillis(Date.now() - 1) });
  await wakeDue(db());
};

let tasks = 0;
async function brush(uid: string, at = Date.now()) {
  const id = `t${tasks += 1}`;
  await db().doc(`users/${uid}/tasks/${id}`).set({ title: 'Milk', done: true, completedAt: new Date(at) });
  await runTaskCompletionRewards(uid, id, undefined, db());
  await runTaskCompletionRewards(uid, id, undefined, db());
}
/** The notices about challenges waiting for this phone. */
const told = async (uid: string) => (await db().collection(`pendingNotifications/${uid}/items`).get()).docs
  .map(d => d.data()).filter(d => String(d.type).startsWith('challenge_')).map(d => d.title).sort();
async function finish() {
  await tellEveryone('c1', db());
  await db().doc('pendingNotifications/bob/items/challenge_ended_c1').get().then(async seen => {
    // Shown and deleted by the phone: a second run may not bring it back.
    await seen.ref.delete();
    await tellEveryone('c1', db());
    expect((await seen.ref.get()).exists).toBe(false);
    if (seen.exists) { await seen.ref.set(seen.data()!); }
  });
}
const earned = async (uid: string) => Object.keys((await read(`users/${uid}`))?.achievements ?? {})
  .filter(key => key.startsWith('challenge_'));

(live ? describe : describe.skip)('challenges', () => {
  beforeEach(async () => {
    jest.spyOn(admin, 'auth').mockReturnValue({ getUsers: async () => ({ users: [] }) } as never);
    await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-challenges/databases/(default)/documents`, { method: 'DELETE' });
    for (const uid of ['ana', 'bob', 'rui', 'eve']) { await db().doc(`users/${uid}`).set({ username: uid, totalPoints: 0 }); }
    for (const uid of ['bob', 'rui']) {
      await db().doc(`users/ana/friends/${uid}`).set({ username: uid });
      await db().doc(`users/${uid}/friends/ana`).set({ username: 'ana' });
    }
  });
  afterAll(() => Promise.all(admin.apps.map(app => app?.delete())));

  it('first to a number, in a group: one never answers, and the first to arrive wins', async () => {
    await goal(['bob', 'rui']);
    await goal(['bob', 'rui']);
    expect(await read('users/bob/requests/challenge_c1')).toMatchObject({
      type: 'challenge', username: 'ana', challenge: { type: 'goal', goalCount: 2 }, others: ['rui'],
    });
    expect(await told('bob')).toEqual(['@ana has a challenge for you']);
    // Nobody has accepted: nothing counts yet.
    await brush('ana');
    expect((await held()).participants.ana.completedCount).toBe(0);

    await answer('bob');
    await answer('bob');
    expect(await held()).toMatchObject({ status: 'waiting' });
    // In, but it has not started.
    await brush('bob');
    expect((await held()).participants.bob.completedCount).toBe(0);
    await job();
    expect(await told('ana')).toEqual([]);

    await dayGoesBy();
    await job();
    expect(await held()).toMatchObject({ status: 'active', counting: ['ana', 'bob'] });
    expect(await told('ana')).toEqual(['The challenge has started']);
    expect(await told('bob')).toEqual(['The challenge has started']);
    // Still asked: the start closes no invite.
    expect(await read('users/rui/requests/challenge_c1')).toBeDefined();

    // Brushed before the yes, and only now online.
    await brush('bob', Date.now() - HOUR);
    await brush('bob');
    expect((await held()).participants.bob.completedCount).toBe(1);
    await brush('bob');
    expect(await held()).toMatchObject({ status: 'ended', result: 'won', top: ['bob'], members: ['ana', 'bob'], counting: [] });
    await finish();

    expect(await told('bob')).toEqual(['The challenge has started', 'You got to 2 first']);
    expect(await told('ana')).toContain('@bob got to 2 first');
    expect([await earned('bob'), await earned('ana')]).toEqual([['challenge_winner'], []]);
    // Rui never answered: the invite is gone, and nobody tells them who won.
    expect(await read('users/rui/requests/challenge_c1')).toBeUndefined();
    expect(await told('rui')).toEqual([]);
    expect(await answer('rui')).toEqual({ gone: true });
    await brush('ana');
    expect((await held()).participants.ana.completedCount).toBe(0);
  });

  it('with one friend it starts at their yes, and only the one who asked is told', async () => {
    await goal(['bob']);
    await answer('bob');
    await job();
    await job();
    expect((await held()).status).toBe('active');
    expect([await told('ana'), await told('bob')]).toEqual([['@bob is in'], []]);
  });

  it('a group starts early once everyone has answered', async () => {
    await goal(['bob', 'rui']);
    await answer('bob');
    await answer('rui', false);
    expect(await held()).toMatchObject({ status: 'active', counting: ['ana', 'bob'] });
    await brush('ana');
    expect((await held()).participants.ana.completedCount).toBe(1);
  });

  it('someone may join after the start, and counts from their own yes', async () => {
    await goal(['bob', 'rui'], 5);
    await answer('bob');
    await dayGoesBy();
    await brush('ana');
    await answer('rui');
    await brush('rui', Date.now() - HOUR);
    await brush('rui');
    const { participants, counting } = await held();
    expect([...counting].sort()).toEqual(['ana', 'bob', 'rui']);
    expect([participants.ana.completedCount, participants.rui.completedCount]).toEqual([1, 1]);
  });

  it('a group nobody joined in time starts with the first yes', async () => {
    await goal(['bob', 'rui']);
    await dayGoesBy();
    expect((await held()).status).toBe('waiting');
    expect(await held()).not.toHaveProperty('wakeAt');
    const waited = Date.now();
    await answer('bob');
    const { status, startsAt } = await held();
    expect(status).toBe('active');
    expect(startsAt!.toMillis()).toBeGreaterThanOrEqual(waited);
  });

  it('counts from the start that was planned, before the hourly job has been', async () => {
    await goal(['bob', 'rui']);
    await answer('bob');
    await db().doc('challenges/c1').update({ startsAt: Timestamp.fromMillis(Date.now() - 1000) });
    await brush('ana');
    expect((await held()).participants.ana.completedCount).toBe(1);
  });

  it('two brushes arriving together give one winner', async () => {
    await goal(['bob']);
    await answer('bob');
    await brush('ana');
    await brush('bob');
    await Promise.all([brush('ana'), brush('bob')]);
    expect((await held()).top).toHaveLength(1);
  });

  describe('most by a day', () => {
    const over = () => endOf(day(3)) + 9 * HOUR;

    it('ends in the morning, with the most brushes winning', async () => {
      await byDay(['bob', 'rui']);
      await answer('bob');
      await answer('rui');
      await brush('ana');
      await brush('rui');
      await brush('rui');
      // After the day chosen.
      await brush('ana', endOf(day(3)));
      await wakeDue(db(), over() - 1);
      expect((await held()).status).toBe('active');
      await wakeDue(db(), over());
      expect(await held()).toMatchObject({ result: 'won', top: ['rui'] });
      expect(await held()).not.toHaveProperty('wakeAt');
      await finish();
      expect(await told('bob')).toEqual(['@rui brushed the most']);
    });

    it('a tie has no winner, and an achievement for each one tied', async () => {
      await db().doc('users/rui').update({ language: 'pt-PT' });
      await byDay(['bob', 'rui']);
      await answer('bob');
      await answer('rui');
      await brush('ana');
      await brush('bob');
      await wakeDue(db(), over());
      await finish();
      expect((await held()).result).toBe('tie');
      expect(await told('bob')).toEqual(['You tied with @ana']);
      expect(await told('rui')).toEqual(['@ana e @bob empataram']);
      expect([await earned('ana'), await earned('bob'), await earned('rui')]).toEqual([['challenge_tie'], ['challenge_tie'], []]);
    });

    it('nobody brushed anything: no winner and nothing earned', async () => {
      await byDay(['bob']);
      await answer('bob');
      await wakeDue(db(), over());
      await finish();
      expect((await held()).result).toBe('none');
      expect(await told('bob')).toEqual(['The challenge has ended']);
      expect(await earned('bob')).toEqual([]);
    });

    it('nobody answered in time: only the one who made it is told', async () => {
      await byDay(['bob']);
      await wakeDue(db(), over());
      await finish();
      expect(await told('ana')).toEqual(['Your challenge didn’t start']);
      expect(await told('bob')).toEqual([]);
    });
  });

  describe('leaving and cancelling', () => {
    it('with two it ends with no winner', async () => {
      await goal(['bob']);
      await answer('bob');
      await friends.leaveChallenge(db(), 'ana', { id: 'c1' });
      await finish();
      expect(await held()).toMatchObject({ result: 'none', members: ['bob'] });
      expect(await told('bob')).toEqual(['The challenge has ended']);
    });

    it('with more it goes on for the rest, and the one who left cannot come back in', async () => {
      await goal(['bob', 'rui']);
      await answer('bob');
      await answer('rui');
      await friends.leaveChallenge(db(), 'bob', { id: 'c1' });
      expect(await held()).toMatchObject({ status: 'active', members: ['ana', 'rui'], counting: ['ana', 'rui'] });
      expect(await answer('bob')).toEqual({ gone: true });
    });

    it('a no from everyone ends it; a no from one does not', async () => {
      await goal(['bob', 'rui']);
      await answer('bob', false);
      expect((await held()).status).toBe('waiting');
      await answer('rui', false);
      expect((await held()).result).toBe('not_started');
    });

    it('only the creator cancels, for everyone, and an invite already shown goes', async () => {
      await goal(['bob', 'rui']);
      await answer('bob');
      await expect(friends.cancelChallenge(db(), 'bob', { id: 'c1' })).rejects.toMatchObject({ code: 'permission-denied' });
      await friends.cancelChallenge(db(), 'ana', { id: 'c1' });
      await finish();
      expect(await told('bob')).toEqual(['@ana cancelled the challenge']);
      expect(await told('ana')).toEqual([]);
      expect(await read('users/rui/requests/challenge_c1')).toBeUndefined();
      expect(await read('pendingNotifications/rui/items/undone_challenge_invite_c1')).toMatchObject({ silent: true });
    });

    it('ending the friendship takes back the invite, or leaves the challenge', async () => {
      await goal(['bob', 'rui']);
      await friends.remove(db(), 'ana', { uid: 'rui' });
      expect((await held()).members).toEqual(['ana', 'bob']);
      expect(await read('users/rui/requests/challenge_c1')).toBeUndefined();
      await answer('bob');
      expect((await held()).status).toBe('active');
      await friends.block(db(), 'bob', { uid: 'ana' });
      expect(await held()).toMatchObject({ result: 'none', members: ['ana'] });
    });
  });

  it.each([
    ['someone who is not a friend', { uids: ['bob', 'eve'] }, 'failed-precondition'],
    ['nobody', { uids: [] }, 'invalid-argument'],
    ['oneself', { uids: ['ana'] }, 'invalid-argument'],
    ['a number below two', { goalCount: 1 }, 'invalid-argument'],
    ['a day that is over', { type: 'time', until: day(-2), endsAt: endOf(day(-2)) }, 'invalid-argument'],
    ['a group that would be over before it starts', { type: 'time', until: day(0), endsAt: endOf(day(0)), uids: ['bob', 'rui'] }, 'invalid-argument'],
    ['an end that is not that day\'s', { type: 'time', until: day(3), endsAt: endOf(day(5)) }, 'invalid-argument'],
  ])('refuses %s', async (_name, change, code) => {
    await expect(friends.challenge(db(), 'ana', { id: 'c1', type: 'goal', goalCount: 5, uids: ['bob'], ...change }))
      .rejects.toMatchObject({ code });
    expect(await held()).toBeUndefined();
  });

  /** The start has come; the hourly job has not. */
  const startPasses = () => db().doc('challenges/c1').update({ startsAt: Timestamp.fromMillis(Date.now() - 1) });
  const dayEnds = () => db().doc('challenges/c1').update({
    endsAt: Timestamp.fromMillis(Date.now()), wakeAt: Timestamp.fromMillis(Date.now() + 9 * HOUR),
  });

  describe('before the hourly job has been', () => {
    beforeEach(async () => {
      await db().doc('users/ana/friends/eve').set({ username: 'eve' });
      await db().doc('users/eve/friends/ana').set({ username: 'ana' });
      await goal(['bob', 'rui', 'eve']);
      await answer('bob');
    });

    it('the one who made it leaves a group that has started, and the others go on', async () => {
      await answer('rui');
      await startPasses();
      await friends.leaveChallenge(db(), 'ana', { id: 'c1' });
      expect(await held()).toMatchObject({ status: 'waiting', counting: ['bob', 'rui'] });
      await dayGoesBy();
      expect((await held()).status).toBe('active');
    });

    it('one of the two playing leaves, and it ends, whoever has not answered', async () => {
      await startPasses();
      await friends.leaveChallenge(db(), 'bob', { id: 'c1' });
      expect(await held()).toMatchObject({ status: 'ended', result: 'none' });
    });
  });

  it('once the day is over nobody leaves or cancels, and the result stands', async () => {
    await byDay(['bob']);
    await answer('bob');
    await brush('bob');
    await dayEnds();
    await expect(friends.leaveChallenge(db(), 'bob', { id: 'c1' })).rejects.toMatchObject({ code: 'failed-precondition' });
    await expect(friends.cancelChallenge(db(), 'ana', { id: 'c1' })).rejects.toMatchObject({ code: 'failed-precondition' });
    await wakeDue(db(), Date.now() + 10 * HOUR);
    expect(await held()).toMatchObject({ result: 'won', top: ['bob'] });
  });

  describe('two invited who blocked each other', () => {
    it('the blocked one is left out, and nothing says why', async () => {
      await db().doc('users/bob/blocks/rui').set({ username: 'rui' });
      expect(await goal(['bob', 'rui'])).toEqual({});
      expect((await held()).members).toEqual(['ana', 'bob']);
      expect(await read('users/bob/requests/challenge_c1')).toMatchObject({ others: [] });
      expect(await read('users/rui/requests/challenge_c1')).toBeUndefined();
      expect(await told('rui')).toEqual([]);
    });

    it('both ways, one still plays', async () => {
      await db().doc('users/bob/blocks/rui').set({ username: 'rui' });
      await db().doc('users/rui/blocks/bob').set({ username: 'bob' });
      await goal(['bob', 'rui']);
      expect((await held()).members).toEqual(['ana', 'bob']);
    });
  });

  it('a yes after the friendship ended does not join', async () => {
    await goal(['bob']);
    await db().doc('users/bob/friends/ana').delete();
    expect(await answer('bob')).toEqual({ gone: true });
    expect(await held()).toMatchObject({ status: 'ended', result: 'not_started' });
  });

  it.each(['remove', 'block'] as const)('%s that cannot leave the challenge changes nothing, and works when asked again', async action => {
    await goal(['bob']);
    const failing = jest.spyOn(challenges, 'part').mockRejectedValueOnce(new Error('down'));
    await expect(friends[action](db(), 'ana', { uid: 'bob' })).rejects.toThrow('down');
    failing.mockRestore();
    expect(await read('users/ana/friends/bob')).toBeDefined();
    expect(await read('users/ana/blocks/bob')).toBeUndefined();
    await friends[action](db(), 'ana', { uid: 'bob' });
    expect(await read('users/ana/friends/bob')).toBeUndefined();
    expect(await read('users/bob/requests/challenge_c1')).toBeUndefined();
  });

  it('a call with another challenge\'s id changes nothing', async () => {
    await goal(['bob']);
    await db().doc('users/rui/friends/eve').set({ username: 'eve' });
    await expect(friends.challenge(db(), 'rui', { id: 'c1', type: 'goal', goalCount: 2, uids: ['eve'] }))
      .rejects.toMatchObject({ code: 'already-exists' });
  });
});
