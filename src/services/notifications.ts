/**
 * notifications.ts — Scheduled local notification helpers (Track B, Sprint 8).
 *
 * Each notification type owns:
 *   - A stable notification ID  (used to cancel / replace)
 *   - An Android channel ID
 *   - A schedule/cancel function pair
 *
 * All scheduling uses @notifee/react-native TriggerType.TIMESTAMP.
 * iOS doesn't use channels but Notifee handles that transparently.
 */

import { useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';
import notifee, {
  AndroidImportance,
  AndroidVisibility,
  AuthorizationStatus,
  TriggerType,
} from '@notifee/react-native';
import type { TimestampTrigger } from '@notifee/react-native';
import { COPY } from '../constants/copy';
import { morningFireAt } from './dayBefore';
import { readPrompt, writePrompt } from './dayPrompts';
import { HIGH_ACCURACY_ACTION_OFF, HIGH_ACCURACY_CATEGORY } from './highAccuracyNotification';

// ─── Channel IDs ──────────────────────────────────────────────────────────────

export const CHANNEL_EOD         = 'eod-checkin';
export const CHANNEL_DATED_TASK  = 'dated-task-handoff';

// ─── Notification IDs ─────────────────────────────────────────────────────────

const NOTIF_ID_EOD    = 'eod-checkin';

// ─── KAN-303: retire the cut notification types ───────────────────────────────
// Streak-at-risk and weekly-recap were scheduled TRIGGER notifications, so a
// user who had them enabled has one sitting pending on-device. Cancel them once
// on next launch (see App.tsx) so nothing keeps firing after their channels
// were removed. The achievement nudge and the 7-day lapse push were never
// scheduled triggers — one is an immediate display, the other a server-side FCM
// send — so there is nothing on-device to cancel for those.
const RETIRED_NOTIF_IDS = ['streak-at-risk', 'weekly-recap'];

export async function cancelRetiredNotifications(): Promise<void> {
  await Promise.all(RETIRED_NOTIF_IDS.map(id => notifee.cancelNotification(id)));
  // KAN-648 — the "did you brush it away?" question is gone, and its channel.
  if (Platform.OS === 'android') {
    // Deleting a channel also removes what it shows: a question still in the
    // shade keeps its button, and the channel goes on a later start.
    const shown = await notifee.getDisplayedNotifications();
    if (!shown.some(n => n.notification.android?.channelId === 'exit-prompt')) {
      await notifee.deleteChannel('exit-prompt');
    }
  }
}

// ─── Channel creation (idempotent) ────────────────────────────────────────────

export async function createEodChannel(): Promise<void> {
  await notifee.createChannel({
    id:          CHANNEL_EOD,
    name:        'End-of-day check-in',
    importance:  AndroidImportance.DEFAULT,
    vibration:   false,
    visibility:  AndroidVisibility.PUBLIC,
  });
}

// ─── Daily check-in (KAN-120 / KAN-303) ───────────────────────────────────────

/**
 * Schedule (or re-schedule) the daily check-in.
 *
 * KAN-303: this is the morning "Daily" channel — intention, not a verdict. It
 * carries no count of unfinished tasks (that read as a tally / guilt), just the
 * app's own question. It fires at the user-set `time` (default morning) whether
 * or not anything is outstanding.
 *
 * Cancels any existing check-in first so repeated calls are idempotent. Silent
 * no-op when `enabled` is false. If the configured time has already passed
 * today, rolls forward to tomorrow.
 */
export async function scheduleEodReminder(options: {
  enabled: boolean;
  time:    string;   // "HH:MM"
}): Promise<void> {
  const { enabled, time } = options;

  // Reject a malformed time up front — an invalid "HH:MM" would otherwise
  // produce a NaN timestamp and a broken trigger. No cancel, no schedule.
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { return; }

  // Always cancel first so stale notifications are cleared.
  await cancelEodReminder();

  if (!enabled) { return; }

  const [hours, minutes] = time.split(':').map(Number);
  const fireAt = new Date();
  fireAt.setHours(hours, minutes, 0, 0);

  // If the time has already passed today, roll forward to tomorrow so the
  // user still gets the reminder (e.g. they change preferences after the time).
  if (fireAt.getTime() <= Date.now()) {
    fireAt.setDate(fireAt.getDate() + 1);
  }

  await createEodChannel();

  const trigger: TimestampTrigger = {
    type:      TriggerType.TIMESTAMP,
    timestamp: fireAt.getTime(),
  };

  await notifee.createTriggerNotification(
    {
      id:    NOTIF_ID_EOD,
      title: COPY.dailyCheckin.title,
      body:  COPY.dailyCheckin.body,
      android: {
        channelId:   CHANNEL_EOD,
        importance:  AndroidImportance.DEFAULT,
        pressAction: { id: 'default', launchActivity: 'default' },
        visibility:  AndroidVisibility.PUBLIC,
        smallIcon:   'ic_notification',
      },
      // `screen: Today` is read by the foreground/background notification
      // handler in App.tsx to route the user on tap.
      data: { screen: 'Today' },
    },
    trigger,
  );
}

/** Cancel any pending EOD check-in notification. */
export async function cancelEodReminder(): Promise<void> {
  await notifee.cancelNotification(NOTIF_ID_EOD);
}

// ─── Notification actions ─────────────────────────────────────────────────────

/**
 * "Already done" on a repeat nearby alert (KAN-648). The id is the retired exit
 * prompt's, so a question still in the shade after an update keeps working.
 */
export const ACTION_MARK_DONE = 'exit_mark_done';
/** KAN-708 — "Seen it" on the alert of a place to visit. The task stays open. */
export const ACTION_SEEN_IT = 'landmark_seen';
export const CATEGORY_SEEN_IT = 'nearby_seen';
export const DATED_TASK_ACTION_FORGET = 'dated_task_forget';
export const DATED_TASK_ACTION_TOMORROW = 'dated_task_tomorrow';

export interface DatedTaskHandoffTask {
  id: string;
  title: string;
}

function datedTaskHandoffNotifId(date: string): string {
  return `dated-task-handoff-${date}`;
}

/** Cancel the one end-of-day handoff notification for a local calendar day. */
export async function cancelDatedTaskHandoff(date: string): Promise<void> {
  await notifee.cancelNotification(datedTaskHandoffNotifId(date));
}

/**
 * Schedules one local 20:00 handoff per selected date. Replacing the stable
 * date-based id means adding, editing, or deleting a task cannot create a
 * second notification. A single task offers unambiguous actions; several open
 * the in-app selector on tap instead.
 */
export async function scheduleDatedTaskHandoff(options: {
  uid: string;
  date: string;
  tasks: DatedTaskHandoffTask[];
}): Promise<void> {
  const { uid, date, tasks } = options;
  await cancelDatedTaskHandoff(date);
  if (tasks.length === 0) { return; }

  const [year, month, day] = date.split('-').map(Number);
  const fireAt = new Date(year, month - 1, day, 20, 0, 0, 0);
  if (fireAt.getTime() <= Date.now()) { return; }

  await notifee.createChannel({
    id:         CHANNEL_DATED_TASK,
    name:       'Dated task handoffs',
    importance: AndroidImportance.DEFAULT,
    vibration:  false,
    visibility: AndroidVisibility.PUBLIC,
  });

  const singleTask = tasks.length === 1 ? tasks[0] : null;
  const data = {
    screen: singleTask ? 'Today' : 'EndOfDayHandoff',
    uid,
    scheduledDate: date,
    taskIds: JSON.stringify(tasks.map(task => task.id)),
  };
  const trigger: TimestampTrigger = { type: TriggerType.TIMESTAMP, timestamp: fireAt.getTime() };

  await notifee.createTriggerNotification({
    id:    datedTaskHandoffNotifId(date),
    title: COPY.datedTaskHandoff.title,
    body:  singleTask
      ? COPY.datedTaskHandoff.body(singleTask.title)
      : COPY.datedTaskHandoff.multipleBody,
    android: {
      channelId:   CHANNEL_DATED_TASK,
      importance:  AndroidImportance.DEFAULT,
      pressAction: { id: 'default', launchActivity: 'default' },
      visibility:  AndroidVisibility.PUBLIC,
      smallIcon:   'ic_notification',
      ...(singleTask ? {
        actions: [
          { title: COPY.datedTaskHandoff.forget, pressAction: { id: DATED_TASK_ACTION_FORGET } },
          { title: COPY.datedTaskHandoff.tomorrow, pressAction: { id: DATED_TASK_ACTION_TOMORROW } },
        ],
      } : {}),
    },
    ios: singleTask ? { categoryId: 'dated_task_handoff_single' } : undefined,
    data,
  }, trigger);
}

/**
 * Register the iOS notification categories. Called once at app startup;
 * idempotent. One call registers every category: a second would replace these.
 */
export async function registerNotificationCategories(): Promise<void> {
  await notifee.setNotificationCategories([
    {
      id: 'nearby_repeat',
      actions: [{ id: ACTION_MARK_DONE, title: COPY.notification.alreadyDone }],
    },
    {
      id: CATEGORY_SEEN_IT,
      actions: [{ id: ACTION_SEEN_IT, title: COPY.asYouGo.seenIt }],
    },
    {
      id: HIGH_ACCURACY_CATEGORY,
      actions: [{ id: HIGH_ACCURACY_ACTION_OFF, title: COPY.highAccuracy.turnOff }],
    },
    {
      id: 'dated_task_handoff_single',
      actions: [
        { id: DATED_TASK_ACTION_FORGET, title: COPY.datedTaskHandoff.forget },
        { id: DATED_TASK_ACTION_TOMORROW, title: COPY.datedTaskHandoff.tomorrow },
      ],
    },
  ]);
}

// ─── KAN-280: user-set task time reminder ─────────────────────────────────────

export const CHANNEL_TASK_REMINDER = 'task-reminder';

function taskReminderNotifId(taskId: string): string {
  return `task-reminder-${taskId}`;
}

export async function createTaskReminderChannel(): Promise<void> {
  await notifee.createChannel({
    id:         CHANNEL_TASK_REMINDER,
    name:       'Task reminders',
    importance: AndroidImportance.DEFAULT,
    vibration:  false,
    visibility: AndroidVisibility.PUBLIC,
  });
}

/**
 * Schedule the single calm reminder for a task's user-set time.
 *
 * Cancels any existing reminder for this task first, so repeated calls
 * (e.g. re-saving the form) are idempotent. Silent no-op if `time` is empty
 * or the moment has already passed — this never rolls forward to tomorrow,
 * unlike scheduleEodReminder: a reminder that follows the task daily is the
 * banned nagging mechanic (KAN-280). Explicit time beats quiet hours, so
 * this intentionally does not check isQuietHours().
 */
export async function scheduleTaskReminder(options: {
  taskId:    string;
  taskTitle: string;
  date:      string; // "YYYY-MM-DD"
  time:      string; // "HH:MM"
}): Promise<void> {
  const { taskId, taskTitle, date, time } = options;

  await cancelTaskReminder(taskId);

  if (!time.trim()) { return; }

  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes]   = time.split(':').map(Number);
  const fireAt = new Date(year, month - 1, day, hours, minutes, 0, 0);

  if (fireAt.getTime() <= Date.now()) { return; }

  await createTaskReminderChannel();

  const trigger: TimestampTrigger = {
    type:      TriggerType.TIMESTAMP,
    timestamp: fireAt.getTime(),
  };

  await notifee.createTriggerNotification(
    {
      id:    taskReminderNotifId(taskId),
      title: COPY.taskReminder.title(time),
      body:  COPY.taskReminder.body(taskTitle),
      android: {
        channelId:   CHANNEL_TASK_REMINDER,
        importance:  AndroidImportance.DEFAULT,
        pressAction: { id: 'default', launchActivity: 'default' },
        visibility:  AndroidVisibility.PUBLIC,
        smallIcon:   'ic_notification',
      },
      data: { screen: 'Today', taskId },
    },
    trigger,
  );
}

