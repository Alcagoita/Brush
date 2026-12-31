/**
 * friendTasks.ts — KAN-650: one task, on two lists, until one of them brushes it.
 *
 * `shares/{from}_{taskId}` ties the sender's task to the friend's copy. Only the
 * server reads or writes it: both tasks carry a mark for their list to show
 * (`sharedWith`, `sharedFrom`), but a mark is the phone's to change, so nothing
 * here is decided from one.
 *
 * Phones brush and delete offline, so these jobs run when the change arrives,
 * read both tasks as they are by then, and may run twice.
 */
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { SHARED_LIST_MAX } from '../../src/utils/sharedList';
import { noticeRef, prepareNotice, tellQuietly, tellTaskChanged, undoneNoticeId } from './friendNotices';
import { askForAlert, noteAdded, type AlertAsk } from './listAlerts';
import { awardOnce } from './rewards';
import { changed, contentOf, fits, merge, patchTo, sameContent, sizeOf, withContent, type Content, type ListChange } from './sharedContent';

type Firestore = admin.firestore.Firestore;
type Transaction = admin.firestore.Transaction;
type Snapshot = admin.firestore.DocumentSnapshot;
type Data = Record<string, unknown>;

export interface Share {
  from: string;
  to: string;
  taskId: string;
  /** The friend's copy, once they accepted. */
  copyId?: string;
  /** 'brushed': by the friend. 'finished': by the sender. */
  state: 'waiting' | 'accepted' | 'brushed' | 'finished';
  /** The friend's brush counted for them: taking it back and brushing again adds nothing. */
  counted?: boolean;
  /** The sender's task as it was, so the friend's undo can put it back. */
  original?: Data;
  /** The friend's copy as it was, so the sender's undo can put it back. */
  copy?: Data;
  /** What both copies last had in common (KAN-711). */
  synced?: Content;
  /** The last changes to the list, by id, so one sent again is not made again. */
  changes?: string[];
  /** What was added for each of the two since their last alert. */
  added?: Record<string, { ids: string[]; since: number }>;
}

export const taskRef = (db: Firestore, uid: string, taskId: string) =>
  db.doc(`users/${uid}/tasks/${taskId}`);
export const shareRef = (db: Firestore, from: string, taskId: string) =>
  db.doc(`shares/${from}_${taskId}`);
export const taskRequestRef = (db: Firestore, share: Pick<Share, 'from' | 'to' | 'taskId'>) =>
  db.doc(`users/${share.to}/requests/task_${share.from}_${share.taskId}`);

/** One id per share, so the notice that a task arrived can be taken back. */
export const arrivedNoticeId = (from: string, taskId: string) => `task_${from}_${taskId}`;
const brushedNoticeId = (share: Share) => `brushed_${share.from}_${share.taskId}`;

async function usernameOf(db: Firestore, uid: string): Promise<string> {
  return String((await db.doc(`users/${uid}`).get()).data()?.username ?? '');
}

/** The sender brushed or deleted the task: it leaves the friend's side too. */
export async function senderFinished(from: string, taskId: string, db: Firestore = admin.firestore()): Promise<void> {
  await db.runTransaction(async tx => {
    const link = shareRef(db, from, taskId);
    const share = (await tx.get(link)).data() as Share | undefined;
    // 'brushed': the friend was first and the server took it off this list.
    if (!share || share.state === 'brushed') { return; }
    const mine = await tx.get(taskRef(db, from, taskId));
    if (share.state === 'finished') {
      // Tidied away after the brush.
      if (!mine.exists) { tx.delete(link); }
      return;
    }
    // Undone before this ran: nothing happened.
    if (mine.exists && mine.data()?.done !== true) { return; }

    const unmark = () => { if (mine.exists) { tx.update(mine.ref, { sharedWith: FieldValue.delete() }); } };

    if (share.state === 'waiting') {
      tx.delete(taskRequestRef(db, share));
      tx.delete(noticeRef(db, share.to, arrivedNoticeId(from, taskId)));
      tx.delete(link);
      unmark();
      tellQuietly(tx, db, share.to);
      return;
    }

    const copy = await tx.get(taskRef(db, share.to, share.copyId!));
    // The friend brushed it as well: their own brush settles it.
    if (copy.exists && copy.data()?.done === true) { return; }
    const tell = copy.exists
      ? await prepareNotice(
        db, share.to, mine.exists ? 'friend_task_brushed' : 'friend_task_taken_back',
        brushedNoticeId(share), await usernameOf(db, from), String(copy.data()?.title ?? ''), copy.id,
      )
      : () => {};
    if (copy.exists) { tx.delete(copy.ref); }
    if (copy.exists && mine.exists) {
      // Kept, with the mark, for an undo.
      tx.update(link, { state: 'finished', copy: copy.data() });
    } else {
      tx.delete(link);
      unmark();
    }
    tell(tx);
  });
}

