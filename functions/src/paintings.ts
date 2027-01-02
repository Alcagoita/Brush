/**
 * paintings.ts — KAN-685: the picture of a surprise painting, from asking for it
 * to deleting it.
 *
 * It is made after the invite is sent, so nobody waits for it, and asked for
 * again every hour if it did not come. Each painting has its own file,
 * `paintings/{id}.jpg`, also when it is a ready picture: the shared set is only
 * copied from, and the file's name says nothing. The file and the words go 7 days
 * after the last stroke, after 60 days without one, and at once when it is called off.
 */
import * as admin from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { end, KEPT_MS, UNTOUCHED_MS, RETRY_MS, wakeDue, type Challenge } from './challenges';
import { askForPicture, cloudflarePoiApiKey } from './cloudflarePoi';
import { secretRef, type Idea, type Secret } from './paintingIdea';
import { planGiveBack } from './paintingTurns';

type Firestore = admin.firestore.Firestore;

/** Longer than one try can take. */
const BUSY_MS = 3 * 60 * 1000;
/** After a day of trying it is given up, and the one who started it gets their turn back. */
const GIVE_UP_MS = 24 * 60 * 60 * 1000;

const challengeRef = (db: Firestore, id: string) => db.collection('challenges').doc(id);
const fileOf = (id: string) => admin.storage().bucket().file(`paintings/${id}.jpg`);
const readyFile = (id: string) => admin.storage().bucket().file(`readyPictures/${id}.jpg`);

/** Called off, given up or left alone: nobody will see its picture. */
const isOff = (c: Challenge) => c.status === 'ended' && c.result !== 'finished';
const wantsPicture = (c: Challenge | undefined) => c?.type === 'painting' && c.picture === 'making' && !isOff(c);

async function store(id: string, idea: Idea): Promise<'stored' | 'refused' | 'later'> {
  if ('ready' in idea) {
    const ready = readyFile(idea.ready);
    if (!(await ready.exists())[0]) { return 'refused'; }
    await ready.copy(fileOf(id));
    return 'stored';
  }
  const picture = await askForPicture(idea.words);
  if (typeof picture === 'string') { return picture; }
  await fileOf(id).save(picture, { resumable: false, contentType: 'image/jpeg', metadata: { cacheControl: 'private, max-age=3600' } });
  return 'stored';
}

/** One try. Two at once make one picture, and a repeat after it is there does nothing. */
export async function paint(db: Firestore, id: string, now = Date.now()): Promise<void> {
  const ref = challengeRef(db, id);
  const idea = await db.runTransaction(async tx => {
    const [held, secret] = await tx.getAll(ref, secretRef(ref));
    const { idea: wanted, since, busyUntil } = (secret.data() ?? {}) as Partial<Secret>;
    if (!wantsPicture(held.data() as Challenge | undefined) || !wanted || (busyUntil ?? 0) > now) { return null; }
    if (now - since!.toMillis() > GIVE_UP_MS) { return 'too late' as const; }
    tx.update(secret.ref, { busyUntil: now + BUSY_MS });
    tx.update(ref, { wakeAt: Timestamp.fromMillis(now + RETRY_MS) });
    return wanted;
  });
  if (!idea) { return; }
  let result: Awaited<ReturnType<typeof store>> = 'refused';
  if (idea !== 'too late') {
    try {
      result = await store(id, idea);
    } catch (err) {
      console.error('[painting] not stored', (err as Error)?.name);
      result = 'later';
    }
  }
  if (result === 'refused') { await giveUp(db, id); return; }
  if (result === 'later') { await secretRef(ref).update({ busyUntil: FieldValue.delete() }).catch(() => {}); return; }
  const kept = await db.runTransaction(async tx => {
    const c = (await tx.get(ref)).data() as Challenge | undefined;
    if (!wantsPicture(c)) { return c?.picture === 'ready'; }
    tx.update(ref, {
      picture: 'ready', wakeAt: Timestamp.fromMillis(now + (c!.status === 'ended' ? KEPT_MS : UNTOUCHED_MS)),
    });
    return true;
  });
  if (kept) { return; }
  // Called off while it was being made.
  try {
    await fileOf(id).delete({ ignoreNotFound: true });
  } catch (err) {
    console.error('[painting] not deleted', (err as Error)?.name);
    // There is a file again, so `clear` has work again: at this write, and every hour until it is gone.
    await ref.update({ picture: 'ready', wakeAt: Timestamp.now() });
  }
}

