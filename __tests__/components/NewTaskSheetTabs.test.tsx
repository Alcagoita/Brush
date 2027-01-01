/**
 * KAN-526 — the add sheet's two tabs, "To do" and "Go out".
 *
 * Covers:
 *   - opens on To do every time, including right after closing on Go out
 *   - open({ tab: 'goOut', prefillPlace }) shows the Go out card, prefilled
 *   - both drafts survive a round trip; closing discards them
 *   - a press in the band beside the tabs does not close the sheet
 *   - tablist / tab roles, selected state, long labels
 *   - the tabs are not part of the drag handle (a drag never switches, a tap never drags)
 *   - no nudge or animation on the tabs
 *   - labels in en and pt-PT, none longer than 8 characters
 */

import React from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { lightPalette } from '../../src/theme/tokens';

jest.mock('../../src/services/notifications', () => ({
  ensureNotificationPermission: jest.fn(), scheduleDayMorning: jest.fn(), cancelDayMorning: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({ current: null, navigate: jest.fn() }),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useIsFocused: () => mockFocused,
}));
let mockFocused = true;
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'uid-1' } }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));
const mockCreateOuting = jest.fn((_uid: string, outing: object) => ({ outing: { id: 'o-1', ...outing }, saved: Promise.resolve() }));
const mockGetSavedOutings = jest.fn().mockResolvedValue([]);
jest.mock('../../src/services/firestore', () => ({
  addTask: jest.fn(),
  createOuting: (...args: [string, object]) => mockCreateOuting(...args),
  ensureCurrentDay: jest.fn().mockResolvedValue({ tasks: [] }),
  getSavedActiveTasks: jest.fn().mockResolvedValue([]),
  getOutings: jest.fn().mockResolvedValue([]),
  getSavedOutings: (...args: unknown[]) => mockGetSavedOutings(...args),
}));
const mockAutocomplete = jest.fn();
jest.mock('../../src/services/maps', () => ({
  ...jest.requireActual('../../src/services/maps'),
  searchDestinationAutocomplete: (...args: unknown[]) => mockAutocomplete(...args),
}));
jest.mock('../../src/services/proximity', () => ({ getLastSearchCoords: () => null }));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy:   jest.fn(),
}));
jest.mock('../../src/services/placesFunctions', () => ({
  getPlaceDetailsProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  searchNearbyPlacesProxy: jest.fn(),
  searchPlaceTypesProxy: jest.fn(),
}));
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(() => ({
    execSync: jest.fn(), getFirstSync: jest.fn(), getAllSync: jest.fn(() => []), runSync: jest.fn(),
  })),
}));
jest.mock('../../src/services/habitatCache');
jest.mock('../../src/services/locationAccess', () => ({ askLocationAfterTask: jest.fn().mockResolvedValue(true) }));
jest.mock('../../src/services/poiLlm', () => ({
  inferPoiForQuickAdd: jest.fn().mockResolvedValue(null),
  learnFromClassification: jest.fn(),
  learnFromUserEdit: jest.fn(),
}));
jest.mock('../../src/navigation/navigationRef', () => ({ navigateTo: jest.fn() }));
jest.mock('../../src/components/MiniCalendar', () => () => null);

const mockTheme: { dark: boolean; palette: typeof lightPalette; language: 'en' | 'pt-PT' } = { dark: false, palette: lightPalette, language: 'en' };
jest.mock('../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('react-native-reanimated', () => ({ ...require('react-native-reanimated/mock'), useReducedMotion: () => false }));
jest.mock('../../src/components/AppIcon', () => ({
  CloseIcon: 'CloseIcon', PoiIcon: 'PoiIcon', CheckIcon: 'CheckIcon', PinIcon: 'PinIcon', AreaIcon: 'AreaIcon',
  PlusIcon: 'PlusIcon', ChevronRightIcon: 'ChevronRightIcon', ChevronLeftIcon: 'ChevronLeftIcon',
}));

import NewTaskSheetHost from '../../src/components/NewTaskSheetHost';
import { useNewTaskSheetStore } from '../../src/store/newTaskSheetStore';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

function isShown(testID: string): boolean {
  // Hidden elements are left out of queries by default; the hidden card is the point here.
  const node = screen.getByTestId(testID, { includeHiddenElements: true });
  const style = StyleSheet.flatten(node.props.style) ?? {};
  return style.display !== 'none' && style.opacity !== 0;
}

function renderHost() {
  return render(<NewTaskSheetHost uid="uid-1" onTaskAdded={jest.fn()} />);
}

async function settle() {
  await act(async () => { await Promise.resolve(); });
}

beforeEach(() => {
  mockTheme.language = 'en';
  setCopyLanguage('en');
  mockAutocomplete.mockResolvedValue([]);
  act(() => { useNewTaskSheetStore.setState({ visible: false, tab: 'todo', prefillPlace: undefined, openCount: 0 }); });
});

describe('which card the sheet opens on', () => {
  it('opens on To do', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    await settle();
    expect(isShown('todo-card')).toBe(true);
    expect(isShown('go-out-card')).toBe(false);
  });

  it('opens on To do again right after closing on Go out', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    fireEvent.press(screen.getByTestId('sheet-tab-goOut'));
    await settle();
    expect(isShown('go-out-card')).toBe(true);

    act(() => { useNewTaskSheetStore.getState().close(); });
    act(() => { useNewTaskSheetStore.getState().open(); });
    await settle();
    expect(useNewTaskSheetStore.getState().tab).toBe('todo');
    expect(isShown('todo-card')).toBe(true);
  });

  it('open({ tab: "goOut", prefillPlace }) shows the Go out card with the place typed', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut', prefillPlace: 'Belém' }); });
    await settle();
    expect(isShown('go-out-card')).toBe(true);
    expect(isShown('todo-card')).toBe(false);
    expect(screen.getByTestId('go-out-place').props.value).toBe('Belém');
  });
});

