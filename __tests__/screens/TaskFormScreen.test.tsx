/**
 * Unit tests for src/screens/TaskFormScreen.tsx — KAN-143
 *
 * Covers:
 *   - Render: create mode (heading, POI grid, category pills, helper text)
 *   - Render: edit mode (pre-populated title, "Save changes" label)
 *   - "Add it" is never grey: it saves, or says what is missing (KAN-704)
 *   - POI quick-pick: selecting/deselecting tiles
 *   - Save (create): calls addTask with correct payload, navigates back
 *   - Save (edit): calls updateTask, navigates back
 *   - Delete: edit mode only, requires a confirmation dialog
 *   - Go back: calls navigation.goBack
 */

import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Keyboard, ScrollView, StyleSheet } from 'react-native';
import TaskFormScreen from '../../src/screens/TaskFormScreen';
import { COPY } from '../../src/constants/copy';
import { POI_TILE_WIDTH } from '../../src/constants/poiTile';
import { todayISO } from '../../src/utils/date';
import * as dialog from '../../src/services/dialog';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockAddTask               = jest.fn();
const mockUpdateTask            = jest.fn();
const mockDeleteTask            = jest.fn();
const mockAddCategory           = jest.fn();
const mockSubscribeToCategories = jest.fn((..._args: unknown[]) => jest.fn());
const mockGoBack                = jest.fn();
const mockInferPoiForQuickAdd   = jest.fn();
const mockLearnFromUserEdit     = jest.fn();

const mockEditListLines = jest.fn();
const mockGetCategories = jest.fn().mockResolvedValue([]);

jest.mock('../../src/services/firestore', () => ({
  addTask:               jest.fn((...args: unknown[]) => mockAddTask(...args)),
  updateTask:            jest.fn((...args: unknown[]) => mockUpdateTask(...args)),
  editListLines:         jest.fn((...args: unknown[]) => mockEditListLines(...args)),
  deleteTask:            jest.fn((...args: unknown[]) => mockDeleteTask(...args)),
  addCategory:           jest.fn((...args: unknown[]) => mockAddCategory(...args)),
  subscribeToCategories: jest.fn((...args: unknown[]) => mockSubscribeToCategories(...args)),
  getCategories:         jest.fn((...args: unknown[]) => mockGetCategories(...args)),
}));

jest.mock('../../src/services/firestore/tasks', () => ({ getTaskFromServer: jest.fn().mockResolvedValue(null) }));
let mockOnline = true;
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true, default: {}, useNetInfo: () => ({ isConnected: mockOnline, isInternetReachable: mockOnline }),
}));

jest.mock('../../src/services/poiLlm', () => ({
  inferPoiForQuickAdd: (...args: unknown[]) => mockInferPoiForQuickAdd(...args),
  learnFromUserEdit: (...args: unknown[]) => mockLearnFromUserEdit(...args),
}));

jest.mock('../../src/services/placesFunctions', () => ({
  getPlaceDetailsProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  searchNearbyPlacesProxy: jest.fn(),
  searchPlaceTypesProxy: jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy:   jest.fn(),
}));

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(() => ({
    execSync: jest.fn(),
    getFirstSync: jest.fn(),
    getAllSync: jest.fn(() => []),
    runSync: jest.fn(),
  })),
}));

// KAN-280 — notifications.ts transitively imports @notifee/react-native
// (native module, unavailable under Jest) — mocked at the service boundary,
// matching this suite's existing mocking style (see achievements.ts above).
const mockScheduleTaskReminder = jest.fn().mockResolvedValue(undefined);
const mockCancelTaskReminder   = jest.fn().mockResolvedValue(undefined);
const mockRefreshDatedTaskHandoff = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/notifications', () => ({
  scheduleTaskReminder: (...args: unknown[]) => mockScheduleTaskReminder(...args),
  cancelTaskReminder:   (...args: unknown[]) => mockCancelTaskReminder(...args),
}));
jest.mock('../../src/services/datedTaskHandoff', () => ({
  refreshDatedTaskHandoff: (...args: unknown[]) => mockRefreshDatedTaskHandoff(...args),
}));

// KAN-279 — mocked at the service boundary (same style as notifications/
// achievements above) rather than mocking takeMeThere.ts's own transitive
// deps (proximity.ts pulls in notifee/NetInfo/expo-sqlite, unavailable
// under Jest). poiSuggestions.ts (via poiTypeCache.ts) still needs the
// real services/maps/geolocation exports, so those are left unmocked here.
const mockIsTaskFarAway     = jest.fn().mockReturnValue(false);
const mockOpenTakeMeThereMaps  = jest.fn().mockResolvedValue(undefined);
const mockGetTakeMeThereA11yLabel = jest.fn().mockReturnValue('Take me to a Pharmacy');
jest.mock('../../src/services/takeMeThere', () => ({
  isTaskFarAway:           (...args: unknown[]) => mockIsTaskFarAway(...args),
  openTakeMeThereMaps:     (...args: unknown[]) => mockOpenTakeMeThereMaps(...args),
  getTakeMeThereA11yLabel: (...args: unknown[]) => mockGetTakeMeThereA11yLabel(...args),
  isTaskClosedNearby:      (...args: unknown[]) => mockIsTaskClosedNearby(...args),
  getPlacePillA11yLabel:   (poi: string, closed: boolean) => (closed ? `Closed ${poi}` : `Far ${poi}`),
}));
const mockIsTaskClosedNearby = jest.fn().mockReturnValue(false);

// KAN-248 — deleteField is imported directly (not via the src/services/firestore
// barrel) to clear poi/kind when the birthday toggle flips. Mocked as a
// recognizable sentinel so tests can assert it was used without pulling in
// the real @react-native-firebase/firestore native module.
const DELETE_FIELD_SENTINEL = { _deleteField: true };
jest.mock('@react-native-firebase/firestore', () => ({
  deleteField: jest.fn(() => DELETE_FIELD_SENTINEL),
}));

// CategoriesScreen exports CATEGORY_COLORS — provide a stub so the import resolves
jest.mock('../../src/screens/CategoriesScreen', () => ({
  CATEGORY_COLORS: ['#d4855a', '#e8a86a', '#5ba87a', '#5b7fd4', '#8b6bc4'],
}));

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack }),
  useRoute:      () => ({ params: mockRouteParams }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

// KAN-641: location allowed unless a test says otherwise.
const mockAskLocation = jest.fn();
jest.mock('../../src/services/locationAccess', () => ({
  askLocationAfterTask: (...args: unknown[]) => mockAskLocation(...args),
}));
beforeEach(() => { mockAskLocation.mockReset().mockResolvedValue(true); });

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    dark: false,
    palette: {
      bg:         '#fdfdfb',
      surface:    '#f6f5f1',
      surface2:   '#efeeea',
      line:       'rgba(20,20,18,0.08)',
      text:       '#1a1a18',
      muted:      '#8a8a85',
      faint:      '#bdbdb7',
      accent:     '#e8a86a',
      nearTint:   '#fdf7f0',
      nearTint2:  '#f9ede0',
      nearBorder: '#e8c9a0',
      nearText:   '#7a4a20',
    },
  }),
}));

jest.mock('../../src/components/AppIcon', () => {
  const React = require('react');
  const { View } = require('react-native');
  const stub = (props: any) => React.createElement(View, props);
  return {
    CakeIcon:     stub,
    CalendarIcon: stub,
    ChevronLeftIcon: stub,
    ChevronRightIcon: stub,
    ClockIcon:    stub,
    CloseIcon:    stub,
    NavigateIcon: stub,
    PoiIcon:      stub,
  };
});

// ─── Route params helper ──────────────────────────────────────────────────────

type RouteParams = {
  uid: string;
  task?: any;
  initialDate?: string;
  initialTitle?: string;
  initialPoi?: string;
  initialRestaurantFoodType?: string;
  initialRestaurantFoodTypeExplicitlySelected?: boolean;
  initialStoreSubtype?: string;
  initialPoiBrand?: string;
  initialPoiExplicitlySelected?: boolean;
  initialFinancialServiceKind?: string;
  initialFinancialServiceKindExplicitlySelected?: boolean;
  initialGymChoice?: 'chain' | 'name';
  initialGymName?: string;
  initialList?: string[];
  initialStoreSubtypeExplicitlySelected?: boolean;
};

let mockRouteParams: RouteParams = { uid: 'user-123' };

function setRouteParams(params: RouteParams) {
  mockRouteParams = params;
}

/** The button is ready, saves nothing, and says this instead (KAN-704). */
async function expectMissing(line: string, button = 'Add it') {
  const save = screen.getByLabelText(button);
  expect(save.props.accessibilityState?.disabled).toBe(false);
  await act(async () => { fireEvent.press(save); });
  expect(await screen.findByText(line)).toBeTruthy();
  expect(screen.getAllByTestId('missing-line')).toHaveLength(1);
  expect(mockAddTask).not.toHaveBeenCalled();
  expect(mockUpdateTask).not.toHaveBeenCalled();
}
const MISSING = COPY.newTaskSheet.missing;

// ─── Task factory ─────────────────────────────────────────────────────────────

function makeTask(overrides: Partial<any> = {}) {
  return {
    id:        'task-1',
    title:     'Buy milk',
    category:  'errands',
    done:      false,
    poi:       'supermarket',
    date:      '2026-06-03', // legacy date: intentionally not treated as scheduled
    scheduledDate: '2026-06-03',
    createdAt: { seconds: 0, nanoseconds: 0 },
    ...overrides,
  };
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockSubscribeToCategories.mockReturnValue(jest.fn()); // unsubscribe no-op
  mockInferPoiForQuickAdd.mockResolvedValue(null);
  mockLearnFromUserEdit.mockResolvedValue(undefined);
  setRouteParams({ uid: 'user-123' });
});

// ── Create mode ───────────────────────────────────────────────────────────────

