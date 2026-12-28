/**
 * strokeFacts.ts — KAN-684: what the phone knows about a brush and the server
 * can't: how far it was from home and from the day's first one. Distances are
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
  fromFirstM?: number;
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

/** Remembers a brush, or forgets an undone one, and says what is known about it. */
export function noteStroke(uid: string, taskId: string, done: boolean): StrokeFacts {
  const others = strokesToday(uid).filter(s => s.id !== taskId);
  const here = done ? getLastSearchCoords() : null;
  const strokes = done ? [...others, { id: taskId, at: Date.now(), ...here }] : others;
  writePrompt(KEY, { uid, date: todayISO(), strokes } satisfies Day);
  if (!here) { return {}; }

  const fromHome = distanceFromHome(here);
  const first = others.find(s => s.lat !== undefined && s.lng !== undefined);
  return {
    ...(fromHome === null ? {} : { fromHomeM: Math.round(fromHome) }),
    ...(first ? { fromFirstM: Math.round(getDistanceMeters(first.lat!, first.lng!, here.lat, here.lng)) } : {}),
  };
}

/** How many of today's strokes were in the last hour, this one included. */
export const strokesThisHour = (uid: string): number =>
  strokesToday(uid).filter(s => Date.now() - s.at <= HOUR_MS).length;
