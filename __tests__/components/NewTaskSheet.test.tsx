/**
 * Unit tests for src/components/NewTaskSheet.tsx — KAN-143
 *
 * Covers:
 *   - "Add it" is never grey: it saves, or says what is missing (KAN-704)
 *   - "Add task" is enabled when title + POI are both present
 *   - Tapping a POI tile selects it
 *   - Tapping the selected tile again deselects it (toggle)
 *   - addTask called with correct payload (poi required, no category: KAN-705)
 */

import React from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, Text } from 'react-native';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import NewTaskSheet from '../../src/components/NewTaskSheet';
import { useToastStore } from '../../src/store/toastStore';
import { useNewTaskSheetStore } from '../../src/store/newTaskSheetStore';
import { categories } from '../../src/theme/tokens';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockAddTask = jest.fn();
const mockNavigateTo = jest.fn();
const mockAddListLines = jest.fn();
const mockJoinTask = jest.fn();
let mockSavedTasks: unknown[] = [];
const mockGetSaved = jest.fn(async () => mockSavedTasks);
const mockInferPoiForQuickAdd = jest.fn();
const mockLearnFromClassification = jest.fn();
const mockLearnFromUserEdit = jest.fn();

jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({ current: null, navigate: jest.fn() }),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}));

jest.mock('../../src/services/firestore', () => ({
  addTask: (...args: unknown[]) => mockAddTask(...args),
  addListLines: (...args: unknown[]) => mockAddListLines(...args),
  joinTask: (...args: unknown[]) => mockJoinTask(...args),
  getSavedActiveTasks: () => mockGetSaved(),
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

jest.mock('../../src/services/poiLlm', () => ({
  inferPoiForQuickAdd: (...args: unknown[]) => mockInferPoiForQuickAdd(...args),
  learnFromClassification: (...args: unknown[]) => mockLearnFromClassification(...args),
  learnFromUserEdit: (...args: unknown[]) => mockLearnFromUserEdit(...args),
}));

jest.mock('../../src/navigation/navigationRef', () => ({
  navigateTo: (...args: unknown[]) => mockNavigateTo(...args),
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
      bg: '#fdfdfb', surface: '#f6f5f1', surface2: '#efeeea',
      line: 'rgba(20,20,18,0.08)', text: '#1a1a18', muted: '#8a8a85',
      faint: '#bdbdb7', accent: '#e8a86a',
      nearTint: '#fdf7f0', nearTint2: '#f9ede0', nearBorder: '#e8c9a0', nearText: '#7a4a20',
    },
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

jest.mock('../../src/components/AppIcon', () => ({
  CheckIcon: 'CheckIcon',
  CloseIcon: 'CloseIcon',
  PinIcon:   'PinIcon',
  PlusIcon:  'PlusIcon',
  PoiIcon:   'PoiIcon',
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const DEFAULT_PROPS = {
  visible:  true,
  uid:      'test-uid',
  onClose:  jest.fn(),
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function renderSheet(overrides = {}) {
  return render(<NewTaskSheet {...DEFAULT_PROPS} {...overrides} />);
}

/** "Add it" is ready, saves nothing, and says this instead (KAN-704). */
async function expectMissing(line: string) {
  const add = screen.getByLabelText('Add it');
  expect(add.props.accessibilityState?.disabled).toBe(false);
  await act(async () => { fireEvent.press(add); });
  expect(await screen.findByText(line)).toBeTruthy();
  expect(screen.getAllByTestId('missing-line')).toHaveLength(1);
  expect(mockAddTask).not.toHaveBeenCalled();
}
const MISSING = COPY.newTaskSheet.missing;

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockAddTask.mockResolvedValue(undefined);
  // Safe default for every pre-existing test: no auto-suggestion fires unless
  // a KAN-232 test below explicitly opts in with a resolved POI.
  mockInferPoiForQuickAdd.mockResolvedValue(null);
  mockLearnFromClassification.mockResolvedValue(undefined);
  mockLearnFromUserEdit.mockResolvedValue(undefined);
});

describe('canSubmit: requires title AND POI', () => {
  it('asks for the title when nothing is written', async () => {
    renderSheet();
    expect(screen.queryByTestId('missing-line')).toBeNull();
    await expectMissing(MISSING.title);
  });

  it('asks for the place when only a title is entered', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy bread');
    await expectMissing(MISSING.place);
  });

  it('asks for the title when only a POI is selected', async () => {
    renderSheet();
    fireEvent.press(screen.getByLabelText('Café'));
    await expectMissing(MISSING.title);
  });

  it('Add task button is enabled when title AND POI are both set', () => {
    renderSheet();
    const titleInput = screen.getByLabelText('What do you need?');
    fireEvent.changeText(titleInput, 'Buy bread');

    const marketTile = screen.getByLabelText('Supermarket');
    fireEvent.press(marketTile);

    const addBtn = screen.getByLabelText('Add it');
    expect(addBtn.props.accessibilityState?.disabled).toBe(false);
  });

  it('adds a Gym task as any gym, with no chain, by default (KAN-544)', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    expect(screen.getByText('Which gym?')).toBeTruthy();
    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask.mock.calls[0][1].poi).toBe('gym');
    expect(mockAddTask.mock.calls[0][1]).not.toHaveProperty('poiBrand');
  });

  it('requires a curated brand once "A chain" is chosen for a Gym task', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('A specific chain'));
    await expectMissing(MISSING.gym);

    fireEvent.press(screen.getByLabelText('Solinca'));
    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({
      poi: 'gym', poiBrand: 'Solinca',
    }));
  });

  it('selects a canonical Bank from type-ahead before adding', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('bank');
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Visit my bank');
    await waitFor(() => expect(screen.getByLabelText('Search a bank')).toBeTruthy());
    await expectMissing(MISSING.bank);

    fireEvent.changeText(screen.getByLabelText('Search a bank'), 'novo');
    fireEvent.press(screen.getByLabelText('Novo Banco'));
    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);

    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({
      poi: 'bank', poiBrand: 'Novo Banco',
    }));
  });
});

describe('POI carousel toggle', () => {
  it('selecting a POI tile marks it as selected', () => {
    renderSheet();
    const atmTile = screen.getByLabelText('ATM');
    expect(atmTile.props.accessibilityState?.selected).toBe(false);

    fireEvent.press(atmTile);
    expect(atmTile.props.accessibilityState?.selected).toBe(true);
  });

  it('tapping the selected tile again deselects it', () => {
    renderSheet();
    const atmTile = screen.getByLabelText('ATM');
    fireEvent.press(atmTile);
    expect(atmTile.props.accessibilityState?.selected).toBe(true);

    fireEvent.press(atmTile);
    expect(atmTile.props.accessibilityState?.selected).toBe(false);
  });

  it('selecting a new tile deselects the previous one', () => {
    renderSheet();
    const atmTile  = screen.getByLabelText('ATM');
    const cafeTile = screen.getByLabelText('Café');

    fireEvent.press(atmTile);
    expect(atmTile.props.accessibilityState?.selected).toBe(true);

    fireEvent.press(cafeTile);
    expect(cafeTile.props.accessibilityState?.selected).toBe(true);
    expect(atmTile.props.accessibilityState?.selected).toBe(false);
  });
});