describe('TaskFormScreen — create mode', () => {
  it('renders "What do you need?" heading', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('What do you need?')).toBeTruthy();
  });

  it('renders the title input', () => {
    render(<TaskFormScreen />);
    expect(screen.getByLabelText('What do you need?')).toBeTruthy();
  });

  it('renders POI quick-pick tiles (spot-check 6 of the 16)', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('ATM')).toBeTruthy();
    expect(screen.getByText('Café')).toBeTruthy();
    expect(screen.getByText('Supermarket')).toBeTruthy();
    expect(screen.getByText('Pharmacy')).toBeTruthy();
    expect(screen.getByText('Gym')).toBeTruthy();
    expect(screen.getByText('Restaurant')).toBeTruthy();
  });

  it('renders all 4 built-in category pills', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('Work')).toBeTruthy();
    expect(screen.getByText('Health')).toBeTruthy();
    expect(screen.getByText('Errands')).toBeTruthy();
    expect(screen.getByText('Personal')).toBeTruthy();
  });

  it('shows the disabled helper text when canSubmit is false', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('Just the what and the where')).toBeTruthy();
  });

  it('asks for the title when nothing is written', async () => {
    render(<TaskFormScreen />);
    await expectMissing(MISSING.title);
  });
});

// ── Edit mode ────────────────────────────────────────────────────────────────

describe('TaskFormScreen — edit mode', () => {
  beforeEach(() => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
  });

  it('does not learn the saved place from a task reopened before inference finishes', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ title: 'Buy sunscreen', poi: 'pharmacy' }) });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    expect(mockUpdateTask).toHaveBeenCalled();
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });

  it('renders "Change task" heading', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('Change task')).toBeTruthy();
  });

  it('keeps each place type name on one line, in a tile as wide as the add sheet\'s (KAN-675)', () => {
    render(<TaskFormScreen />);
    for (const name of ['Supermarket', 'Mini-market']) {
      // The task's own type is there twice: as the guess tile and in the row.
      for (const tile of screen.getAllByRole('radio', { name })) {
        expect(StyleSheet.flatten(tile.props.style).width).toBe(POI_TILE_WIDTH);
        expect(within(tile).getByText(name).props.numberOfLines).toBe(1);
      }
    }
  });

  it('pre-populates the title field', () => {
    render(<TaskFormScreen />);
    expect(
      screen.getByLabelText('Task title').props.value,
    ).toBe('Buy milk');
  });

  it('"Save changes" button is labeled correctly', () => {
    render(<TaskFormScreen />);
    expect(screen.getByLabelText('Save changes')).toBeTruthy();
  });

  it('shows "Ready to save" helper when both title and POI are already set', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('Ready to save')).toBeTruthy();
  });

  it('renders a non-catalog recommended POI in edit mode', () => {
    setRouteParams({
      uid:  'user-123',
      task: makeTask({ title: 'Visit police', poi: 'police' }),
    });

    render(<TaskFormScreen />);

    expect(screen.getByLabelText(`Police ${COPY.newTaskSheet.poiSuggestionConfirmedSuffix}`)).toBeTruthy();
    expect(screen.getByText('Police')).toBeTruthy();
  });

  it('updates the recommended POI from the dictionary while preserving the saved POI', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('police');
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('Task title'), 'Visit police');

    await act(async () => {
      jest.advanceTimersByTime(350);
      await Promise.resolve();
    });

    let suggestion: ReturnType<typeof screen.getByLabelText>;
    await waitFor(() => {
      suggestion = screen.getByLabelText(`Police ${COPY.newTaskSheet.poiSuggestionConfirmedSuffix}`);
      expect(suggestion).toBeTruthy();
    });
    const suggestionStyle = StyleSheet.flatten(suggestion!.props.style);

    // Offered, not picked: no "my guess?" (KAN-704).
    expect(suggestionStyle.backgroundColor).toBe('#f6f5f1');
    expect(suggestionStyle.borderColor).toBe('#e8c9a0');
    expect(suggestionStyle.borderStyle).not.toBe('dashed');
    expect(screen.queryByText(COPY.newTaskSheet.poiSuggestionHint)).toBeNull();
    expect(screen.getByText('Supermarket').parent?.parent?.props.accessibilityState?.selected).toBe(true);

    jest.useRealTimers();
  });

  it('pre-populates the notes field from existing description', () => {
    setRouteParams({
      uid:  'user-123',
      task: makeTask({ description: 'Remember to check expiry dates' }),
    });
    render(<TaskFormScreen />);
    expect(
      screen.getByPlaceholderText('Add a note, link, or reminder…').props.value,
    ).toBe('Remember to check expiry dates');
  });
});

// ── canSubmit logic ──────────────────────────────────────────────────────────

describe('TaskFormScreen — canSubmit', () => {
  it('enables "Add task" when title and POI are both provided', () => {
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Groceries',
    );
    fireEvent.press(screen.getByText('Supermarket'));
    expect(
      screen.getByLabelText('Add it').props.accessibilityState?.disabled,
    ).toBe(false);
  });

  it('asks for the place when only a title is set', async () => {
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Groceries',
    );
    await expectMissing(MISSING.place);
  });

  it('asks for the title when only a POI is set', async () => {
    render(<TaskFormScreen />);
    fireEvent.press(screen.getByText('ATM'));
    await expectMissing(MISSING.title);
  });

  it('shows "Ready to add" helper once canSubmit is true', () => {
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Get cash',
    );
    fireEvent.press(screen.getByText('ATM'));
    expect(screen.getByText('Ready to add')).toBeTruthy();
  });
});

// ── POI free-text type ────────────────────────────────────────────────────────

describe('TaskFormScreen — POI free-text type', () => {
  it('renders the POI type input with the correct placeholder', () => {
    render(<TaskFormScreen />);
    expect(screen.getByPlaceholderText('A café, a pharmacy, a gym…')).toBeTruthy();
  });

  it('shows Butcher in the local dropdown suggestions', () => {
    render(<TaskFormScreen />);

    fireEvent.changeText(
      screen.getByPlaceholderText('A café, a pharmacy, a gym…'),
      'Butcher',
    );

    expect(screen.getAllByText('Butcher').length).toBeGreaterThan(0);
  });

  it.each([
    ['Financial service', 'Financial service'],
    ['Credit', 'Financial service'],
    ['Currency exchange', 'Currency exchange'],
    ['Money transfer', 'Money transfer'],
  ])('shows %s from the bundled local dictionary', (query, expectedLabel) => {
    render(<TaskFormScreen />);

    fireEvent.changeText(
      screen.getByPlaceholderText('A café, a pharmacy, a gym…'),
      query,
    );

    expect(screen.getByText(expectedLabel)).toBeTruthy();
  });

  it('adjusts the form scroll view for the keyboard', () => {
    render(<TaskFormScreen />);

    expect(screen.getByTestId('task-form-scroll').props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it('enables submit when title + typed POI type are both set', () => {
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Get a croissant',
    );
    fireEvent.changeText(
      screen.getByPlaceholderText('A café, a pharmacy, a gym…'),
      'bakery',
    );
    expect(
      screen.getByLabelText('Add it').props.accessibilityState?.disabled,
    ).toBe(false);
  });

  it('uses typed text as the poi when it names one of our types', async () => {
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Buy aspirin',
    );
    fireEvent.changeText(
      screen.getByPlaceholderText('A café, a pharmacy, a gym…'),
      'pharmacy',
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => {
      expect(mockAddTask).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ poi: 'pharmacy' }),
      );
    });
  });

  it('does not save typed text that names no type of ours — the server would refuse it (KAN-580)', async () => {
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Pick up sushi',
    );
    fireEvent.changeText(
      screen.getByPlaceholderText('A café, a pharmacy, a gym…'),
      'sushi restaurant',
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    expect(mockAddTask).not.toHaveBeenCalled();
  });

  it('prefills a custom POI passed from the sheet', () => {
    setRouteParams({
      uid: 'user-123',
      initialTitle: 'Visit police',
      initialPoi: 'police',
      initialPoiExplicitlySelected: true,
    });

    render(<TaskFormScreen />);

    expect(screen.getByPlaceholderText('A café, a pharmacy, a gym…').props.value).toBe('Police');
    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
  });

  it('keeps an inferred initial poi reinferable during title edits', async () => {
    setRouteParams({
      uid: 'user-123',
      initialTitle: 'Visit police',
      initialPoi: 'police',
      initialPoiExplicitlySelected: false,
    });

    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Call mum');

    await expectMissing(MISSING.place);
  });

  it('preserves an explicitly selected initial poi during title edits', () => {
    setRouteParams({
      uid: 'user-123',
      initialTitle: 'Visit police',
      initialPoi: 'police',
      initialPoiExplicitlySelected: true,
    });

    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Call mum');

    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
  });

  it('saves an explicit choice immediately without learning before the first check', async () => {
    setRouteParams({
      uid: 'user-123', initialTitle: 'Buy sunscreen', initialPoi: 'pharmacy', initialPoiExplicitlySelected: true,
    });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask.mock.calls[0][1].poi).toBe('pharmacy');
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });

  it('saves the list written in the quick to-do (KAN-706)', async () => {
    setRouteParams({
      uid: 'user-123', initialTitle: 'Buy sunscreen', initialPoi: 'pharmacy', initialPoiExplicitlySelected: true, initialList: ['Sunscreen', 'Plasters'],
    });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(Object.values(mockAddTask.mock.calls[0][1].list).map((l: any) => l.text)).toEqual(['Sunscreen', 'Plasters']);
  });

  it('does not learn a previous choice while checking an edited title', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue(['pharmacy', 'supermarket']);
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    const input = screen.getByLabelText('What do you need?');
    fireEvent.changeText(input, 'Buy sunscreen');
    await screen.findByText(MISSING.either);
    fireEvent.press(screen.getByLabelText('Pharmacy'));
    fireEvent.changeText(input, 'Buy sunscreen today');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask.mock.calls[0][1].poi).toBe('pharmacy');
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });

  it('still learns a confirmed choice after checking the title', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy aspirin');
    fireEvent.press(await screen.findByLabelText('Pharmacy, my guess?'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockLearnFromUserEdit).toHaveBeenCalledWith('user-123', 'Buy aspirin', 'pharmacy', 'en');
  });

  it('clears a single guess when the new title needs a choice', async () => {
    mockInferPoiForQuickAdd.mockResolvedValueOnce('pharmacy').mockResolvedValue(['pharmacy', 'supermarket']);
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy aspirin');
    await waitFor(() => expect(screen.getByLabelText('Pharmacy, my guess?')).toBeTruthy());
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy sunscreen');
    await screen.findByText(MISSING.either);
    expect(screen.queryByText('my guess?')).toBeNull();
    await expectMissing(MISSING.either);
    fireEvent.press(screen.getByLabelText('Pharmacy'));
    mockAddTask.mockResolvedValueOnce('new-id');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask.mock.calls[0][1].poi).toBe('pharmacy');
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });

  it('auto-suggests a built-in poi from the title', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');

    await waitFor(() => {
      expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
    });
  });

  it('shows the suggestion tile hint for an inferred guess', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');

    await waitFor(() => {
      expect(screen.getByText('my guess?')).toBeTruthy();
    });
  });

  it('keeps the selected recommendation dashed after confirmation', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');

    await waitFor(() => {
      expect(screen.getByLabelText('Pharmacy, my guess?')).toBeTruthy();
    });

    fireEvent.press(screen.getByLabelText('Pharmacy, my guess?'));

    const suggestion = screen.getByLabelText('Pharmacy suggestion');
    const suggestionStyle = StyleSheet.flatten(suggestion.props.style);

    expect(suggestion.props.accessibilityState?.selected).toBe(true);
    expect(suggestionStyle.borderStyle).toBe('dashed');
    expect(screen.queryByText('my guess?')).toBeNull();
  });

  it('auto-suggests a custom poi from the title', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('police');
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'visit police');

    await waitFor(() => {
      expect(screen.getByPlaceholderText('A café, a pharmacy, a gym…').props.value).toBe('Police');
    });
  });

  it('clears a previous inferred poi immediately when the title changes', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');

    await act(async () => {
      jest.advanceTimersByTime(350);
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
    });

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'call mum');

    expect(screen.queryByText('my guess?')).toBeNull();
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(false);

    jest.useRealTimers();
  });

  it('keeps the inference cleared when title inference rejects', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockRejectedValueOnce(new Error('boom'));
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');

    await act(async () => {
      jest.advanceTimersByTime(350);
      await Promise.resolve();
    });

    await expectMissing(MISSING.place);

    jest.useRealTimers();
  });

  it('selecting a quick-pick tile clears the typed text', () => {
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByPlaceholderText('A café, a pharmacy, a gym…'),
      'florist',
    );
    fireEvent.press(screen.getByText('ATM')); // pick a quick-pick
    expect(
      screen.getByPlaceholderText('A café, a pharmacy, a gym…').props.value,
    ).toBe('');
  });

  it('typing in the free-text field deselects any quick-pick tile', async () => {
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Task',
    );
    fireEvent.press(screen.getByText('ATM')); // select quick-pick
    fireEvent.changeText(
      screen.getByPlaceholderText('A café, a pharmacy, a gym…'),
      'bakery',
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => {
      // typed type wins — NOT 'atm'
      expect(mockAddTask).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ poi: 'bakery' }),
      );
    });
  });
});

