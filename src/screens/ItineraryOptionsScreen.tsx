/**
 * ItineraryOptionsScreen — KAN-281
 *
 * Resolves a destination for every open POI task, orders them into one
 * multi-stop route (greedy nearest-neighbor from the current position),
 * and presents it as a single card. Travel mode (walking/driving/etc.) is
 * picked by the user inside Maps, not pre-judged here.
 *
 * Doctrine: reveal facts freely, order stops on request only, judge/command
 * never. Cards state facts (stop names) — never "best" / "optimal" /
 * "recommended", and never a distance: ours are straight lines (KAN-470).
 * No route state is stored anywhere; tasks complete only by brushing, same
 * as always.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import { spacing, radius as radii } from '../theme/tokens';
import { ChevronLeftIcon, PoiIcon, RefreshIcon, ShoppingBagIcon } from '../components/AppIcon';
import LoadingDots from '../components/LoadingDots';
import { COPY } from '../constants/copy';
import { refreshMallsIfDue } from '../services/habitatCache';
import { ROUTE_MAX_RADIUS_M } from '../services/destinationResolver';
import { openMultiStopDirections } from '../services/maps';
import { displayPlaceName } from '../services/poiName';
import {
  getLocalTripAlternativeCount,
  planLocalTripAlternative,
  planTripAroundFarTask,
  type TripPlan,
} from '../services/oneTripForAll';
import { createMallCounter, findMallOptions, type KnownMall } from '../services/mallRoute';
import { useToastStore } from '../store/toastStore';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Task } from '../types';
import { reportHandledError } from '../services/crashlytics';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ItineraryOptions'>;
type Route = RouteProp<RootStackParamList, 'ItineraryOptions'>;

function stopLine(stop: TripPlan['stops'][number]): string {
  const name = displayPlaceName(stop.place);
  return stop.place.source === 'favourite' ? COPY.itineraryOptionsScreen.destinationFavourite(name) : name;
}

/** A reordering of the same venues is not an alternative route. */
function hasNewStop(current: TripPlan, candidate: TripPlan): boolean {
  const currentPlaceIds = new Set(current.stops.map(stop => stop.place.internalId));
  return candidate.stops.some(stop => !currentPlaceIds.has(stop.place.internalId));
}

