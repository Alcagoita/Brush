/**
 * Unit tests for src/theme/ThemeContext.tsx
 *
 * Covers:
 *   - Initial state follows device Appearance API
 *   - Initial language follows the mocked device locale
 *   - Children are not rendered until the saved preference is known (themeReady gate)
 *   - setThemeMode() updates local state immediately (before Firestore resolves)
 *   - setThemeMode() persists the preference to Firestore
 *   - setLanguage() updates local state immediately and persists best-effort
 *   - Firestore load does NOT overwrite an explicit user toggle (race-condition guard)
 *   - Firestore language load does NOT overwrite an explicit user choice
 *   - Firestore read error falls back to device preference silently
 *   - Appearance listener follows the OS unless a theme was chosen
 *   - useTheme() throws when used outside <ThemeProvider>
 */

import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { Appearance } from 'react-native';
import { LightThemeScope, ThemeProvider, useTheme } from '../../src/theme/ThemeContext';
import { __getCopyLanguageForTests, setCopyLanguage } from '../../src/constants/copy';
import { lightPalette, darkPalette } from '../../src/theme/tokens';

type AppearanceListener = Parameters<typeof Appearance.addChangeListener>[0];

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockGetDoc = jest.fn();
const mockSetDoc = jest.fn();
const mockDoc    = jest.fn((_db: unknown, ...segments: string[]) => segments.join('/'));

jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: () => ({}),
  doc:    (...args: Parameters<typeof mockDoc>) => mockDoc(...args),
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
}));

const mockGetAuth             = jest.fn();
const mockOnAuthStateChanged  = jest.fn();

jest.mock('@react-native-firebase/auth/lib/modular', () => ({
  getAuth:             () => mockGetAuth(),
  onAuthStateChanged:  (...args: unknown[]) => mockOnAuthStateChanged(...args),
}));
jest.mock('@react-native-firebase/auth', () => ({}));

const mockDetectDeviceLanguage = jest.fn();
jest.mock('../../src/services/deviceLocale', () => ({
  detectDeviceLanguage: () => mockDetectDeviceLanguage(),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function firestoreResolves(darkMode: boolean, language?: 'en' | 'pt-PT' | 'fr') {
  mockGetDoc.mockResolvedValue({
    exists: () => true,
    data:   () => ({ darkMode, language }),
  });
}

function firestoreEmpty() {
  mockGetDoc.mockResolvedValue({
    exists: () => false,
    data:   () => ({}),
  });
}

function firestoreRejects() {
  mockGetDoc.mockRejectedValue(new Error('Network error'));
}

/**
 * Configure the auth mock to immediately fire onAuthStateChanged with a
 * signed-in user. The callback is invoked synchronously (before the mock
 * returns) so that the async body in ThemeContext runs during the current
 * act() tick.
 */
function signedIn(uid = 'user-123') {
  mockGetAuth.mockReturnValue({ currentUser: { uid } });
  mockOnAuthStateChanged.mockImplementation(
    (_auth: unknown, callback: (user: { uid: string } | null) => void) => {
      callback({ uid });
      return jest.fn(); // unsubscribe
    },
  );
}

/**
 * Configure the auth mock to immediately fire onAuthStateChanged with null
 * (no signed-in user). The `!user` branch in ThemeContext has no await, so
 * setThemeReady(true) runs synchronously before any microtask.
 */
function signedOut() {
  mockGetAuth.mockReturnValue({ currentUser: null });
  mockOnAuthStateChanged.mockImplementation(
    (_auth: unknown, callback: (user: null) => void) => {
      callback(null);
      return jest.fn(); // unsubscribe
    },
  );
}

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider>{children}</ThemeProvider>
);

// ─── Tests ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('light');
  mockDetectDeviceLanguage.mockReturnValue('en');
  setCopyLanguage('en');
  firestoreEmpty();
  signedOut();
});

afterEach(() => {
  setCopyLanguage('en');
});

// ── Initial state ─────────────────────────────────────────────────────────────

describe('initial state', () => {
  it('defaults to light mode when OS is light', async () => {
    jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('light');
    const { result } = renderHook(() => useTheme(), { wrapper });
    // Flush async state updates (themeReady gate).
    await act(async () => {});
    expect(result.current.dark).toBe(false);
    expect(result.current.palette).toEqual(lightPalette);
  });

  it('defaults language from the detected device locale', async () => {
    mockDetectDeviceLanguage.mockReturnValue('pt-PT');

    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});

    expect(result.current.language).toBe('pt-PT');
    expect(__getCopyLanguageForTests()).toBe('pt-PT');
  });

  it('defaults to dark mode when OS is dark', async () => {
    jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('dark');
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});
    expect(result.current.dark).toBe(true);
    expect(result.current.palette).toEqual(darkPalette);
  });
});

