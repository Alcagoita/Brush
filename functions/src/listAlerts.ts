/**
 * listAlerts.ts — KAN-711: "@ana added to your shared list". Things added close
 * together make one alert: the first asks for it a minute later, the others join.
 */
import * as admin from 'firebase-admin';
import { getFunctions } from 'firebase-admin/functions';
import { onTaskDispatched } from 'firebase-functions/v2/tasks';
import { prepareListAdded } from './friendNotices';
import type { Share } from './friendTasks';
import { contentOf } from './sharedContent';

type Firestore = admin.firestore.Firestore;

const WAIT_S = 60;
/** An alert asked for this long ago is not coming: asked for again. */
const LOST_MS = 5 * 60_000;

export interface AlertAsk { shareId: string; to: string }

/** Keeps what was added for `to`, for the alert to name. True when one has to be asked for. */
export function noteAdded(tx: admin.firestore.Transaction, link: admin.firestore.DocumentReference, share: Share, to: string, ids: string[]): boolean {
  const waiting = share.added?.[to];
  const fresh = !waiting || Date.now() - waiting.since > LOST_MS;
  tx.update(link, { [`added.${to}`]: {
    ids: [...new Set([...(waiting?.ids ?? []), ...ids])], since: fresh ? Date.now() : waiting.since,
  } });
  return fresh;
}

/** The things are saved by now: an alert that can't be asked for is no reason to say they were not. */
export async function askForAlert(ask: AlertAsk | null): Promise<void> {
  if (!ask) { return; }
  await getFunctions().taskQueue('sendListAlert').enqueue(ask, { scheduleDelaySeconds: WAIT_S })
    .catch(err => console.error('[listAlerts] alert not asked for', err));
}

export async function tellListAdded({ shareId, to }: AlertAsk, db: Firestore = admin.firestore()): Promise<void> {
  await db.runTransaction(async tx => {
    const link = db.doc(`shares/${shareId}`);
    const share = (await tx.get(link)).data() as Share | undefined;
    const waiting = share?.added?.[to];
    // Sent already, or no longer friends.
    if (!share || !waiting) { return; }
    const by = to === share.from ? share.to : share.from;
    const taskId = to === share.from ? share.taskId : share.copyId!;
    const [task, sender, ...both] = await Promise.all([
      tx.get(db.doc(`users/${to}/tasks/${taskId}`)),
      tx.get(db.doc(`users/${by}`)),
      ...[[to, by], [by, to]].map(([from, other]) =>
        tx.get(db.collection('shares').where('from', '==', from).where('to', '==', other))),
    ]);
    const held = (task as admin.firestore.DocumentSnapshot).data();
    const { list = {}, title, poi } = contentOf(held ?? {});
    // Only what there still is to get.
    const things = waiting.ids.map(id => list[id]).filter(line => line && !line.painted)
      .sort((a, b) => a.at - b.at).map(line => line.text);
    const clear = () => tx.update(link, { [`added.${to}`]: admin.firestore.FieldValue.delete() });
    if (share.state !== 'accepted' || !held || held.done === true || things.length === 0) { clear(); return; }

    const lists = (both as admin.firestore.QuerySnapshot[]).flatMap(found => found.docs)
      .map(found => found.data() as Share)
      .filter(other => other.state === 'accepted' && contentOf(other.synced ?? {}).list);
    const tell = await prepareListAdded(db, to, {
      id: `added_${taskId}_${waiting.since}`, taskId,
      name: String((sender as admin.firestore.DocumentSnapshot).data()?.username ?? ''),
      // Medicine would show on a locked phone, in the title too (owner, 2026-12-31).
      things: poi === 'pharmacy' ? [] : things,
      title: poi !== 'pharmacy' && lists.length > 1 ? String(title ?? '') : '',
    });
    clear();
    tell(tx);
  });
}

export const sendListAlert = onTaskDispatched<AlertAsk>(
  { retryConfig: { maxAttempts: 3, minBackoffSeconds: 30 }, rateLimits: { maxConcurrentDispatches: 10 } },
  request => tellListAdded(request.data),
);