describe('one sheet on screen (KAN-417)', () => {
  afterEach(() => { mockFocused = true; });

  it('a host on a screen not in front never shows the sheet', async () => {
    mockFocused = false;
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    await settle();
    expect(screen.queryByTestId('go-out-place')).toBeNull();
  });
});

describe('the header question', () => {
  it('asks each tab its own question in the same place', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    await settle();
    expect(screen.getByTestId('new-task-sheet-title')).toHaveTextContent(COPY.newTaskSheet.title);
    fireEvent.press(screen.getByTestId('sheet-tab-goOut'));
    await settle();
    expect(screen.getByTestId('new-task-sheet-title')).toHaveTextContent(COPY.goOut.title);
  });
});

describe('drafts', () => {
  it('survive a round trip between the tabs', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.title), 'Buy stamps');

    fireEvent.press(screen.getByTestId('sheet-tab-goOut'));
    await settle();
    fireEvent.press(screen.getByTestId('go-out-know'));
    fireEvent.changeText(screen.getByTestId('go-out-place'), 'Bel');
    fireEvent(screen.getByTestId('go-out-place'), 'submitEditing');

    fireEvent.press(screen.getByTestId('sheet-tab-todo'));
    await settle();
    expect(screen.getByLabelText(COPY.newTaskSheet.title).props.value).toBe('Buy stamps');

    fireEvent.press(screen.getByTestId('sheet-tab-goOut'));
    await settle();
    expect(screen.getByTestId('go-out-place').props.value).toBe('Bel');
  });

  it('are discarded when the sheet closes', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    await settle();
    fireEvent.press(screen.getByTestId('go-out-know'));
    fireEvent.changeText(screen.getByTestId('go-out-place'), 'Bel');
    fireEvent(screen.getByTestId('go-out-place'), 'submitEditing');

    act(() => { useNewTaskSheetStore.getState().close(); });
    await settle();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    await settle();
    expect(screen.queryByTestId('go-out-place')).toBeNull();
    expect(screen.getByTestId('go-out-not-sure')).toBeTruthy();
  });
});

describe('touch', () => {
  it('a press in the band beside the tabs does not close the sheet', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    fireEvent.press(screen.getByTestId('sheet-tabs'));
    await settle();
    expect(useNewTaskSheetStore.getState().visible).toBe(true);
    expect(useNewTaskSheetStore.getState().tab).toBe('todo');
  });

  it('pressing the front tab changes nothing', () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    fireEvent.press(screen.getByTestId('sheet-tab-todo'));
    expect(useNewTaskSheetStore.getState().tab).toBe('todo');
    expect(useNewTaskSheetStore.getState().visible).toBe(true);
  });

  it('keeps the tabs out of the drag handle, and the handle out of the tabs', () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    const handle = screen.getByTestId('new-task-sheet-handle');
    const tabs = screen.getByTestId('sheet-tabs');
    // The handle owns the drag; a tab press never reaches it, a drag never a tab.
    expect(handle.props.onResponderMove).toEqual(expect.any(Function));
    expect(tabs.props.onResponderMove).toBeUndefined();
    const inHandle = (node: { parent: unknown } | null, target: unknown): boolean => {
      for (let n = node; n; n = n.parent as { parent: unknown } | null) { if (n === target) { return true; } }
      return false;
    };
    expect(inHandle(screen.getByTestId('sheet-tab-goOut') as never, handle)).toBe(false);
    expect(inHandle(handle as never, tabs)).toBe(false);
  });

  it('gives each tab a 44 pt tall target inside the row, with no vertical hitSlop', () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    const rowHeight = StyleSheet.flatten(screen.getByTestId('sheet-tabs').props.style).height;
    expect(rowHeight).toBeGreaterThanOrEqual(44);
    for (const id of ['sheet-tab-todo', 'sheet-tab-goOut']) {
      const tab = screen.getByTestId(id);
      expect(StyleSheet.flatten(tab.props.style).height).toBeGreaterThanOrEqual(44);
      expect(tab.props.hitSlop?.top ?? 0).toBe(0);
      expect(tab.props.hitSlop?.bottom ?? 0).toBe(0);
    }
  });
});

