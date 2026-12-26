/**
 * challenges.ts — Firestore service for the challenge system (KAN-102/103/104).
 *
 * Collection: challenges/{challengeId}
 *
 * createChallenge   — write challenge doc + notify all participants (KAN-102)
 * subscribeToChallenge  — real-time listener for a single challenge (KAN-103)
 * subscribeToUserChallenges — all challenges a user participates in (KAN-103)
 * updateParticipantStatus   — accept / decline a challenge (KAN-103)
 *
 * Brushes are counted by the server (KAN-649).
 */

import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
} from '@react-native-firebase/firestore';
import type { Challenge, ChallengeParticipant, Person } from '../types';

// ─── Ref helpers ──────────────────────────────────────────────────────────────

export function challengeRef(challengeId: string) {
  return doc(getFirestore(), 'challenges', challengeId);
}

function challengesRef() {
  return collection(getFirestore(), 'challenges');
}

// ─── createChallenge (KAN-102) ────────────────────────────────────────────────

export interface CreateChallengeParams {
  creatorUid:       string;
  creatorUsername:  string;
  type:             'goal' | 'time';
  goalCount?:       number;
  deadline?:        Date;
  participants:     Person[];  // people being challenged (excluding creator)
  message?:         string;
}

/**
 * Creates the challenge document. The invite notification to each
 * non-creator participant is sent server-side by the onChallengeNotifications
 * Cloud Function (KAN-221), triggered off this document's creation.
 *
 * Returns the new challenge ID.
 */
export async function createChallenge(params: CreateChallengeParams): Promise<string> {
  const {
    creatorUid, creatorUsername,
    type, goalCount, deadline, participants, message,
  } = params;

  if (participants.length === 0) {
    throw new Error('CHALLENGE_NO_PARTICIPANTS');
  }

  // Build participants map — creator starts as accepted, others as pending.
  // `displayName` is the username too: versions before 0.26 sort by it.
  const participantsMap: Record<string, ChallengeParticipant> = {
    [creatorUid]: {
      username:       creatorUsername,
      displayName:    creatorUsername,
      status:         'accepted',
      completedCount: 0,
      won:            false,
    },
  };
  for (const p of participants) {
    participantsMap[p.uid] = {
      username:       p.username,
      displayName:    p.username,
      status:         'pending',
      completedCount: 0,
      won:            false,
    };
  }

  const challengeDoc: Omit<Challenge, 'id'> = {
    type,
    ...(type === 'goal' && goalCount !== undefined ? { goalCount } : {}),
    ...(type === 'time' && deadline              ? { deadline: Timestamp.fromDate(deadline) } : {}),
    createdBy:    creatorUid,
    participants: participantsMap,
    status:       'pending',
    createdAt:    serverTimestamp() as unknown as Challenge['createdAt'],
    ...(message ? { message } : {}),
  };

  const ref = await addDoc(challengesRef(), challengeDoc);

  // The pendingNotification invite for each non-creator participant is
  // written server-side by the onChallengeNotifications Cloud Function
  // (KAN-221), triggered off this document's creation — the client no
  // longer writes directly to another user's pendingNotifications mailbox.

  return ref.id;
}

// ─── subscribeToChallenge (KAN-103) ──────────────────────────────────────────

export function subscribeToChallenge(
  challengeId: string,
  onUpdate: (challenge: Challenge) => void,
  onError?: (err: Error) => void,
): () => void {
  return onSnapshot(
    challengeRef(challengeId),
    snap => {
      if (snap.exists()) {
        onUpdate({ id: snap.id, ...snap.data() } as Challenge);
      }
    },
    onError,
  );
}

// ─── subscribeToUserChallenges (KAN-103) ──────────────────────────────────────
//
// Firestore composite index required:
//   challenges: createdBy ASC + createdAt DESC
//   challenges: participants.{uid}.status (array-contains workaround — use createdBy for now)

export function subscribeToUserChallenges(
  uid: string,
  onUpdate: (challenges: Challenge[]) => void,
  onError?: (err: Error) => void,
): () => void {
  // Fetch challenges where the user is the creator (simple query — no composite index).
  // For full participant view, a Cloud Function fan-out or a subcollection is needed.
  // For v1, we show challenges created by or with the user — handled client-side after fetch.
  return onSnapshot(
    query(
      challengesRef(),
      where('createdBy', '==', uid),
      orderBy('createdAt', 'desc'),
    ),
    snap => {
      if (!snap) { return; }
      onUpdate(snap.docs.map(d => ({ id: d.id, ...d.data() } as Challenge)));
    },
    onError,
  );
}

// ─── updateParticipantStatus (KAN-103) ───────────────────────────────────────

export async function updateParticipantStatus(
  challengeId: string,
  uid: string,
  status: 'accepted' | 'declined',
): Promise<void> {
  await updateDoc(challengeRef(challengeId), {
    [`participants.${uid}.status`]: status,
  });
}

/**
 * Called at challenge deadline for time-based challenges.
 * Determines winner by highest completedCount, marks them won, closes challenge.
 */
export async function resolveTimeBasedChallenge(
  challengeId: string,
  challenge: Challenge,
): Promise<void> {
  const entries = Object.entries(challenge.participants);
  if (entries.length === 0) { return; }

  const [winnerUid] = entries.reduce(
    (best, curr) => curr[1].completedCount > best[1].completedCount ? curr : best,
    entries[0],
  );

  const updates: Record<string, unknown> = { status: 'completed' };
  updates[`participants.${winnerUid}.won`] = true;

  await updateDoc(challengeRef(challengeId), updates);

  // The pendingNotification for the winner (challenge_won) and every other
  // participant (challenge_ended) is written server-side by the
  // onChallengeNotifications Cloud Function (KAN-221), triggered off the
  // `won` flag flip above.

}

export { Timestamp, serverTimestamp };
