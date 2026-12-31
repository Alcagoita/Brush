/**
 * seenPlaces.ts — KAN-708: what the user marked as seen on a task that stays
 * open for a whole walk. On the phone only, in SQLite like dayPrompts.ts, by
 * task: it works offline and survives restarts. It decides what Nearby shows
 * next for that task and nothing else: never a ranking, never a favourite.
 *
 * Never throws: a mark that could not be written still holds until the app closes.
 */

import * as SQLite from 'expo-sqlite';
import { forgetTaskAlerts } from './toldAlerts';
import { samePlace } from '../utils/samePlace';
import { reportHandledError } from './crashlytics';

export interface SeenPlace {
  /** The mark's own id: what a shared task's copy is saved by. */
  id: string;
  placeId: string;
  /** As the place was served: what it is matched by. */
  name: string;
  /** As the user read it (services/poiName.ts). */
  shown: string;
  lat: number;
  lng: number;
  /** When it was marked, in epoch milliseconds. */
  at: number;
}

export type MarkedPlace = Pick<SeenPlace, 'placeId' | 'name' | 'lat' | 'lng'>;

const DB_NAME = 'seen_places.db';
let db: SQLite.SQLiteDatabase | null = null;
/** Every mark, by task. Read once: matching runs on each render of Today. */
let marks: Map<string, SeenPlace[]> | null = null;

/** KAN-605 — a temporary place from Google is never written down: its mark holds until the app closes. */
export const isTemporaryPlace = (placeId: string) => placeId.startsWith('google:');

function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    const opened = SQLite.openDatabaseSync(DB_NAME);
    try {
      opened.execSync(`CREATE TABLE IF NOT EXISTS seen (
        id TEXT PRIMARY KEY NOT NULL, task_id TEXT NOT NULL, place_id TEXT NOT NULL,
        name TEXT NOT NULL, shown TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, at INTEGER NOT NULL)`);
    } catch (err) {
      // Not kept: the next call opens and tries again.
      try { opened.closeSync(); } catch { /* already unusable */ }
      throw err;
    }
    db = opened;
  }
  return db;
}

function all(): Map<string, SeenPlace[]> {
  if (marks) { return marks; }
  const read = new Map<string, SeenPlace[]>();
  try {
    const rows = getDb().getAllSync<Omit<SeenPlace, 'placeId'> & { task_id: string; place_id: string }>('SELECT * FROM seen ORDER BY at, rowid');
    for (const { task_id: taskId, place_id: placeId, id, name, shown, lat, lng, at } of rows) {
      read.set(taskId, [...(read.get(taskId) ?? []), { id, placeId, name, shown, lat, lng, at }]);
    }
  } catch (err) {
    // Not kept either: marks read as gone would show every place again until the next opening.
    reportHandledError('[seenPlaces] read failed', err);
    return read;
  }
  marks = read;
  return read;
}

function write(what: string, sql: string, params: SQLite.SQLiteBindValue[]): void {
  try {
    getDb().runSync(sql, params);
  } catch (err) {
    reportHandledError(`[seenPlaces] ${what} failed`, err);
  }
}

/** Changed before the disk could be read once: from here on, memory is what holds. */
function change(taskId: string, next: SeenPlace[]): void {
  const now = all();
  if (next.length > 0) { now.set(taskId, next); } else { now.delete(taskId); }
  marks = now;
}

/** In the order they were marked. */
export const seenPlaces = (taskId: string): readonly SeenPlace[] => all().get(taskId) ?? [];

export const isSeen = (taskId: string, place: MarkedPlace): boolean =>
  seenPlaces(taskId).some(seen => samePlace(seen, place));

/** Saves a mark, or one just taken back. */
export function keepSeen(taskId: string, seen: SeenPlace): void {
  const others = seenPlaces(taskId).filter(other => other.id !== seen.id);
  change(taskId, [...others, seen].sort((a, b) => a.at - b.at));
  if (isTemporaryPlace(seen.placeId)) { return; }
  write('mark', 'INSERT OR REPLACE INTO seen (id, task_id, place_id, name, shown, lat, lng, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [seen.id, taskId, seen.placeId, seen.name, seen.shown, seen.lat, seen.lng, seen.at]);
}

/** Null when it was marked already: nothing is counted twice. */
export function addSeen(taskId: string, { placeId, name, lat, lng }: MarkedPlace, shown: string): SeenPlace | null {
  if (isSeen(taskId, { placeId, name, lat, lng })) { return null; }
  const at = Date.now();
  const seen = { id: `s${at.toString(36)}${Math.random().toString(36).slice(2, 8)}`, placeId, name, shown, lat, lng, at };
  keepSeen(taskId, seen);
  return seen;
}

export function dropSeen(taskId: string, id: string): void {
  change(taskId, seenPlaces(taskId).filter(seen => seen.id !== id));
  write('unmark', 'DELETE FROM seen WHERE id = ?', [id]);
}

/** The task is gone, and its marks with it. */
export function forgetSeen(uid: string, taskId: string): void {
  forgetTaskAlerts(uid, taskId);
  if (seenPlaces(taskId).length === 0) { return; }
  change(taskId, []);
  write('forget', 'DELETE FROM seen WHERE task_id = ?', [taskId]);
}

export function __resetSeenPlacesForTests(): void {
  db = null;
  marks = null;
}