/** What the two copies have in common after changes on either, from the last time they had. */
function together(share: Share, original: Data, copy: Data, originalNewer: boolean): Content {
  // Accepted before the copies were kept the same: the newer one leads, and no line is lost.
  const synced = share.synced ?? { ...contentOf(originalNewer ? copy : original), list: {} };
  return merge(synced, contentOf(original, synced), contentOf(copy, synced), originalNewer, Date.now());
}

/** Which copy settles what both changed: the last one saved. */
function isOriginalNewer(original: Snapshot, copy: Snapshot, uid: string, share: Share): boolean {
  const [a, b] = [original.updateTime!.toMillis(), copy.updateTime!.toMillis()];
  return a === b ? uid === share.from : a > b;
}

/** The sender took their brush back: the friend has the task again too (KAN-711). */
export async function senderUndid(from: string, taskId: string, db: Firestore = admin.firestore()): Promise<void> {
  await db.runTransaction(async tx => {
    const link = shareRef(db, from, taskId);
    const share = (await tx.get(link)).data() as Share | undefined;
    if (!share || share.state !== 'finished' || !share.copy) { return; }
    const mine = await tx.get(taskRef(db, from, taskId));
    if (!mine.exists || mine.data()?.done === true) { return; }
    const synced = together(share, mine.data()!, share.copy, true);
    tx.set(taskRef(db, share.to, share.copyId!), withContent(share.copy, synced));
    const patch = patchTo(mine.data()!, synced);
    if (patch) { tx.update(mine.ref, { ...patch, syncRev: FieldValue.increment(1) }); }
    tx.update(link, { state: 'accepted', copy: FieldValue.delete(), synced });
    tx.delete(noticeRef(db, share.to, brushedNoticeId(share)));
    tellQuietly(tx, db, share.to, brushedNoticeId(share));
  });
}

/** Writes on each copy only what it lacks, and tells whoever got something. Null when there is no alert to ask for. */
function keepTogether(tx: Transaction, db: Firestore, link: Snapshot, original: Snapshot, copy: Snapshot, synced: Content, by: string, asked?: ListChange): AlertAsk | null {
  const share = link.data() as Share;
  for (const [task, uid] of [[original, share.from], [copy, share.to]] as const) {
    const patch = patchTo(task.data()!, synced);
    if (!patch) { continue; }
    // `syncRev` marks a write as the server's own: the job it starts has nothing to pass on.
    tx.update(task.ref, { ...patch, syncRev: FieldValue.increment(1) });
    // The phone that asked reads its own copy with the answer.
    if (!asked || uid !== by) { tellTaskChanged(tx, db, uid, task.id); }
  }
  if (!share.synced || !sameContent(share.synced, synced)) { tx.update(link.ref, { synced }); }
  const had = share.synced?.list ?? contentOf(by === share.from ? copy.data()! : original.data()!).list ?? {};
  const added = Object.keys(synced.list ?? {}).filter(id => !had[id] && !(asked?.back && asked.add[id]));
  const to = by === share.from ? share.to : share.from;
  return added.length > 0 && noteAdded(tx, link.ref, share, to, added) ? { shareId: link.id, to } : null;
}

