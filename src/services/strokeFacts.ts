/**
 * strokeFacts.ts — KAN-684: what the phone knows about a brush and the server
 * can't: how far it was from home and from the day's other ones. Distances are
 * straight lines from the last settled search, so always "about". Where the
 * user was stays on the phone; only the metres are saved with the task.
 */

import { distanceFromHome } from './home';
import { getDistanceMeters } from './maps';
import { getLastSearchCoords } from './proximity';
import { readPrompt, writePrompt } from './dayPrompts';
import { todayISO } from '../utils/date';

export interface StrokeFacts {
  fromHomeM?: number;
  /** From the day's first brush, when that one's place is known. */
  fromFirstM?: number;
  /** From the farthest of the day's other brushes. */
  apartM?: number;
}

interface Stroke { id: string; at: number; lat?: number; lng?: number }
interface Day { uid: string; date: string; strokes: Stroke[] }

const KEY = 'strokes_today';
const HOUR_MS = 60 * 60 * 1000;

/** Today's strokes, oldest first. Yesterday's, and another account's, are gone. */
function strokesToday(uid: string): Stroke[] {
  const held = readPrompt<Day | null>(KEY, null);
  return held?.uid === uid && held.date === todayISO() ? held.strokes : [];
}

function save(uid: string, strokes: Stroke[]): void {
  writePrompt(KEY, { uid, date: todayISO(), strokes } satisfies Day);
}

/**
 * Remembers a brush, or forgets an undone one, and says what is known about it.
 * `putBack` is for a save that failed: it does nothing once the same task was
 * brushed or undone again.
 */
export function noteStroke(uid: string, taskId: string, done: boolean): { facts: StrokeFacts; putBack: () => void } {
  const date = todayISO();
  const before = strokesToday(uid);
  const replaced = before.find(s => s.id === taskId);
  const others = before.filter(s => s.id !== taskId);
  const here = done ? getLastSearchCoords() : null;
  const noted: Stroke | undefined = done ? { id: taskId, at: Date.now(), ...here } : undefined;
  save(uid, noted ? [...others, noted] : others);

  const putBack = () => {
    const now = strokesToday(uid);
    if (todayISO() !== date || now.find(s => s.id === taskId)?.at !== noted?.at) { return; }
    save(uid, [...now.filter(s => s.id !== taskId), ...(replaced ? [replaced] : [])].sort((a, b) => a.at - b.at));
  };
  return { facts: here ? factsAt(here, others) : {}, putBack };
}

function factsAt(here: { lat: number; lng: number }, others: Stroke[]): StrokeFacts {
  const fromHome = distanceFromHome(here);
  const away = others.map(s =>
    s.lat === undefined || s.lng === undefined ? undefined : Math.round(getDistanceMeters(s.lat, s.lng, here.lat, here.lng)));
  const known = away.filter(metres => metres !== undefined);
  return {
    ...(fromHome === null ? {} : { fromHomeM: Math.round(fromHome) }),
    ...(away[0] === undefined ? {} : { fromFirstM: away[0] }),
    ...(known.length === 0 ? {} : { apartM: Math.max(...known) }),
  };
}

/** Still brushed as far as this phone knows. */
export const isStrokeNoted = (uid: string, taskId: string): boolean =>
  strokesToday(uid).some(s => s.id === taskId);

/** How many of today's strokes were in the last hour, this one included. */
export const strokesThisHour = (uid: string): number =>
  strokesToday(uid).filter(s => Date.now() - s.at <= HOUR_MS).length;
