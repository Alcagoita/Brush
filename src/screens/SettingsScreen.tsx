/**
 * SettingsScreen — KAN-113
 *
 * Sections:
 *   Tasks            — Categories, Notifications (dynamic count)
 *   Appearance       — Dark theme toggle
 *   Location & battery — Save battery when it's low toggle
 *   Import tasks     — per-platform import sources (tap-to-import, inline state)
 *   Account          — Sign out (danger), the account deletion page (KAN-653)
 *   About Brush Away — Feedback (KAN-698)
 *
 * Footer: "Brush Away · v{APP_VERSION}" (faint, 12px)
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';
import {
  getLowBatteryPausePref,
  setLowBatteryPausePref,
  setWifiOnlyDownloadsPref,
  getUser,
} from '../services/firestore';
import { setBatterySaverEnabled } from '../services/battery';
import { logout } from '../services/auth';
import { logTap } from '../services/analytics';
import { APP_VERSION } from '../services/appUpdate';
import { turnOnLocation, useLocationAccess } from '../services/locationAccess';
import {
  BatteryIcon,
  BellIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  GlobeIcon,
  GridIcon,
  HomeIcon,
  ListCheckIcon,
  LogOutIcon,
  MessageIcon,
  MoonIcon,
  PinIcon,
  SunIcon,
} from '../components/AppIcon';
import { RootStackParamList } from '../navigation/AppNavigator';
import { ImportResult } from '../types';
import { COPY, type SupportedLanguage } from '../constants/copy';
import { connectionMessage } from '../services/connection';
import { useToastStore } from '../store/toastStore';
import { showDialog } from '../services/dialog';
import { setWifiOnlyDownloads } from '../services/habitatCache';
import { resolvePlaceNameCountry } from '../services/placeNameCountry';
import { NATIVE_CHOICE, SOURCE_CHOICE, defaultPlaceNameChoice, placeNameOptions } from '../services/poiName';
import type { ThemeMode } from '../types';
import { reportHandledError } from '../services/crashlytics';


type Nav = NativeStackNavigationProp<RootStackParamList>;
type ImportConnector = (uid: string) => Promise<ImportResult>;

const FEEDBACK_ADDRESS = 'support@brushaway.app';

interface ImportSource {
  key:       ImportSourceKey;
  Icon:      React.FC<{ color: string; size?: number }>;
  connector: ImportConnector;
}

type ImportSourceKey = 'google_tasks' | 'google_calendar' | 'eventkit_reminders' | 'eventkit_calendar';

type ImportStatus =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'success'; result: ImportResult }
  | { kind: 'error'; message: string };


// ─── Import row ───────────────────────────────────────────────────────────────

interface ImportRowProps {
  source: ImportSource;
  /** Looked up live at render time (KAN-252 review) — never bundled into the
   *  ref-cached `source` object, which is only computed once on first mount
   *  and would otherwise freeze this label in whatever language was active
   *  at that point. */
  label:  string;
  uid:    string;
  isLast: boolean;
}