describe('accessibility and look', () => {
  it('is a tab list with the long labels and the selected state', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    expect(screen.getByTestId('sheet-tabs').props.accessibilityRole).toBe('tablist');
    const todo = screen.getByTestId('sheet-tab-todo');
    const goOut = screen.getByTestId('sheet-tab-goOut');
    expect(todo.props.accessibilityRole).toBe('tab');
    expect(todo.props.accessibilityLabel).toBe('Something to do');
    expect(goOut.props.accessibilityLabel).toBe('Going somewhere');
    expect(todo.props.accessibilityState).toEqual({ selected: true });
    expect(goOut.props.accessibilityState).toEqual({ selected: false });

    fireEvent.press(goOut);
    await settle();
    expect(screen.getByTestId('sheet-tab-goOut').props.accessibilityState).toEqual({ selected: true });
  });

  it('each tab wears its own card colour, front or back, and the card follows', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    const bgOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).backgroundColor;
    expect(bgOf('sheet-tab-todo-face')).toBe(lightPalette.bg);
    expect(bgOf('sheet-tab-goOut-face')).toBe(lightPalette.dayPaper);
    expect(bgOf('new-task-sheet-card')).toBe(lightPalette.bg);

    fireEvent.press(screen.getByTestId('sheet-tab-goOut'));
    await settle();
    expect(bgOf('sheet-tab-todo-face')).toBe(lightPalette.bg);
    expect(bgOf('sheet-tab-goOut-face')).toBe(lightPalette.dayPaper);
    expect(bgOf('new-task-sheet-card')).toBe(lightPalette.dayPaper);
  });

  it('has no nudge or animation on the tabs', () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    for (const id of ['sheet-tabs', 'sheet-tab-todo', 'sheet-tab-goOut', 'sheet-tab-todo-face', 'sheet-tab-goOut-face']) {
      const style = StyleSheet.flatten(screen.getByTestId(id).props.style) ?? {};
      expect(style.transform).toBeUndefined();
      expect(style.opacity).toBeUndefined();
    }
  });
});

describe('labels', () => {
  afterEach(() => { setCopyLanguage('en'); });

  it.each(['en', 'pt-PT'] as const)('exist in %s and are 8 characters at most', lang => {
    setCopyLanguage(lang);
    const { todo, goOut, todoA11y, goOutA11y } = COPY.addSheetTabs;
    for (const s of [todo, goOut, todoA11y, goOutA11y]) { expect(s.length).toBeGreaterThan(0); }
    expect(todo.length).toBeLessThanOrEqual(8);
    expect(goOut.length).toBeLessThanOrEqual(8);
  });

  it('reads Fazer / Passeio in pt-PT', () => {
    setCopyLanguage('pt-PT');
    expect(COPY.addSheetTabs.todo).toBe('Fazer');
    expect(COPY.addSheetTabs.goOut).toBe('Passeio');
  });
});

describe('one height for both tabs', () => {
  it('keeps the To do form in the layout under Go out, out of reach and out of the screen reader', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    fireEvent.press(screen.getByTestId('sheet-tab-goOut'));
    await settle();
    const todo = screen.getByTestId('todo-card', { includeHiddenElements: true });
    const style = StyleSheet.flatten(todo.props.style);
    // Still laid out (sets the height), only invisible.
    expect(style.display).not.toBe('none');
    expect(style.opacity).toBe(0);
    expect(todo.props.pointerEvents).toBe('none');
    expect(todo.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(todo.props.accessibilityElementsHidden).toBe(true);
    // Go out covers the same space instead of setting its own height.
    const goOut = StyleSheet.flatten(screen.getByTestId('go-out-card').props.style);
    expect(goOut).toMatchObject({ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 });
  });

  it('keeps the To do form laid out when the sheet opens straight on Go out', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    await settle();
    const todo = screen.getByTestId('todo-card', { includeHiddenElements: true });
    expect(StyleSheet.flatten(todo.props.style).display).not.toBe('none');
  });
});

