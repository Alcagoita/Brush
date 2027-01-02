/**
 * onChallengeNotifications — KAN-221 / KAN-651: what everyone is told when a
 * challenge starts and when it ends, and what the end earns.
 *
 * A job of its own because a brush can end a challenge, and that transaction has
 * enough to read already. `told` is set with the notices, so a second run gives
 * nothing twice.
 */
import * as admin from 'firebase-admin';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import type { Challenge } from './challenges';
import { secretRef, type Secret } from './paintingIdea';
import { prepareChallengeNotice, type ChallengeNoticeKind } from './friendNotices';
import { awardOnce } from './rewards';

type Outcome = { kind: ChallengeNoticeKind; names: string[] } | null;

/** With one friend, the one who made it hears who said yes. The yes itself is no news to its sender. */
export function startFor(c: Challenge, uid: string): Outcome {
  if (uid === c.startedBy || c.participants[uid]?.status !== 'accepted') { return null; }
  // A painting has no race to announce: only its creator hears, also when two said yes at once (KAN-685).
  if (c.type === 'painting' && uid !== c.createdBy) { return null; }
  return (c.counting.length === 2 || c.type === 'painting') && c.startedBy
    ? { kind: 'challenge_joined', names: [c.participants[c.startedBy]?.username ?? ''] }
    : { kind: 'challenge_started', names: [] };
}

/** What each person still in it is told. Whoever cancelled it knows. */
export function outcomeFor(c: Challenge, uid: string): Outcome {
  // Left alone for 60 days: it goes without a word.
  if (c.type === 'painting' && c.result === 'none') { return null; }
  const top = c.top ?? [];
  const names = top.filter(other => other !== uid).map(other => c.participants[other]?.username ?? '');
  switch (c.result) {
    case 'won':         return { kind: top.includes(uid) ? 'challenge_won' : 'challenge_lost', names };
    case 'tie':         return { kind: top.includes(uid) ? 'challenge_tied' : 'challenge_tie', names };
    case 'cancelled':   return uid === c.createdBy
      ? null
      : { kind: 'challenge_cancelled', names: [c.participants[c.createdBy]?.username ?? ''] };
    case 'finished':    return { kind: 'challenge_finished', names };
    case 'no_picture':  return { kind: 'challenge_no_picture', names };
    case 'not_started': return { kind: 'challenge_not_started', names };
    default:            return { kind: 'challenge_no_winner', names };
  }
}

const toTell = (c: Challenge) =>
  // A painting is finished for people once they can see it.
  (c.status === 'ended' && c.told !== 'end' && !(c.result === 'finished' && c.picture === 'making')) || (c.status === 'active' && !c.told);

export async function tellEveryone(id: string, db: admin.firestore.Firestore = admin.firestore()): Promise<void> {
  await db.runTransaction(async tx => {
    const held = await tx.get(db.collection('challenges').doc(id));
    const c = held.data() as Challenge | undefined;
    if (!c || !toTell(c)) { return; }
    const ended = c.status === 'ended';
    // Everyone may know now what it was (KAN-685).
    const idea = c.result === 'finished' ? ((await tx.get(secretRef(held.ref))).data() as Secret | undefined)?.idea : undefined;
    const earned = await Promise.all((c.top ?? []).map(uid => tx.get(db.doc(`users/${uid}`))));
    const tells = await Promise.all(c.members.map(async uid => {
      const outcome = ended ? outcomeFor(c, uid) : startFor(c, uid);
      return outcome
        ? prepareChallengeNotice(db, uid, outcome.kind, `challenge_${ended ? 'ended' : 'started'}_${id}`, id, c, outcome.names)
        : () => {};
    }));
    tx.update(held.ref, { told: ended ? 'end' : 'start', ...(idea ? { idea } : {}) });
    earned.forEach(user => awardOnce(tx, db, user, c.result === 'tie' ? 'challenge_tie' : 'challenge_winner'));
    tells.forEach(tell => tell(tx));
  });
}

export const onChallengeNotifications = onDocumentWritten(
  { document: 'challenges/{challengeId}', retry: true },
  async event => {
    const after = event.data?.after.data() as Challenge | undefined;
    if (after && toTell(after)) { await tellEveryone(event.params.challengeId); }
  },
);