/** Cancel any pending reminder for a task (brush, delete, time cleared/edited). */
export async function cancelTaskReminder(taskId: string): Promise<void> {
  await notifee.cancelNotification(taskReminderNotifId(taskId));
}

// ─── KAN-530: the morning of a day out, only when asked for ───────────────────

export const CHANNEL_DAY_MORNING = 'day-morning';

function dayMorningNotifId(outingId: string): string {
  return `day-morning-${outingId}`;
}

/** Its own quiet channel: never the reminders', never High accuracy's. */
export async function createDayMorningChannel(): Promise<void> {
  await notifee.createChannel({
    id:         CHANNEL_DAY_MORNING,
    name:       COPY.goOut.morningChannel,
    importance: AndroidImportance.LOW,
    vibration:  false,
    visibility: AndroidVisibility.PUBLIC,
  });
}

/** Whether the app may post notifications, asking once through the system prompt. */
export async function ensureNotificationPermission(): Promise<boolean> {
  const settings = await notifee.requestPermission();
  const allowed = settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
  if (!allowed) { noteRefused(); }
  noteAllowed(allowed);
  return allowed;
}

// ─── KAN-656: may Brush notify at all? ───────────────────────────────────────

/** On the phone only, like the permission itself. */
const REFUSED_KEY = 'notifications_refused';
const WERE_ALLOWED_KEY = 'notifications_were_allowed';

