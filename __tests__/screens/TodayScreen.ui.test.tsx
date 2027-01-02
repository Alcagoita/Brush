/**
 * KAN-60 — TodayScreen UI-layer tests.
 *
 * Mocks useTodayScreen so we test the screen's rendering contract, not the
 * hook's data-fetching internals (those are covered in useTodayScreen.test.ts).
 *
 * Covers:
 *   - Task titles shown in success state
 *   - "No tasks for today" shown when success + empty list
 *   - Error message shown in error state
 *   - "Try again" button present in error state
 *   - Pressing "Try again" calls refresh
 *   - Pressing a task row calls handleToggle
 */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { Task } from '../../src/types';

// ─── Mock useTodayScreen ──────────────────────────────────────────────────────

const mockHandleToggle = jest.fn();
const mockRefresh = jest.fn().mockResolvedValue(undefined);
const mockRefreshProximity = jest.fn().mockResolvedValue(true);

const DEFAULT_HOOK_RETURN = {
  currentDay:              '2026-12-09',
  tasks:                   [],
  isLoading:               true,
  isRefreshing:            false,
  error:                   null,
  refresh:                 mockRefresh,
  nearbyPoiType:           null,
  looking:                 false,
  noAnswer:                false,
  unansweredIds:           new Set<string>(),
  nearbyPlace:             null,
  poiPlaces:               {},
  placeContext:            null,
  placesKnown:             { favourites: [], loaded: true },
  coords:                  null,
  refreshProximity:        mockRefreshProximity,
  locationUnavailable:     false,
  sheetVisible:            false,
  setSheetVisible:         jest.fn(),
  customCategories:        [],
  totalTasks:              0,
  doneTasks:               0,
  progress:                0,
  nearbyCount:             0,
  totalPoints:             0,
  inboxCount:              0,
  requests:                [],
  trips:                   [],
  firstSession:            { known: true, isFirstSession: false, user: null },
  handleToggle:            mockHandleToggle,
  permissionGranted:       true,
  errandBundle:            null,
  errandBundleLeisure:     null,
  dismissErrandBundle:     jest.fn(),
  tripSuggestion:          null,
  dismissTripSuggestion:   jest.fn(),
};

jest.mock('../../src/services/highAccuracy', () => ({
  HIGH_ACCURACY_WINDOW_MIN: 60,
  useHighAccuracyUntil: () => null,
  highAccuracyGeneration: () => 0,
  restoreHighAccuracyWindow: jest.fn(),
  resetHighAccuracyWindow: jest.fn(),
}));
// KAN-656 — the row's own conditions are tested with its hook.
let mockNotificationRow: { accept: jest.Mock; decline: jest.Mock } | null = null;
let mockAskLocation: jest.Mock | null = null;
let mockLocationRowInput: unknown;
let mockLocationRow: { turnOn: jest.Mock; hide: jest.Mock } | null = null;
let mockAskHome = false;
const mockDeclineHome = jest.fn();
jest.mock('../../src/hooks/useHomeQuestion', () => ({ useHomeQuestion: () => ({ ask: mockAskHome, decline: mockDeclineHome }) }));
jest.mock('../../src/hooks/useLocationRow', () => ({ useLocationRow: (input: unknown) => { mockLocationRowInput = input; return { row: mockLocationRow, off: false, ask: mockAskLocation }; } }));
jest.mock('../../src/hooks/useNotificationRow', () => ({
  useNotificationRow: () => ({ row: mockNotificationRow, off: false }),
}));
jest.mock('../../src/services/locationAccess', () => ({ askLocationAfterTask: jest.fn().mockResolvedValue(true) }));
jest.mock('../../src/hooks/useTripTaskCleanup', () => ({ useTripTaskCleanup: jest.fn() }));
jest.mock('../../src/hooks/useHighAccuracyUpkeep', () => ({ useHighAccuracyUpkeep: jest.fn() }));

jest.mock('../../src/hooks/useTodayScreen', () => ({
  useTodayScreen: () => mockHookReturn,
}));

let mockHookReturn: any = { ...DEFAULT_HOOK_RETURN };

// ─── Auth ─────────────────────────────────────────────────────────────────────

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'u1', displayName: 'Test', email: 'test@test.com' } }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));

// ─── Navigation ───────────────────────────────────────────────────────────────

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => true,
  useFocusEffect: (fn: () => void) => fn(),
  useNavigation: () => ({ navigate: mockNavigate, push: jest.fn() }),
}));
jest.mock('@react-navigation/native-stack', () => ({}));

// ─── Theme ────────────────────────────────────────────────────────────────────

jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg: '#fff', surface: '#f6f5f1', surface2: '#efeeea',
      text: '#000', muted: '#999', faint: '#ccc',
      line: '#ddd', accent: '#e8a86a', onAccent: '#000', scrim: 'rgba(0,0,0,0.2)',
      ringTrack: '#ddd', ringFill: '#000',
      nearTint: '#fff', nearTint2: '#eee', nearBorder: '#ddd', nearText: '#000',
    },
    language: 'en',
  }),
}));

// ─── Safe area ────────────────────────────────────────────────────────────────

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));

// ─── Reanimated ───────────────────────────────────────────────────────────────

jest.mock('react-native-reanimated', () => {
  const { View, ScrollView, FlatList } = require('react-native');
  const noop = () => {};
  const Animated = { View, ScrollView, FlatList, createAnimatedComponent: (c: unknown) => c };
  return {
    __esModule: true,
    default:                  Animated,
    useSharedValue:           (v: unknown) => ({ value: v }),
    useDerivedValue:          (fn: () => unknown) => ({ value: fn() }),
    useAnimatedStyle:         () => ({}),
    useAnimatedScrollHandler: () => noop,
    useAnimatedReaction:      noop,
    withTiming:               (v: unknown) => v,
    withRepeat:               (v: unknown) => v,
    withSequence:             (...args: unknown[]) => args[0],
    interpolate:              (_v: unknown, _i: unknown[], o: unknown[]) => o[0],
    Easing:                   { inOut: () => noop, out: () => noop, cubic: noop, quad: noop },
    Extrapolation:            { CLAMP: 'clamp' },
    runOnJS:                  (fn: (...args: unknown[]) => unknown) => fn,
    useReducedMotion:         () => false,
  };
});

