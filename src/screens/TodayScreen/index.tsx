/**
 * TodayScreen — KAN-45
 *
 * Pure rendering component (KAN-59). All data state, Firestore subscriptions,
 * proximity engine, and battery monitoring are owned by useTodayScreen.
 * This file contains only:
 *   - Auth / display-name derivation
 *   - Reanimated scroll/animation logic (see useCollapseAnimation)
 *   - JSX render
 *
 * Layout (top → bottom):
 *   1. Sticky Header (zIndex 3)           — avatar, greeting, bell
 *   2. Collapsible Ring Section (zIndex 2) — scroll-driven A→B collapse
 *   3. Nearby Card                        — KAN-46
 *   4. Task list                          — KAN-15
 *
 * Scroll collapse:  k = clamp(scrollY / 90, 0, 1)
 *
 * k=0 (rest)        k=1 (collapsed)
 * diameter  184     112
 * stroke     11      10
 * left       (screen–184)/2    22
 * height    240     150
 * caption   opaque  transparent   (fades over k 0→0.625)
 * counter   hidden   visible       (fades over k 0.45→0.91)
 *
 * Animation: react-native-reanimated — all interpolations run on the UI thread.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BellIcon, ChevronRightIcon, CloseIcon, NavigateIcon, PinIcon, PlusIcon, RefreshIcon, SuitcaseIcon, UsersIcon } from '../../components/AppIcon';
import ScrRotatingNudge from '../../components/ScrRotatingNudge';
import Animated from 'react-native-reanimated';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import Header from '../../components/Header';
import Lantern from '../../components/Lantern';
import TaskRow from '../../components/TaskRow';
import NearbyCard from '../../components/NearbyCard';
import { nearbyCardHasContent } from '../../services/nearbyContent';
import MallNearbyCard from '../../components/MallNearbyCard';
import { useMallCard } from '../../hooks/useMallCard';
import ErrandBundleCard from '../../components/ErrandBundleCard';
import TripSuggestionCard from '../../components/TripSuggestionCard';
import NewTaskSheetHost from '../../components/NewTaskSheetHost';
import DaySection from '../../components/day/DaySection';
import DayCardRow from '../../components/day/DayCardRow';
import FadeIn from '../../components/day/FadeIn';
import { dayBeforeRow } from '../../services/dayBefore';
import { comingUpWinner, resolveTripSoon } from '../../services/tripSoon';
import { tripAreaOnPhone } from '../../services/habitatCache';
import { useOutingDay } from '../../hooks/useOutingDay';
import { useTripOffer } from '../../hooks/useTripOffer';
import { useClusterRow } from '../../hooks/useClusterRow';
import { useLookingLine } from '../../hooks/useLookingLine';
import { useNotificationRow } from '../../hooks/useNotificationRow';
import { useHomeQuestion } from '../../hooks/useHomeQuestion';
import { useLocationRow } from '../../hooks/useLocationRow';
import { useUpdateRow } from '../../hooks/useUpdateRow';
import { openStore, useUpdateNeeded } from '../../services/appUpdate';
import { openLocationSettings } from '../../services/locationAccess';
import ClusterRow from '../../components/ClusterRow';
import { clusterRowCoversFooter } from '../../services/clusterRow';
import QuietRow from '../../components/QuietRow';
import { pickQuietRow, quietSlotFreeFor, type QuietRowCandidate } from '../../services/quietRow';
import { useOwnPhoto } from '../../store/ownPhotoStore';
import { sharedInboxRow } from '../../services/sharedInboxRow';
import { useUnplannedDay } from '../../hooks/useUnplannedDay';
import { useTripTaskCleanup } from '../../hooks/useTripTaskCleanup';
import { distanceFromHome } from '../../services/home';
import { getCurrentDialog, showDialog } from '../../services/dialog';
import { useNewTaskSheetStore } from '../../store/newTaskSheetStore';
import { useFavouriteCallStore } from '../../store/favouriteCallStore';
import FavouriteNearSheet from '../../components/FavouriteNearSheet';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { useTodayScreen } from '../../hooks/useTodayScreen';
import { splitWantedToday } from '../../hooks/useTodayScreen/wantedToday';
import { useLanternState } from '../../hooks/useLanternState';
import { useLanternHint } from '../../hooks/useLanternHint';
import { logTap } from '../../services/analytics';
import { useAreaCoverageNotice } from '../../hooks/useAreaCoverageNotice';
import { useBatterySaverActive } from '../../services/battery';
import { useHighAccuracyUntil } from '../../services/highAccuracy';
import { useHighAccuracyUpkeep } from '../../hooks/useHighAccuracyUpkeep';
import { resolveLanternNotice, showDayOut } from '../../utils/lantern';
import { useLanternCalls, useLanternCallShownLog } from '../../hooks/useLanternCalls';
import { brandKey } from '../../services/places';
import { consumePlacesDirty, consumeTasksDirty } from '../../services/taskMutationSignal';
import { COPY } from '../../constants/copy';
import { formatDateShort, localDateISO } from '../../utils/date';
import type { TripPlannerStart } from '../../hooks/useTripPlanner';
import {
  SECTION_H_REST,
  buildEmptyMessages,
  DEBUG_SHOW_LIST,
  DEBUG_SHOW_NEARBY,
  DEBUG_SHOW_RING,
  DEBUG_SIMPLE_ROWS,
  DEBUG_MINIMAL,
} from './constants';
import { nearbyCardRows, placesForTask, taskHasNearbyPlace } from '../../services/nearbyContent';
import type { NearbyPlace } from '../../services/maps';
import type { Task } from '../../types';
import { seeIt, seenLines, seenRowLine } from '../../services/seenMarks';
import { hasList } from '../../services/taskList';
import { useCollapseAnimation } from './useCollapseAnimation';
import { SkeletonRow } from './SkeletonRow';
import { styles } from './styles';
import { reportHandledError } from '../../services/crashlytics';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Today'>;

export default function TodayScreen() {
  const { palette, language } = useTheme();
  const insets      = useSafeAreaInsets();
  const navigation  = useNavigation<Nav>();

  // ── Auth / display info ──────────────────────────────────────────────────────
  const user        = getAuth().currentUser;
  const ownPhoto    = useOwnPhoto(user);
  const uid         = user?.uid;
  const displayName = user?.displayName ?? user?.email?.split('@')[0] ?? 'there';

  // ── ViewModel hook (KAN-59) ──────────────────────────────────────────────────
  const {
    tasks,
    isLoading,
    isRefreshing,
    error,
    refresh,
    ensureCurrentDay,
    currentDay,
    trips,
    firstSession,
    nearbyPoiType,
    poiPlaces,
    leisurePlaces,
    placeContext,
    placesKnown,
    refreshPlacesKnown,
    coords,
    permissionGranted,
    customCategories,
    inboxCount,
    requests,
    handleToggle,
    looking,
    noAnswer,
    unansweredIds,
    refreshProximity,
    errandBundle,
    errandBundleLeisure,
    dismissErrandBundle,
    tripSuggestion,
    dismissTripSuggestion,
  } = useTodayScreen(uid);

  const [nearbyHasContent, setNearbyHasContent] = useState(false);

  // ── A day out on its day (KAN-415): a section above the list, never a mode ──
  // KAN-416: the engine's own places, so the day can keep the ones it passed.
  const outingDay = useOutingDay(uid, coords, handleToggle, refresh, poiPlaces, leisurePlaces);
  const { reload: reloadDays, reloadIfNewDay } = outingDay;
  // KAN-532: the memory of a day nobody set up, looked for on each focus.
  const unplanned = useUnplannedDay(uid, outingDay.outings, outingDay.loaded, outingDay.today, outingDay.keepDay);
  const lookUnplanned = unplanned.look;
  const dayId = outingDay.day?.id ?? null;
  // Today's list refreshes; the day's section re-reads with it.
  const refreshAll = useCallback(async () => {
    await Promise.all([refresh(), reloadDays()]);
  }, [refresh, reloadDays]);
  // KAN-601: trip tasks are brought in line with their trips when the app is opened.
  useTripTaskCleanup(uid, coords != null, refreshAll);
  // The midnight and foreground refreshes re-read the list (a new tasks
  // array); the day's section follows them when the date changed.
  useEffect(() => { reloadIfNewDay(); }, [tasks, reloadIfNewDay]);

  // Refresh tasks on focus — but only when a real mutation happened
  // somewhere since the last load (a task edited/added/deleted, a shared
  // task accepted, an import, a toggle from CalendarScreen). Every task
  // write marks taskMutationSignal at its source (services/firestore/
  // tasks.ts, friends.ts, import.ts); refresh() otherwise did 10 parallel
  // Firestore reads on every single return to this screen regardless of
  // whether anything had changed (KAN-285 follow-up).
  // Skip the very first focus — SplashScreen already preloaded data.
  const hasFocusedOnce = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!hasFocusedOnce.current) { hasFocusedOnce.current = true; return; }
    void ensureCurrentDay();
    if (consumeTasksDirty()) { void refreshAll(); } else { reloadIfNewDay(); }
    // KAN-509 — a favourite starred or forgotten on the Places screen.
    if (consumePlacesDirty()) { refreshPlacesKnown().catch(err => reportHandledError('[TodayScreen] places refresh failed', err)); }
    lookUnplanned();
  }, [ensureCurrentDay, refreshAll, reloadIfNewDay, lookUnplanned, refreshPlacesKnown]));

  // ── New Task sheet open trigger ───────────────────────────────────────────────
  // Visibility lives in useNewTaskSheetStore, NOT screen state. `openSheet` is
  // read via getState() (no subscription) so opening never re-renders this
  // screen; the sheet itself is rendered by NewTaskSheetHost which subscribes.
  const openSheet = useCallback(() => useNewTaskSheetStore.getState().open(), []);

  // ── Scroll-driven header collapse (KAN-157) ───────────────────────────────────
  // Reused unmodified (KAN-301 AC12). captionStyle is the rest-layer opacity,
  // collapsedStyle the collapsed-layer opacity — fed straight to the Lantern's
  // two crossfade layers. ringWrapStyle (the old ring scale) is no longer used.
  const { scrollHandler, collapsed, bgStyle, captionStyle, collapsedStyle } = useCollapseAnimation();

  // ── Lantern — persistent place-familiarity header (KAN-301) ───────────────────
  const lanternState = useLanternState(placeContext, coords, permissionGranted);
  // KAN-595 — what the Lantern draws; every rule below reads lanternState.
  const lanternShown = showDayOut(lanternState, outingDay.state === 'live' ? outingDay.day?.destination ?? null : null);
  // KAN-349 — the other half of what the Lantern says about here: the zone
  // flexes to explain a building or degraded area, and the same hook owns the
  // re-check that keeps that explanation's promise.
  const { notice: areaNotice } = useAreaCoverageNotice(coords, refreshProximity);
  const batterySaver = useBatterySaverActive();
  // KAN-521 — looks after an open high-accuracy window.
  useHighAccuracyUpkeep(uid);
  const highAccuracyOpen = useHighAccuracyUntil() != null;
  // KAN-508 — the first-days hint: after the first session, a few opens, or
  // until the first tap on the light.
  const lanternResolved = lanternState.kind === 'home' || lanternState.kind === 'outside'
    || lanternState.kind === 'mall' || lanternState.kind === 'trip';
  const lanternHint = useLanternHint(uid, firstSession, lanternResolved);
  const { onLanternTap } = lanternHint;
  // KAN-509 — the light calls when it has news: a favourite close by.
  const lanternCalls = useLanternCalls({
    uid, lantern: lanternState.kind, areaNotice, coords, nearby: poiPlaces, tasks, places: placesKnown,
  });

  // ── Task display order: undone first, done at bottom ─────────────────────────
  // Memoized so a nearby-data change (which leaves `tasks` untouched) doesn't
  // produce a new array identity and re-render every memoized TaskRow (KAN-156).
  const sortedTasks = useMemo(
    () => [...tasks].sort((a, b) => {
      if (a.done === b.done) { return 0; }
      return a.done ? 1 : -1;
    }),
    [tasks],
  );

  // ── Mall Nearby card (KAN-514) — null outside a centre or without its inventory ──
  const centreCard = useMallCard(placeContext, sortedTasks, placesKnown.favourites, dayId);
  // The centre is remembered: with location off, it may be long behind.
  const mallCard = permissionGranted ? centreCard : null;

  // The day's things sit in its section, above the rest of the list — moved,
  // not hidden. Nearby and the mall card still get every task.
  // KAN-506: what the user set for today sits on top, under its own header;
  // the rest stays in the FlatList. Nearby, isFar and One trip still read
  // sortedTasks, every task.
  const { wantedToday, rest: listTasks } = useMemo(
    () => splitWantedToday(dayId ? sortedTasks.filter(t => t.outingId !== dayId) : sortedTasks, currentDay),
    [sortedTasks, dayId, currentDay],
  );
  const openDay = useCallback(() => {
    if (dayId) { navigation.navigate('Day', { outingId: dayId }); }
  }, [navigation, dayId]);

  // ── The quiet-row slot (KAN-504): below Nearby, above the list, at most one
  // row. Each row is a candidate; pickQuietRow decides in the one order kept in
  // services/quietRow.ts.
  // KAN-530 — the days before a day out.
  const upcomingDay = outingDay.upcoming;
  const upcomingRow = useMemo(() => {
    if (!upcomingDay) { return null; }
    const count = tasks.filter(t => t.outingId === upcomingDay.id && !t.done).length;
    return dayBeforeRow(upcomingDay, outingDay.today, count, language);
  }, [upcomingDay, tasks, outingDay.today, language]);
  const openUpcoming = useCallback(() => {
    // A waiting day is edited on the Go out card, as from the Trips tab (KAN-417).
    if (upcomingDay) { useNewTaskSheetStore.getState().open({ tab: 'goOut', editOutingId: upcomingDay.id }); }
  }, [upcomingDay]);

  // KAN-507 — a learned trip that starts within three days. Shares the
  // "coming up" level with the day out: the one starting first shows.
  const tripSoon = useMemo(() => resolveTripSoon(trips, currentDay, tripAreaOnPhone), [trips, currentDay]);
  const comingUp = comingUpWinner(upcomingRow?.date ?? null, tripSoon?.startDate ?? null);
  const openTrips = useCallback(() => {
    logTap('places_open', { via: 'trip_row' });
    navigation.navigate('Places', { tab: 'trips' });
  }, [navigation]);

  // KAN-505 — a friend brushed a to-do your way: the highest in the slot.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- COPY reads the current language
  const friendRow = useMemo(() => sharedInboxRow(requests), [requests, language]);
  const openSharedInbox = useCallback(() => navigation.navigate('SharedTaskInbox'), [navigation]);

  // KAN-641 — location is off, and an open task has a place.
  const hasPlaceTask = tasks.some(t => !t.done && t.kind !== 'birthday' && !!t.poi);
  const { row: locationRow, off: locationOff, ask: askLocation } = useLocationRow({ uid, tasksLoading: isLoading, hasPlaceTask });

  // KAN-682 — something asked for a newer Brush. `nearby`: the search for places did.
  const { row: updateRow, hidden: updateRowHidden } = useUpdateRow();
  const searchNeedsUpdate = useUpdateNeeded().nearby;

  // KAN-524 — far from home, outside a centre: "On a trip?" In the slot
  // right after the friend and location rows. Its three answers go to the trip planner, which
  // begins at the step the answer decides with this place already filled in.
  const startTripPlanner = useCallback(
    (params: { prefillStartDate: string; start: TripPlannerStart }) => navigation.push('TripPlanner', params),
    [navigation],
  );
  const tripOffer = useTripOffer({
    uid,
    lantern: lanternState.kind,
    areaName: lanternState.kind === 'outside' ? lanternState.cityName : null,
    coords,
    homeDistanceM: coords ? distanceFromHome(coords) : null,
    trips,
    // Until the gate knows, it is treated as the first session: no flash of the row.
    firstSession: !firstSession.known || firstSession.isFirstSession,
    // Go out has the day: the two never ask at once.
    dayOutToday: outingDay.hasDayToday,
    slotFree: quietSlotFreeFor('tripOffer', [updateRow ? { kind: 'update' } : null, friendRow ? { kind: 'friend' } : null, locationRow ? { kind: 'location' } : null]),
    startPlanner: startTripPlanner,
  });

  // KAN-532 — the memory of a day nobody set up.
  const upperRows: QuietRowCandidate[] = [];
  if (updateRow) { upperRows.push({ kind: 'update' }); }
  if (friendRow) { upperRows.push({ kind: 'friend' }); }
  if (locationRow) { upperRows.push({ kind: 'location' }); }
  if (tripOffer) { upperRows.push({ kind: 'tripOffer' }); }
  if (comingUp) { upperRows.push({ kind: 'comingUp' }); }
  if (unplanned.row) { upperRows.push({ kind: 'unplannedDay' }); }
  // KAN-504 — when Nearby is silent: the Lantern's line, and the cluster row.
  // Read from this render's scan, the same rule the cards render from, never
  // from their last effect report.
  const nearbyShowsSomething = mallCard ? mallCard.rows.length > 0 : nearbyCardHasContent(sortedTasks, poiPlaces);
  // KAN-720 — only about tasks with an answer: one just added is not "far" yet.
  const answeredTasks = useMemo(() => tasks.filter(task => !unansweredIds.has(task.id)), [tasks, unansweredIds]);
  const nearbySilent = !nearbyShowsSomething && !errandBundle;
  const cluster = useClusterRow({
    coords,
    lantern: lanternState.kind,
    areaNotice: areaNotice != null || searchNeedsUpdate,
    tasks: answeredTasks,
    nearbySilent,
    favourites: placesKnown.favourites,
  });
  // Not in a centre, where "close by" is not how I look, nor before I know where the user is.
  const { line: lookingLine, tryAgain } = useLookingLine({
    waiting: nearbySilent && permissionGranted && !mallCard && unansweredIds.size > 0
      && (lanternState.kind === 'home' || lanternState.kind === 'outside' || lanternState.kind === 'trip'),
    looking,
    noAnswer,
    search: refreshProximity,
  });

  // ── The one line under the word, and the light's press (KAN-508, KAN-509) ──
  const lanternNotice = resolveLanternNotice({
    updateNeeded: searchNeedsUpdate && permissionGranted,
    areaNotice,
    lookingLine,
    // Not while the user has asked me to look closely: I am not looking less.
    // Nor with location off: I am not looking at all.
    batterySaver: batterySaver && !highAccuracyOpen && permissionGranted,
    nothingInCentre: mallCard?.nothingToSolve ?? false,
    firstDaysHint: lanternHint.show && lanternResolved,
    favouriteNear: lanternCalls.favourite != null,
    // The whole list, so not while one task is unanswered.
    nothingNear: cluster.sentence && unansweredIds.size === 0,
    // KAN-616 — what matches close by is closed: say that, not "nothing".
    closedNear: cluster.closedNear.size > 0,
  });
  const closedNearIds = cluster.closedNear;
  const lanternCall = lanternNotice === 'favouriteNear' ? lanternCalls.favourite : null;
  useLanternCallShownLog(lanternNotice, lanternCall ? brandKey(lanternCall.poiType, lanternCall.name) : null);
  const lanternCallOn = lanternCall != null;
  const { dismissFavourite } = lanternCalls;
  // KAN-620 — the favourite the Lantern is calling about, shared with Places
  // I know, and its sheet. The sheet closes by itself when the call ends.
  // The sheet belongs to the call that opened it: a call that ends or is
  // replaced takes its sheet with it, and the next one starts closed.
  const [favouriteSheetKey, setFavouriteSheetKey] = useState<string | null>(null);
  const notTodayFavourite = useCallback(() => {
    setFavouriteSheetKey(null);
    dismissFavourite();
  }, [dismissFavourite]);
  const favouriteCallKey = lanternCall?.key ?? null;
  useEffect(() => {
    useFavouriteCallStore.getState().publish(lanternCall, notTodayFavourite);
  }, [lanternCall, notTodayFavourite]);
  useEffect(() => {
    setFavouriteSheetKey(key => (key === favouriteCallKey ? key : null));
  }, [favouriteCallKey]);
  useEffect(() => () => { useFavouriteCallStore.getState().publish(null, () => {}); }, []);
  const openFavouriteSheet = useCallback(() => {
    logTap('favourite_near_open', { from: 'lantern' });
    setFavouriteSheetKey(favouriteCallKey);
  }, [favouriteCallKey]);
  const onLanternPress = useCallback(() => {
    onLanternTap();
    logTap('places_open', { via: lanternCallOn ? 'lantern_call' : 'lantern' });
    navigation.navigate('Places');
  }, [navigation, onLanternTap, lanternCallOn]);
  // KAN-678 — "Where's home?" takes turns with the area until it is answered.
  // Never over a favourite close by or what I owe the user about this area
  // (that line also names Google Maps, so it must stay).
  const { ask: homeUnanswered, decline: declineHome } = useHomeQuestion(uid);
  const canAskHome = homeUnanswered && lanternShown.kind === 'outside' && !areaNotice && !lanternCallOn
    && lanternNotice !== 'updateNeeded' && !lookingLine;
  const askHome = useCallback(() => {
    if (getCurrentDialog()) { return; }
    showDialog({
      title: COPY.home.askTitle,
      body: COPY.home.askBody,
      actions: [
        { label: COPY.home.askYes, kind: 'primary', onPress: () => navigation.navigate('HomeAddress') },
        { label: COPY.home.askNo, onPress: declineHome },
      ],
    });
  }, [navigation, declineHome]);
  // KAN-656 — Android sends nothing until the user has said yes.
  const { row: notificationRow, off: notificationsOff } = useNotificationRow({
    uid,
    locationAllowed: permissionGranted,
  });
  const quietKind = pickQuietRow<QuietRowCandidate>([
    ...upperRows,
    notificationRow ? { kind: 'notifications' } : null,
    cluster.row ? { kind: 'cluster' } : null,
  ])?.kind ?? null;
  const unplannedRow = quietKind === 'unplannedDay' ? unplanned.row : null;
  const markUnplannedOpened = unplanned.opened;
  const openUnplanned = useCallback(() => {
    if (!unplannedRow) { return; }
    markUnplannedOpened(unplannedRow.outing.id);
    navigation.navigate('Day', { outingId: unplannedRow.outing.id });
  }, [unplannedRow, markUnplannedOpened, navigation]);
  // KAN-505 — also shown over the empty state: a to-do can be waiting with
  // nothing yet on the list.
  const friendRowView = useMemo(() => (quietKind === 'friend' && friendRow ? (
    <FadeIn key="friend-row">
      <QuietRow
        testID="friend-row"
        icon={<UsersIcon color={palette.muted} size={16} />}
        title={friendRow.title}
        subtitle={friendRow.subtitle}
        trailing={<ChevronRightIcon color={palette.faint} size={14} strokeWidth={1.8} />}
        a11yLabel={COPY.today.sharedRowA11y(friendRow.title, friendRow.subtitle)}
        onPress={openSharedInbox}
      />
    </FadeIn>
  ) : null), [quietKind, friendRow, palette, openSharedInbox]);
  // KAN-524 — also over the empty state, like the friend row.
  const tripOfferView = useMemo(() => (quietKind === 'tripOffer' && tripOffer ? (
    <FadeIn key="trip-offer-row">
      <QuietRow
        testID="trip-offer-row"
        icon={<SuitcaseIcon color={palette.muted} size={16} />}
        title={tripOffer.line}
        action={(
          <Pressable
            testID="trip-offer-dismiss"
            style={styles.rowAction}
            onPress={tripOffer.dismiss}
            accessibilityRole="button"
            accessibilityLabel={COPY.tripOffer.dismissA11y}>
            <CloseIcon color={palette.faint} size={14} />
          </Pressable>
        )}
        a11yLabel={COPY.tripOffer.rowA11y(tripOffer.line)}
        onPress={tripOffer.open}
      />
    </FadeIn>
  ) : null), [quietKind, tripOffer, palette]);
  // KAN-507 — like the friend row, also over the empty state.
  const tripRowView = useMemo(() => (quietKind === 'comingUp' && comingUp === 'trip' && tripSoon ? (
    <FadeIn key={`trip-soon-${tripSoon.id}`}>
      <QuietRow
        testID="trip-soon-row"
        icon={<SuitcaseIcon color={palette.muted} size={16} />}
        title={COPY.tripPlanner.tripUpcomingRowLabel(tripSoon.destination)}
        subtitle={tripSoon.endDate
          ? COPY.tripPlanner.tripUpcomingRowSubtitle(formatDateShort(tripSoon.endDate))
          : COPY.tripPlanner.tripUpcomingRowSubtitleOpen}
        trailing={<ChevronRightIcon color={palette.faint} size={14} strokeWidth={1.8} />}
        a11yLabel={COPY.tripPlanner.tripSoonA11y(tripSoon.destination)}
        onPress={openTrips}
      />
    </FadeIn>
  // eslint-disable-next-line react-hooks/exhaustive-deps -- COPY reads the current language
  ) : null), [quietKind, comingUp, tripSoon, palette, openTrips, language]);
  // KAN-682 — also over the empty state.
  const updateRowView = useMemo(() => (quietKind === 'update' && updateRow ? (
    <FadeIn key="update-row">
      <QuietRow
        testID="update-row"
        icon={<RefreshIcon color={palette.muted} size={16} />}
        title={COPY.appUpdate.title}
        subtitle={COPY.appUpdate.subtitle}
        action={(
          <Pressable
            testID="update-row-dismiss"
            style={styles.rowAction}
            onPress={updateRow.hide}
            accessibilityRole="button"
            accessibilityLabel={COPY.appUpdate.dismissA11y}>
            <CloseIcon color={palette.faint} size={14} />
          </Pressable>
        )}
        a11yLabel={COPY.appUpdate.rowA11y}
        onPress={updateRow.open}
      />
    </FadeIn>
  // eslint-disable-next-line react-hooks/exhaustive-deps -- COPY reads the current language
  ) : null), [quietKind, updateRow, palette, language]);
  const locationRowView = useMemo(() => (quietKind === 'location' && locationRow ? (
    <FadeIn key="location-row">
      <QuietRow
        testID="location-row"
        icon={<PinIcon color={palette.muted} size={16} />}
        title={COPY.locationRow.title}
        subtitle={COPY.locationRow.subtitle}
        action={(
          <Pressable
            testID="location-row-dismiss"
            style={styles.rowAction}
            onPress={locationRow.hide}
            accessibilityRole="button"
            accessibilityLabel={COPY.locationRow.dismissA11y}>
            <CloseIcon color={palette.faint} size={14} />
          </Pressable>
        )}
        a11yLabel={`${COPY.locationRow.title}. ${COPY.locationRow.subtitle}`}
        onPress={locationRow.turnOn}
      />
    </FadeIn>
  // eslint-disable-next-line react-hooks/exhaustive-deps -- COPY reads the current language
  ) : null), [quietKind, locationRow, palette, language]);
  const notificationRowView = useMemo(() => (quietKind === 'notifications' && notificationRow ? (
    <FadeIn key="notification-row">
      <QuietRow
        testID="notification-row"
        icon={<BellIcon color={palette.muted} size={16} />}
        title={COPY.notificationRow.title}
        subtitle={COPY.notificationRow.subtitle}
        action={(
          <Pressable
            testID="notification-row-dismiss"
            style={styles.rowAction}
            onPress={notificationRow.decline}
            accessibilityRole="button"
            accessibilityLabel={COPY.notificationRow.dismissA11y}>
            <CloseIcon color={palette.faint} size={14} />
          </Pressable>
        )}
        a11yLabel={`${COPY.notificationRow.title} ${COPY.notificationRow.subtitle}`}
        onPress={notificationRow.accept}
      />
    </FadeIn>
  // eslint-disable-next-line react-hooks/exhaustive-deps -- COPY reads the current language
  ) : null), [quietKind, notificationRow, palette, language]);
  const clusterRow = quietKind === 'cluster' ? cluster.row : null;

  // ── "One trip for all of these" entry row (KAN-281) ───────────────────────────
  // Pure sync check against data already in memory — no Firestore, no network,
  // nothing async. Visible when there's more than one open POI task AND at
  // least one of them isn't already covered by the Nearby card (same
  // hero+grey `poiPlaces` set each row's `isFar` indicator checks). Tasks
  // that are all already nearby don't need a trip — that's what the Nearby
  // card is for.
  //
  // Needs a task that an answer says is not nearby (KAN-720): before one,
  // poiPlaces is just its {} default, and the button would show and then be
  // yanked away moments later.
  //
  // Also needs a position to start the trip from (KAN-563): without one the
  // tap has nowhere to route from, and a row that does nothing when tapped
  // shouldn't be there at all.
  //
  // KAN-504: with the cluster row offering exactly the same tasks, the footer
  // would be the same offer twice, so it steps aside. Covering more tasks, it
  // is a different offer and stays.
  const oneTripVisible = useMemo(() => {
    if (!coords) { return false; }
    const eligible = sortedTasks.filter(t => !t.done && t.kind !== 'birthday' && t.poi);
    if (eligible.length < 2) { return false; }
    if (clusterRowCoversFooter(clusterRow, eligible)) { return false; }
    return eligible.some(t => !unansweredIds.has(t.id) && !taskHasNearbyPlace(t, poiPlaces));
  }, [unansweredIds, coords, sortedTasks, poiPlaces, clusterRow]);

  // Stable row-press handler — an inline arrow here would change identity every
  // render and defeat React.memo on TaskRow.
  const handleTaskPress = useCallback(
    (t: typeof tasks[number]) => {
      // KAN-713: a done task can't be changed, only looked at.
      if (t.done) { navigation.navigate('DoneTask', { task: t }); return; }
      // KAN-706: a list opens as a list; "Change" there opens the form.
      // KAN-708: once something is marked it can't be changed, only looked at.
      if (seenLines(t).length > 0) { navigation.navigate('DoneTask', { task: t }); return; }
      if (hasList(t)) { navigation.navigate('TaskList', { taskId: t.id }); return; }
      navigation.navigate('TaskForm', { uid: uid ?? '', task: t });
    },
    [navigation, uid],
  );
  // KAN-708: read through refs, so the card keeps one handler across location ticks.
  const placesRef = useRef(poiPlaces);
  placesRef.current = poiPlaces;
  const handleSeen = useCallback((task: Task, place: NearbyPlace) => {
    seeIt(uid ?? '', task, place, t => placesForTask(t, placesRef.current[t.poi!] ?? [])[0]);
  }, [uid]);
  /** KAN-706: the tasks whose things the card above already shows. */
  const onCardIds = useMemo(
    () => new Set((mallCard ? mallCard.rows : nearbyCardRows(sortedTasks, poiPlaces).heroEntries).map(shown => shown.task.id)),
    [mallCard, sortedTasks, poiPlaces],
  );

  // KAN-245 — acting on the trip suggestion resolves it, same as an explicit
  // dismiss: it shouldn't still be sitting there when the user comes back.
  const handleTripSuggestionPress = useCallback(() => {
    if (!tripSuggestion) { return; }
    navigation.push('TripPlanner', {
      prefillStartDate: localDateISO(new Date(tripSuggestion.dateISO)),
      prefillDestinationQuery: tripSuggestion.place,
    });
    dismissTripSuggestion();
  }, [navigation, tripSuggestion, dismissTripSuggestion]);

  // ── Empty state flag ──────────────────────────────────────────────────────────
  const isBusy = isLoading || isRefreshing;
  // A day out shown on Today keeps the list open, even with nothing else waiting.
  const isEmpty = !isBusy && !error && tasks.length === 0 && !outingDay.day;

  // ── Virtualized task list (KAN-157 follow-up) ─────────────────────────────────
  // The active list can hold every undated task plus dated tasks whose selected
  // day has not passed — potentially dozens. Rendering them all eagerly in a
  // .map() inside a ScrollView meant every proximity tick re-rendered the whole
  // animation-heavy list, saturating the JS thread (buttons dead). FlatList
  // virtualizes: only on-screen rows mount, and stable props keep React.memo
  // intact so a location update never re-renders rows it didn't change.
  const renderTask = useCallback(
    ({ item }: { item: typeof tasks[number] }) => (
      DEBUG_SIMPLE_ROWS ? (
        <View style={styles.rowPad}>
          <Text style={[styles.debugRowText, { color: palette.text }]}>{item.title}</Text>
        </View>
      ) : (
      <View style={styles.rowPad}>
        <TaskRow
          task={item}
          // Narrow the prop: only the matching row ever sees a non-null type, so
          // every other row keeps a stable `null` across location ticks and its
          // memo holds (no re-render).
          nearbyPoiType={item.poi && item.poi === nearbyPoiType ? nearbyPoiType : null}
          // KAN-279 — quiet nav-arrow indicator: this task's POI isn't in
          // the Nearby list at all (same hero+grey set NearbyCard renders
          // from poiPlaces), so "Take me there" is available for it. Only once
          // a search has answered for this task (KAN-720).
          // KAN-664: a brushed task is not searched for any more, so it has no
          // places. That is not the same as being far. Nor is location being off.
          isFar={permissionGranted && !unansweredIds.has(item.id) && !searchNeedsUpdate && !item.done && !!item.poi && !taskHasNearbyPlace(item, poiPlaces)}
          closedNearby={closedNearIds.has(item.id)}
          onCard={onCardIds.has(item.id)}
          seen={seenRowLine(item)}
          onToggle={handleToggle}
          onPress={handleTaskPress}
          customCategories={customCategories}
          tripName={item.tripId ? trips.find(trip => trip.id === item.tripId)?.destination : undefined}
        />
      </View>
      )
    ),
    [permissionGranted, unansweredIds, searchNeedsUpdate, nearbyPoiType, poiPlaces, handleToggle, handleTaskPress, customCategories, palette.text, trips, closedNearIds, onCardIds],
  );

  // The day's group shows with the list, not over its loading skeleton.
  const showWanted = wantedToday.length > 0 && !isBusy;

  const keyExtractor = useCallback((t: typeof tasks[number]) => t.id, []);

  const listHeader = useMemo(() => (
    <>
      {/* ── Nearby card (KAN-46 / KAN-52). Inside a shopping centre
           with a complete inventory, the mall card takes its place — floors,
           never distances (KAN-514). Keyed by centre so "Try another place"
           choices reset on the next entry. ── */}
      {DEBUG_SHOW_NEARBY && (mallCard ? (
      <MallNearbyCard
        key={mallCard.venueId}
        centreName={mallCard.name}
        rows={mallCard.rows}
        onHasContent={setNearbyHasContent}
        onOpenList={handleTaskPress}
      />
      ) : (
      <NearbyCard
        tasks={sortedTasks}
        nearbyPoiType={nearbyPoiType}
        poiPlaces={poiPlaces}
        dayId={dayId}
        onRefreshLocation={refreshProximity}
        onHasContent={setNearbyHasContent}
        onOpenList={handleTaskPress}
        onSeen={handleSeen}
      />
      ))}
      {areaNotice === 'nearestOnly' && nearbyHasContent && (
        <Text style={[styles.placesCredit, { color: palette.muted }]}>{COPY.lantern.googleCredit}</Text>
      )}

      {/* ── Errand bundle card (KAN-235) — absent by default ── */}
      {errandBundle && (
        <ErrandBundleCard
          bundle={errandBundle}
          onDismiss={dismissErrandBundle}
          leisure={errandBundleLeisure}
        />
      )}

      {/* ── Trip suggestion card (KAN-245 calendar signal) — absent by default ── */}
      {tripSuggestion && (
        <TripSuggestionCard
          suggestion={tripSuggestion}
          language={language}
          onPress={handleTripSuggestionPress}
          onDismiss={dismissTripSuggestion}
        />
      )}

      {/* ── "I need an update" (KAN-682) ── */}
      {updateRowView}
      {/* ── A friend brushed a to-do your way (KAN-505) ── */}
      {friendRowView}
      {/* ── "I can't see where you are" (KAN-641) ── */}
      {locationRowView}
      {/* ── Far from home: "On a trip?" (KAN-524) ── */}
      {tripOfferView}
      {/* ── The days before a day out (KAN-530) — one quiet row ── */}
      {/* KAN-573: a day just kept fades in when it arrives here, opacity only. */}
      {quietKind === 'comingUp' && comingUp === 'dayOut' && upcomingRow ? (
        <FadeIn key={upcomingRow.outingId} style={styles.quietRow}>
          <DayCardRow
            date={upcomingRow.date}
            title={upcomingRow.title}
            sub={upcomingRow.sub}
            onPress={openUpcoming}
          />
        </FadeIn>
      ) : null}
      {/* ── A trip that starts soon (KAN-507) — date-based, never presence ── */}
      {tripRowView}
      {unplannedRow ? (
        <FadeIn key={unplannedRow.outing.id} style={styles.quietRow}>
          <DayCardRow
            date={unplannedRow.outing.date}
            title={unplannedRow.outing.destination}
            sub={COPY.goOut.unplannedSub(unplannedRow.count, unplannedRow.isToday)}
            onPress={openUnplanned}
          />
        </FadeIn>
      ) : null}
      {/* ── "Shall I tell you when you're near?" (KAN-656) ── */}
      {notificationRowView}
      {/* ── KAN-504 — things close together, or the nearest place ── */}
      {clusterRow && coords ? (
        <FadeIn key="cluster-row">
          <ClusterRow
            row={clusterRow}
            origin={{ lat: coords.lat, lng: coords.lng }}
          />
        </FadeIn>
      ) : null}

      {/* ── A day out, live, or its memory once ended (KAN-415, KAN-416) ── */}
      {outingDay.day && outingDay.state ? (
        <FadeIn key={outingDay.day.id}>
          <DaySection
            day={outingDay.day}
            today={outingDay.today}
            state={outingDay.state}
            lines={outingDay.lines}
            keepsakes={outingDay.keepsakes}
            onToggle={outingDay.toggleLine}
            onOpen={openDay}
            onAddKeepsake={outingDay.addKeepsake}
            onKeepsakeCount={outingDay.setKeepsakeCount}
            onAnswer={outingDay.answerKeepsakes}
            leftAsked={outingDay.leftAsked}
            onLeftAnswer={outingDay.answerLeft}
            landmark={outingDay.landmark}
            onDismissLandmark={outingDay.dismissLandmark}
          />
        </FadeIn>
      ) : null}

      {/* ── KAN-506 — what the user set for today, above the rest. A few rows,
           so they render here, in the list's header, and the rest stays
           virtualized in the one FlatList. ── */}
      {showWanted ? (
        <>
          <View style={[styles.sectionHeaderBlock, (nearbyHasContent || !!errandBundle || !!tripSuggestion) && { marginTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.line }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.muted }]} accessibilityRole="header">
                {COPY.today.wantedToday(wantedToday.length)}
              </Text>
            </View>
          </View>
          {wantedToday.map(item => <React.Fragment key={item.id}>{renderTask({ item })}</React.Fragment>)}
        </>
      ) : null}

      {/* ── Task list section header ── */}
      <View style={[styles.sectionHeaderBlock, !showWanted && (nearbyHasContent || !!errandBundle || !!tripSuggestion) && { marginTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.line }]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: palette.muted }]}>
            {COPY.today.sectionTitlePrefix}
          </Text>
        </View>
      </View>
    </>
  ), [
    sortedTasks, nearbyPoiType, poiPlaces, mallCard,
    areaNotice,
    palette,
    nearbyHasContent, setNearbyHasContent,
    refreshProximity,
    errandBundle, dismissErrandBundle,
    errandBundleLeisure,
    tripSuggestion, dismissTripSuggestion, handleTripSuggestionPress, language,
    dayId, outingDay.day, outingDay.today, outingDay.state, outingDay.lines, outingDay.toggleLine, openDay,
    outingDay.keepsakes, outingDay.addKeepsake, outingDay.setKeepsakeCount, outingDay.answerKeepsakes,
    outingDay.leftAsked, outingDay.answerLeft, outingDay.landmark, outingDay.dismissLandmark,
    upcomingRow, openUpcoming, quietKind, updateRowView, friendRowView, locationRowView, tripOfferView, comingUp, tripRowView,
    unplannedRow, openUnplanned, notificationRowView, clusterRow, coords,
    wantedToday, renderTask, showWanted, handleTaskPress, handleSeen,
  ]);

  const listFooter = useMemo(() => (
    <>
      {/* ── "One trip for all of these" (KAN-281) — quiet, absence-is-default,
          same bordered-row template as CalendarScreen's "Going somewhere?"
          entry row (tripEntryRow). ── */}
      {oneTripVisible && (
        <Pressable
          style={[styles.oneTripForAllRow, { borderColor: palette.line }]}
          hitSlop={4}
          onPress={() => {
            if (!coords) { return; }
            navigation.navigate('ItineraryOptions', {
              tasks: sortedTasks.filter(task => !task.done && task.kind !== 'birthday' && task.poi),
              origin: { lat: coords.lat, lng: coords.lng },
              farTaskIds: sortedTasks.filter(task => !task.done && task.kind !== 'birthday' && task.poi && !taskHasNearbyPlace(task, poiPlaces)).map(task => task.id),
            });
          }}
          accessibilityRole="button"
          accessibilityLabel={COPY.oneTripForAll.entryA11y}>
          <NavigateIcon color={palette.muted} size={16} />
          <Text style={[styles.oneTripForAllLabel, { color: palette.text }]}>
            {COPY.oneTripForAll.entryLabel}
          </Text>
          <ChevronRightIcon color={palette.faint} size={14} strokeWidth={1.8} />
        </Pressable>
      )}
      <View style={styles.bottomPad} />
    </>
  ), [oneTripVisible, navigation, palette, coords, sortedTasks, poiPlaces]);

  const listEmpty = isBusy ? (
    <View style={styles.rowPad}>
      {[0, 1, 2].map(i => (
        <SkeletonRow key={i} index={i} faint={palette.faint} />
      ))}
    </View>
  ) : error ? (
    <View style={[styles.rowPad, styles.errorWrap]}>
      <Text
        style={[styles.empty, { color: palette.muted }]}
        accessibilityRole="alert">
        {error}
      </Text>
      <Pressable
        onPress={refresh}
        style={[styles.retryBtn, { borderColor: palette.line }]}
        accessibilityRole="button"
        accessibilityLabel={COPY.today.retry}>
        <Text style={[styles.retryLabel, { color: palette.text }]}>{COPY.today.retry}</Text>
      </Pressable>
    </View>
  ) : null;

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>

      {/* ── Sticky header (zIndex 3) ── */}
      <View style={styles.stickyHeader}>
        <Header
          displayName={displayName}
          photoURL={ownPhoto}
          hasUnread={inboxCount > 0}
          socialBadge={0}
          onAvatarPress={() => navigation.navigate('Profile')}
          onBellPress={() => navigation.navigate('SharedTaskInbox')}
          onPeoplePress={() => navigation.navigate('SocialHub')}
          updateNeeded={updateRowHidden}
          onUpdatePress={openStore}
          locationOff={locationOff}
          onLocationOffPress={openLocationSettings}
          notificationsOff={notificationsOff}
          onNotificationsOffPress={() => navigation.navigate('NotificationPreferences')}
        />
      </View>

      {/* ── Scroll area — ring section overlaid on content ── */}
      {(DEBUG_SHOW_LIST || DEBUG_SHOW_RING) && (
      <View style={styles.scrollArea}>

        {DEBUG_SHOW_LIST && (isEmpty ? (
          /* ── Empty state body (KAN-139) — no scroll, nudge + CTA ── */
          <View style={[StyleSheet.absoluteFill, { paddingTop: SECTION_H_REST }]}>
            {updateRowView}
            {friendRowView}
            {tripOfferView}
            {tripRowView}
            {notificationRowView}
            <ScrRotatingNudge
              messages={buildEmptyMessages(() => navigation.push('TripPlanner'))}
              pace={5}
              showCategoryIcon
            />
            <View style={styles.emptyCTAWrap}>
              <Pressable
                style={({ pressed }) => [
                  styles.emptyCTABtn,
                  { backgroundColor: palette.accent },
                  pressed && styles.emptyCTABtnPressed,
                ]}
                onPress={openSheet}
                accessibilityRole="button"
                accessibilityLabel={COPY.today.addSomething}>
                <PlusIcon color={palette.text} size={20} />
                <Text style={[styles.emptyCTALabel, { color: palette.text }]}>
                  {COPY.today.addSomething}
                </Text>
              </Pressable>
              <Text style={[styles.emptyCTAHelper, { color: palette.faint }]}>
                {COPY.today.addSomethingHelper}
              </Text>
            </View>
          </View>
        ) : (
          /*
            The ScrollView fills the entire scrollArea (absoluteFill).
            paddingTop = SECTION_H_REST means content always starts 240px down,
            directly below where the ring section sits at rest. As the ring
            section collapses by SCROLL_RANGE (90px), content scrolls up the
            same distance — they stay in perfect alignment throughout.
          */
          <Animated.FlatList
            style={StyleSheet.absoluteFill}
            contentContainerStyle={[
              styles.scrollContent,
              { backgroundColor: palette.bg },
            ]}
            data={isBusy ? [] : listTasks}
            renderItem={renderTask}
            keyExtractor={keyExtractor}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={listEmpty}
            ListFooterComponent={listFooter}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={scrollHandler}
            removeClippedSubviews
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={7}
          />
        ))}

        {/* ── Collapsible Lantern section — absolutely positioned ON TOP of content (KAN-301) ── */}
        {/*                                                                         */}
        {/* Replaces the progress ring. The Lantern owns two static layouts (rest  */}
        {/* centred; collapsed = one centred group, KAN-508) that cross-fade via    */}
        {/* captionStyle / collapsedStyle — nothing animates per frame, matching    */}
        {/* the KAN-157 doctrine. The breathing halo is a View, never SVG.          */}
        {/*                                                                         */}
        {/* pointerEvents="box-none" lets scroll gestures pass through to the       */}
        {/* FlatList while the light itself stays tappable (KAN-508).              */}
        {DEBUG_SHOW_RING && (
        <View
          pointerEvents="box-none"
          style={styles.ringSection}>

          {/* Background fill + bottom border — collapses via scaleY (composite) */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ringBg,
              bgStyle,
              { backgroundColor: palette.bg, borderBottomColor: palette.line, borderBottomWidth: nearbyHasContent ? StyleSheet.hairlineWidth : 0 },
            ]}
          />

          <Lantern
            state={lanternShown}
            notice={lanternNotice}
            callName={lanternCall?.name ?? null}
            onCallPress={openFavouriteSheet}
            onTryAgain={tryAgain}
            onPress={onLanternPress}
            onAskHome={canAskHome ? askHome : undefined}
            onTurnOnLocation={(lanternNotice !== 'updateNeeded' && askLocation) || undefined}
            restStyle={captionStyle}
            collapsedStyle={collapsedStyle}
            collapsed={collapsed}
          />
        </View>
        )}

      </View>
      )}

      {/* ── Add-task FAB (KAN-51) — hidden on empty state (CTA replaces it) ── */}
      {(!isEmpty || DEBUG_MINIMAL) && (
        <Pressable
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: palette.accent, bottom: 20 + insets.bottom },
            pressed && styles.fabPressed,
          ]}
          onPress={openSheet}
          accessibilityRole="button"
          accessibilityLabel={COPY.today.addTaskA11y}>
          <PlusIcon color={palette.onAccent} size={24} />
        </Pressable>
      )}

      <FavouriteNearSheet
        favourite={lanternCall && lanternCall.key === favouriteSheetKey ? lanternCall : null}
        onClose={() => setFavouriteSheetKey(null)}
        onNotToday={notTodayFavourite}
      />

      {/* ── New-task bottom sheet (KAN-51) ── */}
      {/* Rendered through a store-subscribed host so open/close never re-renders
          TodayScreen — only the host re-renders on a visibility toggle. */}
      <NewTaskSheetHost
        uid={uid ?? ''}
        onTaskAdded={refreshAll}
        onDayKept={outingDay.keepDay}
      />

      {/* ── Loading overlay — blocks touches until initial fetch completes ── */}
      {isLoading && !DEBUG_MINIMAL && (
        <View
          style={[
            styles.loadingOverlay,
            { backgroundColor: palette.scrim },
          ]}
          pointerEvents="box-only">
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      )}
    </View>
  );
}
