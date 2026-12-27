/**
 * SettingsScreen tests — KAN-113
 *
 * Covers:
 *   - All 5 sections render (TASKS, APPEARANCE, LOCATION & BATTERY, IMPORT TASKS, ACCOUNT)
 *   - Settings rows: Manage Categories, Notification Preferences, Dark mode,
 *     Pause nearby alerts, Home (KAN-247), import rows, Sign out
 *   - Theme row opens a sheet and saves the choice
 *   - Low battery pref: fetched once on mount + optimistic update on toggle
 *   - Sign out asks for confirmation
 *   - Back navigation
 *   - Footer renders app version
 */

import React from 'react';
import { Linking, ScrollView, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockGetLowBatteryPausePref = jest.fn();
const mockSetLowBatteryPausePref = jest.fn();
const mockLogout                 = jest.fn();
const mockGetUser                = jest.fn();
const mockResolvePlaceNameCountry = jest.fn();

jest.mock('../../src/services/firestore', () => ({
  getLowBatteryPausePref: (...args: unknown[]) => mockGetLowBatteryPausePref(...args),
  setLowBatteryPausePref: (...args: unknown[]) => mockSetLowBatteryPausePref(...args),
  getUser:                (...args: unknown[]) => mockGetUser(...args),
}));

jest.mock('../../src/services/auth', () => ({
  logout: (...args: unknown[]) => mockLogout(...args),
}));

jest.mock('../../src/services/placeNameCountry', () => ({
  resolvePlaceNameCountry: (...args: unknown[]) => mockResolvePlaceNameCountry(...args),
}));

jest.mock('../../src/services/import', () => ({
  importFromGoogleTasks:    jest.fn(),
  importFromGoogleCalendar: jest.fn(),
  importFromReminders:      jest.fn(),
  importFromCalendar:       jest.fn(),
}), { virtual: true });

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth: () => ({
    currentUser: { uid: 'test-uid', email: 'test@example.com', displayName: 'Jane Doe' },
  }),
}));

