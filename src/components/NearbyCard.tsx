/**
 * NearbyCard — KAN-46
 *
 * Pure visual component. Rendered by TodayScreen when the proximity service
 * sets nearbyPoiType via a geofence entry event.
 *
 * HERO (any POI place is < HERO_RADIUS_M away)
 *   Header: "NEARBY · NOW" + pulsing 6 px accent dot
 *   Horizontal paging carousel — one card per POI type in the hero zone:
 *     - Decorative halo circle (top-right, nearTint2, opacity 0.7)
 *     - 46×46 accent icon tile with expanding-ring halo animation
 *     - Distance + place name (11 px / 600 / uppercase / nearText)
 *     - Task title (17 px / 500)
 *     - "Open in Maps" CTA (full-width, bg=text, color=bg, radius 12)
 *   "Also close" subsection: remaining undone POI tasks in grey zone
 *
 * GREY-ONLY (places between 100 m and 400 m, none in hero zone)
 *   Header: "NEARBY"
 *   List of approaching POI tasks with place + distance
 *
 * Animations (Reanimated 3 — runs on UI thread via JSI, zero JS involvement):
 *   scr-pulse: dot scales 1→0.5→1, opacity 1→0.45→1, 1.6 s ease-in-out ∞
 *   scr-halo:  expanding ring around icon tile, 2.2 s ease-out ∞
 */

import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { useTheme } from '../theme';
import { spacing, radius } from '../theme/tokens';

import { NearbyPlace, openInMaps, formatDistance, placeTypeLabel } from '../services/maps';
import type { PlacesMap } from '../services/proximity';
import type { Task } from '../types';
import { ChevronRightIcon, PoiIcon, RefreshIcon } from './AppIcon';
import { logTap } from '../services/analytics';
import { COPY } from '../constants/copy';
import { displayPlaceName } from '../services/poiName';
import { dayFirst } from '../services/dayLive';
import { hasList, thingsLine } from '../services/taskList';
import { isAsYouGo } from '../services/asYouGo';
import { nearbyCardHasContent, nearbyCardRows, placesForTask } from '../services/nearbyContent';


function nearestDistanceForTask(task: Task, poiPlaces: PlacesMap): number {
  if (!task.poi) { return Number.POSITIVE_INFINITY; }
  const places = placesForTask(task, poiPlaces[task.poi] ?? []);
  return places[0]?.distanceMeters ?? Number.POSITIVE_INFINITY;
}


