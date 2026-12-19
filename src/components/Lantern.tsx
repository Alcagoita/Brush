/**
 * Lantern.tsx — KAN-301
 *
 * The Today header's persistent place-familiarity object, in the slot the
 * progress ring used to occupy. It is NOT the "hero" (that name belongs to the
 * NearbyCard's <100 m proximity card). Anatomy, top to bottom:
 *
 *   icon on a soft circular halo  →  location label with a chevron
 *
 * KAN-508 — the whole light (halo + word + chevron) is one tap target into
 * Places I know; only that group, never the whole zone, so the list under the
 * overlay still scrolls and takes taps. The pill stays only in `unset`, where
 * it is a real one-time ask ("Tell me").
 *
 * ── Division of labour (non-negotiable) ──
 * The WORD carries the information; the LIGHT carries the feeling. The label is
 * always present and always legible on the background — never inside the lit
 * area. Brightness alone would fail accessibility, so it is never load-bearing.
 *
 * ── Animation: halo only, never SVG (hard rule, KAN-157) ──
 * The breathing runs on the halo View (a plain background-colour View) via the
 * RN Animated `useNativeDriver` path. It is NEVER bound to the icon, which
 * renders through react-native-svg: animating svg props on the New Architecture
 * floods setNativeProps, the Fabric ShadowTree fails to converge, retries 1024×
 * and the app crashes. Every animated value here lives on a View.
 *
 * ── Two-state collapse ──
 * Reuses TodayScreen's `useCollapseAnimation` unmodified (AC12). This component
 * takes its two crossfade opacities as `restStyle` (visible at rest) and
 * `collapsedStyle` (visible when collapsed) and renders two static layouts that
 * cross-fade — nothing animates per frame, matching the KAN-157 doctrine.
 * Rendered without those props (unit tests) it shows the rest layout only.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Reanimated, { type AnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { spacing } from '../theme/tokens';
import type { Palette } from '../theme/tokens';
import { SECTION_H_COLLAPSED } from '../screens/TodayScreen/constants';
import { COPY } from '../constants/copy';
import { isLanternCall, type LanternNotice, type LanternShown } from '../utils/lantern';
import {
  ChevronRightIcon,
  CrosshairIcon,
  FootstepsIcon,
  HomeIcon,
  PinIcon,
  ShoppingBagIcon,
  SuitcaseIcon,
} from './AppIcon';
import type { IconProps } from './AppIcon/shared';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ── Visual constants (from the KAN-301 visual spec) ────────────────────────────
const HALO_EXPANDED = 52;
const HALO_COLLAPSED = 46;
const ICON_EXPANDED = 27;
const ICON_COLLAPSED = 25;
const LABEL_MAX_W = 149;

const BREATHE_CYCLE_MS = 4500;
const BREATHE_CYCLE_MS_UNSET = 6000;
const HALO_OPACITY_LIT = 0.16;
const HALO_OPACITY_UNSET = 0.10;
const BREATHE_LIT = { low: 0.14, high: 0.24 };
const BREATHE_UNSET = { low: 0.07, high: 0.13 };
const BREATHE_SCALE = 1.18;

type IconCmp = (props: IconProps) => React.JSX.Element;

interface Visual {
  Icon: IconCmp;
  haloToken: string;
  iconColor: string;
  label: string;
  /** KAN-569 — an area name can be long (a union of parishes): its rest label steps down in size. */
  fitLabel?: boolean;
  /** Only `unset` has a pill ("Tell me"); every other state is pressed as a whole. */
  pillLabel?: string;
  a11y: string;
  isUnset: boolean;
  baseOpacity: number;
  breathe: { low: number; high: number };
  cycleMs: number;
}

/** Maps a shown Lantern state to its icon, halo tint, label and a11y. Every
 *  kind renders (the Lantern is never empty); `locating`/`unavailable` reuse
 *  the unset state's neutral halo, differing only in the word. */
