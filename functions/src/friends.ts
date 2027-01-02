/**
 * friends.ts — KAN-650: the one door for everything two people do together.
 *
 * The app asks here and never writes another person's data. Each action checks
 * who is asking, stores what the other side has to know, and leaves a notice
 * for their phone (friendNotices.ts). Requests that wait for an answer are in
 * `users/{uid}/requests/{id}`: invites, sent tasks and challenges.
 *
 * A blocked person is answered exactly like one who does not exist.
 */
import * as admin from 'firebase-admin';
import { FieldPath, FieldValue } from 'firebase-admin/firestore';
import { getDownloadURL } from 'firebase-admin/storage';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import * as challenges from './challenges';
import { holdPlace, myTurn } from './paintingTurns';
import { noticeRef, prepareNotice, preparePharmacySent } from './friendNotices';
import { arrivedNoticeId, planUnlink, shareRef, taskRef, taskRequestRef, type Share } from './friendTasks';
import { enforceUserRateLimit } from './rateLimit';
import { NOT_FOR_FRIENDS } from './achievementDefs';
import { awardOnce } from './rewards';
import { ENFORCE_APP_CHECK } from './appCheck';
import { contentOf, sizeOf } from './sharedContent';
import { isTooOld } from '../../src/utils/appVersion';
import { SHARED_LIST_MAX } from '../../src/utils/sharedList';
import minimumVersions from '../../src/constants/minimumVersions.json';

type Firestore = admin.firestore.Firestore;
type Transaction = admin.firestore.Transaction;
type Data = Record<string, unknown>;

/** What one person may see of another. Never the name or the email. */
export interface Person {
  uid: string;
  username: string;
  photoURL: string | null;
}

/** How the other person stands to the one asking. */
export type Relation = 'self' | 'friend' | 'invited' | 'invitedYou' | 'none';

const DAY = 24 * 60 * 60 * 1000;
const LIMITS = {
  search:       { max: 60, windowMs: 60_000 },
  profile:      { max: 60, windowMs: 60_000 },
  invite:       { max: 20, windowMs: DAY },
  sendTask:     { max: 50, windowMs: DAY },
  report:       { max: 20, windowMs: DAY },
  setPicture:   { max: 20, windowMs: DAY },
  answerInvite: { max: 60, windowMs: 60_000 },
  answerTask:   { max: 60, windowMs: 60_000 },
  remove:       { max: 60, windowMs: 60_000 },
  challenge:       { max: 20, windowMs: DAY },
  answerChallenge: { max: 60, windowMs: 60_000 },
  leaveChallenge:  { max: 60, windowMs: 60_000 },
  cancelChallenge: { max: 60, windowMs: 60_000 },
  paintingTurn:    { max: 60, windowMs: 60_000 },
  holdPainting:    { max: 60, windowMs: 60_000 },
  block:        { max: 60, windowMs: 60_000 },
  unblock:      { max: 60, windowMs: 60_000 },
};

const SEARCH_MIN = 3;
const SEARCH_RESULTS = 8;
const MAX_PICTURE_BYTES = 200 * 1024;
const BUILT_IN_CATEGORIES = ['work', 'health', 'errands', 'personal'];

/** What the friend's copy carries. No dates, no trip, no day out. */
function toShare(held: Data): Data {
  const task: Data = contentOf(held);
  // The things are for once they accept.
  delete task.list;
  const { category } = held;
  return { ...task, ...(typeof category === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(category) ? { category } : {}) };
}

const userRef = (db: Firestore, uid: string) => db.doc(`users/${uid}`);
const friendRef = (db: Firestore, uid: string, friend: string) => db.doc(`users/${uid}/friends/${friend}`);
const blockRef = (db: Firestore, uid: string, blocked: string) => db.doc(`users/${uid}/blocks/${blocked}`);
const inviteRef = (db: Firestore, to: string, from: string) => db.doc(`users/${to}/requests/invite_${from}`);
const inviteNoticeId = (from: string) => `invite_${from}`;

/** The app knows this answer by its detail, and says how many a shared list holds. */
const listFull = () => new HttpsError('failed-precondition', 'list_full', { listFull: true });

const nobody = () => new HttpsError('not-found', 'nobody');