/** No picture will come: it ends, and it was never their painting of the day. */
async function giveUp(db: Firestore, id: string): Promise<void> {
  const ref = challengeRef(db, id);
  await db.runTransaction(async tx => {
    const [held, secret] = await tx.getAll(ref, secretRef(ref));
    const c = held.data() as Challenge | undefined;
    if (!c || !wantsPicture(c) || !secret.exists) { return; }
    const giveBack = await planGiveBack(tx, db, c.createdBy, (secret.data() as Secret).taken);
    if (c.status === 'ended') {
      tx.update(ref, { result: 'no_picture', wakeAt: Timestamp.now() });
    } else {
      end(tx, db, ref, c, 'no_picture');
    }
    giveBack();
  });
}

/** Deletes the file and the words. The file first: if that fails, this is run again. */
export async function clear(db: Firestore, id: string): Promise<void> {
  const ref = challengeRef(db, id);
  const held = (await ref.get()).data() as Challenge | undefined;
  // Still being painted: a stroke came after it was listed. Once it has ended it stays ended.
  if (held?.status !== 'ended' || held.picture === 'gone') { return; }
  await fileOf(id).delete({ ignoreNotFound: true });
  await db.runTransaction(async tx => {
    const c = (await tx.get(ref)).data() as Challenge | undefined;
    // Changed since it was read: a late picture was left there, and that write clears it.
    if (!c || c.picture !== held.picture) { return; }
    tx.delete(secretRef(ref));
    tx.update(ref, { picture: 'gone', idea: FieldValue.delete(), wakeAt: FieldValue.delete() });
  });
}

/** Nobody brushed for it in 60 days. Nobody is told. False: a stroke or a yes came since it was listed. */
async function letGo(db: Firestore, id: string, now: number): Promise<boolean> {
  const ref = challengeRef(db, id);
  return db.runTransaction(async tx => {
    const c = (await tx.get(ref)).data() as Challenge | undefined;
    if (!c || c.status === 'ended' || c.picture !== 'ready' || (c.wakeAt?.toMillis() ?? Infinity) > now) { return false; }
    end(tx, db, ref, c, 'none');
    return true;
  });
}

/** What is due: another try for a picture, a painting left alone, or one whose week is over. */
export async function wakePaintings(db: Firestore, now = Date.now()): Promise<void> {
  const due = await db.collection('challenges').where('wakeAt', '<=', Timestamp.fromMillis(now)).get();
  const woken = await Promise.allSettled(due.docs
    .filter(held => (held.data() as Challenge).type === 'painting')
    .map(async held => {
      const c = held.data() as Challenge;
      if (wantsPicture(c)) { await paint(db, held.id, now); return; }
      if (c.status === 'ended' || await letGo(db, held.id, now)) { await clear(db, held.id); }
    }));
  // The next hour tries again. Thrown so that the failure is seen (KAN-671).
  const failed = woken.find(result => result.status === 'rejected') as PromiseRejectedResult | undefined;
  if (failed) { throw failed.reason; }
}

/** What follows a write to a painting: its picture when it is new, and the end of it when it is called off. */
export async function followUp(db: Firestore, id: string, before: Challenge | undefined, after: Challenge | undefined): Promise<void> {
  if (after?.type !== 'painting') { return; }
  if (!before) { await paint(db, id); } else if (isOff(after) && after.picture !== 'gone') { await clear(db, id); }
}

const LIMITS = { secrets: [cloudflarePoiApiKey], timeoutSeconds: 180 };

export const onPaintingChanged = onDocumentWritten(
  { ...LIMITS, document: 'challenges/{challengeId}', retry: true, maxInstances: 10 },
  event => followUp(
    admin.firestore(), event.params.challengeId,
    event.data?.before.data() as Challenge | undefined, event.data?.after.data() as Challenge | undefined,
  ),
);

export const wakeChallenges = onSchedule({ ...LIMITS, schedule: 'every 60 minutes' }, async () => {
  const db = admin.firestore();
  const jobs = await Promise.allSettled([wakeDue(db), wakePaintings(db)]);
  const failed = jobs.find(job => job.status === 'rejected') as PromiseRejectedResult | undefined;
  if (failed) { throw failed.reason; }
});