function getVisual(state: LanternShown, palette: Palette): Visual {
  const lit = {
    baseOpacity: HALO_OPACITY_LIT,
    breathe: BREATHE_LIT,
    cycleMs: BREATHE_CYCLE_MS,
    isUnset: false,
  };
  const neutral = {
    Icon: CrosshairIcon, haloToken: palette.haloUnset, iconColor: palette.muted,
    isUnset: true,
    baseOpacity: HALO_OPACITY_UNSET, breathe: BREATHE_UNSET, cycleMs: BREATHE_CYCLE_MS_UNSET,
  } as const;
  switch (state.kind) {
    case 'home':
      return {
        Icon: HomeIcon, haloToken: palette.haloHome, iconColor: palette.text,
        label: COPY.lantern.home,
        a11y: COPY.lantern.placesPillA11y(COPY.lantern.home),
        ...lit,
      };
    case 'outside': {
      const label = state.cityName ?? COPY.lantern.outside;
      return {
        Icon: PinIcon, haloToken: palette.haloPlace, iconColor: palette.text,
        label, fitLabel: true, a11y: COPY.lantern.placesPillA11y(label),
        ...lit,
      };
    }
    case 'mall':
      return {
        Icon: ShoppingBagIcon, haloToken: palette.haloMall, iconColor: palette.text,
        label: state.name, a11y: COPY.lantern.placesPillA11y(state.name),
        ...lit,
      };
    case 'day':
      return {
        Icon: FootstepsIcon, haloToken: palette.haloDay, iconColor: palette.text,
        label: state.name, fitLabel: true, a11y: COPY.lantern.dayOutA11y(state.name),
        ...lit,
      };
    case 'trip':
      return {
        Icon: SuitcaseIcon, haloToken: palette.haloPlace, iconColor: palette.text,
        label: state.destination, a11y: COPY.lantern.placesPillA11y(state.destination),
        ...lit,
      };
    case 'unset':
      return {
        ...neutral,
        label: COPY.lantern.whereIsHome, pillLabel: COPY.lantern.tellMe,
        a11y: COPY.lantern.setHomePillA11y,
      };
    case 'locating':
      return {
        ...neutral,
        label: COPY.lantern.lookingAround,
        a11y: COPY.lantern.placesPillA11y(COPY.lantern.lookingAround),
      };
    case 'unavailable':
      return {
        ...neutral,
        label: COPY.lantern.cantFindYou,
        a11y: COPY.lantern.placesPillA11y(COPY.lantern.cantFindYou),
      };
  }
}

// ── Halo — the only animated element; a background-colour View, never SVG ──────
function Halo({
  token, iconColor, Icon, size, iconSize, baseOpacity, breathe, cycleMs, reduceMotion,
}: {
  token: string; iconColor: string; Icon: IconCmp; size: number; iconSize: number;
  baseOpacity: number; breathe: { low: number; high: number }; cycleMs: number; reduceMotion: boolean;
}) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) { t.setValue(0); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: cycleMs / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: cycleMs / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, cycleMs, t]);

  const scale = reduceMotion ? 1 : t.interpolate({ inputRange: [0, 1], outputRange: [1, BREATHE_SCALE] });
  const opacity = reduceMotion ? baseOpacity : t.interpolate({ inputRange: [0, 1], outputRange: [breathe.low, breathe.high] });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: token,
          transform: [{ scale }],
          opacity,
        }}
      />
      <Icon color={iconColor} size={iconSize} />
    </View>
  );
}

// ── The gentle press spring (scale 0.97 and back), on a View — never the SVG.
// Off with reduce motion. ──
function usePressScale(reduceMotion: boolean) {
  const scale = useRef(new Animated.Value(1)).current;
  return {
    scale,
    onPressIn: () => {
      if (!reduceMotion) { Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 40, bounciness: 0 }).start(); }
    },
    onPressOut: () => {
      if (!reduceMotion) { Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 40, bounciness: 4 }).start(); }
    },
  };
}

