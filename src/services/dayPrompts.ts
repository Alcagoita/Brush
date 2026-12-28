/**
 * dayPrompts.ts — KAN-532: the little the phone remembers about the two
 * far-from-home prompts (the "around here" row's pacing, the unplanned
 * memories already opened). On the phone only, in SQLite like
 * errandBundles.ts: it works offline and survives restarts. Never throws: a
 * failure reads as "nothing remembered".
 */

import * as SQLite from 'expo-sqlite';
import { reportHandledError } from './crashlytics';

const DB_NAME = 'day_prompts.db';
let db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    const opened = SQLite.openDatabaseSync(DB_NAME);
    try {
      opened.execSync('CREATE TABLE IF NOT EXISTS prompts (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)');
    } catch (err) {
      // Not kept: the next call opens and tries again.
      try { opened.closeSync(); } catch { /* already unusable */ }
      throw err;
    }
    db = opened;
  }
  return db;
}

export function readPrompt<T>(key: string, fallback: T): T {
  try {
    const row = getDb().getFirstSync<{ value: string }>('SELECT value FROM prompts WHERE key = ?', [key]);
    return row ? (JSON.parse(row.value) as T) : fallback;
  } catch (err) {
    reportHandledError('[dayPrompts] read failed', err);
    return fallback;
  }
}

export function writePrompt(key: string, value: unknown): void {
  try {
    getDb().runSync('INSERT OR REPLACE INTO prompts (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
  } catch (err) {
    reportHandledError('[dayPrompts] write failed', err);
  }
}

export function __resetDayPromptsForTests(): void {
  db = null;
}
