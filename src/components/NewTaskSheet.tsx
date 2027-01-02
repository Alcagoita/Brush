/**
 * NewTaskSheet — KAN-143
 *
 * POI-first bottom sheet for creating a new task.
 * "Add it" always answers: it saves, or says what is missing (KAN-704).
 *
 * Animations (Reanimated):
 *   Open:  sheet translateY 105% → 0, 320ms cubic-bezier(0.32,0.72,0,1)
 *          scrim opacity 0 → 0.4 (dark theme: 0 → 1), 250ms linear
 *   Close: reverse
 *
 * Dismiss: scrim tap · ✕ button · drag handle (>80 px or velocity >0.5)
 */

import React, {
  forwardRef,
  useCallback,
  useEffect, useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Dimensions,
  Keyboard,
  FlatList,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { fonts, spacing } from '../theme/tokens';
import { POI_TILE_WIDTH } from '../constants/poiTile';
import { type Task, PoiType, QUICK_ACTIONABLE_POI_TYPES, POI_CATALOG, poiCatalogLabel, poiSearchFamily } from '../types';
import HaircutPlaceSelector, { type HaircutPlace } from './HaircutPlaceSelector';
import { addListLines, addTask, getSavedActiveTasks, joinTask } from '../services/firestore';
import { inferPoiForQuickAdd, learnFromClassification, learnFromUserEdit } from '../services/poiLlm';
import { CheckIcon, ChevronLeftIcon, CloseIcon, PinIcon, PlusIcon, PoiIcon } from './AppIcon';
import SheetTabs, { SHEET_TABS_ROW_HEIGHT, type SheetTab } from './SheetTabs';
import { useNewTaskSheetStore, type AddSheetTab } from '../store/newTaskSheetStore';
import { newLines, takesList, titleOnlyNamesPlace, waitingFor } from '../services/taskList';
import ListField from './ListField';
import { navigateTo } from '../navigation/navigationRef';
import { COPY } from '../constants/copy';
import { joined, taskToJoin } from '../services/joinTasks';
import { confirmTaskAdded } from '../services/taskAdded';
import RotatingTitlePlaceholder from './RotatingTitlePlaceholder';
import { localPoiLabel } from '../services/poiTypeCache';
import FoodTypeSelector from './FoodTypeSelector';
import AsYouGoQuestion from './AsYouGoQuestion';
import TwoAnswers from './TwoAnswers';
import FinancialServiceKindSelector from './FinancialServiceKindSelector';
import { asksAsYouGo, asYouGoComesPicked } from '../services/asYouGo';
import { inferRestaurantFoodType, type RestaurantFoodType } from '../services/restaurantFoodTypes';
import StoreSubtypeSelector from './StoreSubtypeSelector';
import StoreBrandInput from './StoreBrandInput';
import StoreDetailModeSelector from './StoreDetailModeSelector';
import BrandSelector from './BrandSelector';
import MissingLine from './MissingLine';
import { missingPlaceAnswer, useDetailTarget, useMissingAnswer, type MissingAnswer } from '../hooks/useMissingAnswer';
import {
  inferStoreSubtype,
  type StoreSubtype,
} from '../services/storeSubtypes';
import { findBrandInText, GYM_NAME_MAX, isCanonicalBrandForType, poiTypeAllowsAnyBrand, poiTypeRequiresBrand } from '../services/brandDictionary';
import { inferFinancialServiceKind, type FinancialServiceKind } from '../services/financialServiceKinds';
import { reportHandledError } from '../services/crashlytics';

// ─── Constants ────────────────────────────────────────────────────────────────

const SCREEN_H = Dimensions.get('window').height;

/** Debounce before running POI inference on the title (KAN-232) — the rule
 *  pass is cheap but the TFLite fallback isn't, so we don't run either on
 *  every keystroke. */
const POI_INFERENCE_DEBOUNCE_MS = 350;

// ─── Imperative handle ────────────────────────────────────────────────────────

export interface NewTaskSheetHandle {
  hide: () => void;
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface NewTaskSheetProps {
  visible: boolean;
  uid: string;
  onClose: () => void;
  onTaskAdded?: () => void;
  /** KAN-526 — which card the sheet shows. Defaults to the to-do card. */
  tab?: AddSheetTab;
  onSelectTab?: (tab: AddSheetTab) => void;
  /** The Go out card's body (KAN-414), rendered by the host. Kept mounted
   *  beside the to-do form so both drafts survive a switch. */
  goOutBody?: React.ReactNode;
  /** KAN-528: a back chevron before the Go out title, while its find screen is open. */
  goOutBack?: () => void;
}

// ─── POI Tile (shared within this module) ────────────────────────────────────

interface PoiTileProps {
  type: PoiType;
  label: string;
  selected: boolean;
  /** One of several places that fit the title; none is picked (KAN-704). */
  match?: boolean;
  onPress: () => void;
  palette: ReturnType<typeof useTheme>['palette'];
}

function PoiTile({ type, label, selected, match, onPress, palette }: PoiTileProps) {
  const iconColor = selected ? palette.nearText : palette.muted;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[
        styles.poiTile,
        {
          backgroundColor: selected ? palette.nearTint2  : palette.surface,
          borderColor:     selected || match ? palette.nearBorder : palette.line,
        },
      ]}>
      <PoiIcon type={type} color={iconColor} size={22} />
      <Text
        style={[styles.poiTileLabel, { color: iconColor }]}
        numberOfLines={1}
        ellipsizeMode="tail">
        {label}
      </Text>
    </Pressable>
  );
}

// ─── Suggestion tile (KAN-249) — dedicated leading carousel slot ─────────────
//
// First in the POI row, and only when there is a guess (KAN-704: never an empty
// tile). It stays put for the rest of the compose session: picking another tile
// only changes its look.
//   - guess picked by the app, untouched → dashed, with the "my guess?" hint.
//   - the user accepted it → normal confirmed look, no hint.
//   - the user picked something else → plain, same as an ordinary tile.
// Tapping it re-selects the guess (same toggle rule as a catalog tile).

interface SuggestionTileProps {
  type: string;
  label: string;
  /** True when this guess is the current `poi` value (live or confirmed). */
  selected: boolean;
  /** True once the user has interacted with the carousel at all. */
  touched: boolean;
  onPress: () => void;
  palette: ReturnType<typeof useTheme>['palette'];
}