const mockGoBack   = jest.fn();
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate }),
  // Real useFocusEffect re-runs on every focus; a plain mount-effect is
  // enough here since these tests never leave/re-enter the screen.
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, []),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockSetThemeMode = jest.fn();
const mockSetLanguage = jest.fn();
const mockSetPlaceNameChoice = jest.fn();
let mockPlaceNameChoices: Record<string, string> = {};
let mockThemeMode = 'system';
let mockLanguage: 'en' | 'pt-PT' = 'en';
jest.mock('../../src/theme', () => ({
  useTheme: () => ({
    palette: {
      bg:       '#fff',
      surface:  '#f6f5f1',
      surface2: '#efeeea',
      text:     '#1a1a18',
      muted:    '#8a8a85',
      faint:    '#bdbdb7',
      line:     'rgba(20,20,18,0.08)',
      accent:   '#e8a86a',
    },
    dark:         mockThemeMode === 'dark',
    themeMode:    mockThemeMode,
    setThemeMode: mockSetThemeMode,
    language:    mockLanguage,
    setLanguage: mockSetLanguage,
    placeNameChoices: mockPlaceNameChoices,
    setPlaceNameChoice: mockSetPlaceNameChoice,
  }),
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Stub = (props: any) => React.createElement(View, props);
  return {
    __esModule: true,
    default: Stub,
    Circle: Stub, Path: Stub, Rect: Stub, Line: Stub, Polygon: Stub,
  };
});

jest.mock('../../src/components/AppIcon', () => ({
  BatteryIcon:      () => null,
  BellIcon:         () => null,
  CalendarIcon:     () => null,
  CheckIcon:        () => null,
  ChevronLeftIcon:  () => null,
  ChevronRightIcon: () => null,
  GlobeIcon:        () => null,
  GridIcon:         () => null,
  HomeIcon:         () => null,
  ListCheckIcon:    () => null,
  LogOutIcon:       () => null,
  MoonIcon:         () => null,
  PinIcon:          () => null,
  RefreshIcon:      () => null,
  SunIcon:          () => null,
}));

let mockLocationAllowed = true;
const mockTurnOnLocation = jest.fn();
jest.mock('../../src/services/locationAccess', () => ({
  useLocationAccess: () => ({ allowed: mockLocationAllowed, asking: false }),
  turnOnLocation: () => mockTurnOnLocation(),
}));

const mockLogTap = jest.fn();
jest.mock('../../src/services/analytics', () => ({ logTap: (...args: unknown[]) => mockLogTap(...args) }));

// ─── Imports ──────────────────────────────────────────────────────────────────

import SettingsScreen from '../../src/screens/SettingsScreen';
import AppDialogHost from '../../src/components/AppDialogHost';
import * as dialog from '../../src/services/dialog';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setupDefaultMocks() {
  mockGetLowBatteryPausePref.mockResolvedValue(false);
  mockSetLowBatteryPausePref.mockResolvedValue(undefined);
  mockLogout.mockResolvedValue(undefined);
  mockGetUser.mockResolvedValue(null);
  mockResolvePlaceNameCountry.mockResolvedValue({ countryCode: 'PT', languages: ['en', 'pt'] });
  mockPlaceNameChoices = {};
}

async function renderScreen() {
  const result = render(<SettingsScreen />);
  await act(async () => {}); // flush the getLowBatteryPausePref/getUser promises
  return result;
}

// ─── Rendering ───────────────────────────────────────────────────────────────

describe('SettingsScreen — KAN-113: rendering', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('renders without crashing', async () => {
    await renderScreen();
    expect(screen.getByText('Settings')).toBeTruthy();
  });

  it('renders TASKS section label', async () => {
    await renderScreen();
    expect(screen.getByText('TASKS')).toBeTruthy();
  });

  it('renders APPEARANCE section label', async () => {
    await renderScreen();
    expect(screen.getByText('APPEARANCE')).toBeTruthy();
  });

  it('renders LOCATION & BATTERY section label', async () => {
    await renderScreen();
    expect(screen.getByText('LOCATION & BATTERY')).toBeTruthy();
  });

  it('renders IMPORT TASKS section label', async () => {
    await renderScreen();
    expect(screen.getByText('IMPORT TASKS')).toBeTruthy();
  });

  it('renders ACCOUNT section label', async () => {
    await renderScreen();
    expect(screen.getByText('ACCOUNT')).toBeTruthy();
  });

  it('renders the footer with app version', async () => {
    await renderScreen();
    expect(screen.getByText(/Brush Away · v/)).toBeTruthy();
  });

  // KAN-351 — every place-data source currently reachable from the app must
  // stay credited (Overture Maps and OpenStreetMap) — a licence obligation,
  // not a feature, so it must never be silently dropped by a future copy edit.
  it('renders attribution for every reachable place-data source', async () => {
    await renderScreen();
    // Match the attribution line rather than unrelated settings rows.
    const attribution = screen.getByText(/OpenStreetMap contributors \(ODbL\)/);
    expect(attribution.props.children).toContain('Overture Maps Foundation (CDLA-Permissive 2.0)');
  });

  it('keeps the scroll view keyboard-safe and full-height', async () => {
    const rendered = await renderScreen();
    const scrollView = rendered.UNSAFE_getByType(ScrollView);
    const contentStyle = StyleSheet.flatten(scrollView.props.contentContainerStyle);

    expect(scrollView.props.keyboardShouldPersistTaps).toBe('handled');
    expect(contentStyle.flexGrow).toBe(1);
  });
});

// ─── TASKS section ────────────────────────────────────────────────────────────

describe('SettingsScreen — KAN-113: TASKS section', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('renders Manage Categories row', async () => {
    await renderScreen();
    expect(screen.getByLabelText('Manage Categories')).toBeTruthy();
  });

  it('renders row labels without extra font padding', async () => {
    await renderScreen();
    const style = StyleSheet.flatten(screen.getByText('Manage Categories').props.style);

    expect(style.includeFontPadding).toBe(false);
    expect(style.textAlignVertical).toBe('center');
  });

  it('navigates to Categories when Manage Categories is pressed', async () => {
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Manage Categories'));
    expect(mockNavigate).toHaveBeenCalledWith('Categories');
  });

  it('renders Notification Preferences row', async () => {
    await renderScreen();
    expect(screen.getByLabelText('Notification Preferences')).toBeTruthy();
  });

  it('navigates to NotificationPreferences when pressed', async () => {
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Notification Preferences'));
    expect(mockNavigate).toHaveBeenCalledWith('NotificationPreferences');
  });
});

// ─── APPEARANCE section ───────────────────────────────────────────────────────

