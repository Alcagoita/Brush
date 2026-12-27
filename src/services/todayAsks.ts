/**
 * todayAsks.ts — KAN-678: Today's one-time questions (location, home,
 * notifications) come one a day. Once the user has answered one, the others
 * wait for another day. Location never waits: without it nothing works.
 */

import { readPrompt, writePrompt } from './dayPrompts';
import { todayISO } from '../utils/date';

export type TodayAsk = 'location' | 'home' | 'notifications';

interface Answered { kind: TodayAsk; day: string }

const keyFor = (uid: string) => `todayAskAnswered:${uid}`;
// Asked on every render of Today, so SQLite is read once per user.
const last = new Map<string, Answered | null>();

/** The user tapped `kind`, or closed it. */
export function noteAskAnswered(uid: string | undefined, kind: TodayAsk): void {
  if (!uid) { return; }
  const answered = { kind, day: todayISO() };
  last.set(uid, answered);
  writePrompt(keyFor(uid), answered);
}

/** Another question was already answered today. */
export function askMustWait(uid: string | undefined, kind: TodayAsk, today: string): boolean {
  if (!uid) { return false; }
  if (!last.has(uid)) { last.set(uid, readPrompt<Answered | null>(keyFor(uid), null)); }
  const answered = last.get(uid);
  return answered != null && answered.day === today && answered.kind !== kind;
}

export function __resetTodayAsksForTests(): void {
  last.clear();
}