// ─── KAN-232 — POI inference auto-suggestion ───────────────────────────────────

describe('KAN-232 POI inference auto-suggestion', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('does not call inferPoiForQuickAdd before the debounce window elapses', () => {
    jest.useFakeTimers();
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy bread');

    act(() => { jest.advanceTimersByTime(100); });
    expect(mockInferPoiForQuickAdd).not.toHaveBeenCalled();
  });

  it('offers alternatives once each and waits for a choice', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue(['pharmacy', 'supermarket']);
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy sunscreen');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    for (const name of ['Pharmacy', 'Supermarket']) {
      expect(screen.getAllByText(name)).toHaveLength(1);
      expect(screen.getByLabelText(name).props.accessibilityState.selected).toBe(false);
    }
    expect(screen.queryByText('my guess?')).toBeNull();
    fireEvent.press(screen.getByLabelText('Supermarket'));
    expect(screen.getByLabelText('Supermarket').props.accessibilityState.selected).toBe(true);
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({ poi: 'supermarket' }));
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
    expect(mockLearnFromClassification).not.toHaveBeenCalled();
  });

  it('pre-selects the suggested POI tile once the debounced inference resolves', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    expect(mockInferPoiForQuickAdd).toHaveBeenCalledWith('buy aspirin');
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(true);
  });

  it('keeps a manually chosen cuisine when the inferred restaurant title changes', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('restaurant');
    renderSheet();
    const input = screen.getByLabelText('What do you need?');
    fireEvent.changeText(input, 'Dinner');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    fireEvent.press(screen.getByLabelText('Vegetarian'));
    fireEvent.changeText(input, 'Dinner with Sam');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({
      poi: 'restaurant', restaurantFoodType: 'vegetarian',
    }));
  });

  it('passes a manually refined store to More details as an explicit choice', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('store');
    renderSheet();
    const input = screen.getByLabelText('What do you need?');
    fireEvent.changeText(input, 'Go shopping');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    fireEvent.press(screen.getByLabelText('Clothing'));
    fireEvent.changeText(input, 'Go shopping today');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    fireEvent.press(screen.getByLabelText('More details'));
    await act(async () => { await jest.advanceTimersByTimeAsync(100); });
    expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({
      initialPoi: 'store', initialStoreSubtype: 'clothing', initialPoiExplicitlySelected: true,
    }));
  });

  it('selects Clothing when a Store suggestion comes from a shirt task', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('store');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a new shirt');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    expect(screen.getByLabelText('Store').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByLabelText('Clothing').props.accessibilityState?.selected).toBe(true);

    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y));
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailType));

    expect(screen.getByLabelText('Clothing').props.accessibilityState?.selected).toBe(true);
  });

  it('uses a recognised Store brand as the specific Store detail', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('store');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Find a FNAC');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    expect(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y).props.accessibilityState?.checked).toBe(true);
    expect(screen.getByLabelText(COPY.newTaskSheet.storeBrandPlaceholder).props.value).toBe('Fnac');
  });

  it('supports non-catalog suggestions like Police', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('police');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'visit police');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    expect(screen.getByLabelText('Police, my guess?').props.accessibilityState?.selected).toBe(true);
  });

  it('never overrides a manually-selected POI, even when a later suggestion resolves', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.press(screen.getByLabelText('Supermarket')); // manual pick: supermarket
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    expect(screen.getByLabelText('Supermarket').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(false);
  });

  it('clears an auto-suggested POI back to null when the title no longer matches anything', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValueOnce('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(true);

    mockInferPoiForQuickAdd.mockResolvedValueOnce(null);
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'xyz nonsense title');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(false);
  });

  it('ignores a stale inference result superseded by a newer keystroke', async () => {
    jest.useFakeTimers();
    let resolveFirst: (v: string | null) => void = () => {};
    mockInferPoiForQuickAdd.mockImplementationOnce(
      () => new Promise<string | null>(res => { resolveFirst = res; }),
    );
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'first title');
    await act(async () => { await jest.advanceTimersByTimeAsync(350); });

    mockInferPoiForQuickAdd.mockResolvedValueOnce('gym');
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'second title');
    await act(async () => { await jest.advanceTimersByTimeAsync(350); });

    // The stale (first) request resolves late, after the second has already won.
    await act(async () => { resolveFirst('pharmacy'); });

    expect(screen.getByLabelText('Gym').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(false);
  });

  it('does not schedule inference while the sheet is not visible', () => {
    jest.useFakeTimers();
    renderSheet({ visible: false });
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');

    act(() => { jest.advanceTimersByTime(1000); });
    expect(mockInferPoiForQuickAdd).not.toHaveBeenCalled();
  });
});

// ─── KAN-249 — suggested POI visual states + learn-back ────────────────────────

describe('KAN-249 suggested POI states', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the "my guess?" hint on an auto-suggested tile, still selected', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByText('my guess?')).toBeTruthy();
  });

  it('tapping the suggested tile confirms it: stays selected, hint clears', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    expect(screen.getByText('my guess?')).toBeTruthy();

    // The leading suggestion chip itself — distinct accessibilityLabel from
    // the plain catalog "Pharmacy" tile — is what carries the confirm action.
    fireEvent.press(screen.getByLabelText('Pharmacy, my guess?'));

    const suggestion = screen.getByLabelText('Pharmacy suggestion');
    const suggestionStyle = StyleSheet.flatten(suggestion.props.style);

    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(true);
    expect(suggestion.props.accessibilityState?.selected).toBe(true);
    expect(suggestionStyle.borderStyle).toBe('dashed');
    expect(screen.queryByText('my guess?')).toBeNull();
  });

  it('tapping the suggestion chip a second time (after confirming) toggles it off, same as a catalog tile', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    fireEvent.press(screen.getByLabelText('Pharmacy, my guess?')); // confirm
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(true);

    fireEvent.press(screen.getByLabelText('Pharmacy')); // now plain — toggles off like any catalog tile
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(false);
  });

  it('has no empty "my guess?" tile (KAN-704)', async () => {
    jest.useFakeTimers();
    renderSheet();
    expect(screen.queryByText('my guess?')).toBeNull();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'something odd');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    expect(screen.queryByText('my guess?')).toBeNull();
    expect(screen.queryByLabelText('my guess?')).toBeNull();
  });

  it('tapping a different tile replaces the suggestion: old tile deselects, new tile selects normally', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    expect(screen.getByText('my guess?')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Supermarket'));

    expect(screen.getByLabelText('Supermarket').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState?.selected).toBe(false);
    expect(screen.queryByText('my guess?')).toBeNull();
  });

  it('learn-back: confirming an inferred suggestion registers a positive signal on save', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    fireEvent.press(screen.getByLabelText('Pharmacy, my guess?')); // confirm

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(mockLearnFromClassification).toHaveBeenCalledWith('test-uid', 'buy aspirin', 'pharmacy', 'en');
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });

  it('learn-back: saving with an ignored (untouched) suggestion registers a positive signal', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(mockLearnFromClassification).toHaveBeenCalledWith('test-uid', 'buy aspirin', 'pharmacy', 'en');
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });

  it('learn-back: replacing a suggestion registers a corrective signal for the picked POI', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    fireEvent.press(screen.getByLabelText('Supermarket')); // replace

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(mockLearnFromUserEdit).toHaveBeenCalledWith('test-uid', 'buy aspirin', 'supermarket', 'en');
    expect(mockLearnFromClassification).not.toHaveBeenCalled();
  });

  it('does not fire any learn-back when no suggestion ever existed (null inference)', async () => {
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy milk');
    fireEvent.press(screen.getByLabelText('Supermarket'));

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(mockLearnFromClassification).not.toHaveBeenCalled();
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });

  it('does not fire learn-back when the title is edited after confirming a suggestion (stale suggestion)', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    fireEvent.press(screen.getByLabelText('Pharmacy, my guess?')); // confirm

    // Editing the title after the carousel is touched does not re-run
    // inference (KAN-232), so `suggestedPoi` now refers to a stale title.
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'buy aspirin and bandages');

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(mockLearnFromClassification).not.toHaveBeenCalled();
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });
});

