/**
 * calendar.ts — fetchReminders (KAN-564).
 *
 * The status argument used to be `Calendar.ReminderStatus.Incomplete`, which
 * doesn't exist (the enum member is INCOMPLETE). At runtime that passed
 * `undefined`, and expo-calendar then returns completed reminders too.
 */

const mockListReminders = jest.fn();

jest.mock('expo-calendar', () => ({
  EntityTypes:   { REMINDER: 'reminder', EVENT: 'event' },
  ReminderStatus: { COMPLETED: 'completed', INCOMPLETE: 'incomplete' },
  requestRemindersPermissions: jest.fn().mockResolvedValue({ status: 'granted' }),
  getCalendars: jest.fn().mockResolvedValue([{ listReminders: (...args: unknown[]) => mockListReminders(...args) }]),
}));

import { fetchReminders } from '../../src/services/calendar';

describe('fetchReminders', () => {
  beforeEach(() => { mockListReminders.mockReset(); });

  it('asks only for incomplete reminders', async () => {
    mockListReminders.mockResolvedValue([]);
    await fetchReminders();
    expect(mockListReminders).toHaveBeenCalledWith(null, null, 'incomplete');
  });

  it('maps titled reminders and drops untitled ones', async () => {
    mockListReminders.mockResolvedValue([
      { title: 'Buy stamps', dueDate: '2026-12-05T10:00:00.000Z', notes: 'two' },
      { title: '   ' },
    ]);
    await expect(fetchReminders()).resolves.toEqual([
      { title: 'Buy stamps', dueDateString: '2026-12-05T10:00:00.000Z', notes: 'two' },
    ]);
  });
});