describe('SettingsScreen — KAN-113: APPEARANCE section', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); mockThemeMode = 'system'; });

  it('shows the current theme choice under the row (KAN-665)', async () => {
    await renderScreen();
    expect(screen.getByText('Theme')).toBeTruthy();
    expect(screen.getByText('Same as your phone')).toBeTruthy();
  });

  it('saves the theme picked in the sheet', async () => {
    await renderScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Theme' }));
    fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
    expect(mockSetThemeMode).toHaveBeenCalledWith('dark');
    expect(screen.queryByRole('radio', { name: 'Dark' })).toBeNull();
  });
});

// ─── LANGUAGE sheet ───────────────────────────────────────────────────────────

describe('SettingsScreen — KAN-252: language picker sheet', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('wraps language options in a radiogroup', async () => {
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Language'));
    expect(screen.UNSAFE_getByProps({ accessibilityRole: 'radiogroup' })).toBeTruthy();
  });
});

describe('SettingsScreen — KAN-460: place-name language', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('shows source languages for the current country and saves that country only', async () => {
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Place names'));
    fireEvent.press(screen.getByLabelText('English'));
    expect(mockSetPlaceNameChoice).toHaveBeenCalledWith('PT', 'en');
  });

  it('is usable in a single-language country, because the source name is a choice too', async () => {
    // KAN-474: one language still gives two options — the country's own name
    // and the name as the source supplied it. This test previously asserted
    // the control was disabled here, which is what kept a PT user from ever
    // switching.
    mockResolvePlaceNameCountry.mockResolvedValue({ countryCode: 'GB', languages: ['en'] });
    await renderScreen();
    const row = screen.getByLabelText('Place names');
    expect(row.props.accessibilityState.disabled).toBeFalsy();
    fireEvent.press(row);
    fireEvent.press(screen.getByLabelText('As I found it'));
    expect(mockSetPlaceNameChoice).toHaveBeenCalledWith('GB', 'source');
  });

  it('offers the country name and the source name, in that order, for one language', async () => {
    mockResolvePlaceNameCountry.mockResolvedValue({ countryCode: 'PT', languages: ['pt'] });
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Place names'));
    expect(screen.getByLabelText('Country native')).toBeTruthy();
    expect(screen.getByLabelText('As I found it')).toBeTruthy();
    expect(screen.queryByLabelText('Português')).toBeNull();
  });

  it('adds one option per language where a country has two, and still offers the default', async () => {
    mockResolvePlaceNameCountry.mockResolvedValue({ countryCode: 'CA', languages: ['en', 'fr'] });
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Place names'));
    expect(screen.getByLabelText('As I found it')).toBeTruthy();
    expect(screen.getByLabelText('English')).toBeTruthy();
    expect(screen.getByLabelText('Français')).toBeTruthy();
    // Offered here too: it is the default, so without it a user who has
    // chosen nothing would see no option selected.
    expect(screen.getByLabelText('Country native')).toBeTruthy();
  });

  it('marks an option selected even when nothing has been chosen', async () => {
    mockResolvePlaceNameCountry.mockResolvedValue({ countryCode: 'CA', languages: ['en', 'fr'] });
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Place names'));
    const selected = ['Country native', 'As I found it', 'English', 'Français']
      .map(label => screen.getByLabelText(label))
      .filter(option => option.props.accessibilityState?.selected);
    expect(selected).toHaveLength(1);
  });

  it('uses English as the unchangeable fallback without a known country', async () => {
    mockResolvePlaceNameCountry.mockResolvedValue({ countryCode: null, languages: [] });
    await renderScreen();
    const row = screen.getByLabelText('Place names');
    expect(row.props.accessibilityState.disabled).toBe(true);
    expect(screen.getAllByText('English').length).toBeGreaterThan(0);
  });
});

// ─── LOCATION & BATTERY section ───────────────────────────────────────────────