// ─── Heavy component stubs ────────────────────────────────────────────────────

jest.mock('../../src/components/Header',                () => () => null);
// KAN-415 AC 7 records what the Lantern is given.
const mockLanternProps: Record<string, unknown>[] = [];
jest.mock('../../src/components/Lantern', () => (props: Record<string, unknown>) => { mockLanternProps.push(props); return null; });
let mockAreaNotice: string | null = null;
let mockLanternState: Record<string, unknown> = { kind: 'locating' };
jest.mock('../../src/hooks/useLanternState', () => ({ useLanternState: () => mockLanternState }));
// KAN-508 — the first-days hint, driven per test.
const mockOnLanternTap = jest.fn();
let mockHintShow = false;
jest.mock('../../src/hooks/useLanternHint', () => ({
  useLanternHint: () => ({ show: mockHintShow, onLanternTap: mockOnLanternTap }),
}));
// KAN-509 — the light's calls, driven per test.
let mockCalls: { favourite: unknown } = { favourite: null };
jest.mock('../../src/hooks/useLanternCalls', () => ({
  useLanternCalls: () => mockCalls,
  useLanternCallShownLog: jest.fn(),
}));
const mockLogTap = jest.fn();
jest.mock('../../src/services/analytics', () => ({ logTap: (...args: unknown[]) => mockLogTap(...args) }));
// Same reason as the line above: this hook reads proximity.ts, which pulls
// notifee into a graph this UI test deliberately keeps lean (KAN-349).
jest.mock('../../src/hooks/useAreaCoverageNotice', () => ({
  useAreaCoverageNotice: () => ({ notice: mockAreaNotice, recheck: jest.fn() }),
}));
jest.mock('../../src/components/NearbyCard', () => {
  const { createElement } = require('react');
  const { View } = require('react-native');
  return () => createElement(View, { testID: 'nearby-card' });
});
// KAN-514 — the mall card and the hook that decides it, driven per test.
let mockMallCard: unknown = null;
jest.mock('../../src/hooks/useMallCard', () => ({ useMallCard: () => mockMallCard }));
jest.mock('../../src/components/MallNearbyCard', () => {
  const { createElement } = require('react');
  const { View } = require('react-native');
  return (props: { centreName: string }) => createElement(View, { testID: 'mall-nearby-card', accessibilityLabel: props.centreName });
});
jest.mock('../../src/components/ErrandBundleCard',      () => () => null);
jest.mock('../../src/components/TripSuggestionCard',    () => () => null);
// KAN-415 — the day's section and the hook behind it, driven per test.
const EMPTY_DAY = { day: null, state: null, lines: [], toggleLine: jest.fn(), reload: jest.fn(), reloadIfNewDay: jest.fn() };
let mockOutingDay: any = EMPTY_DAY;
jest.mock('../../src/hooks/useOutingDay', () => ({ useOutingDay: () => mockOutingDay }));
jest.mock('../../src/components/day/DaySection', () => {
  const { createElement } = require('react');
  const { Text, View } = require('react-native');
  return (props: { lines: { id: string; title: string }[] }) => createElement(
    View, { testID: 'day-section' },
    ...props.lines.map(line => createElement(Text, { key: line.id, testID: `day-line-${line.id}` }, line.title)),
  );
});
// KAN-526 — the sheet host also renders the Go out body; Today's tests don't drive it.
jest.mock('../../src/components/day/GoOutSheetBody', () => () => null);
jest.mock('../../src/hooks/useGoOut', () => ({ useGoOut: () => ({}) }));
jest.mock('../../src/components/NewTaskSheet', () => {
  const { forwardRef } = require('react');
  return { __esModule: true, default: forwardRef(() => null) };
});

// TaskRow stub — renders task title as a pressable so interaction tests work
jest.mock('../../src/components/TaskRow', () => {
  const { TouchableOpacity, Text } = require('react-native');
  return function MockTaskRow({ task, onToggle, onPress, isFar }: any) {
    return (
      <TouchableOpacity testID={`task-row-${task.id}`} accessibilityHint={isFar ? 'far' : 'near'} onPress={() => onToggle(task.id, !task.done)} onLongPress={() => onPress?.(task)}>
        <Text>{task.title}</Text>
      </TouchableOpacity>
    );
  };
});

jest.mock('../../src/components/AppIcon', () => ({
  BellIcon:         () => null,
  CloseIcon:        () => null,
  PinIcon:        () => null,
  RefreshIcon:      () => null,
  ChevronRightIcon: () => null,
  NavigateIcon:     () => null,
  PlusIcon:         () => null,
  SuitcaseIcon:     () => null,
  UsersIcon:        () => null,
}));
// KAN-507 — whether a trip's learned area is on the phone, driven per test.
let mockAreaOnPhone = true;
jest.mock('../../src/services/habitatCache', () => ({
  ...jest.requireActual('../../src/services/habitatCache'),
  tripAreaOnPhone: () => mockAreaOnPhone,
}));

// ─── Import (after mocks) ─────────────────────────────────────────────────────

import { dismissDialog, getCurrentDialog } from '../../src/services/dialog';
import TodayScreen from '../../src/screens/TodayScreen';
import { useNewTaskSheetStore } from '../../src/store/newTaskSheetStore';

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockRefresh.mockResolvedValue(undefined);
  mockRefreshProximity.mockResolvedValue(true);
  mockHookReturn = { ...DEFAULT_HOOK_RETURN };
  mockOutingDay = EMPTY_DAY;
  mockLanternState = { kind: 'locating' };
  mockHintShow = false;
  mockNotificationRow = null;
  mockAskHome = false;
  mockAreaNotice = null;
});

