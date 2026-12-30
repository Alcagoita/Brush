/**
 * achievementSync.ts — KAN-649: shows the user what the server says they earned.
 *
 * The server counts every brush; the app never asks it to. This compares the
 * server's achievements with the ones this phone has already shown, and shows
 * the rest. It runs on start, on return to the screen and when the server's
 * message arrives, so whatever one of them misses the next one finds.
 */

import * as SQLite from 'expo-sqlite';
import notifee, { AndroidImportance, AndroidStyle, AuthorizationStatus } from '@notifee/react-native';
import { authService } from './firebase';
import { getAchievementsFromServer } from './firestore/points';
import { buildAchievementCatalogue } from '../components/AchievementTile';
import { COPY } from '../constants/copy';
import { reportHandledError } from './crashlytics';

/** How many times each achievement was earned, as last shown on this phone. */
type Shown = Record<string, number>;

const CHANNEL_ID = 'achievements';

let db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    const database = SQLite.openDatabaseSync('achievements.db');
    database.execSync('CREATE TABLE IF NOT EXISTS shown (uid TEXT PRIMARY KEY, json TEXT NOT NULL);');
    db = database;
  }
  return db;
}

function loadShown(uid: string): Shown | null {
  const row = getDb().getFirstSync<{ json: string }>('SELECT json FROM shown WHERE uid = ?', [uid]);
  return row ? JSON.parse(row.json) : null;
}

function saveShown(uid: string, shown: Shown): void {
  getDb().runSync(
    'INSERT INTO shown (uid, json) VALUES (?, ?) ON CONFLICT(uid) DO UPDATE SET json = excluded.json',
    [uid, JSON.stringify(shown)],
  );
}

/** Says what the user did, not only the achievement's name (KAN-684, owner). */
async function show(achievementId: string, label: string, line: string): Promise<void> {
  const body = COPY.achievements.newNotificationBody(label, line);
  await notifee.displayNotification({
    id:    `achievement_${achievementId}`,
    title: COPY.achievements.newNotificationTitle,
    body,
    data:  { screen: 'Achievements', achievementId },
    // Longer than one line: Android cuts it short without this.
    android: { channelId: CHANNEL_ID, pressAction: { id: 'default' }, style: { type: AndroidStyle.BIGTEXT, text: body } },
  });
}

/** A queued or slow comparison must not speak after sign-out or an account switch. */
const isSignedIn = (uid: string) => authService.currentUser?.uid === uid;

async function run(uid: string): Promise<void> {
  if (!isSignedIn(uid)) { return; }
  const held = await getAchievementsFromServer(uid);
  const shown = loadShown(uid);
  // Only those the Achievements screen lists: the retired ones have no tile.
  const earned = buildAchievementCatalogue()
    .map(({ type, label, line }) => ({ type, label, line, times: held[type as keyof typeof held]?.earnCount ?? 0 }));

  // A new phone or a reinstall: what was earned before is not news.
  if (!shown) {
    saveShown(uid, Object.fromEntries(earned.map(a => [a.type, a.times])));
    return;
  }

  // With notifications off nothing is seen, so it stays unshown until they are on.
  const { authorizationStatus } = await notifee.getNotificationSettings();
  if (authorizationStatus === AuthorizationStatus.DENIED) { return; }

  const pending = earned.filter(({ type, times }) => times > (shown[type] ?? 0));
  if (!pending.length || !isSignedIn(uid)) { return; }
  await notifee.createChannel({
    id:         CHANNEL_ID,
    name:       COPY.achievements.screenTitle,
    importance: AndroidImportance.HIGH,
  });

  // The account can change while Android opens the channel, or between notices.
  for (const { type, label, line, times } of pending) {
    if (!isSignedIn(uid)) { return; }
    await show(type, label, line);
    // Saved only once shown, so a failure is tried again next time.
    shown[type] = times;
    saveShown(uid, shown);
  }
}

let last: Promise<void> = Promise.resolve();

/** One at a time, so two callers never show the same one twice. Never throws. */
export function syncAchievements(uid: string): Promise<void> {
  last = last
    .then(() => run(uid))
    // Offline is the usual reason: the next start or return compares again.
    .catch(err => reportHandledError('[achievementSync] not compared this time', err));
  return last;
}
