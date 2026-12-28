/** challengeText.ts — KAN-651: what a challenge says about itself, in the list and on its screen. */
import { COPY, getCopyLanguage } from '../constants/copy';
import type { Challenge, ChallengeKind, ChallengeParticipant } from '../types';
import { addLocalDays, dayAndMonth, formatClockTime, localDateISO, todayISO } from './date';

/** A newer app may send a kind this one has no words for (KAN-689). It is left out where the lists are read. */
export const isKnownKind = (c?: { type?: string }) => c?.type === 'goal' || c?.type === 'time';

export function challengeTitle(c: ChallengeKind): string {
  return c.type === 'goal'
    ? COPY.challenges.goalTitle(c.goalCount ?? 0)
    : COPY.challenges.dayTitle(dayAndMonth(c.until ?? todayISO(), getCopyLanguage()));
}

export type Person = [uid: string, person: ChallengeParticipant];

/** The user first, then whoever joined first. Never by count: nobody is ranked. */
export function peopleIn(c: Challenge, uid: string): Person[] {
  const order = ([id, p]: Person) =>
    (id === uid ? -1 : p.status === 'pending' ? Infinity : p.joinedAt?.toMillis?.() ?? 0);
  return Object.entries(c.participants).sort((a, b) =>
    (order(a) === order(b) ? a[1].username.localeCompare(b[1].username) : order(a) - order(b)));
}

export const playingIn = (c: Challenge) => Object.values(c.participants).filter(p => p.status === 'accepted');

/** Counting: started, or past its start with the server's hourly job still to say so. */
export function isRunning(c: Challenge): boolean {
  return c.status === 'active'
    || (c.status === 'waiting' && playingIn(c).length > 1 && (c.startsAt?.toMillis?.() ?? Infinity) <= Date.now());
}

export const isDayOver = (c: Challenge) =>
  c.status !== 'ended' && (c.endsAt?.toMillis?.() ?? Infinity) <= Date.now();

/** One plain line: when it starts, that it waits, or how it ended. Null while it runs. */
export function challengeState(c: Challenge, uid: string): string | null {
  const t = COPY.challenges;
  if (c.status === 'ended') { return resultLine(c, uid); }
  if (isDayOver(c)) { return t.dayOver; }
  if (isRunning(c)) { return null; }
  const startsAt = c.startsAt?.toMillis?.();
  if (startsAt && startsAt > Date.now()) {
    const time = formatClockTime(startsAt);
    const day = localDateISO(new Date(startsAt));
    if (day === todayISO()) { return t.startsToday(time); }
    // 24 hours can end two days on, when the clocks change.
    return day === addLocalDays(todayISO(), 1) ? t.startsTomorrow(time) : t.startsOn(dayAndMonth(day, getCopyLanguage()), time);
  }
  const pending = Object.values(c.participants).filter(p => p.status === 'pending');
  return pending.length === 1 ? t.waitingFor(`@${pending[0].username}`) : t.waiting;
}

function resultLine(c: Challenge, uid: string): string {
  const t = COPY.challenges;
  const top = c.top ?? [];
  const others = t.handles(top.filter(id => id !== uid).map(id => `@${c.participants[id]?.username ?? ''}`));
  const mine = top.includes(uid);
  switch (c.result) {
    case 'won':
      if (c.type === 'goal') { return mine ? t.youWonGoal(c.goalCount ?? 0) : t.wonGoal(others, c.goalCount ?? 0); }
      return mine ? t.youWonDay : t.wonDay(others);
    case 'tie':         return mine ? t.youTied(others) : t.tied(others);
    case 'not_started': return t.notStarted;
    case 'cancelled':   return t.cancelled;
    default:            return t.noWinner;
  }
}

/** "you 6 · @ana 4" */
export const countsLine = (c: Challenge, uid: string) => peopleIn(c, uid)
  .filter(([, p]) => p.status === 'accepted')
  .map(([id, p]) => `${id === uid ? COPY.challenges.you : `@${p.username}`} ${p.completedCount}`)
  .join(' · ');