describe('addTask submission', () => {
  it('closing a complete draft without pressing Add it creates no task', async () => {
    const onTaskAdded = jest.fn();
    renderSheet({ onTaskAdded });
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Pick up prescription');
    fireEvent.press(screen.getByLabelText('Pharmacy'));
    await act(async () => { fireEvent.press(screen.getByLabelText(COPY.newTaskSheet2.closeA11y)); });

    expect(DEFAULT_PROPS.onClose).toHaveBeenCalledTimes(1);
    expect(mockAddTask).not.toHaveBeenCalled();
    expect(onTaskAdded).not.toHaveBeenCalled();
  });

  it('saves without a category, which nobody chose (KAN-705)', async () => {
    renderSheet();

    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Pick up prescription',
    );
    fireEvent.press(screen.getByLabelText('Pharmacy'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(mockAddTask).toHaveBeenCalledWith(
      'test-uid',
      expect.objectContaining({
        title:    'Pick up prescription',
        poi:      'pharmacy',
        done:     false,
      }),
    );
    expect(mockAddTask.mock.calls[0][1]).not.toHaveProperty('category');
  });

  it('saves a selected Store brand without a Store subtype', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a charging cable');
    fireEvent.press(screen.getByLabelText('Store'));
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y));
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.storeBrandPlaceholder), 'Wor');
    fireEvent.press(screen.getByLabelText('Worten'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({
      poi: 'store', poiBrand: 'Worten',
    }));
    expect(mockAddTask.mock.calls.at(-1)?.[1]).not.toHaveProperty('storeSubtype');
  });

  it('requires a recognised Store brand instead of falling back to a generic Store task', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Find a shop');
    fireEvent.press(screen.getByLabelText('Store'));
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y));
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.storeBrandPlaceholder), 'Adidas Kids');

    expect(screen.getByText(COPY.newTaskSheet.storeBrandUnknown)).toBeTruthy();
    await expectMissing(MISSING.shop);
  });

  it('requires a specific Store subtype before quick create can submit', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Find a shop');
    fireEvent.press(screen.getByLabelText('Store'));

    await expectMissing(MISSING.shop);

    fireEvent.press(screen.getByLabelText('Clothing'));
    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
  });

  it('does not call addTask when POI is missing', async () => {
    renderSheet();
    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'No POI task',
    );
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });
    expect(mockAddTask).not.toHaveBeenCalled();
  });

  it('calls onTaskAdded after successful submission', async () => {
    const onTaskAdded = jest.fn();
    renderSheet({ onTaskAdded });

    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Buy milk',
    );
    fireEvent.press(screen.getByLabelText('Supermarket'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(mockAddTask).toHaveBeenCalled();
    expect(onTaskAdded).toHaveBeenCalledTimes(1);
  });

  it('persists the selected store subtype when creating a store task', async () => {
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a t-shirt');
    fireEvent.press(screen.getByLabelText('Store'));
    fireEvent.press(screen.getByLabelText('Clothing'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(mockAddTask).toHaveBeenCalledWith(
      'test-uid',
      expect.objectContaining({
        poi:          'store',
        storeSubtype: 'clothing',
      }),
    );
  });

  it('persists the selected restaurant food type when creating a restaurant task', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Have dinner');
    fireEvent.press(screen.getByLabelText('Restaurant'));
    fireEvent.press(screen.getByLabelText('Vegetarian'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({
      poi: 'restaurant', restaurantFoodType: 'vegetarian',
    }));
  });

  it('does not call onTaskAdded when addTask fails', async () => {
    mockAddTask.mockRejectedValue(new Error('Network error'));
    const onTaskAdded = jest.fn();
    renderSheet({ onTaskAdded });

    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Buy milk',
    );
    fireEvent.press(screen.getByLabelText('ATM'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(onTaskAdded).not.toHaveBeenCalled();
  });
});

describe('"More details" navigation', () => {
  it('passes a non-catalog suggested poi through to TaskForm', async () => {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('police');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Visit police');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
    fireEvent.press(screen.getByLabelText('More details'));

    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', {
        uid:                          'test-uid',
        initialTitle:                 'Visit police',
        initialPoi:                   'police',
        initialStoreSubtype:          undefined,
        initialPoiExplicitlySelected: false,
      });
    }, { timeout: 500 });
  });

  it('navigates to TaskForm with initialTitle and initialPoi when "More details ›" is pressed', async () => {
    renderSheet();

    fireEvent.changeText(
      screen.getByLabelText('What do you need?'),
      'Buy groceries',
    );
    fireEvent.press(screen.getByLabelText('Supermarket')); // poi: 'supermarket'
    fireEvent.press(screen.getByLabelText('More details'));

    // navigateTo fires after an 80 ms setTimeout inside handleMoreDetails
    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', {
        uid:                          'test-uid',
        initialTitle:                 'Buy groceries',
        initialPoi:                   'supermarket',
        initialStoreSubtype:          undefined,
        initialPoiExplicitlySelected: true,
      });
    }, { timeout: 500 });
  });

  it('passes the selected store subtype through More details', async () => {
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a t-shirt');
    fireEvent.press(screen.getByLabelText('Store'));
    fireEvent.press(screen.getByLabelText('Clothing'));
    fireEvent.press(screen.getByLabelText('More details'));

    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', {
        uid:                          'test-uid',
        initialTitle:                 'Buy a t-shirt',
        initialPoi:                   'store',
        initialStoreSubtype:          'clothing',
        initialStoreSubtypeExplicitlySelected: true,
        initialPoiExplicitlySelected: true,
      });
    }, { timeout: 500 });
  });

  it('passes a selected Store brand through More details', async () => {
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy a charging cable');
    fireEvent.press(screen.getByLabelText('Store'));
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.storeDetailBrandA11y));
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.storeBrandPlaceholder), 'Wor');
    fireEvent.press(screen.getByLabelText('Worten'));
    fireEvent.press(screen.getByLabelText('More details'));

    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({
        uid: 'test-uid',
        initialPoi: 'store',
        initialPoiBrand: 'Worten',
        initialStoreSubtype: undefined,
      }));
    }, { timeout: 500 });
  });

  it('"A chain" with no chain picked yet stays "A chain" in the full form (KAN-544)', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('A specific chain'));
    fireEvent.press(screen.getByLabelText('More details'));
    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({
        initialPoi: 'gym', initialGymChoice: 'chain',
      }));
    }, { timeout: 500 });
    expect(mockNavigateTo.mock.calls[0][1]).not.toHaveProperty('initialPoiBrand');
  });

  it('"Any gym" carries no chain and no chain flag through More details (KAN-544)', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('More details'));
    await waitFor(() => expect(mockNavigateTo).toHaveBeenCalled(), { timeout: 500 });
    expect(mockNavigateTo.mock.calls[0][1]).not.toHaveProperty('initialPoiBrand');
    expect(mockNavigateTo.mock.calls[0][1]).not.toHaveProperty('initialGymChoice');
  });

  it('adds a Gym task with the name the user typed for "Your gym" (KAN-544)', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('A gym you name'));
    expect(screen.queryByLabelText('Solinca')).toBeNull();
    await expectMissing(MISSING.gym);

    fireEvent.changeText(screen.getByLabelText("Your gym's name"), '  Walk to Fitness ');
    expect(screen.getByLabelText('Add it').props.accessibilityState?.disabled).toBe(false);
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    const saved = mockAddTask.mock.calls[0][1];
    expect(saved).toEqual(expect.objectContaining({ poi: 'gym', poiNameQuery: 'Walk to Fitness' }));
    expect(saved).not.toHaveProperty('poiBrand');
  });

  it('the name field sits below the tabs with the same spacing as the chain list (KAN-544)', () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('A gym you name'));
    const style = StyleSheet.flatten(screen.getByTestId('gym-name-field').props.style);
    expect(style.paddingTop).toBe(8);
    expect(style.paddingLeft).toBe(22);
    expect(style.paddingRight).toBe(22);
  });

  it('"Your gym" with only spaces typed cannot be added', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('A gym you name'));
    fireEvent.changeText(screen.getByLabelText("Your gym's name"), '   ');
    await expectMissing(MISSING.gym);
  });

  it('switching from "Your gym" back to "Any gym" drops the typed name', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('A gym you name'));
    fireEvent.changeText(screen.getByLabelText("Your gym's name"), 'Walk to Fitness');
    fireEvent.press(screen.getByLabelText('Any gym, not a particular chain'));
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask.mock.calls[0][1]).not.toHaveProperty('poiNameQuery');
  });

  it('"Your gym" and its typed name go through More details (KAN-544)', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('A gym you name'));
    fireEvent.changeText(screen.getByLabelText("Your gym's name"), 'Walk to Fitness');
    fireEvent.press(screen.getByLabelText('More details'));
    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({
        initialPoi: 'gym', initialGymChoice: 'name', initialGymName: 'Walk to Fitness',
      }));
    }, { timeout: 500 });
    expect(mockNavigateTo.mock.calls[0][1]).not.toHaveProperty('initialPoiBrand');
  });

  it('a picked gym chain still goes through More details', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Training tonight');
    fireEvent.press(screen.getByLabelText('Gym'));
    fireEvent.press(screen.getByLabelText('A specific chain'));
    fireEvent.press(screen.getByLabelText('Solinca'));
    fireEvent.press(screen.getByLabelText('More details'));
    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({
        initialPoi: 'gym', initialPoiBrand: 'Solinca',
      }));
    }, { timeout: 500 });
  });

  it('passes an inferred Bank brand through More details', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('bank');
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Visit my bank');
    await waitFor(() => expect(screen.getByLabelText('Search a bank')).toBeTruthy());
    fireEvent.changeText(screen.getByLabelText('Search a bank'), 'novo');
    fireEvent.press(screen.getByLabelText('Novo Banco'));
    fireEvent.press(screen.getByLabelText('More details'));

    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({
        initialPoi: 'bank',
        initialPoiBrand: 'Novo Banco',
      }));
    }, { timeout: 500 });
  });

  it('passes the selected restaurant food type through More details', async () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Have dinner');
    fireEvent.press(screen.getByLabelText('Restaurant'));
    fireEvent.press(screen.getByLabelText('Vegetarian'));
    fireEvent.press(screen.getByLabelText('More details'));
    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({
        initialPoi: 'restaurant', initialRestaurantFoodType: 'vegetarian',
      }));
    }, { timeout: 500 });
  });

  it('picks the cuisine a title names, and keeps it cleared once cleared (KAN-683)', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('restaurant');
    renderSheet();
    const input = screen.getByLabelText('What do you need?');
    fireEvent.changeText(input, 'Eat Chinese food');
    await waitFor(() => expect(screen.getByLabelText('Asian').props.accessibilityState?.selected).toBe(true));

    fireEvent.press(screen.getByLabelText('Asian'));
    fireEvent.changeText(input, 'Eat Chinese food tonight');
    expect(screen.getByLabelText('Asian').props.accessibilityState?.selected).toBe(false);
    fireEvent.press(screen.getByLabelText('More details'));
    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({
        initialRestaurantFoodType: undefined, initialRestaurantFoodTypeExplicitlySelected: true,
      }));
    }, { timeout: 500 });
  });

  it('navigates to TaskForm with only uid when title and POI are empty', async () => {
    renderSheet();
    fireEvent.press(screen.getByLabelText('More details'));

    await waitFor(() => {
      expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', {
        uid:                          'test-uid',
        initialTitle:                 undefined,
        initialPoi:                   undefined,
        initialStoreSubtype:          undefined,
        initialPoiExplicitlySelected: false,
      });
    }, { timeout: 500 });
  });
});