describe('TodayScreen UI — KAN-656 the notifications row', () => {
  beforeEach(() => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN,
      isLoading: false,
      tasks: [{
        id: 'task-1', title: 'Buy milk', category: 'errands', poi: 'supermarket',
        done: false, date: '2026-06-01', createdAt: { toDate: () => new Date() } as any,
      }],
      totalTasks: 1,
    };
  });

  it('is absent when there is nothing to ask', () => {
    render(<TodayScreen />);
    expect(screen.queryByTestId('notification-row')).toBeNull();
  });

  it('asks on tap, and × says no', () => {
    mockNotificationRow = { accept: jest.fn(), decline: jest.fn() };
    render(<TodayScreen />);
    expect(screen.getByText("Shall I tell you when you're near?")).toBeTruthy();
    fireEvent.press(screen.getByTestId('notification-row'));
    expect(mockNotificationRow.accept).toHaveBeenCalledTimes(1);
    expect(mockNotificationRow.decline).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('notification-row-dismiss'));
    expect(mockNotificationRow.decline).toHaveBeenCalledTimes(1);
  });

  it('asks with an empty list too (KAN-695)', () => {
    mockNotificationRow = { accept: jest.fn(), decline: jest.fn() };
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [] };
    render(<TodayScreen />);
    expect(screen.getByLabelText('Add something')).toBeTruthy();
    fireEvent.press(screen.getByTestId('notification-row'));
    expect(mockNotificationRow.accept).toHaveBeenCalledTimes(1);
  });
});

describe('TodayScreen UI — KAN-695 location off with an empty list', () => {
  afterEach(() => { mockAskLocation = null; });

  it('hands the Lantern the way to turn location on', () => {
    mockAskLocation = jest.fn();
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [] };
    render(<TodayScreen />);
    expect(mockLocationRowInput).toMatchObject({ tasksLoading: false, hasPlaceTask: false });
    expect(mockLanternProps[mockLanternProps.length - 1].onTurnOnLocation).toBe(mockAskLocation);
  });
});

describe('TodayScreen UI — KAN-678 "Where\'s home?" in the Lantern', () => {
  const lantern = () => mockLanternProps[mockLanternProps.length - 1] as { onAskHome?: () => void };
  beforeEach(() => {
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false };
    mockLanternState = { kind: 'outside', cityName: 'Porto' };
    mockAskHome = true;
    while (getCurrentDialog()) { dismissDialog(); }
  });

  it('explains it in a pop-up: yes opens the address search, no is for good', () => {
    render(<TodayScreen />);
    act(() => { lantern().onAskHome!(); lantern().onAskHome!(); });
    const [yes, no] = getCurrentDialog()!.actions;
    expect([yes.label, no.label]).toEqual(['Add home', 'No need']);
    yes.onPress!();
    expect(mockNavigate).toHaveBeenCalledWith('HomeAddress');
    expect(mockDeclineHome).not.toHaveBeenCalled();
    no.onPress!();
    expect(mockDeclineHome).toHaveBeenCalledTimes(1);
    // A double tap opened one pop-up.
    dismissDialog();
    expect(getCurrentDialog()).toBeNull();
  });

  it.each<[string, () => void]>([
    ['once answered', () => { mockAskHome = false; }],
    ['in a centre', () => { mockLanternState = { kind: 'mall', name: 'Colombo' }; }],
    ['while looking for the user', () => { mockLanternState = { kind: 'locating' }; }],
    ['over what the app owes about this area', () => { mockAreaNotice = 'nearestOnly'; }],
    ['over a favourite close by', () => { mockCalls = { favourite: { poiType: 'cafe', name: 'Starbucks', key: 'k' } }; }],
  ])('does not ask %s', (_when, set) => {
    const before = mockCalls;
    set();
    render(<TodayScreen />);
    expect(lantern().onAskHome).toBeUndefined();
    mockCalls = before;
  });
});

describe('TodayScreen UI — KAN-60 success state', () => {
  const TASK = {
    id: 'task-1', title: 'Buy milk', category: 'errands',
    done: false, date: '2026-06-01', createdAt: { toDate: () => new Date() } as any,
  };

  beforeEach(() => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN,
      isLoading:     false,
      tasks:         [TASK],
      totalTasks:    1,
    };
  });

  it('renders the task title in success state', () => {
    render(<TodayScreen />);
    expect(screen.getByText('Buy milk')).toBeTruthy();
  });

  it('does NOT render the error message in success state', () => {
    render(<TodayScreen />);
    expect(screen.queryByText(/Could not load/)).toBeNull();
  });
});

describe('TodayScreen UI — KAN-60 empty success state', () => {
  beforeEach(() => {
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [] };
  });

  it('shows an empty-state prompt when success state has no tasks', () => {
    render(<TodayScreen />);
    expect(screen.getByText('Nothing on today. That doesn’t mean nothing matters.')).toBeTruthy();
  });
});

describe('TodayScreen UI — KAN-60 error state', () => {
  beforeEach(() => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN,
      isLoading: false,
      error: 'Could not load tasks. Check your connection.',
    };
  });

  it('renders the error message', () => {
    render(<TodayScreen />);
    expect(screen.getByText('Could not load tasks. Check your connection.')).toBeTruthy();
  });

  it('renders the "Try again" button', () => {
    render(<TodayScreen />);
    expect(screen.getByLabelText('Try again')).toBeTruthy();
  });

  it('does NOT render task rows in error state', () => {
    render(<TodayScreen />);
    expect(screen.queryByTestId('task-row-task-1')).toBeNull();
  });

  it('calls refresh when "Try again" is pressed', async () => {
    render(<TodayScreen />);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Try again'));
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('TodayScreen UI — KAN-300 list header', () => {
  const TASK = {
    id: 'task-1', title: 'Buy milk', category: 'errands',
    done: false, date: '2026-06-01', createdAt: { toDate: () => new Date() } as any,
  };

  beforeEach(() => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN,
      isLoading:  false,
      tasks:      [TASK],
      totalTasks: 1,
    };
  });

  it('renames the list and removes the inline done/total count', () => {
    render(<TodayScreen />);
    expect(screen.getByText('What you need')).toBeTruthy();
    expect(screen.queryByText('0/1')).toBeNull();
  });

});