// ── POI quick-pick ────────────────────────────────────────────────────────────

describe('TaskFormScreen — POI quick-pick', () => {
  it('selecting a tile includes its type in the addTask payload', async () => {
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Groceries',
    );
    fireEvent.press(screen.getByText('Supermarket')); // type: 'supermarket'
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => {
      expect(mockAddTask).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ poi: 'supermarket' }),
      );
    });
  });

  it('deselecting a tile clears the POI and asks for a place', async () => {
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Get cash',
    );
    fireEvent.press(screen.getByText('ATM')); // select
    expect(
      screen.getByLabelText('Add it').props.accessibilityState?.disabled,
    ).toBe(false);
    fireEvent.press(screen.getByText('ATM')); // deselect
    await expectMissing(MISSING.place);
  });

  it('selecting a second tile replaces the first', async () => {
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Task',
    );
    fireEvent.press(screen.getByText('ATM'));       // poi: 'atm'
    fireEvent.press(screen.getByText('Pharmacy')); // switch to 'pharmacy'
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => {
      expect(mockAddTask).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ poi: 'pharmacy' }),
      );
    });
  });
});

// ── Save — create ─────────────────────────────────────────────────────────────

describe('TaskFormScreen — save (create)', () => {
  it('calls addTask with correct payload and navigates back', async () => {
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Walk the dog',
    );
    fireEvent.press(screen.getByText('Park'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => {
      expect(mockAddTask).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          title:    'Walk the dog',
          done:     false,
          poi:      'park',
        }),
      );
      expect(mockGoBack).toHaveBeenCalled();
    });
  });

  it('trims the title before saving', async () => {
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      '  Walk the dog  ',
    );
    fireEvent.press(screen.getByText('Park'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => {
      expect(mockAddTask).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ title: 'Walk the dog' }),
      );
    });
  });

  it('includes notes as description when set', async () => {
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Groceries',
    );
    fireEvent.press(screen.getByText('Supermarket'));
    fireEvent.changeText(
      screen.getByPlaceholderText('Add a note, link, or reminder…'),
      'Milk, eggs, bread',
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => {
      expect(mockAddTask).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ description: 'Milk, eggs, bread' }),
      );
    });
  });

  it('saves the selected store subtype in create mode', async () => {
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a t-shirt');
    fireEvent.press(screen.getByText('Store'));
    fireEvent.press(screen.getByLabelText('Clothing'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => {
      expect(mockAddTask).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          poi:          'store',
          storeSubtype: 'clothing',
        }),
      );
    });
  });

  it('requires a Store subtype or a recognised Store brand in create mode', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'store', initialPoiExplicitlySelected: true });
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Find a shop');

    await expectMissing(MISSING.shop);

    fireEvent.press(screen.getByLabelText('Clothing'));
    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
  });

  it('infers and saves a Store brand without a Store subtype in create mode', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'store', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy headphones at Worten');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'store', poiBrand: 'Worten',
    })));
    expect(mockAddTask.mock.calls.at(-1)?.[1]).not.toHaveProperty('storeSubtype');
  });

  it('returns to Store type inference when an automatically detected brand is removed from the title', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'store', initialPoiExplicitlySelected: true });
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a shirt at Zara');
    await waitFor(() => expect(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y).props.accessibilityState?.checked).toBe(true));

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a new shirt');

    await waitFor(() => {
      expect(screen.getByLabelText(COPY.newTaskSheet.storeDetailType).props.accessibilityState?.checked).toBe(true);
      expect(screen.getByLabelText('Clothing').props.accessibilityState?.selected).toBe(true);
    });
  });

  it('saves the Store brand received from quick create in More Details', async () => {
    setRouteParams({
      uid: 'user-123',
      initialTitle: 'Buy a charging cable',
      initialPoi: 'store',
      initialPoiBrand: 'Worten',
      initialPoiExplicitlySelected: true,
    });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);

    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });

    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'store', poiBrand: 'Worten',
    })));
    expect(mockAddTask.mock.calls.at(-1)?.[1]).not.toHaveProperty('storeSubtype');
  });

  it('switches a Store from type to brand in create mode without saving a subtype', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'store', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a new shirt');
    fireEvent.press(screen.getByLabelText('Clothing'));
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y));
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.storeBrandPlaceholder), 'Wor');
    fireEvent.press(screen.getByLabelText('Worten'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });

    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'store', poiBrand: 'Worten',
    })));
    expect(mockAddTask.mock.calls.at(-1)?.[1]).not.toHaveProperty('storeSubtype');
  });

  it('switches a Store from brand to type in create mode without saving a brand', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'store', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a new shirt');
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y));
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.storeBrandPlaceholder), 'Wor');
    fireEvent.press(screen.getByLabelText('Worten'));
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailType));
    await waitFor(() => expect(screen.getByLabelText('Clothing').props.accessibilityState?.selected).toBe(true));
    fireEvent.press(screen.getByLabelText('Clothing'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });

    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'store', storeSubtype: 'clothing',
    })));
    expect(mockAddTask.mock.calls.at(-1)?.[1]).not.toHaveProperty('poiBrand');
  });

  it('saves a Financial service kind selected in More Details', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'financial_service', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Sort my finances');
    fireEvent.press(screen.getByLabelText('Consumer credit'));
    await waitFor(() => expect(screen.getByLabelText('Consumer credit').props.accessibilityState?.selected).toBe(true));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'financial_service', financialServiceKind: 'consumer_credit',
    })));
  });

  it('keeps an explicitly cleared Financial service kind generic after a title edit', async () => {
    setRouteParams({
      uid: 'user-123', initialPoi: 'financial_service', initialPoiExplicitlySelected: true,
      initialFinancialServiceKind: 'consumer_credit', initialFinancialServiceKindExplicitlySelected: true,
    });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    expect(screen.getByLabelText('Consumer credit').props.accessibilityState?.selected).toBe(true);
    fireEvent.press(screen.getByLabelText('Consumer credit'));
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Pay Cofidis again');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'financial_service',
    })));
    expect(mockAddTask.mock.calls.at(-1)?.[1]).not.toHaveProperty('financialServiceKind');
  });

  it('hydrates and saves a restaurant food type passed from quick create', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'restaurant', initialPoiExplicitlySelected: true, initialRestaurantFoodType: 'vegetarian' });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    expect(screen.getByLabelText('Vegetarian').props.accessibilityState?.selected).toBe(true);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Have dinner');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'restaurant', restaurantFoodType: 'vegetarian',
    })));
  });

  it('picks the cuisine a title names (KAN-683)', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'restaurant', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Eat Chinese food');
    expect(screen.getByLabelText('Asian').props.accessibilityState?.selected).toBe(true);
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'restaurant', restaurantFoodType: 'asian',
    })));
  });

  it('keeps a cuisine cleared on quick create cleared (KAN-683)', () => {
    setRouteParams({
      uid: 'user-123', initialPoi: 'restaurant', initialPoiExplicitlySelected: true,
      initialTitle: 'Eat Chinese food', initialRestaurantFoodTypeExplicitlySelected: true,
    });
    render(<TaskFormScreen />);
    expect(screen.getByLabelText('Asian').props.accessibilityState?.selected).toBe(false);
  });

  it('saves a Gym task as any gym, with no chain, by default (KAN-544)', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'gym', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    expect(screen.getByText('Which gym?')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBeFalsy();
    expect(screen.queryByLabelText('Solinca')).toBeNull();
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalled());
    const saved = mockAddTask.mock.calls[0][1];
    expect(saved.poi).toBe('gym');
    expect(saved).not.toHaveProperty('poiBrand');
  });

  it('requires and saves a canonical Gym brand once "A chain" is chosen', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'gym', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('A specific chain'));
    await expectMissing(MISSING.gym);
    fireEvent.press(screen.getByLabelText('Solinca'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'gym', poiBrand: 'Solinca',
    })));
  });

  it('going back to "Any gym" drops the chain that was picked', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'gym', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('A specific chain'));
    fireEvent.press(screen.getByLabelText('Solinca'));
    fireEvent.press(screen.getByLabelText('Any gym, not a particular chain'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalled());
    expect(mockAddTask.mock.calls[0][1]).not.toHaveProperty('poiBrand');
  });

  it('opens on "A chain", chain list showing and the chain asked for, when the sheet had it chosen with none picked (KAN-544)', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'gym', initialPoiExplicitlySelected: true, initialGymChoice: 'chain' });
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    expect(screen.getByLabelText('Solinca')).toBeTruthy();
    await expectMissing(MISSING.gym);
  });

  it('create → reopen → edit: a saved "Any gym" stays any gym even when the title names a chain (KAN-544)', async () => {
    // Create: the title names a chain, the user chooses "Any gym" on purpose.
    setRouteParams({ uid: 'user-123', initialPoi: 'gym', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    const created = render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Solinca tonight');
    fireEvent.press(screen.getByLabelText('Any gym, not a particular chain'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalled());
    const saved = mockAddTask.mock.calls[0][1];
    expect(saved).not.toHaveProperty('poiBrand');
    created.unmount();

    // Reopen the saved task and edit something unrelated.
    setRouteParams({ uid: 'user-123', task: makeTask({ ...saved, id: 'new-id' }) });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    expect(screen.queryByLabelText('Solinca')).toBeNull();
    fireEvent.changeText(screen.getByTestId('task-form-notes'), 'bring a towel');
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });

    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalled());
    const update = mockUpdateTask.mock.calls[0][2];
    expect(update.poiBrand).toBe(DELETE_FIELD_SENTINEL);
    expect(update.description).toBe('bring a towel');
    // KAN-644: an edit never says whether the task is done, so a stale one
    // cannot un-brush it.
    expect(update).not.toHaveProperty('done');
  });

  it('saves a gym with the name typed for "Your gym", and no chain (KAN-544)', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'gym', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Walk there');
    fireEvent.press(screen.getByLabelText('A gym you name'));
    await expectMissing(MISSING.gym);
    fireEvent.changeText(screen.getByLabelText("Your gym's name"), 'Walk to Fitness');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalled());
    const saved = mockAddTask.mock.calls[0][1];
    expect(saved).toEqual(expect.objectContaining({ poi: 'gym', poiNameQuery: 'Walk to Fitness' }));
    expect(saved).not.toHaveProperty('poiBrand');
  });

  it('reopens a saved "Your gym" with its name, and an unrelated edit keeps it (KAN-544)', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'gym', title: 'Solinca tonight', poiNameQuery: 'Walk to Fitness' }) });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    expect(screen.getByLabelText("Your gym's name").props.value).toBe('Walk to Fitness');
    expect(screen.queryByLabelText('Solinca')).toBeNull();
    fireEvent.changeText(screen.getByTestId('task-form-notes'), 'bring a towel');
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalled());
    const update = mockUpdateTask.mock.calls[0][2];
    expect(update.poiNameQuery).toBe('Walk to Fitness');
    expect(update.poiBrand).toBe(DELETE_FIELD_SENTINEL);
  });

  it('editing "Your gym" into "A chain" clears the typed name, and into "Any gym" too (KAN-544)', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'gym', poiNameQuery: 'Walk to Fitness' }) });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    fireEvent.press(screen.getByLabelText('A specific chain'));
    fireEvent.press(screen.getByLabelText('Solinca'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalled());
    const update = mockUpdateTask.mock.calls[0][2];
    expect(update.poiBrand).toBe('Solinca');
    expect(update.poiNameQuery).toBe(DELETE_FIELD_SENTINEL);
  });

  it('a gym title that names a chain starts on "A chain" with it suggested', () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'gym', initialPoiExplicitlySelected: true });
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Solinca tonight');
    expect(screen.getByLabelText('Solinca')).toBeTruthy();
  });

  it('requires and saves a canonical Bank brand in create mode', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'bank', initialPoiExplicitlySelected: true });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Visit my bank');
    await expectMissing(MISSING.bank);
    fireEvent.changeText(screen.getByLabelText('Search a bank'), 'novo');
    fireEvent.press(screen.getByLabelText('Novo Banco'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({
      poi: 'bank', poiBrand: 'Novo Banco',
    })));
  });

  it('asks for the bank after an unknown typed brand', async () => {
    setRouteParams({ uid: 'user-123', initialPoi: 'bank', initialPoiExplicitlySelected: true });
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Visit my bank');
    fireEvent.changeText(screen.getByLabelText('Search a bank'), 'A made-up bank');

    expect(screen.getByText("I don't know that bank yet — choose one from the list.")).toBeTruthy();
    await expectMissing(MISSING.bank);
  });
});