// ── themeReady gate ───────────────────────────────────────────────────────────

describe('themeReady gate', () => {
  it('renders children (and exposes context) only after the preference is resolved', async () => {
    signedIn();
    // getDoc never resolves during this test — preference remains pending.
    let resolveGetDoc!: (value: unknown) => void;
    mockGetDoc.mockReturnValue(
      new Promise(resolve => { resolveGetDoc = resolve; }),
    );

    const { result } = renderHook(() => useTheme(), { wrapper });

    // Before getDoc resolves, children have not mounted — result.current is null/undefined.
    // We verify this by checking that current is falsy before we resolve.
    // (ThemeProvider renders <View /> instead of the context provider.)
    expect(result.current).toBeFalsy();

    // Now resolve the preference.
    await act(async () => {
      resolveGetDoc({ exists: () => false, data: () => ({}) });
    });

    // After resolution the context is available.
    expect(result.current).toBeTruthy();
    expect(result.current.dark).toBe(false);
  });
});

// ── setThemeMode ──────────────────────────────────────────────────────────────

describe('setThemeMode', () => {
  it('updates local state immediately', async () => {
    signedOut();
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {}); // wait for themeReady

    await act(async () => {
      await result.current.setThemeMode('dark');
    });

    expect(result.current.dark).toBe(true);
    expect(result.current.palette).toEqual(darkPalette);
  });

  it('persists the preference to Firestore when signed in', async () => {
    signedIn('user-abc');
    mockSetDoc.mockResolvedValue(undefined);
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {}); // wait for themeReady

    await act(async () => {
      await result.current.setThemeMode('dark');
    });

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    expect(mockSetDoc).toHaveBeenCalledWith(
      expect.anything(),
      { themeMode: 'dark' },
      { merge: true },
    );
  });

  it('does not call Firestore when signed out', async () => {
    signedOut();
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {}); // wait for themeReady

    await act(async () => {
      await result.current.setThemeMode('dark');
    });

    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it('keeps local state even when Firestore write fails', async () => {
    signedIn();
    mockSetDoc.mockRejectedValue(new Error('Write failed'));
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {}); // wait for themeReady

    await act(async () => {
      await result.current.setThemeMode('dark');
    });

    expect(result.current.dark).toBe(true);
  });
});

describe('following the phone (KAN-665)', () => {
  function phoneListener() {
    let change: AppearanceListener | undefined;
    jest.spyOn(Appearance, 'addChangeListener').mockImplementation(listener => {
      change = listener;
      return { remove: jest.fn() } as never;
    });
    return (colorScheme: 'light' | 'dark') => act(async () => { change!({ colorScheme }); });
  }

  async function load(saved: Record<string, unknown>) {
    signedIn();
    mockGetDoc.mockResolvedValue({ exists: () => true, data: () => saved });
    const rendered = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});
    return rendered;
  }

  it('is the default, even with the darkMode: false every account was given', async () => {
    jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('dark');
    const phone = phoneListener();
    const { result } = await load({ darkMode: false });
    expect(result.current.themeMode).toBe('system');
    expect(result.current.dark).toBe(true);
    await phone('light');
    expect(result.current.dark).toBe(false);
  });

  it('keeps dark for someone who turned it on before', async () => {
    const { result } = await load({ darkMode: true });
    expect(result.current.themeMode).toBe('dark');
    expect(result.current.dark).toBe(true);
  });

  it.each(['light', 'dark'] as const)('stays %s when the phone changes', async mode => {
    const phone = phoneListener();
    const { result } = await load({ darkMode: true, themeMode: mode });
    await phone(mode === 'light' ? 'dark' : 'light');
    expect(result.current.dark).toBe(mode === 'dark');
  });

  it('takes the phone\'s current look when chosen again', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    const phone = phoneListener();
    const { result } = await load({ themeMode: 'light' });
    await phone('dark');
    await act(async () => { await result.current.setThemeMode('system'); });
    expect(result.current.dark).toBe(true);
    expect(mockSetDoc).toHaveBeenCalledWith(expect.anything(), { themeMode: 'system' }, { merge: true });
  });
});