export interface NotificationPermission {
  /** Null until the phone has answered. */
  allowed: boolean | null;
  /** The user said no on this phone: to its question, or later in its settings. */
  refused: boolean;
}

let permission: NotificationPermission = { allowed: null, refused: false };
const permissionListeners = new Set<() => void>();

function subscribePermission(listener: () => void): () => void {
  permissionListeners.add(listener);
  return () => { permissionListeners.delete(listener); };
}

/** The last known answer, shared by every screen. */
export function useNotificationPermission(): NotificationPermission {
  return useSyncExternalStore(subscribePermission, () => permission);
}

/** Allowed once and not any more is a no given in the phone's settings. */
function noteAllowed(allowed: boolean): void {
  const wereAllowed = readPrompt(WERE_ALLOWED_KEY, false);
  if (allowed && !wereAllowed) { writePrompt(WERE_ALLOWED_KEY, true); }
  if (!allowed && wereAllowed && !notificationsRefused()) { noteRefused(); }
  const refused = notificationsRefused();
  if (permission.allowed === allowed && permission.refused === refused) { return; }
  permission = { allowed, refused };
  permissionListeners.forEach(listener => listener());
}

/** Whether the phone lets Brush notify. Never asks. */
export async function notificationsAllowed(): Promise<boolean> {
  const settings = await notifee.getNotificationSettings();
  const allowed = settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
  noteAllowed(allowed);
  return allowed;
}

