/**
 * CalendarScreen tests — redesigned in KAN-145 (progress rings, streak
 * chains, achievement milestones, slide-up diary detail card).
 *
 * Covers:
 *   - Month label renders (e.g. "June" / "2026")
 *   - Weekday labels render
 *   - "Today" pill renders and navigates
 *   - Previous/Next month navigation
 *   - Day cell accessibility label includes "today" for the current day
 *   - Detail card status label rules (Today / Upcoming / Day complete / Past)
 *   - Stats line copy rules
 *   - Task list renders with TitleBristles (not textDecoration) on completed items
 *   - Error state renders retry button when subscription fails
 *   - Achievement / streak-run chips render from the achievements map
 */

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { View } from 'react-native';
import CalendarScreen from '../../src/screens/CalendarScreen';

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockNavigate  = jest.fn();
const mockPush      = jest.fn();
const mockGoBack    = jest.fn();
const mockPopToTop  = jest.fn();
jest.mock('@react-navigation/native', () => {
  const actualReact = require('react');
  return {
    useNavigation: () => ({
      navigate:   (...args: unknown[]) => mockNavigate(...args),
      push:       (...args: unknown[]) => mockPush(...args),
      goBack:     (...args: unknown[]) => mockGoBack(...args),
      popToTop:   (...args: unknown[]) => mockPopToTop(...args),
    }),
    useRoute:      () => ({ params: {} }),
    // Mirrors focus-on-mount for tests — no blur/refocus cycle exercised here.
    useFocusEffect: (cb: () => void | (() => void)) => actualReact.useEffect(cb, []),
  };
});

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'test-uid' } }),
}));

jest.mock('@react-native-firebase/auth', () => ({}));

// Timestamp is imported directly (not via the services/firestore barrel) for
// the optimistic completedAt stamp in handleToggleTask (KAN-264 review fix) —
// mocked to avoid pulling in the real native firestore module.
jest.mock('@react-native-firebase/firestore', () => ({
  Timestamp: { now: () => ({ toDate: () => new Date() }) },
}));

const mockGetTasksForMonth = jest.fn();
const mockGetAchievements  = jest.fn();
const mockGetCategories    = jest.fn();
const mockBrushTask      = jest.fn();
const mockGetTrips         = jest.fn();

jest.mock('../../src/services/firestore', () => ({
  getTasksForMonth: (...args: unknown[]) => mockGetTasksForMonth(...args),
  getAchievements:  (...args: unknown[]) => mockGetAchievements(...args),
  getCategories:    (...args: unknown[]) => mockGetCategories(...args),
  getTrips:         (...args: unknown[]) => mockGetTrips(...args),
}));

jest.mock('../../src/services/brushTask', () => ({ brushTask: (...args: unknown[]) => mockBrushTask(...args) }));

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg:       '#fff',
      surface:  '#f6f5f1',
      surface2: '#efeeea',
      text:     '#000',
      muted:    '#999',
      faint:    '#ccc',
      line:     '#ddd',
      accent:   '#e8a86a',
      ringTrack: '#eee',
      ringFill:  '#d9a87a',
      nearTint2:  '#f9ede0',
      nearBorder: '#e8c9a0',
      nearText:   '#7a4a20',
    },
    dark:    false,
    setDark: jest.fn(),
  }),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function renderScreen() {
  const utils = render(<CalendarScreen />);
  await act(async () => {});
  return utils;
}

function fakeTimestamp(iso: string) {
  const date = new Date(`${iso}T12:00:00`);
  return { toDate: () => date };
}