/** An id from the app that is about to become part of a path. */
function idOf(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,200}$/.test(value)) {
    throw new HttpsError('invalid-argument', 'A valid id is required.');
  }
  return value;
}

function otherOf(uid: string, value: unknown): string {
  const other = idOf(value);
  if (other === uid) { throw new HttpsError('invalid-argument', 'That is you.'); }
  return other;
}

/**
 * The picture friends see: the one uploaded, none if it was removed (`null`),
 * and for a Google account that never chose, the Google one. Read from the
 * sign-in provider's own record, which the account cannot edit.
 */
function pictureOf(user: Data | undefined, account: admin.auth.UserRecord | undefined): string | null {
  if (user?.photoURL !== undefined) { return (user.photoURL as string | null) || null; }
  return account?.providerData.find(p => p.providerId === 'google.com')?.photoURL || null;
}

async function peopleOf(db: Firestore, uids: string[]): Promise<Person[]> {
  if (uids.length === 0) { return []; }
  const users = await db.getAll(...uids.map(uid => userRef(db, uid)), { fieldMask: ['username', 'photoURL'] });
  const accounts = await admin.auth().getUsers(uids.map(uid => ({ uid })))
    .then(found => new Map(found.users.map(account => [account.uid, account])))
    .catch(err => {
      // A picture is no reason to refuse the rest.
      console.warn('[friends] account pictures not read', (err as Error)?.message);
      return new Map<string, admin.auth.UserRecord>();
    });
  return users
    .filter(user => typeof user.data()?.username === 'string')
    .map(user => ({
      uid: user.id,
      username: user.data()!.username as string,
      photoURL: pictureOf(user.data(), accounts.get(user.id)),
    }));
}

/** The one asking, who needs a username before anyone can know them by it. */
async function meOf(db: Firestore, uid: string): Promise<Person> {
  const [me] = await peopleOf(db, [uid]);
  if (!me) { throw new HttpsError('failed-precondition', 'username'); }
  return me;
}

/** Null when either one blocked the other. */
async function relationOf(db: Firestore, uid: string, other: string): Promise<Relation | null> {
  if (uid === other) { return 'self'; }
  const [myBlock, theirBlock, friend, sent, received] = (await db.getAll(
    blockRef(db, uid, other), blockRef(db, other, uid), friendRef(db, uid, other),
    inviteRef(db, other, uid), inviteRef(db, uid, other),
  )).map(snap => snap.exists);
  if (myBlock || theirBlock) { return null; }
  return friend ? 'friend' : received ? 'invitedYou' : sent ? 'invited' : 'none';
}

// ─── Finding ──────────────────────────────────────────────────────────────────

export async function search(db: Firestore, uid: string, data: Data) {
  const start = String(data.query ?? '').trim().replace(/^@/, '').toLowerCase();
  if (start.length < SEARCH_MIN || !/^[a-z0-9_]{1,20}$/.test(start)) { return { people: [] }; }
  const names = await db.collection('usernames')
    .orderBy(FieldPath.documentId()).startAt(start).endAt(`${start}\uf8ff`)
    .limit(SEARCH_RESULTS + 1).get();
  const uids = names.docs.map(name => String(name.data().uid)).filter(found => found !== uid);
  const found = await Promise.all((await peopleOf(db, uids.slice(0, SEARCH_RESULTS)))
    .map(async person => ({ ...person, relation: await relationOf(db, uid, person.uid) })));
  return { people: found.filter(person => person.relation !== null) };
}

/** By username (a shared link) or by uid (a friend). Points and achievements: friends only. */
export async function profile(db: Firestore, uid: string, data: Data) {
  const other = data.uid !== undefined
    ? idOf(data.uid)
    : String((await db.doc(`usernames/${idOf(String(data.username ?? '').toLowerCase())}`).get()).data()?.uid ?? '');
  if (!other) { throw nobody(); }
  const [[person], relation] = await Promise.all([peopleOf(db, [other]), relationOf(db, uid, other)]);
  if (!person || !relation) { throw nobody(); }
  if (relation !== 'friend' && relation !== 'self') { return { ...person, relation }; }
  const user = (await userRef(db, other).get()).data() ?? {};
  const earned = Object.entries((user.achievements ?? {}) as Record<string, { earnCount?: number; earnedAt?: { toMillis?: () => number } }>)
    .filter(([type, entry]) => (entry.earnCount ?? 0) > 0 && (relation === 'self' || !NOT_FOR_FRIENDS.includes(type)))
    .map(([type, entry]) => ({ type, earnedAt: entry.earnedAt?.toMillis?.() ?? null }));
  return { ...person, relation, totalPoints: user.totalPoints ?? 0, achievements: earned };
}

