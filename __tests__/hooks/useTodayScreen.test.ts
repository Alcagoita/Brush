/**
 * KAN-59 / KAN-154 — useTodayScreen hook tests.
 *
 * Covers:
 *   - isLoading: true initially, false after one-shot fetch resolves
 *   - isRefreshing: true during pull-to-refresh, false after
 *   - error: null on success, string on fetch failure
 *   - refresh(): re-runs the full fetch (used by onTaskAdded after task creation)
 *   - Proximity engine: starts when undone POI tasks are present
 *   - Proximity engine: does NOT start without POI tasks
 *   - Optimistic toggle: calls setTaskDone
 *   - Progress derived values: totalTasks, doneTasks, progress, nearbyCount
 */

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockGetTasksForDate        = jest.fn();
const mockEnsureCurrentDay       = jest.fn();
const mockGetCategories          = jest.fn();
const mockGetUser                = jest.fn();
const mockGetUserPreferences     = jest.fn();
const mockGetPoiPreferencesMap   = jest.fn();
const mockGetTotalPoints         = jest.fn();
const mockSetTaskDone            = jest.fn();
const mockRunProximitySearch     = jest.fn();
const mockTakeReconnectCheck = jest.fn();
let mockSearchSettled: () => Promise<unknown> = () => Promise.resolve();
const mockStartTracking          = jest.fn();
const mockStopTracking           = jest.fn();
const mockGetTaughtPlaces = jest.fn().mockResolvedValue([]);
const mockGetTrips = jest.fn().mockResolvedValue([]);
const mockGetMallSnapshot = jest.fn().mockResolvedValue(null);
const mockSetFavouritePlaces           = jest.fn();
const mockSetActiveTrips             = jest.fn();
const mockSetMallSnapshot            = jest.fn();
const mockSetHomeLocation            = jest.fn();
const mockGetSavedActiveTasks = jest.fn();
const mockGetSavedUserPreferences = jest.fn();
const mockGetSavedUser = jest.fn();
const mockClearBootData = jest.fn();
let mockBootData: any = null;

const mockFinishPainted = jest.fn(async (..._a: unknown[]) => {});
const mockGetTaskFromServer = jest.fn();
const mockGetSavedTask = jest.fn();
const mockWatch = {
  takeWatchPaints: jest.fn(), takeWatchChange: jest.fn(),
  getWatchDeletes: jest.fn().mockResolvedValue([]), forgetWatchDelete: jest.fn(),
};
jest.mock('../../src/native/WearSyncModule', () => ({ __esModule: true, get default() { return mockWatch; } }));
jest.mock('../../src/services/firestore/tasks', () => ({
  ...jest.requireActual('../../src/services/firestore/tasks'),
  getTaskFromServer: (...args: unknown[]) => mockGetTaskFromServer(...args),
  getSavedTask: (...args: unknown[]) => mockGetSavedTask(...args),
}));
jest.mock('../../src/services/leaveList', () => ({ finishPaintedList: (...a: unknown[]) => mockFinishPainted(...a) }));
jest.mock('../../src/services/highAccuracyNotification', () => ({
  HIGH_ACCURACY_ACTION_OFF: 'high-accuracy-off',
  showHighAccuracyNotification: jest.fn().mockResolvedValue(undefined),
  cancelHighAccuracyNotification: jest.fn().mockResolvedValue(undefined),
  isHighAccuracyNotificationShown: jest.fn().mockResolvedValue(true),
}));

jest.mock('../../src/services/firestore', () => ({
  setHighAccuracyUntilPref: jest.fn().mockResolvedValue(undefined),
  getTasksForDate:      (...args: unknown[]) => mockGetTasksForDate(...args),
  ensureCurrentDay:     (...args: unknown[]) => mockEnsureCurrentDay(...args),
  getSavedActiveTasks:  (...args: unknown[]) => mockGetSavedActiveTasks(...args),
  getSavedUserPreferences: (...args: unknown[]) => mockGetSavedUserPreferences(...args),
  getSavedUser: (...args: unknown[]) => mockGetSavedUser(...args),
  filterActiveTasksForDate: (tasks: any[], today: string) => tasks.filter(task =>
    !task.done && (!task.scheduledDate || task.scheduledDate >= today),
  ),
  getCategories:        (...args: unknown[]) => mockGetCategories(...args),
  getUser:              (...args: unknown[]) => mockGetUser(...args),
  upsertUser:           jest.fn().mockResolvedValue(undefined),
  serverTimestamp:      jest.fn().mockReturnValue('SERVER_TIMESTAMP'),
  getUserPreferences:   (...args: unknown[]) => mockGetUserPreferences(...args),
  getPoiPreferencesMap: (...args: unknown[]) => mockGetPoiPreferencesMap(...args),
  getTotalPoints:       (...args: unknown[]) => mockGetTotalPoints(...args),
  setTaskDone:          (...args: unknown[]) => mockSetTaskDone(...args),
  getTaughtPlaces:       (...args: unknown[]) => mockGetTaughtPlaces(...args),
  getTrips:              (...args: unknown[]) => mockGetTrips(...args),
}));

jest.mock('../../src/services/calendar', () => ({
  fetchCalendarEvents: jest.fn().mockResolvedValue([]),
}));

// useOffGridWelcomeBack's own behavior (toast + cleanup) is covered by its
// dedicated test file — stub it here so this file only tests useTodayScreen's
// composition, without also needing habitatCache/deleteTrip mocks.
jest.mock('../../src/hooks/useOffGridWelcomeBack', () => ({
  useOffGridWelcomeBack: jest.fn(),
}));

jest.mock('../../src/services/tripSuggestions', () => ({
  detectCalendarSignal:    jest.fn().mockReturnValue(null),
  getDismissedSignalIds:   jest.fn().mockReturnValue(new Set()),
  dismissSignal:           jest.fn(),
  CALENDAR_SIGNAL_LOOKAHEAD_DAYS: 7,
}));

jest.mock('../../src/services/mallSnapshots', () => ({
  getMallSnapshot: (...args: unknown[]) => mockGetMallSnapshot(...args),
}));

// errandBundles.ts opens its own expo-sqlite db — not under test here (see
// errandBundles.test.ts / useErrandBundle.test.ts), so stub it out wholesale.
jest.mock('../../src/services/errandBundles', () => ({
  computeErrandBundles: jest.fn().mockReturnValue([]),
  errandBundleKey: (bundle: { anchor: { placeId: string } }) => bundle.anchor.placeId,
  isBundleDismissedToday: jest.fn().mockReturnValue(false),
  getDismissedBundleKeysToday: jest.fn().mockReturnValue(new Set()),
  dismissBundleForToday: jest.fn(),
}));

jest.mock('../../src/services/friends', () => ({
  getRequests: jest.fn().mockResolvedValue([]),
}));

jest.mock('../../src/services/wearSync', () => ({
  syncTasksToWatch: jest.fn(),
  onWatchChange: jest.fn(),
}));

let mockToday = '2026-06-15';
jest.mock('../../src/utils/date', () => ({
  todayISO: () => mockToday,
}));

jest.mock('../../src/store/appStore', () => ({
  useAppStore: {
    getState: () => ({ bootData: mockBootData, clearBootData: mockClearBootData }),
  },
}));

// useErrandBundle -> clusterLeisure -> habitatCache -> expo-sqlite (ESM,
// untransformed under this config). Stub the leisure lookup itself; the
// bundle service above is already mocked, and neither is what these tests
// assert on. See __tests__/services/clusterLeisure.test.ts for its own suite.
jest.mock('../../src/services/clusterLeisure', () => ({
  findClusterLeisure: jest.fn(() => null),
}));

// KAN-280 — useTaskCompletion cancels a task's reminder on brush.
const mockCancelTaskReminder = jest.fn().mockResolvedValue(undefined);
const mockRefreshDatedTaskHandoff = jest.fn().mockResolvedValue(undefined);
jest.mock('../../src/services/notifications', () => ({
  cancelTaskReminder: (...args: unknown[]) => mockCancelTaskReminder(...args),
}));
jest.mock('../../src/services/datedTaskHandoff', () => ({
  refreshDatedTaskHandoff: (...args: unknown[]) => mockRefreshDatedTaskHandoff(...args),
}));