// ─── KAN-148 — conversational copy pass ────────────────────────────────────────

describe('KAN-705 — no category question', () => {
  it.each(['en', 'pt-PT'] as const)('asks nothing about a category in %s', language => {
    setCopyLanguage(language);
    try {
      renderSheet();
      expect(screen.queryByText(COPY.newTaskSheet.catQuestion)).toBeNull();
      for (const { label } of Object.values(categories)) {
        expect(screen.queryByRole('radio', { name: label })).toBeNull();
      }
    } finally {
      setCopyLanguage('en');
    }
  });
});

describe('KAN-148 copy', () => {
  it('sheet title reads "What do you need?"', () => {
    renderSheet();
    expect(screen.getByText('What do you need?')).toBeTruthy();
  });

  it('POI question reads "Where does this happen?" with no "required" marker', () => {
    renderSheet();
    expect(screen.getByText('Where does this happen?')).toBeTruthy();
    expect(screen.queryByText(/required/i)).toBeNull();
  });

  it('"Quick picks" sublabel is removed; "Swipe for more" hint is kept', () => {
    renderSheet();
    expect(screen.queryByText('Quick picks')).toBeNull();
    expect(screen.getByText('Swipe for more')).toBeTruthy();
  });

  it('primary CTA reads "Add it", not "Add task"', () => {
    renderSheet();
    expect(screen.getByText('Add it')).toBeTruthy();
    expect(screen.queryByText('Add task')).toBeNull();
  });

  it('submitting state shows "Adding…"', async () => {
    let resolveAdd: () => void = () => {};
    mockAddTask.mockImplementation(() => new Promise<void>(res => { resolveAdd = res; }));
    renderSheet();

    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy milk');
    fireEvent.press(screen.getByLabelText('Supermarket'));

    act(() => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(screen.getByText('Adding…')).toBeTruthy());

    await act(async () => { resolveAdd(); });
  });

  it('renders a rotating example as the title input\'s faux placeholder before focus', () => {
    renderSheet();
    expect(screen.getByText('Pick up toothpaste…')).toBeTruthy();
  });

  it('hides the rotating placeholder once the title input is focused', () => {
    renderSheet();
    expect(screen.getByText('Pick up toothpaste…')).toBeTruthy();

    fireEvent(screen.getByLabelText('What do you need?'), 'focus');
    expect(screen.queryByText('Pick up toothpaste…')).toBeNull();
  });

  it('hides the rotating placeholder once there is a typed value', () => {
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy milk');
    expect(screen.queryByText('Pick up toothpaste…')).toBeNull();
  });
});