describe('TodayScreen UI — KAN-60 interaction', () => {
  const TASK = {
    id: 'task-1', title: 'Buy milk', category: 'errands',
    done: false, date: '2026-06-01', createdAt: { toDate: () => new Date() } as any,
  };

  beforeEach(() => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN,
      isLoading:     false,
      tasks:         [TASK],
      totalTasks:    1,
    };
  });

  it('calls handleToggle when a task row is pressed', async () => {
    render(<TodayScreen />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('task-row-task-1'));
    });
    expect(mockHandleToggle).toHaveBeenCalledWith('task-1', true);
  });

  it('keeps Books in the far-task anchors when only an unrelated store is nearby', () => {
    mockHookReturn = {
      ...mockHookReturn,
      coords: { lat: 38.7, lng: -9.1 },
      tasks: [
        { ...TASK, poi: 'store', storeSubtype: 'books' },
        { ...TASK, id: 'task-2', poi: 'atm' },
      ],
      poiPlaces: {
        store: [{ placeId: 'generic-store', name: 'Generic Shop', lat: 38.7, lng: -9.1, distanceMeters: 20 }],
      },
    };

    render(<TodayScreen />);
    fireEvent.press(screen.getByLabelText('One trip for all of these'));

    expect(mockNavigate).toHaveBeenCalledWith('ItineraryOptions', expect.objectContaining({
      farTaskIds: expect.arrayContaining(['task-1']),
    }));
  });
});

describe('TodayScreen UI — KAN-514 Nearby card switch', () => {
  const TASK = {
    id: 'task-1', title: 'Buy a white shirt', category: 'errands', poi: 'store',
    done: false, date: '2026-06-01', createdAt: { toDate: () => new Date() } as any,
  };

  beforeEach(() => {
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [TASK], totalTasks: 1 };
    mockMallCard = null;
  });

  it('shows the outdoor Nearby card, and only it, outside a centre', () => {
    render(<TodayScreen />);
    expect(screen.getByTestId('nearby-card')).toBeTruthy();
    expect(screen.queryByTestId('mall-nearby-card')).toBeNull();
  });

  it('shows the mall card, and only it, inside a centre', () => {
    mockMallCard = { venueId: 'alma-shopping', name: 'Alma Shopping', rows: [] };
    render(<TodayScreen />);
    expect(screen.getByTestId('mall-nearby-card')).toBeTruthy();
    expect(screen.getByLabelText('Alma Shopping')).toBeTruthy();
    expect(screen.queryByTestId('nearby-card')).toBeNull();
  });
});

/** testIDs in render order, top to bottom. */
function testIdOrder(): string[] {
  const ids: string[] = [];
  const walk = (node: any) => {
    if (!node || typeof node !== 'object') { return; }
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.props?.testID) { ids.push(node.props.testID); }
    walk(node.children);
  };
  walk(screen.toJSON());
  return ids;
}

describe('TodayScreen UI — KAN-415 a day out on its day', () => {
  const day = { id: 'o-1', destination: 'Belém', centerLat: 38.69, centerLng: -9.2, date: '2026-12-05', createdAt: {} };
  const dayTask = { id: 'd-1', title: 'Pastéis', category: 'personal', done: false, outingId: 'o-1', createdAt: {} as any };
  const other = { id: 't-1', title: 'Buy milk', category: 'errands', done: false, createdAt: {} as any };

  beforeEach(() => {
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [dayTask, other] };
    mockOutingDay = { ...EMPTY_DAY, day, state: 'live', lines: [dayTask] };
    mockMallCard = null;
  });

  it('shows the section above the list, and the rest of the list stays (AC 1)', () => {
    render(<TodayScreen />);
    expect(screen.getByTestId('day-section')).toBeTruthy();
    // A task that is not the day's is still in the rendered list.
    expect(screen.getByTestId('task-row-t-1')).toBeTruthy();
    const order = testIdOrder();
    expect(order.indexOf('day-section')).toBeLessThan(order.indexOf('task-row-t-1'));
  });

  it("moves the day's things into the section instead of listing them twice", () => {
    render(<TodayScreen />);
    expect(screen.getByTestId('day-line-d-1')).toBeTruthy();
    expect(screen.queryByTestId('task-row-d-1')).toBeNull();
  });

  it('keeps Nearby above the section (AC 12)', () => {
    render(<TodayScreen />);
    const order = testIdOrder();
    expect(order.indexOf('nearby-card')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('nearby-card')).toBeLessThan(order.indexOf('day-section'));
  });

  const lastLanternProps = () => mockLanternProps[mockLanternProps.length - 1];

  it('shows the day on the Lantern while it is live, and nothing else changes (KAN-595)', () => {
    mockLanternState = { kind: 'home' };
    mockLanternProps.length = 0;
    const live = render(<TodayScreen />);
    const withDay = lastLanternProps();
    expect(withDay.state).toEqual({ kind: 'day', name: 'Belém' });
    live.unmount();
    mockOutingDay = EMPTY_DAY;
    mockLanternProps.length = 0;
    render(<TodayScreen />);
    expect(lastLanternProps().state).toEqual({ kind: 'home' });
    expect(lastLanternProps().notice).toEqual(withDay.notice);
  });

  it('leaves the Lantern as it was once the day has ended (KAN-595)', () => {
    mockLanternState = { kind: 'home' };
    mockOutingDay = { ...EMPTY_DAY, day, state: 'ended', lines: [] };
    mockLanternProps.length = 0;
    render(<TodayScreen />);
    expect(lastLanternProps().state).toEqual({ kind: 'home' });
  });

  it('keeps the section when nothing else waits, with no empty state over it', () => {
    // The day ended with every line brushed: the list holds nothing open.
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [] };
    mockOutingDay = { ...EMPTY_DAY, day, state: 'ended', lines: [{ ...dayTask, done: true }] };
    render(<TodayScreen />);
    expect(screen.getByTestId('day-section')).toBeTruthy();
    expect(screen.queryByText('Nothing on today. That doesn’t mean nothing matters.')).toBeNull();
  });

  it('shows no section, and lists every task, without a live day', () => {
    mockOutingDay = EMPTY_DAY;
    render(<TodayScreen />);
    expect(screen.queryByTestId('day-section')).toBeNull();
    expect(screen.getByTestId('task-row-d-1')).toBeTruthy();
  });
});