const mockCheckLocation = jest.fn().mockResolvedValue(true);
let mockLocationAllowed = true;
jest.mock('../../src/services/locationAccess', () => ({
  checkLocationAllowed: () => mockCheckLocation(),
  useLocationAccess: () => ({ allowed: mockLocationAllowed, permitted: true, asking: false }),
}));

const mockSetTrackingAccuracy = jest.fn();
jest.mock('../../src/services/geolocation', () => ({
  setTrackingKeptInBackground: jest.fn(),
  pauseTrackingOffScreen: jest.fn(),
  isWatchingInBackground: jest.fn(() => false),
  // KAN-301 — useProximityEngine seeds the Lantern's position with one
  // low-accuracy fix on permission grant. Mocked so it resolves cleanly.
  getPositionLowAccuracy:    jest.fn().mockResolvedValue({ lat: 0, lng: 0 }),
  // KAN-377 — the nearby search is driven by a foreground distance watcher
  // now, not a timer. These tests don't move the user, so the watcher never
  // fires; they only need it to exist.
  startTracking:             (...args: unknown[]) => mockStartTracking(...args),
  setTrackingBatterySaver: jest.fn(),
  setTrackingAccuracy:       (...args: unknown[]) => mockSetTrackingAccuracy(...args),
  stopTracking:              () => mockStopTracking(),
  LocationContext:           {},
}));

jest.mock('../../src/services/proximity', () => ({
  takeReconnectCheck: (uid: string) => mockTakeReconnectCheck(uid),
  proximitySearchSettled: () => mockSearchSettled(),
  runProximitySearch:            (...args: unknown[]) => mockRunProximitySearch(...args),
  // The automatic paths (mount, foreground) go through the snapshot-reusing
  // wrapper since the KAN-285 follow-up; the mock predated it and omitting it
  // threw "is not a function" out of the hook's mount effect.
  runProximitySearchOrReuseSnapshot: (...args: unknown[]) => mockRunProximitySearch(...args),
  getLastSearchCoords:           jest.fn().mockReturnValue(null),
  // useTaskCompletion reads this to stamp completedTripId — omitting it threw
  // "is not a function" inside handleToggle's try block, silently swallowing
  // every optimistic-toggle test (caught by the same block's catch/revert).
  getActivePlaceContext:         jest.fn().mockReturnValue(null),
  updateProximityPoiPreferences: jest.fn(),
  setPlaceContextTap:            jest.fn(),
  setNavigateToTripPlanner:      jest.fn(),
  clearFirstPlacesState:      jest.fn(),
  setLeisurePlacesListener:      jest.fn(),
  updateNotifNearbyEnabled:      jest.fn(),
  updateExitPromptPref:          jest.fn(),
  setFavouritePlaces:            (...args: unknown[]) => mockSetFavouritePlaces(...args),
  setActiveTrips:                (...args: unknown[]) => mockSetActiveTrips(...args),
  setMallSnapshot:               (...args: unknown[]) => mockSetMallSnapshot(...args),
}));

jest.mock('../../src/services/home', () => ({
  setHomeLocation: (...args: unknown[]) => mockSetHomeLocation(...args),
}));

jest.mock('../../src/services/maps', () => ({
  getDistanceMeters: jest.fn().mockReturnValue(0),
  formatDistance: (m: number) => `${m} m`,
}));


// ─── Imports (after mocks) ────────────────────────────────────────────────────

import NetInfo from '@react-native-community/netinfo';
import { AppState, DeviceEventEmitter, Platform } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { askToBrush, tellBrushedFromNotification, tellTaskListChanged } from '../../src/services/brushSignal';
import { useTodayScreen } from '../../src/hooks/useTodayScreen';
import { getLastSearchCoords } from '../../src/services/proximity';
import { getDistanceMeters } from '../../src/services/maps';
import { readSharedTask } from '../../src/services/sharedTasks';
import { tellListsChanged } from '../../src/services/taskMutationSignal';
import { onWatchChange, syncTasksToWatch } from '../../src/services/wearSync';
import { useTodayScreenData } from '../../src/hooks/useTodayScreen/useTodayScreenData';
import { __resetHighAccuracyForTests, closeHighAccuracyWindow } from '../../src/services/highAccuracy';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const UID = 'test-uid';

const TASK = {
  id:        'task-1',
  title:     'Buy milk',
  category:  'errands',
  done:      false,
  date:      '2026-06-15',
  createdAt: { toDate: () => new Date() } as any,
};

const POI_TASK = {
  ...TASK,
  id:  'poi-task-1',
  poi: 'pharmacy',
};

// ─── Helper ───────────────────────────────────────────────────────────────────

function setupDefaults() {
  mockGetSavedActiveTasks.mockResolvedValue([]);
  mockGetSavedUserPreferences.mockResolvedValue({});
  mockGetSavedUser.mockRejectedValue(new Error('not on the phone'));
  mockGetTasksForDate.mockResolvedValue([]);
  mockEnsureCurrentDay.mockImplementation(async (uid: string) => ({
    tasks: await mockGetTasksForDate(uid, '2026-06-15'),
    persistence: Promise.resolve(),
  }));
  mockGetCategories.mockResolvedValue([]);
  mockGetUser.mockResolvedValue(null);
  mockGetUserPreferences.mockResolvedValue({});
  mockGetPoiPreferencesMap.mockResolvedValue({});
  mockGetTotalPoints.mockResolvedValue(0);
  mockSetTaskDone.mockResolvedValue({ synced: Promise.resolve() });
  mockRunProximitySearch.mockResolvedValue(undefined);
  mockTakeReconnectCheck.mockReset().mockReturnValue(false);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockBootData = null;
  setupDefaults();
});

describe('useTodayScreen — a task marked done from a notification (KAN-648)', () => {
  it('shows it done without reading the list again', async () => {
    setupDefaults();
    mockGetTasksForDate.mockResolvedValue([TASK]);
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(result.current.tasks[0].done).toBe(false);

    act(() => tellBrushedFromNotification(TASK.id));

    expect(result.current.tasks[0].done).toBe(true);
  });
});

describe('useTodayScreen — the list inside a task (KAN-706)', () => {
  it('finishes a list left painted once the tasks were read, also with none on Today', async () => {
    mockFinishPainted.mockClear();
    let answer!: (tasks: unknown[]) => void;
    mockGetTasksForDate.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
    const { result } = renderHook(() => useTodayScreen(UID));
    expect(mockFinishPainted).not.toHaveBeenCalled();
    await act(async () => { answer([]); });
    expect(result.current.tasks).toEqual([]);
    expect(mockFinishPainted.mock.calls).toEqual([[UID]]);
    await act(async () => { await result.current.refresh(); });
    expect(mockFinishPainted.mock.calls).toEqual([[UID]]);
  });

  it('shows a painted line, and brushes for the list screen', async () => {
    mockGetTasksForDate.mockResolvedValue([TASK]);
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    const list = { a: { text: 'Milk', at: 1, painted: true } };
    act(() => tellTaskListChanged({ id: TASK.id, list }));
    expect(result.current.tasks[0].list).toEqual(list);
    await act(async () => { expect(await askToBrush(TASK.id)).toBe(true); });
    expect(result.current.tasks[0].done).toBe(true);
    await act(async () => { expect(await askToBrush(TASK.id, false)).toBe(true); });
    expect(result.current.tasks[0].done).toBe(false);
  });
});

describe('useTodayScreen — the day the list was read for (KAN-506)', () => {
  it('exposes the local day', async () => {
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(result.current.currentDay).toBe('2026-06-15');
  });
});