// ─── Friends ──────────────────────────────────────────────────────────────────

function befriend(tx: Transaction, db: Firestore, a: Person, b: Person): void {
  for (const [one, other] of [[a, b], [b, a]]) {
    tx.set(friendRef(db, one.uid, other.uid), {
      username: other.username, photoURL: other.photoURL, since: FieldValue.serverTimestamp(),
    });
    tx.delete(inviteRef(db, one.uid, other.uid));
    tx.delete(noticeRef(db, one.uid, inviteNoticeId(other.uid)));
  }
}

const acceptedNoticeId = (by: string) => `accepted_${by}`;

export async function invite(db: Firestore, uid: string, data: Data) {
  const other = otherOf(uid, data.uid);
  const [me, [them]] = await Promise.all([meOf(db, uid), peopleOf(db, [other])]);
  if (!them) { throw nobody(); }
  return db.runTransaction(async tx => {
    const [myBlock, theirBlock, friend, sent, received] = await tx.getAll(
      blockRef(db, uid, other), blockRef(db, other, uid), friendRef(db, uid, other),
      inviteRef(db, other, uid), inviteRef(db, uid, other),
    );
    if (myBlock.exists || theirBlock.exists) { throw nobody(); }
    if (friend.exists) { return { relation: 'friend' }; }
    if (received.exists) {
      // They asked first: asking back is a yes.
      const tell = await prepareNotice(db, other, 'friend_accepted', acceptedNoticeId(uid), me.username);
      befriend(tx, db, me, them);
      tell(tx);
      return { relation: 'friend' };
    }
    if (sent.exists) { return { relation: 'invited' }; }
    const tell = await prepareNotice(db, other, 'friend_invite', inviteNoticeId(uid), me.username);
    tx.set(sent.ref, {
      type: 'invite', from: uid, username: me.username, photoURL: me.photoURL,
      createdAt: FieldValue.serverTimestamp(),
    });
    tell(tx);
    return { relation: 'invited' };
  });
}

export async function answerInvite(db: Firestore, uid: string, data: Data) {
  const other = otherOf(uid, data.uid);
  const accept = data.accept === true;
  const [me, [them]] = await Promise.all([meOf(db, uid), peopleOf(db, [other])]);
  return db.runTransaction(async tx => {
    const [received, friend] = await tx.getAll(inviteRef(db, uid, other), friendRef(db, uid, other));
    // Answered already, or the other one is gone.
    if (!received.exists) { return { relation: friend.exists ? 'friend' : 'none' }; }
    if (!accept || !them) {
      tx.delete(received.ref);
      tx.delete(noticeRef(db, uid, inviteNoticeId(other)));
      return { relation: 'none' };
    }
    const tell = await prepareNotice(db, other, 'friend_accepted', acceptedNoticeId(uid), me.username);
    befriend(tx, db, me, them);
    tell(tx);
    return { relation: 'friend' };
  });
}

/** Reads now, writes when called: the friendship, any invite and any shared task. */
async function planParting(tx: Transaction, db: Firestore, a: string, b: string): Promise<() => void> {
  const unlink = await planUnlink(tx, db, a, b);
  return () => {
    unlink();
    for (const [one, other] of [[a, b], [b, a]]) {
      tx.delete(friendRef(db, one, other));
      tx.delete(inviteRef(db, one, other));
      tx.delete(noticeRef(db, one, inviteNoticeId(other)));
      tx.delete(noticeRef(db, one, acceptedNoticeId(other)));
    }
  };
}

export async function remove(db: Firestore, uid: string, data: Data) {
  const other = otherOf(uid, data.uid);
  // First: if it fails they are still friends, and asking again does the rest.
  await challenges.part(db, uid, other);
  await db.runTransaction(async tx => { (await planParting(tx, db, uid, other))(); });
  return {};
}