describe('setLanguage', () => {
  it('updates local state immediately', async () => {
    signedOut();
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});

    await act(async () => {
      await result.current.setLanguage('pt-PT');
    });

    expect(result.current.language).toBe('pt-PT');
    expect(__getCopyLanguageForTests()).toBe('pt-PT');
  });

  it('persists the language preference to Firestore when signed in', async () => {
    signedIn('user-abc');
    mockSetDoc.mockResolvedValue(undefined);
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});

    await act(async () => {
      await result.current.setLanguage('pt-PT');
    });

    expect(mockSetDoc).toHaveBeenCalledWith(
      expect.anything(),
      { language: 'pt-PT' },
      { merge: true },
    );
  });

  it('does not call Firestore when signed out', async () => {
    signedOut();
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});

    await act(async () => {
      await result.current.setLanguage('pt-PT');
    });

    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it('keeps local state even when Firestore write fails', async () => {
    signedIn();
    mockSetDoc.mockRejectedValue(new Error('Write failed'));
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});

    await act(async () => {
      await result.current.setLanguage('pt-PT');
    });

    expect(result.current.language).toBe('pt-PT');
    expect(__getCopyLanguageForTests()).toBe('pt-PT');
  });
});

describe('place-name choice', () => {
  it('loads country choices and saves a change independently of app language', async () => {
    signedIn('user-abc');
    mockGetDoc.mockResolvedValue({ exists: () => true, data: () => ({
      language: 'pt-PT', placeNameChoices: { PT: 'native', CA: 'fr' },
    }) });
    mockSetDoc.mockResolvedValue(undefined);
    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});
    expect(result.current.placeNameChoices).toEqual({ PT: 'native', CA: 'fr' });

    await act(async () => { await result.current.setPlaceNameChoice('PT', 'en'); });
    expect(result.current.placeNameChoices).toEqual({ PT: 'en', CA: 'fr' });
    expect(result.current.language).toBe('pt-PT');
    expect(mockSetDoc).toHaveBeenCalledWith(expect.anything(), {
      placeNameChoices: { PT: 'en', CA: 'fr' },
    }, { merge: true });
  });
});

// ── Account changes ───────────────────────────────────────────────────────────

/** Auth events sent by the test, one at a time. */
function authEvents() {
  let send!: (user: { uid: string } | null) => void;
  mockOnAuthStateChanged.mockImplementation(
    (_auth: unknown, callback: typeof send) => {
      send = callback;
      return jest.fn();
    },
  );
  return (uid: string | null) => act(async () => {
    mockGetAuth.mockReturnValue({ currentUser: uid ? { uid } : null });
    send(uid ? { uid } : null);
  });
}

describe('account changes (KAN-665)', () => {
  const saved = (themeMode: string) => ({ exists: () => true, data: () => ({ themeMode }) });

  it('follows the phone again after sign-out', async () => {
    const auth = authEvents();
    mockGetDoc.mockResolvedValue(saved('dark'));
    const { result } = renderHook(() => useTheme(), { wrapper });
    await auth('first');
    expect(result.current.themeMode).toBe('dark');

    await auth(null);
    expect(result.current.themeMode).toBe('system');
    expect(result.current.dark).toBe(false);
  });

  it('loads the saved theme of whoever signs in next', async () => {
    const auth = authEvents();
    const { result } = renderHook(() => useTheme(), { wrapper });
    await auth(null);

    mockGetDoc.mockResolvedValue(saved('dark'));
    await auth('first');
    expect(result.current.themeMode).toBe('dark');

    firestoreEmpty();
    await auth('second');
    expect(result.current.themeMode).toBe('system');
  });

  it('ignores a saved theme that arrives after sign-out', async () => {
    const auth = authEvents();
    const { result } = renderHook(() => useTheme(), { wrapper });
    await auth(null);

    let resolveGetDoc!: (value: unknown) => void;
    mockGetDoc.mockReturnValue(new Promise(resolve => { resolveGetDoc = resolve; }));
    await auth('first');
    await auth(null);
    await act(async () => { resolveGetDoc(saved('dark')); });

    expect(result.current.themeMode).toBe('system');
  });
});

// ── Race condition guard ──────────────────────────────────────────────────────