// Fixed clock — avoids flakiness around month/day boundaries. All `new
// Date()` calls in both the component and the tests below resolve to this
// instant while fake timers are active, so "today" is deterministic.
const FIXED_NOW = new Date('2026-06-16T12:00:00');

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('CalendarScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(FIXED_NOW);
    jest.clearAllMocks();
    mockGetTasksForMonth.mockResolvedValue([]);
    mockGetAchievements.mockResolvedValue({});
    mockGetCategories.mockResolvedValue([]);
    mockBrushTask.mockResolvedValue({ synced: Promise.resolve() });
    mockGetTrips.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('aligns June 2026 with Monday and starts a new row on Sunday', async () => {
    await renderScreen();
    const monday = screen.getByLabelText('1');
    const sunday = screen.getByLabelText('7');
    const firstWeek = screen.getByTestId('calendar-week-0');
    expect(firstWeek).toHaveStyle({ flexDirection: 'row' });
    expect(firstWeek.children).toHaveLength(7);
    expect(firstWeek).toContainElement(monday);
    expect(screen.getByTestId('calendar-week-1')).toContainElement(sunday);
  });

  it('renders the current month and year labels', async () => {
    await renderScreen();
    const now = new Date();
    const month = now.toLocaleString('en-US', { month: 'long' });
    const year  = String(now.getFullYear());
    expect(screen.getByText(month)).toBeTruthy();
    expect(screen.getByText(year)).toBeTruthy();
  });

  it('renders the "Today" pill', async () => {
    await renderScreen();
    expect(screen.getByLabelText('Jump to today')).toBeTruthy();
  });

  it('back button always returns to Today, not whatever screen pushed Calendar', async () => {
    await renderScreen();
    await act(async () => { fireEvent.press(screen.getByLabelText('Back')); });
    // popToTop() (not navigate('Today') or goBack()) — always lands on the
    // initial route regardless of entry depth (PlacesIKnowScreen can also
    // push here), and pops through the same mechanism as goBack() so it
    // doesn't remount Today (KAN-285 — navigate() to an already-in-stack
    // route was remounting it, resetting the proximity engine for no
    // reason).
    expect(mockPopToTop).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalledWith('Today');
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('renders previous and next month navigation buttons', async () => {
    await renderScreen();
    expect(screen.getByLabelText('Previous month')).toBeTruthy();
    expect(screen.getByLabelText('Next month')).toBeTruthy();
  });

  it('navigating to previous month updates the month label', async () => {
    await renderScreen();
    const now   = new Date();
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonth = prevDate.toLocaleString('en-US', { month: 'long' });

    await act(async () => { fireEvent.press(screen.getByLabelText('Previous month')); });
    expect(screen.getByText(prevMonth)).toBeTruthy();
  });

  it('navigating to next month updates the month label', async () => {
    await renderScreen();
    const now   = new Date();
    const nextDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextMonth = nextDate.toLocaleString('en-US', { month: 'long' });

    await act(async () => { fireEvent.press(screen.getByLabelText('Next month')); });
    expect(screen.getByText(nextMonth)).toBeTruthy();
  });

  it('"Today" pill navigates back to the current month after navigating away', async () => {
    await renderScreen();
    const now   = new Date();
    const month = now.toLocaleString('en-US', { month: 'long' });

    await act(async () => { fireEvent.press(screen.getByLabelText('Next month')); });
    await act(async () => { fireEvent.press(screen.getByLabelText('Jump to today')); });
    expect(screen.getByText(month)).toBeTruthy();
  });

  it('shows "Today" status label when current day is selected by default', async () => {
    await renderScreen();
    // Two "Today" texts exist: the "Today" pill and the detail card's status label.
    expect(screen.getAllByText('Today').length).toBeGreaterThanOrEqual(2);
  });

  it('day cell accessibility label includes "today" for the current day', async () => {
    await renderScreen();
    const now = new Date();
    const day = String(now.getDate());
    expect(screen.getByLabelText(new RegExp(`^${day}, today`))).toBeTruthy();
  });

  it('fetches tasks for the current uid (KAN-218 — one-shot, not a live subscription)', async () => {
    await renderScreen();
    expect(mockGetTasksForMonth).toHaveBeenCalledWith('test-uid', expect.any(String));
  });

  it('shows "No tasks" stats line when selected day has no tasks', async () => {
    mockGetTasksForMonth.mockResolvedValue([]);
    await renderScreen();
    expect(screen.getByText('No tasks')).toBeTruthy();
  });

  it('shows the task title and "X of Y done" stats line for today', async () => {
    mockGetTasksForMonth.mockResolvedValue([
      { id: 't1', title: 'Buy groceries', category: 'errands', done: false,
        date: new Date().toISOString().slice(0, 10), createdAt: {} },
    ]);
    await renderScreen();
    expect(screen.getByText('Buy groceries')).toBeTruthy();
    expect(screen.getByText('0 of 1 done · 0%')).toBeTruthy();
  });

  it('shows a category dot only for a task whose category was chosen (KAN-705)', async () => {
    const date = new Date().toISOString().slice(0, 10);
    mockGetTasksForMonth.mockResolvedValue([
      { id: 't1', title: 'Buy groceries', category: 'errands', done: false, date, createdAt: {} },
      { id: 't2', title: 'Buy stamps', done: false, date, createdAt: {} },
    ]);
    await renderScreen();
    expect(screen.getByText('Buy stamps')).toBeTruthy();
    expect(screen.getAllByTestId('calendar-category-dot')).toHaveLength(1);
  });

  it('shows "none completed" stats line for a past day with 0% done', async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const iso = yesterday.toISOString().slice(0, 10);

    mockGetTasksForMonth.mockResolvedValue([
      { id: 't1', title: 'Old task', category: 'errands', done: false, date: iso, createdAt: {} },
    ]);
    await renderScreen();

    // Select yesterday's cell via its accessibility label (day number only — not "today").
    const day = yesterday.getDate();
    fireEvent.press(screen.getByLabelText(`${day}`));
    expect(screen.getByText('1 task · none completed')).toBeTruthy();
  });

  it('does not use text-decoration line-through for completed tasks (uses TitleBristles instead)', async () => {
    mockGetTasksForMonth.mockResolvedValue([
      { id: 't1', title: 'Done task', category: 'errands', done: true,
        date: new Date().toISOString().slice(0, 10), createdAt: {} },
    ]);
    await renderScreen();
    const title = screen.getByText('Done task');
    const flatStyle = Array.isArray(title.props.style)
      ? Object.assign({}, ...title.props.style)
      : title.props.style;
    expect(flatStyle.textDecorationLine).toBeUndefined();
  });

  it('shows retry button when the tasks fetch rejects', async () => {
    mockGetTasksForMonth.mockRejectedValue(new Error('Firestore unavailable'));
    await renderScreen();
    expect(screen.getByLabelText('Try again')).toBeTruthy();
  });

  it('renders an achievement chip for the day an achievement was last earned', async () => {
    const now = new Date();
    const iso = now.toISOString().slice(0, 10);

    mockGetAchievements.mockResolvedValue({
      first_brush: { earnedAt: fakeTimestamp(iso), earnCount: 1, progress: 1, target: 1 },
    });

    await renderScreen();
    expect(screen.getByText('First brush · unlocked')).toBeTruthy();
  });

  describe('trip range band (KAN-234)', () => {
    function flattenStyle(style: unknown): Record<string, unknown> {
      return Array.isArray(style) ? Object.assign({}, ...style) : (style as Record<string, unknown>);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function cellHasTripBand(cellInstance: any): boolean {
      return cellInstance.findAllByType(View).some((v: any) => flattenStyle(v.props.style)?.backgroundColor === '#e8c9a0');
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function tripBandOpacity(cellInstance: any): number | undefined {
      const band = cellInstance.findAllByType(View).find((v: any) => flattenStyle(v.props.style)?.backgroundColor === '#e8c9a0');
      return flattenStyle(band.props.style)?.opacity as number | undefined;
    }
    const trip = {
      id: 'trip-1', destination: 'Faro', placeRef: 'p1', centerLat: 1, centerLng: 2,
      startDate: '2026-06-10', endDate: '2026-06-20', areaRadius: 15_000,
      cacheAreaId: 'ta_1', expiresAt: 0, createdAt: fakeTimestamp('2026-06-01'),
    };

    it('fetches trips for the current uid', async () => {
      await renderScreen();
      expect(mockGetTrips).toHaveBeenCalledWith('test-uid');
    });

    it('marks a day inside a dated trip range, and not one outside it', async () => {
      mockGetTrips.mockResolvedValue([trip]);
      await renderScreen();

      const inRangeCell    = screen.getByLabelText(/^16, today/);
      const outOfRangeCell = screen.getByLabelText('25');
      expect(cellHasTripBand(inRangeCell)).toBe(true);
      expect(cellHasTripBand(outOfRangeCell)).toBe(false);
    });

    it('renders the band faded once the trip has expired, solid while still active', async () => {
      mockGetTrips.mockResolvedValue([trip]); // expiresAt: 0 — already expired
      await renderScreen();
      expect(tripBandOpacity(screen.getByLabelText(/^16, today/))).toBe(0.35);

      mockGetTrips.mockResolvedValue([{ ...trip, expiresAt: new Date('2026-12-01').getTime() }]);
      await renderScreen();
      expect(tripBandOpacity(screen.getByLabelText(/^16, today/))).toBeUndefined();
    });

    it('does not mark any day when the trip has no dates', async () => {
      mockGetTrips.mockResolvedValue([{ ...trip, startDate: undefined, endDate: undefined }]);
      await renderScreen();
      expect(cellHasTripBand(screen.getByLabelText(/^16, today/))).toBe(false);
    });

    it('KAN-246 — an off-grid window never renders a band (no endDate by design)', async () => {
      mockGetTrips.mockResolvedValue([{
        ...trip, kind: 'offgrid', startDate: '2026-06-16', endDate: undefined,
      }]);
      await renderScreen();
      expect(cellHasTripBand(screen.getByLabelText(/^16, today/))).toBe(false);
    });

    it('does not change the selected day stats line — ring/streak math unaffected (regression guard)', async () => {
      mockGetTasksForMonth.mockResolvedValue([
        { id: 't1', title: 'A', category: 'errands', done: true, date: '2026-06-16', createdAt: {} },
      ]);
      mockGetTrips.mockResolvedValue([trip]);
      await renderScreen();
      expect(screen.getByText('1 of 1 done · 100%')).toBeTruthy();
    });
  });

  it('renders an "Open today" CTA only when today is selected', async () => {
    await renderScreen();
    expect(screen.getByLabelText('Open today')).toBeTruthy();
  });

  describe('Trip entry row — "Going somewhere?" state (KAN-243)', () => {
    it('opens the flow with today pre-filled as the trip start when today is selected (default)', async () => {
      await renderScreen();
      await act(async () => {
        fireEvent.press(screen.getByLabelText(/^Plan a trip starting/));
      });
      expect(mockPush).toHaveBeenCalledWith('TripPlanner', { prefillStartDate: '2026-06-16' });
    });

    it('opens the flow with that day pre-filled as the trip start when a future day is selected', async () => {
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('25')); });

      await act(async () => {
        fireEvent.press(screen.getByLabelText(/^Plan a trip starting/));
      });

      expect(mockPush).toHaveBeenCalledWith('TripPlanner', { prefillStartDate: '2026-06-25' });
    });

    it('disables the row entirely when a past day is selected — a past day can\'t be a trip start', async () => {
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('10')); });

      const row = screen.getByLabelText('Plan a trip');
      expect(row.props.accessibilityState?.disabled).toBe(true);

      await act(async () => { fireEvent.press(row); });
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('leaves past/today day-tap selection behavior unchanged (still just selects the day)', async () => {
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('10')); });
      expect(screen.getByText('Past')).toBeTruthy();
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });
  });

  describe('Trip entry row — stored-trip states for a day covered by a trip (KAN-250 / KAN-251)', () => {
    const coveredTrip = {
      id: 'trip-2', destination: 'Faro', placeRef: 'p2', centerLat: 1, centerLng: 2,
      startDate: '2026-06-24', endDate: '2026-06-27', areaRadius: 15_000,
      cacheAreaId: 'ta_2', expiresAt: new Date('2026-07-01').getTime(), createdAt: fakeTimestamp('2026-06-01'),
    };

    it('shows "Off to {destination} soon" + subtitle for a day inside an upcoming trip (today before startDate)', async () => {
      mockGetTrips.mockResolvedValue([coveredTrip]);
      await renderScreen();

      await act(async () => { fireEvent.press(screen.getByLabelText('25')); });

      expect(screen.getByLabelText('Off to Faro soon')).toBeTruthy();
      expect(screen.getByText('Off to Faro soon')).toBeTruthy();
      expect(screen.getByText("I'll know my way around · until Jun 27")).toBeTruthy();
      expect(screen.queryByLabelText(/^Plan a trip starting/)).toBeNull();
      expect(screen.queryByLabelText('Plan a trip')).toBeNull();
    });

    it('navigates to PlacesIKnow (not TripPlanner) when that row is tapped', async () => {
      mockGetTrips.mockResolvedValue([coveredTrip]);
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('25')); });

      await act(async () => {
        fireEvent.press(screen.getByLabelText('Off to Faro soon'));
      });

      expect(mockNavigate).toHaveBeenCalledWith('PlacesIKnow');
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('still shows the normal "Going somewhere?" row for a day NOT covered by any trip', async () => {
      // Trip covers the 28th-29th, not the 25th selected below.
      mockGetTrips.mockResolvedValue([{ ...coveredTrip, startDate: '2026-06-28', endDate: '2026-06-29' }]);
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('25')); });

      expect(screen.getByLabelText(/^Plan a trip starting/)).toBeTruthy();
      expect(screen.queryByLabelText('Off to Faro soon')).toBeNull();
    });

    it('shows the factual "{destination} · until {date}" for today when today falls within the trip\'s dates — no presence claim', async () => {
      // FIXED_NOW is 2026-06-16 — cover today in the trip range.
      mockGetTrips.mockResolvedValue([{ ...coveredTrip, startDate: '2026-06-15', endDate: '2026-06-17' }]);
      await renderScreen();

      expect(screen.getByLabelText('Faro — trip in progress')).toBeTruthy();
      expect(screen.getByText('Faro · until Jun 17')).toBeTruthy();
      expect(screen.queryByText(/^You're in/)).toBeNull();
      expect(screen.queryByText('Off to Faro soon')).toBeNull();
    });

    it('picks the latest-starting trip deterministically when trips overlap a day', async () => {
      const earlierTrip = { ...coveredTrip, id: 'trip-1', destination: 'Lisbon', startDate: '2026-06-20', endDate: '2026-06-26' };
      const laterTrip   = { ...coveredTrip, id: 'trip-2', destination: 'Faro',   startDate: '2026-06-24', endDate: '2026-06-27' };
      // Deliberately fetched in an order where the earlier-starting trip comes last.
      mockGetTrips.mockResolvedValue([laterTrip, earlierTrip]);
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('25')); });

      expect(screen.getByText('Off to Faro soon')).toBeTruthy();
    });
  });

  describe('"Where we\'ve been" — entry row visibility (KAN-257)', () => {
    it('does not render the entry row when there are no past trips', async () => {
      mockGetTrips.mockResolvedValue([]);
      await renderScreen();
      expect(screen.queryByLabelText("See where we've been")).toBeNull();
    });

    it('does not render the entry row for a trip whose dates are still in the future', async () => {
      mockGetTrips.mockResolvedValue([{
        id: 'trip-1', destination: 'Faro', placeRef: 'p1', centerLat: 1, centerLng: 2,
        startDate: '2026-07-01', endDate: '2026-07-10', areaRadius: 15_000,
        cacheAreaId: 'ta_1', expiresAt: new Date('2026-08-01').getTime(), createdAt: fakeTimestamp('2026-06-01'),
      }]);
      await renderScreen();
      expect(screen.queryByLabelText("See where we've been")).toBeNull();
    });

    it('does not render the entry row for an off-grid trip even with valid past dates (kind-based exclusion, not just the dateless filter)', async () => {
      mockGetTrips.mockResolvedValue([{
        id: 'trip-1', destination: 'this area', placeRef: 'p1', centerLat: 1, centerLng: 2,
        kind: 'offgrid', startDate: '2026-05-01', endDate: '2026-05-10', areaRadius: 15_000,
        cacheAreaId: 'ta_1', expiresAt: new Date('2026-06-01').getTime(), createdAt: fakeTimestamp('2026-06-01'),
      }]);
      await renderScreen();
      expect(screen.queryByLabelText("See where we've been")).toBeNull();
    });

    it('renders the entry row when at least one past, non-off-grid trip exists', async () => {
      mockGetTrips.mockResolvedValue([{
        id: 'trip-1', destination: 'Faro', placeRef: 'p1', centerLat: 1, centerLng: 2,
        startDate: '2026-05-01', endDate: '2026-05-10', areaRadius: 15_000,
        cacheAreaId: 'ta_1', expiresAt: new Date('2026-06-01').getTime(), createdAt: fakeTimestamp('2026-04-01'),
      }]);
      await renderScreen();
      expect(screen.getByLabelText("See where we've been")).toBeTruthy();
      expect(screen.getByText("Where we've been")).toBeTruthy();
    });

    it('navigates to WhereWeveBeen with no highlightTripId when the general entry row is tapped', async () => {
      mockGetTrips.mockResolvedValue([{
        id: 'trip-1', destination: 'Faro', placeRef: 'p1', centerLat: 1, centerLng: 2,
        startDate: '2026-05-01', endDate: '2026-05-10', areaRadius: 15_000,
        cacheAreaId: 'ta_1', expiresAt: new Date('2026-06-01').getTime(), createdAt: fakeTimestamp('2026-04-01'),
      }]);
      await renderScreen();
      await act(async () => {
        fireEvent.press(screen.getByLabelText("See where we've been"));
      });
      expect(mockNavigate).toHaveBeenCalledWith('WhereWeveBeen');
    });
  });

  describe('Trip entry row — past-day tap row-state switch (KAN-257)', () => {
    const pastTrip = {
      id: 'trip-1', destination: 'Faro', placeRef: 'p1', centerLat: 1, centerLng: 2,
      startDate: '2026-05-01', endDate: '2026-05-10', areaRadius: 15_000,
      cacheAreaId: 'ta_1', expiresAt: new Date('2026-06-01').getTime(), createdAt: fakeTimestamp('2026-04-01'),
    };

    it('shows "Where we\'ve been · {destination}" for a day inside a past trip\'s range', async () => {
      mockGetTrips.mockResolvedValue([pastTrip]);
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('Previous month')); });
      await act(async () => { fireEvent.press(screen.getByLabelText('5')); });

      expect(screen.getByLabelText('Where we\'ve been — Faro')).toBeTruthy();
      expect(screen.getByText("Where we've been · Faro")).toBeTruthy();
      expect(screen.queryByText('Off to Faro soon')).toBeNull();
      expect(screen.queryByText(/^Faro · until/)).toBeNull();
    });

    it('navigates to WhereWeveBeen with highlightTripId when that row is tapped', async () => {
      mockGetTrips.mockResolvedValue([pastTrip]);
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('Previous month')); });
      await act(async () => { fireEvent.press(screen.getByLabelText('5')); });

      await act(async () => {
        fireEvent.press(screen.getByLabelText('Where we\'ve been — Faro'));
      });

      expect(mockNavigate).toHaveBeenCalledWith('WhereWeveBeen', { highlightTripId: 'trip-1' });
    });

    it('leaves a non-past trip day showing the existing upcoming/active state row, not "Where we\'ve been"', async () => {
      const upcomingTrip = { ...pastTrip, startDate: '2026-06-24', endDate: '2026-06-27', expiresAt: new Date('2026-07-01').getTime() };
      mockGetTrips.mockResolvedValue([upcomingTrip]);
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('25')); });

      expect(screen.getByText('Off to Faro soon')).toBeTruthy();
      expect(screen.queryByText("Where we've been · Faro")).toBeNull();
    });
  });

  describe('origin-day attribution for rolled tasks (KAN-264)', () => {
    it('attributes a rolled undone task to its origin day, not wherever `date` currently points', async () => {
      mockGetTasksForMonth.mockResolvedValue([
        { id: 't1', title: 'Old undone', category: 'errands', done: false,
          date: '2026-06-16', originDate: '2026-06-15', createdAt: {} },
      ]);
      await renderScreen();

      // Origin day (Monday the 15th) shows the task, not empty.
      await act(async () => { fireEvent.press(screen.getByLabelText('15')); });
      expect(screen.getByText('Old undone')).toBeTruthy();
      expect(screen.getByText('1 task · none completed')).toBeTruthy();

      // Today (the 16th, where `date` currently points post-rollover) does NOT
      // show it — it was never a Tuesday intention.
      await act(async () => { fireEvent.press(screen.getByLabelText(/^16, today/)); });
      expect(screen.queryByText('Old undone')).toBeNull();
      expect(screen.getByText('No tasks')).toBeTruthy();
    });

    it('leaves the day in between origin and current date untouched (Mon→Wed roll leaves Tue empty)', async () => {
      mockGetTasksForMonth.mockResolvedValue([
        { id: 't1', title: 'Skipped a day', category: 'errands', done: false,
          date: '2026-06-17', originDate: '2026-06-15', createdAt: {} },
      ]);
      await renderScreen();

      await act(async () => { fireEvent.press(screen.getByLabelText(/^16, today/)); });
      expect(screen.queryByText('Skipped a day')).toBeNull();
      expect(screen.getByText('No tasks')).toBeTruthy();

      await act(async () => { fireEvent.press(screen.getByLabelText('15')); });
      expect(screen.getByText('Skipped a day')).toBeTruthy();
    });

    it('shows a muted "Brushed away on {weekday}" line on the origin day once a rolled task is later completed', async () => {
      mockGetTasksForMonth.mockResolvedValue([
        { id: 't1', title: 'Finally done', category: 'errands', done: true,
          date: '2026-06-16', originDate: '2026-06-15',
          completedAt: fakeTimestamp('2026-06-16'), createdAt: {} },
      ]);
      await renderScreen();

      await act(async () => { fireEvent.press(screen.getByLabelText('15')); });
      expect(screen.getByText('Finally done')).toBeTruthy();
      expect(screen.getByText('Brushed away on Tuesday')).toBeTruthy();
    });

    it('does not show the redemption line for a task that never rolled', async () => {
      mockGetTasksForMonth.mockResolvedValue([
        { id: 't1', title: 'Same-day task', category: 'errands', done: true,
          date: '2026-06-16', completedAt: fakeTimestamp('2026-06-16'), createdAt: {} },
      ]);
      await renderScreen();

      expect(screen.getByText('Same-day task')).toBeTruthy();
      expect(screen.queryByText(/Brushed away on/)).toBeNull();
    });

    it('does not show the redemption line for a rolled task that is still undone', async () => {
      mockGetTasksForMonth.mockResolvedValue([
        { id: 't1', title: 'Still open', category: 'errands', done: false,
          date: '2026-06-16', originDate: '2026-06-15', createdAt: {} },
      ]);
      await renderScreen();

      await act(async () => { fireEvent.press(screen.getByLabelText('15')); });
      expect(screen.getByText('Still open')).toBeTruthy();
      expect(screen.queryByText(/Brushed away on/)).toBeNull();
    });

    it('shows the redemption line immediately after brushing a rolled task, before any refetch (KAN-264 review fix)', async () => {
      mockGetTasksForMonth.mockResolvedValue([
        { id: 't1', title: 'Brush me now', category: 'errands', done: false,
          date: '2026-06-16', originDate: '2026-06-15', createdAt: {} },
      ]);
      await renderScreen();
      await act(async () => { fireEvent.press(screen.getByLabelText('15')); });

      expect(screen.queryByText(/Brushed away on/)).toBeNull();
      await act(async () => { fireEvent.press(screen.getByRole('checkbox')); });

      expect(screen.getByText(/^Brushed away on /)).toBeTruthy();
      expect(mockGetTasksForMonth).toHaveBeenCalledTimes(1); // no refetch triggered the redemption line
    });
  });

  it('toggling a task applies the change locally and brushes it as every screen does (KAN-218, KAN-684 — no live listener to reflect it)', async () => {
    mockGetTasksForMonth.mockResolvedValue([
      { id: 't1', title: 'Buy groceries', category: 'errands', done: false,
        date: new Date().toISOString().slice(0, 10), createdAt: {} },
    ]);
    await renderScreen();

    await act(async () => {
      fireEvent.press(screen.getByRole('checkbox'));
    });

    expect(mockBrushTask).toHaveBeenCalledWith('test-uid', 't1', true, { task: expect.objectContaining({ id: 't1', done: false }) });
  });

  it('a brushed task shows the dab of paint, and undoing takes it away (KAN-640)', async () => {
    mockGetTasksForMonth.mockResolvedValue([
      { id: 't1', title: 'Buy groceries', category: 'errands', done: false,
        date: new Date().toISOString().slice(0, 10), createdAt: {} },
    ]);
    await renderScreen();

    expect(screen.queryByTestId('brush-dab')).toBeNull();
    await act(async () => { fireEvent.press(screen.getByRole('checkbox')); });
    expect(screen.getByTestId('brush-dab')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('checkbox')); });
    expect(screen.queryByTestId('brush-dab')).toBeNull();
  });

  it('reverts the optimistic toggle when the brush fails', async () => {
    mockGetTasksForMonth.mockResolvedValue([
      { id: 't1', title: 'Buy groceries', category: 'errands', done: false,
        date: new Date().toISOString().slice(0, 10), createdAt: {} },
    ]);
    mockBrushTask.mockRejectedValue(new Error('write failed'));
    await renderScreen();

    const checkbox = screen.getByRole('checkbox');
    expect(checkbox.props.accessibilityState.checked).toBe(false);

    await act(async () => {
      fireEvent.press(checkbox);
    });

    expect(mockBrushTask).toHaveBeenCalledWith('test-uid', 't1', true, { task: expect.objectContaining({ id: 't1', done: false }) });
    expect(screen.getByRole('checkbox').props.accessibilityState.checked).toBe(false);
  });
});