function capitalizeFirstLetter(text: string): string {
  if (!text) { return text; }
  return text[0].toUpperCase() + text.slice(1);
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface NearbyCardProps {
  tasks:         Task[];
  nearbyPoiType: string | null;
  /** All nearby places per POI type from the proximity service, ordered nearest-first. */
  poiPlaces:     PlacesMap;
  /** Called when user taps the refresh button in the header. */
  onRefreshLocation?: () => Promise<boolean>;
  /** Called on every render — true if content is visible, false if null. */
  onHasContent?: (has: boolean) => void;
  /** A live day out (KAN-415): its tasks come first in "also close". Never a filter. */
  dayId?: string | null;
  /** KAN-706: opens the list inside a task from its slide. */
  onOpenList?: (task: Task) => void;
  /** KAN-708: "Seen it", on a task that stays open. Never changes. */
  onSeen?: (task: Task, place: NearbyPlace) => void;
}

// ─── Pulsing dot (header) ─────────────────────────────────────────────────────

function PulsingDot({ color }: { color: string }) {
  const scale   = useSharedValue(1);
  const opacity = useSharedValue(1);

  React.useEffect(() => {
    const duration = 800;
    const easing   = Easing.inOut(Easing.ease);
    scale.value   = withRepeat(withSequence(
      withTiming(0.5, { duration, easing }),
      withTiming(1,   { duration, easing }),
    ), -1);
    opacity.value = withRepeat(withSequence(
      withTiming(0.45, { duration, easing }),
      withTiming(1,    { duration, easing }),
    ), -1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity:   opacity.value,
  }));

  return (
    <Animated.View style={[styles.pulsingDot, { backgroundColor: color }, style]} />
  );
}

// ─── Halo icon tile with expanding ring ──────────────────────────────────────

function HaloIcon({
  poiType,
  accentColor,
}: {
  poiType:     string;
  accentColor: string;
}) {
  const ringScale   = useSharedValue(1);
  const ringOpacity = useSharedValue(0.6);

  React.useEffect(() => {
    const duration = 2200;
    const easing   = Easing.out(Easing.ease);
    ringScale.value   = withRepeat(withSequence(
      withTiming(1.55, { duration, easing }),
      withTiming(1,    { duration: 0 }),
    ), -1);
    ringOpacity.value = withRepeat(withSequence(
      withTiming(0, { duration, easing }),
      withTiming(0, { duration: 0 }),
    ), -1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity:   ringOpacity.value,
  }));

  return (
    <View style={styles.haloWrapper}>
      <Animated.View
        style={[
          styles.haloRing,
          { borderColor: accentColor },
          ringStyle,
        ]}
        pointerEvents="none"
      />
      <View
        style={[
          styles.heroIconTile,
          { backgroundColor: accentColor + '33' },
        ]}>
        <PoiIcon type={poiType} color={accentColor} size={22} />
      </View>
    </View>
  );
}

/** A second tap this soon was meant for the place that just left the card. */
const DOUBLE_TAP_MS = 500;
/** How long after "Seen it" a change of the slides is still because of it. */
const FOLLOW_MS = 2_000;
/** Above this text size the two buttons go one under the other. */
const STACK_ABOVE = 1.15;

/** KAN-708 — the buttons of a task that stays open for a walk. They never change places. */
function SeenActions({ task, place, onSeen, onAnother }: {
  task: Task; place: NearbyPlace; onSeen: (task: Task, place: NearbyPlace) => void; onAnother?: () => void;
}) {
  const { palette } = useTheme();
  const { fontScale } = useWindowDimensions();
  const lastTap = React.useRef(0);
  const name = displayPlaceName(place);
  const see = () => {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) { return; }
    lastTap.current = now;
    logTap('nearby_seen_it');
    onSeen(task, place);
  };
  const stacked = fontScale > STACK_ABOVE;
  return (
    <>
      <View testID="seen-actions" style={[styles.actions, stacked && styles.actionsStacked]}>
        <Pressable
          style={({ pressed }) => [styles.action, !stacked && styles.actionHalf, { backgroundColor: palette.text, borderColor: palette.text, opacity: pressed ? 0.8 : 1 }]}
          onPress={() => { logTap('nearby_open_maps'); openInMaps(place.lat, place.lng, name); }}
          accessibilityRole="button"
          accessibilityLabel={COPY.nearbyCard.openInMapsA11y(name)}>
          <Text style={[styles.ctaLabel, { color: palette.bg }]}>{COPY.nearbyCard.openInMaps}</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.action, !stacked && styles.actionHalf, { borderColor: palette.nearText, opacity: pressed ? 0.6 : 1 }]}
          onPress={see}
          accessibilityRole="button"
          accessibilityLabel={COPY.asYouGo.seenItA11y(name)}>
          <Text style={[styles.ctaLabel, { color: palette.nearText }]}>{COPY.asYouGo.seenIt}</Text>
        </Pressable>
      </View>
      {onAnother ? (
        <Pressable
          style={({ pressed }) => [styles.another, { opacity: pressed ? 0.6 : 1 }]}
          onPress={onAnother}
          accessibilityRole="button">
          <Text style={[styles.tryAnotherLabel, { color: palette.nearText }]}>{COPY.asYouGo.showAnother(task.poi!)}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

// ─── Single hero card (one slide in the carousel) ────────────────────────────

function HeroCard({
  poiType,
  task,
  places,
  onOpenList,
  onSeen,
}: {
  poiType: string;
  task:    Task;
  places:  NearbyPlace[];
  onOpenList?: (task: Task) => void;
  onSeen?: (task: Task, place: NearbyPlace) => void;
}) {
  const { palette } = useTheme();
  const [currentIndex, setCurrentIndex] = useState(0);

  // Reset to nearest whenever the full result set changes (new proximity search).
  // Keying on the joined placeId list catches replacements at any position,
  // including when places[0] stays the same but other slots change.
  const placesSignature = places.map(p => p.placeId).join(',');
  React.useEffect(() => {
    setCurrentIndex(0);
  }, [placesSignature]);

  const place = places[Math.min(currentIndex, places.length - 1)];
  if (!place) { return null; }

  const things = thingsLine(task);
  const opensList = !!onOpenList && hasList(task);
  const walk = isAsYouGo(task);

  const handleTryAnother = () => {
    setCurrentIndex(i => (i + 1) % places.length);
  };

  return (
    <View
      style={[
        styles.heroBlock,
        {
          backgroundColor: palette.nearTint,
          borderColor:     palette.nearBorder,
        },
      ]}>

      {/* Decorative halo circle — top-right */}
      <View
        style={[styles.decHalo, { backgroundColor: palette.nearTint2 }]}
        pointerEvents="none"
      />

      {/* Icon + text row. With a list, all of it opens the list (KAN-706). */}
      <Pressable
        style={({ pressed }) => [styles.heroRow, { opacity: pressed ? 0.65 : 1 }]}
        disabled={!opensList}
        onPress={() => onOpenList?.(task)}
        accessible={opensList}
        accessibilityRole={opensList ? 'button' : undefined}
        accessibilityLabel={opensList
          ? [task.title, things, displayPlaceName(place), formatDistance(place.distanceMeters)].filter(Boolean).join(', ')
          : undefined}>
        <HaloIcon poiType={poiType} accentColor={palette.accent} />

        <View style={styles.heroText}>
          {/* On a walk the place is what matters: its name is the title (KAN-708). */}
          {walk ? (
            <Text style={[styles.walkLine, { color: palette.nearText }]} numberOfLines={1}>
              {formatDistance(place.distanceMeters)} · {task.title}
            </Text>
          ) : (
          <Text style={[styles.heroDistance, { color: palette.nearText }]}>
            {formatDistance(place.distanceMeters).toUpperCase()}
            {'  '}
            <Text style={styles.heroPlaceName}>
              {displayPlaceName(place).toUpperCase()}
            </Text>
          </Text>
          )}
          <Text
            style={[styles.heroTitle, walk && styles.walkTitle, { color: palette.text }]}
            numberOfLines={2}>
            {walk ? displayPlaceName(place) : task.title}
          </Text>
          {things ? (
            <Text style={[styles.heroThings, { color: palette.nearText }]} numberOfLines={1}>{things}</Text>
          ) : null}
        </View>
        {opensList ? <ChevronRightIcon color={palette.nearText} size={14} strokeWidth={1.8} /> : null}
      </Pressable>

      {walk && onSeen ? (
        <SeenActions task={task} place={place} onSeen={onSeen} onAnother={places.length > 1 ? handleTryAnother : undefined} />
      ) : (
      <>
      {/* Open in Maps CTA */}
      <Pressable
        style={({ pressed }) => [
          styles.ctaButton,
          { backgroundColor: palette.text, opacity: pressed ? 0.8 : 1 },
        ]}
        onPress={() => { logTap('nearby_open_maps'); openInMaps(place.lat, place.lng, displayPlaceName(place)); }}
        accessibilityRole="button"
        accessibilityLabel={COPY.nearbyCard.openInMapsA11y(displayPlaceName(place))}>
        <Text style={[styles.ctaLabel, { color: palette.bg }]}>{COPY.nearbyCard.openInMaps}</Text>
      </Pressable>

      {/* "Try another place" — only when 2+ POIs found */}
      {places.length > 1 && (
        <Pressable
          style={({ pressed }) => [
            styles.tryAnotherBtn,
            { borderColor: palette.nearBorder, opacity: pressed ? 0.6 : 1 },
          ]}
          onPress={handleTryAnother}
          accessibilityRole="button"
          accessibilityLabel={COPY.nearbyCard.tryAnotherPlaceA11y}>
          <Text style={[styles.tryAnotherLabel, { color: palette.nearText }]}>
            {COPY.nearbyCard.tryAnotherPlace}
          </Text>
        </Pressable>
      )}
      </>
      )}
    </View>
  );
}

// ─── Also-close row ───────────────────────────────────────────────────────────

function AlsoCloseRow({
  task,
  place,
  isFirst,
}: {
  task:    Task;
  place:   NearbyPlace | undefined;
  isFirst: boolean;
}) {
  const { palette } = useTheme();
  const separatorColor = palette.separatorStrong;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.idleRow,
        !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: separatorColor },
        { opacity: pressed && !!place ? 0.65 : 1 },
      ]}
      onPress={place ? () => { logTap('nearby_open_maps'); openInMaps(place.lat, place.lng, displayPlaceName(place)); } : undefined}
      accessibilityRole={place ? 'button' : 'text'}
      accessibilityLabel={place ? COPY.nearbyCard.openInMapsA11y(displayPlaceName(place)) : task.title}>
      <View style={[styles.idleIconTile, { backgroundColor: palette.surface2 }]}>
        <PoiIcon type={task.poi ?? 'atm'} color={palette.muted} size={20} />
      </View>

      <View style={styles.idleContent}>
        <Text style={[styles.idleTitle, { color: palette.text }]} numberOfLines={1}>
          {task.title}
        </Text>
        <Text style={[styles.idleSub, { color: palette.muted }]} numberOfLines={1}>
          {place
            ? `${displayPlaceName(place)} · ${formatDistance(place.distanceMeters)}`
            : task.poi ? capitalizeFirstLetter(placeTypeLabel(task.poi)) : ''}
        </Text>
      </View>

      <ChevronRightIcon color={palette.faint} size={14} strokeWidth={1.8} />
    </Pressable>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

