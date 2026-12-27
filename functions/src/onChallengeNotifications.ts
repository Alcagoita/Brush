/**
 * onChallengeNotifications — KAN-221 / KAN-651: what everyone is told, and what
 * is earned, when a challenge ends.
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

/** What each person still in it is told. Whoever cancelled it knows. */
export function outcomeFor(c: Challenge, uid: string): { kind: ChallengeNoticeKind; names: string[] } | null {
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

export async function tellOutcome(id: string, db: admin.firestore.Firestore = admin.firestore()): Promise<void> {
  await db.runTransaction(async tx => {
    const held = await tx.get(db.collection('challenges').doc(id));
    const c = held.data() as Challenge | undefined;
    if (!c || c.status !== 'ended' || c.told) { return; }
    const earned = await Promise.all((c.top ?? []).map(uid => tx.get(db.doc(`users/${uid}`))));
    const tells = await Promise.all(c.members.map(async uid => {
      const outcome = outcomeFor(c, uid);
      return outcome
        ? prepareChallengeNotice(db, uid, outcome.kind, `challenge_ended_${id}`, id, c, outcome.names)
        : () => {};
    }));
    tx.update(held.ref, { told: true });
    earned.forEach(user => awardOnce(tx, db, user, c.result === 'tie' ? 'challenge_tie' : 'challenge_winner'));
    tells.forEach(tell => tell(tx));
  });
}

export const onChallengeNotifications = onDocumentWritten(
  { document: 'challenges/{challengeId}', retry: true },
  async event => {
    const after = event.data?.after.data() as Challenge | undefined;
    if (after?.status === 'ended' && !after.told) { await tellOutcome(event.params.challengeId); }
  },
);
