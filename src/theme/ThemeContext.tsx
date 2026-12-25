/**
 * ThemeContext.tsx — Light / dark mode + language provider.
 *
 * Priority chain (highest → lowest), identical for both preferences:
 *   1. User's explicit preference stored in Firestore (/users/{uid}.themeMode / .language)
 *   2. Device OS default (Appearance API for theme, system locale for language)
 *
 * KAN-665: the theme is 'system' (the default), 'light' or 'dark'. `darkMode`
 * was written as false for every account, so only `true` counts as a choice
 * made before this one.
 *
 * Language joined this provider (KAN-252) rather than getting its own context
 * because it reads/writes the exact same user doc, with the exact same
 * race-guard + cold-start-flash concerns as dark mode — duplicating a second
 * onAuthStateChanged/getDoc listener pair for one extra field would just be
 * two copies of the same bug surface.
 *
 * Usage:
 *   const { palette, dark, themeMode, setThemeMode, language, setLanguage } = useTheme();
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Appearance, ColorSchemeName, View } from 'react-native';
import { getFirestore, doc, getDoc, setDoc } from '@react-native-firebase/firestore';
import { getAuth, onAuthStateChanged } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { darkPalette, lightPalette, Palette } from './tokens';
import { setCopyLanguage, type SupportedLanguage } from '../constants/copy';
import { detectDeviceLanguage } from '../services/deviceLocale';
import type { ThemeMode } from '../types';
import { setPlaceNameChoices, type PlaceNameChoices } from '../services/poiName';
import { reportHandledError } from '../services/crashlytics';

// ─── Context shape ────────────────────────────────────────────────────────────

interface ThemeContextValue {
  /** Current resolved palette (light or dark). */
  palette: Palette;
  /** Whether dark mode is active. */
  dark: boolean;
  /** What the user chose; 'system' follows the phone. */
  themeMode: ThemeMode;
  /** Change the theme choice and persist it to Firestore. */
  setThemeMode: (value: ThemeMode) => Promise<void>;
  /** Current resolved UI language (KAN-252). */
  language: SupportedLanguage;
  /** Change the UI language and persist the preference to Firestore. */
  setLanguage: (value: SupportedLanguage) => Promise<void>;
  placeNameChoices: PlaceNameChoices;
  setPlaceNameChoice: (countryCode: string, choice: string) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// ─── Helper ───────────────────────────────────────────────────────────────────

function deviceIsDark(): boolean {
  return Appearance.getColorScheme() === 'dark';
}