export async function block(db: Firestore, uid: string, data: Data) {
  const other = otherOf(uid, data.uid);
  const [them] = await peopleOf(db, [other]);
  if (!them) { throw nobody(); }
  // First: if it fails nothing is blocked yet, and asking again does the rest.
  await challenges.part(db, uid, other);
  await db.runTransaction(async tx => {
    const part = await planParting(tx, db, uid, other);
    part();
    tx.set(blockRef(db, uid, other), { username: them.username, at: FieldValue.serverTimestamp() });
  });
  return {};
}

export async function unblock(db: Firestore, uid: string, data: Data) {
  await blockRef(db, uid, otherOf(uid, data.uid)).delete();
  return {};
}

/** For the owner to check, with what was there to see when it was reported. */
export async function report(db: Firestore, uid: string, data: Data) {
  const other = otherOf(uid, data.uid);
  if (data.what !== 'picture' && data.what !== 'username') {
    throw new HttpsError('invalid-argument', 'what must be picture or username.');
  }
  const [them] = await peopleOf(db, [other]);
  if (!them) { throw nobody(); }
  await db.doc(`reports/${other}_${data.what}_${uid}`).set({
    about: other, what: data.what, by: uid,
    username: them.username, photoURL: them.photoURL, at: FieldValue.serverTimestamp(),
  });
  return {};
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

export async function sendTask(db: Firestore, uid: string, data: Data) {
  const other = otherOf(uid, data.uid);
  const taskId = idOf(data.taskId);
  const me = await meOf(db, uid);
  return db.runTransaction(async tx => {
    const [friend, task, share] = await tx.getAll(
      friendRef(db, uid, other), taskRef(db, uid, taskId), shareRef(db, uid, taskId),
    );
    if (!friend.exists) { throw new HttpsError('failed-precondition', 'not_friends'); }
    const held = task.data();
    // One that came from a friend is theirs to solve or to hand back, not to pass on.
    if (!held || held.done === true || held.kind || held.sharedFrom) { throw new HttpsError('failed-precondition', 'not_open'); }
    // One friend at a time. The same friend again is a repeat of this call.
    if (share.exists) {
      if ((share.data() as Share).to === other) { return {}; }
      throw new HttpsError('already-exists', 'already_shared');
    }

    if (sizeOf(contentOf(held)) > SHARED_LIST_MAX) { throw listFull(); }
    const payload = toShare(held);
    if (!payload.title) { throw new HttpsError('invalid-argument', 'not_a_task'); }
    // A category of the sender's own is only an id to anyone else.
    const own = !payload.category || BUILT_IN_CATEGORIES.includes(String(payload.category))
      ? undefined
      : (await tx.get(db.doc(`users/${uid}/categories/${String(payload.category)}`))).data();
    const noticeId = arrivedNoticeId(uid, taskId);
    const tell = held.poi === 'pharmacy'
      ? await preparePharmacySent(db, other, noticeId, me.username, sizeOf(contentOf(held)) > 0)
      : await prepareNotice(db, other, 'friend_task', noticeId, me.username, String(held.title ?? ''));
    const link: Share = { from: uid, to: other, taskId, state: 'waiting' };
    tx.set(share.ref, { ...link, createdAt: FieldValue.serverTimestamp() });
    tx.set(taskRequestRef(db, link), {
      type: 'task', from: uid, username: me.username, photoURL: me.photoURL, taskId,
      task: payload, ...(own?.name ? { categoryName: own.name } : {}),
      createdAt: FieldValue.serverTimestamp(),
    });
    tx.update(task.ref, { sharedWith: { uid: other, username: friend.data()!.username, state: 'waiting' } });
    tell(tx);
    return {};
  });
}

/** The friend's own category of the same name, or errands. None when the sender chose none (KAN-705). */
async function categoryFor(tx: Transaction, db: Firestore, uid: string, sent: Data): Promise<string | undefined> {
  const category = String((sent.task as Data).category ?? '');
  if (!category) { return undefined; }
  if (BUILT_IN_CATEGORIES.includes(category)) { return category; }
  const name = String(sent.categoryName ?? '').trim().toLowerCase();
  const mine = name ? (await tx.get(db.collection(`users/${uid}/categories`))).docs : [];
  return mine.find(own => String(own.data().name ?? '').trim().toLowerCase() === name)?.id ?? 'errands';
}

export async function answerTask(db: Firestore, uid: string, data: Data) {
  const from = otherOf(uid, data.uid);
  const taskId = idOf(data.taskId);
  const accept = data.accept === true;
  const me = await meOf(db, uid);
  return db.runTransaction(async tx => {
    const request = await tx.get(taskRequestRef(db, { from, to: uid, taskId }));
    const sent = request.data();
    // The sender finished it first, or this is a repeat.
    if (!sent) { return { gone: true }; }
    const [link, original, sender] = await tx.getAll(
      shareRef(db, from, taskId), taskRef(db, from, taskId), userRef(db, from),
    );
    const close = () => {
      tx.delete(request.ref);
      tx.delete(noticeRef(db, uid, arrivedNoticeId(from, taskId)));
    };
    // Nothing ties it to a task any more.
    if (!link.exists || (link.data() as Share).to !== uid) { close(); return { gone: true }; }

    if (!accept) {
      // Finished on the sender's side: a "no" is no news to them.
      const tell = original.exists && original.data()?.done !== true
        ? await prepareNotice(
          db, from, 'friend_task_declined', `declined_${from}_${taskId}`, me.username, String(original.data()?.title ?? ''), taskId,
        )
        : () => {};
      close();
      tx.delete(link.ref);
      if (original.exists) { tx.update(original.ref, { sharedWith: FieldValue.delete() }); }
      tell(tx);
      return {};
    }
    // Finished on the sender's side, and the job that withdraws it is on its way.
    if (!original.exists || original.data()?.done === true) { return { gone: true }; }

    const category = await categoryFor(tx, db, uid, sent);
    const tell = await prepareNotice(
      db, from, 'friend_task_accepted', `taken_${from}_${taskId}`, me.username, String(original.data()?.title ?? ''), taskId,
    );
    const copy = db.collection(`users/${uid}/tasks`).doc();
    // As the sender's is now, list and all, not as when it was sent (KAN-711).
    // A value that may not cross is as it was sent, when that one may.
    const synced = contentOf(original.data()!, contentOf(sent.task as Data));
    if (!synced.title) { return { gone: true }; }
    close();
    tx.set(copy, {
      ...synced, ...(category ? { category } : {}), done: false, createdAt: FieldValue.serverTimestamp(),
      sharedFrom: { uid: from, username: sent.username, taskId },
    });
    tx.update(link.ref, { state: 'accepted', copyId: copy.id, synced });
    tx.update(original.ref, { 'sharedWith.state': 'accepted' });
    awardOnce(tx, db, sender, 'task_shared');
    tell(tx);
    return {};
  });
}

// ─── Challenges ───────────────────────────────────────────────────────────────

export async function challenge(db: Firestore, uid: string, data: Data) {
  if (!Array.isArray(data.uids)) { throw new HttpsError('invalid-argument', 'uids'); }
  return challenges.create(db, await meOf(db, uid), idOf(data.id), data.uids.map(other => otherOf(uid, other)), data);
}

export const answerChallenge = (db: Firestore, uid: string, data: Data) =>
  challenges.answer(db, uid, idOf(data.id), data.accept === true);
export const leaveChallenge = (db: Firestore, uid: string, data: Data) => challenges.leave(db, uid, idOf(data.id));
export const cancelChallenge = (db: Firestore, uid: string, data: Data) => challenges.cancel(db, uid, idOf(data.id));

/** KAN-685: may they start a painting, and write its idea? Never a number. */
export const paintingTurn = (db: Firestore, uid: string) => myTurn(db, uid);
/** "Or write your own" was opened. The same answer, with the place kept for them. */
export const holdPainting = (db: Firestore, uid: string) => holdPlace(db, uid);

// ─── Picture and username, as friends see them ────────────────────────────────

/**
 * Friends hold a copy of the name and picture, so their list opens offline.
 * Each gets both as they are now, so two changes at once end on the newest.
 */
async function tellFriends(db: Firestore, uid: string): Promise<void> {
  const friends = await db.collection(`users/${uid}/friends`).get();
  await Promise.all(friends.docs.map(friend => db.runTransaction(async tx => {
    const [mine, copy] = await tx.getAll(userRef(db, uid), friendRef(db, friend.id, uid));
    const { username, photoURL } = mine.data() ?? {};
    // They stopped being friends meanwhile.
    if (!copy.exists || typeof username !== 'string') { return; }
    tx.update(copy.ref, { username, ...(photoURL !== undefined ? { photoURL } : {}) });
  })));
  await challenges.showAs(db, uid);
}

/** The user's own file behind a picture's address, if it is one. */
const fileBehind = (url: unknown, folder: string) =>
  decodeURIComponent(String(url ?? '')).match(/profilePictures\/[^/?]+\/[\w-]+\.jpg/g)?.find(name => name.startsWith(folder));

/** An upload nobody kept is cleared after this long; a newer one may be on its way in. */
const LEFTOVER_MS = 60 * 60 * 1000;

/** `id` names a file the app has just uploaded; none removes the picture. */
export async function setPicture(db: Firestore, uid: string, data: Data) {
  const folder = `profilePictures/${uid}/`;
  const bucket = admin.storage().bucket();
  let photoURL: string | null = null;
  if (data.id != null) {
    const file = bucket.file(`${folder}${idOf(data.id)}.jpg`);
    if (!(await file.exists())[0]) { throw new HttpsError('not-found', 'picture'); }
    const [meta] = await file.getMetadata();
    if (meta.contentType !== 'image/jpeg' || Number(meta.size) > MAX_PICTURE_BYTES) {
      await file.delete();
      throw new HttpsError('invalid-argument', 'picture');
    }
    photoURL = await getDownloadURL(file);
  }
  const replaced = await db.runTransaction(async tx => {
    const before = (await tx.get(userRef(db, uid))).data()?.photoURL;
    tx.set(userRef(db, uid), { photoURL }, { merge: true });
    return before === photoURL ? undefined : fileBehind(before, folder);
  });
  // Saved. What follows is tidying, and is not a reason to say it was not.
  try {
    await tellFriends(db, uid);
  } catch (err) {
    console.error('[friends] a friend still has the old picture', err);
  }
  try {
    const kept = fileBehind(photoURL, folder);
    const [files] = await bucket.getFiles({ prefix: folder });
    await Promise.all(files
      .filter(file => file.name === replaced
        || (file.name !== kept && Date.now() - Date.parse(String(file.metadata.timeCreated)) > LEFTOVER_MS))
      .map(file => file.delete({ ignoreNotFound: true })));
  } catch (err) {
    console.error('[friends] an old picture was not removed', err);
  }
  return { photoURL };
}

export const onUsernameClaimed = onDocumentCreated(
  { document: 'usernames/{username}', retry: true },
  async event => {
    const uid = event.data?.data().uid;
    if (typeof uid !== 'string') { return; }
    const db = admin.firestore();
    // Retried or late: friends get the name they have now, not the one that started this.
    await tellFriends(db, uid);
  },
);

// ─── The door ─────────────────────────────────────────────────────────────────

const ACTIONS = {
  search, profile, invite, answerInvite, remove, block, unblock, report, sendTask, answerTask, setPicture,
  challenge, answerChallenge, leaveChallenge, cancelChallenge, paintingTurn, holdPainting,
};

export const friends = onCall(
  // KAN-624: only our real app (App Check), like the other functions.
  { enforceAppCheck: ENFORCE_APP_CHECK, maxInstances: 10 },
  async request => {
    const uid = request.auth?.uid;
    if (!uid) { throw new HttpsError('unauthenticated', 'Authentication required.'); }
    const data = (request.data ?? {}) as Data;
    const action = String(data.action ?? '');
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, action)) {
      throw new HttpsError('invalid-argument', 'Unknown action.');
    }
    const name = action as keyof typeof ACTIONS;
    // KAN-682: the app knows this answer by its detail, and offers the update.
    if (isTooOld(data.appVersion, (minimumVersions.friends as Record<string, string | undefined>)[name])) {
      throw new HttpsError('failed-precondition', 'update_needed', { updateNeeded: true });
    }
    await enforceUserRateLimit(uid, name, { collection: '_friendsRateLimits', ...LIMITS[name] });
    return ACTIONS[name](admin.firestore(), uid, data);
  },
);
