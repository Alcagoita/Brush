/**
 * TaskFormScreen — KAN-143 (create) / KAN-13 (edit)
 *
 * Full-screen task form. In create mode: POI-first; "Add it" saves, or says what is
 * missing (KAN-704). In edit mode: pre-populated, same layout.
 *
 * POI sources are mutually exclusive:
 *   (a) Free-text POI type (e.g. "bakery", "florist") → becomes task.poi
 *   (b) 4-column quick-pick grid of built-in POI types
 * Choosing one clears the other.
 *
 * Layout: sticky top bar + scrollable body + sticky bottom CTA.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  FlatList,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { categories as builtInCategories, categoryHues } from '../../theme/tokens';
import { getScreenKeyboardAvoidingBehavior } from '../../utils/keyboardAvoiding';
import { addTask, editListLines, updateTask, deleteTask, getCategories, addCategory } from '../../services/firestore';
import { deleteField } from '@react-native-firebase/firestore';
import { inferPoiForQuickAdd, learnFromUserEdit } from '../../services/poiLlm';
import { CakeIcon, CalendarIcon, ClockIcon, CloseIcon, PoiIcon } from '../../components/AppIcon';
import type { Category, PoiType, Task } from '../../types';
import { logTap } from '../../services/analytics';
import { QUICK_ACTIONABLE_POI_TYPES, isCatalogPoiType, poiCatalogLabel, poiSearchFamily } from '../../types';
import { todayISO, formatDateShort } from '../../utils/date';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { COPY } from '../../constants/copy';
import { showDialog } from '../../services/dialog';
import { confirmTaskAdded } from '../../services/taskAdded';
import { hasList, listPlace, newLines, takesList, withWords } from '../../services/taskList';
import { changeSharedList, hasRoom, isShared, listChangeBetween, newChangeId, sharedListProblem, TaskGoneError } from '../../services/sharedTasks';
import { useNoConnection } from '../../hooks/useNoConnection';
import TaskListEditor from '../../components/TaskListEditor';
import { useToastStore } from '../../store/toastStore';
import { useNewTaskSheetStore } from '../../store/newTaskSheetStore';
import { askLocationAfterTask } from '../../services/locationAccess';
import RotatingTitlePlaceholder from '../../components/RotatingTitlePlaceholder';
import MiniCalendar from '../../components/MiniCalendar';
import MiniTimePicker from '../../components/MiniTimePicker';
import FoodTypeSelector from '../../components/FoodTypeSelector';
import HaircutPlaceSelector, { type HaircutPlace } from '../../components/HaircutPlaceSelector';
import FinancialServiceKindSelector from '../../components/FinancialServiceKindSelector';
import { scheduleTaskReminder, cancelTaskReminder } from '../../services/notifications';
import { refreshDatedTaskHandoff } from '../../services/datedTaskHandoff';
import { isTaskFarAway, isTaskClosedNearby } from '../../services/takeMeThere';
import PlacePill from '../../components/PlacePill';
import { getTypeSuggestions } from './poiSuggestions';
import { PoiTile } from './PoiTile';
import { styles } from './styles';
import { POI_TILE_WIDTH } from '../../constants/poiTile';
import { localPoiLabel } from '../../services/poiTypeCache';
import { inferRestaurantFoodType, type RestaurantFoodType } from '../../services/restaurantFoodTypes';
import StoreSubtypeSelector from '../../components/StoreSubtypeSelector';
import StoreBrandInput from '../../components/StoreBrandInput';
import StoreDetailModeSelector from '../../components/StoreDetailModeSelector';
import BrandSelector from '../../components/BrandSelector';
import MissingLine from '../../components/MissingLine';
import { missingPlaceAnswer, useDetailTarget, useMissingAnswer, type MissingAnswer } from '../../hooks/useMissingAnswer';
import {
  inferStoreSubtype,
  type StoreSubtype,
} from '../../services/storeSubtypes';
import { findBrandInText, GYM_NAME_MAX, isCanonicalBrandForType, poiTypeAllowsAnyBrand, poiTypeRequiresBrand } from '../../services/brandDictionary';
import { inferFinancialServiceKind, type FinancialServiceKind } from '../../services/financialServiceKinds';
import { reportHandledError } from '../../services/crashlytics';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TaskFormParams {
  uid: string;
  task?: Task;
  initialDate?: string;
  initialTitle?: string;
  initialPoi?: string;
  initialRestaurantFoodType?: RestaurantFoodType;
  initialRestaurantFoodTypeExplicitlySelected?: boolean;
  initialFinancialServiceKind?: FinancialServiceKind;
  initialFinancialServiceKindExplicitlySelected?: boolean;
  initialStoreSubtype?: StoreSubtype;
  initialPoiBrand?: string;
  /** The quick-add sheet had "A chain" or "Your gym" chosen with nothing picked or typed yet (KAN-544). */
  initialGymChoice?: 'chain' | 'name';
  initialGymName?: string;
  initialStoreSubtypeExplicitlySelected?: boolean;
  initialPoiExplicitlySelected?: boolean;
  /** The list written in the quick to-do (KAN-706), saved with the new task. */
  initialList?: string[];
  /** The sheet it was written in, which keeps it until it is saved. */
  listSheet?: string;
}

interface WrittenList { list: NonNullable<Task['list']>; thing: string }

/** One answer to "where", passed on whole to the other side of a shared task (KAN-711). */
const PLACE_FIELDS = ['poi', 'poiBrand', 'poiNameQuery', 'storeSubtype', 'restaurantFoodType', 'financialServiceKind'] as const;