describe('TodayScreen UI — KAN-530 the days before', () => {
  const soon = { id: 'o-7', destination: 'Belém', centerLat: 38.69, centerLng: -9.2, date: '2026-12-05', createdAt: {} };
  const line = (id: string, over: Record<string, unknown> = {}) =>
    ({ id, title: id, category: 'personal', done: false, outingId: 'o-7', createdAt: {} as any, ...over });

  beforeEach(() => {
    mockMallCard = null;
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [line('a'), line('b'), line('c'), line('d'), line('e', { done: true })] };
  });

  it('shows one quiet row for a waiting day, with its open things counted in words', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-02', upcoming: soon };
    render(<TodayScreen />);
    expect(screen.getAllByTestId('day-card-row')).toHaveLength(1);
    expect(screen.getByText('Belém on Saturday')).toBeTruthy();
    expect(screen.getByText('Four things')).toBeTruthy();
  });

  it('says "today" on the morning of the day, before arriving', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-05', upcoming: soon };
    render(<TodayScreen />);
    expect(screen.getByText('Belém today')).toBeTruthy();
  });

  it('shows no row without a day coming up', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-02', upcoming: null };
    render(<TodayScreen />);
    expect(screen.queryByTestId('day-card-row')).toBeNull();
  });

  it('sits below Nearby and opens the day on the Go out card', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-02', upcoming: soon };
    const open = jest.spyOn(useNewTaskSheetStore.getState(), 'open').mockImplementation(() => {});
    render(<TodayScreen />);
    const order = testIdOrder();
    expect(order.indexOf('nearby-card')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('nearby-card')).toBeLessThan(order.indexOf('day-card-row'));
    fireEvent.press(screen.getByTestId('day-card-row'));
    expect(open).toHaveBeenCalledWith({ tab: 'goOut', editOutingId: 'o-7' });
    open.mockRestore();
  });
});

describe('TodayScreen UI — KAN-505 a friend brushed a to-do your way', () => {
  const shared = (id: string, from: string, name: string, ms: number) => ({
    id: `task_${from}_${id}`, type: 'task', from, username: name.toLowerCase(), photoURL: null, taskId: id,
    task: { title: `Task ${id}`, category: 'errands' }, createdAt: { toMillis: () => ms },
  });
  const soon = { id: 'o-7', destination: 'Belém', centerLat: 38.69, centerLng: -9.2, date: '2026-12-05', createdAt: {} };

  beforeEach(() => {
    mockMallCard = null;
    mockOutingDay = EMPTY_DAY;
    mockNavigate.mockClear();
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [{ id: 't', title: 'Buy milk', category: 'errands', done: false, createdAt: {} }] };
  });

  it('names the sender and the to-do, and opens the shared to-dos', () => {
    mockHookReturn = { ...mockHookReturn, requests: [shared('a', 'u1', 'Maya', 1)], inboxCount: 1 };
    render(<TodayScreen />);
    expect(screen.getByText('@maya sent you a task')).toBeTruthy();
    expect(screen.getByText('Task a')).toBeTruthy();
    fireEvent.press(screen.getByTestId('friend-row'));
    expect(mockNavigate).toHaveBeenCalledWith('SharedTaskInbox');
  });

  it('shows the row over the empty state when nothing is on the list yet', () => {
    mockHookReturn = { ...mockHookReturn, tasks: [], requests: [shared('a', 'u1', 'Maya', 1)], inboxCount: 1 };
    render(<TodayScreen />);
    expect(screen.getByText('Nothing on today. That doesn’t mean nothing matters.')).toBeTruthy();
    expect(screen.getByText('@maya sent you a task')).toBeTruthy();
    fireEvent.press(screen.getByTestId('friend-row'));
    expect(mockNavigate).toHaveBeenCalledWith('SharedTaskInbox');
  });

  it('shows no row with nothing waiting', () => {
    render(<TodayScreen />);
    expect(screen.queryByTestId('friend-row')).toBeNull();
  });

  it('takes the slot over another quiet row: only one shows', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-02', upcoming: soon };
    mockHookReturn = { ...mockHookReturn, requests: [shared('a', 'u1', 'Maya', 1)], inboxCount: 1 };
    render(<TodayScreen />);
    expect(screen.getByTestId('friend-row')).toBeTruthy();
    expect(screen.queryByTestId('day-card-row')).toBeNull();
  });
});

