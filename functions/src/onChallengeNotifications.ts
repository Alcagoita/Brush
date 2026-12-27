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
import { prepareChallengeNotice, type ChallengeNoticeKind } from './friendNotices';
import { awardOnce } from './rewards';

type Outcome = { kind: ChallengeNoticeKind; names: string[] } | null;

/** With one friend, the one who made it hears who said yes. The yes itself is no news to its sender. */
export function startFor(c: Challenge, uid: string): Outcome {
  if (uid === c.startedBy || c.participants[uid]?.status !== 'accepted') { return null; }
  return c.counting.length === 2 && c.startedBy
    ? { kind: 'challenge_joined', names: [c.participants[c.startedBy]?.username ?? ''] }
    : { kind: 'challenge_started', names: [] };
}

/** What each person still in it is told. Whoever cancelled it knows. */
export function outcomeFor(c: Challenge, uid: string): Outcome {
  const top = c.top ?? [];
  const names = top.filter(other => other !== uid).map(other => c.participants[other]?.username ?? '');
  switch (c.result) {
    case 'won':         return { kind: top.includes(uid) ? 'challenge_won' : 'challenge_lost', names };
    case 'tie':         return { kind: top.includes(uid) ? 'challenge_tied' : 'challenge_tie', names };
    case 'cancelled':   return uid === c.createdBy
      ? null
      : { kind: 'challenge_cancelled', names: [c.participants[c.createdBy]?.username ?? ''] };
    case 'not_started': return { kind: 'challenge_not_started', names };
    default:            return { kind: 'challenge_no_winner', names };
  }
}

const toTell = (c: Challenge) =>
  (c.status === 'ended' && c.told !== 'end') || (c.status === 'active' && !c.told);

export async function tellEveryone(id: string, db: admin.firestore.Firestore = admin.firestore()): Promise<void> {
  await db.runTransaction(async tx => {
    const held = await tx.get(db.collection('challenges').doc(id));
    const c = held.data() as Challenge | undefined;
    if (!c || !toTell(c)) { return; }
    const ended = c.status === 'ended';
    const earned = await Promise.all((c.top ?? []).map(uid => tx.get(db.doc(`users/${uid}`))));
    const tells = await Promise.all(c.members.map(async uid => {
      const outcome = ended ? outcomeFor(c, uid) : startFor(c, uid);
      return outcome
        ? prepareChallengeNotice(db, uid, outcome.kind, `challenge_${ended ? 'ended' : 'started'}_${id}`, id, c, outcome.names)
        : () => {};
    }));
    tx.update(held.ref, { told: ended ? 'end' : 'start' });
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
