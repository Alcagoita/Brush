/**
 * paintingIdea.ts — KAN-685: what a surprise painting is of.
 *
 * Friends only learn it at the end, and everyone in a challenge can read its
 * document, so the idea is in `challenges/{id}/secret/idea`, which only its
 * creator can read (firestore.rules). The words are never written to a log.
 */
import type { DocumentReference, Firestore, Timestamp, Transaction } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { checkWords, cleanWords } from '../../src/utils/paintingWords';
import { takeTurn, type Taken } from './paintingTurns';

/** Their own words, or the id of a ready picture, whose words the app knows (KAN-686). */
export type Idea = { words: string } | { ready: string };

export interface Secret {
  createdBy: string;
  idea: Idea;
  taken: Taken;
  /** When it was asked for, and until when someone is making it. */
  since: Timestamp;
  busyUntil?: number;
}

export const secretRef = (challenge: DocumentReference) => challenge.collection('secret').doc('idea');

/** What was asked for, or a refusal that uses nothing up. */
export function readIdea(data: Record<string, unknown>): Idea {
  if (typeof data.ready === 'string' && data.words === undefined) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(data.ready)) { throw new HttpsError('invalid-argument', 'ready'); }
    return { ready: data.ready };
  }
  if (typeof data.words !== 'string' || data.ready !== undefined) { throw new HttpsError('invalid-argument', 'words'); }
  const answer = checkWords(data.words);
  if (answer !== 'ok') { throw new HttpsError('failed-precondition', 'painting', { painting: answer }); }
  return { words: cleanWords(data.words) };
}

/** Reads now and refuses, or returns the write that takes the turn and keeps the idea. */
export async function planPainting(
  tx: Transaction, db: Firestore, uid: string, challenge: DocumentReference, data: Record<string, unknown>, now = Date.now(),
): Promise<() => void> {
  const idea = readIdea(data);
  const { taken, write } = await takeTurn(tx, db, uid, challenge.id, 'words' in idea, now);
  return () => {
    write();
    tx.set(secretRef(challenge), { createdBy: uid, idea, taken, since: new Date(now) });
  };
}