// ─── KAN-149 — confirmation toast ───────────────────────────────────────────────

describe('KAN-149 confirmation toast', () => {
  it('shows the toast after a successful add', async () => {
    useToastStore.setState({ message: null });

    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy milk');
    fireEvent.press(screen.getByLabelText('Supermarket'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(useToastStore.getState().message).toBe("Got it. I'll keep an eye out.");
    // KAN-641 — a task with a place is what brings the location question.
    expect(mockAskLocation).toHaveBeenCalledWith(true);
  });

  it('does not show the toast when addTask fails', async () => {
    useToastStore.setState({ message: null });
    mockAddTask.mockRejectedValueOnce(new Error('Network error'));

    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Buy milk');
    fireEvent.press(screen.getByLabelText('ATM'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Add it'));
    });

    expect(useToastStore.getState().message).toBeNull();
  });
});

// ─── KAN-475 — haircut: which kind of place, never whose hair ─────────────────

describe('KAN-475 haircut place pills', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  async function suggestHaircut() {
    jest.useFakeTimers();
    mockInferPoiForQuickAdd.mockResolvedValue('haircut');
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Get a haircut');
    await act(async () => { await jest.advanceTimersByTimeAsync(400); });
  }

  it('suggests Haircut with Either selected, and saves it as haircut', async () => {
    await suggestHaircut();

    expect(screen.getByLabelText('Haircut, my guess?').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByText(COPY.newTaskSheet.subtypeQuestion)).toBeTruthy();
    expect(screen.getByLabelText('Barbershop').props.accessibilityState?.selected).toBe(false);
    expect(screen.getByLabelText('Hairdresser').props.accessibilityState?.selected).toBe(false);
    expect(screen.getByLabelText(COPY.newTaskSheet.haircutEither).props.accessibilityState?.selected).toBe(true);

    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({ poi: 'haircut' }));
  });

  it('a pill narrows the task to that place and keeps the Haircut guess selected', async () => {
    await suggestHaircut();

    fireEvent.press(screen.getByLabelText('Barbershop'));
    expect(screen.getByLabelText('Barbershop').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByLabelText(/^Haircut/).props.accessibilityState?.selected).toBe(true);

    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({ poi: 'barber' }));
    // Learned as Haircut, never as the pill: the next "get a haircut" must not
    // quietly become a barbershop task for this person.
    expect(mockLearnFromClassification).toHaveBeenCalledWith('test-uid', 'Get a haircut', 'haircut', 'en');
    expect(mockLearnFromUserEdit).not.toHaveBeenCalled();
  });

  it('Either takes the task back to both places', async () => {
    await suggestHaircut();

    fireEvent.press(screen.getByLabelText('Barbershop'));
    fireEvent.press(screen.getByLabelText(COPY.newTaskSheet.haircutEither));
    expect(screen.getByLabelText('Barbershop').props.accessibilityState?.selected).toBe(false);
    expect(screen.getByLabelText(COPY.newTaskSheet.haircutEither).props.accessibilityState?.selected).toBe(true);

    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({ poi: 'haircut' }));
  });

  it('tapping the selected pill clears it back to both places', async () => {
    await suggestHaircut();

    fireEvent.press(screen.getByLabelText('Hairdresser'));
    fireEvent.press(screen.getByLabelText('Hairdresser'));
    expect(screen.getByLabelText('Hairdresser').props.accessibilityState?.selected).toBe(false);
    expect(screen.getByLabelText(COPY.newTaskSheet.haircutEither).props.accessibilityState?.selected).toBe(true);

    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({ poi: 'haircut' }));
  });
});

// ─── KAN-704 — "Add it" always answers ───────────────────────────────────────