describe('SettingsScreen — KAN-113: LOCATION & BATTERY section', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('renders Pause nearby alerts row', async () => {
    await renderScreen();
    expect(screen.getByText("Save battery when it's low")).toBeTruthy();
  });

  it('fetches low battery pref on mount', async () => {
    await renderScreen();
    expect(mockGetLowBatteryPausePref).toHaveBeenCalledWith('test-uid');
  });

  it('reflects the stored pref value', async () => {
    mockGetLowBatteryPausePref.mockResolvedValue(true);
    await renderScreen();
    const toggle = screen.getByLabelText('Save battery when it\'s low toggle');
    expect(toggle.props.value).toBe(true);
  });

  it('calls setLowBatteryPausePref when toggle is pressed', async () => {
    await renderScreen();
    const toggle = screen.getByLabelText('Save battery when it\'s low toggle');
    await act(async () => {
      fireEvent(toggle, 'valueChange', true);
    });
    expect(mockSetLowBatteryPausePref).toHaveBeenCalledWith('test-uid', true);
  });

  it('renders without crashing when getLowBatteryPausePref rejects on mount', async () => {
    mockGetLowBatteryPausePref.mockRejectedValue(new Error('fetch failed'));
    await renderScreen();
    expect(screen.getByText("Save battery when it's low")).toBeTruthy();
  });

  it('keeps the low battery toggle when the save is refused: the phone is the truth (KAN-582)', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSetLowBatteryPausePref.mockRejectedValue(new Error('write failed'));
    await renderScreen();
    const toggle = screen.getByLabelText('Save battery when it\'s low toggle');
    await act(async () => {
      fireEvent(toggle, 'valueChange', true);
    });
    expect(toggle.props.value).toBe(true);
    expect(warn).toHaveBeenCalledWith('[SettingsScreen] low battery sync failed', expect.any(Error));
    warn.mockRestore();
  });

  it('writes each flip at once, without waiting for the server (KAN-582)', async () => {
    mockSetLowBatteryPausePref.mockImplementation(() => new Promise(() => {}));
    await renderScreen();
    const toggle = () => screen.getByLabelText('Save battery when it\'s low toggle');
    await act(async () => { fireEvent(toggle(), 'valueChange', true); });
    await act(async () => { fireEvent(toggle(), 'valueChange', false); });
    expect(mockSetLowBatteryPausePref.mock.calls).toEqual([['test-uid', true], ['test-uid', false]]);
    expect(toggle().props.value).toBe(false);
  });
});

// ─── LOCATION & BATTERY: Home row (KAN-247) ───────────────────────────────────

describe('SettingsScreen — KAN-247: Home row', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('renders the Home row with an empty sublabel when unset', async () => {
    mockGetUser.mockResolvedValue(null);
    await renderScreen();
    expect(screen.getByLabelText(/^Home\. /)).toBeTruthy();
    expect(screen.getByText(COPY.home.settingsRowEmptySublabel)).toBeTruthy();
  });

  it('shows the stored address as the sublabel once getUser resolves', async () => {
    mockGetUser.mockResolvedValue({ home: { address: '221B Baker Street, London', lat: 51.5, lng: -0.1 } });
    await renderScreen();
    expect(screen.getByText('221B Baker Street, London')).toBeTruthy();
  });

  it('navigates to HomeAddress when the Home row is pressed', async () => {
    await renderScreen();
    fireEvent.press(screen.getByLabelText(/^Home\. /));
    expect(mockNavigate).toHaveBeenCalledWith('HomeAddress');
  });

  it('has Places I know beside Home, saying what is inside, and opens it (KAN-508)', async () => {
    await renderScreen();
    expect(screen.getByText('Places I know')).toBeTruthy();
    expect(screen.getByText('Your home, your favourites and your trips.')).toBeTruthy();
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('Places I know')).toBeGreaterThan(json.indexOf('"Home"'));
    expect(json.indexOf('Places I know')).toBeLessThan(json.indexOf('Save battery'));
    fireEvent.press(screen.getByLabelText('Places I know'));
    expect(mockNavigate).toHaveBeenCalledWith('Places');
    expect(mockLogTap).toHaveBeenCalledWith('places_open', { via: 'settings' });
  });
});

// ─── IMPORT TASKS section ─────────────────────────────────────────────────────

describe('SettingsScreen — KAN-113: IMPORT TASKS section', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('renders at least one import row', async () => {
    await renderScreen();
    // Platform.OS is 'ios' in Jest — Reminders and Calendar
    const rows = screen.queryAllByRole('button');
    expect(rows.length).toBeGreaterThan(0);
  });

  it('renders Google Tasks row on android', async () => {
    const original = require('react-native').Platform.OS;
    Object.defineProperty(require('react-native').Platform, 'OS', { value: 'android', writable: true });
    try {
      await renderScreen();
      expect(screen.getByLabelText('Google Tasks')).toBeTruthy();
    } finally {
      Object.defineProperty(require('react-native').Platform, 'OS', { value: original, writable: true });
    }
  });
});

// ─── COMMUNITY section (KAN-362) ─────────────────────────────────────────────