// ── Pill — the unset state's one-time ask ("Tell me") ──────────────────────────
function Pill({
  label, expanded, onPress, a11yLabel, palette, reduceMotion,
}: {
  label: string; expanded: boolean; onPress?: () => void; a11yLabel: string; palette: Palette; reduceMotion: boolean;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(reduceMotion);
  const s = expanded ? { text: 11.5, chev: 11 } : { text: 13, chev: 12 };

  return (
    <AnimatedPressable
      testID="lantern-pill"
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      // The rest-layout (expanded) pill is short by the visual spec (5px vertical
      // padding); a larger hitSlop lifts its effective touch target to ≥44px
      // without changing the visual. The compact pill is already tall enough.
      hitSlop={expanded ? 12 : 8}
      style={[
        styles.pillBase,
        expanded ? styles.pillExpanded : styles.pillCompact,
        { backgroundColor: palette.nearTint2, borderColor: palette.nearBorder, transform: [{ scale }] },
      ]}>
      <Text style={[styles.pillText, { fontSize: s.text, letterSpacing: -0.025 * s.text, color: palette.nearText }]}>
        {label}
      </Text>
      <ChevronRightIcon color={palette.nearText} size={s.chev} strokeWidth={2.4} />
    </AnimatedPressable>
  );
}

// ── The light as a door (KAN-508): halo + word + chevron, one tap target ──────
function LightButton({
  testID, onPress, a11yLabel, reduceMotion, style, children,
}: {
  testID: string; onPress?: () => void; a11yLabel: string; reduceMotion: boolean;
  style: ViewStyle; children: React.ReactNode;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(reduceMotion);
  return (
    <AnimatedPressable
      testID={testID}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      hitSlop={8}
      style={[style, { transform: [{ scale }] }]}>
      {children}
    </AnimatedPressable>
  );
}

/**
 * Rest-label size for a name of this length: the full 32.4 for a short name,
 * then two steps down to a 22 floor (KAN-569). A long word steps it down too,
 * so no word is split across two lines (KAN-619).
 */
export function restLabelSize(label: string): number {
  const length = [...label].length;
  const longestWord = Math.max(0, ...label.split(/\s+/).map(word => [...word].length));
  if (length <= 12 && longestWord <= 8) { return 32.4; }
  if (length <= 22 && longestWord <= 10) { return 26; }
  return 22;
}

/**
 * KAN-619 — a one-word name is never split over two lines: it keeps one line
 * and shrinks until it fits. A name of two or more words may take two lines
 * (Bela Vista).
 */
export function nameLineProps(label: string): { numberOfLines: number; adjustsFontSizeToFit?: true; minimumFontScale?: number } {
  return /\s/.test(label.trim())
    ? { numberOfLines: 2 }
    : { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.5 };
}

export interface LanternProps {
  state: LanternShown;
  /** Press handler: the pill in `unset` (→ HomeAddress), the whole light in
   *  every other state (→ Places, KAN-508). */
  onPress?: () => void;
  /** Reanimated opacity style visible at rest (TodayScreen's captionStyle). */
  restStyle?: AnimatedStyle<ViewStyle>;
  /** Reanimated opacity style visible when collapsed (TodayScreen's collapsedStyle). */
  collapsedStyle?: AnimatedStyle<ViewStyle>;
  /** JS mirror of the collapse state — drives which layer receives touches. */
  collapsed?: boolean;
  /**
   * KAN-349 — what the app owes the user an explanation about here, or null for
   * the calm empty zone. Rendered in the rest layout only: the collapsed row has
   * no vertical room beside the icon/label/pill, and a quiet aside is not worth
   * displacing the place name for once the user has scrolled past it. The state
   * itself persists, so the line is there again at rest.
   */
  notice?: LanternNotice | null;
  /**
   * KAN-509 — the place a call names: the favourite close by, or the brand
   * that became a usual (with its type, lower-cased). Read only when `notice`
   * is one of the two calls.
   */
  callName?: string | null;
  callTypeLabel?: string | null;
  /** KAN-620 — the favourite's line is its own tap, apart from the light: it opens the favourite's sheet. */
  onCallPress?: () => void;
  /** Test override for reduce-motion. */
  reduceMotionOverride?: boolean;
}

export default function Lantern({
  state, notice = null, callName = null, callTypeLabel = null, onCallPress, onPress, restStyle, collapsedStyle, collapsed = false,
  reduceMotionOverride,
}: LanternProps) {
  const { palette } = useTheme();
  // The three text colours, memoized per palette instead of re-allocated as
  // object literals on every render (matches TeachSheet's themedStyles).
  const themedStyles = useMemo(() => StyleSheet.create({
    restLabel:      { color: palette.text },
    collapsedLabel: { color: palette.text },
    notice:         { color: palette.muted },
    call:           { color: palette.nearText },
    dot:            { backgroundColor: palette.accent, borderColor: palette.bg },
  }), [palette]);
  const [reduceMotion, setReduceMotion] = useState(reduceMotionOverride ?? false);

  useEffect(() => {
    if (reduceMotionOverride != null) { return; }
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, [reduceMotionOverride]);

  const v = getVisual(state, palette);

  // KAN-509 — a call needs the place it names; without one it is no call.
  const call = isLanternCall(notice) && callName ? notice : null;
  const callText = call === 'favouriteNear' ? COPY.lantern.favouriteNear(callName!)
    : call === 'newUsual' ? COPY.lantern.newUsual(callName!, callTypeLabel ?? '')
      : null;
  const a11y = call === 'favouriteNear' ? COPY.lantern.favouriteCallA11y(v.label)
    : callText != null ? COPY.lantern.callA11y(v.label, callText)
      : v.a11y;

  const noticeText = callText != null ? callText
    : isLanternCall(notice) ? null
    : notice === 'building' ? COPY.lantern.buildingArea
    : notice === 'nearestOnly' ? COPY.lantern.nearestOnly
    : notice === 'degraded' ? COPY.lantern.degradedArea
      : notice === 'saving' ? COPY.lantern.savingBattery
        : notice === 'firstDaysHint' ? COPY.lantern.firstDaysHint
        : notice === 'nothingInCentre' ? COPY.lantern.nothingInCentre
          : notice === 'nothingNear' ? COPY.lantern.nothingNear
          : notice === 'closedNear' ? COPY.lantern.closedNear
            : null;

  const restSize = v.fitLabel ? restLabelSize(v.label) : null;
  const restLabelFit = restSize == null ? null
    : { fontSize: restSize, letterSpacing: -0.025 * restSize, lineHeight: Math.round(restSize * 1.05) };

  // The chevron reads as part of the word: about half its cap height (KAN-508).
  const restChevron = Math.round((restSize ?? 32.4) / 2);
  const noticeLine = noticeText != null && (
    <Text
      testID={call ? 'lantern-call-line' : undefined}
      style={[styles.notice, call ? themedStyles.call : themedStyles.notice, call === 'favouriteNear' && onCallPress ? styles.noticeInRow : null]}
      numberOfLines={notice === 'nearestOnly' ? 3 : 2}
      accessibilityRole="text">
      {noticeText}
    </Text>
  );
  // KAN-620 — the favourite's line opens its sheet. Its own target, below the
  // light's slop, so the light still opens Places.
  const noticeView = call === 'favouriteNear' && onCallPress ? (
    <Pressable
      testID="lantern-call-press"
      onPress={onCallPress}
      hitSlop={{ top: 0, bottom: 14, left: 12, right: 12 }}
      style={({ pressed }) => [styles.callRow, { opacity: pressed ? 0.6 : 1 }]}
      accessibilityRole="button"
      accessibilityLabel={COPY.lantern.favouriteLineA11y(callName!)}>
      {noticeLine}
      <ChevronRightIcon color={palette.faint} size={13} strokeWidth={2} />
    </Pressable>
  ) : noticeLine;
  // The dot: a plain View beside the halo, never inside or animated with the
  // SVG icon (KAN-157). No pulse, no number. KAN-620: only a call there is
  // something to do about has one, the favourite close by.
  const dot = (testID: string) => call === 'favouriteNear' && (
    <View testID={testID} style={[styles.dot, themedStyles.dot]} pointerEvents="none" />
  );
  const restHalo = (
    <View>
      <Halo
        token={v.haloToken} iconColor={v.iconColor} Icon={v.Icon}
        size={HALO_EXPANDED} iconSize={ICON_EXPANDED}
        baseOpacity={v.baseOpacity} breathe={v.breathe} cycleMs={v.cycleMs} reduceMotion={reduceMotion}
      />
      {dot('lantern-dot')}
    </View>
  );
  const restLabel = (
    <Text testID="lantern-name" style={[styles.restLabel, themedStyles.restLabel, restLabelFit]} {...nameLineProps(v.label)}>
      {v.label}
    </Text>
  );

  // ── Rest layout — centred column ──
  const restContent = v.pillLabel != null ? (
    <>
      {restHalo}
      <View style={styles.restLabelRow}>{restLabel}</View>
      <View style={styles.restPill}>
        <Pill label={v.pillLabel} expanded onPress={onPress} a11yLabel={v.a11y} palette={palette} reduceMotion={reduceMotion} />
      </View>
      {noticeView}
    </>
  ) : (
    <>
      <LightButton testID="lantern-light" onPress={onPress} a11yLabel={a11y} reduceMotion={reduceMotion} style={styles.restGroup}>
        {restHalo}
        <View style={styles.restLabelRow}>
          {restLabel}
          <ChevronRightIcon color={palette.faint} size={restChevron} strokeWidth={2} />
        </View>
      </LightButton>
      {noticeView}
    </>
  );

  const collapsedHalo = (
    <View>
      <Halo
        token={v.haloToken} iconColor={v.iconColor} Icon={v.Icon}
        size={HALO_COLLAPSED} iconSize={ICON_COLLAPSED}
        baseOpacity={v.baseOpacity} breathe={v.breathe} cycleMs={v.cycleMs} reduceMotion={reduceMotion}
      />
      {dot('lantern-dot-collapsed')}
    </View>
  );

  // ── Collapsed layout. Unset keeps its two zones: icon over label on the
  // left, the pill on the right. Every other state is one centred group, icon
  // over label + chevron, pressed as a whole (KAN-508). Height unchanged. ──
  const collapsedContent = v.pillLabel != null ? (
    <>
      <View style={styles.collapsedLeftZone}>
        <View style={styles.collapsedGroup}>
          {collapsedHalo}
          <View style={styles.collapsedLabelRow}>
            <Text style={[styles.collapsedLabel, themedStyles.collapsedLabel]} {...nameLineProps(v.label)}>
              {v.label}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.collapsedRightZone}>
        <Pill label={v.pillLabel} expanded={false} onPress={onPress} a11yLabel={v.a11y} palette={palette} reduceMotion={reduceMotion} />
      </View>
    </>
  ) : (
    <View style={styles.collapsedCentre}>
      <LightButton testID="lantern-light-collapsed" onPress={onPress} a11yLabel={a11y} reduceMotion={reduceMotion} style={styles.collapsedGroup}>
        {collapsedHalo}
        <View style={styles.collapsedLabelRow}>
          <Text testID="lantern-name-collapsed" style={[styles.collapsedLabel, themedStyles.collapsedLabel]} {...nameLineProps(v.label)}>
            {v.label}
          </Text>
          <ChevronRightIcon color={palette.faint} size={12} strokeWidth={2} />
        </View>
      </LightButton>
    </View>
  );

  // Rendered standalone (unit tests): rest layout only, no crossfade.
  if (!restStyle && !collapsedStyle) {
    return (
      <View style={styles.restLayer} pointerEvents="box-none">
        {restContent}
      </View>
    );
  }

  return (
    <>
      <Reanimated.View testID="lantern-rest" style={[styles.restLayer, restStyle]} pointerEvents={collapsed ? 'none' : 'box-none'}>
        {restContent}
      </Reanimated.View>
      <Reanimated.View testID="lantern-collapsed" style={[styles.collapsedLayer, collapsedStyle]} pointerEvents={collapsed ? 'box-none' : 'none'}>
        {collapsedContent}
      </Reanimated.View>
    </>
  );
}

const styles = StyleSheet.create({
  restLayer: {
    position: 'absolute',
    top: 0, bottom: 0, left: 0, right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // KAN-508 — the light's press target: sized to its content, never the zone.
  restGroup: {
    alignItems: 'center',
  },
  restLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 20,
    maxWidth: LABEL_MAX_W + 20,
  },
  restLabel: {
    fontSize: 32.4,
    fontFamily: 'Geist-Medium',
    fontWeight: '500',
    letterSpacing: -0.81,        // -0.025em at 32.4
    lineHeight: 34,              // 1.05
    maxWidth: LABEL_MAX_W,
    textAlign: 'center',
    flexShrink: 1,
  },
  restPill: {
    marginTop: 10,
  },
  collapsedLayer: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    height: SECTION_H_COLLAPSED,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: spacing.page,
  },
  // Two equal zones (KAN-301 revision). Left holds the centred icon+label; the
  // label has this whole half to grow into and wraps to two lines. Right holds
  // the pill, left-aligned, so it sits at the midpoint.
  collapsedLeftZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  // KAN-508 — the one centred group when there is no pill.
  collapsedCentre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  collapsedRightZone: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  // Icon stacked on top of its label, with breathing room between them.
  collapsedGroup: {
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  collapsedLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  collapsedLabel: {
    fontSize: 17,
    fontFamily: 'Geist-Medium',
    fontWeight: '500',
    letterSpacing: -0.425,       // -0.025em at 17
    lineHeight: 20,
    textAlign: 'center',
    flexShrink: 1,
  },
  // KAN-349 — a quiet aside on the background, below the word. Muted text, no
  // icon, no warning colour, no surface of its own: it explains, it doesn't
  // alarm. Sized and capped so it lives inside the zone's existing slack and
  // never pushes Nearby down (see SECTION_H_REST).
  // KAN-620 — the favourite's line as a tap: starts where the light's 8 px slop ends.
  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 2,
    minHeight: 30,
    maxWidth: 260,
  },
  noticeInRow: { marginTop: 0, flexShrink: 1 },
  notice: {
    marginTop: 10,
    maxWidth: 260,
    fontSize: 13,
    fontFamily: 'Geist-Regular',
    fontWeight: '400',
    lineHeight: 17,
    textAlign: 'center',
  },
  // KAN-509 — the call's dot at the halo's top-right: 10 px, a 2 px ring in
  // the page colour so it separates from the halo.
  dot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  // ── Pill (static layout; colours + press transform stay inline) ──
  pillBase: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
  },
  pillExpanded: {
    gap: 5,
    paddingTop: 5,
    paddingBottom: 5,
    paddingLeft: 11,
    paddingRight: 9,
  },
  pillCompact: {
    gap: 6,
    paddingTop: 9,
    paddingBottom: 9,
    paddingLeft: 15,
    paddingRight: 13,
  },
  pillText: {
    fontFamily: 'Geist-Medium',
    fontWeight: '500',
  },
});
