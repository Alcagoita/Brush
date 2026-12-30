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
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { noticeRef, prepareNotice, tellQuietly, undoneNoticeId } from './friendNotices';
import { awardOnce } from './rewards';

type Firestore = admin.firestore.Firestore;
type Transaction = admin.firestore.Transaction;
type Data = Record<string, unknown>;

export interface Share {
  from: string;
  to: string;
  taskId: string;
  /** The friend's copy, once they accepted. */
  copyId?: string;
  state: 'waiting' | 'accepted' | 'brushed';
  /** The friend's brush counted for them: taking it back and brushing again adds nothing. */
  counted?: boolean;
  /** The sender's task as it was, so the friend's undo can put it back. */
  original?: Data;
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
        brushedNoticeId(share), await usernameOf(db, from), String(copy.data()?.title ?? ''),
      )
      : () => {};
    if (copy.exists) { tx.delete(copy.ref); }
    tx.delete(link);
    unmark();
    tell(tx);
  });
}

/** The sender's task as their own again. */
function unshared({ sharedWith: _mark, ...task }: Data): Data { return task; }

/**
 * KAN-706: a list never travels to the friend, so what the sender had not
 * painted yet waits in a task of its own, as after their own brush. Undone, the
 * app finds `restKept` on the open task and puts the lines back.
 */
function keepRest(tx: Transaction, db: Firestore, from: string, taskId: string, original: Data): Data {
  const lines = Object.entries((original.list ?? {}) as Record<string, Data>);
  const rest = lines.filter(([, line]) => !line.painted);
  if (original.restKept || rest.length === 0 || rest.length === lines.length) { return original; }
  const id = `${taskId}~f`;
  tx.set(taskRef(db, from, id), {
    title: original.title, ...(original.poi ? { poi: original.poi } : {}),
    done: false, list: Object.fromEntries(rest), createdAt: FieldValue.serverTimestamp(),
  });
  return { ...original, restKept: id };
}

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
        String(friend.data()?.username ?? ''), String(original.data()?.title ?? ''),
      );
      tx.delete(original.ref);
      const asItWas = keepRest(tx, db, from, taskId, original.data()!);
      // With the copy already gone there is nothing left to undo.
      if (copy.exists) { tx.update(link, { state: 'brushed', original: asItWas, counted: true }); } else { tx.delete(link); }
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
    tx.set(original.ref, share.original);
    tx.update(link, { state: 'accepted', original: FieldValue.delete() });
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
    if (!share || share.to !== uid || share.copyId !== copyId) { return; }
    const original = await tx.get(taskRef(db, from, taskId));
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
  if (isSender(before) && (!after || brushed)) { await senderFinished(uid, taskId, db); }

  const { uid: from, taskId: source } = origin(before) ?? {};
  if (typeof from !== 'string' || typeof source !== 'string') { return; }
  if (brushed) {
    await friendBrushed(uid, taskId, from, source, db);
  } else if (after && before?.done === true && after.done !== true) {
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