function ImportRow({ source, label, uid, isLast }: ImportRowProps) {
  const { palette } = useTheme();
  const [status, setStatus] = useState<ImportStatus>({ kind: 'idle' });

  const handlePress = useCallback(async () => {
    if (status.kind === 'loading') { return; }
    setStatus({ kind: 'loading' });
    try {
      const result = await source.connector(uid);
      setStatus({ kind: 'success', result });
      logTap('calendar_import', { source: source.key });
    } catch (err) {
      // KAN-584: the row has room only for "retry"; the reason goes in a toast.
      const offline = connectionMessage(err);
      if (offline) { useToastStore.getState().showToast(offline); }
      setStatus({ kind: 'error', message: offline ?? COPY.settings.importErrorMessage });
    }
  }, [status.kind, source, uid]);

  const isLoading = status.kind === 'loading';
  const { Icon } = source;

  let trailing: React.ReactNode;
  if (isLoading) {
    trailing = (
      <ActivityIndicator
        size="small"
        color={palette.muted}
        accessibilityLabel={COPY.settings.importInProgressA11y}
      />
    );
  } else if (status.kind === 'success') {
    trailing = (
      <Text style={[s.trailingText, { color: palette.muted }]}>
        {COPY.settings.importedCount(status.result.imported)}
      </Text>
    );
  } else if (status.kind === 'error') {
    trailing = (
      <Text style={[s.trailingText, { color: palette.accent }]}>
        {COPY.settings.importFailedRetry}
      </Text>
    );
  } else {
    trailing = <ChevronRightIcon color={palette.faint} size={16} />;
  }

  return (
    <>
      <Pressable
        style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
        onPress={handlePress}
        disabled={isLoading}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ busy: isLoading }}>
        <View style={[s.iconTile, { backgroundColor: palette.surface2 }]}>
          <Icon color={palette.muted} size={19} />
        </View>
        <Text style={[s.rowLabel, s.rowLabelStandalone, { color: palette.text }]}>{label}</Text>
        <View style={s.trailingSlot}>{trailing}</View>
      </Pressable>
      {!isLast && <View style={[s.divider, { backgroundColor: palette.line }]} />}
    </>
  );
}

// ─── Generic settings row ─────────────────────────────────────────────────────

interface SettingsRowProps {
  Icon:     React.FC<{ color: string; size?: number }>;
  label:    string;
  /** Optional secondary line of text below the label. */
  sublabel?: string;
  onPress?: () => void;
  trailing?: React.ReactNode;
  danger?:  boolean;
  isLast?:  boolean;
  accessibilityLabel?: string;
  disabled?: boolean;
}

function SettingsRow({
  Icon,
  label,
  sublabel,
  onPress,
  trailing,
  danger = false,
  isLast = false,
  accessibilityLabel,
  disabled = false,
}: SettingsRowProps) {
  const { palette } = useTheme();
  const textColor = danger ? palette.accent : palette.text;

  return (
    <>
      <Pressable
        style={({ pressed }) => [s.row, disabled && { opacity: 0.45 }, pressed && onPress && !disabled && { opacity: 0.6 }]}
        onPress={disabled ? undefined : onPress}
        accessibilityRole={onPress ? 'button' : 'none'}
        accessibilityState={{ disabled }}
        accessibilityLabel={accessibilityLabel ?? label}>
        <View style={[s.iconTile, { backgroundColor: palette.surface2 }]}>
          <Icon color={danger ? palette.accent : palette.muted} size={19} />
        </View>
        <View style={s.rowLabelGroup}>
          <Text style={[s.rowLabel, { color: textColor }]}>{label}</Text>
          {sublabel ? (
            <Text style={[s.rowSublabel, { color: palette.muted }]} numberOfLines={2}>
              {sublabel}
            </Text>
          ) : null}
        </View>
        <View style={s.trailingSlot}>
          {trailing !== undefined
            ? trailing
            : onPress && <ChevronRightIcon color={palette.faint} size={16} />}
        </View>
      </Pressable>
      {!isLast && <View style={[s.divider, { backgroundColor: palette.line }]} />}
    </>
  );
}

// ─── Section ──────────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { palette } = useTheme();
  return (
    <View style={s.sectionWrapper}>
      <Text style={[s.sectionLabel, { color: palette.muted }]}>{title}</Text>
      <View style={[s.card, { backgroundColor: palette.surface }]}>{children}</View>
    </View>
  );
}

/** Reads COPY live at call time (not module load) since COPY's active
 *  language can change at runtime — see constants/copy.ts. */
function languageLabel(lang: SupportedLanguage): string {
  return lang === 'pt-PT' ? COPY.settings.languagePortuguese : COPY.settings.languageEnglish;
}