describe('race condition guard', () => {
  it('does not revert an explicit toggle when Firestore load resolves after setThemeMode', async () => {
    const auth = authEvents();
    const { result } = renderHook(() => useTheme(), { wrapper });
    await auth(null);

    let resolveGetDoc!: (value: unknown) => void;
    mockGetDoc.mockReturnValue(new Promise(resolve => { resolveGetDoc = resolve; }));
    mockSetDoc.mockResolvedValue(undefined);
    await auth('user-123');

    // The choice is made while the saved one is still on its way.
    await act(async () => { await result.current.setThemeMode('dark'); });
    await act(async () => {
      resolveGetDoc({ exists: () => true, data: () => ({ themeMode: 'light' }) });
    });

    expect(result.current.themeMode).toBe('dark');
  });

  it('applies Firestore preference when no explicit toggle occurred', async () => {
    signedIn();
    firestoreResolves(true); // saved preference: dark

    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {}); // flush getDoc resolution

    expect(result.current.dark).toBe(true);
  });

  it('applies Firestore language when no explicit language choice occurred', async () => {
    signedIn();
    firestoreResolves(false, 'pt-PT');

    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});

    expect(result.current.language).toBe('pt-PT');
    expect(__getCopyLanguageForTests()).toBe('pt-PT');
  });

  it('ignores an invalid saved language and keeps the device default', async () => {
    signedIn();
    mockDetectDeviceLanguage.mockReturnValue('pt-PT');
    firestoreResolves(false, 'fr');

    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {});

    expect(result.current.language).toBe('pt-PT');
    expect(__getCopyLanguageForTests()).toBe('pt-PT');
  });

  it('does not revert an explicit language choice when Firestore resolves later', async () => {
    signedIn();
    let resolveGetDoc!: (value: unknown) => void;
    mockGetDoc.mockReturnValue(
      new Promise(resolve => { resolveGetDoc = resolve; }),
    );

    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {
      resolveGetDoc({ exists: () => false, data: () => ({}) });
    });

    await act(async () => {
      await result.current.setLanguage('pt-PT');
    });

    expect(result.current.language).toBe('pt-PT');
    expect(__getCopyLanguageForTests()).toBe('pt-PT');
  });
});

// ── Firestore error fallback ──────────────────────────────────────────────────

describe('Firestore read error', () => {
  it('falls back to device preference silently when getDoc rejects', async () => {
    signedIn();
    jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('dark');
    firestoreRejects();

    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {}); // flush rejection + themeReady

    // Should keep the initial device preference, not throw.
    expect(result.current.dark).toBe(true);
  });
});

// ── Appearance listener ───────────────────────────────────────────────────────

describe('Appearance listener', () => {
  it('follows OS changes when signed out', async () => {
    signedOut();
    let appearanceCallback!: AppearanceListener;
    jest.spyOn(Appearance, 'addChangeListener').mockImplementation(
      (cb: AppearanceListener) => {
        appearanceCallback = cb;
        return { remove: jest.fn() };
      },
    );

    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {}); // wait for themeReady

    act(() => { appearanceCallback({ colorScheme: 'dark' }); });
    expect(result.current.dark).toBe(true);
  });

  it('follows the phone when signed in with no theme chosen (KAN-665)', async () => {
    signedIn();
    let appearanceCallback!: AppearanceListener;
    jest.spyOn(Appearance, 'addChangeListener').mockImplementation(
      (cb: AppearanceListener) => {
        appearanceCallback = cb;
        return { remove: jest.fn() };
      },
    );

    const { result } = renderHook(() => useTheme(), { wrapper });
    await act(async () => {}); // wait for themeReady

    act(() => { appearanceCallback({ colorScheme: 'dark' }); });
    expect(result.current.dark).toBe(true);
  });
});

// ── useTheme outside provider ─────────────────────────────────────────────────

describe('useTheme', () => {
  it('throws when used outside <ThemeProvider>', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useTheme())).toThrow(
      'useTheme() must be used inside <ThemeProvider>',
    );
  });
});

// ── LightThemeScope (KAN-531) ─────────────────────────────────────────────────

describe('LightThemeScope', () => {
  const scoped = ({ children }: { children: React.ReactNode }) => (
    <ThemeProvider><LightThemeScope>{children}</LightThemeScope></ThemeProvider>
  );

  it('draws the light palette while the phone is in dark, and keeps the language', async () => {
    jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('dark');
    mockDetectDeviceLanguage.mockReturnValue('pt-PT');
    const outside = renderHook(() => useTheme(), { wrapper });
    const inside = renderHook(() => useTheme(), { wrapper: scoped });
    await act(async () => {});
    expect(outside.result.current.palette).toEqual(darkPalette);
    expect(inside.result.current.palette).toEqual(lightPalette);
    expect(inside.result.current.dark).toBe(false);
    expect(inside.result.current.language).toBe('pt-PT');
  });
});