/** The share a task belongs to and both its copies, when they follow each other. Marks only say where to look. */
async function followed(tx: Transaction, db: Firestore, uid: string, taskId: string, task: Data) {
  const { uid: sender, taskId: source } = origin(task) ?? {};
  const [from, id] = typeof sender === 'string' && typeof source === 'string' ? [sender, source] : [uid, taskId];
  if (from.includes('/') || id.includes('/')) { return null; }
  const link = await tx.get(shareRef(db, from, id));
  const share = link.data() as Share | undefined;
  const isTheirs = share && (from === uid ? share.taskId === taskId : share.to === uid && share.copyId === taskId);
  if (!share || !isTheirs || share.state !== 'accepted') { return null; }
  const [original, copy] = await Promise.all([
    tx.get(taskRef(db, share.from, share.taskId)), tx.get(taskRef(db, share.to, share.copyId!)),
  ]);
  if (!original.exists || !copy.exists) { return null; }
  // One turned into a birthday is that person's own: it has no place and no list to pass on.
  if (original.data()!.kind || copy.data()!.kind) { return null; }
  return { link, share, original, copy };
}

/** A phone changed its own copy (paint, title, place, notes): the other gets it. */
export async function passOn(uid: string, taskId: string, task: Data, db: Firestore = admin.firestore()): Promise<void> {
  const ask = await db.runTransaction(async tx => {
    const found = await followed(tx, db, uid, taskId, task);
    if (!found) { return null; }
    const { link, share, original, copy } = found;
    const synced = together(share, original.data()!, copy.data()!, isOriginalNewer(original, copy, uid, share));
    // More than one share can hold. The app never gets there.
    if (!fits(synced)) { return null; }
    return keepTogether(tx, db, link, original, copy, synced, uid);
  });
  await askForAlert(ask);
}

/** The app knows this answer by its detail, and says how many a shared list holds. */
export const listFull = () => new HttpsError('failed-precondition', 'list_full', { listFull: true });

const CHANGES_KEPT = 50;

/** A change to the list of a shared task: on both copies at once, or on neither. False when the task is gone. */
export async function changeBoth(db: Firestore, uid: string, taskId: string, change: ListChange): Promise<boolean> {
  const answer = await db.runTransaction(async tx => {
    const mine = await tx.get(taskRef(db, uid, taskId));
    if (!mine.exists || mine.data()?.done === true) { return { found: false, ask: null }; }
    const found = await followed(tx, db, uid, taskId, mine.data()!);
    if (!found) {
      // They stopped following each other: it is this person's own list again.
      const patch = patchTo(mine.data()!, changed(contentOf(mine.data()!), change));
      if (patch) { tx.update(mine.ref, patch); }
      return { found: true, ask: null };
    }
    const { link, share, original, copy } = found;
    if (change.id && share.changes?.includes(change.id)) { return { found: true, ask: null }; }
    // On top of what both have by now, so what is taken out is out of both.
    const agreed = together(share, original.data()!, copy.data()!, isOriginalNewer(original, copy, uid, share));
    const synced = changed(agreed, change);
    // One that is over already can still be corrected and made shorter.
    const grew = sizeOf(synced) > (change.place ? 0 : sizeOf(agreed));
    if ((grew && sizeOf(synced) > SHARED_LIST_MAX) || !fits(synced)) { throw listFull(); }
    if (change.id) { tx.update(link.ref, { changes: [...(share.changes ?? []), change.id].slice(-CHANGES_KEPT) }); }
    return { found: true, ask: keepTogether(tx, db, link, original, copy, synced, uid, change) };
  });
  await askForAlert(answer.ask);
  return answer.found;
}

/** The sender's task as their own again. */
function unshared({ sharedWith: _mark, ...task }: Data): Data { return task; }

/**
 * The friend brushed their copy: it leaves the sender's list. `deleted` when
 * the copy was brushed and then deleted: only then is a missing copy a brush.
 */