const NO_LIST: WrittenList = { list: {}, thing: '' };

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function TaskFormScreen() {
  const { palette }  = useTheme();
  const navigation   = useNavigation();
  const insets       = useSafeAreaInsets();
  const route        = useRoute<RouteProp<RootStackParamList, 'TaskForm'>>();

  const { uid, task: existingTask, initialDate, initialTitle, initialPoi, initialRestaurantFoodType, initialRestaurantFoodTypeExplicitlySelected, initialFinancialServiceKind, initialFinancialServiceKindExplicitlySelected, initialStoreSubtype, initialPoiBrand, initialGymChoice, initialGymName, initialStoreSubtypeExplicitlySelected, initialPoiExplicitlySelected, initialList, listSheet } = route.params;
  const isEdit = !!existingTask;
  const hasExplicitInitialPoi = Boolean(existingTask?.poi || initialPoiExplicitlySelected);

  // ── Form state ──────────────────────────────────────────────────────────────

  const [title,    setTitle]    = useState(existingTask?.title    ?? initialTitle ?? '');
  const [category, setCategory] = useState<string | null>(existingTask?.category ?? null);
  const [notes,    setNotes]    = useState(existingTask?.description ?? '');
  // The list inside the task and the words still in its field, one for each place
  // chosen here: another type starts empty, and going back brings the first one back (KAN-706).
  const [lists, setLists] = useState<ReadonlyMap<string, WrittenList>>(() => new Map([
    [listPlace(existingTask?.poi ?? initialPoi), { list: existingTask ? withWords(existingTask.list) : newLines(initialList ?? []), thing: '' }],
  ]));
  // Rotating title placeholder freezes permanently once the user taps the field (KAN-149).
  const [titleFocused, setTitleFocused] = useState(false);

  // Due date
  const [date, setDate] = useState<string | null>(() => {
    if (existingTask?.scheduledDate) { return existingTask.scheduledDate; }
    if (initialDate)        { return initialDate; }
    return null;
  });

  const [dateFieldOpen, setDateFieldOpen] = useState(false);

  // Time
  const [time, setTime] = useState<string>(existingTask?.time ?? '');
  const [timeFieldOpen, setTimeFieldOpen] = useState(false);

  // Birthday toggle (KAN-248) — edit-mode-only correction path for import
  // detection misses. Never shown/settable from the create flow.
  const [isBirthday, setIsBirthday] = useState(existingTask?.kind === 'birthday');
  const [addWaiting, setAddWaiting] = useState(false);

  const handleBirthdayToggle = useCallback((next: boolean) => {
    setAddWaiting(false);
    if (next) {
      showDialog({
        title: COPY.taskFormScreen.birthdayWarningTitle,
        body: COPY.taskFormScreen.birthdayWarningBody,
        actions: [
          { label: COPY.taskFormScreen.cancel },
          {
            label: COPY.taskFormScreen.birthdayWarningConfirm,
            kind: 'primary',
            onPress: () => {
              setIsBirthday(true);
              userTouchedPoiRef.current = true;
              setPoiKey(null);
              setCustomPoiType(null);
              setQuery('');
              setCategory('personal');
            },
          },
        ],
      });
    } else {
      showDialog({
        title: COPY.taskFormScreen.birthdayUnsetWarningTitle,
        body: COPY.taskFormScreen.birthdayUnsetWarningBody,
        actions: [
          { label: COPY.taskFormScreen.cancel, kind: 'primary' },
          { label: COPY.taskFormScreen.birthdayUnsetWarningConfirm, onPress: () => setIsBirthday(false) },
        ],
      });
    }
  }, []);

  // POI — two mutually exclusive sources
  const [poiKey,   setPoiKey]   = useState<PoiType | null>(
    isCatalogPoiType(existingTask?.poi)
      ? existingTask!.poi
      : isCatalogPoiType(initialPoi)
        ? initialPoi
        : null,
  );

  // Free-text POI type — mutually exclusive with poiKey.
  // query    = display text in the input (friendly label after a suggestion is picked)
  // customPoiType = resolved type key to save (e.g. "bus_station"); null while still typing
  const [query,         setQuery]         = useState(() => {
    if (existingTask?.poi && !isCatalogPoiType(existingTask.poi)) { return localPoiLabel(existingTask.poi); }
    if (initialPoi && !isCatalogPoiType(initialPoi)) { return localPoiLabel(initialPoi); }
    return '';
  });
  const [customPoiType, setCustomPoiType] = useState<string | null>(() => {
    if (existingTask?.poi && !isCatalogPoiType(existingTask.poi)) { return existingTask.poi; }
    if (initialPoi && !isCatalogPoiType(initialPoi)) { return initialPoi; }
    return null;
  });
  const [restaurantFoodType, setRestaurantFoodType] = useState<RestaurantFoodType | null>(
    existingTask?.poi === 'restaurant'
      ? existingTask.restaurantFoodType ?? null
      : initialPoi === 'restaurant' ? initialRestaurantFoodType ?? null : null,
  );
  const [restaurantFoodTypeTouched, setRestaurantFoodTypeTouched] = useState(
    // A value handed over with no word on who picked it counts as chosen.
    existingTask?.restaurantFoodType != null
      || (initialRestaurantFoodTypeExplicitlySelected ?? initialRestaurantFoodType != null),
  );
  const [financialServiceKind, setFinancialServiceKind] = useState<FinancialServiceKind | null>(
    existingTask?.poi === 'financial_service'
      ? existingTask.financialServiceKind ?? null
      : initialPoi === 'financial_service' ? initialFinancialServiceKind ?? null : null,
  );
  const [financialServiceKindTouched, setFinancialServiceKindTouched] = useState(
    Boolean(initialFinancialServiceKindExplicitlySelected),
  );
  const [storeSubtype, setStoreSubtype] = useState<StoreSubtype | null>(
    existingTask?.poi === 'store'
      ? existingTask.storeSubtype ?? null
      : initialPoi === 'store'
        ? initialStoreSubtype ?? null
        : null,
  );
  const [storeSubtypeTouched, setStoreSubtypeTouched] = useState(
    Boolean(existingTask?.storeSubtype || initialStoreSubtypeExplicitlySelected),
  );
  const [storeDetailMode, setStoreDetailMode] = useState<'type' | 'brand'>(() =>
    (existingTask?.poi === 'store' && Boolean(existingTask.poiBrand))
      || (initialPoi === 'store' && Boolean(initialPoiBrand))
      ? 'brand' : 'type',
  );
  const [poiBrand, setPoiBrand] = useState<string | null>(() =>
    poiTypeRequiresBrand(existingTask?.poi) || existingTask?.poi === 'store' ? existingTask?.poiBrand ?? null
      : poiTypeRequiresBrand(initialPoi) || initialPoi === 'store' ? initialPoiBrand ?? null : null,
  );
  // A saved gym task has its answer already, chain or none: a title that happens
  // to name a chain must not undo "Any gym" when the task is reopened (KAN-544).
  const [poiBrandTouched, setPoiBrandTouched] = useState(
    Boolean(existingTask?.poiBrand || initialPoiBrand || existingTask?.poi === 'gym'),
  );
  // A gym is any gym, or one chain (KAN-544). Bank has no such choice.
  const [gymChoice, setGymChoice] = useState<'any' | 'chain' | 'name'>(() => {
    if (existingTask?.poi === 'gym') {
      return existingTask.poiBrand ? 'chain' : existingTask.poiNameQuery ? 'name' : 'any';
    }
    if (initialPoi === 'gym') { return initialPoiBrand ? 'chain' : initialGymChoice ?? 'any'; }
    return 'any';
  });
  const [gymName, setGymName] = useState(existingTask?.poiNameQuery ?? initialGymName ?? '');
  const previousBrandPoiRef = useRef<string | null>(poiKey ?? customPoiType);
  const [focused,       setFocused]       = useState(false);
  const [suggestedPoi, setSuggestedPoi] = useState<string | PoiType[] | null>(
    existingTask?.poi ?? (hasExplicitInitialPoi ? null : initialPoi ?? null),
  );
  /** What the row shows first: as `suggestedPoi`, but it never changes once the row was touched. */
  const [rowGuess, setRowGuess] = useState<string | PoiType[] | null>(suggestedPoi);
  const rowTouchedRef = useRef(false);
  /** The title the guess answered for, and the same one render later, when the
   *  kind and brand that follow from it are filled in too (KAN-704). */
  const [answeredTitle, setAnsweredTitle] = useState<string | null>(null);
  const [guessedTitle, setGuessedTitle] = useState<string | null>(null);
  const [poiTouched, setPoiTouched] = useState(hasExplicitInitialPoi);
  const userTouchedPoiRef = useRef(hasExplicitInitialPoi);
  const confirmPoi = useCallback(() => {
    userTouchedPoiRef.current = true;
    rowTouchedRef.current = true;
    setPoiTouched(true);
    setAddWaiting(false);
  }, []);
  const inferenceRequestIdRef = useRef(0);
  // An existing or prefilled place can be saved before the title has been checked.
  const [checkedTitle, setCheckedTitle] = useState<string | null>(null);

  // Custom categories — one-shot fetch on mount (KAN-218). handleSaveNewCat
  // appends the newly created category locally rather than refetching.
  const [customCategories, setCustomCategories] = useState<Category[]>([]);
  useEffect(() => {
    getCategories(uid)
      .then(cats => setCustomCategories(cats.filter(c => !c.isBuiltIn)))
      .catch(err => reportHandledError('[TaskFormScreen] categories error', err));
  }, [uid]);

  // "Take me there" (KAN-279) — edit mode only. Only question the app asks
  // itself: is there NO place nearby that solves this task (its brand or
  // kind, not only its place type)? Synchronous, no location fetch — visibility never depends on a
  // permission/GPS round-trip. The actual position is only fetched at tap
  // time, right before opening Maps.
  const takeMeThereFar = isEdit && !!existingTask && !isBirthday
    && isTaskFarAway(existingTask);
  // KAN-616 — the top bar says which: closed close by, or far.
  const takeMeThereClosed = useMemo(
    () => takeMeThereFar && !!existingTask && isTaskClosedNearby(existingTask),
    [takeMeThereFar, existingTask],
  );

  // Inline new-category editor
  const [addingCat,   setAddingCat]   = useState(false);
  const [newCatName,  setNewCatName]  = useState('');
  const [newCatColor, setNewCatColor] = useState<string>(categoryHues[0]);
  const [newCatSaving, setNewCatSaving] = useState(false);

  const handleOpenNewCat = useCallback(() => {
    setNewCatName('');
    setNewCatColor(categoryHues[0]);
    setNewCatSaving(false);
    setAddingCat(true);
  }, []);

  const handleSaveNewCat = useCallback(async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) { return; }
    setNewCatSaving(true);
    try {
      const id = await addCategory(uid, { name: trimmed, color: newCatColor });
      // No live listener anymore (KAN-218) — append locally instead of refetching.
      setCustomCategories(prev => [...prev, { id, name: trimmed, color: newCatColor, isBuiltIn: false }]);
      setCategory(id);
      setAddingCat(false);
    } catch (err) {
      reportHandledError('[TaskFormScreen] addCategory error', err);
    } finally {
      setNewCatSaving(false);
    }
  }, [uid, newCatName, newCatColor]);

  // ── Submit ──────────────────────────────────────────────────────────────────

  const [submitting, setSubmitting] = useState(false);
  const titleRef = useRef<TextInput>(null);

  // ── Keeping Notes above the keyboard (KAN-369) ──────────────────────────────
  //
  // Notes is the last section of the scroll content, so an opening keyboard
  // lands right on top of it, and nothing moves it on its own: Android's
  // KeyboardAvoidingView is deliberately a no-op (windowSoftInputMode
  // adjustResize is meant to own the resize — see
  // getScreenKeyboardAvoidingBehavior) and automaticallyAdjustKeyboardInsets
  // is iOS-only.
  //
  // Scrolling alone is not enough, because the resize cannot be relied on:
  // under edge-to-edge the window keeps its full height and the keyboard
  // simply covers it, so there is no extra scroll range to move Notes into.
  // NewTaskSheet hit the same wall and moves itself off the keyboard metrics
  // (see its kbOffset) — do the same here.
  //
  // Rather than assume either behaviour, derive the overlap: the screen's own
  // box runs from the top of the window down by its measured height, and
  // keyboardDidShow reports where the keyboard's top edge lands. Pad the
  // content by whatever the keyboard reaches into that box, then scroll Notes
  // into view inside the lifted viewport. When the OS did resize the window,
  // the box already ends at the keyboard, the overlap clamps to 0 and this
  // stays inert — the double-compensation bug the hotfix warned about cannot
  // come back.
  const scrollRef       = useRef<ScrollView>(null);
  const notesOffsetRef  = useRef<number | null>(null);
  const notesFocusedRef = useRef(false);
  // Height of everything this screen draws — i.e. the app window's height.
  const screenHeightRef = useRef(0);
  const [keyboardInset, setKeyboardInset] = useState(0);

  const handleNotesLayout = useCallback((e: LayoutChangeEvent) => {
    notesOffsetRef.current = e.nativeEvent.layout.y;
  }, []);

  const handleLiftLayout = useCallback((e: LayoutChangeEvent) => {
    // Measured with the lift already applied, so add it back to recover the
    // unlifted height the next overlap calculation needs.
    screenHeightRef.current = e.nativeEvent.layout.height + keyboardInset;
  }, [keyboardInset]);

  const scrollNotesIntoView = useCallback(() => {
    const y = notesOffsetRef.current;
    if (y == null) { return; }
    // Leave the section label visible above the box.
    scrollRef.current?.scrollTo({ y: Math.max(y - 24, 0), animated: true });
  }, []);

  const handleNotesFocus = useCallback(() => {
    notesFocusedRef.current = true;
    scrollNotesIntoView();
  }, [scrollNotesIntoView]);

  // The same for the list: the line being written in, not always the first.
  const listTopRef = useRef(0);
  const listFocusRef = useRef<number | null>(null);
  const scrollListIntoView = useCallback(() => {
    if (listFocusRef.current === null) { return; }
    scrollRef.current?.scrollTo({ y: Math.max(listTopRef.current + listFocusRef.current - 24, 0), animated: true });
  }, []);
  const handleListFocus = useCallback((y: number) => {
    listFocusRef.current = y;
    scrollListIntoView();
  }, [scrollListIntoView]);
  const handleListBlur = useCallback(() => { listFocusRef.current = null; }, []);

  const handleNotesBlur = useCallback(() => {
    notesFocusedRef.current = false;
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', e => {
      // How far the keyboard reaches into the screen's own box. When the OS
      // resized the window, the box already ends at (or above) the keyboard
      // and this clamps to 0 — no double compensation.
      setKeyboardInset(Math.max(screenHeightRef.current - e.endCoordinates.screenY, 0));
      if (notesFocusedRef.current) { scrollNotesIntoView(); }
      scrollListIntoView();
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardInset(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollNotesIntoView, scrollListIntoView]);

  useEffect(() => {
    const myRequestId = ++inferenceRequestIdRef.current;
    setCheckedTitle(null);
    setAnsweredTitle(null);
    setGuessedTitle(null);
    const trimmed = title.trim();

    if (!userTouchedPoiRef.current) {
      // Title edits invalidate any still-unconfirmed inferred POI immediately,
      // so a stale guess never remains active while the next debounce runs.
      setPoiKey(null);
      setCustomPoiType(null);
      setQuery('');
      setSuggestedPoi(null);
    }

    if (!trimmed) {
      if (!userTouchedPoiRef.current) { setRowGuess(null); }
      return;
    }

    const timer = setTimeout(() => {
      if (inferenceRequestIdRef.current !== myRequestId) { return; }

      inferPoiForQuickAdd(trimmed)
        .then(suggestion => {
          if (inferenceRequestIdRef.current !== myRequestId) { return; }

          setCheckedTitle(trimmed);
          setAnsweredTitle(trimmed);
          // A guess that comes after a touch never moves the tiles, and no guess
          // never takes away the place this to-do already has.
          if (!rowTouchedRef.current && (suggestion || !userTouchedPoiRef.current)) { setRowGuess(suggestion); }
          if (!suggestion || Array.isArray(suggestion)) {
            setSuggestedPoi(suggestion);
            if (!userTouchedPoiRef.current) {
              setPoiKey(null);
              setCustomPoiType(null);
              setQuery('');
            }
            return;
          }

          setSuggestedPoi(suggestion);

          if (userTouchedPoiRef.current) { return; }

          if (isCatalogPoiType(suggestion)) {
            setPoiKey(suggestion);
            setCustomPoiType(null);
            setQuery('');
            return;
          }

          setPoiKey(null);
          setCustomPoiType(suggestion);
          setQuery(localPoiLabel(suggestion));
        })
        .catch(err => {
          reportHandledError('[TaskFormScreen] place suggestion failed', err);
          if (inferenceRequestIdRef.current !== myRequestId) { return; }
          // No guess is an answer too, or "Add it" would wait for ever.
          setAnsweredTitle(trimmed);
          if (userTouchedPoiRef.current) { return; }
          setRowGuess(null);
          setPoiKey(null);
          setCustomPoiType(null);
          setQuery('');
          setSuggestedPoi(null);
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [title]);

  // poi is required: quick-pick key → customPoiType (from suggestion) → raw query text
  const effectivePoi: string | null = poiKey ?? customPoiType ?? (query.trim() || null);
  const place = listPlace(effectivePoi);
  const { list, thing } = lists.get(place) ?? NO_LIST;
  const changeList = useCallback((change: (now: WrittenList) => Partial<WrittenList>) => {
    setLists(all => {
      const now = all.get(place) ?? NO_LIST;
      return new Map(all).set(place, { ...now, ...change(now) });
    });
  }, [place]);
  // KAN-711: the list of a shared task is changed on the server, for both.
  const noConnection = useNoConnection();
  const shared = !!existingTask && !isBirthday && isShared(existingTask);
  const listEnds = shared && hasList(existingTask) && listPlace(existingTask.poi) !== place;
  const [listProblem, setListProblem] = useState<string | null>(null);
  const offlineList = shared && noConnection;
  /** One a friend was sent holds only so many: at that, nothing more is offered. */
  const roomFor = (now: Task['list'], more = 1) => !existingTask || isBirthday || hasRoom({ ...existingTask, list: now }, more);
  const listFull = !roomFor(list);
  const cannotChangeList = listProblem
    ?? (offlineList ? COPY.taskList.needsConnection : listFull ? COPY.taskList.sharedFull : null);
  /** The words sent and not answered: sent again, they are the same line. */
  const sentThing = useRef<{ thing: string; lines: ReturnType<typeof newLines> } | null>(null);
  /** The change sent and not answered: the same one again keeps its id. */
  const sentChange = useRef<{ change: string; id: string } | null>(null);
  // KAN-580 review: typed text alone is saved only when it names a type of
  // ours. The rules refuse anything else, and since the save no longer waits
  // for the server, the form would close on a task that cannot sync.
  const poiSaveable = !!poiKey || !!customPoiType || isCatalogPoiType(effectivePoi);

  useEffect(() => {
    if (effectivePoi !== 'restaurant') {
      setRestaurantFoodType(null);
      setRestaurantFoodTypeTouched(false);
    }
    if (effectivePoi !== 'financial_service') {
      setFinancialServiceKind(null);
      setFinancialServiceKindTouched(false);
    }
    if (effectivePoi !== 'store') {
      setStoreSubtype(null);
      setStoreSubtypeTouched(false);
      setStoreDetailMode('type');
    }
    if (effectivePoi !== 'gym') { setGymChoice('any'); setGymName(''); }
    if (previousBrandPoiRef.current !== effectivePoi || (!poiTypeRequiresBrand(effectivePoi) && effectivePoi !== 'store')) {
      setPoiBrand(null);
      setPoiBrandTouched(false);
    }
    previousBrandPoiRef.current = effectivePoi;
  }, [effectivePoi]);

  // KAN-683: a title that names a food shows its pill, as a shop kind does.
  useEffect(() => {
    if (effectivePoi !== 'restaurant' || restaurantFoodTypeTouched) { return; }
    setRestaurantFoodType(inferRestaurantFoodType(title.trim()));
  }, [effectivePoi, restaurantFoodTypeTouched, title]);

  useEffect(() => {
    if (effectivePoi !== 'store' || storeDetailMode !== 'type' || storeSubtypeTouched) { return; }
    setStoreSubtype(inferStoreSubtype(title.trim()));
  }, [effectivePoi, storeDetailMode, storeSubtypeTouched, title]);

  useEffect(() => {
    if (effectivePoi !== 'financial_service' || financialServiceKindTouched) return;
    setFinancialServiceKind(current => current ?? inferFinancialServiceKind(title.trim()));
  }, [effectivePoi, financialServiceKindTouched, title]);

  const handleFinancialServiceKindSelect = useCallback((kind: FinancialServiceKind | null) => {
    confirmPoi();
    setFinancialServiceKindTouched(true);
    setFinancialServiceKind(kind);
  }, [confirmPoi]);

  const suggestedBrand = (poiTypeRequiresBrand(effectivePoi) || effectivePoi === 'store') ? findBrandInText(effectivePoi, title) : null;
    useEffect(() => {
      if ((!poiTypeRequiresBrand(effectivePoi) && effectivePoi !== 'store') || poiBrandTouched || (effectivePoi === 'store' && storeSubtypeTouched)) { return; }
      setPoiBrand(suggestedBrand);
      // A chain named in the title is a signal; its absence never undoes a choice.
      if (effectivePoi === 'gym' && suggestedBrand) { setGymChoice('chain'); }
      if (effectivePoi === 'store') {
        if (suggestedBrand) {
          setStoreSubtype(null);
          setStoreDetailMode('brand');
        } else {
          setStoreDetailMode('type');
        }
      }
  }, [effectivePoi, poiBrandTouched, storeSubtypeTouched, suggestedBrand]);

  // Suggestions shown while the user is actively typing (hidden once a suggestion is selected)
  const suggestions = !customPoiType && query.trim() ? getTypeSuggestions(query) : [];
  // After the effects above, so what they fill in arrives in the same render.
  useEffect(() => { setGuessedTitle(answeredTitle); }, [answeredTitle]);

  // Birthday tasks are exempt from the POI requirement (KAN-248) — date-shaped, not place-shaped.
  const missing = isBirthday ? null : missingPlaceAnswer({
    poi: poiSaveable ? effectivePoi : null, storeDetailMode, storeSubtype, poiBrand, gymChoice, gymName,
  });
  const canSubmit = title.trim().length > 0 && !missing;
  const alternatives = Array.isArray(rowGuess) ? rowGuess : [];
  const suggestionType = typeof rowGuess === 'string' ? rowGuess : null;
  const suggestionLabel = suggestionType
    ? (isCatalogPoiType(suggestionType) ? poiCatalogLabel(suggestionType) : localPoiLabel(suggestionType))
    : null;
  // KAN-475: a Barbershop/Hairdresser pill refines a Haircut guess.
  const suggestionSelected = suggestionType !== null && effectivePoi !== null
    && poiSearchFamily(effectivePoi) === poiSearchFamily(suggestionType);
  const liveSuggestion = suggestionSelected && !poiTouched;
  // A new title can suggest another place for a saved to-do: offered, not picked.
  const offeredSuggestion = isEdit && suggestionType !== null && !suggestionSelected && suggestionType !== existingTask?.poi;
  const suggestedStoreSubtype = effectivePoi === 'store' && storeSubtype && !storeSubtypeTouched && storeSubtype !== 'any'
    ? storeSubtype
    : null;

  const scrollToY = useCallback((y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(y - 12, 0), animated: true });
  }, []);

  const handleSave = useCallback(async () => {
    const trimmed = title.trim();
    if (!trimmed || missing || submitting) { return; }

    setSubmitting(true);
    try {
      const payload: Omit<Task, 'id' | 'createdAt' | 'completedAt'> = {
        title:    trimmed,
        done:     existingTask?.done ?? false,
        // None chosen is saved as none, never as "Personal" (KAN-705).
        ...(isBirthday ? { category: 'personal' } : category ? { category } : {}),
        ...(date ? {
          scheduledDate: date,
          originalScheduledDate: existingTask?.originalScheduledDate ?? existingTask?.scheduledDate ?? date,
        } : {}),
        ...(time.trim() ? { time: time.trim() } : {}),
        ...(isBirthday ? { kind: 'birthday' as const } : { poi: effectivePoi! }),
        ...(!isBirthday && effectivePoi === 'store' && storeDetailMode === 'type' && storeSubtype && storeSubtype !== 'any' ? { storeSubtype } : {}),
        ...(!isBirthday && effectivePoi === 'restaurant' && restaurantFoodType ? { restaurantFoodType } : {}),
        ...(!isBirthday && effectivePoi === 'financial_service' && financialServiceKind ? { financialServiceKind } : {}),
        ...(!isBirthday && (poiTypeRequiresBrand(effectivePoi) || effectivePoi === 'store')
          && !(poiTypeAllowsAnyBrand(effectivePoi) && gymChoice !== 'chain')
          && isCanonicalBrandForType(effectivePoi, poiBrand) ? { poiBrand: poiBrand! } : {}),
        ...(!isBirthday && poiTypeAllowsAnyBrand(effectivePoi) && gymChoice === 'name' && gymName.trim()
          ? { poiNameQuery: gymName.trim().slice(0, GYM_NAME_MAX) } : {}),
      };

      if (notes.trim()) {
        // notes stored as description for backwards compat with task model
        (payload as any).description = notes.trim();
      }

      // A line left with no words is a line taken out.
      if (sentThing.current?.thing !== thing) { sentThing.current = { thing, lines: newLines([thing]) }; }
      const things = isBirthday ? {} : Object.fromEntries(
        Object.entries({ ...list, ...sentThing.current.lines }).filter(([, line]) => line.text.trim()),
      );

      // Words left in the field with no room for them. One that is over already can still be made shorter.
      if (existingTask && !isBirthday && !hasRoom({ ...existingTask, list: things }, 0)
        && Object.keys(things).length > Object.keys(withWords(existingTask.list)).length) {
        setListProblem(COPY.taskList.sharedFull);
        scrollToY(listTopRef.current);
        return;
      }

      if (isEdit && existingTask) {
        // Toggling the birthday flag needs an explicit field delete on the
        // side that's turning off — updateDoc merges, it never clears a
        // field just because the new payload omits it.
        const updateData: Record<string, unknown> = { ...payload };
        // KAN-644: an edit never says whether the task is done. Only a brush or
        // an undo does, or a stale edit would un-brush it.
        delete updateData.done;
        if (isBirthday) {
          updateData.poi = deleteField();
          updateData.storeSubtype = deleteField();
          updateData.restaurantFoodType = deleteField();
          updateData.financialServiceKind = deleteField();
          updateData.poiBrand = deleteField();
          updateData.poiNameQuery = deleteField();
        } else if (existingTask.kind === 'birthday') {
          updateData.kind = deleteField();
        }
        if (!isBirthday && (effectivePoi !== 'store' || isCanonicalBrandForType('store', poiBrand))) {
          updateData.storeSubtype = deleteField();
        }
        if (!isBirthday && (effectivePoi !== 'restaurant' || !restaurantFoodType)) {
          updateData.restaurantFoodType = deleteField();
        }
        if (!isBirthday && (effectivePoi !== 'financial_service' || !financialServiceKind)) {
          updateData.financialServiceKind = deleteField();
        }
        // An edit that turns a chain gym into "any gym" has to clear the brand:
        // updateDoc merges, it never drops a field because the payload omits it.
        const gymNowAny = poiTypeAllowsAnyBrand(effectivePoi) && (gymChoice !== 'chain' || !isCanonicalBrandForType('gym', poiBrand));
        // The typed name goes the same way: only a gym on "Your gym" keeps one.
        if (!isBirthday && !(poiTypeAllowsAnyBrand(effectivePoi) && gymChoice === 'name' && gymName.trim())) {
          updateData.poiNameQuery = deleteField();
        }
        if (!isBirthday && (gymNowAny || (!poiTypeRequiresBrand(effectivePoi) && (effectivePoi !== 'store' || !isCanonicalBrandForType('store', poiBrand))))) {
          updateData.poiBrand = deleteField();
        }
        if (!payload.category) {
          updateData.category = deleteField();
        }
        // The things belonged to the place the task had: only the list on screen is saved.
        const samePlace = !isBirthday && listPlace(existingTask.poi) === listPlace(effectivePoi);
        if (!samePlace && (existingTask.list || Object.keys(things).length > 0)) {
          updateData.list = Object.keys(things).length > 0 ? things : deleteField();
        }
        if (!date) {
          updateData.scheduledDate = deleteField();
          updateData.originalScheduledDate = deleteField();
        }
        if (!time.trim()) {
          updateData.time = deleteField();
        }
        if (shared) {
          delete updateData.list;
          // Before the rest, which works offline: the list changes for both, or nothing does.
          const where = Object.fromEntries(PLACE_FIELDS
            .filter(key => typeof updateData[key] === 'string').map(key => [key, updateData[key] as string]));
          const change = listChangeBetween(existingTask.list, things, samePlace ? undefined : where);
          if (change) {
            setListProblem(null);
            const asked = JSON.stringify(change);
            if (sentChange.current?.change !== asked) { sentChange.current = { change: asked, id: newChangeId() }; }
            try {
              await changeSharedList(uid, existingTask.id, change, sentChange.current.id);
            } catch (err) {
              if (err instanceof TaskGoneError) {
                useToastStore.getState().showToast(COPY.friends.requestGone);
                navigation.goBack();
                return;
              }
              setListProblem(sharedListProblem(err)); // said on screen, with everything still there
              scrollToY(listTopRef.current);
              return;
            }
          }
          // Only what was changed here: the friend may have changed the rest meanwhile.
          const isAsBefore = (key: keyof Task) => (typeof updateData[key] === 'string' ? updateData[key] : undefined) === existingTask[key];
          if (change?.place || PLACE_FIELDS.every(isAsBefore)) { PLACE_FIELDS.forEach(key => { delete updateData[key]; }); }
          if (isAsBefore('title')) { delete updateData.title; }
          if (isAsBefore('description')) { delete updateData.description; }
        }
        await updateTask(uid, existingTask.id, updateData as Partial<Task>);
        if (samePlace && !shared) { editListLines(uid, existingTask.id, existingTask.list ?? {}, things); }
        logTap('task_edit', { category: payload.category ?? 'none' });
        void askLocationAfterTask(!!payload.poi);
        // A time reminder is valid only when both a date and a time remain.
        // Clearing either one must cancel the prior trigger explicitly.
        if (date && time.trim()) {
          await scheduleTaskReminder({
            taskId:    existingTask.id,
            taskTitle: trimmed,
            date,
            time:      time.trim(),
          }).catch(err => reportHandledError('[TaskFormScreen] reminder failed', err));
        } else {
          cancelTaskReminder(existingTask.id).catch(err => reportHandledError('[TaskFormScreen] cancel reminder failed', err));
        }
        // KAN-580: the handoff reads the day's tasks, which can wait on a weak
        // signal; the form closes without it.
        Promise.all([
          existingTask.scheduledDate
            ? refreshDatedTaskHandoff(uid, existingTask.scheduledDate)
            : Promise.resolve(),
          date && date !== existingTask.scheduledDate
            ? refreshDatedTaskHandoff(uid, date)
            : Promise.resolve(),
        ]).catch(err => reportHandledError('[TaskFormScreen] dated handoff failed', err));
      } else {
        const newTaskId = await addTask(uid, Object.keys(things).length > 0 ? { ...payload, list: things } : payload);
        if (listSheet) { useNewTaskSheetStore.getState().listSaved(listSheet); }
        logTap('task_create', { category: payload.category ?? 'none' });
        void confirmTaskAdded(!!payload.poi);
        if (date && time.trim()) {
          await scheduleTaskReminder({
            taskId:    newTaskId,
            taskTitle: trimmed,
            date,
            time:      time.trim(),
          }).catch(err => reportHandledError('[TaskFormScreen] reminder failed', err));
        }
        if (date) {
          refreshDatedTaskHandoff(uid, date).catch(err => reportHandledError('[TaskFormScreen] dated handoff failed', err));
        }
      }

      // Feed the user's title→POI choice back into the inference dictionary
      // (KAN-197) so future imports recognise it. The user is the source of
      // truth. Best-effort and non-blocking — never affects the save.
      // Picking one alternative for this task must not hide the rest next time.
      if (effectivePoi && checkedTitle === trimmed && !Array.isArray(suggestedPoi)) {
        // KAN-475: a haircut pill is learned as Haircut, never as the pill,
        // so "get a haircut" does not quietly become "barbershop" next time.
        learnFromUserEdit(uid, trimmed, poiSearchFamily(effectivePoi), 'en').catch(err => reportHandledError('[TaskFormScreen] learning a word failed', err));
      }

      navigation.goBack();
    } catch (err) {
      reportHandledError('[TaskFormScreen] save error', err);
    } finally {
      setSubmitting(false);
    }
  }, [checkedTitle, suggestedPoi, title, category, effectivePoi, missing, submitting, storeDetailMode, gymChoice, gymName, storeSubtype, restaurantFoodType, financialServiceKind, poiBrand, time, date, notes, uid, isEdit, existingTask, isBirthday, navigation, list, thing, listSheet, shared, scrollToY]);

  const placeY = useRef(0);
  const scrollToDetail = useCallback((y: number) => scrollToY(placeY.current + y), [scrollToY]);
  const { ref: detailRef, onLayout: onDetailLayout, reach: reachDetail } = useDetailTarget(scrollToDetail);
  const pointAt = useCallback((at: MissingAnswer) => {
    if (at === 'title') { titleRef.current?.focus(); return; }
    if (at === 'place') { scrollToY(placeY.current); return; }
    reachDetail();
  }, [scrollToY, reachDetail]);
  const { add, line } = useMissingAnswer({
    title,
    guessed: guessedTitle !== null && guessedTitle === title.trim(),
    missing,
    // Only what fits this title: the row can still show an earlier one's.
    matches: rowGuess === suggestedPoi ? alternatives.length : 0,
    waiting: addWaiting,
    setWaiting: setAddWaiting,
    save: handleSave,
    pointAt,
  });

  // ── Delete (edit mode only) ─────────────────────────────────────────────────

  const [deleting, setDeleting] = useState(false);

  const handleDelete = useCallback(() => {
    if (!existingTask) { return; }
    showDialog({
      title: COPY.taskFormScreen.deleteConfirmTitle,
      body: existingTask.title,
      actions: [
        { label: COPY.taskFormScreen.cancel, kind: 'primary' },
        {
          label: COPY.taskFormScreen.delete,
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteTask(uid, existingTask.id);
              // Best-effort — a notifee failure here must never block
              // navigation or be reported as a delete failure.
              cancelTaskReminder(existingTask.id).catch(err => reportHandledError('[TaskFormScreen] cancel reminder failed', err));
              if (existingTask.scheduledDate) {
                refreshDatedTaskHandoff(uid, existingTask.scheduledDate).catch(err => reportHandledError('[TaskFormScreen] dated handoff failed', err));
              }
              logTap('task_delete', { category: existingTask.category ?? 'none' });
              navigation.goBack();
            } catch (err) {
              reportHandledError('[TaskFormScreen] delete error', err);
              setDeleting(false);
            }
          },
        },
      ],
    });
  }, [uid, existingTask, navigation]);

  // ── Category list ───────────────────────────────────────────────────────────

  const allCategories: { id: string; label: string; color: string }[] = [
    ...Object.entries(builtInCategories).map(([key, val]) => ({
      id: key, label: val.label, color: val.color,
    })),
    ...customCategories.map(c => ({ id: c.id, label: c.name, color: c.color })),
  ];

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.bg }]}
      behavior={getScreenKeyboardAvoidingBehavior()}>

      {/* Everything the screen draws, lifted clear of the keyboard when the
          window itself did not move (KAN-369). */}
      <View
        testID="task-form-lift"
        onLayout={handleLiftLayout}
        style={[styles.lift, { paddingBottom: keyboardInset }]}>

      {/* ── Sticky top bar ── */}
      <View style={[
        styles.topBar,
        {
          paddingTop:        insets.top + 8,
          borderBottomColor: palette.line,
          backgroundColor:   palette.bg,
        },
      ]}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={COPY.taskFormScreen.goBackA11y}
          style={styles.backBtn}>
          <Text style={[styles.backLabel, { color: palette.muted }]}>‹</Text>
        </Pressable>
        <Text style={[styles.topBarTitle, { color: palette.text }]}>
          {isEdit ? COPY.taskFormScreen.editTaskTitle : COPY.newTaskSheet.title}
        </Text>
        {/* The slot keeps the title centred; the pill sits over its right edge. */}
        <View style={styles.topBarRight} />
        {takeMeThereFar ? (
          <View style={[styles.topBarPill, { top: insets.top + 8 }]} pointerEvents="box-none">
            <PlacePill task={existingTask!} closed={takeMeThereClosed} />
          </View>
        ) : null}
      </View>

      <ScrollView
        ref={scrollRef}
        testID="task-form-scroll"
        style={[styles.scrollView, { backgroundColor: palette.bg }]}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 120 },
        ]}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* ── Title — no section label (header + placeholder already ask it) ── */}
        <View style={styles.section}>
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
              onFocus={() => setTitleFocused(true)}
              returnKeyType="next"
              maxLength={200}
              accessibilityLabel={isEdit ? COPY.taskFormScreen.taskTitleA11y : COPY.newTaskSheet.title}
            />
            {/* Rotating example placeholder — same component as the quick sheet (KAN-148) */}
            {!isEdit && !titleFocused && title.length === 0 && (
              <RotatingTitlePlaceholder
                examples={COPY.newTaskSheet.titleExamples}
                active={!titleFocused}
                style={[styles.titlePlaceholder, { color: palette.muted }]}
              />
            )}
          </View>
          <MissingLine at="title" line={line} />
        </View>

        {/* ── Birthday toggle (KAN-248, edit-mode-only correction path) ── */}
        {isEdit && (
          <View style={styles.section}>
            <Pressable
              onPress={() => handleBirthdayToggle(!isBirthday)}
              style={styles.birthdayToggleRow}
              accessibilityRole="switch"
              accessibilityState={{ checked: isBirthday }}
              accessibilityLabel={COPY.taskFormScreen.birthdayToggleA11y}>
              <CakeIcon color={palette.muted} size={18} />
              <View style={styles.birthdayToggleText}>
                <Text style={[styles.questionLabel, { color: palette.text }]}>
                  {COPY.taskFormScreen.birthdayToggleLabel}
                </Text>
                <Text style={[styles.birthdayToggleSublabel, { color: palette.muted }]}>
                  {COPY.taskFormScreen.birthdayToggleSublabel}
                </Text>
              </View>
              <Switch
                value={isBirthday}
                onValueChange={handleBirthdayToggle}
                trackColor={{ false: palette.surface2, true: palette.accent }}
                thumbColor={palette.bg}
              />
            </Pressable>
          </View>
        )}

        {/* ── Where does this happen? ── */}
        {!isBirthday && (
        <View style={styles.section} onLayout={e => { placeY.current = e.nativeEvent.layout.y; }}>
          <View style={styles.questionBlock}>
            <Text style={[styles.questionLabel, { color: palette.text }]}>
              {COPY.newTaskSheet.poiQuestion}
            </Text>
            <MissingLine at="place" line={line} />
          </View>

          {/* Search field */}
          <View style={[
            styles.searchWrap,
            {
              backgroundColor: palette.surface,
              borderColor:     focused ? palette.nearBorder : palette.line,
            },
          ]}>
            <PoiIcon type="store" color={palette.faint} size={16} />
            <TextInput
              style={[styles.searchInput, { color: palette.text }]}
              placeholder={COPY.newTaskSheet.poiSearchPlaceholder}
              placeholderTextColor={palette.muted}
              value={query}
              onChangeText={v => {
                userTouchedPoiRef.current = true;
                rowTouchedRef.current = true;
                setAddWaiting(false);
                setQuery(v);
                setCustomPoiType(null); // user is typing freely again
                if (v) { setPoiKey(null); }
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              returnKeyType="done"
            />
            {!!query && (
              <Pressable
                onPress={() => { setQuery(''); setCustomPoiType(null); }}
                hitSlop={8}
                accessibilityLabel={COPY.taskFormScreen.clearSearchA11y}>
                <CloseIcon color={palette.muted} size={16} />
              </Pressable>
            )}
          </View>

          {/* Type suggestions dropdown */}
          {suggestions.length > 0 && (
            <View style={[styles.dropdown, { backgroundColor: palette.bg, borderColor: palette.line }]}>
              {suggestions.map((s, i) => (
                <Pressable
                  key={s.type}
                  style={[
                    styles.dropdownRow,
                    i < suggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: palette.line },
                  ]}
                  onPress={() => {
                    userTouchedPoiRef.current = true;
                    rowTouchedRef.current = true;
                    setAddWaiting(false);
                    setQuery(s.label);
                    setCustomPoiType(s.type);
                    setPoiKey(null);
                  }}>
                  <PoiIcon type={s.type} color={palette.muted} size={18} />
                  <Text style={[styles.dropdownLabel, { color: palette.text }]}>{s.label}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <View
            testID="poi-row"
            style={[
              styles.poiRow,
              line?.at === 'place' && line.strong && [
                styles.poiRowAsking,
                { backgroundColor: palette.nearTint2, borderColor: palette.nearBorder },
              ],
            ]}>
            {/* Only when there is a guess: never an empty tile (KAN-704). */}
            {suggestionType !== null && suggestionLabel && <Pressable
              onPress={() => {
                const isLiveGuess = !poiTouched && effectivePoi === suggestionType;
                confirmPoi();
                if (isLiveGuess) { return; }
                if (effectivePoi !== null && poiSearchFamily(effectivePoi) === poiSearchFamily(suggestionType)) {
                  setPoiKey(null);
                  setCustomPoiType(null);
                  setQuery('');
                  return;
                }
                if (isCatalogPoiType(suggestionType)) {
                  setPoiKey(suggestionType);
                  setCustomPoiType(null);
                  setQuery('');
                  logTap('poi_chip_tap', { poi_type: suggestionType });
                  return;
                }
                setPoiKey(null);
                setCustomPoiType(suggestionType);
                setQuery(localPoiLabel(suggestionType));
              }}
              accessibilityRole="radio"
              accessibilityLabel={liveSuggestion
                ? `${suggestionLabel}, ${COPY.newTaskSheet.poiSuggestionHint}`
                : `${suggestionLabel} ${COPY.newTaskSheet.poiSuggestionConfirmedSuffix}`}
              accessibilityState={{ selected: suggestionSelected }}
              style={[
                styles.poiTile,
                suggestionSelected && styles.poiTileSuggested,
                {
                  backgroundColor: liveSuggestion
                    ? palette.nearTint
                    : suggestionSelected ? palette.nearTint2 : palette.surface,
                  borderColor: suggestionSelected || offeredSuggestion ? palette.nearBorder : palette.line,
                },
              ]}>
              <PoiIcon
                type={suggestionType}
                color={suggestionSelected ? palette.nearText : palette.muted}
                size={22}
              />
              <Text
                style={[
                  styles.poiTileLabel,
                  { color: suggestionSelected ? palette.nearText : palette.muted },
                ]}
                numberOfLines={1}
                ellipsizeMode="tail">
                {suggestionLabel}
              </Text>
              {liveSuggestion && (
                <Text
                  style={[styles.poiTileHint, { color: palette.nearText }]}
                  numberOfLines={1}>
                  {COPY.newTaskSheet.poiSuggestionHint}
                </Text>
              )}
            </Pressable>}
            <FlatList
              key={alternatives.join()}
              data={[...new Set([...alternatives, ...QUICK_ACTIONABLE_POI_TYPES])]}
              initialNumToRender={QUICK_ACTIONABLE_POI_TYPES.length}
              keyExtractor={type => type}
              keyboardShouldPersistTaps="handled"
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.poiCarousel}
              snapToInterval={POI_TILE_WIDTH + 10}
              decelerationRate="fast"
              style={styles.poiCarouselMask}
              renderItem={({ item: type }) => (
                <PoiTile
                  type={type}
                  label={poiCatalogLabel(type)}
                  match={alternatives.includes(type)}
                  selected={effectivePoi === type}
                  onPress={() => {
                    confirmPoi();
                    const next = poiKey === type ? null : type;
                    setPoiKey(next);
                    if (next) {
                      setQuery('');
                      setCustomPoiType(null);
                      logTap('poi_chip_tap', { poi_type: type });
                    }
                  }}
                  palette={palette}
                />
              )}
            />
          </View>

          <View style={styles.swipeHintRow}>
            <Text style={[styles.quickPicksHint, { color: palette.faint }]}>
              {COPY.newTaskSheet.swipeHint}
            </Text>
          </View>

          {effectivePoi === 'restaurant' && (
            <View style={styles.subtypeSection}>
              <View style={styles.questionRow}>
                <Text style={[styles.questionLabel, { color: palette.text }]}>
                  {COPY.newTaskSheet.subtypeQuestion}
                </Text>
                <Text style={[styles.questionOptional, { color: palette.faint }]}>
                  {COPY.newTaskSheet.catOptional}
                </Text>
              </View>
              <FoodTypeSelector
                selected={restaurantFoodType}
                onSelect={food => { confirmPoi(); setRestaurantFoodTypeTouched(true); setRestaurantFoodType(food); }}
              />
            </View>
          )}

          {effectivePoi !== null && poiSearchFamily(effectivePoi) === 'haircut' && (
            <View style={styles.subtypeSection}>
              <View style={styles.questionRow}>
                <Text style={[styles.questionLabel, { color: palette.text }]}>
                  {COPY.newTaskSheet.subtypeQuestion}
                </Text>
                <Text style={[styles.questionOptional, { color: palette.faint }]}>
                  {COPY.newTaskSheet.catOptional}
                </Text>
              </View>
              <HaircutPlaceSelector
                selected={effectivePoi as HaircutPlace}
                onSelect={place => {
                  confirmPoi();
                  setPoiKey(place);
                  setCustomPoiType(null);
                  setQuery('');
                }}
              />
            </View>
          )}

          {effectivePoi === 'store' && (
            <View style={styles.subtypeSection} ref={detailRef} onLayout={onDetailLayout}>
              <View style={styles.questionBlock}>
                <Text style={[styles.questionLabel, { color: palette.text }]}>
                  {COPY.newTaskSheet.storeDetailQuestion}
                </Text>
                <MissingLine at="shop" line={line} />
              </View>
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
          )}

          {effectivePoi === 'financial_service' && (
            <View style={styles.subtypeSection}>
              <View style={styles.questionRow}>
                <Text style={[styles.questionLabel, { color: palette.text }]}>
                  {COPY.newTaskSheet.subtypeQuestion}
                </Text>
                <Text style={[styles.questionOptional, { color: palette.faint }]}>
                  {COPY.newTaskSheet.catOptional}
                </Text>
              </View>
              <FinancialServiceKindSelector selected={financialServiceKind} onSelect={handleFinancialServiceKindSelect} />
            </View>
          )}

          {/* Keyed: each is a new view, so each reports its own layout. */}
          {effectivePoi === 'bank' ? (
            <View key="bank" style={styles.subtypeSection} ref={detailRef} onLayout={onDetailLayout}>
              <View style={styles.questionBlock}>
                <Text style={[styles.questionLabel, { color: palette.text }]}>
                  {COPY.newTaskSheet.brandQuestion}
                </Text>
                <MissingLine at="bank" line={line} />
              </View>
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
          ) : poiTypeRequiresBrand(effectivePoi) && (
            <View key="gym" style={styles.subtypeSection} ref={detailRef} onLayout={onDetailLayout}>
              <View style={styles.questionBlock}>
                <Text style={[styles.questionLabel, { color: palette.text }]}>
                  {COPY.newTaskSheet.gymQuestion}
                </Text>
                <MissingLine at="gym" line={line} />
              </View>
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
              {gymChoice === 'name' && (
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
              )}
              {gymChoice === 'chain' && (
                <BrandSelector
                  poiType={effectivePoi}
                  selected={poiBrand}
                  suggested={poiBrandTouched ? null : suggestedBrand}
                  onSelect={brand => {
                    confirmPoi();
                    setPoiBrandTouched(true);
                    setPoiBrand(brand);
                  }}
                />
              )}
            </View>
          )}
        </View>
        )}

        {/* ── The list, where people go for several things (KAN-706) ── */}
        {cannotChangeList && listEnds && !takesList(effectivePoi) && Object.keys(list).length === 0 ? (
          <View style={styles.section} onLayout={e => { listTopRef.current = e.nativeEvent.layout.y; }}>
            <Text style={[styles.listNote, { color: palette.muted }]} accessibilityLiveRegion="polite">{cannotChangeList}</Text>
          </View>
        ) : null}
        {!isBirthday && (takesList(effectivePoi) || Object.keys(list).length > 0) && (
          <View style={styles.section} onLayout={e => { listTopRef.current = e.nativeEvent.layout.y; }}>
            <View style={styles.sectionLabelRow}>
              <Text style={[styles.sectionLabel, { color: palette.muted }]}>
                {effectivePoi === 'supermarket' || effectivePoi === 'mini_market' ? COPY.taskList.heading : COPY.taskList.offerOther}
              </Text>
            </View>
            <TaskListEditor
              list={list}
              onChange={update => { setListProblem(null); changeList(now => ({ list: update(now.list) })); }}
              words={thing}
              onWords={words => { setListProblem(null); changeList(() => ({ thing: words })); }}
              onFocusAt={handleListFocus}
              onBlur={handleListBlur}
              editable={!submitting}
              cannotAdd={cannotChangeList}
              closed={offlineList || listFull}
              canAdd={more => {
                const room = roomFor(list, more.length);
                if (!room) { setListProblem(COPY.taskList.sharedFull); }
                return room;
              }}
              locked={offlineList}
            />
          </View>
        )}

        {/* ── Which part of your life? (optional) ── */}
        {!isBirthday && (
        <View style={styles.section}>
          <View style={styles.questionRow}>
            <Text style={[styles.questionLabel, { color: palette.text }]}>
              {COPY.newTaskSheet.catQuestion}
            </Text>
            <Text style={[styles.questionOptional, { color: palette.faint }]}>
              {COPY.newTaskSheet.catOptional}
            </Text>
          </View>
          <View style={styles.categoryRow}>
            {allCategories.map(cat => {
              const active = category === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategory(active ? null : cat.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.categoryPill,
                    {
                      backgroundColor: active ? cat.color + '22' : palette.surface,
                      borderColor:     active ? cat.color       : palette.line,
                    },
                  ]}>
                  <View style={[styles.categoryDot, { backgroundColor: cat.color }]} />
                  <Text style={[styles.categoryLabel, { color: active ? cat.color : palette.text }]}>
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}

            {/* ＋ New chip */}
            {!addingCat && (
              <Pressable
                onPress={handleOpenNewCat}
                accessibilityRole="button"
                accessibilityLabel={COPY.taskFormScreen.createNewCategoryA11y}
                style={[styles.newCatChip, { borderColor: palette.line, backgroundColor: palette.surface }]}>
                <Text style={[styles.newCatChipLabel, { color: palette.muted }]}>＋ New</Text>
              </Pressable>
            )}
          </View>

          {/* Inline category editor */}
          {addingCat && (
            <View style={[styles.catEditor, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <View style={styles.catEditorRow}>
                <View style={[styles.catColorPreview, { backgroundColor: newCatColor }]} />
                <TextInput
                  style={[styles.catNameInput, { color: palette.text }]}
                  placeholder={COPY.taskFormScreen.categoryNamePlaceholder}
                  placeholderTextColor={palette.faint}
                  value={newCatName}
                  onChangeText={setNewCatName}
                  autoFocus
                  maxLength={40}
                />
              </View>
              <View style={styles.swatchRow}>
                {categoryHues.map(c => (
                  <Pressable
                    key={c}
                    onPress={() => setNewCatColor(c)}
                    style={[
                      styles.swatch,
                      { backgroundColor: c },
                      newCatColor === c && [styles.swatchSelected, { borderColor: palette.text }],
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: newCatColor === c }}
                  />
                ))}
              </View>
              <View style={styles.catEditorActions}>
                <Pressable
                  onPress={() => setAddingCat(false)}
                  style={[styles.catActionBtn, { borderColor: palette.line }]}
                  accessibilityRole="button">
                  <Text style={[styles.catActionLabel, { color: palette.muted }]}>{COPY.taskFormScreen.cancel}</Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveNewCat}
                  disabled={!newCatName.trim() || newCatSaving}
                  style={[
                    styles.catActionBtn,
                    styles.catActionBtnPrimary,
                    { backgroundColor: newCatName.trim() ? palette.text : palette.surface2 },
                  ]}
                  accessibilityRole="button">
                  <Text style={[
                    styles.catActionLabel,
                    { color: newCatName.trim() ? palette.bg : palette.muted },
                  ]}>
                    {newCatSaving ? 'Saving…' : 'Add category'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
        )}

        {/* ── Around when? (optional) ── */}
        <View style={styles.section}>
          <View style={styles.questionRow}>
            <Text style={[styles.questionLabel, { color: palette.text }]}>
              {COPY.newTaskSheet.timeQuestion}
            </Text>
            <Text style={[styles.questionOptional, { color: palette.faint }]}>
              {COPY.newTaskSheet.timeOptional}
            </Text>
          </View>
          <View style={styles.scheduleRow}>
            {/* Date */}
            <Pressable
              style={[
                styles.scheduleField,
                { backgroundColor: palette.surface, borderColor: dateFieldOpen ? palette.text : palette.line },
              ]}
              onPress={() => setDateFieldOpen(o => !o)}
              accessibilityRole="button"
              accessibilityLabel={COPY.newTaskSheet.timeQuestion}>
              <CalendarIcon color={palette.faint} size={16} />
              <Text style={[styles.scheduleInput, { color: date ? palette.text : palette.muted, fontVariant: ['tabular-nums'] }]}>
                {date
                  ? (date === todayISO() ? `Today · ${formatDateShort(date)}` : formatDateShort(date))
                  : COPY.newTaskSheet.datePlaceholder}
              </Text>
              {date && (
                <Pressable
                  onPress={(e) => { e.stopPropagation(); setDate(null); setDateFieldOpen(false); setTime(''); }}
                  style={styles.clearTimeBtn}
                  hitSlop={15}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.newTaskSheet.clearDateA11y}>
                  <CloseIcon color={palette.faint} size={14} />
                </Pressable>
              )}
            </Pressable>
            {/* Time */}
            <Pressable
              style={[
                styles.scheduleField,
                { backgroundColor: palette.surface, borderColor: timeFieldOpen ? palette.text : palette.line },
              ]}
              onPress={() => { if (date) { setTimeFieldOpen(o => !o); } }}
              disabled={!date}
              accessibilityRole="button"
              accessibilityLabel={COPY.newTaskSheet.timeQuestion}>
              <ClockIcon color={palette.faint} size={16} />
              <Text style={[
                styles.scheduleInput,
                { color: time ? palette.text : palette.muted, fontVariant: ['tabular-nums'] },
              ]}>
                {date ? (time || COPY.newTaskSheet.timePlaceholder) : COPY.newTaskSheet.datePlaceholder}
              </Text>
              {time.length > 0 && (
                <Pressable
                  onPress={(e) => { e.stopPropagation(); setTime(''); setTimeFieldOpen(false); }}
                  style={styles.clearTimeBtn}
                  hitSlop={15}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.newTaskSheet.clearTimeA11y}>
                  <CloseIcon color={palette.faint} size={14} />
                </Pressable>
              )}
            </Pressable>
          </View>
          {dateFieldOpen && (
            <MiniCalendar
              value={date ?? todayISO()}
              minimumDate={todayISO()}
              onChange={iso => { setDate(iso); setDateFieldOpen(false); }}
            />
          )}
          {timeFieldOpen && (
            <MiniTimePicker
              value={time || null}
              onChange={hhmm => setTime(hhmm)}
            />
          )}
        </View>

        {/* ── NOTES section ── */}
        <View style={styles.section} onLayout={handleNotesLayout}>
          <View style={styles.sectionLabelRow}>
            <Text style={[styles.sectionLabel, { color: palette.muted }]}>{COPY.taskFormScreen.notesLabel}</Text>
            <Text style={[styles.sectionLabelOptional, { color: palette.faint }]}>
              {' '}{COPY.taskFormScreen.notesOptional}
            </Text>
          </View>
          <TextInput
            testID="task-form-notes"
            style={[
              styles.notesInput,
              {
                backgroundColor: palette.surface,
                borderColor:     palette.line,
                color:           palette.text,
              },
            ]}
            placeholder={COPY.taskFormScreen.notesPlaceholder}
            placeholderTextColor={palette.muted}
            value={notes}
            onChangeText={setNotes}
            onFocus={handleNotesFocus}
            onBlur={handleNotesBlur}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            maxLength={2000}
          />
        </View>

        {/* ── Delete button (edit mode only) ── */}
        {isEdit && existingTask && (
          <Pressable
            onPress={handleDelete}
            disabled={deleting || submitting}
            style={({ pressed }) => [
              styles.deleteBtn,
              (deleting || pressed) && { opacity: 0.6 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={COPY.taskFormScreen.deleteTaskA11y}>
            <Text style={[styles.deleteBtnLabel, { color: palette.danger }]}>
              {deleting ? 'Deleting…' : 'Delete task'}
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {/* ── Sticky bottom CTA ── */}
      <View
        testID="task-form-cta"
        style={[
          styles.bottomCta,
          {
            borderTopColor:    palette.line,
            backgroundColor:   palette.bg,
            // The home-indicator gap is the OS keyboard's own space once it is
            // open — keeping it would leave a dead strip above the keys.
            paddingBottom:     (keyboardInset > 0 ? 0 : insets.bottom) + 16,
          },
        ]}>
        <Text style={[styles.ctaHelper, { color: canSubmit ? palette.muted : palette.faint }]}>
          {isEdit
            ? (canSubmit ? 'Ready to save' : '')
            : (canSubmit ? 'Ready to add' : COPY.newTaskSheet.footerHint)}
        </Text>
        <Pressable
          onPress={add}
          disabled={submitting}
          style={[
            styles.ctaBtn,
            {
              backgroundColor: submitting ? palette.surface2 : palette.text,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={isEdit ? 'Save changes' : COPY.newTaskSheet.cta}
          accessibilityState={{ disabled: submitting }}>
          <Text style={[
            styles.ctaBtnLabel,
            { color: submitting ? palette.muted : palette.bg },
          ]}>
            {submitting
              ? (isEdit ? 'Saving…' : COPY.newTaskSheet.ctaSubmitting)
              : (isEdit ? 'Save changes' : COPY.newTaskSheet.cta)}
          </Text>
        </Pressable>
      </View>
      </View>
    </KeyboardAvoidingView>
  );
}