describe('KAN-704 what is missing', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  });
  afterEach(() => { announce.mockRestore(); jest.useRealTimers(); });

  const write = (title: string) => fireEvent.changeText(screen.getByLabelText('What do you need?'), title);
  const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(400); });
  const tapAdd = () => act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
  const weight = () => StyleSheet.flatten(screen.getByTestId('missing-line').props.style).fontWeight;

  it('says it is not sure only once the guess has answered; a tap points at the row and reads it out', async () => {
    renderSheet();
    write('something odd');
    expect(screen.queryByTestId('missing-line')).toBeNull();
    await settle();
    expect(screen.getByText(MISSING.place)).toBeTruthy();
    expect(weight()).toBeUndefined();
    expect(announce).not.toHaveBeenCalled();

    await tapAdd();
    expect(weight()).toBe('600');
    expect(StyleSheet.flatten(screen.getByTestId('poi-row').props.style).backgroundColor).toBe('#f9ede0');
    expect(announce).toHaveBeenCalledWith(MISSING.place);
    expect(mockAddTask).not.toHaveBeenCalled();

    fireEvent.press(screen.getByLabelText('Pharmacy'));
    expect(screen.queryByTestId('missing-line')).toBeNull();
  });

  it.each([
    [['pharmacy', 'supermarket'], MISSING.either],
    [['pharmacy', 'supermarket', 'cafe'], MISSING.several],
  ])('asks which one when %j fit', async (types, line) => {
    mockInferPoiForQuickAdd.mockResolvedValue(types);
    renderSheet();
    write('Buy sunscreen');
    await settle();
    expect(screen.getByText(line)).toBeTruthy();
  });

  it('offers the other places only while none is picked, and opens the full form with the title', async () => {
    const more = COPY.newTaskSheet.morePlaces;
    renderSheet();
    expect(screen.queryByText(more)).toBeNull();
    write('something odd');
    expect(screen.queryByText(more)).toBeNull();
    await settle();
    expect(screen.getByText(more)).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Pharmacy'));
    expect(screen.queryByText(more)).toBeNull();
    fireEvent.press(screen.getByLabelText('Pharmacy')); // unpicked again

    fireEvent.press(screen.getByText(more));
    await settle();
    expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({ initialTitle: 'something odd' }));
  });

  it('a tap before the guess has answered waits for it, then saves', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();
    write('buy aspirin');
    await tapAdd();
    expect(mockAddTask).not.toHaveBeenCalled();
    expect(screen.queryByTestId('missing-line')).toBeNull();
    await settle();
    expect(mockAddTask).toHaveBeenCalledTimes(1);
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({ poi: 'pharmacy' }));
  });

  it('an early tap also saves the shop that comes with the guess', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('store');
    renderSheet();
    write('Buy a new shirt');
    await tapAdd();
    await settle();
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({
      poi: 'store', storeSubtype: 'clothing',
    }));
  });

  it('an early tap shows the line when the guess fails', async () => {
    mockInferPoiForQuickAdd.mockRejectedValue(new Error('boom'));
    renderSheet();
    write('something odd');
    await tapAdd();
    await settle();
    expect(screen.getByText(MISSING.place)).toBeTruthy();
    expect(weight()).toBe('600');
    expect(mockAddTask).not.toHaveBeenCalled();
  });

  it('picking a place after an early tap calls the save off', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();
    write('buy aspirin');
    await tapAdd();
    fireEvent.press(screen.getByLabelText('Restaurant'));
    await settle();
    expect(mockAddTask).not.toHaveBeenCalled();
    await tapAdd();
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', expect.objectContaining({ poi: 'restaurant' }));
  });

  it('leaving for Go out after an early tap calls the save off', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    const props = { ...DEFAULT_PROPS, onSelectTab: jest.fn(), goOutBody: <Text>Go out body</Text> };
    render(<NewTaskSheet {...props} tab="todo" />);
    write('buy aspirin');
    await tapAdd();
    screen.rerender(<NewTaskSheet {...props} tab="goOut" />);
    await settle();
    screen.rerender(<NewTaskSheet {...props} tab="todo" />);
    await settle();
    expect(mockAddTask).not.toHaveBeenCalled();
  });

  it('an early tap scrolls to the bank question once it has a position', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    mockInferPoiForQuickAdd.mockResolvedValue('bank');
    renderSheet();
    write('Visit my bank');
    await tapAdd();
    await settle();
    expect(screen.getByText(MISSING.bank)).toBeTruthy();
    expect(scrollTo).not.toHaveBeenCalled();
    fireEvent(screen.getByText(MISSING.bank), 'layout', { nativeEvent: { layout: { x: 0, y: 300, width: 300, height: 90 } } });
    expect(scrollTo).toHaveBeenCalledWith({ y: 300, animated: true });
    scrollTo.mockRestore();
  });

  it('writing on after an early tap does not save by itself', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    renderSheet();
    write('buy');
    await tapAdd();
    write('buy aspirin');
    await settle();
    expect(mockAddTask).not.toHaveBeenCalled();
  });

  it('a guess that arrives after the row was touched leaves the tiles alone', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue(['cinema', 'museum']);
    renderSheet();
    const tiles = () => within(screen.getByTestId('poi-row')).getAllByRole('radio').map(t => t.props.accessibilityLabel);
    const before = tiles();
    write('something odd');
    fireEvent.press(screen.getByLabelText('Pharmacy'));
    await settle();
    expect(tiles()).toEqual(before);
    expect(screen.getByLabelText('Pharmacy').props.accessibilityState.selected).toBe(true);
  });
});