describe('TodayScreen UI — KAN-506 you wanted this today', () => {
  const t = (id: string, over: Partial<Task> = {}): Task => ({
    id, title: id, category: 'errands', done: false,
    createdAt: { toMillis: () => 0 } as Task['createdAt'],
    ...over,
  });

  beforeEach(() => {
    mockMallCard = null;
    mockOutingDay = EMPTY_DAY;
    mockNavigate.mockClear();
  });

  it('shows no group, and no header, when nothing is set for today', () => {
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [t('a'), t('b', { scheduledDate: '2026-12-10' })] };
    render(<TodayScreen />);
    expect(screen.queryByText('You wanted this today')).toBeNull();
    expect(screen.queryByText('You wanted these today')).toBeNull();
    expect(testIdOrder().filter(id => id.startsWith('task-row-'))).toEqual(['task-row-a', 'task-row-b']);
  });

  it('puts the one task set for today on top, above "What you need"', () => {
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [t('a'), t('today', { scheduledDate: '2026-12-09' })] };
    render(<TodayScreen />);
    const header = screen.getByText('You wanted this today');
    expect(header.props.accessibilityRole).toBe('header');
    expect(testIdOrder().filter(id => id.startsWith('task-row-'))).toEqual(['task-row-today', 'task-row-a']);
  });

  it('says "these" for several, timed first', () => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN, isLoading: false,
      tasks: [t('x', { scheduledDate: '2026-12-09' }), t('y', { scheduledDate: '2026-12-09', time: '10:30' }), t('z')],
    };
    render(<TodayScreen />);
    expect(screen.getByText('You wanted these today')).toBeTruthy();
    expect(testIdOrder().filter(id => id.startsWith('task-row-'))).toEqual(['task-row-y', 'task-row-x', 'task-row-z']);
  });

  it('never marks a brushed task as far (KAN-664)', () => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN, isLoading: false, coords: { lat: 38.7, lng: -9.1 },
      tasks: [t('walk', { poi: 'park', done: true }), t('cash', { poi: 'atm' })],
      poiPlaces: {},
    };
    render(<TodayScreen />);
    expect(screen.getByTestId('task-row-walk').props.accessibilityHint).toBe('near');
    expect(screen.getByTestId('task-row-cash').props.accessibilityHint).toBe('far');
  });

  describe('before a search has answered (KAN-720)', () => {
    const notice = () => mockLanternProps.at(-1)!.notice;
    const list = (over: Record<string, unknown>) => {
      mockLanternState = { kind: 'outside', cityName: 'Porto' };
      mockHookReturn = {
        ...DEFAULT_HOOK_RETURN, isLoading: false, permissionGranted: true, coords: { lat: 38.7, lng: -9.1 },
        ensureCurrentDay: jest.fn(),
        tasks: [t('meds', { poi: 'pharmacy' }), t('cash', { poi: 'atm' })], poiPlaces: {}, ...over,
      };
      render(<TodayScreen />);
    };

    it('calls only the answered task far, and never the whole list empty', () => {
      list({ unansweredIds: new Set(['cash']) });
      expect(screen.getByTestId('task-row-meds').props.accessibilityHint).toBe('far');
      expect(screen.getByTestId('task-row-cash').props.accessibilityHint).toBe('near');
      expect(notice()).not.toBe('nothingNear');
    });

    it('says it could not check, and offers to try again', () => {
      list({ unansweredIds: new Set(['meds', 'cash']), noAnswer: true });
      expect(screen.getByTestId('task-row-meds').props.accessibilityHint).toBe('near');
      expect(screen.queryByLabelText('One trip for all of these')).toBeNull();
      expect(notice()).toBe('noAnswer');
      mockRefreshProximity.mockResolvedValueOnce(true);
      act(() => { (mockLanternProps.at(-1)!.onTryAgain as () => void)(); });
      expect(mockRefreshProximity).toHaveBeenCalled();
    });

    it('says nothing of it once every task has an answer', () => {
      list({ noAnswer: true });
      expect(notice()).not.toBe('noAnswer');
    });
  });

  it('leaves isFar and "One trip for all of these" reading every task', () => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN, isLoading: false, coords: { lat: 38.7, lng: -9.1 },
      tasks: [t('meds', { poi: 'pharmacy', scheduledDate: '2026-12-09' }), t('cash', { poi: 'atm' })],
      poiPlaces: {},
    };
    render(<TodayScreen />);
    expect(screen.getByTestId('task-row-meds').props.accessibilityHint).toBe('far');
    expect(screen.getByTestId('task-row-cash').props.accessibilityHint).toBe('far');
    fireEvent.press(screen.getByLabelText('One trip for all of these'));
    expect(mockNavigate).toHaveBeenCalledWith('ItineraryOptions', expect.objectContaining({
      farTaskIds: ['meds', 'cash'],
    }));
  });
});

describe('TodayScreen UI — KAN-507 a trip that starts soon', () => {
  const faro = { id: 'faro', destination: 'Faro', cacheAreaId: 'trip:faro', startDate: '2026-12-11', endDate: '2026-12-15' };
  const shared = { id: 's', type: 'task', from: 'u2', username: 'maya', photoURL: null, taskId: 's', task: { title: 'Task s', category: 'errands' }, createdAt: { toMillis: () => 1 } };
  const dayOut = (date: string) => ({ id: 'o-7', destination: 'Belém', centerLat: 38.69, centerLng: -9.2, date, createdAt: {} });

  beforeEach(() => {
    mockMallCard = null;
    mockOutingDay = EMPTY_DAY;
    mockAreaOnPhone = true;
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [{ id: 't', title: 'Buy milk', category: 'errands', done: false, createdAt: {} }], trips: [faro] };
  });

  it('says the trip is coming, and opens the trips list', () => {
    render(<TodayScreen />);
    expect(screen.getByText('Off to Faro soon')).toBeTruthy();
    expect(screen.getByText(/^I'll know my way around · until /)).toBeTruthy();
    expect(screen.getByLabelText('Off to Faro soon — see your trips')).toBeTruthy();
    fireEvent.press(screen.getByTestId('trip-soon-row'));
    expect(mockNavigate).toHaveBeenCalledWith('Places', { tab: 'trips' });
  });

  it('shows the row, once, over the empty state when nothing is on the list yet', () => {
    mockHookReturn = { ...mockHookReturn, tasks: [] };
    render(<TodayScreen />);
    expect(screen.getByText('Nothing on today. That doesn’t mean nothing matters.')).toBeTruthy();
    expect(screen.getAllByTestId('trip-soon-row')).toHaveLength(1);
    fireEvent.press(screen.getByTestId('trip-soon-row'));
    expect(mockNavigate).toHaveBeenCalledWith('Places', { tab: 'trips' });
  });

  it('shows the row once with the list', () => {
    render(<TodayScreen />);
    expect(screen.getAllByTestId('trip-soon-row')).toHaveLength(1);
  });

  it('says only the first half without an end date', () => {
    mockHookReturn = { ...mockHookReturn, trips: [{ ...faro, endDate: undefined }] };
    render(<TodayScreen />);
    expect(screen.getByText("I'll know my way around")).toBeTruthy();
  });

  it('shows nothing on the day of departure', () => {
    mockHookReturn = { ...mockHookReturn, currentDay: '2026-12-11' };
    render(<TodayScreen />);
    expect(screen.queryByTestId('trip-soon-row')).toBeNull();
  });

  it('shows nothing when the area is not on the phone', () => {
    mockAreaOnPhone = false;
    render(<TodayScreen />);
    expect(screen.queryByTestId('trip-soon-row')).toBeNull();
  });

  it('yields to a friend row', () => {
    mockHookReturn = { ...mockHookReturn, requests: [shared], inboxCount: 1 };
    render(<TodayScreen />);
    expect(screen.getByTestId('friend-row')).toBeTruthy();
    expect(screen.queryByTestId('trip-soon-row')).toBeNull();
  });

  it('shows before a day out that starts later', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-09', upcoming: dayOut('2026-12-12') };
    render(<TodayScreen />);
    expect(screen.getByTestId('trip-soon-row')).toBeTruthy();
    expect(screen.queryByTestId('day-card-row')).toBeNull();
  });

  it('yields to a day out that starts first', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-09', upcoming: dayOut('2026-12-10') };
    render(<TodayScreen />);
    expect(screen.getByTestId('day-card-row')).toBeTruthy();
    expect(screen.queryByTestId('trip-soon-row')).toBeNull();
  });

  it('yields to a day out on the same date', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-09', upcoming: dayOut('2026-12-11') };
    render(<TodayScreen />);
    expect(screen.getByTestId('day-card-row')).toBeTruthy();
    expect(screen.queryByTestId('trip-soon-row')).toBeNull();
  });
});