export async function friendBrushed(
  uid: string, copyId: string, from: string, taskId: string, db: Firestore = admin.firestore(), deleted = false,
): Promise<void> {
  await db.runTransaction(async tx => {
    const link = shareRef(db, from, taskId);
    const share = (await tx.get(link)).data() as Share | undefined;
    if (!share || share.to !== uid || share.copyId !== copyId || share.state !== 'accepted') { return; }
    const [copy, original, friend] = await Promise.all([
      tx.get(taskRef(db, uid, copyId)), tx.get(taskRef(db, from, taskId)), tx.get(db.doc(`users/${uid}`)),
    ]);
    if (copy.exists ? copy.data()?.done !== true : !deleted) { return; }

    if (original.exists && original.data()?.done !== true) {
      const tell = await prepareNotice(
        db, from, 'friend_task_brushed', brushedNoticeId(share),
        String(friend.data()?.username ?? ''), String(original.data()?.title ?? ''), original.id,
      );
      tx.delete(original.ref);
      // With the copy already gone there is nothing left to undo.
      if (copy.exists) { tx.update(link, { state: 'brushed', original: original.data(), counted: true }); } else { tx.delete(link); }
      tx.delete(noticeRef(db, from, undoneNoticeId(brushedNoticeId(share))));
      tell(tx);
    } else {
      // Both brushed it: each keeps their own.
      if (original.exists) { tx.update(original.ref, { sharedWith: FieldValue.delete() }); }
      tx.delete(link);
    }
    awardOnce(tx, db, friend, 'friend_task');
    if (!share.counted) { awardOnce(tx, db, friend, 'friends_3'); }
  });
}

/** The friend took their brush back: the sender's task returns as it was. */
export async function friendUndid(
  uid: string, copyId: string, from: string, taskId: string, db: Firestore = admin.firestore(),
): Promise<void> {
  await db.runTransaction(async tx => {
    const link = shareRef(db, from, taskId);
    const share = (await tx.get(link)).data() as Share | undefined;
    if (!share || share.to !== uid || share.copyId !== copyId || share.state !== 'brushed' || !share.original) { return; }
    const [copy, original] = await Promise.all([
      tx.get(taskRef(db, uid, copyId)), tx.get(taskRef(db, from, taskId)),
    ]);
    if (!copy.exists || copy.data()?.done === true || original.exists) { return; }
    // What the friend painted until the brush is on the list that comes back.
    const synced = together(share, share.original, copy.data()!, false);
    tx.set(original.ref, withContent(share.original, synced));
    const patch = patchTo(copy.data()!, synced);
    if (patch) { tx.update(copy.ref, { ...patch, syncRev: FieldValue.increment(1) }); }
    tx.update(link, { state: 'accepted', original: FieldValue.delete(), synced });
    tx.delete(noticeRef(db, from, brushedNoticeId(share)));
    tellQuietly(tx, db, from, brushedNoticeId(share));
  });
}

/**
 * The friend deleted their copy. A brush stands. One they had not brushed, or
 * had taken their brush back on, leaves the sender's task there, unmarked.
 */
export async function friendDeleted(
  uid: string, copyId: string, from: string, taskId: string, wasDone: boolean, db: Firestore = admin.firestore(),
): Promise<void> {
  await db.runTransaction(async tx => {
    const link = shareRef(db, from, taskId);
    const share = (await tx.get(link)).data() as Share | undefined;
    // 'finished': the server took it off the friend's list, not the friend.
    if (!share || share.to !== uid || share.copyId !== copyId || share.state === 'finished') { return; }
    const [original, copy] = await Promise.all([tx.get(taskRef(db, from, taskId)), tx.get(taskRef(db, uid, copyId))]);
    // An undo put it back before this ran: nothing was deleted by the friend.
    if (copy.exists) { return; }
    if (original.exists) {
      tx.update(original.ref, { sharedWith: FieldValue.delete() });
      tellQuietly(tx, db, from);
    } else if (!wasDone && share.state === 'brushed' && share.original) {
      // Undone and deleted before the undo was seen.
      tx.set(original.ref, unshared(share.original));
      tx.delete(noticeRef(db, from, brushedNoticeId(share)));
      tellQuietly(tx, db, from, brushedNoticeId(share));
    }
    tx.delete(link);
  });
}