// ── Save — edit ───────────────────────────────────────────────────────────────

describe('TaskFormScreen — save (edit)', () => {
  beforeEach(() => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
  });

  it('adds, corrects and removes things in the list of a saved task (KAN-706)', async () => {
    const list = { a: { text: 'Milk', at: 1, painted: true }, b: { text: 'Egs', at: 2 }, c: { text: 'Rice', at: 3 } };
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'supermarket', list }) });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    expect(screen.getByText('Your shopping list')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('task-form-line-b'), '');
    fireEvent.changeText(screen.getByTestId('task-form-line-b'), 'Eggs');
    fireEvent.press(screen.getByLabelText('Remove: Rice'));
    // Still in the field when saving.
    fireEvent.changeText(screen.getByTestId('task-form-list-field'), 'Salt');
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    const [, id, before, after] = mockEditListLines.mock.calls.at(-1);
    expect([id, before]).toEqual(['task-1', list]);
    expect(after).toMatchObject({ a: list.a, b: { text: 'Eggs', at: 2 } });
    expect(Object.values(after).map((l: any) => l.text)).toEqual(['Milk', 'Eggs', 'Salt']);
  });

  // KAN-706: the list belongs to the place it was written for.
  const LIST = { a: { text: 'Milk', at: 1 }, b: { text: 'Eggs', at: 2 } };
  const editList = () => {
    mockEditListLines.mockClear();
    mockUpdateTask.mockClear().mockResolvedValueOnce(undefined);
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'supermarket', list: LIST }) });
    render(<TaskFormScreen />);
  };
  const pick = (type: string) => fireEvent.press(screen.getByLabelText(type));
  const save = async () => {
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    return mockUpdateTask.mock.calls[0][2];
  };

  it('with something painted the place stays, and says why, until that thing is out (KAN-713)', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'supermarket', list: { ...LIST, a: { ...LIST.a, painted: true } } }) });
    mockUpdateTask.mockClear().mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    expect(screen.getByText('Supermarket')).toBeTruthy();
    expect(screen.getByText(COPY.taskList.placeStays)).toBeTruthy();
    expect(screen.queryByTestId('poi-row')).toBeNull();
    expect(screen.queryByLabelText('Mark as a birthday')).toBeNull();
    fireEvent.changeText(screen.getByLabelText('Task title'), 'Coffee with Ana');
    fireEvent.press(screen.getByLabelText('Remove: Eggs'));
    expect(screen.queryByTestId('poi-row')).toBeNull();
    expect(await save()).toMatchObject({ title: 'Coffee with Ana', poi: 'supermarket' });
    fireEvent.press(screen.getByLabelText('Remove: Milk'));
    expect(screen.getByTestId('poi-row')).toBeTruthy();
    expect(screen.queryByText(COPY.taskList.placeStays)).toBeNull();
  });

  it('a haircut with something painted can\'t become another kind of haircut place (KAN-713)', () => {
    const kinds = () => screen.queryByLabelText('Barbershop');
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'haircut', list: LIST }) });
    const { unmount } = render(<TaskFormScreen />);
    expect(kinds()).toBeTruthy();
    unmount();
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'haircut', list: { a: { ...LIST.a, painted: true } } }) });
    render(<TaskFormScreen />);
    expect(kinds()).toBeNull();
  });

  it('another place hides the list, and going back before saving brings it back as it was', async () => {
    editList();
    fireEvent.changeText(screen.getByTestId('task-form-list-field'), 'Salt');
    pick('Café');
    expect(screen.queryByTestId('task-form-list')).toBeNull();
    pick('Supermarket');
    expect(screen.getByTestId('task-form-list-field').props.value).toBe('Salt');
    expect(await save()).not.toHaveProperty('list');
    const after = mockEditListLines.mock.calls[0][3];
    expect(after).toMatchObject(LIST);
    expect(Object.values(after).map((l: any) => l.text)).toEqual(['Milk', 'Eggs', 'Salt']);
  });

  it.each(['constructor', '__proto__'])('a place typed as "%s" is a place with no list', typed => {
    setRouteParams({ uid: 'user-123' });
    render(<TaskFormScreen />);
    const place = screen.getByPlaceholderText('A café, a pharmacy, a gym…');
    fireEvent.changeText(place, typed);
    expect(place.props.value).toBe(typed);
    expect(screen.queryByTestId('task-form-list')).toBeNull();
  });

  it('the list takes no changes while the form is saving', async () => {
    let reminded!: () => void;
    mockScheduleTaskReminder.mockReturnValueOnce(new Promise<void>(resolve => { reminded = resolve; }));
    mockUpdateTask.mockClear().mockResolvedValueOnce(undefined);
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'supermarket', list: LIST, scheduledDate: '2099-01-02', time: '10:00' }) });
    render(<TaskFormScreen />);
    expect(screen.getByTestId('task-form-list-field').props.editable).toBe(true);
    await save();
    expect(screen.getByTestId('task-form-list-field').props.editable).toBe(false);
    expect(screen.getByTestId('task-form-line-b').props.editable).toBe(false);
    fireEvent.press(screen.getByLabelText('Remove: Eggs'));
    expect(screen.getByTestId('task-form-line-b')).toBeTruthy();
    await act(async () => { reminded(); });
  });

  it('a line with no words left, painted after another phone took it out, never stops a save', async () => {
    mockEditListLines.mockClear();
    mockUpdateTask.mockClear().mockResolvedValueOnce(undefined);
    const list = { ...LIST, gone: { painted: true } };
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'supermarket', list }) });
    render(<TaskFormScreen />);
    expect(screen.queryByTestId('task-form-line-gone')).toBeNull();
    await save();
    expect(mockEditListLines).toHaveBeenCalledWith('user-123', 'task-1', list, LIST, expect.any(String));
  });

  it('supermarket and mini market share the list', async () => {
    editList();
    pick('Mini-market');
    expect(screen.getByTestId('task-form-line-a').props.value).toBe('Milk');
    expect(await save()).not.toHaveProperty('list');
    expect(mockEditListLines).toHaveBeenCalledWith('user-123', 'task-1', LIST, LIST, 'supermarket');
  });

  it('saved as a café, the list is gone', async () => {
    editList();
    pick('Café');
    expect(await save()).toMatchObject({ poi: 'cafe', list: DELETE_FIELD_SENTINEL });
    expect(mockEditListLines).not.toHaveBeenCalled();
  });

  it('saved as a pharmacy, only the list written for it is saved', async () => {
    editList();
    pick('Pharmacy');
    expect(screen.queryByTestId('task-form-line-a')).toBeNull();
    fireEvent.changeText(screen.getByTestId('task-form-list-field'), 'Plasters');
    const { list } = await save();
    expect(Object.values(list).map((l: any) => l.text)).toEqual(['Plasters']);
    expect(mockEditListLines).not.toHaveBeenCalled();
  });

  describe('shared with a friend (KAN-711)', () => {
    const NEEDS = COPY.taskList.needsConnection;
    afterEach(() => { mockOnline = true; });
    const openShared = (more = {}) => {
      mockEditListLines.mockClear();
      mockGoBack.mockClear();
      mockUpdateTask.mockReset().mockResolvedValue(undefined);
      setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'supermarket', list: LIST, sharedWith: { uid: 'ana', state: 'accepted' }, ...more } as never) });
      render(<TaskFormScreen />);
    };

    it('the list is saved on this phone like any other, and what was not touched here is left alone', async () => {
      openShared();
      fireEvent.changeText(screen.getByTestId('task-form-line-b'), 'Six eggs');
      fireEvent.press(screen.getByLabelText('Remove: Milk'));
      fireEvent.changeText(screen.getByTestId('task-form-list-field'), 'Salt');
      const saved = await save();
      const [uid, id, before, after, poi] = mockEditListLines.mock.calls[0];
      expect([uid, id, before, poi]).toEqual(['user-123', 'task-1', LIST, 'supermarket']);
      expect(Object.values(after).map((l: any) => l.text)).toEqual(['Six eggs', 'Salt']);
      // The friend's own change to them is not written over.
      for (const key of ['list', 'title', 'poi']) { expect(saved).not.toHaveProperty(key); }
      expect(mockGoBack).toHaveBeenCalled();
    });

    it('offline: the line instead of the field, the things stay as they are, and the title still saves', async () => {
      mockOnline = false;
      openShared();
      expect(screen.getByText(NEEDS)).toBeTruthy();
      expect(screen.queryByTestId('task-form-list-field')).toBeNull();
      expect(screen.getByTestId('task-form-line-b').props.editable).toBe(false);
      fireEvent.press(screen.getByLabelText('Remove: Eggs'));
      expect(screen.getByTestId('task-form-line-b')).toBeTruthy();
      fireEvent.changeText(screen.getByLabelText('Task title'), 'Market');
      expect(await save()).toMatchObject({ title: 'Market' });
    });

    it('offline, another place would end the list: not saved, and the screen says why', async () => {
      mockOnline = false;
      openShared();
      pick('Café');
      await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
      expect(screen.getByText(NEEDS)).toBeTruthy();
      expect(mockUpdateTask).not.toHaveBeenCalled();
      expect(mockGoBack).not.toHaveBeenCalled();
    });

    it('offline, one not shared changes as always', async () => {
      mockOnline = false;
      openShared({ sharedWith: undefined });
      expect(screen.queryByText(NEEDS)).toBeNull();
      fireEvent.press(screen.getByLabelText('Remove: Eggs'));
      await save();
      expect(mockEditListLines).toHaveBeenCalled();
    });

    it('another place ends the list with the place, in one save', async () => {
      openShared();
      pick('Café');
      expect(await save()).toMatchObject({ poi: 'cafe', list: DELETE_FIELD_SENTINEL });
      expect(mockEditListLines).not.toHaveBeenCalled();
    });

    it('at 20 things adding is not offered, until one is taken out', async () => {
      const list = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`n${i}`, { text: `Thing ${i}`, at: i }]));
      openShared({ list });
      expect(screen.getByText(COPY.taskList.sharedFull)).toBeTruthy();
      expect(screen.queryByTestId('task-form-list-field')).toBeNull();
      expect(screen.getByTestId('task-form-line-n3').props.editable).toBe(true);
      fireEvent.press(screen.getByLabelText('Remove: Thing 3'));
      expect(screen.queryByText(COPY.taskList.sharedFull)).toBeNull();
      // A paste with no room for all of it is not taken.
      fireEvent.changeText(screen.getByTestId('task-form-list-field'), 'Rice, salt');
      expect(screen.getByTestId('task-form-list-field').props.value).toBe('');
      expect(screen.getByText(COPY.taskList.sharedFull)).toBeTruthy();
      fireEvent.changeText(screen.getByTestId('task-form-list-field'), 'Rice');
      await save();
      expect(Object.values(mockEditListLines.mock.calls[0][3]).slice(-1).map((l: any) => l.text)).toEqual(['Rice']);
    });
  });

  it('left without saving, nothing changes', () => {
    editList();
    pick('Café');
    fireEvent.press(screen.getByLabelText('Go back'));
    expect(mockUpdateTask).not.toHaveBeenCalled();
    expect(mockEditListLines).not.toHaveBeenCalled();
  });

  it('shows the list for the four kinds of place, and for any task that has one (KAN-706)', () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'pharmacy' }) });
    const { unmount } = render(<TaskFormScreen />);
    expect(screen.getByText('What do you need from there?')).toBeTruthy();
    unmount();
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'cafe' }) });
    const cafe = render(<TaskFormScreen />);
    expect(screen.queryByTestId('task-form-list')).toBeNull();
    cafe.unmount();
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'cafe', list: { a: { text: 'Beans', at: 1 } } }) });
    render(<TaskFormScreen />);
    expect(screen.getByTestId('task-form-line-a').props.value).toBe('Beans');
  });

  it('calls updateTask (not addTask) and navigates back', async () => {
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    fireEvent.changeText(
      screen.getByLabelText('Task title'),
      'Buy oat milk',
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Save changes'));
    });
    await waitFor(() => {
      expect(mockUpdateTask).toHaveBeenCalledWith(
        'user-123',
        'task-1',
        expect.objectContaining({ title: 'Buy oat milk' }),
      );
      expect(mockAddTask).not.toHaveBeenCalled();
      expect(mockGoBack).toHaveBeenCalled();
    });
  });

  it('editing a chain gym into "Any gym" clears its brand', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'gym', poiBrand: 'Solinca' }) });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    expect(screen.getByLabelText('Solinca')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Any gym, not a particular chain'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalledWith(
      'user-123', 'task-1', expect.objectContaining({ poiBrand: DELETE_FIELD_SENTINEL }),
    ));
  });

  it('hydrates and updates the store subtype in edit mode', async () => {
    setRouteParams({
      uid: 'user-123',
      task: makeTask({ poi: 'store', storeSubtype: 'clothing' }),
    });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);

    expect(screen.getByLabelText('Clothing').props.accessibilityState?.selected).toBe(true);
    fireEvent.press(screen.getByLabelText('Electronics'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Save changes'));
    });

    await waitFor(() => {
      expect(mockUpdateTask).toHaveBeenCalledWith(
        'user-123',
        'task-1',
        expect.objectContaining({
          poi:          'store',
          storeSubtype: 'electronics',
        }),
      );
    });
  });

  it('hydrates and updates a canonical Bank brand in edit mode', async () => {
    setRouteParams({
      uid: 'user-123',
      task: makeTask({ poi: 'bank', poiBrand: 'Novo Banco' }),
    });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);

    expect(screen.getByLabelText('Search a bank').props.value).toBe('Novo Banco');
    fireEvent.changeText(screen.getByLabelText('Search a bank'), 'sant');
    fireEvent.press(screen.getByLabelText('Santander'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });

    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalledWith('user-123', 'task-1', expect.objectContaining({
      poi: 'bank', poiBrand: 'Santander',
    })));
  });

  it('requires an existing generic Store task to gain a specific detail before saving', async () => {
    setRouteParams({
      uid: 'user-123',
      task: makeTask({ poi: 'store', storeSubtype: 'any' }),
    });
    render(<TaskFormScreen />);

    await expectMissing(MISSING.shop, 'Save changes');

    fireEvent.press(screen.getByLabelText('Clothing'));
    expect(screen.getByLabelText('Save changes').props.accessibilityState?.disabled).toBe(false);
  });

  it('switches a Store from type to brand in edit mode and deletes the old subtype', async () => {
    setRouteParams({
      uid: 'user-123',
      task: makeTask({ poi: 'store', storeSubtype: 'clothing' }),
    });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y));
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.storeBrandPlaceholder), 'Wor');
    fireEvent.press(screen.getByLabelText('Worten'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });

    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalledWith('user-123', 'task-1', expect.objectContaining({
      poi: 'store', poiBrand: 'Worten', storeSubtype: DELETE_FIELD_SENTINEL,
    })));
  });

  it('switches a Store from brand to type in edit mode and deletes the old brand', async () => {
    setRouteParams({
      uid: 'user-123',
      task: makeTask({ poi: 'store', poiBrand: 'Worten' }),
    });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailType));
    fireEvent.press(screen.getByLabelText('Clothing'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });

    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalledWith('user-123', 'task-1', expect.objectContaining({
      poi: 'store', storeSubtype: 'clothing', poiBrand: DELETE_FIELD_SENTINEL,
    })));
  });
});