describe('TodayScreen UI — KAN-508 the light opens Places I know', () => {
  const lastLantern = () => mockLanternProps[mockLanternProps.length - 1] as { onPress: () => void; notice: unknown };

  beforeEach(() => {
    mockMallCard = null;
    mockLanternProps.length = 0;
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [{ id: 't', title: 'Buy milk', category: 'errands', done: false, createdAt: {} }] };
  });

  it('opens Places from a known place, counts it, and ends the hint', () => {
    mockLanternState = { kind: 'home' };
    render(<TodayScreen />);
    act(() => lastLantern().onPress());
    expect(mockNavigate).toHaveBeenCalledWith('Places');
    expect(mockLogTap).toHaveBeenCalledWith('places_open', { via: 'lantern' });
    expect(mockOnLanternTap).toHaveBeenCalledTimes(1);
  });

  it('gives the Lantern the hint when it is owed and the light has a place', () => {
    mockLanternState = { kind: 'outside', cityName: 'Porto' };
    mockHintShow = true;
    render(<TodayScreen />);
    expect(lastLantern().notice).toBe('firstDaysHint');
  });

  it('never gives the hint without a place', () => {
    mockLanternState = { kind: 'locating' };
    mockHintShow = true;
    render(<TodayScreen />);
    expect(lastLantern().notice).toBeNull();
  });

  it('counts the trip row as a door too', () => {
    mockHookReturn = { ...mockHookReturn, trips: [{ id: 'faro', destination: 'Faro', cacheAreaId: 'trip:faro', startDate: '2026-12-11' }] };
    render(<TodayScreen />);
    fireEvent.press(screen.getByTestId('trip-soon-row'));
    expect(mockLogTap).toHaveBeenCalledWith('places_open', { via: 'trip_row' });
  });
});

describe('TodayScreen UI — KAN-509 the light calls', () => {
  const lastLantern = () => mockLanternProps[mockLanternProps.length - 1] as {
    onPress: () => void; notice: unknown; callName: unknown; callTypeLabel: unknown;
  };

  beforeEach(() => {
    mockMallCard = null;
    mockHintShow = false;
    mockLanternProps.length = 0;
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [{ id: 't', title: 'Buy milk', category: 'errands', done: false, createdAt: {} }] };
  });
  afterEach(() => { mockCalls = { favourite: null }; });

  it('gives the Lantern the favourite close by, named', () => {
    mockLanternState = { kind: 'outside', cityName: 'Alto do Rio' };
    mockCalls = { favourite: { key: 'cafe café marés', name: 'Café Marés', poiType: 'cafe' } };
    render(<TodayScreen />);
    expect(lastLantern().notice).toBe('favouriteNear');
    expect(lastLantern().callName).toBe('Café Marés');
  });

  it('a call beats the first-days hint', () => {
    mockLanternState = { kind: 'outside', cityName: 'Alto do Rio' };
    mockHintShow = true;
    mockCalls = { favourite: { key: 'k', name: 'Café Marés', poiType: 'cafe' } };
    render(<TodayScreen />);
    expect(lastLantern().notice).toBe('favouriteNear');
  });

  it('a tap while calling opens Places and says so', () => {
    mockLanternState = { kind: 'outside', cityName: 'Alto do Rio' };
    mockCalls = { favourite: { key: 'k', name: 'Café Marés', poiType: 'cafe' } };
    render(<TodayScreen />);
    act(() => lastLantern().onPress());
    expect(mockNavigate).toHaveBeenCalledWith('Places');
    expect(mockLogTap).toHaveBeenCalledWith('places_open', { via: 'lantern_call' });
  });

  it('reads the places again on focus after a favourite changed elsewhere, and only then', () => {
    const { markPlacesDirty } = jest.requireActual('../../src/services/taskMutationSignal');
    const refreshPlacesKnown = jest.fn(() => Promise.resolve());
    mockHookReturn = { ...mockHookReturn, refreshPlacesKnown, ensureCurrentDay: jest.fn(() => Promise.resolve()), refresh: jest.fn(() => Promise.resolve()) };
    mockLanternState = { kind: 'home' };
    const { rerender } = render(<TodayScreen />);
    rerender(<TodayScreen />);
    expect(refreshPlacesKnown).not.toHaveBeenCalled();
    markPlacesDirty();
    rerender(<TodayScreen />);
    expect(refreshPlacesKnown).toHaveBeenCalledTimes(1);
  });

  it('no call, no name', () => {
    mockLanternState = { kind: 'home' };
    render(<TodayScreen />);
    expect(lastLantern().callName).toBeNull();
  });
});