describe('KAN-706 the list', () => {
  const words = () => Object.values((mockAddTask.mock.calls[0]?.[1].list ?? mockAddListLines.mock.calls[0]?.[2]) as Record<string, { text: string }>).map(l => l.text);
  const field = () => screen.getByTestId('list-field');
  const writeThing = (text: string) => { fireEvent.changeText(field(), text); fireEvent(field(), 'submitEditing'); };
  const openList = (title: string, place = 'Supermarket') => {
    fireEvent.changeText(screen.getByLabelText('What do you need?'), title);
    fireEvent.press(screen.getByLabelText(place));
    fireEvent.press(screen.getByTestId('list-offer'));
  };
  const add = () => act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
  beforeEach(() => { mockSavedTasks = []; });
  afterEach(() => setCopyLanguage('en'));

  it('asks only for the places people go to for several things', () => {
    renderSheet();
    expect(screen.queryByTestId('list-offer')).toBeNull();
    fireEvent.press(screen.getByLabelText('Café'));
    expect(screen.queryByTestId('list-offer')).toBeNull();
    fireEvent.press(screen.getByLabelText('Supermarket'));
    expect(screen.getByText('Want to add a shopping list?')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Pharmacy'));
    expect(screen.getByText('What do you need from there?')).toBeTruthy();
  });

  it('writes, pastes, takes one out, newest first, and saves words still in the field', async () => {
    renderSheet();
    openList('Dinner for six');
    expect(screen.getByText('Your shopping list')).toBeTruthy();
    writeThing('Milk');
    fireEvent.changeText(field(), 'eggs, bread\nsoap');
    expect(screen.getAllByLabelText(/^Remove: /).map(x => x.props.accessibilityLabel))
      .toEqual(['Remove: soap', 'Remove: bread', 'Remove: eggs', 'Remove: Milk']);
    fireEvent.press(screen.getByLabelText('Remove: bread'));
    fireEvent.changeText(field(), 'Rice');
    await add();
    expect(mockAddTask.mock.calls[0][1]).toMatchObject({ title: 'Dinner for six', poi: 'supermarket' });
    expect(words()).toEqual(['Milk', 'eggs', 'soap', 'Rice']);
  });

  it('puts the things in the task already waiting when the title only names the place', async () => {
    mockSavedTasks = [{ id: 'w', title: 'Supermarket', poi: 'supermarket', done: false }];
    renderSheet();
    openList('Go to the supermarket');
    writeThing('Milk');
    await add();
    expect(mockAddTask).not.toHaveBeenCalled();
    expect(mockAddListLines).toHaveBeenCalledWith('test-uid', 'w', expect.anything(), expect.any(String));
    expect(words()).toEqual(['Milk']);
  });

  it('keeps an unsaved list when the sheet closes, and lets a saved one go', async () => {
    const { rerender } = renderSheet();
    openList('Dinner for six');
    writeThing('Milk');
    const show = (visible: boolean) => act(async () => { rerender(<NewTaskSheet {...DEFAULT_PROPS} visible={visible} />); });
    await show(false);
    await show(true);
    expect(screen.getByLabelText('Remove: Milk')).toBeTruthy();
    expect(screen.getByLabelText('What do you need?').props.value).toBe('Dinner for six');
    await add();
    await show(false);
    await show(true);
    expect(screen.queryByLabelText('Remove: Milk')).toBeNull();
    expect(screen.getByLabelText('What do you need?').props.value).toBe('');
  });

  it('keeps written things in sight, and saves them, when the place changes', async () => {
    renderSheet();
    openList('Dinner for six');
    writeThing('Milk');
    fireEvent.press(screen.getByLabelText('Café'));
    expect(screen.getByLabelText('Remove: Milk')).toBeTruthy();
    await add();
    expect(mockAddTask.mock.calls[0][1].poi).toBe('cafe');
    expect(words()).toEqual(['Milk']);
  });

  it('saves once when closed and opened again while saving', async () => {
    let saved!: () => void;
    mockAddTask.mockReturnValueOnce(new Promise<void>(resolve => { saved = resolve; }));
    const { rerender } = renderSheet();
    openList('Dinner for six');
    writeThing('Milk');
    await add();
    const show = (visible: boolean) => act(async () => { rerender(<NewTaskSheet {...DEFAULT_PROPS} visible={visible} />); });
    await show(false);
    await show(true);
    fireEvent.press(screen.getByLabelText('Add it'));
    await show(false);
    await act(async () => { saved(); });
    expect(mockAddTask).toHaveBeenCalledTimes(1);
    await show(true);
    expect(screen.queryByLabelText('Remove: Milk')).toBeNull();
  });

  it('lets a saved list go from the sheet opened again meanwhile, and leaves that one open', async () => {
    let saved!: () => void;
    mockAddTask.mockReturnValueOnce(new Promise<void>(resolve => { saved = resolve; }));
    const onClose = jest.fn();
    const { rerender } = render(<NewTaskSheet {...DEFAULT_PROPS} onClose={onClose} />);
    const show = (visible: boolean) => act(async () => { rerender(<NewTaskSheet {...DEFAULT_PROPS} onClose={onClose} visible={visible} />); });
    openList('Dinner for six');
    writeThing('Milk');
    await add();
    await show(false);
    act(() => useNewTaskSheetStore.getState().open());
    await show(true);
    await act(async () => { saved(); });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Remove: Milk')).toBeNull();
    expect(screen.getByLabelText('Add it').props.accessibilityState.disabled).toBe(false);
    act(() => useNewTaskSheetStore.getState().close());
  });

  it('takes no more things once it is saving', async () => {
    let saved!: () => void;
    mockAddTask.mockReturnValueOnce(new Promise<void>(resolve => { saved = resolve; }));
    renderSheet();
    openList('Dinner for six');
    writeThing('Milk');
    await add();
    expect(field().props.editable).toBe(false);
    fireEvent.press(screen.getByLabelText('Remove: Milk'));
    expect(screen.getByLabelText('Remove: Milk')).toBeTruthy();
    await act(async () => { saved(); });
  });

  it('closed while saving, it does not close the sheet opened meanwhile on another screen', async () => {
    let saved!: () => void;
    mockAddTask.mockReturnValueOnce(new Promise<void>(resolve => { saved = resolve; }));
    const onClose = jest.fn();
    const { rerender } = render(<NewTaskSheet {...DEFAULT_PROPS} onClose={onClose} />);
    openList('Dinner for six');
    writeThing('Milk');
    await add();
    await act(async () => { rerender(<NewTaskSheet {...DEFAULT_PROPS} onClose={onClose} visible={false} />); });
    act(() => useNewTaskSheetStore.getState().open());
    await act(async () => { saved(); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => useNewTaskSheetStore.getState().close());
  });

  it('gives the list to More details, which lets it go once saved', async () => {
    jest.useFakeTimers();
    renderSheet();
    openList('Dinner for six');
    writeThing('Milk');
    fireEvent.press(screen.getByLabelText('More details'));
    await act(async () => { await jest.advanceTimersByTimeAsync(100); });
    expect(mockNavigateTo).toHaveBeenCalledWith('TaskForm', expect.objectContaining({ initialList: ['Milk'] }));
    expect(screen.getByLabelText('Remove: Milk')).toBeTruthy();
    act(() => useNewTaskSheetStore.getState().listSaved('another sheet'));
    expect(screen.getByLabelText('Remove: Milk')).toBeTruthy();
    act(() => useNewTaskSheetStore.getState().listSaved(mockNavigateTo.mock.calls[0][1].listSheet));
    expect(screen.queryByLabelText('Remove: Milk')).toBeNull();
    jest.useRealTimers();
  });
});

describe('"Just one, or as you go?" (KAN-708)', () => {
  const answer = (label: string) => screen.getByRole('radio', { name: label }).props.accessibilityState.checked;
  async function pick(poi: string, title: string) {
    mockInferPoiForQuickAdd.mockResolvedValue(poi);
    renderSheet();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), title);
    await waitFor(() => expect(screen.getByTestId('as-you-go')).toBeTruthy(), { timeout: 3000 });
  }
  const save = async () => {
    await act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
    await waitFor(() => expect(mockAddTask).toHaveBeenCalled());
    return mockAddTask.mock.calls[0][1];
  };

  it('comes with "As you go" for landmarks, and saves it', async () => {
    await pick('historical_landmark', 'See landmarks');
    expect([answer('As you go'), answer('Just one')]).toEqual([true, false]);
    expect(await save()).toMatchObject({ poi: 'historical_landmark', asYouGo: true });
  });

  it('comes with "Just one" for a title that names a place, which is a plain task', async () => {
    await pick('historical_landmark', 'See Torre de Belém');
    expect(answer('Just one')).toBe(true);
    expect(await save()).not.toHaveProperty('asYouGo');
  });

  it('keeps what the user picked while they go on writing', async () => {
    await pick('historical_landmark', 'See landmarks');
    fireEvent.press(screen.getByRole('radio', { name: 'Just one' }));
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'See landmarks in Belém');
    expect(answer('Just one')).toBe(true);
    expect(await save()).not.toHaveProperty('asYouGo');
  });

  it('is not asked for an errand', () => {
    renderSheet();
    fireEvent.press(screen.getByLabelText('Supermarket'));
    expect(screen.queryByTestId('as-you-go')).toBeNull();
  });
});