function NearbyCard({
  tasks,
  nearbyPoiType,
  poiPlaces,
  onRefreshLocation,
  onHasContent,
  dayId = null,
  onOpenList,
  onSeen,
}: NearbyCardProps) {

  const { palette } = useTheme();

  // ── Refresh animation ────────────────────────────────────────────────────────
  const [isRefreshing, setIsRefreshing]     = useState(false);
  const [refreshResult, setRefreshResult]   = useState<'ok' | 'fail' | null>(null);
  const spinAngle      = useSharedValue(0);
  const feedbackOpacity = useSharedValue(0);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinAngle.value}deg` }],
  }));
  const feedbackStyle = useAnimatedStyle(() => ({ opacity: feedbackOpacity.value }));

  const handleRefresh = React.useCallback(async () => {
    if (isRefreshing || !onRefreshLocation) { return; }
    setIsRefreshing(true);
    setRefreshResult(null);
    feedbackOpacity.value = 0;
    spinAngle.value = 0;
    spinAngle.value = withRepeat(
      withTiming(-360, { duration: 700, easing: Easing.linear }),
      -1,
      false,
    );
    const ok = await onRefreshLocation();
    logTap('nearby_refresh', { success: ok });
    cancelAnimation(spinAngle);
    spinAngle.value = withTiming(
      Math.floor(spinAngle.value / -360) * -360,
      { duration: 150 },
    );
    setRefreshResult(ok ? 'ok' : 'fail');
    setIsRefreshing(false);
    feedbackOpacity.value = withTiming(1, { duration: 150 }, () => {
      feedbackOpacity.value = withTiming(0, { duration: 500, easing: Easing.in(Easing.ease) });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRefreshing, onRefreshLocation]);

  // Full-bleed slide width — read from the live window so it stays correct
  // across orientation / multi-window changes (not frozen at import time).
  const { width: windowWidth } = useWindowDimensions();
  const slideWidth = windowWidth - spacing.page * 2;

  // Active carousel page — updated once per swipe settle (cheap; not per-frame).
  const carouselRef = React.useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const onCarouselScroll = React.useCallback(
    (e: { nativeEvent: { contentOffset: { x: number } } }) => {
      const idx = Math.round(e.nativeEvent.contentOffset.x / slideWidth);
      setActiveIndex(prev => (prev === idx ? prev : idx));
    },
    [slideWidth],
  );

  const poiTasks = tasks.filter(t => !t.done && t.poi != null);

  const { heroEntries, greyTasks: greyRows } = nearbyCardRows(poiTasks, poiPlaces);

  const isHero = heroEntries.length > 0
    // The nearest one can be seen already, and then it is nobody's "now" (KAN-708).
    || (nearbyPoiType !== null && !poiTasks.some(t => t.poi === nearbyPoiType && isAsYouGo(t)));

  // Grey-zone tasks: nearest first. The hero above is chosen exactly as before;
  // only this list sorts a live day's things first (KAN-415).
  const greyTasks = dayFirst(
    greyRows.sort((a, b) => nearestDistanceForTask(a, poiPlaces) - nearestDistanceForTask(b, poiPlaces)),
    dayId,
  );

  const hasContent = nearbyCardHasContent(poiTasks, poiPlaces);

  // Notify parent after render — never during render (avoids setState-in-render warning).
  React.useEffect(() => { onHasContent?.(hasContent); }, [hasContent, onHasContent]);

  // Rewind the carousel whenever the slide set changes (KAN-327).
  //
  // The ScrollView keeps its contentOffset across content changes. Swipe to
  // slide 3, then let a proximity search drop the set to 1–2 slides, and the
  // offset now points past the end of the content: the carousel renders as an
  // empty gap until something remounts it. Keying on the entry signature (not
  // just the count) also covers a same-length set whose slides are different
  // tasks, where the offset stays valid but lands on an unrelated card.
  const heroSignature = heroEntries.map(e => `${e.poiType}:${e.task.id}`).join(',');
  // After "Seen it" the next place can be further than another slide's, which
  // moves its task along: that slide is followed, never swapped for another (KAN-708).
  const lastSeen = React.useRef<{ key: string; at: number } | null>(null);
  React.useEffect(() => {
    const seen = lastSeen.current;
    const index = seen && Date.now() - seen.at < FOLLOW_MS
      ? Math.max(heroSignature.split(',').indexOf(seen.key), 0) : 0;
    carouselRef.current?.scrollTo({ x: index * slideWidth, animated: false });
    setActiveIndex(index);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroSignature]);
  const handleSeen = React.useCallback((task: Task, place: NearbyPlace) => {
    lastSeen.current = { key: `${task.poi}:${task.id}`, at: Date.now() };
    onSeen?.(task, place);
  }, [onSeen]);

  if (poiTasks.length === 0) { return null; }

  // Nothing to show at all — hide.
  if (heroEntries.length === 0 && greyTasks.length === 0) { return null; }

  return (
    <View
      style={[styles.card, { marginHorizontal: spacing.page, marginTop: 14 }]}
      // Nor may that second tap land on what moved up into the slide's room.
      onStartShouldSetResponderCapture={() => Date.now() - (lastSeen.current?.at ?? 0) < DOUBLE_TAP_MS}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {isHero && <PulsingDot color={palette.accent} />}
          <Text style={[styles.headerLabel, { color: palette.muted }]}>
            {(isHero ? COPY.nearbyCard.headerNowLabel : COPY.nearbyCard.headerLabel).toUpperCase()}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Animated.Text style={[styles.feedbackLabel, { color: refreshResult === 'ok' ? palette.accent : palette.muted }, feedbackStyle]}>
            {refreshResult === 'ok' ? COPY.nearbyCard.refreshUpdated : COPY.nearbyCard.refreshFailed}
          </Animated.Text>
          {onRefreshLocation && (
            <Pressable
              onPress={handleRefresh}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel={COPY.nearbyCard.refreshLocationA11y}>
              <Animated.View style={spinStyle}>
                <RefreshIcon color={palette.muted} size={14} />
              </Animated.View>
            </Pressable>
          )}
        </View>
      </View>

      {/* ── Hero carousel (orange, < 100 m) ── */}
      {heroEntries.length > 0 && (
        <>
          <ScrollView
            ref={carouselRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            onMomentumScrollEnd={onCarouselScroll}
            style={styles.carousel}
            contentContainerStyle={styles.carouselContent}>
            {heroEntries.map(({ task, places, poiType }) => (
              <View key={`${poiType}:${task.id}`} style={{ width: slideWidth }}>
                <HeroCard poiType={poiType} task={task} places={places} onOpenList={onOpenList} onSeen={onSeen && handleSeen} />
              </View>
            ))}
          </ScrollView>

          {/* Page indicator — only when there's more than one slide. The active
              dot widens into a pill; inactive dots are faint. */}
          {heroEntries.length > 1 && (
            <View style={styles.dotsRow} testID="nearby-page-dots">
              {heroEntries.map(({ task, poiType }, i) => {
                const active = i === Math.min(activeIndex, heroEntries.length - 1);
                return (
                  <View
                    key={`${poiType}:${task.id}`}
                    testID={`nearby-page-dot${active ? '-active' : ''}`}
                    style={[
                      styles.dot,
                      active && styles.dotActive,
                      { backgroundColor: active ? palette.accent : palette.nearBorder },
                    ]}
                  />
                );
              })}
            </View>
          )}
        </>
      )}

      {/* ── Grey rows: approaching but not yet in hero zone ── */}
      {greyTasks.length > 0 && (
        <View style={[styles.listSection, { backgroundColor: palette.surface, borderColor: palette.line }]}>
          {isHero && (
            <Text style={[styles.listSectionLabel, { color: palette.muted }]}>{COPY.nearbyCard.alsoClose.toUpperCase()}</Text>
          )}
          {greyTasks.map((task, index) => (
            <AlsoCloseRow
              key={task.id}
              task={task}
              place={task.poi ? placesForTask(task, poiPlaces[task.poi] ?? [])[0] : undefined}
              isFirst={index === 0}
            />
          ))}
        </View>
      )}
    </View>
  );
}

// Memoized so unrelated TodayScreen re-renders (points/inbox badge, scroll
// layout) don't rebuild the card and restart its animations — it re-renders
// only when its own props (tasks / nearby data) change (KAN-156).
export default React.memo(NearbyCard);

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {},

  // ── Header ──
  header: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    marginBottom:   10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           6,
  },
  headerLabel: {
    fontSize:      11,
    fontWeight:    '500',
    fontFamily:    'Geist-Medium',
    letterSpacing: 1.76,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           8,
  },
  feedbackLabel: {
    fontSize:   11,
    fontFamily: 'Geist-Regular',
  },
  pulsingDot: {
    width:        6,
    height:       6,
    borderRadius: 3,
  },

  // ── Hero carousel ──
  carousel: {
    marginBottom: 10,
  },
  carouselContent: {
    // no extra padding — each slide is full-width via an inline width
  },
  // ── Page indicator dots ──
  dotsRow: {
    flexDirection:  'row',
    justifyContent: 'center',
    alignItems:     'center',
    gap:            5,
    marginBottom:   12,
  },
  dot: {
    width:        6,
    height:       6,
    borderRadius: 3,
  },
  dotActive: {
    width: 16,
  },

  // ── Hero block (single card inside carousel) ──
  heroBlock: {
    borderRadius: radius.card,
    borderWidth:  StyleSheet.hairlineWidth,
    padding:      16,
    overflow:     'hidden',
  },
  decHalo: {
    position:     'absolute',
    width:        140,
    height:       140,
    borderRadius: 70,
    top:          -40,
    right:        -40,
    opacity:      0.7,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           14,
    marginBottom:  14,
  },
  haloWrapper: {
    width:          46,
    height:         46,
    alignItems:     'center',
    justifyContent: 'center',
  },
  haloRing: {
    position:     'absolute',
    width:        46,
    height:       46,
    borderRadius: radius.heroIcon,
    borderWidth:  1.5,
  },
  heroIconTile: {
    width:          46,
    height:         46,
    borderRadius:   radius.heroIcon,
    alignItems:     'center',
    justifyContent: 'center',
  },
  heroText: {
    flex: 1,
    gap:  4,
  },
  heroDistance: {
    fontSize:      11,
    fontWeight:    '600',
    fontFamily:    'Geist-SemiBold',
    letterSpacing: 0.8,
    fontVariant:   ['tabular-nums'],
  },
  heroPlaceName: {
    fontWeight:    '600',
    fontFamily:    'Geist-SemiBold',
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize:   17,
    fontWeight: '500',
    fontFamily: 'Geist-Regular',
    lineHeight: 22,
  },
  heroThings: {
    fontVariant: ['tabular-nums'],
    fontSize:   13,
    lineHeight: 18,
    fontFamily: 'Geist-Regular',
  },
  ctaButton: {
    borderRadius:    radius.ctaBtn,
    paddingVertical: 12,
    alignItems:      'center',
  },
  ctaLabel: {
    textAlign:  'center',
    fontSize:   15,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
  },
  // ── A task that stays open for a walk (KAN-708) ──
  walkLine: {
    fontSize:    12,
    lineHeight:  17,
    fontFamily:  'Geist-SemiBold',
    fontVariant: ['tabular-nums'],
  },
  walkTitle: {
    fontFamily: 'Geist-Medium',
  },
  actions: {
    flexDirection: 'row',
    gap:           8,
  },
  actionsStacked: {
    flexDirection: 'column',
  },
  actionHalf: {
    flex: 1,
  },
  action: {
    minHeight:         44,
    paddingHorizontal: 8,
    paddingVertical:   8,
    borderRadius:      radius.ctaBtn,
    borderWidth:       1,
    alignItems:        'center',
    justifyContent:    'center',
  },
  another: {
    minHeight:      44,
    marginBottom:   -10,
    alignItems:     'center',
    justifyContent: 'center',
  },
  tryAnotherBtn: {
    marginTop:     8,
    borderRadius:  radius.ctaBtn,
    paddingVertical: 10,
    alignItems:    'center',
    borderWidth:   StyleSheet.hairlineWidth,
  },
  tryAnotherLabel: {
    fontSize:   14,
    fontFamily: 'Geist-Regular',
  },

  // ── Grey rows (also close / approaching) ──
  listSection: {
    borderRadius:      radius.card,
    borderWidth:       1,
    overflow:          'hidden',
    paddingHorizontal: 16,
  },
  listSectionLabel: {
    fontSize:      11,
    fontWeight:    '600',
    fontFamily:    'Geist-SemiBold',
    letterSpacing: 1,
    paddingTop:    12,
    marginBottom:  8,
  },
  idleRow: {
    flexDirection:   'row',
    alignItems:      'center',
    paddingVertical: 12,
    gap:             14,
  },
  idleIconTile: {
    width:          36,
    height:         36,
    borderRadius:   10,
    alignItems:     'center',
    justifyContent: 'center',
  },
  idleContent: {
    flex: 1,
    gap:  2,
  },
  idleTitle: {
    fontSize:   14,
    fontWeight: '500',
    fontFamily: 'Geist-Regular',
  },
  idleSub: {
    fontSize:   12,
    fontFamily: 'Geist-Regular',
    marginTop:  1,
  },
});