/** Whether the user said no on this phone. */
export function notificationsRefused(): boolean {
  return refusedNow || readPrompt(REFUSED_KEY, false);
}

/** Kept in memory too: a no holds for this run even if it can't be written. */
let refusedNow = false;

function noteRefused(): void {
  refusedNow = true;
  writePrompt(REFUSED_KEY, true);
}

export function __resetNotificationPermissionForTests(): void {
  refusedNow = false;
  permission = { allowed: null, refused: false };
}

/** The phone's own notification settings for Brush. */
export async function openNotificationSettings(): Promise<void> {
  await (Platform.OS === 'android' ? notifee.openNotificationSettings() : Linking.openSettings());
}

/**
 * The user asked to turn notifications on: the system prompt or, where it can't
 * be shown (refused before, or a phone without one), the phone's settings.
 * True only when they are on by the end; from the settings the user comes back
 * later, so whoever shows the state checks it again then.
 */
export async function turnOnNotifications(): Promise<boolean> {
  if (await notificationsAllowed()) { return true; }
  const canAsk = Platform.OS === 'android' && Number(Platform.Version) >= 33 && !notificationsRefused();
  if (canAsk) { return ensureNotificationPermission(); }
  await openNotificationSettings();
  return false;
}

/** Cancel the morning notification of a day (forgotten, arrived, switched off). */
export async function cancelDayMorning(outingId: string): Promise<void> {
  await notifee.cancelNotification(dayMorningNotifId(outingId));
}

/**
 * The one notification for a day out: 09:00 on its date, tapping it opens
 * Today. Replaces any earlier one for the same day, so a changed date moves
 * it. Nothing is scheduled when 09:00 has already passed.
 */
export async function scheduleDayMorning(options: {
  outingId:    string;
  destination: string;
  date:        string; // "YYYY-MM-DD"
  count:       number;
}): Promise<void> {
  const { outingId, destination, date, count } = options;

  await cancelDayMorning(outingId);

  const fireAt = morningFireAt(date);
  if (!fireAt) { return; }

  await createDayMorningChannel();

  const trigger: TimestampTrigger = {
    type:      TriggerType.TIMESTAMP,
    timestamp: fireAt.getTime(),
  };

  await notifee.createTriggerNotification(
    {
      id:    dayMorningNotifId(outingId),
      title: COPY.goOut.morningTitle(destination),
      body:  COPY.goOut.morningBody(count),
      android: {
        channelId:   CHANNEL_DAY_MORNING,
        importance:  AndroidImportance.LOW,
        pressAction: { id: 'default', launchActivity: 'default' },
        visibility:  AndroidVisibility.PUBLIC,
        smallIcon:   'ic_notification',
      },
      data: { screen: 'Today' },
    },
    trigger,
  );
}

// ─── KAN-600: a trip area that finished learning in the background ───────────

export const CHANNEL_TRIP_AREA = 'trip-area';

function tripAreaNotifId(cacheAreaId: string): string {
  return `trip-area-${cacheAreaId}`;
}

/** One quiet notice when a trip area finished (or could not finish) while the user was away. */
export async function notifyTripAreaDone(options: {
  cacheAreaId: string;
  destination: string;
  ok:          boolean;
  /** KAN-587 — the trip's end date as shown; absent for a trip without dates. */
  until:       string;
}): Promise<void> {
  const { cacheAreaId, destination, ok, until } = options;

  await notifee.createChannel({
    id:         CHANNEL_TRIP_AREA,
    name:       COPY.tripPlanner.downloadChannel,
    importance: AndroidImportance.LOW,
    vibration:  false,
    visibility: AndroidVisibility.PUBLIC,
  });

  await notifee.displayNotification({
    id:    tripAreaNotifId(cacheAreaId),
    title: ok ? COPY.tripPlanner.downloadReadyTitle(destination) : destination,
    body:  ok ? COPY.tripPlanner.downloadReadyBody(until) : COPY.tripPlanner.downloadFailedBody(destination),
    android: {
      channelId:   CHANNEL_TRIP_AREA,
      importance:  AndroidImportance.LOW,
      pressAction: { id: 'default', launchActivity: 'default' },
      visibility:  AndroidVisibility.PUBLIC,
      smallIcon:   'ic_notification',
    },
    data: { screen: 'Today' },
  });
}
