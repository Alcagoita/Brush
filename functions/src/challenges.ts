/**
 * challenges.ts — KAN-651: friends challenging each other.
 *
 * `challenges/{id}` is written only here. Two kinds: the first to brush a number
 * of tasks (`goal`), and the most tasks by the end of a day (`time`).
 *
 * It starts when the first friend accepts, and each person's brushes count from
 * their own yes. `members` may read it; `counting` are the ones whose brushes
 * still count, so a finished challenge costs a brush nothing. The result is told
 * by onChallengeNotifications.ts, once the challenge is marked as ended.
 */
import * as admin from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { noticeRef, prepareChallengeNotice, tellQuietly } from './friendNotices';

type Firestore = admin.firestore.Firestore;
type Transaction = admin.firestore.Transaction;
type Ref = admin.firestore.DocumentReference;
type Data = Record<string, unknown>;

export interface Participant {
  username: string;
  photoURL: string | null;
  status: 'pending' | 'accepted';
  completedCount: number;
  /** Brushes made before this do not count. */
  joinedAt?: Timestamp;
}

export type Result = 'won' | 'tie' | 'none' | 'not_started' | 'cancelled';

export interface Challenge {
  type: 'goal' | 'time';
  goalCount?: number;
  /** The last day (YYYY-MM-DD), and the moment it ends where the creator is. */
  until?: string;
  endsAt?: Timestamp;
  /** When the result is worked out. Gone once it is. */
  resolveAt?: Timestamp;
  createdBy: string;
  participants: Record<string, Participant>;
  members: string[];
  counting: string[];
  status: 'waiting' | 'active' | 'ended';
  result?: Result;
  /** Who won, or everyone tied. */
  top?: string[];
  told?: true;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** From midnight to the morning: a phone that was offline still gets its brushes in. */
const MORNING_MS = 9 * HOUR;
const MIN_GOAL = 2;
const MAX_GOAL = 100;
const MAX_FRIENDS = 10;

const challengeRef = (db: Firestore, id: string) => db.collection('challenges').doc(id);
const requestRef = (db: Firestore, uid: string, id: string) => db.doc(`users/${uid}/requests/challenge_${id}`);
const inviteNoticeId = (id: string) => `challenge_invite_${id}`;

const withStatus = (people: Challenge['participants'], status: Participant['status']) =>
  Object.keys(people).filter(uid => people[uid].status === status);

/** What the app asked for, or a refusal. */
function goalOrDay(data: Data, now: number): Pick<Challenge, 'type' | 'goalCount' | 'until' | 'endsAt' | 'resolveAt'> {
  if (data.type === 'goal') {
    const goalCount = data.goalCount;
    if (typeof goalCount !== 'number' || !Number.isInteger(goalCount) || goalCount < MIN_GOAL || goalCount > MAX_GOAL) {
      throw new HttpsError('invalid-argument', 'goalCount');
    }
    return { type: 'goal', goalCount };
  }
  const { until, endsAt } = data;
  const day = typeof until === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(until) ? Date.parse(`${until}T00:00:00Z`) : NaN;
  if (data.type !== 'time' || Number.isNaN(day) || typeof endsAt !== 'number'
    // The end of that day somewhere on Earth, still to come, within a year.
    || Math.abs(endsAt - (day + DAY)) > 14 * HOUR || endsAt <= now || endsAt > now + 366 * DAY) {
    throw new HttpsError('invalid-argument', 'until');
  }
  return {
    type: 'time', until: until as string,
    endsAt: Timestamp.fromMillis(endsAt), resolveAt: Timestamp.fromMillis(endsAt + MORNING_MS),
  };
}

/** `id` is chosen by the app, so a repeated call makes one challenge. */
export async function create(
  db: Firestore, me: { uid: string; username: string; photoURL: string | null }, id: string, uids: string[], data: Data,
): Promise<Data> {
  const kind = goalOrDay(data, Date.now());
  const others = [...new Set(uids)];
  if (others.length === 0 || others.length > MAX_FRIENDS) { throw new HttpsError('invalid-argument', 'uids'); }
  return db.runTransaction(async tx => {
    const [held, ...friends] = await tx.getAll(
      challengeRef(db, id), ...others.map(uid => db.doc(`users/${me.uid}/friends/${uid}`)),
    );
    if (held.exists) {
      if ((held.data() as Challenge).createdBy !== me.uid) { throw new HttpsError('already-exists', 'id'); }
      return {};
    }
    if (friends.some(friend => !friend.exists)) { throw new HttpsError('failed-precondition', 'not_friends'); }

    const person = (username: string, photoURL: string | null, status: Participant['status']): Participant =>
      ({ username, photoURL, status, completedCount: 0 });
    const participants = {
      [me.uid]: person(me.username, me.photoURL, 'accepted'),
      ...Object.fromEntries(friends.map(friend =>
        [friend.id, person(String(friend.data()!.username), friend.data()!.photoURL ?? null, 'pending')])),
    };
    const challenge: Challenge = {
      ...kind, createdBy: me.uid, participants, members: Object.keys(participants), counting: [], status: 'waiting',
    };
    const tells = await Promise.all(others.map(uid =>
      prepareChallengeNotice(db, uid, 'challenge_invite', inviteNoticeId(id), id, challenge, [me.username])));

    tx.set(held.ref, { ...challenge, createdAt: FieldValue.serverTimestamp() });
    others.forEach(uid => tx.set(requestRef(db, uid, id), {
      type: 'challenge', from: me.uid, username: me.username, photoURL: me.photoURL, challengeId: id,
      challenge: {
        type: kind.type,
        ...(kind.goalCount ? { goalCount: kind.goalCount } : {}),
        ...(kind.until ? { until: kind.until } : {}),
      },
      others: others.filter(other => other !== uid).map(other => participants[other].username),
      createdAt: FieldValue.serverTimestamp(),
    }));
    tells.forEach(tell => tell(tx));
    return {};
  });
}

function closeInvite(tx: Transaction, db: Firestore, uid: string, id: string): void {
  tx.delete(requestRef(db, uid, id));
  tx.delete(noticeRef(db, uid, inviteNoticeId(id)));
}

/** Only writes, so a brush can end one in the transaction that counts it. */
function end(tx: Transaction, db: Firestore, ref: Ref, c: Challenge, result: Result, top: string[] = []): void {
  for (const uid of withStatus(c.participants, 'pending')) {
    closeInvite(tx, db, uid, ref.id);
    tellQuietly(tx, db, uid, inviteNoticeId(ref.id));
  }
  const members = withStatus(c.participants, 'accepted');
  tx.update(ref, {
    participants: Object.fromEntries(members.map(uid => [uid, c.participants[uid]])),
    members, counting: [], status: 'ended', result, top,
    resolveAt: FieldValue.delete(), endedAt: FieldValue.serverTimestamp(),
  });
}

/** It goes on while two are playing, or while someone may still say yes to one that has not started. */
function takeOut(tx: Transaction, db: Firestore, ref: Ref, c: Challenge, uid: string): void {
  closeInvite(tx, db, uid, ref.id);
  const { [uid]: _gone, ...participants } = c.participants;
  const playing = withStatus(participants, 'accepted');
  if (c.status === 'active' && playing.length < 2) {
    end(tx, db, ref, { ...c, participants }, 'none');
  } else if (c.status === 'waiting' && withStatus(participants, 'pending').length === 0) {
    end(tx, db, ref, { ...c, participants }, 'not_started');
  } else {
    tx.update(ref, {
      participants, members: Object.keys(participants), counting: c.status === 'active' ? playing : [],
    });
  }
}

/** `gone`: it ended before the answer. */
export async function answer(db: Firestore, uid: string, id: string, accept: boolean): Promise<Data> {
  return db.runTransaction(async tx => {
    const [request, held] = await tx.getAll(requestRef(db, uid, id), challengeRef(db, id));
    const c = held.data() as Challenge | undefined;
    const mine = c?.participants[uid];
    // Answered already.
    if (!request.exists) { return mine?.status === 'accepted' ? {} : { gone: true }; }
    if (!c || !mine || c.status === 'ended' || (c.endsAt && c.endsAt.toMillis() <= Date.now())) {
      closeInvite(tx, db, uid, id);
      return { gone: true };
    }
    if (!accept) { takeOut(tx, db, held.ref, c, uid); return {}; }

    const starts = c.status === 'waiting';
    const tell = starts
      ? await prepareChallengeNotice(db, c.createdBy, 'challenge_joined', `challenge_joined_${id}`, id, c, [mine.username])
      : () => {};
    closeInvite(tx, db, uid, id);
    tx.update(held.ref, {
      status: 'active',
      counting: [...withStatus(c.participants, 'accepted'), uid],
      [`participants.${uid}.status`]: 'accepted',
      [`participants.${uid}.joinedAt`]: FieldValue.serverTimestamp(),
      // The creator's own brushes count from the start, not from the invite.
      ...(starts ? { [`participants.${c.createdBy}.joinedAt`]: FieldValue.serverTimestamp() } : {}),
    });
    tell(tx);
    return {};
  });
}

export async function leave(db: Firestore, uid: string, id: string): Promise<Data> {
  return db.runTransaction(async tx => {
    const held = await tx.get(challengeRef(db, id));
    const c = held.data() as Challenge | undefined;
    if (!c?.participants[uid] || c.status === 'ended') { return {}; }
    // Nobody is in it yet but the one who made it.
    if (c.status === 'waiting' && uid === c.createdBy) {
      end(tx, db, held.ref, c, 'cancelled');
    } else {
      takeOut(tx, db, held.ref, c, uid);
    }
    return {};
  });
}

export async function cancel(db: Firestore, uid: string, id: string): Promise<Data> {
  return db.runTransaction(async tx => {
    const held = await tx.get(challengeRef(db, id));
    const c = held.data() as Challenge | undefined;
    if (!c || c.createdBy !== uid || !c.participants[uid]) { throw new HttpsError('permission-denied', 'creator'); }
    if (c.status !== 'ended') { end(tx, db, held.ref, c, 'cancelled'); }
    return {};
  });
}

const openWith = async (db: Firestore, uid: string) =>
  (await db.collection('challenges').where('members', 'array-contains', uid).get()).docs
    .filter(held => (held.data() as Challenge).status !== 'ended');

/**
 * For when `uid` ends the friendship with `other`: an invite from one to the
 * other is withdrawn, and `uid` leaves what they were both in.
 */
export async function part(db: Firestore, uid: string, other: string): Promise<void> {
  const shared = (await openWith(db, uid)).filter(held => (held.data() as Challenge).participants[other]);
  await Promise.all(shared.map(({ ref }) => db.runTransaction(async tx => {
    const c = (await tx.get(ref)).data() as Challenge | undefined;
    if (!c?.participants[uid] || !c.participants[other] || c.status === 'ended') { return; }
    const invited = c.createdBy === uid && c.participants[other].status === 'pending';
    takeOut(tx, db, ref, c, invited ? other : uid);
    if (invited) { tellQuietly(tx, db, other, inviteNoticeId(ref.id)); }
  })));
}

/** The name and picture as they are now, in what is still running. */
export async function showAs(db: Firestore, uid: string): Promise<void> {
  await Promise.all((await openWith(db, uid)).map(({ ref }) => db.runTransaction(async tx => {
    const [held, user] = await tx.getAll(ref, db.doc(`users/${uid}`));
    const { username, photoURL } = user.data() ?? {};
    if (!(held.data() as Challenge | undefined)?.participants[uid] || typeof username !== 'string') { return; }
    tx.update(ref, {
      [`participants.${uid}.username`]: username,
      ...(photoURL !== undefined ? { [`participants.${uid}.photoURL`]: photoURL } : {}),
    });
  })));
}

// ─── Counting ─────────────────────────────────────────────────────────────────

/** The challenges a brush of this user may count for. */
export const countingFor = (db: Firestore, uid: string) =>
  db.collection('challenges').where('counting', 'array-contains', uid);

/** Adds a brush made at `at`, whenever it arrives. The first to arrive at the number wins. */
export function countBrush(
  tx: Transaction, db: Firestore, running: admin.firestore.QueryDocumentSnapshot[], uid: string, at: number,
): void {
  for (const { ref, data } of running.map(held => ({ ref: held.ref, data: held.data() as Challenge }))) {
    const mine = data.participants[uid];
    if (!mine || data.status !== 'active' || at < (mine.joinedAt?.toMillis() ?? 0)
      || (data.endsAt && at >= data.endsAt.toMillis())) { continue; }
    const completedCount = mine.completedCount + 1;
    if (data.type === 'goal' && completedCount >= data.goalCount!) {
      const participants = { ...data.participants, [uid]: { ...mine, completedCount } };
      end(tx, db, ref, { ...data, participants }, 'won', [uid]);
    } else {
      tx.update(ref, { [`participants.${uid}.completedCount`]: completedCount });
    }
  }
}

/** Ends the ones whose day is over: one with the most wins, more than one is a tie. */
export async function settleDue(db: Firestore, now = Date.now()): Promise<void> {
  const due = await db.collection('challenges').where('resolveAt', '<=', Timestamp.fromMillis(now)).get();
  const settled = await Promise.allSettled(due.docs.map(({ ref }) => db.runTransaction(async tx => {
    const c = (await tx.get(ref)).data() as Challenge | undefined;
    if (!c || c.status === 'ended') { return; }
    if (c.status === 'waiting') { end(tx, db, ref, c, 'not_started'); return; }
    const playing = withStatus(c.participants, 'accepted');
    const most = Math.max(...playing.map(uid => c.participants[uid].completedCount));
    const top = most > 0 ? playing.filter(uid => c.participants[uid].completedCount === most) : [];
    end(tx, db, ref, c, top.length === 0 ? 'none' : top.length === 1 ? 'won' : 'tie', top);
  })));
  // The next hour tries again. Thrown so that the failure is seen (KAN-671).
  const failed = settled.find(result => result.status === 'rejected') as PromiseRejectedResult | undefined;
  if (failed) { throw failed.reason; }
}

export const settleChallenges = onSchedule('every 60 minutes', () => settleDue(admin.firestore()));