describe('TodayScreen UI — KAN-641 location is off', () => {
  afterEach(() => { mockMallCard = null; });

  it('calls no task far', () => {
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN, isLoading: false, permissionGranted: false,
      tasks: [{ id: 't', title: 'Buy milk', category: 'errands', done: false, poi: 'supermarket', createdAt: {} }],
    };
    const { unmount } = render(<TodayScreen />);
    expect(screen.getByTestId('task-row-t').props.accessibilityHint).toBe('near');
    unmount();
    mockHookReturn = { ...mockHookReturn, permissionGranted: true };
    render(<TodayScreen />);
    expect(screen.getByTestId('task-row-t').props.accessibilityHint).toBe('far');
  });
});

describe('TodayScreen UI — KAN-641 "I can\'t see where you are"', () => {
  beforeEach(() => {
    mockMallCard = null;
    mockOutingDay = EMPTY_DAY;
    mockLocationRow = { turnOn: jest.fn(), hide: jest.fn() };
    mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [{ id: 't', title: 'Buy milk', category: 'errands', done: false, poi: 'supermarket', createdAt: {} }] };
  });
  afterEach(() => { mockLocationRow = null; });

  it('wires the row to turning location on, and its × to hiding it', () => {
    render(<TodayScreen />);
    expect(screen.getByText("I can't see where you are")).toBeTruthy();
    fireEvent.press(screen.getByTestId('location-row'));
    expect(mockLocationRow!.turnOn).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByLabelText('Hide this'));
    expect(mockLocationRow!.hide).toHaveBeenCalledTimes(1);
  });

  it('comes before a day out, and yields to a friend', () => {
    mockOutingDay = { ...EMPTY_DAY, today: '2026-12-02', upcoming: { id: 'o-7', destination: 'Belém', centerLat: 38.69, centerLng: -9.2, date: '2026-12-05', createdAt: {} } };
    const { unmount } = render(<TodayScreen />);
    expect(screen.getByTestId('location-row')).toBeTruthy();
    expect(screen.queryByTestId('day-card-row')).toBeNull();
    unmount();

    mockHookReturn = { ...mockHookReturn, inboxCount: 1, requests: [{ id: 'task_u1_a', type: 'task', from: 'u1', username: 'maya', photoURL: null, taskId: 'a', task: { title: 'Task a', category: 'errands' }, createdAt: { toMillis: () => 1 } }] };
    render(<TodayScreen />);
    expect(screen.getByTestId('friend-row')).toBeTruthy();
    expect(screen.queryByTestId('location-row')).toBeNull();
  });
});

describe('TodayScreen UI — KAN-682 "I need an update"', () => {
  const { __resetAppUpdateForTests, noteUpdateNeeded } = require('../../src/services/appUpdate');
  const lantern = () => mockLanternProps[mockLanternProps.length - 1];
  beforeEach(() => {
    mockMallCard = null;
    mockOutingDay = EMPTY_DAY;
    mockLocationRow = { turnOn: jest.fn(), hide: jest.fn() };
    mockHookReturn = {
      ...DEFAULT_HOOK_RETURN, isLoading: false, permissionGranted: true,
      tasks: [{ id: 't', title: 'Buy milk', category: 'errands', done: false, poi: 'supermarket', createdAt: {} }],
    };
  });
  afterEach(() => { mockLocationRow = null; __resetAppUpdateForTests(); });

  it('takes the slot once a feature is refused, and opens Google Play', () => {
    const { unmount } = render(<TodayScreen />);
    expect(screen.queryByTestId('update-row')).toBeNull();
    unmount();
    noteUpdateNeeded();
    render(<TodayScreen />);
    expect(screen.queryByTestId('location-row')).toBeNull();
    const openURL = jest.spyOn(require('react-native').Linking, 'openURL').mockResolvedValue(true);
    fireEvent.press(screen.getByTestId('update-row'));
    expect(openURL).toHaveBeenCalledWith(expect.stringContaining('id=com.brush'));
    // Friends refused, places not: the Lantern and the tasks say nothing about it.
    expect(lantern().notice).not.toBe('updateNeeded');
    expect(screen.getByTestId('task-row-t').props.accessibilityHint).toBe('far');
  });

  it('with the place search refused, the Lantern says why and no task is called far', () => {
    noteUpdateNeeded(true);
    render(<TodayScreen />);
    expect(lantern().notice).toBe('updateNeeded');
    expect(screen.getByTestId('task-row-t').props.accessibilityHint).toBe('near');
  });

  it('shows over an empty list too', () => {
    mockHookReturn = { ...mockHookReturn, tasks: [] };
    noteUpdateNeeded();
    render(<TodayScreen />);
    expect(screen.getByTestId('update-row')).toBeTruthy();
  });
});

it('opens the list of a task that has one, and the form for any other (KAN-706)', () => {
  mockMallCard = null;
  mockOutingDay = EMPTY_DAY;
  mockNavigate.mockClear();
  const plain = { id: 'p', title: 'Buy milk', done: false, createdAt: {} };
  const listed = { id: 'l', title: 'Supermarket', poi: 'supermarket', done: false, createdAt: {}, list: { a: { text: 'Milk', at: 1 } } };
  mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [plain, listed] };
  render(<TodayScreen />);
  // The stub's long press stands for a tap on the row's body.
  fireEvent(screen.getByTestId('task-row-l'), 'longPress');
  expect(mockNavigate).toHaveBeenLastCalledWith('TaskList', { taskId: 'l' });
  fireEvent(screen.getByTestId('task-row-p'), 'longPress');
  expect(mockNavigate).toHaveBeenLastCalledWith('TaskForm', expect.objectContaining({ task: plain }));
});

it.each([undefined, { a: { text: 'Milk', at: 1, painted: true } }])('a done task opens as what it was, with a list or without (KAN-713)', list => {
  mockMallCard = null;
  mockOutingDay = EMPTY_DAY;
  mockNavigate.mockClear();
  const done = { id: 'd', title: 'Supermarket', poi: 'supermarket', done: true, createdAt: {}, list };
  mockHookReturn = { ...DEFAULT_HOOK_RETURN, isLoading: false, tasks: [done] };
  render(<TodayScreen />);
  fireEvent(screen.getByTestId('task-row-d'), 'longPress');
  expect(mockNavigate.mock.calls).toEqual([['DoneTask', { task: done }]]);
});