// ─── Choice sheet (language, theme) ───────────────────────────────────────────
//
// A native system alert has OS chrome that never matches the app's own theme
// (radius, palette, typography) — this is a themed bottom sheet instead,
// styled the same way as the rest of Settings (card + row + divider).

interface ChoiceSheetProps<T extends string> {
  visible:  boolean;
  title:    string;
  options:  readonly T[];
  labelFor: (option: T) => string;
  current:  T;
  onSelect: (option: T) => void;
  onClose:  () => void;
}

const LANGUAGE_OPTIONS: readonly SupportedLanguage[] = ['en', 'pt-PT'];
const THEME_OPTIONS: readonly ThemeMode[] = ['system', 'light', 'dark'];

/** Reads COPY live, as languageLabel does. */
function themeLabel(mode: ThemeMode): string {
  if (mode === 'system') { return COPY.settings.themeSystem; }
  return mode === 'light' ? COPY.settings.themeLight : COPY.settings.themeDark;
}

function ChoiceSheet<T extends string>({ visible, title, options, labelFor, current, onSelect, onClose }: ChoiceSheetProps<T>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={COPY.settings.languageCancel}
      />
      <View style={[s.sheetWrap, { paddingBottom: insets.bottom + 12 }]}>
        <View style={[s.sheetCard, { backgroundColor: palette.surface }]}>
          <Text style={[s.sheetTitle, { color: palette.muted }]}>{title}</Text>
          <View accessibilityRole="radiogroup">
            {options.map((option, idx) => {
              const selected = option === current;
              return (
                <React.Fragment key={option}>
                  <Pressable
                    style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
                    onPress={() => onSelect(option)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={labelFor(option)}>
                    <Text style={[s.rowLabel, { color: palette.text, flex: 1 }]}>
                      {labelFor(option)}
                    </Text>
                    {selected && <CheckIcon color={palette.accent} size={18} />}
                  </Pressable>
                  {idx < options.length - 1 && (
                    <View style={[s.divider, { backgroundColor: palette.line, marginLeft: 16 }]} />
                  )}
                </React.Fragment>
              );
            })}
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [s.sheetCancel, { backgroundColor: palette.surface }, pressed && { opacity: 0.6 }]}
          onPress={onClose}>
          <Text style={[s.sheetCancelLabel, { color: palette.text }]}>
            {COPY.settings.languageCancel}
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}

function placeLanguageLabel(code: string): string {
  if (code === NATIVE_CHOICE) return COPY.settings.placeNamesNative;
  if (code === SOURCE_CHOICE) return COPY.settings.placeNamesSource;
  const staticLabels: Record<string, string> = {
    en: 'English', pt: 'Português', es: 'Español', fr: 'Français',
    de: 'Deutsch', it: 'Italiano', nl: 'Nederlands', ca: 'Català',
  };
  const lower = code.toLowerCase();
  const primary = lower.split('-')[0];
  if (staticLabels[lower]) return staticLabels[lower];
  if (staticLabels[primary]) return staticLabels[primary];
  try {
    const DisplayNames = Intl.DisplayNames;
    if (typeof DisplayNames === 'function') {
      const displayNames = new DisplayNames([code], { type: 'language' });
      const full = displayNames.of(code);
      if (full) return full;
      if (primary !== lower) {
        const primaryName = new DisplayNames([primary], { type: 'language' }).of(primary);
        if (primaryName) return primaryName;
      }
    }
  } catch { /* Hermes may not implement DisplayNames or a particular tag. */ }
  return code.toUpperCase();
}