describe('two tasks one place can solve (KAN-707)', () => {
  const cough = { id: 'w', title: 'Cough medicine', poi: 'pharmacy', done: false, description: 'the blue one' };
  const question = 'Put it with "Cough medicine"?';
  const toast = () => useToastStore.getState().message;
  const open = async () => { renderSheet(); await act(async () => {}); };
  const write = (title: string, place = 'Pharmacy') => {
    fireEvent.changeText(screen.getByLabelText('What do you need?'), title);
    fireEvent.press(screen.getByLabelText(place));
  };
  const add = () => act(async () => { fireEvent.press(screen.getByLabelText('Add it')); });
  beforeEach(() => { mockSavedTasks = [cough]; useToastStore.getState().hideToast(); });
  afterEach(() => { mockSavedTasks = []; setCopyLanguage('en'); });

  it('asks with "Yes, together" picked, and leaves one task', async () => {
    await open();
    write('Toothpaste');
    expect(screen.getByText(question).props.numberOfLines).toBe(1);
    expect(screen.getByRole('radio', { name: 'Yes, together' }).props.accessibilityState).toEqual({ checked: true });
    await add();
    expect(mockAddTask).not.toHaveBeenCalled();
    expect(mockJoinTask).toHaveBeenCalledWith('test-uid', cough, { title: 'Pharmacy', things: ['Cough medicine', 'Toothpaste'], place: { poi: 'pharmacy' } });
    expect(toast()).toBe("Got it. They're together: Pharmacy.");
  });

  it('asks in Portuguese', async () => {
    setCopyLanguage('pt-PT');
    await open();
    fireEvent.changeText(screen.getByLabelText(COPY.newTaskSheet.title), 'Pasta de dentes');
    fireEvent.press(screen.getByLabelText('Farmácia'));
    expect(screen.getByText('Juntar com "Cough medicine"?')).toBeTruthy();
    expect(screen.getByText('Sim, juntar')).toBeTruthy();
    expect(screen.getByText('Manter separadas')).toBeTruthy();
  });

  it('"Keep it apart" leaves two tasks', async () => {
    await open();
    write('Toothpaste');
    fireEvent.press(screen.getByText('Keep it apart'));
    await add();
    expect(mockJoinTask).not.toHaveBeenCalled();
    expect(mockAddTask).toHaveBeenCalledWith('test-uid', { title: 'Toothpaste', done: false, poi: 'pharmacy' });
    expect(toast()).toBe(COPY.newTaskSheet.confirmToast);
  });

  it('asks first when "Add it" was tapped before the guess, and saves on the next tap', async () => {
    mockInferPoiForQuickAdd.mockResolvedValue('pharmacy');
    await open();
    fireEvent.changeText(screen.getByLabelText('What do you need?'), 'Toothpaste');
    await add();
    expect(await screen.findByText(question)).toBeTruthy();
    await act(async () => {});
    expect(mockJoinTask).not.toHaveBeenCalled();
    expect(mockAddTask).not.toHaveBeenCalled();
    await add();
    expect(mockJoinTask).toHaveBeenCalledTimes(1);
  });

  it('takes no change while it saves', async () => {
    await open();
    write('Toothpaste');
    let found!: (tasks: unknown[]) => void;
    mockGetSaved.mockReturnValueOnce(new Promise(resolve => { found = resolve; }));
    await add();
    expect(screen.getByLabelText('What do you need?').props.editable).toBe(false);
    fireEvent.press(screen.getByText('Keep it apart'));
    expect(screen.getByRole('radio', { name: 'Yes, together' }).props.accessibilityState).toEqual({ checked: true });
    await act(async () => { found([cough]); });
    expect(mockJoinTask).toHaveBeenCalledTimes(1);
  });

  it('adds it on its own when the waiting task was brushed meanwhile', async () => {
    await open();
    write('Toothpaste');
    mockSavedTasks = [{ ...cough, done: true }];
    await add();
    expect(mockJoinTask).not.toHaveBeenCalled();
    expect(mockAddTask).toHaveBeenCalledTimes(1);
  });

  describe('closed while it looks for what is waiting, and opened for another task', () => {
    /** "Toothpaste" still saving, "Milk" being written in the sheet opened since. */
    async function reopenWhileSaving(onClose: jest.Mock) {
      const { rerender } = render(<NewTaskSheet {...DEFAULT_PROPS} onClose={onClose} />);
      const show = (visible: boolean) => act(async () => { rerender(<NewTaskSheet {...DEFAULT_PROPS} onClose={onClose} visible={visible} />); });
      await act(async () => {});
      write('Toothpaste');
      let found!: (tasks: unknown[]) => void;
      mockGetSaved.mockReturnValueOnce(new Promise(resolve => { found = resolve; }));
      await add();
      await show(false);
      act(() => useNewTaskSheetStore.getState().open());
      await show(true);
      write('Milk', 'Supermarket');
      return (tasks: unknown[]) => act(async () => { found(tasks); });
    }
    const expectMilkStays = (onClose: jest.Mock) => {
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByLabelText('What do you need?').props.value).toBe('Milk');
      expect(screen.getByLabelText('Add it').props.accessibilityState.disabled).toBe(false);
    };
    afterEach(() => act(() => useNewTaskSheetStore.getState().close()));

    it('saves the first and leaves the second alone', async () => {
      const onClose = jest.fn();
      const found = await reopenWhileSaving(onClose);
      await found([cough]);
      expect(mockJoinTask).toHaveBeenCalledTimes(1);
      expectMilkStays(onClose);
    });

    it('adds the first on its own when a task not asked about turns up', async () => {
      const onClose = jest.fn();
      const found = await reopenWhileSaving(onClose);
      await found([{ ...cough, id: 'other' }]);
      expect(mockJoinTask).not.toHaveBeenCalled();
      expect(mockAddTask).toHaveBeenCalledWith('test-uid', { title: 'Toothpaste', done: false, poi: 'pharmacy' });
      expectMilkStays(onClose);
    });
  });

  describe('with a list for the new task too', () => {
    const texts = (lines: unknown) => Object.values(lines as Record<string, { text: string }>).map(l => l.text);
    const writeList = async () => {
      mockSavedTasks = [{ ...cough, title: 'Fill a prescription', list: { l1: { text: 'Cough medicine', at: 1 } } }];
      await open();
      write('Toothpaste');
      fireEvent.press(screen.getByTestId('list-offer'));
      fireEvent.changeText(screen.getByTestId('list-field'), 'Plasters');
      fireEvent(screen.getByTestId('list-field'), 'submitEditing');
      fireEvent.changeText(screen.getByTestId('list-field'), 'Soap');
      expect(screen.getByText('Put it with "Fill a prescription"?')).toBeTruthy();
    };

    it('"Yes, together" puts its things in the joined task', async () => {
      await writeList();
      await add();
      expect(mockAddTask).not.toHaveBeenCalled();
      expect(mockJoinTask).toHaveBeenCalledTimes(1);
      expect(mockJoinTask.mock.calls[0][2]).toMatchObject({ title: 'Pharmacy', things: ['Plasters', 'Soap'], notes: 'the blue one\nFill a prescription\nToothpaste' });
    });

    it('"Keep it apart" keeps them in its own list', async () => {
      await writeList();
      fireEvent.press(screen.getByText('Keep it apart'));
      await add();
      expect(mockJoinTask).not.toHaveBeenCalled();
      expect(mockAddTask.mock.calls[0][1]).toMatchObject({ title: 'Toothpaste', poi: 'pharmacy' });
      expect(texts(mockAddTask.mock.calls[0][1].list)).toEqual(['Plasters', 'Soap']);
    });

    it('asks for any kind of place, and offers a list only where there is one', async () => {
      mockSavedTasks = [{ ...cough, title: 'Breakfast', poi: 'cafe' }];
      await open();
      write('Coffee beans', 'Café');
      expect(screen.getByText('Put it with "Breakfast"?')).toBeTruthy();
      expect(screen.queryByTestId('list-offer')).toBeNull();
    });
  });

  it('is not asked for a title that only names the place, or for another place', async () => {
    await open();
    write('Go to the pharmacy');
    expect(screen.queryByTestId('join-question')).toBeNull();
    write('Milk', 'Supermarket');
    expect(screen.queryByTestId('join-question')).toBeNull();
  });
});
