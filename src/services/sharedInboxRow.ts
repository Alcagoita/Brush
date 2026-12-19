/**
 * sharedInboxRow.ts — KAN-505: the friend row in Today's quiet-row slot.
 * Pure: shared to-dos in, the row's two lines out. The inbox owns accept and
 * decline; this row is only a door to it.
 */

import { COPY } from '../constants/copy';
import type { SharedTask } from '../types';

export interface SharedInboxRow {
  title: string;
  subtitle: string;
}

/** The name the inbox shows for a sender: the @handle, else the display name. */
export function senderLabel(shared: SharedTask): string {
  return shared.sentByUsername ? `@${shared.sentByUsername}` : shared.sentByName;
}

function sentAtMs(shared: SharedTask): number {
  return shared.sentAt?.toMillis?.() ?? 0;
}

export function sharedInboxRow(inbox: SharedTask[]): SharedInboxRow | null {
  const waiting = inbox.filter(shared => shared.status === 'pending');
  if (waiting.length === 0) { return null; }
  const newest = waiting.reduce((a, b) => (sentAtMs(b) > sentAtMs(a) ? b : a));
  if (waiting.length === 1) {
    return { title: COPY.share.activityFeedReceived(senderLabel(newest)), subtitle: newest.title };
  }
  const oneSender = waiting.every(shared => shared.sentBy === newest.sentBy);
  return {
    title: COPY.today.sharedWaitingMany(waiting.length),
    subtitle: oneSender ? senderLabel(newest) : COPY.today.sharedFromAndOthers(senderLabel(newest)),
  };
}
