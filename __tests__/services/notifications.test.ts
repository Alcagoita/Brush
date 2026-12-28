/**
 * notifications.ts tests — restructured for KAN-303 (three channels).
 *
 * Covers:
 *  - scheduleEodReminder (Daily): no-op when disabled; schedules with the
 *    morning check-in copy; rolls forward when the time has passed; no count.
 *  - the Daily body carries no tally / banned words (AC6).
 *  - cancelRetiredNotifications cancels the cut streak + weekly triggers (AC4).
 *  - the cut schedulers (streak / weekly / achievement) no longer exist (AC3).
 *  - scheduleTaskReminder is unaffected (AC9).
 *  - exit prompt copy + firing (KAN-119).
 */

import {
  scheduleEodReminder,
  cancelEodReminder,
  cancelRetiredNotifications,
  registerNotificationCategories,
  ACTION_MARK_DONE,
  scheduleTaskReminder,
  scheduleDatedTaskHandoff,
  cancelDatedTaskHandoff,
  scheduleDayMorning,
  cancelDayMorning,
  ensureNotificationPermission,
  notificationsAllowed,
  notificationsRefused,
  turnOnNotifications,
  useNotificationPermission,
  __resetNotificationPermissionForTests,
  CHANNEL_DAY_MORNING,
  DATED_TASK_ACTION_FORGET,
  DATED_TASK_ACTION_TOMORROW,
} from '../../src/services/notifications';
import * as notifications from '../../src/services/notifications';
import { COPY } from '../../src/constants/copy';
import { Platform } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockCreateChannel              = jest.fn().mockResolvedValue(undefined);
const mockCreateTriggerNotification  = jest.fn().mockResolvedValue(undefined);
const mockCancelNotification         = jest.fn().mockResolvedValue(undefined);
const mockDisplayNotification        = jest.fn().mockResolvedValue(undefined);
const mockSetNotificationCategories  = jest.fn().mockResolvedValue(undefined);
const mockRequestPermission          = jest.fn().mockResolvedValue({ authorizationStatus: 1 });

const mockGetNotificationSettings  = jest.fn().mockResolvedValue({ authorizationStatus: 0 });
const mockOpenNotificationSettings = jest.fn().mockResolvedValue(undefined);
const mockPrompts = new Map<string, unknown>();
let mockWriteFails = false;
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt:  (key: string, fallback: unknown) => (mockPrompts.has(key) ? mockPrompts.get(key) : fallback),
  writePrompt: (key: string, value: unknown) => { if (!mockWriteFails) { mockPrompts.set(key, value); } },
}));
const mockDeleteChannel = jest.fn().mockResolvedValue(undefined);
const mockGetDisplayedNotifications = jest.fn().mockResolvedValue([]);
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel:              (...args: any[]) => mockCreateChannel(...args),
    deleteChannel: (...args: unknown[]) => mockDeleteChannel(...args),
    getDisplayedNotifications: () => mockGetDisplayedNotifications(),
    createTriggerNotification:  (...args: any[]) => mockCreateTriggerNotification(...args),
    cancelNotification:          (...args: any[]) => mockCancelNotification(...args),
    displayNotification:         (...args: any[]) => mockDisplayNotification(...args),
    setNotificationCategories:   (...args: any[]) => mockSetNotificationCategories(...args),
    requestPermission:           (...args: any[]) => mockRequestPermission(...args),
    getNotificationSettings:     () => mockGetNotificationSettings(),
    openNotificationSettings:    () => mockOpenNotificationSettings(),
  },
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
  AuthorizationStatus: { DENIED: 0, AUTHORIZED: 1 },
  AndroidVisibility: { PUBLIC: 1 },
  TriggerType:       { TIMESTAMP: 0 },
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function futureTime(): string {
  const safeHour = (new Date().getHours() + 2) % 24;
  return `${String(safeHour).padStart(2, '0')}:00`;
}

