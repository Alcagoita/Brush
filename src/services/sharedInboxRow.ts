/**
 * sharedInboxRow.ts — KAN-505: the friend row in Today's quiet-row slot.
 * Pure: what friends sent in, the row's two lines out. Notifications owns accept
 * and decline; this row is only a door to it. Invites light the bell and have no
 * row (KAN-650).
 */

import { COPY } from '../constants/copy';
import type { FriendRequest, TaskRequest } from '../types';

export interface SharedInboxRow {
  title: string;
  subtitle: string;
}

const sentAtMs = (request: TaskRequest): number => request.createdAt?.toMillis?.() ?? 0;

export function sharedInboxRow(requests: FriendRequest[]): SharedInboxRow | null {
  const waiting = requests.filter((r): r is TaskRequest => r.type === 'task');
  if (waiting.length === 0) { return null; }
  const newest = waiting.reduce((a, b) => (sentAtMs(b) > sentAtMs(a) ? b : a));
  const sender = `@${newest.username}`;
  if (waiting.length === 1) {
    return { title: COPY.share.activityFeedReceived(sender), subtitle: newest.task.title };
  }
  const oneSender = waiting.every(request => request.from === newest.from);
  return {
    title: COPY.today.sharedWaitingMany(waiting.length),
    subtitle: oneSender ? sender : COPY.today.sharedFromAndOthers(sender),
  };
}
