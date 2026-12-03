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
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { lightPalette } from '../../src/theme/tokens';

jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({ current: null, navigate: jest.fn() }),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}));
jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({ currentUser: { uid: 'uid-1' } }),
}));
jest.mock('@react-native-firebase/auth', () => ({}));
jest.mock('../../src/services/firestore', () => ({
  addTask: jest.fn(),
  createOuting: jest.fn(),
  ensureCurrentDay: jest.fn().mockResolvedValue({ tasks: [] }),
}));
jest.mock('../../src/services/maps', () => ({
  ...jest.requireActual('../../src/services/maps'),
  searchDestinationAutocomplete: jest.fn().mockResolvedValue([]),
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
jest.mock('../../src/services/poiLlm', () => ({
  inferPoiForQuickAdd: jest.fn().mockResolvedValue(null),
  learnFromClassification: jest.fn(),
  learnFromUserEdit: jest.fn(),
}));
jest.mock('../../src/services/achievements', () => ({ evaluateAddTaskAchievement: jest.fn() }));
jest.mock('../../src/navigation/navigationRef', () => ({ navigateTo: jest.fn() }));
jest.mock('../../src/components/MiniCalendar', () => () => null);

const mockTheme = { dark: false, palette: lightPalette, language: 'en' as const };
jest.mock('../../src/theme', () => ({ useTheme: () => mockTheme }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
jest.mock('../../src/components/AppIcon', () => ({
  CloseIcon: 'CloseIcon', PoiIcon: 'PoiIcon', CheckIcon: 'CheckIcon', PinIcon: 'PinIcon',
  PlusIcon: 'PlusIcon', ChevronRightIcon: 'ChevronRightIcon',
}));

import NewTaskSheetHost from '../../src/components/NewTaskSheetHost';
import { useNewTaskSheetStore } from '../../src/store/newTaskSheetStore';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

function isShown(testID: string): boolean {
  // Hidden elements are left out of queries by default; the hidden card is the point here.
  const node = screen.getByTestId(testID, { includeHiddenElements: true });
  return StyleSheet.flatten(node.props.style)?.display !== 'none';
}

function renderHost() {
  return render(<NewTaskSheetHost uid="uid-1" customCategories={[]} onTaskAdded={jest.fn()} />);
}

async function settle() {
  await act(async () => { await Promise.resolve(); });
}

beforeEach(() => {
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

describe('drafts', () => {
  it('survive a round trip between the tabs', async () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.title), 'Buy stamps');

    fireEvent.press(screen.getByTestId('sheet-tab-goOut'));
    await settle();
    fireEvent.changeText(screen.getByTestId('go-out-place'), 'Bel');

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
    fireEvent.changeText(screen.getByTestId('go-out-place'), 'Bel');

    act(() => { useNewTaskSheetStore.getState().close(); });
    await settle();
    act(() => { useNewTaskSheetStore.getState().open({ tab: 'goOut' }); });
    await settle();
    expect(screen.getByTestId('go-out-place').props.value).toBe('');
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

  it('gives each tab a 44 pt tall target', () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    const slop = screen.getByTestId('sheet-tab-todo').props.hitSlop;
    expect(40 + (slop.top ?? 0) + (slop.bottom ?? 0)).toBeGreaterThanOrEqual(44);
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
    expect(bgOf('sheet-tab-todo')).toBe(lightPalette.bg);
    expect(bgOf('sheet-tab-goOut')).toBe(lightPalette.dayPaper);
    expect(bgOf('new-task-sheet-card')).toBe(lightPalette.bg);

    fireEvent.press(screen.getByTestId('sheet-tab-goOut'));
    await settle();
    expect(bgOf('sheet-tab-todo')).toBe(lightPalette.bg);
    expect(bgOf('sheet-tab-goOut')).toBe(lightPalette.dayPaper);
    expect(bgOf('new-task-sheet-card')).toBe(lightPalette.dayPaper);
  });

  it('has no nudge or animation on the tabs', () => {
    renderHost();
    act(() => { useNewTaskSheetStore.getState().open(); });
    for (const id of ['sheet-tabs', 'sheet-tab-todo', 'sheet-tab-goOut']) {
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