function pastTime(): string {
  const h = new Date().getHours();
  const safeHour = h === 0 ? 23 : h - 1;
  return `${String(safeHour).padStart(2, '0')}:00`;
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function hm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function futureDateTime(hoursAhead = 2): { date: string; time: string } {
  const d = new Date(Date.now() + hoursAhead * 3600_000);
  return { date: ymd(d), time: hm(d) };
}
function pastDateTime(hoursBehind = 1): { date: string; time: string } {
  const d = new Date(Date.now() - hoursBehind * 3600_000);
  return { date: ymd(d), time: hm(d) };
}

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── Daily check-in (KAN-120 / KAN-303) ───────────────────────────────────────

describe('scheduleEodReminder', () => {
  it('cancels any existing check-in before scheduling', async () => {
    await scheduleEodReminder({ enabled: true, time: futureTime() });
    expect(mockCancelNotification).toHaveBeenCalledWith('eod-checkin');
  });

  it('does NOT schedule when disabled', async () => {
    await scheduleEodReminder({ enabled: false, time: futureTime() });
    expect(mockCreateTriggerNotification).not.toHaveBeenCalled();
  });

  it('schedules with the morning check-in copy — no count involved', async () => {
    await scheduleEodReminder({ enabled: true, time: futureTime() });
    expect(mockCreateTriggerNotification).toHaveBeenCalledTimes(1);
    const [notification] = mockCreateTriggerNotification.mock.calls[0];
    expect(notification.title).toBe(COPY.dailyCheckin.title);
    expect(notification.body).toBe(COPY.dailyCheckin.body);
    expect(notification.data).toEqual({ screen: 'Today' });
  });

  it('still schedules (rolls forward to tomorrow) when the time has already passed', async () => {
    await scheduleEodReminder({ enabled: true, time: pastTime() });
    expect(mockCreateTriggerNotification).toHaveBeenCalledTimes(1);
  });

  it('no-ops (no cancel, no schedule) for a malformed time string', async () => {
    await scheduleEodReminder({ enabled: true, time: '8am' });
    expect(mockCancelNotification).not.toHaveBeenCalled();
    expect(mockCreateTriggerNotification).not.toHaveBeenCalled();
  });

  it('no-ops for an out-of-range hour', async () => {
    await scheduleEodReminder({ enabled: true, time: '24:00' });
    expect(mockCancelNotification).not.toHaveBeenCalled();
    expect(mockCreateTriggerNotification).not.toHaveBeenCalled();
  });

  it('no-ops for out-of-range minutes', async () => {
    await scheduleEodReminder({ enabled: true, time: '08:60' });
    expect(mockCancelNotification).not.toHaveBeenCalled();
    expect(mockCreateTriggerNotification).not.toHaveBeenCalled();
  });
});

describe('cancelEodReminder', () => {
  it('delegates to notifee.cancelNotification with the check-in id', async () => {
    await cancelEodReminder();
    expect(mockCancelNotification).toHaveBeenCalledWith('eod-checkin');
  });
});

describe('Daily check-in content (KAN-303, AC6)', () => {
  it('carries no count and none of the banned tally words', () => {
    expect(COPY.dailyCheckin.body).not.toMatch(/\d/);
    expect(COPY.dailyCheckin.body).not.toMatch(/\b(left|overdue|unfinished)\b/i);
  });
});

// ─── Migration: cancel the retired notifications (KAN-303, AC4) ────────────────

describe('cancelRetiredNotifications', () => {
  it('cancels the streak-at-risk and weekly-recap notifications', async () => {
    await cancelRetiredNotifications();
    expect(mockCancelNotification).toHaveBeenCalledWith('streak-at-risk');
    expect(mockCancelNotification).toHaveBeenCalledWith('weekly-recap');
  });

  it('removes the channel of the retired after-visit question (KAN-648)', async () => {
    jest.replaceProperty(require('react-native').Platform, 'OS', 'android');
    await cancelRetiredNotifications();
    expect(mockDeleteChannel).toHaveBeenCalledWith('exit-prompt');
  });

  it('keeps that channel while a question is still in the shade (KAN-648)', async () => {
    jest.replaceProperty(require('react-native').Platform, 'OS', 'android');
    mockDeleteChannel.mockClear();
    mockGetDisplayedNotifications.mockResolvedValueOnce([{ notification: { android: { channelId: 'exit-prompt' } } }]);
    await cancelRetiredNotifications();
    expect(mockDeleteChannel).not.toHaveBeenCalled();
  });
});

// ─── Absence: the cut schedulers are gone (KAN-303, AC3) ──────────────────────

describe('cut notification schedulers no longer exist', () => {
  it('exports no streak / weekly / achievement scheduling functions', () => {
    for (const name of [
      'scheduleStreakReminder', 'cancelStreakReminder', 'buildStreakBody',
      'scheduleWeeklyRecap', 'cancelWeeklyRecap', 'buildWeeklyBody', 'nextSundayAt7PM',
      'fireAchievementNudge', 'buildAchievementNudgeBody', 'buildEodBody',
    ]) {
      expect((notifications as Record<string, unknown>)[name]).toBeUndefined();
    }
  });
});

// ─── Task reminders — untouched by KAN-303 (AC9) ──────────────────────────────

describe('scheduleTaskReminder', () => {
  it('schedules a trigger notification for a future task time', async () => {
    const { date, time } = futureDateTime();
    await scheduleTaskReminder({ taskId: 't1', taskTitle: 'Buy milk', date, time });
    expect(mockCreateTriggerNotification).toHaveBeenCalledTimes(1);
  });

  it('no-ops for a task time already in the past', async () => {
    const { date, time } = pastDateTime();
    await scheduleTaskReminder({ taskId: 't1', taskTitle: 'Buy milk', date, time });
    expect(mockCreateTriggerNotification).not.toHaveBeenCalled();
  });

  it('cancels the existing reminder for that task first', async () => {
    const { date, time } = futureDateTime();
    await scheduleTaskReminder({ taskId: 't1', taskTitle: 'Buy milk', date, time });
    expect(mockCancelNotification).toHaveBeenCalledWith('task-reminder-t1');
  });
});

describe('the morning of a day out (KAN-530)', () => {
  const inTwoDays = () => ymd(new Date(Date.now() + 2 * 86_400_000));

  it('schedules exactly one at 09:00 on the day, on its own LOW channel, opening Today', async () => {
    const date = inTwoDays();
    await scheduleDayMorning({ outingId: 'o1', destination: 'Belém', date, count: 4 });
    expect(mockCreateTriggerNotification).toHaveBeenCalledTimes(1);
    const [notification, trigger] = mockCreateTriggerNotification.mock.calls[0];
    const at = new Date(trigger.timestamp);
    expect([ymd(at), at.getHours(), at.getMinutes()]).toEqual([date, 9, 0]);
    expect(notification.id).toBe('day-morning-o1');
    expect(notification.title).toBe('Belém');
    expect(notification.body).toBe("Today's the day. Four things waiting.");
    expect(notification.android.channelId).toBe(CHANNEL_DAY_MORNING);
    expect(notification.data).toEqual({ screen: 'Today' });
    expect(mockCreateChannel).toHaveBeenCalledWith(expect.objectContaining({ id: CHANNEL_DAY_MORNING, importance: 2, vibration: false }));
    expect(CHANNEL_DAY_MORNING).not.toBe('high-accuracy');
  });

  it('says just "Today\'s the day." for an empty list', async () => {
    await scheduleDayMorning({ outingId: 'o1', destination: 'Belém', date: inTwoDays(), count: 0 });
    expect(mockCreateTriggerNotification.mock.calls[0][0].body).toBe("Today's the day.");
  });

  it('moves it when the day changes: the same id is replaced, never doubled', async () => {
    const first = ymd(new Date(Date.now() + 2 * 86_400_000));
    const second = ymd(new Date(Date.now() + 5 * 86_400_000));
    await scheduleDayMorning({ outingId: 'o1', destination: 'Belém', date: first, count: 1 });
    await scheduleDayMorning({ outingId: 'o1', destination: 'Belém', date: second, count: 1 });
    expect(mockCancelNotification).toHaveBeenCalledWith('day-morning-o1');
    expect(mockCreateTriggerNotification).toHaveBeenCalledTimes(2);
    const [[firstNotification, firstTrigger], [secondNotification, secondTrigger]] = mockCreateTriggerNotification.mock.calls;
    expect(secondNotification.id).toBe(firstNotification.id);
    expect(ymd(new Date(firstTrigger.timestamp))).toBe(first);
    expect(ymd(new Date(secondTrigger.timestamp))).toBe(second);
  });

  it('schedules nothing once 09:00 has passed', async () => {
    await scheduleDayMorning({ outingId: 'o1', destination: 'Belém', date: ymd(new Date(Date.now() - 86_400_000)), count: 1 });
    expect(mockCreateTriggerNotification).not.toHaveBeenCalled();
  });

  it('cancels by the day id', async () => {
    await cancelDayMorning('o1');
    expect(mockCancelNotification).toHaveBeenCalledWith('day-morning-o1');
  });

  it('asks the system once and reports whether it was allowed', async () => {
    expect(await ensureNotificationPermission()).toBe(true);
    mockRequestPermission.mockResolvedValueOnce({ authorizationStatus: 0 });
    expect(await ensureNotificationPermission()).toBe(false);
  });
});

describe('turnOnNotifications (KAN-656)', () => {
  const { OS, Version } = Platform;
  const phone = (os: string, version: number) => {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
    Object.defineProperty(Platform, 'Version', { value: version, configurable: true });
  };
  beforeEach(() => {
    mockPrompts.clear();
    mockWriteFails = false;
    __resetNotificationPermissionForTests();
    mockRequestPermission.mockClear();
    mockOpenNotificationSettings.mockClear();
    mockGetNotificationSettings.mockResolvedValue({ authorizationStatus: 0 });
    phone('android', 34);
  });
  afterAll(() => phone(OS, Version as number));

  it('checks without asking', async () => {
    expect(await notificationsAllowed()).toBe(false);
    expect(mockRequestPermission).not.toHaveBeenCalled();
  });

  it('asks nothing when they are already allowed', async () => {
    mockGetNotificationSettings.mockResolvedValue({ authorizationStatus: 1 });
    expect(await turnOnNotifications()).toBe(true);
    expect(mockRequestPermission).not.toHaveBeenCalled();
    expect(mockOpenNotificationSettings).not.toHaveBeenCalled();
  });

  it('shows the phone question the first time', async () => {
    mockRequestPermission.mockResolvedValueOnce({ authorizationStatus: 1 });
    expect(await turnOnNotifications()).toBe(true);
    expect(mockOpenNotificationSettings).not.toHaveBeenCalled();
    expect(notificationsRefused()).toBe(false);
  });

  it('remembers a no, and opens the phone settings from then on', async () => {
    mockRequestPermission.mockResolvedValueOnce({ authorizationStatus: 0 });
    expect(await turnOnNotifications()).toBe(false);
    expect(notificationsRefused()).toBe(true);
    expect(mockOpenNotificationSettings).not.toHaveBeenCalled();

    expect(await turnOnNotifications()).toBe(false);
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(mockOpenNotificationSettings).toHaveBeenCalledTimes(1);
  });

  it('keeps a no for this run when it cannot be written', async () => {
    mockWriteFails = true;
    mockRequestPermission.mockResolvedValueOnce({ authorizationStatus: 0 });
    await turnOnNotifications();
    expect(notificationsRefused()).toBe(true);
  });

  it('counts turning them off later, in the phone settings, as a no', async () => {
    expect(await notificationsAllowed()).toBe(false);
    expect(notificationsRefused()).toBe(false); // never asked, never allowed: not a no
    mockGetNotificationSettings.mockResolvedValue({ authorizationStatus: 1 });
    await notificationsAllowed();
    mockGetNotificationSettings.mockResolvedValue({ authorizationStatus: 0 });
    await notificationsAllowed();
    expect(notificationsRefused()).toBe(true);
  });

  it('tells every screen when the answer changes', async () => {
    const { result } = renderHook(() => useNotificationPermission());
    await act(async () => { await notificationsAllowed(); });
    expect(result.current).toEqual({ allowed: false, refused: false });
    mockRequestPermission.mockResolvedValueOnce({ authorizationStatus: 0 });
    await act(async () => { await turnOnNotifications(); });
    expect(result.current).toEqual({ allowed: false, refused: true });
  });

  it('opens the phone settings on Android 12 and below, which have no question', async () => {
    phone('android', 32);
    expect(await turnOnNotifications()).toBe(false);
    expect(mockRequestPermission).not.toHaveBeenCalled();
    expect(mockOpenNotificationSettings).toHaveBeenCalledTimes(1);
  });
});

describe('scheduleDatedTaskHandoff', () => {
  const date = '2099-06-16';

  it('uses one stable notification id per selected date', async () => {
    await scheduleDatedTaskHandoff({
      uid: 'uid-1', date, tasks: [{ id: 't1', title: 'Buy milk' }],
    });

    expect(mockCancelNotification).toHaveBeenCalledWith(`dated-task-handoff-${date}`);
    expect(mockCreateTriggerNotification).toHaveBeenCalledTimes(1);
    const [notification] = mockCreateTriggerNotification.mock.calls[0];
    expect(notification.body).toBe(COPY.datedTaskHandoff.body('Buy milk'));
    expect(notification.android.actions).toEqual([
      expect.objectContaining({ pressAction: { id: DATED_TASK_ACTION_FORGET } }),
      expect.objectContaining({ pressAction: { id: DATED_TASK_ACTION_TOMORROW } }),
    ]);
  });

  it('creates no ambiguous actions when more than one task shares the date', async () => {
    await scheduleDatedTaskHandoff({
      uid: 'uid-1', date, tasks: [{ id: 't1', title: 'One' }, { id: 't2', title: 'Two' }],
    });

    const [notification] = mockCreateTriggerNotification.mock.calls[0];
    expect(notification.body).toBe(COPY.datedTaskHandoff.multipleBody);
    expect(notification.android.actions).toBeUndefined();
    expect(notification.data.screen).toBe('EndOfDayHandoff');
  });

  it('cancels the stable notification without scheduling when the date has no tasks', async () => {
    await scheduleDatedTaskHandoff({ uid: 'uid-1', date, tasks: [] });

    expect(mockCancelNotification).toHaveBeenCalledWith(`dated-task-handoff-${date}`);
    expect(mockCreateChannel).not.toHaveBeenCalled();
    expect(mockCreateTriggerNotification).not.toHaveBeenCalled();
  });

  it('cancels the stable notification without scheduling after the local 20:00 cutoff', async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const pastDate = ymd(yesterday);

    await scheduleDatedTaskHandoff({
      uid: 'uid-1', date: pastDate, tasks: [{ id: 't1', title: 'Buy milk' }],
    });

    expect(mockCancelNotification).toHaveBeenCalledWith(`dated-task-handoff-${pastDate}`);
    expect(mockCreateChannel).not.toHaveBeenCalled();
    expect(mockCreateTriggerNotification).not.toHaveBeenCalled();
  });

  it('cancels the date-specific handoff', async () => {
    await cancelDatedTaskHandoff(date);
    expect(mockCancelNotification).toHaveBeenCalledWith(`dated-task-handoff-${date}`);
  });
});

// ─── Notification categories ──────────────────────────────────────────────────

describe('registerNotificationCategories', () => {
  it('registers the repeat-alert category with the mark-done action (KAN-648)', async () => {
    await registerNotificationCategories();
    expect(mockSetNotificationCategories).toHaveBeenCalledTimes(1);
    const [categories] = mockSetNotificationCategories.mock.calls[0];
    expect(categories).toContainEqual({
      id: 'nearby_repeat',
      actions: [{ id: ACTION_MARK_DONE, title: COPY.notification.alreadyDone }],
    });
  });
});