// ── Task reminder scheduling (KAN-280) ──────────────────────────────────────

describe('TaskFormScreen — reminder scheduling', () => {
  it('create: does NOT schedule a reminder when no time was set', async () => {
    // Driving the MiniTimePicker to actually pick a time is covered by
    // MiniTimePicker.test.tsx; the edit-mode test below confirms the create/edit
    // wiring end-to-end via an existing time. This test only needs to confirm
    // the `if (time.trim())` guard around scheduleTaskReminder in the create path.
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Walk the dog');
    fireEvent.press(screen.getByText('Park'));

    fireEvent.press(screen.getAllByLabelText('Around when?')[0]);
    const today = new Date();
    fireEvent.press(screen.getByLabelText(
      `${COPY.calendar.monthNamesFull[today.getMonth()]} ${today.getDate()}, ${today.getFullYear()}`,
    ));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalled());
    expect(mockScheduleTaskReminder).not.toHaveBeenCalled();
  });

  it('create: schedules a reminder for the new task id when a time is picked', async () => {
    // Force 24h columns so the picker's testIDs are deterministic regardless
    // of the test environment's default ICU locale.
    const intlSpy = jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(((..._args: ConstructorParameters<typeof Intl.DateTimeFormat>) => ({
      resolvedOptions: () => ({ hour12: false }),
    })) as unknown as typeof Intl.DateTimeFormat);

    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Walk the dog');
    fireEvent.press(screen.getByText('Park'));

    // A time can only be set after the user explicitly chooses a date.
    fireEvent.press(screen.getAllByLabelText('Around when?')[0]);
    const today = new Date();
    fireEvent.press(screen.getByLabelText(
      `${COPY.calendar.monthNamesFull[today.getMonth()]} ${today.getDate()}, ${today.getFullYear()}`,
    ));
    // Both the date and time fields share the "Around when?" label — the
    // time field is the second one.
    fireEvent.press(screen.getAllByLabelText('Around when?')[1]);
    fireEvent.press(screen.getByTestId('time-hour24-14'));
    fireEvent.press(screen.getByTestId('time-minute-30'));

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    await waitFor(() => {
      expect(mockScheduleTaskReminder).toHaveBeenCalledWith({
        taskId:    'new-id',
        taskTitle: 'Walk the dog',
        date:      todayISO(),
        time:      '14:30',
      });
    });

    intlSpy.mockRestore();
  });

  it('edit: reschedules the reminder with the task\'s id, title, date, and time', async () => {
    mockUpdateTask.mockResolvedValueOnce(undefined);
    setRouteParams({ uid: 'user-123', task: makeTask({ time: '14:00' }) });
    render(<TaskFormScreen />);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Save changes'));
    });
    await waitFor(() => {
      expect(mockScheduleTaskReminder).toHaveBeenCalledWith({
        taskId:    'task-1',
        taskTitle: 'Buy milk',
        date:      '2026-06-03',
        time:      '14:00',
      });
    });
  });

  it('edit: calling scheduleTaskReminder with an empty time is how a cleared time cancels the reminder (no-ops downstream)', async () => {
    mockUpdateTask.mockResolvedValueOnce(undefined);
    setRouteParams({ uid: 'user-123', task: makeTask() }); // no `time` field
    render(<TaskFormScreen />);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Save changes'));
    });
    await waitFor(() => {
      expect(mockCancelTaskReminder).toHaveBeenCalledWith('task-1');
    });
  });

  it('delete: cancels the task\'s reminder', async () => {
    mockDeleteTask.mockResolvedValueOnce(undefined);
    setRouteParams({ uid: 'user-123', task: makeTask({ time: '14:00' }) });
    const dialogSpy = mockDialogPress('Delete');
    render(<TaskFormScreen />);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Delete task'));
    });
    await waitFor(() => {
      expect(mockDeleteTask).toHaveBeenCalledWith('user-123', 'task-1');
      expect(mockCancelTaskReminder).toHaveBeenCalledWith('task-1');
    });
    dialogSpy.mockRestore();
  });
});