describe('tap outside', () => {
  it('lets the scrim\'s Pressable receive the tap, and closes the sheet', () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    const scrim = screen.getByTestId('new-task-sheet-scrim', { includeHiddenElements: true });
    // box-only on the parent blocks this Pressable on a device.
    expect(scrim.parent?.props.pointerEvents ?? scrim.parent?.parent?.props.pointerEvents).not.toBe('box-only');
    fireEvent.press(scrim);
    expect(useNewTaskSheetStore.getState().visible).toBe(false);
  });

  it('shows a back chevron in the header from the place field, and it returns to the two choices', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    await settle();
    expect(screen.queryByTestId('go-out-back')).toBeNull();
    fireEvent.press(screen.getByTestId('go-out-know'));
    await settle();
    fireEvent.press(screen.getByTestId('go-out-back'));
    await settle();
    expect(screen.getByTestId('go-out-not-sure')).toBeTruthy();
    expect(screen.queryByTestId('go-out-back')).toBeNull();
  });

  it('a draft typed on Go out is discarded by a tap outside, like the X', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    await settle();
    fireEvent.press(screen.getByTestId('go-out-know'));
    fireEvent.changeText(screen.getByTestId('go-out-place'), 'Bel');
    fireEvent(screen.getByTestId('go-out-place'), 'submitEditing');
    fireEvent.press(screen.getByTestId('new-task-sheet-scrim', { includeHiddenElements: true }));
    await settle();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    await settle();
    expect(screen.queryByTestId('go-out-place')).toBeNull();
    expect(screen.getByTestId('go-out-not-sure')).toBeTruthy();
  });
});

describe('review fixes', () => {
  afterEach(() => { setCopyLanguage('en'); });

  it('relabels the tabs when the language changes', () => {
    const view = renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    expect(screen.getByText('Go out')).toBeTruthy();

    setCopyLanguage('pt-PT');
    mockTheme.language = 'pt-PT';
    view.rerender(<NewTaskSheetHost uid="uid-1" onTaskAdded={jest.fn()} />);
    expect(screen.getByText('Passeio')).toBeTruthy();
    expect(screen.getByTestId('sheet-tab-goOut').props.accessibilityLabel).toBe('Ir a algum lado');
  });

  it('a save that lands after the sheet was reopened does not close the new open', async () => {
    // KAN-581: the write no longer waits; the slow step is Keep's own check.
    let finishSave: (days: unknown[]) => void = () => {};
    mockGetSavedOutings.mockImplementationOnce(() => new Promise(resolve => { finishSave = resolve; }));
    mockAutocomplete.mockResolvedValue([{ placeId: 'n-1', name: 'Belém', address: 'Lisboa', lat: 38.6971, lng: -9.2063 }]);
    const onTaskAdded = jest.fn();
    render(<NewTaskSheetHost uid="uid-1" onTaskAdded={onTaskAdded} />);

    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    fireEvent.press(screen.getByTestId('go-out-know'));
    fireEvent.changeText(screen.getByTestId('go-out-place'), 'Bel');
    fireEvent(screen.getByTestId('go-out-place'), 'submitEditing');
    await waitFor(() => expect(screen.getByTestId('go-out-suggestion')).toBeTruthy());
    fireEvent.press(screen.getByTestId('go-out-suggestion'));
    await settle();
    fireEvent.press(screen.getByTestId('go-out-keep'));
    await settle();

    act(() => { useNewTaskSheetStore.getState().close(); });
    act(() => { useNewTaskSheetStore.getState().open(); });
    await act(async () => { finishSave([]); await new Promise(process.nextTick); });

    expect(useNewTaskSheetStore.getState().visible).toBe(true);
    expect(onTaskAdded).toHaveBeenCalledTimes(1);
  });
});

describe('a closed sheet cannot hold the cursor (KAN-677)', () => {
  /** Every text field in the sheet, hidden ones too: may it take the cursor? */
  const fields = () => screen.UNSAFE_getAllByType(TextInput).map(field => field.props.editable !== false);

  it('has its fields off before it is ever opened, and on once open', async () => {
    renderHost();
    expect(fields()).toEqual([false]);
    act(() => { useNewTaskSheetStore.getState().open(); });
    await settle();
    expect(fields()).toEqual([true]);
  });

  it('turns both cards\' fields off when it closes', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut', prefillPlace: 'Belém' }); });
    await settle();
    expect(fields()).toEqual([true, true]);
    act(() => { useNewTaskSheetStore.getState().close(); });
    await settle();
    expect(fields()).toEqual([false, false]);
  });
});