/** Presents independently loaded walking and mall options with bounded retries. */
export default function ItineraryOptionsScreen() {
  const { palette } = useTheme();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const insets = useSafeAreaInsets();

  const [positionLoading, setPositionLoading] = useState(true);
  const [walkingLoading, setWalkingLoading] = useState(true);
  const [mallLoading, setMallLoading] = useState(true);
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const [walkingExhausted, setWalkingExhausted] = useState(false);
  const [mallOptions, setMallOptions] = useState<KnownMall[]>([]);
  const [noMallKnown, setNoMallKnown] = useState(false);
  const [mallUnanswered, setMallUnanswered] = useState(false);
  const [mallIndex, setMallIndex] = useState(0);
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [tasksForRefresh, setTasksForRefresh] = useState<Task[]>([]);
  const [localAlternativeIndices, setLocalAlternativeIndices] = useState<number[]>([]);
  const [localAlternativePosition, setLocalAlternativePosition] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refreshRotation = useRef(new Animated.Value(0)).current;
  const requestId = useRef(0);
  const walkingAbortController = useRef<AbortController | null>(null);
  const mallSweep = useRef<Promise<boolean> | null>(null);
  // One per trip: it remembers each mall's answer, so none is asked twice.
  const mallCounter = useRef<ReturnType<typeof createMallCounter> | null>(null);
  const mallSignature = mallOptions.map(mall => mall.placeId).join(',');

  // Match Nearby: a new result set starts at its first place; rereading
  // the same set must not undo a user's manual choice.
  useEffect(() => { setMallIndex(0); }, [mallSignature]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    walkingAbortController.current = controller;
    const requestIdRef = requestId;
    const currentRequest = ++requestId.current;
    setPositionLoading(true);
    setWalkingLoading(true);
    setMallLoading(true);
    setPlan(null);
    setWalkingExhausted(false);
    setMallOptions([]);
    setNoMallKnown(false);
    setMallUnanswered(false);
    setMallIndex(0);
    setOrigin(null);
    const coords = params.origin;
    setOrigin(coords);
    setPositionLoading(false);

    const countMalls = createMallCounter(params.tasks);
    mallCounter.current = countMalls;
    let sweepCounted = false;
    // The malls already on the phone may answer before the search ends. That
    // is only ever good news: "none" waits for the search.
    void countMalls(findMallOptions(coords, null)).then(({ malls }) => {
      if (cancelled || sweepCounted || malls.length === 0) { return; }
      setMallOptions(malls);
      setMallLoading(false);
    });
    const sweep = refreshMallsIfDue(coords.lat, coords.lng, ROUTE_MAX_RADIUS_M);
    mallSweep.current = sweep;
    const clearSweep = () => { if (mallSweep.current === sweep) { mallSweep.current = null; } };
    sweep.then(clearSweep, clearSweep);
    void sweep
      .catch(() => false) // reported where it ran (habitatCache.ts)
      .then(async searched => ({ searched, ...await countMalls(findMallOptions(coords, null)) }))
      .then(({ searched, malls, noneKnown, unanswered }) => {
        if (cancelled) { return; }
        sweepCounted = true;
        setMallOptions(malls);
        // A search that never ran can't say there is none around here.
        setNoMallKnown(searched && noneKnown);
        setMallUnanswered(unanswered);
        setMallLoading(false);
      });

    setTasksForRefresh(params.tasks);
    void planTripAroundFarTask(params.tasks, coords, params.farTaskIds, controller.signal)
      .then(tripPlan => {
        if (cancelled || requestId.current !== currentRequest) { return; }
        setPlan(tripPlan);
        setWalkingExhausted(!!tripPlan.searchExhausted);
        setLocalAlternativeIndices(getLocalTripAlternativeCount(params.tasks, coords, params.farTaskIds));
        setLocalAlternativePosition(0);
      })
      .catch(err => { reportHandledError('[ItineraryOptionsScreen] planning failed', err); if (!cancelled && requestId.current === currentRequest) { setPlan({ stops: [], excludedCount: params.tasks.length, totalDistanceMeters: 0 }); } })
      .finally(() => { if (!cancelled && requestId.current === currentRequest) { setWalkingLoading(false); } });
    return () => {
      cancelled = true;
      controller.abort();
      if (walkingAbortController.current === controller) { walkingAbortController.current = null; }
      ++requestIdRef.current;
    };
  }, [params]);

  const openCard = () => {
    if (!plan || plan.stops.length === 0 || !origin) { return; }
    openMultiStopDirections(origin, plan.stops.map(s => s.place)).catch(err => {
      reportHandledError('[ItineraryOptionsScreen] opening maps failed', err);
      useToastStore.getState().showToast(COPY.itineraryOptionsScreen.mapsOpenFailed);
    });
  };

  const openMallCard = () => {
    if (!mallOption || !origin) { return; }
    // Single destination, no waypoints/ordering — reuses the same
    // multi-stop opener with a one-element stops array.
    openMultiStopDirections(origin, [mallOption]).catch(() => {
      useToastStore.getState().showToast(COPY.itineraryOptionsScreen.mapsOpenFailed);
    });
  };

  /** Cycle the already-known malls exactly like Nearby's place switcher. */
  const tryAnotherMall = () => {
    setMallIndex(index => (index + 1) % mallOptions.length);
  };

  // Nothing left to ask about the malls: one is shown and every one answered.
  const mallsSettled = mallOptions.length > 0 && !mallUnanswered;

  /** Retry the missing option; known malls stay untouched while walking alternatives cycle. */
  const refreshRoute = async () => {
    if (!origin || refreshing || walkingLoading || mallLoading || (walkingExhausted && mallsSettled) || ((plan?.stops.length ?? 0) > 0 && localAlternativeIndices.length <= 1 && mallsSettled)) { return; }
    const needsWalkingSearch = (plan?.stops.length ?? 0) === 0 && !walkingExhausted;
    const needsMallSearch = !mallsSettled;
    const currentRequest = ++requestId.current;
    setRefreshing(true);
    setWalkingLoading(needsWalkingSearch);
    setMallLoading(needsMallSearch);
    if (needsWalkingSearch) { setPlan(null); }

    refreshRotation.setValue(0);
    Animated.timing(refreshRotation, {
      toValue: -1,
      duration: 350,
      useNativeDriver: true,
    }).start();

    const walkingSearch = (async () => {
      try {
        if (plan?.stops.length && localAlternativeIndices.length > 1) {
          // A reordering of the same venues is not a new walking route.
          for (let offset = 1; offset <= localAlternativeIndices.length; offset++) {
            const nextPosition = (localAlternativePosition + offset) % localAlternativeIndices.length;
            const nextPlan = planLocalTripAlternative(
              tasksForRefresh, origin, params.farTaskIds, localAlternativeIndices[nextPosition],
            );
            if (!hasNewStop(plan, nextPlan)) { continue; }
            if (requestId.current === currentRequest) {
              setPlan(nextPlan);
              setLocalAlternativePosition(nextPosition);
            }
            break;
          }
        } else if (needsWalkingSearch) {
          const nextPlan = await planTripAroundFarTask(tasksForRefresh, origin, params.farTaskIds, walkingAbortController.current?.signal);
          if (requestId.current === currentRequest) {
            setPlan(nextPlan);
            setWalkingExhausted(!!nextPlan.searchExhausted);
            setLocalAlternativeIndices(getLocalTripAlternativeCount(tasksForRefresh, origin, params.farTaskIds));
            setLocalAlternativePosition(0);
          }
        }
      } catch (err) {
        reportHandledError('[ItineraryOptionsScreen] planning failed', err);
        if (requestId.current === currentRequest) {
          setPlan({ stops: [], excludedCount: tasksForRefresh.length, totalDistanceMeters: 0 });
        }
      } finally {
        if (requestId.current === currentRequest) { setWalkingLoading(false); }
      }
    })();
    const mallSearch = needsMallSearch
      ? (mallSweep.current ?? refreshMallsIfDue(origin.lat, origin.lng, ROUTE_MAX_RADIUS_M))
        .catch(() => false) // reported where it ran (habitatCache.ts)
        .then(async searched => {
          const answer = await mallCounter.current?.(findMallOptions(origin, null));
          if (answer && requestId.current === currentRequest) {
            setMallOptions(answer.malls);
            setNoMallKnown(searched && answer.noneKnown);
            setMallUnanswered(answer.unanswered);
          }
        })
        .finally(() => { if (requestId.current === currentRequest) { setMallLoading(false); } })
      : Promise.resolve();

    await Promise.allSettled([walkingSearch, mallSearch]);
    if (requestId.current === currentRequest) {
      ++requestId.current;
      setWalkingLoading(false);
      setMallLoading(false);
      setRefreshing(false);
    }
  };

  const mallOption = mallOptions[mallIndex] ?? null;
  const hasWalkingPlan = (plan?.stops.length ?? 0) > 0;
  const hasContent = hasWalkingPlan || mallOption !== null;
  const loading = positionLoading || (!hasContent && (walkingLoading || mallLoading));
  const refreshDisabled = !origin || refreshing || walkingLoading || mallLoading || (walkingExhausted && mallsSettled)
    || (hasWalkingPlan && localAlternativeIndices.length <= 1 && mallsSettled);

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <Pressable
          style={styles.navBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={COPY.itineraryOptionsScreen.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: palette.text }]}>{COPY.itineraryOptionsScreen.screenTitle}</Text>
        <Pressable
          testID="refresh-itinerary-button"
          style={styles.navBtn}
          onPress={refreshRoute}
          disabled={refreshDisabled}
          accessibilityRole="button"
          accessibilityLabel={COPY.itineraryOptionsScreen.refreshA11y}
          accessibilityState={{ disabled: refreshDisabled }}>
          <Animated.View
            testID="refresh-itinerary-icon"
            style={{
              transform: [{
                rotate: refreshRotation.interpolate({
                  inputRange: [-1, 0],
                  outputRange: ['-360deg', '0deg'],
                }),
              }],
            }}>
            <RefreshIcon color={refreshDisabled ? palette.faint : palette.text} size={20} />
          </Animated.View>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <LoadingDots color={palette.accent} />
          <Text style={[styles.loadingLabel, { color: palette.muted }]}>
            {walkingLoading ? COPY.itineraryOptionsScreen.loadingLabel : COPY.itineraryOptionsScreen.mallLoadingLabel}
          </Text>
        </View>
      ) : !hasContent ? (
        <View style={styles.loadingWrap}>
          <Text style={[styles.emptyText, { color: palette.muted }]}>{COPY.itineraryOptionsScreen.emptyStateBody}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
          {walkingLoading && !hasWalkingPlan && (
            <View testID="walking-route-loading" style={styles.sectionLoading}>
              <LoadingDots color={palette.accent} />
              <Text style={[styles.loadingLabel, { color: palette.muted }]}>{COPY.itineraryOptionsScreen.loadingLabel}</Text>
            </View>
          )}
          {!walkingLoading && !hasWalkingPlan && mallOption && (
            <Text style={[styles.emptyText, { color: palette.muted }]}>{COPY.itineraryOptionsScreen.errorBody}</Text>
          )}
          {hasWalkingPlan && <Pressable
            testID="itinerary-card"
            onPress={openCard}
            style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}
            accessibilityRole="button"
            accessibilityLabel={COPY.itineraryOptionsScreen.openInMapsA11y}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{COPY.itineraryOptionsScreen.cardLabel}</Text>
              <Text style={[styles.cardStopsCount, { color: palette.muted }]}>
                {COPY.itineraryOptionsScreen.stopsCount(plan?.stops.length ?? 0)}
              </Text>
            </View>

            {plan?.stops.map((stop, i) => (
              <View key={stop.task.id} style={styles.stopRow}>
                <View style={[styles.iconTile, { backgroundColor: palette.surface2 }]}>
                  <PoiIcon type={stop.task.poi ?? ''} color={palette.muted} size={20} />
                </View>
                <Text style={[styles.stopLabel, { color: palette.text }]} numberOfLines={1}>
                  <Text style={styles.stopNumber}>{i + 1}.</Text> {stopLine(stop)}
                </Text>
              </View>
            ))}

            {(plan?.excludedCount ?? 0) > 0 && (
              <Text style={[styles.exclusionLine, { color: palette.faint }]}>
                {COPY.itineraryOptionsScreen.exclusionLine(plan?.excludedCount ?? 0)}
              </Text>
            )}
          </Pressable>}

          {mallLoading && !mallOption && (
            <View testID="mall-route-loading" style={styles.sectionLoading}>
              <LoadingDots color={palette.accent} />
              <Text style={[styles.loadingLabel, { color: palette.muted }]}>{COPY.itineraryOptionsScreen.mallLoadingLabel}</Text>
            </View>
          )}

          {/* KAN-668 — malls in range, and we know a place for none of these
              in any of them. Said once the search and the answers are in. */}
          {!mallLoading && !mallOption && noMallKnown && (
            <Text testID="mall-none-known" style={[styles.emptyText, { color: palette.muted }]}>
              {COPY.itineraryOptionsScreen.mallNoneKnown}
            </Text>
          )}

          {/* KAN-282 — mall card, only when we know a destination mall in
              range that solves some of these. Always below the stop-by-stop
              card: tinted AND first would read as "recommended", which the doctrine bans. */}
          {mallOption && (
            <View style={[styles.mallCard, { backgroundColor: palette.nearTint, borderColor: palette.nearBorder }]}>
              <Pressable
                testID="mall-card"
                onPress={openMallCard}
                style={styles.mallRow}
                accessibilityRole="button"
                accessibilityLabel={COPY.itineraryOptionsScreen.mallCardA11y(mallOption.name, mallOption.known, params.tasks.length)}
                accessibilityHint={COPY.itineraryOptionsScreen.mallOpenInMapsA11y}>
                <View style={[styles.mallIconTile, { backgroundColor: palette.accent + '33' }]}>
                  <ShoppingBagIcon color={palette.accent} size={22} />
                </View>
                <View style={styles.mallTextWrap}>
                  {/* nearText is designed to pair with nearTint/nearBorder in
                      both palettes (see ContextChip) — no runtime contrast
                      check needed, the token pairing already guarantees it. */}
                  <Text style={[styles.mallTitle, { color: palette.nearText }]}>
                    {COPY.itineraryOptionsScreen.mallCardTitle}
                  </Text>
                  <Text style={[styles.mallSubtitle, { color: palette.muted }]} numberOfLines={1}>
                    {COPY.itineraryOptionsScreen.mallCardSubtitle(mallOption.name)}
                  </Text>
                  <Text testID="mall-card-count" style={[styles.mallCount, { color: palette.muted }]}>
                    {COPY.itineraryOptionsScreen.mallCardCount(mallOption.known, params.tasks.length)}
                  </Text>
                </View>
              </Pressable>
              {mallOptions.length > 1 && (
                <Pressable
                  testID="mall-try-another-button"
                  style={({ pressed }) => [
                    styles.mallTryAnotherBtn,
                    { borderColor: palette.nearBorder, opacity: pressed ? 0.6 : 1 },
                  ]}
                  onPress={tryAnotherMall}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.nearbyCard.tryAnotherPlaceA11y}>
                  <Text style={[styles.mallTryAnotherLabel, { color: palette.nearText }]}>
                    {COPY.nearbyCard.tryAnotherPlace}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.page, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },

  // Absolutely positioned over the full screen (not just the area below
  // topBar) so it centers on the true screen middle — centering only within
  // the post-topBar flex space visibly sits low and reads as an error state.
  loadingWrap: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: spacing.page,
  },
  loadingLabel: { fontSize: 14, fontFamily: 'Geist-Regular' },
  sectionLoading: { minHeight: 88, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyText: { fontSize: 14, fontFamily: 'Geist-Regular', textAlign: 'center' },
  retryLabel: { fontSize: 14, fontWeight: '600', fontFamily: 'Geist-SemiBold' },

  content: { paddingHorizontal: spacing.page, paddingTop: 16, gap: 12 },

  card: {
    borderRadius: radii.card,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  cardTitle: { fontSize: 16, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  cardStopsCount: { fontSize: 13, fontFamily: 'Geist-Regular', fontVariant: ['tabular-nums'] },

  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: { width: 36, height: 36, borderRadius: radii.listIcon, alignItems: 'center', justifyContent: 'center' },
  stopLabel: { flex: 1, fontSize: 14, fontFamily: 'Geist-Regular' },
  stopNumber: { fontFamily: 'Geist-Regular', fontVariant: ['tabular-nums'] },

  exclusionLine: { fontSize: 12, fontFamily: 'Geist-Regular' },

  // ── Mall card (KAN-282) ──
  mallCard: {
    borderRadius: radii.card,
    borderWidth: 1,
    padding: 16,
  },
  mallRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mallIconTile: {
    width: 46, height: 46, borderRadius: radii.heroIcon,
    alignItems: 'center', justifyContent: 'center',
  },
  mallTextWrap: { flex: 1, gap: 2 },
  mallTitle: { fontSize: 15, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  mallSubtitle: { fontSize: 13, fontFamily: 'Geist-Regular' },
  mallCount: { fontSize: 13, fontFamily: 'Geist-Regular', fontVariant: ['tabular-nums'] },
  mallTryAnotherBtn: {
    marginTop: 8,
    borderRadius: radii.ctaBtn,
    minHeight: 44,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  mallTryAnotherLabel: { fontSize: 14, fontFamily: 'Geist-Regular' },

  // ── TEMPORARY debug list (KAN-282) — remove once detection bug is fixed ──
});
