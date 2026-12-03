/**
 * mallSnapshots.ts — reading a stored shopping-centre snapshot (KAN-237).
 *
 * Nothing creates these any more: the pre-download switch is gone (KAN-520),
 * and a centre's shops now download on their own (venueInventory.ts). A
 * snapshot saved before that is still read until it expires, so proximity.ts
 * can answer from it.
 */

import { getDoc } from '@react-native-firebase/firestore';
import type { MallSnapshot } from '../types';
import { mallSnapshotRef } from './firestore/refs';

/** Read the current snapshot, or null if none is stored. */
export async function getMallSnapshot(uid: string): Promise<MallSnapshot | null> {
  const snap = await getDoc(mallSnapshotRef(uid));
  return (snap.data() as MallSnapshot | undefined) ?? null;
}