function PlaceNamePickerSheet({ visible, current, languages, onSelect, onClose }: {
  visible: boolean; current: string; languages: string[];
  onSelect: (code: string) => void; onClose: () => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  // `placeNameOptions` decides the shape: one language gives the country's
  // name or the source's, two or more give the source and one per language.
  const options = placeNameOptions(languages);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }]}
        onPress={onClose} accessibilityRole="button" accessibilityLabel={COPY.settings.languageCancel} />
      <View style={[s.sheetWrap, { paddingBottom: insets.bottom + 12 }]}>
        <View style={[s.sheetCard, { backgroundColor: palette.surface }]}>
          <Text style={[s.sheetTitle, { color: palette.muted }]}>{COPY.settings.placeNamesSheetTitle}</Text>
          <ScrollView style={{ maxHeight: 360 }} accessibilityRole="radiogroup">
            {options.map((code, index) => (
              <React.Fragment key={code}>
                <Pressable style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
                  onPress={() => onSelect(code)} accessibilityRole="radio"
                  accessibilityState={{ selected: code === current }} accessibilityLabel={placeLanguageLabel(code)}>
                  <Text style={[s.rowLabel, { color: palette.text, flex: 1 }]}>{placeLanguageLabel(code)}</Text>
                  {code === current && <CheckIcon color={palette.accent} size={18} />}
                </Pressable>
                {index < options.length - 1 && <View style={[s.divider, { backgroundColor: palette.line, marginLeft: 16 }]} />}
              </React.Fragment>
            ))}
          </ScrollView>
        </View>
        <Pressable style={({ pressed }) => [s.sheetCancel, { backgroundColor: palette.surface }, pressed && { opacity: 0.6 }]}
          onPress={onClose}>
          <Text style={[s.sheetCancelLabel, { color: palette.text }]}>{COPY.settings.languageCancel}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const { palette, dark, themeMode, setThemeMode, language, setLanguage, placeNameChoices, setPlaceNameChoice } = useTheme();
  const navigation = useNavigation<Nav>();
  const insets     = useSafeAreaInsets();

  const uid = getAuth().currentUser?.uid ?? '';

  const locationOff = useLocationAccess().allowed === false;
  const [lowBatteryPause, setLowBatteryPause] = useState(false);
  const [wifiOnlyDownloads, setWifiOnlyDownloadsState] = useState(false);

  // A flip made while the first read is in flight is newer than the read.
  const batteryFlippedRef = useRef(false);

  useEffect(() => {
    if (!uid) { return; }
    getLowBatteryPausePref(uid)
      .then(value => {
        // A flip made while this read was in flight is newer than the read.
        if (batteryFlippedRef.current) { return; }
        setLowBatteryPause(value);
      })
      .catch(err => reportHandledError('[SettingsScreen] low battery read failed', err));
  }, [uid]);

  // ── Home address (KAN-247) — re-fetched on every focus so returning from
  // HomeAddressScreen after a set/change/clear shows the current value. ──
  const [homeAddress, setHomeAddress] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    if (!uid) { setHomeAddress(null); return; }
    getUser(uid).then(u => setHomeAddress(u?.home?.address ?? null)).catch(err => reportHandledError('[SettingsScreen] home read failed', err));
  }, [uid]));

  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const handleThemeSelect = useCallback((value: ThemeMode) => {
    setThemeMode(value);
    logTap('settings_theme_toggle', { mode: value });
    setThemeSheetOpen(false);
  }, [setThemeMode]);

  const [languageSheetOpen, setLanguageSheetOpen] = useState(false);
  const [placeNameSheetOpen, setPlaceNameSheetOpen] = useState(false);
  const [placeNameCountry, setPlaceNameCountry] = useState<string | null>(null);
  const [placeNameLanguages, setPlaceNameLanguages] = useState<string[]>([]);

  useFocusEffect(useCallback(() => {
    if (!uid) return;
    let cancelled = false;
    resolvePlaceNameCountry(uid).then(result => {
      if (!cancelled) {
        setPlaceNameCountry(result.countryCode);
        setPlaceNameLanguages(result.languages);
      }
    }).catch(err => reportHandledError('[SettingsScreen] place name country failed', err));
    return () => { cancelled = true; };
  }, [uid]));

  const handleLanguageSelect = useCallback((value: SupportedLanguage) => {
    setLanguage(value);
    logTap('settings_language_change', { language: value });
    setLanguageSheetOpen(false);
  }, [setLanguage]);

  const handlePlaceNameSelect = useCallback((value: string) => {
    if (placeNameCountry) setPlaceNameChoice(placeNameCountry, value);
    setPlaceNameSheetOpen(false);
  }, [placeNameCountry, setPlaceNameChoice]);

  const handleLowBatteryToggle = useCallback((value: boolean) => {
    batteryFlippedRef.current = true;
    setLowBatteryPause(value);
    // Applies now, not on the next load (KAN-516).
    setBatterySaverEnabled(value);
    // KAN-582: each flip is written at once; the phone's copy keeps the last.
    setLowBatteryPausePref(uid, value)
      .catch(error => reportHandledError('[SettingsScreen] low battery sync failed', error));
  }, [uid]);

  const handleWifiOnlyDownloadsToggle = useCallback(async (value: boolean) => {
    setWifiOnlyDownloadsState(value);
    // Push it to the module that actually gates the download before the write
    // lands: the next prefetch may run before Firestore acknowledges, and the
    // user's answer should hold from the moment they give it.
    setWifiOnlyDownloads(value);
    try {
      await setWifiOnlyDownloadsPref(uid, value);
    } catch (err) {
      reportHandledError('[SettingsScreen] save Wi-Fi only failed', err);
      setWifiOnlyDownloadsState(!value);
      setWifiOnlyDownloads(!value);
    }
  }, [uid]);

  const handleFeedback = useCallback(() => {
    const phone = Platform.OS === 'android'
      ? [`Android ${Platform.constants.Release}`, Platform.constants.Model]
      : [`iOS ${Platform.Version}`, Platform.OS === 'ios' && Platform.isPad ? 'iPad' : 'iPhone'];
    const body = ['', '', COPY.settings.feedbackPhone, `Brush Away ${APP_VERSION}`, ...phone].join('\r\n');
    const subject = encodeURIComponent(COPY.settings.feedbackSubject);
    Linking.openURL(`mailto:${FEEDBACK_ADDRESS}?subject=${subject}&body=${encodeURIComponent(body)}`).catch(() => {
      // The native error can contain the entire draft. Keep it out of logs.
      showDialog({
        title: COPY.settings.feedbackErrorTitle,
        body: COPY.settings.feedbackErrorBody(FEEDBACK_ADDRESS),
        actions: [{ label: COPY.dialog.ok, kind: 'primary' }],
      });
    });
  }, []);

  const handleSignOut = useCallback(() => {
    showDialog({
      title: COPY.settings.signOutConfirmTitle,
      body: COPY.settings.signOutConfirmBody,
      actions: [
        { label: COPY.settings.signOutCancelAction, kind: 'primary' },
        {
          label: COPY.settings.signOutConfirmAction,
          onPress: async () => {
            try {
              await logout();
              logTap('logout');
            } catch (err) {
              reportHandledError('[SettingsScreen] sign-out failed', err);
              showDialog({
                title: COPY.settings.signOutErrorTitle,
                body: COPY.settings.signOutErrorBody,
                actions: [{ label: COPY.dialog.ok, kind: 'primary' }],
              });
            }
          },
        },
      ],
    });
  }, []);

  // The app claims only /u/ and /inbox on brushaway.app (AndroidManifest), so
  // this page opens in the browser.
  const handleDeleteAccount = useCallback(() => {
    Linking.openURL(`https://brushaway.app${language === 'pt-PT' ? '/pt' : ''}/delete-account`).catch(err => {
      reportHandledError('[SettingsScreen] opening the page failed', err);
      showDialog({
        title: COPY.settings.deleteAccountErrorTitle,
        body: COPY.settings.deleteAccountErrorBody,
        actions: [{ label: COPY.dialog.ok, kind: 'primary' }],
      });
    });
  }, [language]);

  // Stable across the component's lifetime — the platform-specific connector
  // choice never changes at runtime, only the label needs to stay live (see
  // importLabels below).
  const importSources = useRef<ImportSource[]>((() => {
    if (Platform.OS === 'android') {
      const { importFromGoogleTasks, importFromGoogleCalendar } = require('../services/import');
      return [
        { key: 'google_tasks',    Icon: ListCheckIcon, connector: importFromGoogleTasks    },
        { key: 'google_calendar', Icon: CalendarIcon,  connector: importFromGoogleCalendar },
      ];
    }
    const { importFromReminders, importFromCalendar } = require('../services/import');
    return [
      { key: 'eventkit_reminders', Icon: ListCheckIcon, connector: importFromReminders },
      { key: 'eventkit_calendar',  Icon: CalendarIcon,  connector: importFromCalendar  },
    ];
  })()).current;

  const importLabels: Record<ImportSourceKey, string> = {
    google_tasks:        COPY.settings.importGoogleTasks,
    google_calendar:     COPY.settings.importGoogleCalendar,
    eventkit_reminders:  COPY.settings.importReminders,
    eventkit_calendar:   COPY.settings.importCalendar,
  };

  const AppearanceIcon = dark ? MoonIcon : SunIcon;

  return (
    <View style={[s.root, { backgroundColor: palette.bg }]}>
      {/* Header */}
      <View
        style={[
          s.header,
          { paddingTop: insets.top + 8, borderBottomColor: palette.line },
        ]}>
        <Pressable
          style={({ pressed }) => [s.headerBtn, pressed && { opacity: 0.6 }]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={COPY.settings.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[s.headerTitle, { color: palette.text }]}>{COPY.settings.screenTitle}</Text>
        {/* balance the back button so title centers */}
        <View style={s.headerBtn} />
      </View>

      <ScrollView
        style={[s.scrollView, { backgroundColor: palette.bg }]}
        contentContainerStyle={[s.scroll, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* TASKS */}
        <Section title={COPY.settings.sectionTasks}>
          <SettingsRow
            Icon={GridIcon}
            label={COPY.settings.manageCategories}
            onPress={() => navigation.navigate('Categories')}
            accessibilityLabel={COPY.settings.manageCategories}
          />
          <SettingsRow
            Icon={BellIcon}
            label={COPY.settings.notificationPreferences}
            onPress={() => navigation.navigate('NotificationPreferences')}
            isLast
            accessibilityLabel={COPY.settings.notificationPreferences}
          />
        </Section>

        {/* APPEARANCE */}
        <Section title={COPY.settings.sectionAppearance}>
          <SettingsRow
            Icon={AppearanceIcon}
            label={COPY.settings.themeRowLabel}
            sublabel={themeLabel(themeMode)}
            onPress={() => setThemeSheetOpen(true)}
            accessibilityLabel={COPY.settings.themeRowLabel}
          />
          <SettingsRow
            Icon={GlobeIcon}
            label={COPY.settings.languageRowLabel}
            sublabel={languageLabel(language)}
            onPress={() => setLanguageSheetOpen(true)}
            accessibilityLabel={COPY.settings.languageRowLabel}
          />
          <SettingsRow
            Icon={GlobeIcon}
            label={COPY.settings.placeNamesRowLabel}
            sublabel={placeNameCountry
              ? placeLanguageLabel(placeNameChoices[placeNameCountry] ?? defaultPlaceNameChoice())
              : COPY.settings.languageEnglish}
            onPress={() => setPlaceNameSheetOpen(true)}
            // Disabled only when no country can be resolved. With one there
            // are always at least two choices — the country's name and the
            // source's — so the old `languages.length <= 1` test disabled a
            // control that had something to offer.
            disabled={!placeNameCountry || placeNameOptions(placeNameLanguages).length <= 1}
            isLast
            accessibilityLabel={COPY.settings.placeNamesRowLabel}
          />
        </Section>

        {/* LOCATION & BATTERY */}
        <Section title={COPY.settings.sectionLocationBattery}>
          {/* KAN-641 — the way back once Today's row was hidden. */}
          {locationOff && (
            <SettingsRow
              Icon={PinIcon}
              label={COPY.locationRow.title}
              sublabel={COPY.locationRow.subtitle}
              onPress={() => { void turnOnLocation(); }}
              accessibilityLabel={`${COPY.locationRow.title}. ${COPY.locationRow.subtitle}`}
            />
          )}
          <SettingsRow
            Icon={HomeIcon}
            label={COPY.home.settingsRowLabel}
            sublabel={homeAddress ?? COPY.home.settingsRowEmptySublabel}
            onPress={() => navigation.navigate('HomeAddress')}
            accessibilityLabel={`${COPY.home.settingsRowLabel}. ${homeAddress ?? COPY.home.settingsRowEmptySublabel}`}
          />
          {/* KAN-508 — a permanent door into Places I know, beside the first place it knows. */}
          <SettingsRow
            Icon={PinIcon}
            label={COPY.places.screenTitle}
            sublabel={COPY.places.rowSublabel}
            onPress={() => {
              logTap('places_open', { via: 'settings' });
              navigation.navigate('Places');
            }}
            accessibilityLabel={COPY.places.screenTitle}
          />
          <SettingsRow
            Icon={BatteryIcon}
            label={COPY.settings.saveBattery}
            sublabel={COPY.settings.saveBatterySublabel}
            trailing={
              <Switch
                value={lowBatteryPause}
                onValueChange={handleLowBatteryToggle}
                trackColor={{ false: palette.surface2, true: palette.accent }}
                thumbColor={palette.bg}
                accessibilityLabel={COPY.settings.saveBatteryToggleA11y}
              />
            }
          />
          <SettingsRow
            Icon={GlobeIcon}
            label={COPY.settings.wifiOnlyDownloads}
            sublabel={COPY.settings.wifiOnlyDownloadsSublabel}
            isLast
            trailing={
              <Switch
                value={wifiOnlyDownloads}
                onValueChange={handleWifiOnlyDownloadsToggle}
                trackColor={{ false: palette.surface2, true: palette.accent }}
                thumbColor={palette.bg}
                accessibilityLabel={COPY.settings.wifiOnlyDownloadsToggleA11y}
              />
            }
          />
        </Section>

        {/* IMPORT TASKS */}
        <Section title={COPY.settings.sectionImportTasks}>
          {importSources.map((src, idx) => (
            <ImportRow
              key={src.key}
              label={importLabels[src.key]}
              source={src}
              uid={uid}
              isLast={idx === importSources.length - 1}
            />
          ))}
        </Section>

        {/* ACCOUNT */}
        <Section title={COPY.settings.sectionAccount}>
          <SettingsRow
            Icon={LogOutIcon}
            label={COPY.settings.signOutConfirmAction}
            onPress={handleSignOut}
            danger
            accessibilityLabel={COPY.settings.signOutConfirmAction}
          />
          <SettingsRow
            Icon={GlobeIcon}
            label={COPY.settings.deleteAccount}
            sublabel={COPY.settings.deleteAccountSublabel}
            onPress={handleDeleteAccount}
            isLast
            accessibilityLabel={`${COPY.settings.deleteAccount}. ${COPY.settings.deleteAccountSublabel}`}
          />
        </Section>

        <Section title={COPY.settings.sectionAbout}>
          <SettingsRow
            Icon={MessageIcon}
            label={COPY.settings.feedback}
            sublabel={COPY.settings.feedbackSub}
            onPress={handleFeedback}
            isLast
            accessibilityLabel={`${COPY.settings.feedback} ${COPY.settings.feedbackSub}`}
          />
        </Section>

        <Text style={[s.footer, { color: palette.faint }]}>
          {COPY.settings.footerVersion(APP_VERSION)}
        </Text>
        <Text style={[s.footer, { color: palette.faint }]}>
          {COPY.settings.footerAttribution}
        </Text>
      </ScrollView>

      <ChoiceSheet
        visible={themeSheetOpen}
        title={COPY.settings.themeSheetTitle}
        options={THEME_OPTIONS}
        labelFor={themeLabel}
        current={themeMode}
        onSelect={handleThemeSelect}
        onClose={() => setThemeSheetOpen(false)}
      />
      <ChoiceSheet
        visible={languageSheetOpen}
        title={COPY.settings.languageSheetTitle}
        options={LANGUAGE_OPTIONS}
        labelFor={languageLabel}
        current={language}
        onSelect={handleLanguageSelect}
        onClose={() => setLanguageSheetOpen(false)}
      />
      <PlaceNamePickerSheet
        visible={placeNameSheetOpen}
        current={(placeNameCountry && placeNameChoices[placeNameCountry]) || defaultPlaceNameChoice()}
        languages={placeNameLanguages}
        onSelect={handlePlaceNameSelect}
        onClose={() => setPlaceNameSheetOpen(false)}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: spacing.page,
    paddingBottom:     12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    width:          36,
    height:         36,
    alignItems:     'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize:   17,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
  },

  scroll: {
    flexGrow:   1,
    paddingTop: 20,
    gap:        16,
  },
  scrollView: {
    flex: 1,
  },

  sectionWrapper: {
    gap: 6,
  },
  sectionLabel: {
    fontSize:          12,
    fontWeight:        '500',
    fontFamily:        'Geist-Medium',
    letterSpacing:     0.2,
    paddingHorizontal: spacing.page + 6,
  },
  card: {
    borderRadius:     radius.card,
    marginHorizontal: spacing.page,
    overflow:         'hidden',
  },

  row: {
    flexDirection:     'row',
    alignItems:        'center',
    paddingHorizontal: 16,
    paddingVertical:   10,
    minHeight:         52,
    gap:               12,
  },
  iconTile: {
    width:          36,
    height:         36,
    borderRadius:   radius.listIcon,
    alignItems:     'center',
    justifyContent: 'center',
    flexShrink:     0,
  },
  rowLabelGroup: {
    flex:    1,
    gap:     2,
    minWidth: 0,
  },
  rowLabel: {
    fontSize:   15,
    fontWeight: '400',
    fontFamily: 'Geist-Regular',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  rowLabelStandalone: {
    flex: 1,
  },
  rowSublabel: {
    fontSize:   12,
    fontFamily: 'Geist-Regular',
    lineHeight: 16,
    includeFontPadding: false,
  },
  trailingSlot: {
    alignItems:     'center',
    justifyContent: 'center',
  },
  trailingGroup: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           4,
  },
  trailingText: {
    fontSize:   13,
    fontFamily: 'Geist-Regular',
  },

  divider: {
    height:     StyleSheet.hairlineWidth,
    marginLeft: 16 + 36 + 12, // align with label start
  },

  footer: {
    fontSize:   12,
    fontFamily: 'Geist-Regular',
    textAlign:  'center',
    marginTop:  8,
  },

  sheetWrap: {
    position:          'absolute',
    left:              0,
    right:             0,
    bottom:            0,
    paddingHorizontal: spacing.page,
    gap:               8,
  },
  sheetCard: {
    borderRadius: radius.card,
    overflow:     'hidden',
  },
  sheetTitle: {
    fontSize:          12,
    fontWeight:        '500',
    fontFamily:        'Geist-Medium',
    letterSpacing:     0.5,
    paddingHorizontal: 16,
    paddingTop:        14,
    paddingBottom:     8,
  },
  sheetCancel: {
    borderRadius:   radius.card,
    paddingVertical: 14,
    alignItems:     'center',
  },
  sheetCancelLabel: {
    fontSize:   15,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
  },
});