/** Presses whichever dialog button matches `label`, mimicking the user tapping it. */
function mockDialogPress(label: string) {
  return jest
    .spyOn(dialog, 'showDialog')
    .mockImplementation(({ actions }) => {
      actions.find(a => a.label === label)?.onPress?.();
    });
}

// ── Go back ───────────────────────────────────────────────────────────────────

describe('TaskFormScreen — go back', () => {
  it('calls navigation.goBack when the back button is pressed', () => {
    render(<TaskFormScreen />);
    fireEvent.press(screen.getByLabelText('Go back'));
    expect(mockGoBack).toHaveBeenCalled();
  });
});

// ── Delete (edit mode) ────────────────────────────────────────────────────────

describe('TaskFormScreen — delete (edit mode)', () => {
  beforeEach(() => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
  });

  it('shows a "Delete task" button in edit mode', () => {
    render(<TaskFormScreen />);
    expect(screen.getByLabelText('Delete task')).toBeTruthy();
  });

  it('does NOT show a "Delete task" button in create mode', () => {
    setRouteParams({ uid: 'user-123' });
    render(<TaskFormScreen />);
    expect(screen.queryByLabelText('Delete task')).toBeNull();
  });

  it('calls deleteTask + goBack after user confirms', async () => {
    mockDeleteTask.mockResolvedValueOnce(undefined);

    const dialogSpy = mockDialogPress('Delete');

    render(<TaskFormScreen />);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Delete task'));
    });
    await waitFor(() => {
      expect(mockDeleteTask).toHaveBeenCalledWith('user-123', 'task-1');
      expect(mockGoBack).toHaveBeenCalled();
    });

    dialogSpy.mockRestore();
  });

  it('does NOT call deleteTask when user cancels the confirmation', async () => {
    const dialogSpy = jest
      .spyOn(dialog, 'showDialog')
      .mockImplementation(({ actions }) => {
        // The confirmation must offer a Cancel button, or this test proves nothing.
        const cancel = actions.find(x => x.label === 'Cancel');
        expect(cancel?.kind).toBe('primary');
        cancel?.onPress?.();
      });

    render(<TaskFormScreen />);
    fireEvent.press(screen.getByLabelText('Delete task'));
    expect(mockDeleteTask).not.toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();

    dialogSpy.mockRestore();
  });
});

// ── KAN-149 copy pass ────────────────────────────────────────────────────────

describe('TaskFormScreen — KAN-149 copy', () => {
  it('POI question reads "Where does this happen?" with no "required" marker', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('Where does this happen?')).toBeTruthy();
    expect(screen.queryByText(/required/i)).toBeNull();
  });

  it('no "TASK" section label is rendered (header + placeholder already ask it)', () => {
    render(<TaskFormScreen />);
    expect(screen.queryByText('TASK')).toBeNull();
  });

  it('category question reads "Which part of your life?" with "(optional)"', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('Which part of your life?')).toBeTruthy();
  });

  it('time question starts without a date, so the task remains active until the user explicitly dates it', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('Around when?')).toBeTruthy();
    expect(screen.getAllByText('No date')).toHaveLength(2);
  });

  it('renders a rotating example as the title input\'s faux placeholder in create mode', () => {
    render(<TaskFormScreen />);
    expect(screen.getByText('Pick up toothpaste…')).toBeTruthy();
  });

  it('does not render a rotating placeholder in edit mode', () => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
    render(<TaskFormScreen />);
    expect(screen.queryByText('Pick up toothpaste…')).toBeNull();
  });
});

// ── KAN-149 confirmation toast ───────────────────────────────────────────────

