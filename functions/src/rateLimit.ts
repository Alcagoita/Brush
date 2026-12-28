import { HttpsError } from 'firebase-functions/v2/https';
import { getFirestore } from 'firebase-admin/firestore';

export interface RateLimit {
  collection: string;
  max: number;
  windowMs: number;
}

/** Counts one call for this account and refuses it once the window is full. */
export async function enforceUserRateLimit(uid: string, action: string, limit: RateLimit): Promise<void> {
  const db = getFirestore();
  const ref = db.collection(limit.collection).doc(`${uid}:${action}`);
  const now = Date.now();

  await db.runTransaction(async tx => {
    const held = (await tx.get(ref)).data() as { windowStartedAt: number; requestCount: number } | undefined;
    const open = held != null && now - held.windowStartedAt < limit.windowMs;
    if (open && held.requestCount >= limit.max) {
      throw new HttpsError('resource-exhausted', 'Too many requests. Please try again soon.');
    }
    tx.set(ref, {
      windowStartedAt: open ? held.windowStartedAt : now,
      requestCount: open ? held.requestCount + 1 : 1,
      updatedAt: new Date(),
    });
  });
}