/**
 * For when `a` ends the friendship with `b`: what waits is withdrawn, and what
 * was accepted stays on both lists as each one's own. `b` is not told, but their
 * list changed. Reads now, writes when called.
 */
export async function planUnlink(tx: Transaction, db: Firestore, a: string, b: string): Promise<() => void> {
  const both = await Promise.all([[a, b], [b, a]].map(([from, to]) =>
    tx.get(db.collection('shares').where('from', '==', from).where('to', '==', to))));
  const links = await Promise.all(both.flatMap(found => found.docs).map(async link => {
    const share = link.data() as Share;
    const [original, copy] = await Promise.all([
      tx.get(taskRef(db, share.from, share.taskId)),
      share.copyId ? tx.get(taskRef(db, share.to, share.copyId)) : null,
    ]);
    return { ref: link.ref, share, original, copy };
  }));
  return () => {
    if (links.length > 0) { tellQuietly(tx, db, b); }
    links.forEach(({ ref, share, original, copy }) => {
      tx.delete(ref);
      tx.delete(taskRequestRef(db, share));
      tx.delete(noticeRef(db, share.to, arrivedNoticeId(share.from, share.taskId)));
      if (original.exists) {
        tx.update(original.ref, { sharedWith: FieldValue.delete() });
      } else if (share.state === 'brushed' && share.original && copy?.exists && copy.data()?.done !== true) {
        // The friend took their brush back, and the job that returns it is on its way.
        tx.set(original.ref, unshared(share.original));
        tx.delete(noticeRef(db, share.from, brushedNoticeId(share)));
      }
      if (copy?.exists) { tx.update(copy.ref, { sharedFrom: FieldValue.delete() }); }
      if (share.state === 'finished' && share.copy && original.exists && original.data()?.done !== true) {
        // The sender took their brush back, and the job that returns it is on its way.
        const theirs = { ...share.copy };
        delete theirs.sharedFrom;
        tx.set(taskRef(db, share.to, share.copyId!), theirs);
        tx.delete(noticeRef(db, share.to, brushedNoticeId(share)));
      }
    });
  };
}

const isSender = (task: Data | undefined) => task?.sharedWith != null;
const origin = (task: Data | undefined) => task?.sharedFrom as { uid?: unknown; taskId?: unknown } | undefined;

/** Which of the above a write to a task calls for. Most writes: none, with no read. */
export async function onTaskChanged(
  uid: string, taskId: string, before: Data | undefined, after: Data | undefined, db: Firestore = admin.firestore(),
): Promise<void> {
  const brushed = after?.done === true && before?.done !== true;
  const undone = after != null && before?.done === true && after.done !== true;
  if (isSender(before) && (!after || brushed)) { await senderFinished(uid, taskId, db); }
  if (isSender(after) && undone) { await senderUndid(uid, taskId, db); }

  // Changed by a phone, not by the server passing something on.
  if (before && after && (isSender(after) || origin(after)) && before.syncRev === after.syncRev && !sameContent(before, after)) {
    await passOn(uid, taskId, after, db);
  }

  const { uid: from, taskId: source } = origin(before) ?? {};
  if (typeof from !== 'string' || typeof source !== 'string') { return; }
  if (brushed) {
    await friendBrushed(uid, taskId, from, source, db);
  } else if (undone) {
    await friendUndid(uid, taskId, from, source, db);
  } else if (!after) {
    // A brushed one deleted before its brush was seen still counts as brushed.
    const wasDone = before?.done === true;
    if (wasDone) { await friendBrushed(uid, taskId, from, source, db, true); }
    await friendDeleted(uid, taskId, from, source, wasDone, db);
  }
}

export const onFriendTaskChanged = onDocumentWritten(
  { document: 'users/{uid}/tasks/{taskId}', retry: true, maxInstances: 10 },
  event => onTaskChanged(
    event.params.uid, event.params.taskId, event.data?.before.data(), event.data?.after.data(),
  ),
);