describe('TaskFormScreen — confirmation toast', () => {
  it('shows the toast after a successful create add', async () => {
    const { useToastStore } = require('../../src/store/toastStore');
    useToastStore.setState({ message: null });

    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Walk the dog');
    fireEvent.press(screen.getByText('Park'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(useToastStore.getState().message).toBe("Got it. I'll keep an eye out.");
    // KAN-641 — a task with a place is what brings the location question.
    expect(mockAskLocation).toHaveBeenCalledWith(true);
  });

  it('does not show the toast after an edit/update', async () => {
    const { useToastStore } = require('../../src/store/toastStore');
    useToastStore.setState({ message: null });

    setRouteParams({ uid: 'user-123', task: makeTask() });
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('Task title'), 'Buy oat milk');
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Save changes'));
    });

    expect(useToastStore.getState().message).toBeNull();
  });
});

// ── Birthday toggle (KAN-248) ───────────────────────────────────────────────

describe('TaskFormScreen — birthday toggle (KAN-248)', () => {
  afterEach(() => {
    jest.mocked(dialog.showDialog).mockRestore?.();
  });

  it('does not render the birthday toggle in create mode', () => {
    setRouteParams({ uid: 'user-123' });
    render(<TaskFormScreen />);
    expect(screen.queryByLabelText('Mark as a birthday')).toBeNull();
  });

  it('renders the birthday toggle in edit mode, unchecked for a normal task', () => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
    render(<TaskFormScreen />);
    const toggle = screen.getByLabelText('Mark as a birthday');
    expect(toggle.props.accessibilityState?.checked).toBe(false);
  });

  it('renders the toggle pre-checked when editing an existing birthday task', () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ kind: 'birthday', poi: undefined }) });
    render(<TaskFormScreen />);
    const toggle = screen.getByLabelText('Mark as a birthday');
    expect(toggle.props.accessibilityState?.checked).toBe(true);
  });

  it('shows a warning before turning the toggle on, and does nothing if cancelled', () => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
    const dialogSpy = mockDialogPress('Cancel');
    render(<TaskFormScreen />);

    fireEvent.press(screen.getByLabelText('Mark as a birthday'));

    expect(dialogSpy).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mark this as a birthday?' }));
    expect(screen.getByLabelText('Mark as a birthday').props.accessibilityState?.checked).toBe(false);
    // Still in the normal flow — POI section untouched.
    expect(screen.getByText('Where does this happen?')).toBeTruthy();
  });

  it('turning the toggle on (confirmed) hides the POI and category sections', () => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
    mockDialogPress('Mark as birthday');
    render(<TaskFormScreen />);

    fireEvent.press(screen.getByLabelText('Mark as a birthday'));

    expect(screen.queryByText('Where does this happen?')).toBeNull();
    expect(screen.queryByText('Which part of your life?')).toBeNull();
    expect(screen.getByLabelText('Mark as a birthday').props.accessibilityState?.checked).toBe(true);
  });

  it('saves with kind:birthday, category:personal, and poi cleared once confirmed on', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
    mockDialogPress('Mark as birthday');
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);

    fireEvent.press(screen.getByLabelText('Mark as a birthday'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Save changes'));
    });

    await waitFor(() => {
      expect(mockUpdateTask).toHaveBeenCalledWith(
        'user-123',
        'task-1',
        expect.objectContaining({
          kind:     'birthday',
          category: 'personal',
          poi:      DELETE_FIELD_SENTINEL,
        }),
      );
    });
  });

  it('does not require a POI to save once the toggle is on', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask() });
    mockDialogPress('Mark as birthday');
    render(<TaskFormScreen />);

    fireEvent.press(screen.getByLabelText('Mark as a birthday'));

    expect(screen.getByLabelText('Save changes').props.accessibilityState?.disabled).toBe(false);
  });

  it('shows an unmark warning when turning an existing birthday task off, and clears kind once confirmed', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ kind: 'birthday', poi: undefined }) });
    mockDialogPress('Unmark');
    mockUpdateTask.mockResolvedValueOnce(undefined);
    render(<TaskFormScreen />);

    fireEvent.press(screen.getByLabelText('Mark as a birthday'));
    // POI section is back — pick one so the now-required field is satisfied.
    fireEvent.press(screen.getByText('Supermarket'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Save changes'));
    });

    await waitFor(() => {
      expect(mockUpdateTask).toHaveBeenCalledWith(
        'user-123',
        'task-1',
        expect.objectContaining({ kind: DELETE_FIELD_SENTINEL, poi: 'supermarket' }),
      );
    });
  });

  it('never includes kind in the addTask payload from the create-mode flow (kind is import/edit-toggle only)', async () => {
    setRouteParams({ uid: 'user-123' });
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Walk the dog');
    fireEvent.press(screen.getByText('Park'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    await waitFor(() => expect(mockAddTask).toHaveBeenCalled());
    const payload = mockAddTask.mock.calls[0][1];
    expect('kind' in payload).toBe(false);
  });
});

// ── Take me there (KAN-279) ─────────────────────────────────────────────────

describe('TaskFormScreen — take me there', () => {
  it('does NOT render in create mode', () => {
    mockIsTaskFarAway.mockReturnValue(true);
    setRouteParams({ uid: 'user-123' });
    render(<TaskFormScreen />);
    expect(mockIsTaskFarAway).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Take me to a Pharmacy')).toBeNull();
  });

  it('does NOT render when the POI is in the Nearby list (not far)', () => {
    mockIsTaskFarAway.mockReturnValue(false);
    setRouteParams({ uid: 'user-123', task: makeTask() });
    render(<TaskFormScreen />);
    expect(screen.queryByLabelText('Take me to a Pharmacy')).toBeNull();
  });

  it('shows "Far" with its icon in the top bar when the POI is far (KAN-616)', () => {
    mockIsTaskFarAway.mockReturnValue(true);
    mockIsTaskClosedNearby.mockReturnValue(false);
    setRouteParams({ uid: 'user-123', task: makeTask() });
    render(<TaskFormScreen />);
    expect(screen.getByTestId('place-pill-far')).toBeTruthy();
    expect(screen.getByText(COPY.takeMeThere.farLabel)).toBeTruthy();
  });

  it('shows "Closed?" when a place for it is close by but closed (KAN-616)', () => {
    mockIsTaskFarAway.mockReturnValue(true);
    mockIsTaskClosedNearby.mockReturnValue(true);
    setRouteParams({ uid: 'user-123', task: makeTask() });
    render(<TaskFormScreen />);
    expect(screen.getByTestId('place-pill-closed')).toBeTruthy();
    expect(screen.getByText(COPY.takeMeThere.closedLabel)).toBeTruthy();
    mockIsTaskClosedNearby.mockReturnValue(false);
  });

  it('checks farness against the task\'s saved poi', () => {
    mockIsTaskFarAway.mockReturnValue(true);
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'pharmacy' }) });
    render(<TaskFormScreen />);
    expect(mockIsTaskFarAway).toHaveBeenCalledWith(expect.objectContaining({ poi: 'pharmacy' }));
    expect(screen.getByTestId('place-pill-far').props.accessibilityLabel).toBe('Far pharmacy');
  });

  it('does NOT render for a birthday task', () => {
    mockIsTaskFarAway.mockReturnValue(true);
    setRouteParams({ uid: 'user-123', task: makeTask({ kind: 'birthday' }) });
    render(<TaskFormScreen />);
    expect(mockIsTaskFarAway).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Take me to a Pharmacy')).toBeNull();
  });

  it('tapping the top-bar icon opens a Maps search for the task\'s poi', async () => {
    mockIsTaskFarAway.mockReturnValue(true);
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'pharmacy' }) });
    render(<TaskFormScreen />);

    await act(async () => {
      fireEvent.press(screen.getByTestId('place-pill-far'));
    });

    expect(mockOpenTakeMeThereMaps).toHaveBeenCalledWith(expect.objectContaining({ poi: 'pharmacy' }));
  });
});

// ── Notes above the keyboard (KAN-369) ────────────────────────────────────────

