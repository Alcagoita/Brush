/**
 * challenges.ts — KAN-651: friends challenging each other.
 *
 * `challenges/{id}` is written only here. Two kinds: the first to brush a number
 * of tasks (`goal`), and the most tasks by the end of a day (`time`).
 *
 * With one friend it starts when they accept. A group starts a day after it was
 * made, or once everyone has answered, so all begin together; an invite stays
 * open after that, and whoever joins late counts from their own yes. `members`
 * may read it; `counting` are the ones whose brushes still count, so a finished
 * challenge costs a brush nothing. The result is told by
 * onChallengeNotifications.ts, once the challenge is marked as ended.
 *
 * KAN-685: a surprise painting (`painting`) is the third kind, and no race. It
 * starts with the first yes, everyone's brushes add to one total, and one person
 * can finish it alone. Its picture and its deletion are in paintings.ts.
 */
import * as admin from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { noticeRef, prepareChallengeNotice, tellQuietly } from './friendNotices';
import { planPainting, type Idea } from './paintingIdea';
import { freeTurn } from './paintingTurns';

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

/** The last two are a painting's: all painted, and the picture that could not be made. */
export type Result = 'won' | 'tie' | 'none' | 'not_started' | 'cancelled' | 'finished' | 'no_picture';

export interface Challenge {
  type: 'goal' | 'time' | 'painting';
  goalCount?: number;
  /** A painting: the tasks it takes, all together, and how many it has. Whoever leaves, leaves theirs in it. */
  total?: number;
  painted?: number;
  /** A painting's picture: on its way, there to read, or deleted. */
  picture?: 'making' | 'ready' | 'gone';
  /** What it was, once it is finished. Until then only who picked it can read it (paintingIdea.ts). */
  idea?: Idea;
  /** The last day (YYYY-MM-DD), and the moment it ends where the creator is. */
  until?: string;
  endsAt?: Timestamp;
  /** Brushes count from here. Until it starts, set for a group only: when it will. */
  startsAt?: Timestamp;
  /** When the hourly job has something to do here: start it, or work out the result. A finished painting goes then. */
  wakeAt?: Timestamp;
  createdBy: string;
  participants: Record<string, Participant>;
  members: string[];
  counting: string[];
  status: 'waiting' | 'active' | 'ended';
  result?: Result;
  /** Who won, or everyone tied. */
  top?: string[];
  /** The last thing everyone was told. */
  told?: 'start' | 'end';
  /** Whose yes started it: they saw it happen. */
  startedBy?: string;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** For a group to answer before it starts. */
const TIME_TO_JOIN_MS = DAY;
/** From midnight to the morning: a phone that was offline still gets its brushes in. */
const MORNING_MS = 9 * HOUR;
const MIN_GOAL = 2;
const MAX_GOAL = 100;
const MAX_FRIENDS = 10;
const MIN_PAINTING = 5;
const MAX_PAINTING = 15;
/** A painting nobody brushed for goes after this, and a finished one after the week to save it. */
export const UNTOUCHED_MS = 60 * DAY;
export const KEPT_MS = 7 * DAY;
/** A picture that did not come is asked for again by the next hourly job after this. */
export const RETRY_MS = 10 * 60 * 1000;

const challengeRef = (db: Firestore, id: string) => db.collection('challenges').doc(id);
const requestRef = (db: Firestore, uid: string, id: string) => db.doc(`users/${uid}/requests/challenge_${id}`);
const inviteNoticeId = (id: string) => `challenge_invite_${id}`;

const withStatus = (people: Challenge['participants'], status: Participant['status']) =>
  Object.keys(people).filter(uid => people[uid].status === status);

/** What the app asked for, or a refusal. */
function goalOrDay(data: Data, now: number): Pick<Challenge, 'type' | 'goalCount' | 'until' | 'endsAt' | 'total' | 'painted' | 'picture'> {
  if (data.type === 'painting') {
    const { total } = data;
    if (typeof total !== 'number' || !Number.isInteger(total) || total < MIN_PAINTING || total > MAX_PAINTING) {
      throw new HttpsError('invalid-argument', 'total');
    }
    return { type: 'painting', total, painted: 0, picture: 'making' };
  }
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
  return { type: 'time', until: until as string, endsAt: Timestamp.fromMillis(endsAt) };
}

const resolveAt = (c: Pick<Challenge, 'endsAt'>) =>
  (c.endsAt ? Timestamp.fromMillis(c.endsAt.toMillis() + MORNING_MS) : undefined);

const fromNow = (ms: number) => Timestamp.fromMillis(Date.now() + ms);

/** The change that starts it. A painting already has its next wake. */
const started = (c: Challenge, startsAt: Timestamp) =>
  ({ status: 'active', startsAt, ...(c.type === 'painting' ? {} : { wakeAt: resolveAt(c) ?? FieldValue.delete() }) });

/**
 * The ones to invite without two who blocked each other: the blocked one is left
 * out, as if they had declined, so the one inviting learns nothing.
 */
async function withoutBlocked(tx: Transaction, db: Firestore, uids: string[]): Promise<string[]> {
  const pairs = uids.flatMap(uid => uids.filter(other => other !== uid).map(other => [uid, other]));
  if (pairs.length === 0) { return uids; }
  const blocks = await tx.getAll(...pairs.map(([uid, other]) => db.doc(`users/${uid}/blocks/${other}`)));
  const out = new Set<string>();
  blocks.forEach((block, i) => {
    const [uid, other] = pairs[i];
    if (block.exists && !out.has(uid)) { out.add(other); }
  });
  return uids.filter(uid => !out.has(uid));
}

/** `id` is chosen by the app, so a repeated call makes one challenge. */
export async function create(
  db: Firestore, me: { uid: string; username: string; photoURL: string | null }, id: string, uids: string[], data: Data,
): Promise<Data> {
  const kind = goalOrDay(data, Date.now());
  const asked = [...new Set(uids)];
  if (asked.length === 0 || asked.length > MAX_FRIENDS) { throw new HttpsError('invalid-argument', 'uids'); }
  const painting = kind.type === 'painting';
  const startsAt = asked.length > 1 && !painting ? Timestamp.fromMillis(Date.now() + TIME_TO_JOIN_MS) : undefined;
  if (startsAt && kind.endsAt && kind.endsAt.toMillis() <= startsAt.toMillis()) {
    throw new HttpsError('invalid-argument', 'until');
  }
  const wakeAt = painting ? fromNow(RETRY_MS) : startsAt ?? resolveAt(kind);
  return db.runTransaction(async tx => {
    const [held, ...found] = await tx.getAll(
      challengeRef(db, id), ...asked.map(uid => db.doc(`users/${me.uid}/friends/${uid}`)),
    );
    if (held.exists) {
      if ((held.data() as Challenge).createdBy !== me.uid) { throw new HttpsError('already-exists', 'id'); }
      return {};
    }
    const stranger = found.find(friend => !friend.exists);
    if (stranger) { throw new HttpsError('failed-precondition', 'not_friends', { notFriend: stranger.id }); }
    const others = await withoutBlocked(tx, db, asked);
    const keepIdea = painting ? await planPainting(tx, db, me.uid, held.ref, data) : undefined;
    const friends = found.filter(friend => others.includes(friend.id));

    const person = (username: string, photoURL: string | null, status: Participant['status']): Participant =>
      ({ username, photoURL, status, completedCount: 0 });
    const participants = {
      [me.uid]: person(me.username, me.photoURL, 'accepted'),
      ...Object.fromEntries(friends.map(friend =>
        [friend.id, person(String(friend.data()!.username), friend.data()!.photoURL ?? null, 'pending')])),
    };
    const challenge: Challenge = {
      ...kind, createdBy: me.uid, participants, members: Object.keys(participants), counting: [], status: 'waiting',
      ...(startsAt ? { startsAt } : {}), ...(wakeAt ? { wakeAt } : {}),
    };
    const tells = await Promise.all(others.map(uid =>
      prepareChallengeNotice(db, uid, 'challenge_invite', inviteNoticeId(id), id, challenge, [me.username])));

    tx.set(held.ref, { ...challenge, createdAt: FieldValue.serverTimestamp() });
    keepIdea?.();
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
export function end(tx: Transaction, db: Firestore, ref: Ref, c: Challenge, result: Result, top: string[] = []): void {
  for (const uid of withStatus(c.participants, 'pending')) {
    closeInvite(tx, db, uid, ref.id);
    tellQuietly(tx, db, uid, inviteNoticeId(ref.id));
  }
  if (c.type === 'painting') { freeTurn(tx, db, c.createdBy, ref.id); }
  const members = withStatus(c.participants, 'accepted');
  tx.update(ref, {
    participants: Object.fromEntries(members.map(uid => [uid, c.participants[uid]])),
    members, counting: [], status: 'ended', result, top,
    ...(c.type === 'painting' ? endOfPainting(c, result) : { wakeAt: FieldValue.delete() }), endedAt: FieldValue.serverTimestamp(),
  });
}

/** The last stroke can come before the picture: it is asked for until it is there. Any other end deletes it at once. */
const endOfPainting = (c: Challenge, result: Result) => ({
  painted: c.painted,
  wakeAt: result !== 'finished' ? Timestamp.now() : c.picture === 'ready' ? fromNow(KEPT_MS) : c.wakeAt ?? Timestamp.now(),
});

const earlier = (planned: Timestamp | undefined, now = Timestamp.now()) =>
  (planned && planned.toMillis() < now.toMillis() ? planned : now);

const dayIsOver = (c: Challenge) => !!c.endsAt && c.endsAt.toMillis() <= Date.now();

/** Its start has come, whether or not the hourly job has been. */
const isRunning = (c: Challenge) => c.status === 'active'
  || (withStatus(c.participants, 'accepted').length > 1 && !!c.startsAt && c.startsAt.toMillis() <= Date.now());

/**
 * It goes on while two are playing, or while someone may still say yes to one that
 * has not started. A painting that has started goes on with one.
 */
function takeOut(tx: Transaction, db: Firestore, ref: Ref, c: Challenge, uid: string): void {
  closeInvite(tx, db, uid, ref.id);
  const participants = { ...c.participants };
  delete participants[uid];
  const playing = withStatus(participants, 'accepted');
  const allAnswered = withStatus(participants, 'pending').length === 0;
  const enough = c.type === 'painting' && isRunning(c) ? 1 : 2;
  if (isRunning(c) && playing.length < enough) {
    end(tx, db, ref, { ...c, participants }, 'none');
  } else if (c.status === 'waiting' && allAnswered && playing.length < 2) {
    end(tx, db, ref, { ...c, participants }, 'not_started');
  } else {
    // Theirs goes on without them, and they may start another.
    if (c.type === 'painting' && uid === c.createdBy) { freeTurn(tx, db, uid, ref.id); }
    tx.update(ref, {
      participants, members: Object.keys(participants), counting: playing.length < enough ? [] : playing,
      ...(c.status === 'waiting' && allAnswered ? started(c, earlier(c.startsAt)) : {}),
    });
  }
}

/** `gone`: it ended before the answer. */
export async function answer(db: Firestore, uid: string, id: string, accept: boolean): Promise<Data> {
  return db.runTransaction(async tx => {
    const [request, held] = await tx.getAll(requestRef(db, uid, id), challengeRef(db, id));
    const c = held.data() as Challenge | undefined;
    const friend = c && await tx.get(db.doc(`users/${uid}/friends/${c.createdBy}`));
    const mine = c?.participants[uid];
    // Answered already.
    if (!request.exists) { return mine?.status === 'accepted' ? {} : { gone: true }; }
    if (!c || !mine || c.status === 'ended' || dayIsOver(c)) {
      closeInvite(tx, db, uid, id);
      return { gone: true };
    }
    if (!accept) { takeOut(tx, db, held.ref, c, uid); return {}; }
    // Not friends any more: the invite went with the friendship.
    if (!friend?.exists) { takeOut(tx, db, held.ref, c, uid); return { gone: true }; }

    const now = Timestamp.now();
    const before = withStatus(c.participants, 'accepted');
    // The start that was planned holds if there were two to keep it.
    const planned = before.length > 1 ? c.startsAt : undefined;
    const starts = c.status === 'waiting' && (withStatus(c.participants, 'pending').length === 1
      || !c.startsAt || c.startsAt.toMillis() <= now.toMillis());
    closeInvite(tx, db, uid, id);
    tx.update(held.ref, {
      counting: [...before, uid],
      [`participants.${uid}.status`]: 'accepted',
      [`participants.${uid}.joinedAt`]: now,
      ...(starts ? { ...started(c, earlier(planned, now)), startedBy: uid } : {}),
      // Someone is in: its 60 days start again.
      ...(c.type === 'painting' && c.picture === 'ready' ? { wakeAt: fromNow(UNTOUCHED_MS) } : {}),
    });
    return {};
  });
}

/** The brushes are in, and only the result is still to come: nobody changes it now. */
function refuseAfterTheDay(c: Challenge): void {
  if (dayIsOver(c)) { throw new HttpsError('failed-precondition', 'day_over'); }
}

export async function leave(db: Firestore, uid: string, id: string): Promise<Data> {
  return db.runTransaction(async tx => {
    const held = await tx.get(challengeRef(db, id));
    const c = held.data() as Challenge | undefined;
    if (!c?.participants[uid] || c.status === 'ended') { return {}; }
    refuseAfterTheDay(c);
    // Nobody is in it yet but the one who made it.
    if (uid === c.createdBy && withStatus(c.participants, 'accepted').length === 1) {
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
    if (c.status !== 'ended') {
      refuseAfterTheDay(c);
      end(tx, db, held.ref, c, 'cancelled');
    }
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
    const from = Math.max(mine?.joinedAt?.toMillis() ?? 0, data.startsAt?.toMillis() ?? Infinity);
    // One whose start has come counts, whether or not the hourly job has been.
    if (!mine || data.status === 'ended' || at < from || Date.now() < from
      || (data.endsAt && at >= data.endsAt.toMillis())) { continue; }
    const completedCount = mine.completedCount + 1;
    if (data.type === 'painting') {
      const painted = (data.painted ?? 0) + 1;
      const participants = { ...data.participants, [uid]: { ...mine, completedCount } };
      if (painted >= data.total!) {
        end(tx, db, ref, { ...data, participants, painted }, 'finished');
      } else {
        tx.update(ref, {
          [`participants.${uid}.completedCount`]: completedCount, painted,
          // Until the picture is there, the wake is the next try for it.
          ...(data.picture === 'ready' ? { wakeAt: fromNow(UNTOUCHED_MS) } : {}),
        });
      }
      continue;
    }
    if (data.type === 'goal' && completedCount >= data.goalCount!) {
      const participants = { ...data.participants, [uid]: { ...mine, completedCount } };
      end(tx, db, ref, { ...data, participants }, 'won', [uid]);
    } else {
      tx.update(ref, { [`participants.${uid}.completedCount`]: completedCount });
    }
  }
}

/** Starts the groups whose time has come, and ends the ones whose day is over. */
export async function wakeDue(db: Firestore, now = Date.now()): Promise<void> {
  const due = await db.collection('challenges').where('wakeAt', '<=', Timestamp.fromMillis(now)).get();
  const woken = await Promise.allSettled(due.docs.map(({ ref }) => db.runTransaction(async tx => {
    const c = (await tx.get(ref)).data() as Challenge | undefined;
    // A painting has its own job (paintings.ts).
    if (!c || c.status === 'ended' || c.type === 'painting') { return; }
    const playing = withStatus(c.participants, 'accepted');
    const over = resolveAt(c);
    if (over && over.toMillis() <= now) {
      settle(tx, db, ref, c, playing);
    } else if (c.status === 'waiting' && playing.length > 1) {
      tx.update(ref, started(c, c.startsAt!));
    } else {
      // Nobody has joined yet: the first yes starts it.
      tx.update(ref, { wakeAt: over ?? FieldValue.delete() });
    }
  })));
  // The next hour tries again. Thrown so that the failure is seen (KAN-671).
  const failed = woken.find(result => result.status === 'rejected') as PromiseRejectedResult | undefined;
  if (failed) { throw failed.reason; }
}

/** The one with the most wins; more than one is a tie. */
function settle(tx: Transaction, db: Firestore, ref: Ref, c: Challenge, playing: string[]): void {
  if (playing.length < 2) { end(tx, db, ref, c, 'not_started'); return; }
  const most = Math.max(...playing.map(uid => c.participants[uid].completedCount));
  const top = most > 0 ? playing.filter(uid => c.participants[uid].completedCount === most) : [];
  end(tx, db, ref, c, top.length === 0 ? 'none' : top.length === 1 ? 'won' : 'tie', top);
}