describe('useTodayScreen — what friends sent (KAN-505, KAN-650)', () => {
  const { getRequests } = jest.requireMock('../../src/services/friends') as { getRequests: jest.Mock };

  it('reads the list once and counts the bell from it', async () => {
    const list = [{ id: 's1' }, { id: 's2' }];
    getRequests.mockResolvedValueOnce(list);
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(getRequests).toHaveBeenCalledTimes(1);
    expect(result.current.requests).toEqual(list);
    expect(result.current.inboxCount).toBe(2);
  });

  it('reads again when a friend changes something while Today is open (KAN-650)', async () => {
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    getRequests.mockResolvedValueOnce([{ id: 'invite_bob', type: 'invite' }]);
    await act(async () => { tellListsChanged(); });
    expect(result.current.inboxCount).toBe(1);
  });

  it('one deleted on the watch leaves the list and takes its reminder along (KAN-710)', async () => {
    const other = { ...TASK, id: 'other' };
    mockGetTasksForDate.mockResolvedValue([TASK, other]);
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    mockGetTasksForDate.mockClear();
    mockCancelTaskReminder.mockClear();
    const deleted = jest.mocked(onWatchChange).mock.lastCall![3];
    await act(async () => { await deleted({ id: TASK.id }); });
    expect(result.current.tasks).toEqual([other]);
    expect(mockCancelTaskReminder).toHaveBeenCalledWith(TASK.id);
    expect(mockGetTasksForDate).not.toHaveBeenCalled();
  });

  it('a read already on its way does not bring a deleted one back, and the next one says what is there (KAN-710)', async () => {
    const other = { ...TASK, id: 'other' };
    mockGetTasksForDate.mockResolvedValue([TASK, other]);
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    let answer!: (tasks: unknown[]) => void;
    mockGetTasksForDate.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
    const [, reload, , deleted] = jest.mocked(onWatchChange).mock.lastCall!;
    let reading!: Promise<boolean>;
    act(() => { reading = reload(); });
    await act(async () => { await deleted({ id: TASK.id }); });
    await act(async () => { answer([TASK, other]); await reading; });
    expect(result.current.tasks.map(t => t.id)).toEqual(['other']);
    await act(async () => { await reload(); });
    expect(result.current.tasks.map(t => t.id)).toEqual([TASK.id, 'other']);
  });

  it('one shared task that changed replaces its row and reads nothing again (KAN-711)', async () => {
    const other = { ...TASK, id: 'other' };
    mockGetTasksForDate.mockResolvedValue([TASK, other]);
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    mockGetTasksForDate.mockClear();
    mockGetTaskFromServer.mockResolvedValueOnce({ ...TASK, title: 'Changed' });
    await act(() => readSharedTask(UID, TASK.id));
    expect(result.current.tasks.map(t => t.title)).toEqual(['Changed', other.title]);
    expect(result.current.tasks[1]).toBe(other);
    mockGetTaskFromServer.mockResolvedValueOnce(null);
    await act(() => readSharedTask(UID, TASK.id));
    expect(result.current.tasks).toEqual([other]);
    expect(mockGetTasksForDate).not.toHaveBeenCalled();
  });

  it('a failed read leaves no row and no count, and nothing else breaks', async () => {
    mockGetTasksForDate.mockResolvedValue([TASK]);
    getRequests.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(result.current.requests).toEqual([]);
    expect(result.current.inboxCount).toBe(0);
    expect(result.current.tasks).toEqual([TASK]);
    expect(result.current.error).toBeNull();
  });
});

describe('useTodayScreen — the watch (KAN-661)', () => {
  const sent = syncTasksToWatch as jest.Mock;

  it('is told nothing until the list has been read, then even an empty one', async () => {
    let answer!: (tasks: unknown[]) => void;
    mockGetTasksForDate.mockReturnValue(new Promise(resolve => { answer = resolve; }));
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(sent).not.toHaveBeenCalled();
    await act(async () => { answer([]); });
    expect(sent).toHaveBeenLastCalledWith([], UID);
  });

  it('is not told the list is empty when it could not be read', async () => {
    mockGetTasksForDate.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(result.current.error).not.toBeNull();
    expect(sent).not.toHaveBeenCalled();
  });
});

describe('useTodayScreen — painted and brushed on the watch (KAN-722)', () => {
  const os = Platform.OS;
  const DONE = { ...TASK, done: true };
  const other = { ...TASK, id: 'other' };
  const LINES = { l1: { text: 'Bread', at: 1, painted: true, paintedAt: 2 } };

  beforeEach(() => {
    Platform.OS = 'android';
    mockWatch.takeWatchPaints.mockReset().mockResolvedValue([]);
    mockWatch.takeWatchChange.mockReset().mockResolvedValue(false);
    jest.mocked(onWatchChange).mockImplementation(
      jest.requireActual('../../src/services/wearSync').onWatchChange);
  });
  afterEach(() => {
    Platform.OS = os;
    jest.mocked(onWatchChange).mockReset();
  });

  async function open() {
    mockGetTasksForDate.mockResolvedValue([TASK, other]);
    const view = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    return view;
  }

  it('shows it done when both arrive together and the phone\'s copy still says open', async () => {
    const { result, unmount } = await open();
    mockGetSavedTask.mockResolvedValue({ ...TASK });
    mockGetTasksForDate.mockResolvedValue([DONE, other]);
    mockWatch.takeWatchPaints.mockResolvedValueOnce([TASK.id]);
    mockWatch.takeWatchChange.mockResolvedValueOnce(true);
    await act(async () => { DeviceEventEmitter.emit('BrushWatchChanged', UID); });
    expect(mockGetSavedTask).toHaveBeenCalledWith(UID, TASK.id);
    expect(result.current.tasks.map(t => [t.id, t.done])).toEqual([[TASK.id, true], ['other', false]]);
    unmount();
  });

  // act() renders sooner than the app does: here the list read starts before the painted row is drawn.
  it('shows it done when the painted row is not drawn yet as the list read starts', async () => {
    const { result, unmount } = await open();
    mockGetSavedTask.mockResolvedValue({ ...TASK });
    mockGetTasksForDate.mockResolvedValue([DONE, other]);
    mockWatch.takeWatchPaints.mockResolvedValueOnce([TASK.id]);
    mockWatch.takeWatchChange.mockResolvedValueOnce(true);
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      DeviceEventEmitter.emit('BrushWatchChanged', UID);
      await new Promise(resolve => setTimeout(resolve, 50));
    } finally {
      env.IS_REACT_ACT_ENVIRONMENT = true;
    }
    expect(result.current.tasks.map(t => [t.id, t.done])).toEqual([[TASK.id, true], ['other', false]]);
    unmount();
  });

  it('shows it done when the brush arrives while the painted task is still being read', async () => {
    const { result, unmount } = await open();
    let saved!: (task: unknown) => void;
    mockGetSavedTask.mockReturnValue(new Promise(resolve => { saved = resolve; }));
    mockGetTasksForDate.mockResolvedValue([DONE, other]);
    mockWatch.takeWatchPaints.mockResolvedValueOnce([TASK.id]);
    await act(async () => { DeviceEventEmitter.emit('BrushWatchChanged', UID); });
    mockWatch.takeWatchChange.mockResolvedValueOnce(true);
    await act(async () => { DeviceEventEmitter.emit('BrushWatchChanged', UID); });
    await act(async () => { saved({ ...TASK }); });
    expect(result.current.tasks.map(t => [t.id, t.done])).toEqual([[TASK.id, true], ['other', false]]);
    unmount();
  });

  it('still keeps what the user changes on the phone while the list is being read (KAN-611)', async () => {
    const { result, unmount } = await open();
    mockGetSavedTask.mockResolvedValue({ ...TASK });
    let answer!: (tasks: unknown[]) => void;
    mockGetTasksForDate.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
    mockWatch.takeWatchPaints.mockResolvedValueOnce([TASK.id]);
    mockWatch.takeWatchChange.mockResolvedValueOnce(true);
    await act(async () => { DeviceEventEmitter.emit('BrushWatchChanged', UID); });
    await act(async () => { tellTaskListChanged({ id: 'other', list: LINES }); });
    await act(async () => { answer([DONE, other]); });
    expect(result.current.tasks.map(t => [t.list, t.done])).toEqual([[undefined, true], [LINES, false]]);
    unmount();
  });
});