describe('TaskFormScreen — Notes stays above the keyboard (KAN-369)', () => {
  const NOTES_Y = 900;

  // Height of the screen's own box, as a layout pass would report it.
  const SCREEN_HEIGHT = 800;

  // Captures the screen's keyboard subscriptions so a test can fire them.
  type KeyboardEvent = { endCoordinates: { screenY: number } };
  const keyboardShowHandlers: Array<(e: KeyboardEvent) => void> = [];
  const keyboardHideHandlers: Array<() => void> = [];

  beforeEach(() => {
    keyboardShowHandlers.length = 0;
    keyboardHideHandlers.length = 0;
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: (e: KeyboardEvent) => void) => {
      if (event === 'keyboardDidShow') { keyboardShowHandlers.push(cb); }
      if (event === 'keyboardDidHide') { keyboardHideHandlers.push(cb as () => void); }
      return { remove: jest.fn() };
    }) as unknown as typeof Keyboard.addListener);
  });

  // Renders the screen and reports its box height, the way a layout pass would.
  function renderScreen(height = SCREEN_HEIGHT) {
    const result = render(<TaskFormScreen />);
    layoutScreen(height);
    return result;
  }

  function layoutScreen(height: number) {
    fireEvent(
      screen.getByTestId('task-form-lift'),
      'layout',
      { nativeEvent: { layout: { x: 0, y: 0, width: 400, height } } },
    );
  }

  /** @param keyboardTop screen Y of the keyboard's top edge. */
  function emitKeyboardDidShow(keyboardTop = 500) {
    keyboardShowHandlers.forEach(handler => handler({ endCoordinates: { screenY: keyboardTop } }));
  }

  function emitKeyboardDidHide() {
    keyboardHideHandlers.forEach(handler => handler());
  }

  function liftPaddingBottom() {
    return StyleSheet.flatten(screen.getByTestId('task-form-lift').props.style).paddingBottom;
  }

  // Reports the Notes section's position inside the scroll content, the way a
  // real layout pass would.
  function layoutNotesSection() {
    const notes = screen.getByTestId('task-form-notes');
    fireEvent(notes.parent!, 'layout', { nativeEvent: { layout: { x: 0, y: NOTES_Y, width: 300, height: 120 } } });
  }

  function spyOnScroll() {
    return jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
  }

  afterEach(() => { jest.restoreAllMocks(); });

  it('scrolls the Notes section into view when it takes focus in create mode', () => {
    const scrollTo = spyOnScroll();
    renderScreen();
    layoutNotesSection();

    fireEvent(screen.getByTestId('task-form-notes'), 'focus');

    expect(scrollTo).toHaveBeenCalledWith({ y: NOTES_Y - 24, animated: true });
  });

  it('scrolls the Notes section into view when it takes focus in edit mode', () => {
    const scrollTo = spyOnScroll();
    setRouteParams({ uid: 'user-123', task: makeTask() });
    renderScreen();
    layoutNotesSection();

    fireEvent(screen.getByTestId('task-form-notes'), 'focus');

    expect(scrollTo).toHaveBeenCalledWith({ y: NOTES_Y - 24, animated: true });
  });

  it('scrolls again once the keyboard has opened, since the resize lands after focus', () => {
    const scrollTo = spyOnScroll();
    renderScreen();
    layoutNotesSection();
    fireEvent(screen.getByTestId('task-form-notes'), 'focus');
    scrollTo.mockClear();

    act(() => { emitKeyboardDidShow(); });

    expect(scrollTo).toHaveBeenCalledWith({ y: NOTES_Y - 24, animated: true });
  });

  it('does not scroll on keyboardDidShow when Notes does not hold focus', () => {
    const scrollTo = spyOnScroll();
    renderScreen();
    layoutNotesSection();

    act(() => { emitKeyboardDidShow(); });

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('stops scrolling on keyboardDidShow after Notes loses focus', () => {
    const scrollTo = spyOnScroll();
    renderScreen();
    layoutNotesSection();
    fireEvent(screen.getByTestId('task-form-notes'), 'focus');
    fireEvent(screen.getByTestId('task-form-notes'), 'blur');
    scrollTo.mockClear();

    act(() => { emitKeyboardDidShow(); });

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('never scrolls to a negative offset when Notes sits near the top', () => {
    const scrollTo = spyOnScroll();
    renderScreen();
    fireEvent(
      screen.getByTestId('task-form-notes').parent!,
      'layout',
      { nativeEvent: { layout: { x: 0, y: 10, width: 300, height: 120 } } },
    );

    fireEvent(screen.getByTestId('task-form-notes'), 'focus');

    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });

  // ── Lifting the screen off the keyboard ──────────────────────────────────
  //
  // The window does not always shrink when the keyboard opens (edge-to-edge
  // Android keeps its full height), so the screen pads itself by however much
  // the keyboard actually covers.

  it('lifts the screen by the height the keyboard covers when the window does not resize', () => {
    spyOnScroll();
    renderScreen();

    // The screen's box runs to 800; the keyboard's top edge is at 500.
    act(() => { emitKeyboardDidShow(500); });

    expect(liftPaddingBottom()).toBe(SCREEN_HEIGHT - 500);
  });

  it('stays inert when the window already resized above the keyboard', () => {
    spyOnScroll();
    renderScreen();

    // Keyboard top below the screen's own box — the OS already made the room.
    act(() => { emitKeyboardDidShow(SCREEN_HEIGHT + 40); });

    expect(liftPaddingBottom()).toBe(0);
  });

  it('drops the screen back down when the keyboard hides', () => {
    spyOnScroll();
    renderScreen();
    act(() => { emitKeyboardDidShow(500); });
    expect(liftPaddingBottom()).toBeGreaterThan(0);

    act(() => { emitKeyboardDidHide(); });

    expect(liftPaddingBottom()).toBe(0);
  });

  it('lifts by the same amount when the keyboard reopens after a lifted re-layout', () => {
    spyOnScroll();
    renderScreen();
    act(() => { emitKeyboardDidShow(500); });

    // The lift shrinks the box, so the re-layout reports the reduced height —
    // it must not be mistaken for a smaller window.
    act(() => { layoutScreen(SCREEN_HEIGHT - (SCREEN_HEIGHT - 500)); });
    act(() => { emitKeyboardDidShow(500); });

    expect(liftPaddingBottom()).toBe(SCREEN_HEIGHT - 500);
  });

  it('scrolls Notes into view on top of lifting the screen', () => {
    const scrollTo = spyOnScroll();
    renderScreen();
    layoutNotesSection();
    fireEvent(screen.getByTestId('task-form-notes'), 'focus');
    scrollTo.mockClear();

    act(() => { emitKeyboardDidShow(500); });

    expect(liftPaddingBottom()).toBe(SCREEN_HEIGHT - 500);
    expect(scrollTo).toHaveBeenCalledWith({ y: NOTES_Y - 24, animated: true });
  });
});

// ── KAN-705 — a category only when one was chosen ────────────────────────────

describe('TaskFormScreen — category (KAN-705)', () => {
  const fromSheet = { uid: 'user-123', initialTitle: 'Call the clinic', initialPoi: 'pharmacy', initialPoiExplicitlySelected: true };

  it('starts with none picked and saves none', async () => {
    setRouteParams(fromSheet);
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    expect(screen.queryByRole('radio', { name: 'Personal', selected: true })).toBeNull();
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalled());
    expect(mockAddTask.mock.calls[0][1]).not.toHaveProperty('category');
  });

  it('saves the one chosen', async () => {
    setRouteParams(fromSheet);
    mockAddTask.mockResolvedValueOnce('new-id');
    render(<TaskFormScreen />);
    fireEvent.press(screen.getByText('Health'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({ category: 'health' })));
  });

  it('keeps a saved task\'s own category', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ category: 'errands' }) });
    render(<TaskFormScreen />);
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalledWith('user-123', 'task-1', expect.objectContaining({ category: 'errands' })));
  });

  it('takes the category off a saved task when it is unpicked', async () => {
    setRouteParams({ uid: 'user-123', task: makeTask({ category: 'errands' }) });
    render(<TaskFormScreen />);
    fireEvent.press(screen.getByText('Errands'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalledWith('user-123', 'task-1', expect.objectContaining({ category: DELETE_FIELD_SENTINEL })));
  });
});

// ── KAN-704 — "Add it" always answers ────────────────────────────────────────

describe('TaskFormScreen — KAN-704 what is missing', () => {
  it('a tap before the guess has answered waits for it, then saves', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    mockAddTask.mockResolvedValueOnce('new-id');
    setRouteParams({ uid: 'user-123' });
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).not.toHaveBeenCalled();
    await waitFor(() => expect(mockAddTask).toHaveBeenCalledWith('user-123', expect.objectContaining({ poi: 'pharmacy' })));
    expect(mockAddTask).toHaveBeenCalledTimes(1);
  });

  it('has no empty "my guess?" tile', () => {
    setRouteParams({ uid: 'user-123' });
    render(<TaskFormScreen />);
    expect(screen.queryByText('my guess?')).toBeNull();
    expect(screen.queryByLabelText('my guess?')).toBeNull();
  });

  it('saves a to-do whose place was already set at once, without waiting for a guess', async () => {
    mockUpdateTask.mockResolvedValueOnce(undefined);
    setRouteParams({ uid: 'user-123', task: makeTask({ poi: 'pharmacy' }) });
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('Task title'), 'Something else');
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    expect(mockUpdateTask).toHaveBeenCalledWith('user-123', 'task-1', expect.objectContaining({
      title: 'Something else', poi: 'pharmacy',
    }));
  });

  it('a place typed after an early tap calls the save off', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    setRouteParams({ uid: 'user-123' });
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    fireEvent.changeText(screen.getByPlaceholderText('A café, a pharmacy, a gym…'), 'bakery');
    await waitFor(() => expect(mockInferPoiForQuickAdd).toHaveBeenCalledWith('buy aspirin'));
    await act(async () => {});
    expect(mockAddTask).not.toHaveBeenCalled();
  });

  it('an early tap scrolls to the bank question once it has a position', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    mockInferPoiForQuickAdd.mockResolvedValue('bank');
    setRouteParams({ uid: 'user-123' });
    render(<TaskFormScreen />);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Visit my bank');
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await screen.findByText(MISSING.bank);
    expect(scrollTo).not.toHaveBeenCalled();
    fireEvent(screen.getByText(MISSING.bank), 'layout', { nativeEvent: { layout: { x: 0, y: 300, width: 300, height: 90 } } });
    expect(scrollTo).toHaveBeenCalledWith({ y: 288, animated: true });
    scrollTo.mockRestore();
  });
});

describe('"Just one, or as you go?" (KAN-708)', () => {
  const walk = { id: 'w', title: 'See landmarks', poi: 'historical_landmark', category: 'personal', done: false, asYouGo: true } as any;
  const save = async () => {
    await act(async () => { fireEvent.press(screen.getByLabelText('Save changes')); });
    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalled());
    return mockUpdateTask.mock.calls[0][2];
  };

  it('shows the saved answer, and changing it to "Just one" takes the mark off', async () => {
    setRouteParams({ uid: 'user-123', task: walk });
    render(<TaskFormScreen />);
    expect(screen.getByRole('radio', { name: 'As you go' }).props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByRole('radio', { name: 'Just one' }));
    expect(await save()).toMatchObject({ asYouGo: DELETE_FIELD_SENTINEL });
  });

  it('never turns an older task into a walk by itself', async () => {
    setRouteParams({ uid: 'user-123', task: { ...walk, asYouGo: undefined } });
    render(<TaskFormScreen />);
    expect(screen.getByRole('radio', { name: 'Just one' }).props.accessibilityState.checked).toBe(true);
    fireEvent.changeText(screen.getByDisplayValue('See landmarks'), 'See more landmarks');
    expect(await save()).not.toHaveProperty('asYouGo');
  });
});
