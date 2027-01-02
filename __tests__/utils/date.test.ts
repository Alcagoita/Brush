import { monthWeeks, addLocalDays, dayDateParts, formatClockTime, toDateSafe, relativeTime, localDateISO } from '../../src/utils/date';

describe('monthWeeks', () => {
  it('pads a Saturday start and a Monday finish across six weeks', () => {
    const weeks = monthWeeks(2026, 8);
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual([null, null, null, null, null, null, 1]);
    expect(weeks[1]).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect(weeks[5]).toEqual([30, 31, null, null, null, null, null]);
  });

  it('places leap day on Thursday and adds no empty weeks to a four-week February', () => {
    expect(monthWeeks(2024, 2)[4]).toEqual([25, 26, 27, 28, 29, null, null]);
    expect(monthWeeks(2026, 2)).toHaveLength(4);
  });
});

describe('localDateISO', () => {
  it('formats a plain local date as YYYY-MM-DD', () => {
    expect(localDateISO(new Date(2026, 6, 15))).toBe('2026-07-15');
  });

  it('pads single-digit month and day', () => {
    expect(localDateISO(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  // Changing process.env.TZ mid-test doesn't reliably repropagate to Date
  // in Node/Jest (the timezone table is cached at process start), so these
  // simulate a timezone boundary directly via the local-getter methods
  // localDateISO reads, rather than relying on the runner's real TZ.
  it('reads the local calendar day even when it differs from the UTC day (behind UTC)', () => {
    // e.g. 2026-07-16T02:30 UTC is 2026-07-15 22:30 in New York (UTC-4,
    // July DST) — a naive `date.toISOString().slice(0, 10)` would read
    // '2026-07-16', the UTC day, not the local one.
    const utcLate = new Date('2026-07-16T02:30:00.000Z');
    jest.spyOn(utcLate, 'getFullYear').mockReturnValue(2026);
    jest.spyOn(utcLate, 'getMonth').mockReturnValue(6); // July (0-indexed)
    jest.spyOn(utcLate, 'getDate').mockReturnValue(15);

    expect(localDateISO(utcLate)).toBe('2026-07-15');
    expect(utcLate.toISOString().slice(0, 10)).toBe('2026-07-16'); // the bug this guards against
  });

  it('reads the local calendar day even when it differs from the UTC day (ahead of UTC)', () => {
    // e.g. 2026-07-15T23:30 UTC is 2026-07-16 01:30 in a UTC+2 zone.
    const utcEarly = new Date('2026-07-15T23:30:00.000Z');
    jest.spyOn(utcEarly, 'getFullYear').mockReturnValue(2026);
    jest.spyOn(utcEarly, 'getMonth').mockReturnValue(6);
    jest.spyOn(utcEarly, 'getDate').mockReturnValue(16);

    expect(localDateISO(utcEarly)).toBe('2026-07-16');
    expect(utcEarly.toISOString().slice(0, 10)).toBe('2026-07-15'); // the bug this guards against
  });
});

describe('addLocalDays', () => {
  it.each([
    ['2026-01-31', '2026-02-01'],
    ['2026-02-28', '2026-03-01'],
    ['2024-02-28', '2024-02-29'],
    ['2024-02-29', '2024-03-01'],
    ['2026-12-31', '2027-01-01'],
  ])('moves %s forward one local calendar day to %s', (input, expected) => {
    expect(addLocalDays(input, 1)).toBe(expected);
  });

  it.each(['2026-02-29', '2026-13-01', '2026-04-31', 'not-a-date'])('returns null for an invalid calendar date: %s', input => {
    expect(addLocalDays(input, 1)).toBeNull();
  });
});

describe('toDateSafe', () => {
  it('returns null for null/undefined', () => {
    expect(toDateSafe(null)).toBeNull();
    expect(toDateSafe(undefined)).toBeNull();
  });

  it('passes through a native Date unchanged', () => {
    const d = new Date('2026-05-01T12:00:00.000Z');
    expect(toDateSafe(d)).toBe(d);
  });

  it('coerces a Firestore-Timestamp-like object via toDate()', () => {
    const date = new Date('2026-05-01T12:00:00.000Z');
    const ts = { toDate: () => date };
    expect(toDateSafe(ts)).toBe(date);
  });

  it('falls back to a plain {_seconds} object', () => {
    const seconds = 1_800_000_000;
    const result = toDateSafe({ _seconds: seconds });
    expect(result).toEqual(new Date(seconds * 1000));
  });

  it('coerces a {toMillis()} object (e.g. achievements.ts createdAt shape)', () => {
    const ms = 1_800_000_000_000;
    expect(toDateSafe({ toMillis: () => ms })).toEqual(new Date(ms));
  });

  it('falls back to a plain {seconds} object (e.g. PublicProfileScreen shape)', () => {
    const seconds = 1_800_000_000;
    expect(toDateSafe({ seconds })).toEqual(new Date(seconds * 1000));
  });

  it('returns null for an object with none of the recognized shapes', () => {
    expect(toDateSafe({ foo: 'bar' })).toBeNull();
  });

  it('returns null for a primitive that is not a Date', () => {
    expect(toDateSafe('2026-05-01')).toBeNull();
    expect(toDateSafe(12345)).toBeNull();
  });
});

describe('relativeTime', () => {
  const NOW = new Date('2026-05-01T12:00:00.000Z').getTime();

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns an empty string when the timestamp cannot be coerced', () => {
    expect(relativeTime(null)).toBe('');
    expect(relativeTime({})).toBe('');
  });

  it('returns "just now" for under a minute', () => {
    const ts = { toDate: () => new Date(NOW - 30_000) };
    expect(relativeTime(ts)).toBe('just now');
  });

  it('returns minutes for under an hour', () => {
    const ts = { toDate: () => new Date(NOW - 5 * 60_000) };
    expect(relativeTime(ts)).toBe('5m ago');
  });

  it('returns hours for under a day', () => {
    const ts = { toDate: () => new Date(NOW - 3 * 60 * 60_000) };
    expect(relativeTime(ts)).toBe('3h ago');
  });

  it('returns days for a day or more', () => {
    const ts = { toDate: () => new Date(NOW - 2 * 24 * 60 * 60_000) };
    expect(relativeTime(ts)).toBe('2d ago');
  });
});

describe('formatClockTime — the phone\'s clock (KAN-521)', () => {
  const at = (h: number, m: number) => new Date(2026, 11, 1, h, m).getTime();
  const clock = (hour12: boolean) => jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
    () => ({ resolvedOptions: () => ({ hour12 }) }) as unknown as Intl.DateTimeFormat,
  );
  afterEach(() => { jest.restoreAllMocks(); });

  it('writes a 24-hour time', () => {
    clock(false);
    expect(formatClockTime(at(16, 40))).toBe('16:40');
  });

  it.each([[16, 40, '4:40 PM'], [0, 5, '12:05 AM'], [12, 0, '12:00 PM']])(
    'writes %i:%i on a 12-hour clock', (h, m, expected) => {
      clock(true);
      expect(formatClockTime(at(h, m))).toBe(expected);
    });
});

describe('dayDateParts — the day card date block (KAN-527)', () => {
  // `full` comes from the ICU build, which may or may not put a comma after the weekday.
  it('en: short weekday, day and full date', () => {
    const parts = dayDateParts('2026-11-21', 'en');
    expect(parts.weekday).toBe('Sat');
    expect(parts.day).toBe('21');
    expect(parts.full).toMatch(/^Saturday,? 21 November$/);
  });

  it('pt-PT: three-letter weekday, lowercase', () => {
    const parts = dayDateParts('2026-11-21', 'pt-PT');
    expect(parts.weekday).toBe('sáb');
    expect(parts.day).toBe('21');
    expect(parts.full).toMatch(/^sábado,? 21 de novembro$/);
  });

  it('pt-PT weekdays come out as the usual short forms', () => {
    const week = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22'];
    expect(week.map(d => dayDateParts(d, 'pt-PT').weekday)).toEqual(['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']);
    expect(week.map(d => dayDateParts(d, 'en').weekday)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  });

  it('reads the local calendar day, with no UTC drift', () => {
    expect(dayDateParts('2026-01-01', 'en').day).toBe('1');
  });
});