describe('useTodayScreen — location (KAN-641)', () => {
  it('checks it on opening and on coming back, never more', async () => {
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(mockCheckLocation).toHaveBeenCalledTimes(1);

    const listenersOf = (event: string) => (AppState.addEventListener as jest.Mock).mock.calls
      .filter(([name]) => name === event).map(([, listener]) => listener);
    const listeners = listenersOf('change');
    await act(async () => { listeners.forEach(l => l('background')); listeners.forEach(l => l('active')); });
    expect(mockCheckLocation).toHaveBeenCalledTimes(2);

    // Android's shade closed, where location can be switched.
    await act(async () => { listenersOf('focus').at(-1)(); });
    expect(mockCheckLocation).toHaveBeenCalledTimes(3);
  });
});

describe('useTodayScreen — one-shot fetch', () => {
  it('starts in loading state before the fetch resolves', async () => {
    const { result } = renderHook(() => useTodayScreen(UID));
    expect(result.current.isLoading).toBe(true);
    expect(result.current.error).toBeNull();
    await act(async () => {});
  });

  it('clears fetch timeouts after successful and failed reads', async () => {
    jest.useFakeTimers();
    try {
      mockGetCategories.mockRejectedValueOnce(new Error('offline'));
      const { unmount } = renderHook(() => useTodayScreen(UID));
      await act(async () => {});
      unmount();
      jest.advanceTimersByTime(0);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('transitions to loaded after the fetch resolves', async () => {
    mockGetTasksForDate.mockResolvedValue([TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0].id).toBe('task-1');
  });

  it('sets error when the fetch fails', async () => {
    mockGetTasksForDate.mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBe('Could not load tasks. Check your connection.');
  });

  it('keeps cached task data when an auxiliary offline read fails', async () => {
    mockGetTasksForDate.mockResolvedValue([TASK]);
    mockGetCategories.mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.tasks).toEqual([TASK]);
  });

  it('reports the task read result to the watch even when Today keeps cached rows', async () => {
    mockGetTasksForDate.mockResolvedValueOnce([TASK]).mockRejectedValueOnce(new Error('offline'));
    renderHook(() => useTodayScreenData(UID));
    await act(async () => {});
    const reload = jest.mocked(onWatchChange).mock.calls[0][1];
    await act(async () => { expect(await reload()).toBe(false); });
    await act(async () => { expect(await reload()).toBe(true); });
  });

  it('keeps cached task data when a refresh tasks read fails offline', async () => {
    mockGetTasksForDate
      .mockResolvedValueOnce([TASK])
      .mockRejectedValueOnce(new Error('offline'));

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    await act(async () => { result.current.refresh(); });
    await act(async () => {});

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isRefreshing).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.tasks).toEqual([TASK]);
  });

  it('times out a hung auxiliary read instead of staying in loading forever', async () => {
    jest.useFakeTimers();
    try {
      mockGetTasksForDate.mockResolvedValue([TASK]);
      mockEnsureCurrentDay.mockResolvedValue({ tasks: [TASK], persistence: Promise.resolve() });
      mockGetCategories.mockReturnValue(new Promise(() => {}));

      const { result } = renderHook(() => useTodayScreen(UID));
      await act(async () => {
        jest.advanceTimersByTime(5_000);
      });
      await act(async () => {});

      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.tasks).toEqual([TASK]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('returns empty tasks and no error when uid is undefined', async () => {
    const { result } = renderHook(() => useTodayScreen(undefined));
    await act(async () => {});

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.tasks).toHaveLength(0);
  });

  it('revalidates splash boot tasks against a fresh local day before rendering', async () => {
    mockBootData = {
      ownerUid: UID,
      tasks: [
        { ...TASK, id: 'undated' },
        { ...TASK, id: 'past', scheduledDate: '2026-06-14' },
        { ...TASK, id: 'today', scheduledDate: '2026-06-15' },
      ],
      customCategories: [], totalPoints: 0, requests: [],
      trips: [], mallSnapshot: null, userData: null, userPrefs: {}, poiPrefsMap: {},
    };

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.tasks.map(task => task.id)).toEqual(['undated', 'today']);
  });

  it('takes home from the phone when the splash could not read the user (KAN-678)', async () => {
    const boot = {
      ownerUid: UID, tasks: [], customCategories: [], totalPoints: 0, requests: [],
      trips: [], mallSnapshot: null, userData: null, userPrefs: {}, poiPrefsMap: {},
    };
    const home = { address: 'Home', lat: 38.72, lng: -9.14 };
    mockBootData = boot;
    mockGetSavedUser.mockResolvedValue({ uid: UID, home });
    const first = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(mockSetHomeLocation).toHaveBeenCalledWith(home);
    first.unmount();

    // Nothing on the phone either: still unknown, so nothing says "no home".
    mockSetHomeLocation.mockClear();
    mockBootData = boot;
    mockGetSavedUser.mockRejectedValue(new Error('not on the phone'));
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(mockSetHomeLocation).not.toHaveBeenCalled();
  });
});

describe('useTodayScreen — the phone\'s copy first (KAN-611)', () => {
  const SAVED = { ...TASK, id: 'saved' };
  const FRESH = { ...TASK, id: 'fresh' };
  const answer = (tasks: unknown[]) => ({ tasks, persistence: Promise.resolve() });

  it('shows the saved tasks while the server has not answered', async () => {
    mockGetSavedActiveTasks.mockResolvedValue([SAVED]);
    let finish!: (tasks: unknown[]) => void;
    mockGetTasksForDate.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.tasks).toEqual([SAVED]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    await act(async () => { finish([FRESH]); });
  });

  it('keeps them past the timeout, and takes the late answer', async () => {
    jest.useFakeTimers();
    try {
      mockGetSavedActiveTasks.mockResolvedValue([SAVED]);
      let resolve: (value: unknown) => void = () => {};
      mockEnsureCurrentDay.mockReturnValue(new Promise(r => { resolve = r; }));
      const { result } = renderHook(() => useTodayScreen(UID));
      await act(async () => {});
      await act(async () => { jest.advanceTimersByTime(5_000); });

      expect(result.current.tasks).toEqual([SAVED]);
      expect(result.current.error).toBeNull();

      await act(async () => { resolve(answer([FRESH])); });
      expect(result.current.tasks).toEqual([FRESH]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('with nothing saved, a late answer replaces the error', async () => {
    jest.useFakeTimers();
    try {
      let resolve: (value: unknown) => void = () => {};
      mockEnsureCurrentDay.mockReturnValue(new Promise(r => { resolve = r; }));
      const { result } = renderHook(() => useTodayScreen(UID));
      await act(async () => {});
      await act(async () => { jest.advanceTimersByTime(5_000); });
      expect(result.current.error).toBe('Could not load tasks. Check your connection.');

      await act(async () => { resolve(answer([FRESH])); });
      expect(result.current.tasks).toEqual([FRESH]);
      expect(result.current.error).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it.each([
    ['switched off', () => mockGetSavedUserPreferences.mockResolvedValue({ notif_nearby_enabled: false })],
    ['not on the phone', () => mockGetSavedUserPreferences.mockRejectedValue(new Error('cache'))],
  ])('keeps nearby notifications off before showing saved tasks (%s)', async (_case, arrange) => {
    const notif = jest.requireMock('../../src/services/proximity').updateNotifNearbyEnabled as jest.Mock;
    notif.mockClear();
    arrange();
    mockGetSavedActiveTasks.mockResolvedValue([SAVED]);
    let finish!: (tasks: unknown[]) => void;
    mockGetTasksForDate.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.tasks).toEqual([SAVED]);
    expect(notif.mock.calls).toEqual([[false]]);
    await act(async () => { finish([FRESH]); });
  });

  it('keeps a brush made while another read was still pending', async () => {
    jest.useFakeTimers();
    try {
      // The server answers the tasks at once; the points read never does.
      mockGetTotalPoints.mockReturnValue(new Promise(() => {}));
      let resolve: (value: unknown) => void = () => {};
      mockEnsureCurrentDay.mockReturnValue(new Promise(r => { resolve = r; }));
      mockGetSavedActiveTasks.mockResolvedValue([SAVED]);
      const { result } = renderHook(() => useTodayScreen(UID));
      await act(async () => {});
      await act(async () => { resolve(answer([SAVED, FRESH])); });

      await act(async () => { await result.current.handleToggle('saved', true); });
      await act(async () => { jest.advanceTimersByTime(5_000); });

      expect(result.current.tasks.map(t => [t.id, t.done])).toEqual([['saved', true], ['fresh', false]]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('a failed saved read still asks the server', async () => {
    mockGetSavedActiveTasks.mockRejectedValue(new Error('cache'));
    mockGetTasksForDate.mockResolvedValue([FRESH]);
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.tasks).toEqual([FRESH]);
  });
});

describe('useTodayScreenData — midnight refresh', () => {
  it('drops the brushed rows at midnight even when the new read fails', async () => {
    jest.useFakeTimers({ now: new Date(2026, 5, 15, 23, 59, 50) });
    try {
      mockEnsureCurrentDay.mockResolvedValueOnce({ tasks: [
        { id: 'open', title: 'Open', done: false },
        { id: 'brushed', title: 'Brushed', done: true },
      ], persistence: Promise.resolve() });
      mockEnsureCurrentDay.mockRejectedValue(new Error('offline'));
      const { result, unmount } = renderHook(() => useTodayScreenData(UID));
      await act(async () => {});
      expect(result.current.tasks.map(t => t.id)).toEqual(['open', 'brushed']);

      mockToday = '2026-06-16';
      await act(async () => { jest.advanceTimersByTime(11_000); });

      expect(result.current.tasks.map(t => t.id)).toEqual(['open']);
      unmount();
    } finally {
      mockToday = '2026-06-15';
      jest.useRealTimers();
    }
  });

  // KAN-550 review: the midnight refresh is a full loadData, so it can still be
  // in flight when the hook unmounts. It must not schedule another timer then.
  it('does not reschedule the midnight timer after unmounting mid-refresh', async () => {
    jest.useFakeTimers({ now: new Date(2026, 5, 15, 23, 59, 50) });
    try {
      const { unmount } = renderHook(() => useTodayScreenData(UID));
      await act(async () => {});
      const scheduled = jest.spyOn(global, 'setTimeout');

      // Fire the midnight timer, then unmount before its refresh settles.
      jest.advanceTimersByTime(11_000);
      unmount();
      await act(async () => {});

      const nextMidnightTimers = scheduled.mock.calls.filter(([, ms]) => (ms ?? 0) > 60 * 60 * 1000);
      expect(nextMidnightTimers).toHaveLength(0);
      scheduled.mockRestore();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('useTodayScreen — refresh', () => {
  it('re-runs the full fetch when refresh() is called (onTaskAdded path)', async () => {
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    const callsBefore = mockGetTasksForDate.mock.calls.length;

    await act(async () => { result.current.refresh(); });
    await act(async () => {});

    expect(mockGetTasksForDate.mock.calls.length).toBeGreaterThan(callsBefore);
  });

  it('sets isRefreshing=true during a pull-to-refresh fetch', async () => {
    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(result.current.isLoading).toBe(false);

    act(() => { result.current.refresh(); });
    expect(result.current.isRefreshing).toBe(true);
    await act(async () => {});
    expect(result.current.isRefreshing).toBe(false);
  });
});

describe('useTodayScreen — proximity engine', () => {
  it('runs proximity search when an undone POI task is present and permission is granted', async () => {
    mockGetTasksForDate.mockResolvedValue([POI_TASK]);

    renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(mockRunProximitySearch).toHaveBeenCalledWith(
      UID,
      expect.arrayContaining([expect.objectContaining({ id: 'poi-task-1' })]),
      expect.any(Function),
    );
  });

  it('checks the current list once after real internet returns and stops on unmount', async () => {
    mockGetTasksForDate.mockResolvedValue([POI_TASK]);
    const { result, unmount } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    const connection = (NetInfo.addEventListener as jest.Mock).mock.calls.at(-1)![0];
    const online = { isConnected: true, isInternetReachable: true };
    mockRunProximitySearch.mockClear();
    await act(async () => {
      connection(online);
      connection({ isConnected: false });
      connection({ isConnected: true, isInternetReachable: false });
      connection({ isConnected: true, isInternetReachable: null });
    });
    expect(mockRunProximitySearch).not.toHaveBeenCalled();

    // A brief outage with no search must not wake the position provider.
    await act(async () => { connection(online); });
    expect(mockRunProximitySearch).not.toHaveBeenCalled();
    connection({ isConnected: false });
    mockTakeReconnectCheck.mockReturnValueOnce(true);
    const changed = { ...POI_TASK, id: 'new', poi: 'atm' };
    mockGetTasksForDate.mockResolvedValue([changed]);
    await act(async () => { await result.current.refresh(); });
    mockRunProximitySearch.mockClear();
    await act(async () => { connection(online); connection(online); });
    expect(mockRunProximitySearch).toHaveBeenCalledTimes(1);
    expect(mockRunProximitySearch).toHaveBeenCalledWith(UID, [changed], expect.any(Function));

    mockTakeReconnectCheck.mockReturnValueOnce(true);
    connection({ isConnected: false });
    connection(online);
    unmount();
    await act(async () => {});
    expect(mockRunProximitySearch).toHaveBeenCalledTimes(1);
  });

  it('does not start an off-screen location read on reconnect with the plain watcher', async () => {
    mockGetTasksForDate.mockResolvedValue([POI_TASK]);
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    const connection = (NetInfo.addEventListener as jest.Mock).mock.calls.at(-1)![0];
    mockRunProximitySearch.mockClear();
    const state = AppState.currentState;
    try {
      AppState.currentState = 'background';
      mockTakeReconnectCheck.mockReturnValue(true);
      await act(async () => {
        connection({ isConnected: false });
        connection({ isConnected: true, isInternetReachable: true });
      });
      expect(mockRunProximitySearch).not.toHaveBeenCalled();
    } finally {
      AppState.currentState = state;
    }
  });

  // KAN-516 — one location read per move, not two.
  it("searches with the watcher's own fix when the user has moved", async () => {
    mockGetTasksForDate.mockResolvedValue([POI_TASK]);
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    const fix = { lat: 38.7, lng: -9.1, accuracy: 20, timestamp: 1 };
    await act(async () => { mockStartTracking.mock.calls.at(-1)?.[0](fix); });

    expect(mockRunProximitySearch).toHaveBeenLastCalledWith(
      UID, expect.any(Array), expect.any(Function), fix,
    );
  });

  it('does NOT run proximity search when there are no POI tasks', async () => {
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(mockRunProximitySearch).not.toHaveBeenCalled();
  });
});

describe('useTodayScreen — the phone\'s location goes off and comes back (KAN-641)', () => {
  const SHOP = { placeId: 'p1', name: 'Pharmacy', lat: 38.7, lng: -9.1, distanceMeters: 40 };
  const found = () => mockRunProximitySearch.mockImplementation((...args: unknown[]) => {
    (args[2] as (type: string, place: unknown, all: unknown) => void)(POI_TASK.poi!, SHOP, { [POI_TASK.poi!]: [SHOP] });
    return Promise.resolve();
  });
  beforeEach(() => { mockGetTasksForDate.mockResolvedValue([POI_TASK]); found(); });
  afterEach(() => { mockLocationAllowed = true; mockRunProximitySearch.mockReset(); mockRunProximitySearch.mockResolvedValue(undefined); });

  it('drops what was near, keeps the tracking, and searches again once it is back', async () => {
    const { result, rerender } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(result.current.nearbyPlace).toEqual(SHOP);
    // The watch is told the same, and that it no longer holds (KAN-661).
    const toldWatch = () => (syncTasksToWatch as jest.Mock).mock.calls.at(-1)![0][0];
    expect(toldWatch()).toMatchObject({ id: POI_TASK.id, places: [{ name: 'Pharmacy', distance: '40 m' }] });
    const answerLate = mockRunProximitySearch.mock.calls.at(-1)![2] as (type: string, place: unknown, all: unknown) => void;
    mockStopTracking.mockClear();

    mockLocationAllowed = false;
    await act(async () => { rerender({}); });
    expect(result.current).toMatchObject({
      nearbyPoiType: null, nearbyPlace: null, poiPlaces: {}, coords: null, permissionGranted: false,
    });
    expect(mockStopTracking).not.toHaveBeenCalled();
    expect(toldWatch().places).toBeUndefined();

    // A search that was still running answers late.
    act(() => answerLate(POI_TASK.poi!, SHOP, { [POI_TASK.poi!]: [SHOP] }));
    expect(result.current.poiPlaces).toEqual({});

    mockRunProximitySearch.mockClear();
    mockStartTracking.mockClear();
    mockLocationAllowed = true;
    await act(async () => { rerender({}); });
    expect(mockRunProximitySearch).toHaveBeenCalledTimes(1);
    expect(mockStartTracking).toHaveBeenCalledTimes(1);
    expect(result.current.nearbyPlace).toEqual(SHOP);
  });

  it('opened with it off, it searches nothing until it is on', async () => {
    mockLocationAllowed = false;
    const { rerender } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(mockRunProximitySearch).not.toHaveBeenCalled();
    mockLocationAllowed = true;
    await act(async () => { rerender({}); });
    expect(mockRunProximitySearch).toHaveBeenCalledTimes(1);
  });
});

describe('useTodayScreen — what the searches have answered (KAN-720)', () => {
  const CAFE_TASK = { ...POI_TASK, id: 'cafe-task', poi: 'cafe' };
  type Update = (type: null, place: null, places: object, answered?: boolean) => void;
  /** Each search waits until the test ends it. Like the real one, a second at the same time is refused. */
  const searches: { tasks: { id: string }[]; update: Update; end: (outcome?: unknown) => void; fail: (err: Error) => void }[] = [];

  beforeEach(() => {
    searches.length = 0;
    mockGetTasksForDate.mockResolvedValue([POI_TASK]);
    let running: Promise<unknown> | null = null;
    mockSearchSettled = () => (running ?? Promise.resolve()).catch(() => {});
    mockRunProximitySearch.mockImplementation((_uid, tasks, update) => {
      if (running) { return Promise.resolve({ kind: 'busy' }); }
      running = new Promise((end, fail) => { searches.push({ tasks, update, end, fail }); }).finally(() => { running = null; });
      return running;
    });
  });
  afterEach(() => {
    mockSearchSettled = () => Promise.resolve();
    mockRunProximitySearch.mockReset().mockResolvedValue(undefined);
  });

  const open = async () => {
    const view = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    return view;
  };
  const answer = (n: number) => act(async () => { searches[n].update(null, null, {}); searches[n].end({ kind: 'answered' }); });
  const addCafe = async (view: Awaited<ReturnType<typeof open>>) => {
    mockGetTasksForDate.mockResolvedValue([POI_TASK, CAFE_TASK]);
    await act(async () => { await view.result.current.refresh(); });
  };

  it('is looking, with the task unanswered, until the first search ends', async () => {
    const view = await open();
    expect(view.result.current.looking).toBe(true);
    expect([...view.result.current.unansweredIds]).toEqual([POI_TASK.id]);

    await answer(0);
    expect(view.result.current.looking).toBe(false);
    expect(view.result.current.noAnswer).toBe(false);
    expect(view.result.current.unansweredIds.size).toBe(0);
  });

  it('has nothing to look for without tasks that have a place', async () => {
    mockGetTasksForDate.mockResolvedValue([]);
    const view = await open();
    expect(view.result.current.looking).toBe(false);
    expect(view.result.current.unansweredIds.size).toBe(0);
  });

  it('keeps what it knows when a task is added: only the new one waits', async () => {
    const view = await open();
    await answer(0);
    await addCafe(view);
    expect(view.result.current.looking).toBe(true);
    expect([...view.result.current.unansweredIds]).toEqual(['cafe-task']);
    await answer(searches.length - 1);
    expect(view.result.current.unansweredIds.size).toBe(0);
  });

  it('looks again for a task added while a search was running', async () => {
    const view = await open();
    await addCafe(view);
    // Refused: the first is still running, without the café.
    expect(searches).toHaveLength(1);
    await answer(0);

    expect(view.result.current.looking).toBe(true);
    expect([...view.result.current.unansweredIds]).toEqual(['cafe-task']);
    expect(searches).toHaveLength(2);
    expect(searches[1].tasks.map(task => task.id)).toEqual([POI_TASK.id, 'cafe-task']);
    await answer(1);
    expect(view.result.current.unansweredIds.size).toBe(0);
    expect(view.result.current.looking).toBe(false);
    expect(searches).toHaveLength(2);
  });

  it('looks again for a task put back after its answer was dropped in the same round', async () => {
    const view = await open();
    const setTasks = async (tasks: unknown[]) => {
      mockGetTasksForDate.mockResolvedValue(tasks);
      await act(async () => { await view.result.current.refresh(); });
    };
    await setTasks([CAFE_TASK]);
    await answer(0);
    expect(searches[1].tasks.map(task => task.id)).toEqual(['cafe-task']);

    await setTasks([POI_TASK, CAFE_TASK]);
    await answer(1);
    expect(searches).toHaveLength(3);
    expect(searches[2].tasks.map(task => task.id)).toEqual([POI_TASK.id, 'cafe-task']);

    await answer(2);
    expect(view.result.current.unansweredIds.size).toBe(0);
    expect(view.result.current.looking).toBe(false);
    expect(searches).toHaveLength(3);
  });

  it('ends without an answer when online search fails, and answers nothing', async () => {
    const view = await open();
    await act(async () => { searches[0].end({ kind: 'noAnswer', at: { lat: 1, lng: 1 } }); });
    expect(view.result.current.looking).toBe(false);
    expect(view.result.current.noAnswer).toBe(true);
    expect(view.result.current.unansweredIds.size).toBe(1);
    expect(searches).toHaveLength(1);
  });

  it('ends without an answer when the search throws', async () => {
    const view = await open();
    await act(async () => { searches[0].fail(new Error('no position')); });
    expect(view.result.current.looking).toBe(false);
    expect(view.result.current.noAnswer).toBe(true);
    expect(view.result.current.unansweredIds.size).toBe(1);
  });

  it('does not take the places the phone holds offline for an answer', async () => {
    const view = await open();
    await act(async () => {
      searches[0].update(null, null, {}, false);
      searches[0].end({ kind: 'noAnswer', at: { lat: 1, lng: 1 } });
    });
    expect(view.result.current.noAnswer).toBe(true);
    expect(view.result.current.unansweredIds.size).toBe(1);
  });

  it('keeps earlier answers when a later search fails on the same spot, and drops them further away', async () => {
    (getLastSearchCoords as jest.Mock).mockReturnValue({ lat: 1, lng: 1 });
    (getDistanceMeters as jest.Mock).mockReturnValue(20);
    const view = await open();
    await answer(0);
    await act(async () => { void view.result.current.refreshProximity(); });
    await act(async () => { searches[1].end({ kind: 'noAnswer', at: { lat: 1, lng: 1 } }); });
    expect(view.result.current.unansweredIds.size).toBe(0);

    (getDistanceMeters as jest.Mock).mockReturnValue(900);
    await act(async () => { void view.result.current.refreshProximity(); });
    await act(async () => { searches[2].end({ kind: 'noAnswer', at: { lat: 2, lng: 2 } }); });
    expect(view.result.current.unansweredIds.size).toBe(1);
    (getLastSearchCoords as jest.Mock).mockReturnValue(null);
  });
});

describe('useTodayScreen — cache-first proximity boot wiring (KAN-237)', () => {
  it('feeds active trips and the mall snapshot into the proximity engine', async () => {
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(mockSetActiveTrips).toHaveBeenCalledWith([]);
    expect(mockSetMallSnapshot).toHaveBeenCalledWith(null);
  });
});

describe('useTodayScreen — high-accuracy window restored at start (KAN-521)', () => {
  afterEach(() => { __resetHighAccuracyForTests(); });

  const start = async (poiPreferences: Record<string, unknown>) => {
    mockGetUser.mockResolvedValue({ poiPreferences });
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});
  };

  it('runs the watcher at fine accuracy while the window is open', async () => {
    await start({ highAccuracyUntil: Date.now() + 600_000 });
    expect(mockSetTrackingAccuracy).toHaveBeenLastCalledWith('fine', expect.any(Number));
  });

  it.each([
    ['never opened', {}],
    ['ended', { highAccuracyUntil: Date.now() - 1 }],
    ['the old on/off switch', { highAccuracy: true }],
  ])('never sets fine when the window is %s', async (_label, preferences) => {
    await start(preferences);
    expect(mockSetTrackingAccuracy.mock.calls.map(([mode]) => mode)).not.toContain('fine');
    expect(mockSetTrackingAccuracy).toHaveBeenLastCalledWith('coarse');
  });

  it('does not reopen a window the user closed while the start-up fetch was waiting', async () => {
    mockGetUser.mockResolvedValue({ poiPreferences: { highAccuracyUntil: Date.now() + 600_000 } });
    let resolveTrips: (value: unknown[]) => void = () => {};
    mockGetTrips.mockReturnValueOnce(new Promise(resolve => { resolveTrips = resolve; }));
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    act(() => { closeHighAccuracyWindow(UID); });
    mockSetTrackingAccuracy.mockClear();

    await act(async () => { resolveTrips([]); });

    expect(mockSetTrackingAccuracy.mock.calls.map(([mode]) => mode)).not.toContain('fine');
  });
});

describe('useTodayScreen — home anchor wiring (KAN-247)', () => {
  it('feeds home.ts with null when the user has no home anchor set', async () => {
    mockGetUser.mockResolvedValue(null);

    renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(mockSetHomeLocation).toHaveBeenCalledWith(null);
  });

  it('feeds home.ts with the user\'s home anchor when one is set', async () => {
    const home = { address: '221B Baker Street', lat: 51.5, lng: -0.1 };
    mockGetUser.mockResolvedValue({ home });

    renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(mockSetHomeLocation).toHaveBeenCalledWith(home);
  });

  it('clears home.ts when uid is undefined', async () => {
    renderHook(() => useTodayScreen(undefined));
    await act(async () => {});

    expect(mockSetHomeLocation).toHaveBeenCalledWith(null);
  });
});

describe('useTodayScreen — progress derived values', () => {
  it('computes totalTasks, doneTasks, progress, and nearbyCount correctly', async () => {
    const done = { ...TASK, id: 'task-done', done: true };
    const poi  = { ...POI_TASK, id: 'poi-1' };

    mockGetTasksForDate.mockResolvedValue([TASK, done, poi]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.totalTasks).toBe(3);
    expect(result.current.doneTasks).toBe(1);
    expect(result.current.progress).toBeCloseTo(1 / 3);
    // KAN-287 — nothing resolved yet, so nothing is "nearby" regardless of
    // how many tasks carry a POI type.
    expect(result.current.nearbyCount).toBe(0);

    const onUpdate = mockRunProximitySearch.mock.calls[0][2];
    const place = { placeId: 'p-1', name: 'Corner Pharmacy', lat: 1, lng: 2, distanceMeters: 30 };
    await act(async () => { onUpdate('pharmacy', place, { pharmacy: [place] }); });

    expect(result.current.nearbyCount).toBe(1);
  });

  describe('nearbyCount (KAN-287)', () => {
    const placeFor = (name: string) => ({ placeId: `p-${name}`, name, lat: 1, lng: 2, distanceMeters: 30 });

    /** Renders, then drives the proximity engine's onUpdate with `poiPlaces`. */
    async function renderWithPlaces(tasks: unknown[], poiPlaces: Record<string, unknown[]>) {
      mockGetTasksForDate.mockResolvedValue(tasks);
      const { result } = renderHook(() => useTodayScreen(UID));
      await act(async () => {});
      const onUpdate = mockRunProximitySearch.mock.calls[0]?.[2];
      if (onUpdate) { await act(async () => { onUpdate(null, null, poiPlaces); }); }
      return result;
    }

    it('does not count a task whose POI type resolved no place', async () => {
      const result = await renderWithPlaces([{ ...POI_TASK, poi: 'pharmacy' }], { pharmacy: [] });
      expect(result.current.nearbyCount).toBe(0);
    });

    it('does not count a done task even when its place is right there', async () => {
      const result = await renderWithPlaces(
        [{ ...POI_TASK, poi: 'pharmacy', done: true }],
        { pharmacy: [placeFor('Corner Pharmacy')] },
      );
      expect(result.current.nearbyCount).toBe(0);
    });

    it('does not count a task with no POI type at all', async () => {
      const result = await renderWithPlaces([TASK], { pharmacy: [placeFor('Corner Pharmacy')] });
      expect(result.current.nearbyCount).toBe(0);
    });

    it('counts each open task whose own POI type resolved a place', async () => {
      const result = await renderWithPlaces(
        [
          { ...POI_TASK, id: 'a', poi: 'pharmacy' },
          { ...POI_TASK, id: 'b', poi: 'cafe' },
          { ...POI_TASK, id: 'c', poi: 'atm' },      // no places for atm
          { ...POI_TASK, id: 'd', poi: 'cafe', done: true },
          TASK,                                       // no poi
        ],
        { pharmacy: [placeFor('Pharmacy')], cafe: [placeFor('Cafe')], atm: [] },
      );
      // a + b only.
      expect(result.current.nearbyCount).toBe(2);
    });

    it('counts two open tasks sharing one resolved POI type as two, not one', async () => {
      const result = await renderWithPlaces(
        [
          { ...POI_TASK, id: 'a', poi: 'pharmacy' },
          { ...POI_TASK, id: 'b', poi: 'pharmacy' },
        ],
        { pharmacy: [placeFor('Corner Pharmacy')] },
      );
      expect(result.current.nearbyCount).toBe(2);
    });
  });

  it('excludes birthday tasks (KAN-248) from totalTasks/doneTasks/progress but not the task list', async () => {
    const birthday = { ...TASK, id: 'bday-1', kind: 'birthday' as const, done: false };
    const done     = { ...TASK, id: 'task-done', done: true };

    mockGetTasksForDate.mockResolvedValue([TASK, done, birthday]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    expect(result.current.tasks).toHaveLength(3); // still rendered on Today
    expect(result.current.totalTasks).toBe(2);    // birthday excluded from the ring
    expect(result.current.doneTasks).toBe(1);
    expect(result.current.progress).toBeCloseTo(1 / 2);
  });
});

describe('useTodayScreen — optimistic toggle', () => {
  it('calls setTaskDone with the correct arguments', async () => {
    mockGetTasksForDate.mockResolvedValue([TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    await act(async () => {
      await result.current.handleToggle('task-1', true);
    });

    expect(mockSetTaskDone).toHaveBeenCalledWith(UID, 'task-1', true, undefined, undefined, expect.any(Object));
  });

  it('cancels the task\'s pending reminder when brushed (KAN-280)', async () => {
    mockGetTasksForDate.mockResolvedValue([TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    await act(async () => {
      await result.current.handleToggle('task-1', true);
    });

    expect(mockCancelTaskReminder).toHaveBeenCalledWith('task-1');
  });

  it('does NOT cancel a reminder when un-brushing (done:false)', async () => {
    mockGetTasksForDate.mockResolvedValue([TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    await act(async () => {
      await result.current.handleToggle('task-1', false);
    });

    expect(mockCancelTaskReminder).not.toHaveBeenCalled();
  });

  it('rebuilds a dated handoff after both brushing and reopening its task', async () => {
    const datedTask = { ...TASK, scheduledDate: '2026-06-15' };
    mockGetTasksForDate.mockResolvedValue([datedTask]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    await act(async () => { await result.current.handleToggle('task-1', true); });
    await act(async () => { await result.current.handleToggle('task-1', false); });

    expect(mockRefreshDatedTaskHandoff).toHaveBeenCalledTimes(2);
    expect(mockRefreshDatedTaskHandoff).toHaveBeenLastCalledWith(UID, '2026-06-15');
  });

  it('feeds the picked favourites to the proximity engine, and a brush does not read them again (KAN-627)', async () => {
    const favourite = { id: 'cafe_mares', poiType: 'cafe', name: 'Café Marés' };
    mockGetTasksForDate.mockResolvedValue([TASK]);
    mockGetTaughtPlaces.mockResolvedValue([favourite]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    expect(mockSetFavouritePlaces).toHaveBeenLastCalledWith([favourite]);
    expect(result.current.placesKnown).toEqual({ favourites: [favourite], loaded: true });

    await act(async () => { await result.current.handleToggle('task-1', true); });
    expect(result.current.placesKnown.favourites).toEqual([favourite]);
    expect(mockGetTaughtPlaces).toHaveBeenCalledTimes(1);
    mockGetTaughtPlaces.mockResolvedValue([]);
  });

  it('passes completedPlace to setTaskDone when brushing a task near its own POI type (KAN-226)', async () => {
    mockGetTasksForDate.mockResolvedValue([POI_TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    // Drive the proximity engine's onUpdate callback to set a hero place
    // matching POI_TASK's poi type ('pharmacy').
    const onUpdate = mockRunProximitySearch.mock.calls[0][2];
    const place = { placeId: 'place-abc', name: 'Corner Pharmacy', lat: 1, lng: 2, distanceMeters: 30 };
    await act(async () => { onUpdate('pharmacy', place, { pharmacy: [place] }); });

    await act(async () => {
      await result.current.handleToggle('poi-task-1', true);
    });

    expect(mockSetTaskDone).toHaveBeenCalledWith(UID, 'poi-task-1', true, {
      placeId: 'place-abc',
      name: 'Corner Pharmacy',
      poiType: 'pharmacy',
    }, undefined, expect.any(Object));
  });

  it('does NOT pass completedPlace when the nearby place does not match the task POI type', async () => {
    mockGetTasksForDate.mockResolvedValue([POI_TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    const onUpdate = mockRunProximitySearch.mock.calls[0][2];
    const place = { placeId: 'place-abc', name: 'Corner Cafe', lat: 1, lng: 2, distanceMeters: 30 };
    await act(async () => { onUpdate('cafe', place, { cafe: [place] }); });

    await act(async () => {
      await result.current.handleToggle('poi-task-1', true);
    });

    expect(mockSetTaskDone).toHaveBeenCalledWith(UID, 'poi-task-1', true, undefined, undefined, expect.any(Object));
  });

  it('reverts the local task state when setTaskDone fails', async () => {
    mockSetTaskDone.mockRejectedValue(new Error('Network error'));
    mockGetTasksForDate.mockResolvedValue([TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    await act(async () => {
      await result.current.handleToggle('task-1', true).catch(() => {});
    });

    expect(result.current.tasks[0].done).toBe(false);
  });

  // KAN-580: the brush is on the phone at once; the dot waits for the server.
  it('keeps the syncing dot while the server has not answered, and clears it when it does', async () => {
    let answer: () => void = () => {};
    mockSetTaskDone.mockResolvedValue({ synced: new Promise<void>(resolve => { answer = resolve; }) });
    mockGetTasksForDate.mockResolvedValue([TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});

    let saved = false;
    await act(async () => { saved = await result.current.handleToggle('task-1', true); });

    expect(saved).toBe(true);
    expect(result.current.tasks[0]).toMatchObject({ done: true, pendingSync: true });

    await act(async () => { answer(); });
    expect(result.current.tasks[0]).toMatchObject({ done: true, pendingSync: false });
  });

  it('a late refusal of an older toggle never undoes a newer one', async () => {
    let refuseFirst: (e: Error) => void = () => {};
    mockSetTaskDone
      .mockResolvedValueOnce({ synced: new Promise<void>((_, reject) => { refuseFirst = reject; }) })
      .mockResolvedValueOnce({ synced: new Promise<void>(() => {}) })
      .mockResolvedValueOnce({ synced: new Promise<void>(() => {}) });
    mockGetTasksForDate.mockResolvedValue([TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    await act(async () => { await result.current.handleToggle('task-1', true); });
    await act(async () => { await result.current.handleToggle('task-1', false); });
    await act(async () => { await result.current.handleToggle('task-1', true); });

    await act(async () => { refuseFirst(new Error('permission-denied')); });
    expect(result.current.tasks[0]).toMatchObject({ done: true, pendingSync: true });
  });

  it('tells the caller when the server refuses the brush later', async () => {
    let refuse: (e: Error) => void = () => {};
    mockSetTaskDone.mockResolvedValue({ synced: new Promise<void>((_, reject) => { refuse = reject; }) });
    mockGetTasksForDate.mockResolvedValue([TASK]);
    const onRefused = jest.fn();

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    await act(async () => { await result.current.handleToggle('task-1', true, onRefused); });
    expect(onRefused).not.toHaveBeenCalled();

    await act(async () => { refuse(new Error('permission-denied')); });
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it('puts the row back when the server refuses the brush later', async () => {
    let refuse: (e: Error) => void = () => {};
    mockSetTaskDone.mockResolvedValue({ synced: new Promise<void>((_, reject) => { refuse = reject; }) });
    mockGetTasksForDate.mockResolvedValue([TASK]);

    const { result } = renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    await act(async () => { await result.current.handleToggle('task-1', true); });
    expect(result.current.tasks[0].done).toBe(true);

    await act(async () => { refuse(new Error('permission-denied')); });
    expect(result.current.tasks[0]).toMatchObject({ done: false, pendingSync: false });
  });
});

describe('useTodayScreen — settings never read (KAN-583)', () => {
  const { getWifiOnlyDownloads, setWifiOnlyDownloads } = jest.requireActual('../../src/services/habitatCache');

  it('with no answer and no saved copy, holds cellular downloads and nearby alerts', async () => {
    setWifiOnlyDownloads(false);
    const notif = jest.requireMock('../../src/services/proximity').updateNotifNearbyEnabled as jest.Mock;
    notif.mockClear();
    mockGetUser.mockRejectedValue(new Error('offline'));
    mockGetUserPreferences.mockRejectedValue(new Error('offline'));
    mockGetSavedUserPreferences.mockRejectedValue(new Error('not on the phone'));
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    await act(async () => {});

    expect(getWifiOnlyDownloads()).toBe(true);
    expect(notif).toHaveBeenLastCalledWith(false);
  });

  it('with no answer, the phone\'s saved settings decide', async () => {
    setWifiOnlyDownloads(true);
    const notif = jest.requireMock('../../src/services/proximity').updateNotifNearbyEnabled as jest.Mock;
    notif.mockClear();
    mockGetUser.mockRejectedValue(new Error('offline'));
    mockGetUserPreferences.mockRejectedValue(new Error('offline'));
    mockGetSavedUser.mockResolvedValue({ uid: UID, poiPreferences: { wifiOnlyDownloads: false } });
    mockGetSavedUserPreferences.mockResolvedValue({ notif_nearby_enabled: true });
    renderHook(() => useTodayScreen(UID));
    await act(async () => {});
    await act(async () => {});

    expect(getWifiOnlyDownloads()).toBe(false);
    expect(notif).toHaveBeenLastCalledWith(true);
  });
});