function savedThemeMode(data: { themeMode?: unknown; darkMode?: unknown } | undefined): ThemeMode {
  const mode = data?.themeMode;
  if (mode === 'system' || mode === 'light' || mode === 'dark') { return mode; }
  return data?.darkMode === true ? 'dark' : 'system';
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Follow the phone until the saved choice says otherwise; it is read before
  // children are rendered (see themeReady below).
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [deviceDark, setDeviceDark] = useState<boolean>(deviceIsDark);
  const dark = themeMode === 'system' ? deviceDark : themeMode === 'dark';

  // Same device-default-then-Firestore-override shape as the theme above.
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    const initial = detectDeviceLanguage();
    // Set synchronously so the very first render (behind the themeReady
    // backdrop below) already reads COPY in the right language — no flash.
    setCopyLanguage(initial);
    return initial;
  });
  const [placeNameChoices, setPlaceNameChoicesState] = useState<PlaceNameChoices>({});

  /**
   * Guards against a race condition where the Firestore load completes AFTER
   * the user has already explicitly toggled the theme. Without this flag the
   * async getDoc could revert a user-initiated change.
   *
   * Timeline without guard:
   *   t=0  mount → start loading Firestore pref (saved: light)
   *   t=1  user picks dark → setThemeMode('dark') → state = dark
   *   t=2  getDoc resolves → state reverts to light  ← bug
   *
   * With guard: t=2 getDoc sees userHasExplicitlySet=true and no-ops.
   */
  const userHasExplicitlySet = useRef(false);
  /** Same race guard as above, tracked separately since toggling theme and
   *  toggling language are independent user actions. */
  const languageHasExplicitlySet = useRef(false);

  /**
   * Set to true once we have resolved the user's saved preference (or
   * determined there is none). Children are not rendered until this is true,
   * which prevents the light→dark colour flash on cold start (and, since
   * KAN-252, a language flash too).
   *
   * With Firestore offline persistence, the getDoc resolves from the
   * on-device cache in < 50 ms, so the gate is imperceptible.
   */
  const [themeReady, setThemeReady] = useState(false);

  // ── Load saved preference from Firestore ──────────────────────────────────
  //
  // Uses onAuthStateChanged instead of reading currentUser synchronously.
  // Firebase Auth rehydrates from the device keychain asynchronously; there is
  // a brief window at cold start where currentUser is null even for a signed-in
  // user. onAuthStateChanged fires as soon as auth state is known (still fast —
  // it reads from the local cache) and guarantees we never miss the uid.
  useEffect(() => {
    // The account whose choices are loaded or loading; undefined until the
    // first auth event. Every change of account starts over (KAN-665).
    let activeUid: string | null | undefined;

    const unsubscribeAuth = onAuthStateChanged(getAuth(), async user => {
      const uid = user?.uid ?? null;
      if (uid === activeUid) { return; }
      activeUid = uid;
      // The last account's choices do not carry over. Signed out, the theme
      // follows the phone.
      userHasExplicitlySet.current = false;
      languageHasExplicitlySet.current = false;
      setThemeModeState('system');
      setPlaceNameChoicesState({});
      setPlaceNameChoices({});

      if (!user) {
        // No signed-in user → no Firestore preference → device defaults are fine.
        setThemeReady(true);
        return;
      }

      try {
        const snapshot = await getDoc(doc(getFirestore(), 'users', user.uid));
        // A late answer for an account that is no longer the one signed in.
        if (user.uid !== activeUid) { return; }
        if (snapshot.exists()) {
          const data = snapshot.data();
          // If the user toggled before the load finished, respect their choice.
          if (!userHasExplicitlySet.current) {
            setThemeModeState(savedThemeMode(data));
          }
          if (!languageHasExplicitlySet.current && (data?.language === 'en' || data?.language === 'pt-PT')) {
            setLanguageState(data.language);
            setCopyLanguage(data.language);
          }
          if (data?.placeNameChoices && typeof data.placeNameChoices === 'object') {
            const saved = Object.fromEntries(Object.entries(data.placeNameChoices)
              .filter(([country, choice]) => /^[A-Z]{2}$/.test(country) && typeof choice === 'string')) as PlaceNameChoices;
            setPlaceNameChoicesState(saved);
            setPlaceNameChoices(saved);
          }
        }
      } catch {
        // Non-critical — fall back to device preference silently.
      } finally {
        setThemeReady(true);
      }
    });

    return unsubscribeAuth;
  }, []);

  // ── Keep in sync with OS-level changes (e.g. auto dark mode at sunset) ──
  // Always recorded; it only shows while the choice is 'system'.
  useEffect(() => {
    const listener = Appearance.addChangeListener(
      ({ colorScheme }: { colorScheme: ColorSchemeName }) => {
        setDeviceDark(colorScheme === 'dark');
      },
    );
    return () => listener.remove();
  }, []);

  // ── Persist preference ──
  const setThemeMode = useCallback(async (value: ThemeMode) => {
    userHasExplicitlySet.current = true;
    setThemeModeState(value);
    const uid = getAuth().currentUser?.uid;
    if (!uid) return;
    try {
      await setDoc(
        doc(getFirestore(), 'users', uid),
        { themeMode: value },
        { merge: true },
      );
    } catch (err) {
      reportHandledError('[ThemeContext] save failed', err);
      // Preference update is best-effort; local state already applied.
    }
  }, []);

  const setLanguage = useCallback(async (value: SupportedLanguage) => {
    languageHasExplicitlySet.current = true;
    setLanguageState(value);
    setCopyLanguage(value);
    const uid = getAuth().currentUser?.uid;
    if (!uid) return;
    try {
      await setDoc(
        doc(getFirestore(), 'users', uid),
        { language: value },
        { merge: true },
      );
    } catch (err) {
      reportHandledError('[ThemeContext] save failed', err);
      // Preference update is best-effort; local state already applied.
    }
  }, []);

  const setPlaceNameChoice = useCallback(async (countryCode: string, choice: string) => {
    if (!/^[A-Z]{2}$/.test(countryCode)) return;
    const next = { ...placeNameChoices, [countryCode]: choice };
    setPlaceNameChoicesState(next);
    setPlaceNameChoices(next);
    const uid = getAuth().currentUser?.uid;
    if (!uid) return;
    try {
      await setDoc(doc(getFirestore(), 'users', uid), { placeNameChoices: next }, { merge: true });
    } catch {
      // The in-memory choice still applies; Firestore retries its offline write.
    }
  }, [placeNameChoices]);

  const palette: Palette = dark ? darkPalette : lightPalette;

  const value = useMemo<ThemeContextValue>(
    () => ({ palette, dark, themeMode, setThemeMode, language, setLanguage, placeNameChoices, setPlaceNameChoice }),
    [palette, dark, themeMode, setThemeMode, language, setLanguage, placeNameChoices, setPlaceNameChoice],
  );

  // Block the first paint until the saved preference is known.
  // Renders a solid backdrop in the OS-inferred background colour so the
  // screen is never white — just invisible for the ~50 ms the cache read takes.
  if (!themeReady) {
    return <View style={{ flex: 1, backgroundColor: palette.bg }} />;
  }

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

// ─── Light scope (KAN-531) ────────────────────────────────────────────────────

/**
 * Everything inside draws with the light palette, whatever the phone is set
 * to. For the picture of a day that leaves the app: it looks the same
 * everywhere. Language stays the user's.
 */
export function LightThemeScope({ children }: { children: React.ReactNode }) {
  const ctx = useContext(ThemeContext);
  const value = useMemo<ThemeContextValue | null>(
    () => (ctx ? { ...ctx, palette: lightPalette, dark: false } : null),
    [ctx],
  );
  if (!value) { throw new Error('LightThemeScope must be used inside <ThemeProvider>'); }
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Returns the current theme palette, language, and their setters.
 * Must be used inside <ThemeProvider>.
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme() must be used inside <ThemeProvider>');
  }
  return ctx;
}