describe('SettingsScreen — KAN-374: community section moved to Profile', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('no longer shows the community section or the suggest-a-place row', async () => {
    await renderScreen();

    expect(screen.queryByText('COMMUNITY')).toBeNull();
    expect(screen.queryByLabelText('Suggest a missing place')).toBeNull();
  });
});

// ─── ACCOUNT section ──────────────────────────────────────────────────────────

describe('SettingsScreen — KAN-113: ACCOUNT section', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('renders Sign out row', async () => {
    await renderScreen();
    expect(screen.getByLabelText('Sign out')).toBeTruthy();
  });

  it('asks before signing out, and Cancel closes without signing out', async () => {
    render(<><SettingsScreen /><AppDialogHost /></>);
    await act(async () => {});
    fireEvent.press(screen.getByLabelText('Sign out'));
    expect(screen.getByTestId('app-dialog')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Cancel'));

    expect(screen.queryByTestId('app-dialog')).toBeNull();
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it('calls logout when signing out is confirmed, and says so if it fails', async () => {
    const spy = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});
    mockLogout.mockRejectedValueOnce(new Error('offline'));
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Sign out'));
    const confirm = spy.mock.calls[0][0].actions.find(a => a.label === 'Sign out');
    await act(async () => { confirm?.onPress?.(); });
    expect(mockLogout).toHaveBeenCalled();
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ body: 'Failed to sign out. Please try again.' }));
    spy.mockRestore();
  });

  it.each([
    ['en', 'https://brushaway.app/delete-account'],
    ['pt-PT', 'https://brushaway.app/pt/delete-account'],
  ] as const)('opens the account deletion page in the app language (%s)', async (language, url) => {
    mockLanguage = language;
    setCopyLanguage(language);
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await renderScreen();

    fireEvent.press(screen.getByLabelText(`${COPY.settings.deleteAccount}. ${COPY.settings.deleteAccountSublabel}`));

    expect(openURL).toHaveBeenCalledWith(url);
    openURL.mockRestore();
    mockLanguage = 'en';
    setCopyLanguage('en');
  });

  it('says so, with the address, when the account deletion page cannot be opened', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    const spy = jest.spyOn(dialog, 'showDialog').mockImplementation(() => {});
    await renderScreen();

    await act(async () => { fireEvent.press(screen.getByLabelText(`${COPY.settings.deleteAccount}. ${COPY.settings.deleteAccountSublabel}`)); });

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      title: COPY.settings.deleteAccountErrorTitle,
      body: expect.stringContaining('brushaway.app/delete-account'),
    }));
    spy.mockRestore();
    openURL.mockRestore();
  });
});

// ─── Navigation ───────────────────────────────────────────────────────────────

describe('SettingsScreen — KAN-113: navigation', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });

  it('calls goBack when Back button is pressed', async () => {
    await renderScreen();
    fireEvent.press(screen.getByLabelText('Back'));
    expect(mockGoBack).toHaveBeenCalled();
  });
});

describe('SettingsScreen — location is off (KAN-641)', () => {
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });
  afterEach(() => { mockLocationAllowed = true; });

  it('says so, and turns it on', async () => {
    mockLocationAllowed = false;
    render(<SettingsScreen />);
    await act(async () => {});
    fireEvent.press(screen.getByText(COPY.locationRow.title));
    expect(mockTurnOnLocation).toHaveBeenCalledTimes(1);
  });

  it('says nothing while it is on', async () => {
    render(<SettingsScreen />);
    await act(async () => {});
    expect(screen.queryByText(COPY.locationRow.title)).toBeNull();
  });
});

describe('SettingsScreen — an update is needed (KAN-682)', () => {
  const { __resetAppUpdateForTests, noteUpdateNeeded } = require('../../src/services/appUpdate');
  beforeEach(() => { jest.clearAllMocks(); setupDefaultMocks(); });
  afterEach(() => { __resetAppUpdateForTests(); });

  it('says so and opens Google Play, and only then', async () => {
    render(<SettingsScreen />);
    await act(async () => {});
    expect(screen.queryByText(COPY.appUpdate.settingsLabel)).toBeNull();
    act(() => { noteUpdateNeeded(); });
    const openURL = jest.spyOn(require('react-native').Linking, 'openURL').mockResolvedValue(true);
    fireEvent.press(screen.getByText(COPY.appUpdate.settingsLabel));
    expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/play\.google\.com\/.*id=com\.brush$/));
  });
});