function SuggestionTile({ type, label, selected, touched, onPress, palette }: SuggestionTileProps) {
  const live = selected && !touched;
  const iconColor = selected ? palette.nearText : palette.muted;

  // Always keeps a qualifier, so this tile never reads exactly like the
  // separate catalog tile of the same type.
  const accessibilityLabel = live
    ? `${label}, ${COPY.newTaskSheet.poiSuggestionHint}`
    : `${label} ${COPY.newTaskSheet.poiSuggestionConfirmedSuffix}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      style={[
        styles.poiTile,
        selected && styles.poiTileSuggested,
        {
          backgroundColor: live ? palette.nearTint : selected ? palette.nearTint2 : palette.surface,
          borderColor:     selected ? palette.nearBorder : palette.line,
        },
      ]}>
      <PoiIcon type={type} color={iconColor} size={22} />
      <Text
        style={[styles.poiTileLabel, { color: iconColor }]}
        numberOfLines={1}
        ellipsizeMode="tail">
        {label}
      </Text>
      {live && (
        <Text
          style={[styles.poiTileHint, { color: palette.nearText }]}
          numberOfLines={1}>
          {COPY.newTaskSheet.poiSuggestionHint}
        </Text>
      )}
    </Pressable>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

const NewTaskSheet = forwardRef<NewTaskSheetHandle, NewTaskSheetProps>(
  function NewTaskSheet({ visible, uid, onClose, onTaskAdded, tab = 'todo', onSelectTab, goOutBody, goOutBack }, ref) {
    const { palette, dark, language } = useTheme();
    const insets = useSafeAreaInsets();

    // Form state
    const [title,    setTitle]    = useState('');
    const [poi,      setPoi]      = useState<string | null>(null);
    const [restaurantFoodType, setRestaurantFoodType] = useState<RestaurantFoodType | null>(null);
    const [restaurantFoodTypeTouched, setRestaurantFoodTypeTouched] = useState(false);
    const [financialServiceKind, setFinancialServiceKind] = useState<FinancialServiceKind | null>(null);
    const [financialServiceKindTouched, setFinancialServiceKindTouched] = useState(false);
    const [storeSubtype, setStoreSubtype] = useState<StoreSubtype | null>(null);
    const [storeSubtypeTouched, setStoreSubtypeTouched] = useState(false);
    const [storeDetailMode, setStoreDetailMode] = useState<'type' | 'brand'>('type');
    // A gym is any gym, or one chain (KAN-544). Bank has no such choice.
    const [gymChoice, setGymChoice] = useState<'any' | 'chain' | 'name'>('any');
    const [gymName, setGymName] = useState('');
    const [poiBrand, setPoiBrand] = useState<string | null>(null);
    const [poiBrandTouched, setPoiBrandTouched] = useState(false);
    const previousBrandPoiRef = useRef<string | null>(poi);
    // KAN-249 — the raw inference result, frozen the moment the user touches
    // the carousel. Compared against `poi` at submit time to tell a Confirm
    // (poi === suggestedPoi) from a Replace (poi !== suggestedPoi); null means
    // no suggestion ever fired for this title, so no learn-back applies.
    const [suggestion, setSuggestion] = useState<string | PoiType[] | null>(null);
    const suggestedPoi = typeof suggestion === 'string' ? suggestion : null;
    // The exact trimmed title the suggestion above was inferred for. The
    // debounce after a title edit can leave
    // `suggestedPoi` stale relative to the title actually being submitted —
    // learn-back at submit time is only valid when this still matches.
    const [suggestedTitle, setSuggestedTitle] = useState<string | null>(null);
    /** What the row shows first: as `suggestion`, but it never changes once the row was touched. */
    const [rowGuess, setRowGuess] = useState<string | PoiType[] | null>(null);
    /** The title the guess answered for, and the same one render later, when the
     *  kind and brand that follow from it are filled in too (KAN-704). */
    const [answeredTitle, setAnsweredTitle] = useState<string | null>(null);
    const [guessedTitle, setGuessedTitle] = useState<string | null>(null);
    // True once the user has tapped any POI tile — drives the suggested-vs-
    // confirmed visual (a ref alone wouldn't trigger a re-render).
    const [poiTouched, setPoiTouched] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [addWaiting, setAddWaiting] = useState(false);
    // Rotating title placeholder freezes permanently once the user taps the field (KAN-148).
    const [titleFocused, setTitleFocused] = useState(false);

    // KAN-706 — the list, in the order it was written, and the words still in its field.
    /** KAN-708: the answer the user picked, for that kind of place only. Until then the title decides. */
    const [asYouGoPick, setAsYouGoPick] = useState<{ poi: string; value: boolean } | null>(null);
    const asYouGo = asYouGoPick?.poi === poi ? asYouGoPick!.value : asYouGoComesPicked(title, poi);
    const [listOpen, setListOpen] = useState(false);
    const [things, setThings] = useState<string[]>([]);
    const [thing, setThing] = useState('');
    // Things already written stay in sight when the place changes, never dropped unseen.
    const writing = listOpen && (takesList(poi) || (poi != null && things.length + thing.trim().length > 0));
    const written = useMemo(() => [...things, thing.trim()].filter(Boolean), [things, thing]);
    // KAN-707 — what is waiting, and the task the user keeps this one apart from.
    const [waitingTasks, setWaitingTasks] = useState<Task[]>([]);
    const [apartFrom, setApartFrom] = useState<string | null>(null);
    /** The task the question named when "Add it" was tapped: nothing is joined that was not asked. */
    const askedAboutRef = useRef<string | null>(null);
    /** True once saved: the list closes with the sheet instead of staying in it. */
    const savedRef = useRef(false);
    /** Changes when the form is emptied: a save that ends later knows if what is written is still its own. */
    const draftRef = useRef(0);
    const visibleRef = useRef(visible);
    visibleRef.current = visible;
    const sheetId = useId();
    const listY = useRef(0);

    const titleRef = useRef<TextInput>(null);
    const formRef = useRef<ScrollView>(null);
    const placeY = useRef(0);

    // KAN-232 — once the user manually touches the POI carousel, inference
    // never overwrites their choice again for this open sheet instance.
    const userTouchedPoiRef = useRef(false);
    const confirmPoi = useCallback(() => {
      userTouchedPoiRef.current = true;
      setPoiTouched(true);
      setAddWaiting(false);
    }, []);
    // Guards a stale debounced/async inference result from landing after a
    // newer keystroke (or the sheet closing/resetting) has superseded it.
    const inferenceRequestIdRef = useRef(0);

    const onCloseRef      = useRef(onClose);
    useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

    const onTaskAddedRef  = useRef(onTaskAdded);
    useEffect(() => { onTaskAddedRef.current = onTaskAdded; }, [onTaskAdded]);

    // ── Reanimated ──
    const translateY   = useSharedValue(SCREEN_H);
    const scrimOpacity = useSharedValue(0);
    const dragOffset   = useSharedValue(0);
    // Android: KeyboardAvoidingView's `height` mode doesn't reliably reset
    // once the keyboard hides (known RN/Android quirk with flex-end
    // containers) — leaves a permanent gap. Driven explicitly off Keyboard
    // events instead, so hide always forces this back to 0.
    const kbOffset      = useSharedValue(0);
    // The transform above keeps the sheet's bottom edge above Android's
    // keyboard. Its height must be constrained to that same visible viewport:
    // otherwise an expanded inline picker (such as Store brands) can make the
    // title field travel above the top of the screen with the sheet.
    const [keyboardHeight, setKeyboardHeight] = useState(0);

    const sheetStyle = useAnimatedStyle(() => ({
      transform: [{ translateY: translateY.value + dragOffset.value + kbOffset.value }],
    }));
    const scrimStyle = useAnimatedStyle(() => ({
      // The dark overlay carries its whole strength in its colour.
      opacity: scrimOpacity.value * (dark ? 1 : 0.4),
    }));

    // KAN-526 — a tab switch cross-fades the card's content (opacity only;
    // never a per-frame layout animation, see the Today freeze notes). Reduce
    // Motion asks for no slide, and there is none: this is a plain fade.
    const bodyOpacity = useSharedValue(1);
    const bodyStyle = useAnimatedStyle(() => ({ opacity: bodyOpacity.value }));
    const previousTabRef = useRef(tab);
    useEffect(() => {
      if (previousTabRef.current === tab) { return; }
      previousTabRef.current = tab;
      bodyOpacity.value = 0;
      bodyOpacity.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.quad) });
      // Focus moves to the card's first field so the keyboard stays up; the
      // Go out body focuses its own place field.
      if (tab === 'todo' && visible) { titleRef.current?.focus(); }
    }, [tab, visible, bodyOpacity]);

    const sheetTabs = useMemo<SheetTab<AddSheetTab>[]>(() => [
      { key: 'todo',  label: COPY.addSheetTabs.todo,  a11yLabel: COPY.addSheetTabs.todoA11y,  surface: palette.bg,       Icon: CheckIcon },
      { key: 'goOut', label: COPY.addSheetTabs.goOut, a11yLabel: COPY.addSheetTabs.goOutA11y, surface: palette.dayPaper, Icon: PinIcon },
      // COPY reads the active language, so the labels follow it.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    ], [palette.bg, palette.dayPaper, language]);

    // Android only — iOS keeps KeyboardAvoidingView's `padding` behavior,
    // which resets correctly on its own.
    useEffect(() => {
      if (Platform.OS !== 'android') return;
      const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
        const height = Math.max(e.endCoordinates.height, 0);
        kbOffset.value = withTiming(-height, { duration: 200 });
        setKeyboardHeight(height);
      });
      const hideSub = Keyboard.addListener('keyboardDidHide', () => {
        kbOffset.value = withTiming(0, { duration: 200 });
        setKeyboardHeight(0);
      });
      return () => {
        showSub.remove();
        hideSub.remove();
      };
    }, [kbOffset]);

    const resetForm = useCallback(() => {
      setTitle('');
      setPoi(null);
      setRestaurantFoodType(null);
      setRestaurantFoodTypeTouched(false);
      setFinancialServiceKind(null);
      setFinancialServiceKindTouched(false);
      setStoreSubtype(null);
      setStoreSubtypeTouched(false);
      setStoreDetailMode('type');
      setGymChoice('any');
      setGymName('');
      setPoiBrand(null);
      setPoiBrandTouched(false);
      setSuggestion(null);
      setSuggestedTitle(null);
      setRowGuess(null);
      setPoiTouched(false);
      setAsYouGoPick(null);
      setApartFrom(null);
      setListOpen(false);
      setThings([]);
      setThing('');
      setSubmitting(false);
      setTitleFocused(false);
      draftRef.current++;
      userTouchedPoiRef.current = false;
      // Invalidate any in-flight (debounced or async) inference so a late
      // result can't repopulate `poi` after the sheet has been reset/closed.
      inferenceRequestIdRef.current++;
    }, []);

    // KAN-232 — auto-suggest a POI as the title is typed: cheap offline
    // keyword rules first, on-device TFLite classifier as fallback. The
    // guess itself (suggestedPoi/suggestedTitle) always keeps computing,
    // even after a manual pick — the submit-time learn-back comparison
    // (poi === suggestedPoi) needs it current. `userTouchedPoiRef` only
    // stops it from auto-overwriting the user's manual `poi` selection.
    // Skipped while closed so no timer/promise is scheduled against an
    // off-screen sheet.
    useEffect(() => {
      if (!visible) { return; }

      const myRequestId = ++inferenceRequestIdRef.current;
      const trimmed = title.trim();
      setAnsweredTitle(null);
      setGuessedTitle(null);

      // A previous automatic pick can't be saved while a new title is being matched.
      if (!userTouchedPoiRef.current) {
        setPoi(null);
        setSuggestion(null);
      }

      const timer = setTimeout(() => {
        if (inferenceRequestIdRef.current !== myRequestId) { return; }

        if (!trimmed) {
          setSuggestion(null);
          setSuggestedTitle(null);
          if (!userTouchedPoiRef.current) { setPoi(null); setRowGuess(null); }
          return;
        }

        inferPoiForQuickAdd(trimmed)
          .then(match => {
            if (inferenceRequestIdRef.current !== myRequestId) { return; }
            setSuggestion(match);
            setSuggestedTitle(trimmed);
            setAnsweredTitle(trimmed);
            // A guess that comes after a touch never moves the tiles.
            if (!userTouchedPoiRef.current) {
              setPoi(Array.isArray(match) ? null : match);
              setRowGuess(match);
            }
          })
          .catch(err => {
            reportHandledError('[NewTaskSheet] place suggestion failed', err);
            if (inferenceRequestIdRef.current !== myRequestId) { return; }
            // No guess is an answer too, or "Add it" would wait for ever.
            setAnsweredTitle(trimmed);
            if (!userTouchedPoiRef.current) { setRowGuess(null); }
          });
      }, POI_INFERENCE_DEBOUNCE_MS);

      return () => clearTimeout(timer);
    }, [title, visible]);

    // Closing just tells the parent (store) to flip `visible` → the effect below
    // animates out. The sheet is NEVER unmounted, so its static tree (16 POI
    // tiles, inputs, pills) is built once on first mount, not rebuilt per open.
    const handleClose = useCallback(() => { onCloseRef.current(); }, []);

    useImperativeHandle(ref, () => ({
      hide: () => { onCloseRef.current(); },
    }), []);

    const openAnimation = useCallback(() => {
      dragOffset.value   = 0;
      translateY.value   = withTiming(0,   { duration: 320, easing: Easing.bezier(0.32, 0.72, 0, 1) });
      scrimOpacity.value = withTiming(1,   { duration: 250, easing: Easing.linear });
    }, [translateY, scrimOpacity, dragOffset]);

    const closeAnimation = useCallback(() => {
      dragOffset.value   = 0;
      scrimOpacity.value = withTiming(0,        { duration: 250, easing: Easing.linear });
      translateY.value   = withTiming(SCREEN_H, { duration: 280, easing: Easing.bezier(0.32, 0.72, 0, 1) });
    }, [translateY, scrimOpacity, dragOffset]);

    // Drive the animation off `visible`. On the very first render (closed) we
    // only set the resting off-screen position — no animation, no form reset.
    const didMountRef = useRef(false);
    useEffect(() => {
      if (visible) {
        openAnimation();
      } else {
        closeAnimation();
        setKeyboardHeight(0);
        kbOffset.value = 0;
        // KAN-706: closing by accident never loses a list that was not saved.
        // A save still running goes on, and stays the only one.
        if (didMountRef.current && (written.length === 0 || savedRef.current)) { resetForm(); }
        savedRef.current = false;
      }
      didMountRef.current = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible]);

    // KAN-706: More details saved the list that stayed here.
    const savedList = useNewTaskSheetStore(s => s.savedList);
    const lastSavedList = useRef(savedList);
    useEffect(() => {
      if (lastSavedList.current === savedList) { return; }
      lastSavedList.current = savedList;
      if (savedList?.sheet === sheetId) { resetForm(); }
    }, [savedList, sheetId, resetForm]);

    // Android hardware back closes the sheet while it's open (Modal used to do this).
    useEffect(() => {
      if (!visible) { return; }
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onCloseRef.current();
        return true;
      });
      return () => sub.remove();
    }, [visible]);

    const panResponder = useMemo(() => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder:  (_, g) => g.dy > 3,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) dragOffset.value = g.dy;
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 80 || g.vy > 0.5) {
          onCloseRef.current();
        } else {
          dragOffset.value = withSpring(0, { stiffness: 300, damping: 30 });
        }
      },
      onPanResponderTerminate: () => {
        dragOffset.value = withSpring(0, { stiffness: 300, damping: 30 });
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }), []);

    const missing = missingPlaceAnswer({ poi, storeDetailMode, storeSubtype, poiBrand, gymChoice, gymName });

    useEffect(() => {
      if (poi !== 'restaurant') {
        setRestaurantFoodType(null);
        setRestaurantFoodTypeTouched(false);
      }
      if (poi !== 'financial_service') {
        setFinancialServiceKind(null);
        setFinancialServiceKindTouched(false);
      }
      if (poi !== 'store') {
        setStoreSubtype(null);
        setStoreSubtypeTouched(false);
        setStoreDetailMode('type');
      }
      if (poi !== 'gym') { setGymChoice('any'); setGymName(''); }
      if (previousBrandPoiRef.current !== poi || (!poiTypeRequiresBrand(poi) && poi !== 'store')) {
        setPoiBrand(null);
        setPoiBrandTouched(false);
      }
      previousBrandPoiRef.current = poi;
    }, [poi]);

    // KAN-683: a title that names a food shows its pill, as a shop kind does.
    useEffect(() => {
      if (poi !== 'restaurant' || restaurantFoodTypeTouched) { return; }
      setRestaurantFoodType(inferRestaurantFoodType(title.trim()));
    }, [poi, restaurantFoodTypeTouched, title]);

    useEffect(() => {
      if (poi !== 'store' || storeDetailMode !== 'type' || storeSubtypeTouched) { return; }
      setStoreSubtype(inferStoreSubtype(title.trim()));
    }, [poi, storeDetailMode, storeSubtypeTouched, title]);

    useEffect(() => {
      if (poi !== 'financial_service' || financialServiceKindTouched) return;
      setFinancialServiceKind(current => current ?? inferFinancialServiceKind(title.trim()));
    }, [poi, financialServiceKindTouched, title]);

    const handleFinancialServiceKindSelect = useCallback((kind: FinancialServiceKind | null) => {
      confirmPoi();
      setFinancialServiceKindTouched(true);
      setFinancialServiceKind(kind);
    }, [confirmPoi]);

    const suggestedBrand = (poiTypeRequiresBrand(poi) || poi === 'store') ? findBrandInText(poi, title) : null;
    useEffect(() => {
      if ((!poiTypeRequiresBrand(poi) && poi !== 'store') || poiBrandTouched || (poi === 'store' && storeSubtypeTouched)) { return; }
      setPoiBrand(suggestedBrand);
      // A chain named in the title is a signal; its absence never undoes a choice.
      if (poi === 'gym' && suggestedBrand) { setGymChoice('chain'); }
      if (poi === 'store') {
        if (suggestedBrand) {
          setStoreSubtype(null);
          setStoreDetailMode('brand');
        } else {
          setStoreDetailMode('type');
        }
      }
    }, [poi, poiBrandTouched, storeSubtypeTouched, suggestedBrand]);

    // After the effects above, so what they fill in arrives in the same render.
    useEffect(() => { setGuessedTitle(answeredTitle); }, [answeredTitle]);

    // KAN-249 — the leading suggestion tile's content. `suggestionType` is
    // sticky once inference lands on something: replacing it with a
    // different catalog pick must NOT blank the guess back out, it only
    // stops being the current `poi` value (handled inside SuggestionTile).
    const alternatives = Array.isArray(rowGuess) ? rowGuess : [];
    const suggestionType = typeof rowGuess === 'string' ? rowGuess : null;
    const suggestionLabel    = suggestionType
      ? (POI_CATALOG.some(item => item.type === suggestionType)
        ? poiCatalogLabel(suggestionType as PoiType)
        : localPoiLabel(suggestionType))
      : null;
    // KAN-475: a Barbershop/Hairdresser pill refines a Haircut guess, it does
    // not replace it, so the guess tile stays selected.
    const suggestionSelected = suggestionType !== null && poi !== null
      && poiSearchFamily(poi) === poiSearchFamily(suggestionType);
    const suggestedStoreSubtype = poi === 'store' && storeSubtype && !storeSubtypeTouched && storeSubtype !== 'any'
      ? storeSubtype
      : null;

    /** What the answers say about the place, as the task keeps it. */
    const answers = useMemo(() => ({
      poi: poi ?? undefined,
      ...(poi === 'store' && storeDetailMode === 'type' && storeSubtype && storeSubtype !== 'any' ? { storeSubtype } : {}),
      ...(poi === 'restaurant' && restaurantFoodType ? { restaurantFoodType } : {}),
      ...(poi === 'financial_service' && financialServiceKind ? { financialServiceKind } : {}),
      ...((poiTypeRequiresBrand(poi) || poi === 'store') && !(poiTypeAllowsAnyBrand(poi) && gymChoice !== 'chain') && isCanonicalBrandForType(poi, poiBrand) ? { poiBrand: poiBrand! } : {}),
      ...(poiTypeAllowsAnyBrand(poi) && gymChoice === 'name' && gymName.trim() ? { poiNameQuery: gymName.trim().slice(0, GYM_NAME_MAX) } : {}),
    }), [poi, storeDetailMode, storeSubtype, restaurantFoodType, financialServiceKind, gymChoice, gymName, poiBrand]);

    // KAN-707: what the question is asked from. Looked at again when saving.
    useEffect(() => {
      if (!visible) { return; }
      let away = false;
      // Nothing saved to look in: nothing to ask.
      getSavedActiveTasks(uid).catch(() => []).then(tasks => { if (!away) { setWaitingTasks(tasks); } });
      return () => { away = true; };
    }, [visible, uid]);

    /** The waiting task this one can go with. */
    const joinIn = useCallback((tasks: readonly Task[]) =>
      (title.trim() && !missing ? taskToJoin({ title: title.trim(), ...answers }, tasks) : undefined),
    [title, missing, answers]);
    const together = useMemo(() => joinIn(waitingTasks), [joinIn, waitingTasks]);

    const scrollToY = useCallback((y: number) => { formRef.current?.scrollTo({ y, animated: true }); }, []);
    const { ref: joinRef, onLayout: onJoinLayout, reach: reachJoin } = useDetailTarget(scrollToY);

    const handleSubmit = useCallback(async () => {
      const trimmed = title.trim();
      if (!trimmed || !poi || missing || !uid || submitting) { return; }

      setSubmitting(true);
      // The sheet can be closed, and opened for another task, while this one saves.
      const { openCount } = useNewTaskSheetStore.getState();
      const draft = draftRef.current;
      const askedAbout = askedAboutRef.current;
      const isOwnDraft = () => draftRef.current === draft;
      const isSameOpen = () => useNewTaskSheetStore.getState().openCount === openCount;
      try {
        const listed = writing ? written : [];
        const list = listed.length > 0 ? newLines(listed) : undefined;
        // Nothing saved to look in: a new task, as always.
        const saved = await getSavedActiveTasks(uid).catch(() => []);
        const join = joinIn(saved);
        // KAN-707: tapped before the question was there. It is asked first.
        if (join && join.id !== askedAbout && visibleRef.current && isOwnDraft() && isSameOpen()) {
          setWaitingTasks(saved);
          setSubmitting(false);
          reachJoin();
          AccessibilityInfo.announceForAccessibility(COPY.joinTasks.question(join.title));
          return;
        }
        const one = join && join.id === askedAbout && join.id !== apartFrom ? joined(join, trimmed, listed) : undefined;
        // KAN-706: "Go to the supermarket" with one already waiting: the things go there.
        const waiting = list && titleOnlyNamesPlace(trimmed, poi)
          ? waitingFor(poi, saved)
          : undefined;
        if (join && one) {
          joinTask(uid, join, one);
        } else if (list && waiting) {
          addListLines(uid, waiting.id, list, waiting.poi);
        } else {
          await addTask(uid, {
            title:    trimmed,
            done:     false,
            ...answers,
            ...(list ? { list } : {}),
            ...(asYouGo ? { asYouGo } : {}),
          });
        }
        // KAN-249 learn-back — only meaningful when a suggestion actually
        // fired for THIS title. Inference is skipped once the carousel is
        // touched, so a title edit after that point can leave `suggestedPoi`
        // referring to a now-unrelated title; `suggestedTitle` guards against
        // persisting a learned mapping for the wrong keyword.
        if (suggestedPoi && suggestedTitle === trimmed) {
          if (poiSearchFamily(suggestedPoi) === poiSearchFamily(poi)) {
            // Confirmed (tapped the suggested chip) or Ignored (saved
            // untouched) — both are a positive signal on the same mapping.
            // KAN-475: a haircut pill confirms the Haircut guess and is never
            // learned for the title — "get a haircut" must not quietly become
            // "barbershop" for this user next time.
            learnFromClassification(uid, trimmed, suggestedPoi, 'en').catch(err => reportHandledError('[NewTaskSheet] learning a word failed', err));
          } else {
            // Replaced — the user's pick corrects the suggestion.
            learnFromUserEdit(uid, trimmed, poiSearchFamily(poi), 'en').catch(err => reportHandledError('[NewTaskSheet] learning a word failed', err));
          }
        }

        // Close (store flips visible → effect animates out + resets the form), unless
        // the sheet was opened again meanwhile, here or on another screen.
        const closes = isSameOpen() && (isOwnDraft() || !visibleRef.current);
        // Closed while it was saving: a list stayed in the form, and is let go.
        if (isOwnDraft()) {
          if (closes && visibleRef.current) { savedRef.current = true; } else { resetForm(); }
        }
        if (closes) { onCloseRef.current(); }
        onTaskAddedRef.current?.();
        void confirmTaskAdded(true, one?.title);
      } catch (err) {
        reportHandledError('[NewTaskSheet] addTask failed', err);
        if (isOwnDraft()) { setSubmitting(false); }
      }
    }, [title, poi, missing, answers, suggestedPoi, suggestedTitle, uid, submitting, writing, written, asYouGo, joinIn, apartFrom, reachJoin, resetForm]);

    const { ref: detailRef, onLayout: onDetailLayout, reach: reachDetail } = useDetailTarget(scrollToY);
    const pointAt = useCallback((at: MissingAnswer) => {
      if (at === 'title') {
        if (writing) { scrollToY(0); }
        titleRef.current?.focus();
        return;
      }
      if (at === 'place') { scrollToY(placeY.current); return; }
      reachDetail();
    }, [scrollToY, reachDetail, writing]);
    const onGoOut = tab === 'goOut' && goOutBody != null;
    const { add, line } = useMissingAnswer({
      title,
      open: visible && !onGoOut,
      guessed: guessedTitle !== null && guessedTitle === title.trim(),
      missing,
      // Only what fits this title: the row can still show an earlier one's.
      matches: rowGuess === suggestion ? alternatives.length : 0,
      waiting: addWaiting,
      setWaiting: setAddWaiting,
      save: handleSubmit,
      pointAt,
    });

    const handleMoreDetails = useCallback(() => {
      handleClose();
      setTimeout(() => navigateTo('TaskForm', {
        uid,
        initialTitle:    title.trim() || undefined,
        initialPoi:      poi ?? undefined,
        ...(poi === 'store' ? {
          initialStoreSubtype: isCanonicalBrandForType('store', poiBrand) ? undefined : storeSubtype ?? undefined,
          initialStoreSubtypeExplicitlySelected: !isCanonicalBrandForType('store', poiBrand) && storeSubtypeTouched,
        } : {}),
        ...(poi === 'restaurant' ? {
          initialRestaurantFoodType: restaurantFoodType ?? undefined,
          initialRestaurantFoodTypeExplicitlySelected: restaurantFoodTypeTouched,
        } : {}),
        ...(poi === 'financial_service' ? {
          initialFinancialServiceKind: financialServiceKind ?? undefined,
          initialFinancialServiceKindExplicitlySelected: financialServiceKindTouched,
        } : {}),
        ...((poiTypeRequiresBrand(poi) || poi === 'store') && !(poiTypeAllowsAnyBrand(poi) && gymChoice !== 'chain') && poiBrand ? { initialPoiBrand: poiBrand } : {}),
        // "A chain" with no chain picked yet, or "Your gym" with its name, must
        // not reopen as "Any gym".
        ...(poi === 'gym' && gymChoice !== 'any' ? {
          initialGymChoice: gymChoice,
          ...(gymChoice === 'name' && gymName.trim() ? { initialGymName: gymName.trim() } : {}),
        } : {}),
        initialPoiExplicitlySelected: poiTouched,
        ...(asYouGoPick && asYouGoPick.poi === poi ? { initialAsYouGo: asYouGoPick.value } : {}),
        // The list stays here too, until the form saves it.
        ...(writing && written.length > 0 ? { initialList: written, listSheet: sheetId } : {}),
      }), 80);
    }, [handleClose, uid, title, poi, gymChoice, gymName, storeSubtype, storeSubtypeTouched, restaurantFoodType, restaurantFoodTypeTouched, financialServiceKind, financialServiceKindTouched, poiBrand, poiTouched, asYouGoPick, writing, written, sheetId]);

    // KAN-706: with the keyboard up, the field is the first thing in view.
    const showListField = useCallback(() => scrollToY(listY.current), [scrollToY]);
    const listFocused = useRef(false);
    useEffect(() => {
      if (writing && keyboardHeight > 0 && listFocused.current) { showListField(); }
    }, [writing, keyboardHeight, showListField]);

    // The tabs stand above the card, so they come out of the same budget:
    // with the keyboard up they must never go under the status bar.
    const keyboardSafeSheetHeight = keyboardHeight > 0
      ? Math.max(SCREEN_H - keyboardHeight - insets.top - SHEET_TABS_ROW_HEIGHT, 0)
      : undefined;

    const shopping = poi === 'supermarket' || poi === 'mini_market';
    const listQuestion = shopping ? COPY.taskList.offerShopping : COPY.taskList.offerOther;

    const ctaRow = (
      <View style={[styles.ctaRow, writing && styles.ctaRowPinned]}>
        <Pressable
          style={[styles.ctaGhost, { borderColor: palette.line }]}
          onPress={handleMoreDetails}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel={COPY.newTaskSheet2.moreDetailsA11y}>
          <Text style={[styles.ctaGhostLabel, { color: palette.muted }]}>
            {COPY.newTaskSheet.moreDetails}
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.ctaSubmit,
            {
              backgroundColor: submitting ? palette.surface2 : palette.text,
            },
          ]}
          onPress={() => { askedAboutRef.current = together?.id ?? null; add(); }}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel={COPY.newTaskSheet.cta}
          accessibilityState={{ disabled: submitting }}>
          <Text style={[
            styles.ctaSubmitLabel,
            { color: submitting ? palette.muted : palette.bg },
          ]}>
            {submitting ? COPY.newTaskSheet.ctaSubmitting : COPY.newTaskSheet.cta}
          </Text>
        </Pressable>
      </View>
    );

    // Always mounted — built once, shown/hidden via transform. `pointerEvents`
    // goes inert when closed so the off-screen sheet never blocks the screen.
    return (
      <View
        style={[StyleSheet.absoluteFill, styles.host]}
        pointerEvents={visible ? 'box-none' : 'none'}>

        {/* ── Scrim ── */}
        <Animated.View
          // On a near-black screen a black overlay can't be seen: dark lightens instead, as in Categories.
          style={[StyleSheet.absoluteFill, styles.scrim, { backgroundColor: dark ? palette.pullRefreshOverlay : palette.scrim }, scrimStyle]}
          // 'auto', not 'box-only': box-only makes the scrim itself the only
          // touch target, so the Pressable inside never fired and a tap
          // outside the sheet never closed it.
          pointerEvents={visible ? 'auto' : 'none'}>
          <Pressable
            testID="new-task-sheet-scrim"
            style={StyleSheet.absoluteFill}
            onPress={handleClose}
            accessible={false}
          />
        </Animated.View>

        {/* ── Sheet ── */}
        <KeyboardAvoidingView
          style={styles.kavContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          enabled={Platform.OS === 'ios'}
          pointerEvents="box-none">

          <Animated.View style={[styles.sheetFrame, sheetStyle]}>

          {goOutBody != null && onSelectTab ? (
            <SheetTabs tabs={sheetTabs} active={onGoOut ? 'goOut' : 'todo'} onSelect={onSelectTab} />
          ) : null}

          <View
            testID="new-task-sheet-card"
            style={[
              styles.sheet,
              keyboardSafeSheetHeight != null && { maxHeight: keyboardSafeSheetHeight },
              {
                backgroundColor: onGoOut ? palette.dayPaper : palette.bg,
                borderTopColor:  goOutBody != null ? palette.separatorStrong : palette.line,
              },
            ]}>

            {/* Drag handle — directly under the tabs; a tab is never part of it. */}
            <View testID="new-task-sheet-handle" style={styles.handleWrap} {...panResponder.panHandlers}>
              <View style={[styles.handle, { backgroundColor: palette.faint }]} />
            </View>

            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLead}>
              {onGoOut && goOutBack ? (
                <Pressable
                  testID="go-out-back"
                  onPress={goOutBack}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.goOut.find.backA11y}
                  style={styles.backBtn}>
                  <ChevronLeftIcon color={palette.text} size={22} />
                </Pressable>
              ) : null}
              {/* Each tab asks its own question here (KAN-526). */}
              <Text testID="new-task-sheet-title" accessibilityRole="header" style={[styles.headerTitle, { color: palette.text }]}>
                {onGoOut ? COPY.goOut.title : COPY.newTaskSheet.title}
              </Text>
              </View>
              <Pressable
                style={[styles.closeBtn, { backgroundColor: palette.surface }]}
                onPress={handleClose}
                accessibilityRole="button"
                accessibilityLabel={COPY.newTaskSheet2.closeA11y}>
                <CloseIcon color={palette.muted} />
              </Pressable>
            </View>

            {/* KAN-526 — the box never resizes between tabs. The To do form
                always sets the card's height; on Go out it stays in the layout,
                invisible and out of reach, and Go out fills the same space on
                top of it and scrolls inside it. No measuring, no height animation. */}
            <Animated.View style={[styles.body, bodyStyle]}>
            <View
              testID="todo-card"
              style={[styles.body, onGoOut && styles.underneath]}
              pointerEvents={onGoOut ? 'none' : 'auto'}
              accessibilityElementsHidden={onGoOut}
              importantForAccessibility={onGoOut ? 'no-hide-descendants' : 'auto'}>
            <ScrollView
              ref={formRef}
              style={styles.formScroll}
              // What is changed once saving would be lost.
              pointerEvents={submitting ? 'none' : 'auto'}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>

              {/* ── Title ── */}
              <View style={styles.fieldPad}>
                <View style={styles.titleInputWrap}>
                  <TextInput
                    ref={titleRef}
                    style={[
                      styles.titleInput,
                      {
                        backgroundColor: palette.surface,
                        borderColor:     palette.line,
                        color:           palette.text,
                      },
                    ]}
                    value={title}
                    onChangeText={setTitle}
                    // Off while closed: Android would leave the cursor here, or
                    // move it here from another screen's field, and open the
                    // keyboard on every return to the app (KAN-677).
                    editable={visible && !submitting}
                    onFocus={() => setTitleFocused(true)}
                    returnKeyType="default"
                    maxLength={200}
                    accessibilityLabel={COPY.newTaskSheet.title}
                  />
                  {/* Rotating example placeholder — hides once focused or once there's a value.
                      Gated by `visible` so the rotation timer doesn't run while the
                      always-mounted sheet is closed offscreen. */}
                  {visible && !titleFocused && title.length === 0 && (
                    <RotatingTitlePlaceholder
                      examples={COPY.newTaskSheet.titleExamples}
                      // Paused while Go out covers the form.
                      active={visible && !titleFocused && !onGoOut}
                      style={[styles.titlePlaceholder, { color: palette.muted }]}
                    />
                  )}
                </View>
                {line?.at === 'title' && (
                  <View style={styles.titleLine}><MissingLine at="title" line={line} /></View>
                )}
              </View>

              {/* ── POI question ── */}
              <View style={styles.questionBlock} onLayout={e => { placeY.current = e.nativeEvent.layout.y; }}>
                <Text style={[styles.questionLabel, { color: palette.text }]}>
                  {COPY.newTaskSheet.poiQuestion}
                </Text>
                <MissingLine at="place" line={line} />
              </View>

              {/* ── POI row: guess tile static, only the catalog scrolls ── */}
              <View
                testID="poi-row"
                style={[
                  styles.poiRow,
                  line?.at === 'place' && line.strong && [
                    styles.poiRowAsking,
                    { backgroundColor: palette.nearTint2, borderColor: palette.nearBorder },
                  ],
                ]}>
                {suggestionType !== null && <SuggestionTile
                  type={suggestionType}
                  label={suggestionLabel ?? ''}
                  selected={suggestionSelected}
                  touched={poiTouched}
                  onPress={() => {
                    // First tap on a still-live guess confirms it in place —
                    // poi already equals suggestionType, so it must NOT fall
                    // into the toggle-off branch below. Any later tap (once
                    // touched) behaves like an ordinary catalog tile toggle.
                    const isLiveGuess = !poiTouched && poi === suggestionType;
                    confirmPoi();
                    if (isLiveGuess) { return; }
                    setPoi(prev => prev !== null && poiSearchFamily(prev) === poiSearchFamily(suggestionType) ? null : suggestionType);
                  }}
                  palette={palette}
                />}
                <FlatList
                  key={alternatives.join()}
                  horizontal
                  data={[...new Set([...alternatives, ...QUICK_ACTIONABLE_POI_TYPES])]}
                  initialNumToRender={QUICK_ACTIONABLE_POI_TYPES.length}
                  keyExtractor={type => type}
                  keyboardShouldPersistTaps="handled"
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.carousel}
                  snapToInterval={POI_TILE_WIDTH + 10}
                  decelerationRate="fast"
                  style={styles.carouselMask}
                  renderItem={({ item: type }) => (
                    <PoiTile
                      type={type}
                      label={poiCatalogLabel(type)}
                      selected={poi === type}
                      match={alternatives.includes(type)}
                      onPress={() => {
                        confirmPoi();
                        setPoi(prev => prev === type ? null : type);
                      }}
                      palette={palette}
                    />
                  )}
                />
              </View>

              {/* ── "Swipe for more" hint — right-aligned, under the tiles ── */}
              {writing ? null : (
                <View style={styles.swipeHintRow}>
                  <Text style={[styles.quickPicksHint, { color: palette.faint }]}>
                    {COPY.newTaskSheet.swipeHint}
                  </Text>
                </View>
              )}

              {/* ── One place, or a whole walk (KAN-708) ── */}
              {asksAsYouGo(poi) ? (
                <View style={styles.asYouGo}>
                  <AsYouGoQuestion poi={poi!} value={asYouGo} onChange={value => { confirmPoi(); setAsYouGoPick({ poi: poi!, value }); }} />
                </View>
              ) : null}

              {/* ── No place picked: the full form knows more of them (KAN-704) ── */}
              {line?.at === 'place' && (
                <Pressable
                  onPress={handleMoreDetails}
                  disabled={line.silent}
                  style={[styles.morePlaces, line.silent && styles.morePlacesSilent]}
                  accessibilityRole="button"
                  accessibilityElementsHidden={line.silent}
                  importantForAccessibility={line.silent ? 'no-hide-descendants' : 'auto'}>
                  <Text style={[styles.morePlacesText, { color: palette.muted }]}>
                    {COPY.newTaskSheet.morePlaces}
                  </Text>
                </Pressable>
              )}

              {poi === 'restaurant' && (
                <View style={styles.foodTypeSection}>
                  <View style={styles.questionRow}>
                    <Text style={[styles.questionLabel, { color: palette.text }]}>
                      {COPY.newTaskSheet.subtypeQuestion}
                    </Text>
                    <Text style={[styles.questionOptional, { color: palette.faint }]}>
                      {COPY.newTaskSheet.catOptional}
                    </Text>
                  </View>
                  <View style={styles.foodTypePad}>
                  <FoodTypeSelector
                    selected={restaurantFoodType}
                    onSelect={food => { confirmPoi(); setRestaurantFoodTypeTouched(true); setRestaurantFoodType(food); }}
                  />
                  </View>
                </View>
              )}

              {poi !== null && poiSearchFamily(poi) === 'haircut' && (
                <View style={styles.foodTypeSection}>
                  <View style={styles.questionRow}>
                    <Text style={[styles.questionLabel, { color: palette.text }]}>
                      {COPY.newTaskSheet.subtypeQuestion}
                    </Text>
                    <Text style={[styles.questionOptional, { color: palette.faint }]}>
                      {COPY.newTaskSheet.catOptional}
                    </Text>
                  </View>
                  <View style={styles.foodTypePad}>
                  <HaircutPlaceSelector
                    selected={poi as HaircutPlace}
                    onSelect={place => {
                      confirmPoi();
                      setPoi(place);
                    }}
                  />
                  </View>
                </View>
              )}

              {poi === 'store' && (
                <View style={styles.foodTypeSection} ref={detailRef} onLayout={onDetailLayout}>
                  <View style={styles.questionBlock}>
                    <Text style={[styles.questionLabel, { color: palette.text }]}>
                      {COPY.newTaskSheet.storeDetailQuestion}
                    </Text>
                    <MissingLine at="shop" line={line} />
                  </View>
                  <View style={styles.storeDetailModePad}>
                    <StoreDetailModeSelector
                      value={storeDetailMode}
                      onSelect={mode => {
                        confirmPoi();
                        if (mode === 'type') {
                          setStoreDetailMode('type');
                          setPoiBrand(null);
                          setPoiBrandTouched(false);
                          setStoreSubtypeTouched(false);
                        } else {
                          setStoreDetailMode('brand');
                          setStoreSubtype(null);
                          setStoreSubtypeTouched(false);
                          // A deliberate mode change must not be overwritten by
                          // the title's automatic brand inference.
                          setPoiBrandTouched(true);
                        }
                      }}
                    />
                  </View>
                  <View style={[styles.foodTypePad, storeDetailMode === 'brand' && styles.storeBrandPad]}>
                    {storeDetailMode === 'type' ? (
                      <StoreSubtypeSelector
                        selected={storeSubtype}
                        suggested={suggestedStoreSubtype}
                        onSelect={subtype => {
                          confirmPoi();
                          setStoreSubtypeTouched(true);
                          setPoiBrand(null);
                          setPoiBrandTouched(false);
                          setStoreSubtype(subtype);
                        }}
                      />
                    ) : (
                      <StoreBrandInput
                        poiType="store"
                        selected={poiBrand}
                        placeholder={COPY.newTaskSheet.storeBrandPlaceholder}
                        unmatchedLabel={COPY.newTaskSheet.storeBrandUnknown}
                        onClear={() => {
                          confirmPoi();
                          setPoiBrand(null);
                          setPoiBrandTouched(true);
                        }}
                        onSelect={brand => {
                          confirmPoi();
                          setPoiBrandTouched(true);
                          setPoiBrand(brand);
                          setStoreSubtype(null);
                          setStoreSubtypeTouched(false);
                        }}
                      />
                    )}
                  </View>
                </View>
              )}

              {poi === 'financial_service' && (
                <View style={styles.foodTypeSection}>
                  <View style={styles.questionRow}>
                    <Text style={[styles.questionLabel, { color: palette.text }]}>
                      {COPY.newTaskSheet.subtypeQuestion}
                    </Text>
                    <Text style={[styles.questionOptional, { color: palette.faint }]}>
                      {COPY.newTaskSheet.catOptional}
                    </Text>
                  </View>
                  <View style={styles.foodTypePad}>
                    <FinancialServiceKindSelector selected={financialServiceKind} onSelect={handleFinancialServiceKindSelect} />
                  </View>
                </View>
              )}

              {/* Keyed: each is a new view, so each reports its own layout. */}
              {poi === 'bank' ? (
                <View key="bank" style={styles.foodTypeSection} ref={detailRef} onLayout={onDetailLayout}>
                  <View style={styles.questionBlock}>
                    <Text style={[styles.questionLabel, { color: palette.text }]}>
                      {COPY.newTaskSheet.brandQuestion}
                    </Text>
                    <MissingLine at="bank" line={line} />
                  </View>
                  <View style={[styles.foodTypePad, styles.storeBrandPad]}>
                    <StoreBrandInput
                      poiType="bank"
                      selected={poiBrand}
                      placeholder={COPY.newTaskSheet.bankBrandPlaceholder}
                      unmatchedLabel={COPY.newTaskSheet.bankBrandUnknown}
                      onClear={() => {
                        confirmPoi();
                        setPoiBrand(null);
                        setPoiBrandTouched(true);
                      }}
                      onSelect={brand => {
                        confirmPoi();
                        setPoiBrandTouched(true);
                        setPoiBrand(brand);
                      }}
                    />
                  </View>
                </View>
              ) : poiTypeRequiresBrand(poi) && (
                <View key="gym" style={styles.foodTypeSection} ref={detailRef} onLayout={onDetailLayout}>
                  <View style={styles.questionBlock}>
                    <Text style={[styles.questionLabel, { color: palette.text }]}>
                      {COPY.newTaskSheet.gymQuestion}
                    </Text>
                    <MissingLine at="gym" line={line} />
                  </View>
                  <View style={styles.storeDetailModePad}>
                    <StoreDetailModeSelector
                      value={gymChoice === 'any' ? 'type' : gymChoice === 'chain' ? 'brand' : 'name'}
                      labels={{
                        type: COPY.newTaskSheet.gymAny,
                        typeA11y: COPY.newTaskSheet.gymAnyA11y,
                        brand: COPY.newTaskSheet.gymChain,
                        brandA11y: COPY.newTaskSheet.gymChainA11y,
                        name: COPY.newTaskSheet.gymName,
                        nameA11y: COPY.newTaskSheet.gymNameA11y,
                      }}
                      onSelect={mode => {
                        confirmPoi();
                        if (mode === 'brand') {
                          setGymChoice('chain');
                          setPoiBrandTouched(false);
                          return;
                        }
                        setGymChoice(mode === 'name' ? 'name' : 'any');
                        setPoiBrand(null);
                        // A deliberate choice must not be overwritten by the
                        // title's automatic brand inference.
                        setPoiBrandTouched(true);
                      }}
                    />
                  </View>
                  {gymChoice === 'name' && (
                    // The same padding as the chain list and the Store brand
                    // field below the selector: 22 at the sides, 8 above.
                    <View style={[styles.foodTypePad, styles.storeBrandPad]} testID="gym-name-field">
                      <TextInput
                        style={[styles.titleInput, { backgroundColor: palette.surface, borderColor: palette.line, color: palette.text }]}
                        value={gymName}
                        onChangeText={name => { confirmPoi(); setGymName(name); }}
                        placeholder={COPY.newTaskSheet.gymNamePlaceholder}
                        placeholderTextColor={palette.muted}
                        autoCapitalize="words"
                        maxLength={GYM_NAME_MAX}
                        returnKeyType="done"
                        accessibilityLabel={COPY.newTaskSheet.gymNameInputA11y}
                      />
                    </View>
                  )}
                  {gymChoice === 'chain' && (
                    <View style={styles.foodTypePad}>
                      <BrandSelector
                        poiType={poi}
                        selected={poiBrand}
                        suggested={poiBrandTouched ? null : suggestedBrand}
                        onSelect={brand => {
                          confirmPoi();
                          setPoiBrandTouched(true);
                          setPoiBrand(brand);
                        }}
                      />
                    </View>
                  )}
                </View>
              )}

              {/* ── One already waiting for the same place (KAN-707) ── */}
              {together ? (
                <View style={styles.join} ref={joinRef} onLayout={onJoinLayout}>
                  <TwoAnswers
                    testID="join-question"
                    question={COPY.joinTasks.question(together.title)}
                    oneLine
                    answers={[
                      { value: true, label: COPY.joinTasks.yes },
                      { value: false, label: COPY.joinTasks.no },
                    ]}
                    value={apartFrom !== together.id}
                    onChange={yes => { confirmPoi(); setApartFrom(yes ? null : together.id); }}
                  />
                </View>
              ) : null}

              {/* ── A list, for the places people go to for several things (KAN-706).
                  After the question: whatever the answer, its things go where the task goes. ── */}
              {takesList(poi) && !listOpen ? (
                <View style={styles.listOffer}>
                  <Pressable
                    testID="list-offer"
                    style={[styles.listOfferRow, { borderColor: palette.line }]}
                    onPress={() => { confirmPoi(); setListOpen(true); }}
                    accessibilityRole="button">
                    <Text style={[styles.questionLabel, styles.listOfferLabel, { color: palette.text }]}>{listQuestion}</Text>
                    <PlusIcon color={palette.muted} size={18} />
                  </Pressable>
                </View>
              ) : null}
              {writing ? (
                <View testID="list-writing" style={styles.list} onLayout={e => { listY.current = e.nativeEvent.layout.y; if (listFocused.current && things.length === 0) { showListField(); } }}>
                  <Text style={[styles.questionLabel, { color: palette.text }]}>
                    {shopping ? COPY.taskList.heading : listQuestion}
                  </Text>
                  <View style={[styles.listField, { borderBottomColor: palette.nearBorder }]}>
                    <ListField
                      testID="list-field"
                      autoFocus
                      // Off while closed, as the title (KAN-677), and once saving: it would not be saved.
                      editable={visible && !submitting}
                      value={thing}
                      onChange={setThing}
                      onAdd={words => setThings(prev => [...prev, ...words])}
                      placeholder={things.length === 0 ? COPY.taskList.first : COPY.taskList.next}
                      onFocus={() => { listFocused.current = true; showListField(); }}
                      onBlur={() => { listFocused.current = false; }}
                    />
                  </View>
                  {/* Newest first, right under the field. */}
                  {things.map((words, i) => (
                    <View key={i} style={[styles.listLine, { borderBottomColor: palette.line }]}>
                      <Text style={[styles.listWords, { color: palette.text }]}>{words}</Text>
                      <Pressable
                        style={styles.listRemove}
                        onPress={() => setThings(prev => prev.filter((_, at) => at !== i))}
                        disabled={submitting}
                        accessibilityRole="button"
                        accessibilityLabel={COPY.taskList.removeA11y(words)}>
                        <CloseIcon color={palette.muted} size={15} />
                      </Pressable>
                    </View>
                  )).reverse()}
                </View>
              ) : null}

              {writing ? null : ctaRow}

              {writing ? null : <View style={[styles.bottomSpacer, { height: 28 + insets.bottom }]} />}
            </ScrollView>
            {/* While a list is written the buttons never scroll away (KAN-706). */}
            {writing ? (
              <View style={[styles.ctaPinned, { borderTopColor: palette.line, paddingBottom: keyboardHeight > 0 ? 12 : 28 + insets.bottom }]}>
                {ctaRow}
              </View>
            ) : null}
            </View>

            {goOutBody != null ? (
              <View testID="go-out-card" style={[StyleSheet.absoluteFill, !onGoOut && styles.hidden]}>
                <ScrollView
                  style={styles.goOutScroll}
                  // The same clearance To do keeps under its last row: nothing sits on the home indicator.
                  contentContainerStyle={{ paddingBottom: 28 + insets.bottom }}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}>
                  <View style={styles.goOutPad}>{goOutBody}</View>
                  <View style={[styles.bottomSpacer, { height: 28 + insets.bottom }]} />
                </ScrollView>
              </View>
            ) : null}
            </Animated.View>
          </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    );
  },
);

export default NewTaskSheet;

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Always-mounted overlay host — above TodayScreen (FAB zIndex 5). Inert when
  // closed via pointerEvents, so it never blocks the screen behind it.
  host: {
    zIndex: 50,
  },
  scrim: {
    zIndex: 10,
  },
  kavContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    zIndex: 11,
  },
  // KAN-526 — the tabs and the card move together; the frame carries the
  // slide and the height cap, the card carries the colour.
  sheetFrame: {
    maxHeight: '90%',
  },
  body: {
    flexShrink: 1,
  },
  hidden: {
    display: 'none',
  },
  // To do under Go out: still sets the height, never seen.
  underneath: {
    opacity: 0,
  },
  goOutScroll: {
    flex: 1,
  },
  // DayCard's own 16 pt padding + 6 = the sheet's 22 pt margin.
  goOutPad: {
    paddingHorizontal: 6,
  },
  sheet: {
    borderTopLeftRadius:  24,
    borderTopRightRadius: 24,
    flexShrink:           1,
    // No drop shadows (design spec) — a top border separates the sheet from
    // the scrim behind it instead. Color applied at the call site.
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  handleWrap: {
    alignItems:    'center',
    paddingTop:     8,
    paddingBottom:  4,
  },
  handle: {
    width:        36,
    height:        4,
    borderRadius:  2,
  },
  header: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: 22,
    paddingTop:         8,
    paddingBottom:     14,
  },
  headerTitle: {
    fontSize:      17,
    fontWeight:    '500',
    fontFamily:    'Geist-Medium',
    letterSpacing: -0.17,
  },
  headerLead: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  backBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  closeBtn: {
    width:          32,
    height:         32,
    borderRadius:   16,
    alignItems:     'center',
    justifyContent: 'center',
  },
  formScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  fieldPad: {
    paddingHorizontal: 22,
  },
  titleInputWrap: {
    position: 'relative',
  },
  titleInput: {
    fontSize:          16,
    fontFamily:        'Geist-Regular',
    paddingHorizontal: 16,
    paddingVertical:   14,
    borderRadius:      12,
    borderWidth:        1,
  },
  // Overlays the TextInput at the same inset the native placeholder would
  // sit at — derived from titleInput's own borderWidth(1) + padding(16/14),
  // not arbitrary values. Using a rounder spacing-scale number here would
  // shift the overlay 1px off from where typed text actually starts.
  titlePlaceholder: {
    position:          'absolute',
    left:               17, // borderWidth(1) + paddingHorizontal(16)
    top:                15, // borderWidth(1) + paddingVertical(14)
    right:              17,
    fontSize:           16,
    fontFamily:        'Geist-Regular',
  },
  // Sentence-case conversational question labels (KAN-148) — replace the
  // old all-caps micro-labels now that fields read as questions, not forms.
  questionRow: {
    flexDirection:     'row',
    alignItems:        'baseline',
    paddingHorizontal: 22,
    paddingTop:        20,
    paddingBottom:     10,
  },
  // A question that can have a line under it (KAN-704).
  questionBlock: {
    paddingHorizontal: 22,
    paddingTop:        20,
    paddingBottom:     10,
    gap:                4,
  },
  titleLine: {
    paddingTop: 6,
  },
  questionLabel: {
    fontSize:      15,
    fontWeight:    '500',
    fontFamily:    'Geist-Medium',
    letterSpacing: -0.15,
  },
  questionOptional: {
    fontSize:   13,
    fontFamily: 'Geist-Regular',
  },
  swipeHintRow: {
    flexDirection:     'row',
    justifyContent:    'flex-end',
    paddingHorizontal: 22,
    paddingTop:         2,
  },
  morePlaces: {
    paddingHorizontal: 22,
    paddingVertical:   12,
  },
  // Keeps its room while the guess is worked out again, like the line above the tiles.
  morePlacesSilent: {
    opacity: 0,
  },
  morePlacesText: {
    fontSize:   13,
    lineHeight: 18,
    fontFamily: 'Geist-Regular',
  },
  quickPicksHint: {
    fontSize:   11,
    fontFamily: 'Geist-Regular',
  },
  poiRow: {
    flexDirection:     'row',
    paddingLeft:        22,
    paddingBottom:       4,
    gap:                10,
  },
  asYouGo: {
    paddingHorizontal: 22,
    paddingTop:        12,
  },
  join: {
    paddingHorizontal: 22,
    paddingTop:        18,
  },
  // "Add it" was tapped with no place picked.
  poiRowAsking: {
    paddingVertical:   10,
    borderTopWidth:     1,
    borderBottomWidth:  1,
  },
  foodTypePad: {
    paddingLeft:   22,
    paddingTop:     8,
    paddingBottom:  2,
  },
  foodTypeSection: {
    paddingTop: 2,
  },
  storeBrandPad: {
    paddingRight: spacing.page,
  },
  storeDetailModePad: {
    paddingHorizontal: spacing.page,
  },
  carouselMask: {
    // Soft fade on the trailing edge via paddingRight on the content and overflow
  },
  carousel: {
    paddingRight: 22,
    gap:          10,
  },
  poiTile: {
    width:          POI_TILE_WIDTH,
    // Fixed height (fits the tallest variant: icon + label + hint) so a tile
    // never resizes when the "my guess?" hint appears/disappears on it, and
    // every tile in the row — suggestion or catalog — stays the same size.
    height:         84,
    borderRadius:   14,
    borderWidth:     1,
    alignItems:     'center',
    justifyContent: 'center',
    gap:             6,
    paddingTop:     12,
    paddingBottom:  10,
    paddingHorizontal: 4,
  },
  poiTileLabel: {
    fontSize:   11,
    fontFamily: 'Geist-Regular',
    textAlign:  'center',
    letterSpacing: 0.01,
  },
  // KAN-249 — dashed border marks a suggestion as distinct from a chosen POI.
  poiTileSuggested: {
    borderStyle: 'dashed',
  },
  poiTileHint: {
    fontSize:   9,
    fontFamily: fonts.families.regular,
    textAlign:  'center',
  },
  listOffer: { paddingHorizontal: 22, paddingTop: 16 },
  listOfferRow: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    gap:               12,
    minHeight:         48,
    borderTopWidth:    1,
    borderBottomWidth: 1,
  },
  listOfferLabel: { flex: 1 },
  list: { paddingHorizontal: 22, paddingTop: 14 },
  listField: { minHeight: 44, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  listLine: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    minHeight:         44,
    borderBottomWidth: 1,
  },
  listWords: { flex: 1, fontSize: 16, paddingVertical: 8, fontFamily: fonts.families.regular },
  listRemove: { width: 44, height: 44, marginRight: -13, alignItems: 'center', justifyContent: 'center' },
  ctaPinned: { borderTopWidth: 1 },
  ctaRowPinned: { paddingTop: 12 },
  ctaRow: {
    flexDirection:     'row',
    gap:               10,
    paddingHorizontal: 22,
    paddingTop:        24,
  },
  ctaGhost: {
    paddingHorizontal: 20,
    paddingVertical:   14,
    borderRadius:      12,
    borderWidth:        1,
    alignItems:        'center',
    justifyContent:    'center',
  },
  ctaGhostLabel: {
    fontSize:   14,
    fontWeight: '500',
    fontFamily: 'Geist-Medium',
  },
  ctaSubmit: {
    flex:           1,
    paddingVertical: 14,
    borderRadius:   12,
    alignItems:     'center',
    justifyContent: 'center',
  },
  ctaSubmitLabel: {
    fontSize:   15,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
  },
  bottomSpacer: {
    height: 28,
  },
});
