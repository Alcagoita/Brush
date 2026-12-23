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
  buildExitBody,
  fireExitPrompt,
  registerExitPromptCategory,
  EXIT_ACTION_MARK_DONE,
  scheduleTaskReminder,
  scheduleDatedTaskHandoff,
  cancelDatedTaskHandoff,
  scheduleDayMorning,
  cancelDayMorning,
  ensureNotificationPermission,
  CHANNEL_DAY_MORNING,
  DATED_TASK_ACTION_FORGET,
  DATED_TASK_ACTION_TOMORROW,
} from '../../src/services/notifications';
import * as notifications from '../../src/services/notifications';
import { COPY } from '../../src/constants/copy';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockCreateChannel              = jest.fn().mockResolvedValue(undefined);
const mockCreateTriggerNotification  = jest.fn().mockResolvedValue(undefined);
const mockCancelNotification         = jest.fn().mockResolvedValue(undefined);
const mockDisplayNotification        = jest.fn().mockResolvedValue(undefined);
const mockSetNotificationCategories  = jest.fn().mockResolvedValue(undefined);
const mockRequestPermission          = jest.fn().mockResolvedValue({ authorizationStatus: 1 });

jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel:              (...args: any[]) => mockCreateChannel(...args),
    createTriggerNotification:  (...args: any[]) => mockCreateTriggerNotification(...args),
    cancelNotification:          (...args: any[]) => mockCancelNotification(...args),
    displayNotification:         (...args: any[]) => mockDisplayNotification(...args),
    setNotificationCategories:   (...args: any[]) => mockSetNotificationCategories(...args),
    requestPermission:           (...args: any[]) => mockRequestPermission(...args),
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

// ─── Exit prompt (KAN-119) ────────────────────────────────────────────────────

describe('buildExitBody', () => {
  it('names the place, saying near and never there', () => {
    expect(buildExitBody('supermarket', 'Pingo Doce')).toBe('You were near Pingo Doce. Did you brush it away?');
  });

  it.each([['with no name', undefined], ['named only after its type', 'ATM']])(
    'names the type for a place %s', (_label, name) => {
      expect(buildExitBody('atm', name)).toBe('You were near an ATM. Did you brush it away?');
    },
  );
});

describe('fireExitPrompt', () => {
  it('is titled with the task, names the place and offers mark-done', async () => {
    await fireExitPrompt({ taskId: 't9', taskTitle: 'Pick up parcel', poiType: 'post_office', placeName: 'CTT' });
    expect(mockDisplayNotification).toHaveBeenCalledTimes(1);
    const [notification] = mockDisplayNotification.mock.calls[0];
    expect(notification.title).toBe('Pick up parcel');
    expect(notification.body).toBe('You were near CTT. Did you brush it away?');
    expect(notification.android.actions[0]).toEqual({
      title: COPY.notification.visitDone, pressAction: { id: EXIT_ACTION_MARK_DONE },
    });
    expect(notification.data).toMatchObject({ screen: 'Today', taskId: 't9' });
  });
});

describe('registerExitPromptCategory', () => {
  it('registers the iOS exit-prompt category with the mark-done action', async () => {
    await registerExitPromptCategory();
    expect(mockSetNotificationCategories).toHaveBeenCalledTimes(1);
    const [[category]] = mockSetNotificationCategories.mock.calls[0];
    expect(category.id).toBe('exit_prompt');
    expect(category.actions[0].id).toBe(EXIT_ACTION_MARK_DONE);
  });
});
