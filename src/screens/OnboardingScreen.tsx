/**
 * OnboardingScreen — KAN-641
 *
 * A short practice run that shows the one thing Brush does: say what you need,
 * forget it, see it when you are near a place for it, brush it away.
 *
 *   welcome → pick one of four → waiting, and a walk → near → brush → done
 *
 * One thing to do on each screen, no wrong answer, no dead end. Nothing in it
 * is real: no task, no points, no location, no server call. Only the end is
 * kept (`onboardingDone`), so closing the app halfway starts it again.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  I18nManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRightIcon, PoiIcon, WalkerIcon } from '../components/AppIcon';
import BrushCircle from '../components/BrushCircle';
import BrushWash from '../components/BrushWash';
import PoiChip from '../components/PoiChip';
import TitleBristles from '../components/TitleBristles';
import { COPY } from '../constants/copy';
import { useBrushPaint } from '../hooks/useBrushPaint';
import { reportHandledError } from '../services/crashlytics';
import { upsertUser } from '../services/firestore';
import { formatDistance, placeTypeLabel } from '../services/maps';
import { useNewTaskSheetStore } from '../store/newTaskSheetStore';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';

type Stage = 'welcome' | 'pick' | 'waiting' | 'near' | 'done';
type Pick = keyof typeof COPY.onboarding.picks;
type WalkState = 'still' | 'walking' | 'arrived';

const PREVIOUS_STAGE = {
  pick: 'welcome',
  waiting: 'pick',
  near: 'waiting',
  done: 'near',
} as const;

const PICKS: Pick[] = ['supermarket', 'atm', 'pharmacy', 'cafe'];

/** How near the place is once the walk is over, on the Nearby card. */
const NEAR_M = 40;
/** The practice walk: this many steps, two poses in turn. */
const STEPS = 14;
const WALK_MS = 3000;
/** Beside the place, now lit, long enough to be seen before Near opens. */
const ARRIVED_MS = 700;
const LIT_MS = 200;
/** Long enough for the paint to finish (useBrushPaint), and to be seen. */
const BRUSHED_MS = 1300;

const WALKER = 48;
/** Between the user's label and the place's name, once beside it. */
const WALKER_GAP = 12;
const TILE = 46;
const FINGER = 30;
const FINGER_LEFT = 36;
const FINGER_TRAVEL = 230;
const FINGER_MS = 2400;

/** "brus", the drawn "h" and the peach dot, as on the sign-in screen. */
function BrushLogo({ size }: { size: number }) {
  const { palette } = useTheme();
  const stroke = {
    stroke: palette.text, strokeWidth: size * 0.153, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none',
  } as const;
  const dot = size * 0.113;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={COPY.onboarding.logoA11y} style={styles.logo}>
      <Text
        allowFontScaling={false}
        style={[styles.logoText, { color: palette.text, fontSize: size, letterSpacing: size * -0.06, lineHeight: size * 1.1 }]}>
        brus
      </Text>
      <Svg width={size * 0.72} height={size} viewBox="0 0 72 100" style={[styles.logoH, { marginLeft: size * -0.085 }]}>
        <Path d="M 9 6 L 9 76" {...stroke} />
        <Path d="M 9 40 C 9 30 18 24 30 24 C 42 24 49 31 49 42 L 49 68 C 49 74.5 53.5 77 60 74 C 64 72 66.5 68.5 68 64" {...stroke} />
      </Svg>
      <View
        style={{
          position: 'absolute', right: size * -0.05, top: size * 0.28,
          width: dot, height: dot, borderRadius: dot / 2, backgroundColor: palette.accent,
        }}
      />
    </View>
  );
}

function MainButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [styles.mainButton, { backgroundColor: palette.text, opacity: pressed ? 0.8 : 1 }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}>
      <Text style={[styles.mainButtonLabel, { color: palette.bg }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * The user, walking down a street that runs on past the place (KAN-701): they
 * come by it, they are not going to it. Amber only on arrival: it means "now".
 */
function Walk({ poi, walk }: { poi: Pick; walk: WalkState }) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const [walkerWidth, setWalkerWidth] = useState(0);
  const [placeWidth, setPlaceWidth] = useState(0);
  const along = useSharedValue(0);
  const lit = useSharedValue(0);
  useEffect(() => {
    if (walk === 'walking') { along.value = withTiming(1, { duration: WALK_MS, easing: Easing.linear }); }
    if (walk === 'arrived') { lit.value = withTiming(1, { duration: LIT_MS }); }
  }, [walk, along, lit]);

  const direction = I18nManager.isRTL ? -1 : 1;
  const reach = direction * Math.max(0, width - placeWidth - walkerWidth - WALKER_GAP);
  const walkerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: along.value * reach }] }));
  // Odd steps have the legs passing, and stand a little taller. The walk ends on an even one.
  const apartStyle = useAnimatedStyle(() => ({ opacity: Math.floor(along.value * STEPS) % 2 === 0 ? 1 : 0 }));
  const passingStyle = useAnimatedStyle(() => {
    const passing = Math.floor(along.value * STEPS) % 2 === 1;
    return { opacity: passing ? 1 : 0, transform: [{ translateY: passing ? -1.5 : 0 }] };
  });
  const litStyle = useAnimatedStyle(() => ({ opacity: lit.value }));
  const place = placeTypeLabel(poi);

  return (
    <View
      testID="walk-scene"
      style={styles.scene}
      accessible
      accessibilityLabel={COPY.onboarding.walkSceneA11y(place)}>
      <View testID="walk-street" style={styles.street} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        <Animated.View
          testID="walker"
          style={[styles.walker, walkerStyle]}
          onLayout={e => setWalkerWidth(e.nativeEvent.layout.width)}>
          <Text style={[styles.you, { color: palette.text }]}>{COPY.onboarding.you}</Text>
          <View style={[styles.walkerFigure, { transform: [{ scaleX: direction }] }]}>
            <Animated.View style={[StyleSheet.absoluteFill, apartStyle]}>
              <WalkerIcon color={palette.text} size={WALKER} />
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, passingStyle]}>
              <WalkerIcon color={palette.text} size={WALKER} passing />
            </Animated.View>
          </View>
        </Animated.View>
        <View testID="walk-place" style={styles.streetPlace} onLayout={e => setPlaceWidth(e.nativeEvent.layout.width)}>
          <View style={[styles.placeTile, { backgroundColor: palette.surface2 }]}>
            <PoiIcon type={poi} color={palette.muted} size={22} />
            <Animated.View
              style={[
                StyleSheet.absoluteFill, styles.placeTile, styles.litTile,
                { backgroundColor: palette.nearTint2, borderColor: palette.nearBorder }, litStyle,
              ]}>
              <PoiIcon type={poi} color={palette.nearText} size={22} />
            </Animated.View>
          </View>
          <Text style={[styles.small, styles.centred, { color: palette.text }]}>{place}</Text>
        </View>
      </View>
      <Svg width="100%" height={2}>
        <Line
          x1={1} y1={1} x2={Math.max(1, width - 1)} y2={1}
          stroke={palette.faint} strokeWidth={2} strokeLinecap="round" strokeDasharray="0.1 5"
        />
      </Svg>
    </View>
  );
}

/** The Nearby card as Today draws it, without its button: there is no real place to open. */
function PracticeNearby({ poi }: { poi: Pick }) {
  const { palette } = useTheme();
  return (
    <View style={styles.scene}>
      <View style={styles.nearHeader}>
        <View style={[styles.nearDot, { backgroundColor: palette.accent }]} />
        <Text style={[styles.nearLabel, { color: palette.muted }]}>{COPY.nearbyCard.headerNowLabel.toUpperCase()}</Text>
      </View>
      <View style={[styles.nearCard, { backgroundColor: palette.nearTint, borderColor: palette.nearBorder }]}>
        <View style={[styles.placeTile, { backgroundColor: palette.nearTint2 }]}>
          <PoiIcon type={poi} color={palette.nearText} size={22} />
        </View>
        <View style={styles.nearText}>
          <Text style={[styles.nearPlace, { color: palette.nearText }]}>
            {`${placeTypeLabel(poi)} · ${formatDistance(NEAR_M)}`}
          </Text>
          <Text style={[styles.nearTask, { color: palette.text }]}>{COPY.onboarding.picks[poi].task}</Text>
        </View>
      </View>
    </View>
  );
}

/** A fingertip crossing the task, again and again, to show the swipe. */
function Fingertip({ rowWidth }: { rowWidth: number }) {
  const { palette } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: FINGER_MS, easing: Easing.inOut(Easing.ease) }), -1);
  }, [t]);
  const travel = Math.min(FINGER_TRAVEL, Math.max(0, rowWidth - FINGER_LEFT - FINGER));
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.15, 0.7, 0.85, 1], [0, 1, 1, 0, 0]),
    transform: [{ translateX: interpolate(t.value, [0, 0.7, 1], [0, travel, travel]) }],
  }));
  return (
    <Animated.View
      testID="practice-fingertip"
      pointerEvents="none"
      style={[styles.finger, { backgroundColor: `${palette.nearTint2}cc`, borderColor: palette.accent }, style]}
    />
  );
}

/** The practice task. It looks and brushes like a row on Today, and is only drawn. */
function PracticeRow({ poi, canBrush, brushed, onBrush, showFinger }: {
  poi: Pick;
  canBrush: boolean;
  brushed: boolean;
  onBrush: () => void;
  showFinger: boolean;
}) {
  const { palette } = useTheme();
  const { task } = COPY.onboarding.picks[poi];
  const paint = useBrushPaint({ done: brushed, enabled: canBrush, onSwiped: onBrush, testID: 'practice-swipe' });
  const { onRowLayout } = paint;
  const [rowWidth, setRowWidth] = useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    onRowLayout(e);
    setRowWidth(e.nativeEvent.layout.width);
  }, [onRowLayout]);

  return (
    <View style={[styles.row, { borderColor: palette.line }]} onLayout={onLayout}>
      {paint.painting && <BrushWash {...paint.painting} styles={paint.washStyles} />}
      <Pressable
        testID="practice-circle"
        onPress={onBrush}
        disabled={!canBrush}
        // 22 + 11 * 2 = a 44 pt target, as on Today.
        hitSlop={11}
        accessible={canBrush}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: brushed }}
        accessibilityLabel={COPY.taskRow.brushAway(task)}>
        <BrushCircle done={brushed} />
      </Pressable>
      <GestureDetector gesture={paint.swipe}>
        <View style={styles.rowBody} onLayout={paint.onBodyLayout}>
          <View style={styles.rowTitle}>
            {(brushed || paint.painting) && (
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, paint.strokeStyle]}>
                <TitleBristles {...paint.titleSize} />
              </Animated.View>
            )}
            <Text
              style={[styles.rowTitleText, { color: palette.text }]}
              onLayout={paint.onTitleLayout}>
              {task}
            </Text>
          </View>
          <View style={styles.rowChip}><PoiChip poi={poi} /></View>
        </View>
      </GestureDetector>
      {showFinger && !paint.painting && <Fingertip rowWidth={rowWidth} />}
    </View>
  );
}

function stageWords(stage: Stage, poi: Pick): { title: string; body: string } {
  const c = COPY.onboarding;
  switch (stage) {
    case 'welcome': return { title: c.welcomeTitle, body: c.welcomeBody };
    case 'pick':    return { title: c.pickTitle, body: c.pickBody };
    case 'waiting': return { title: c.waitingTitle, body: c.waitingBody };
    case 'near':    return { title: c.picks[poi].near, body: c.nearBody };
    case 'done':    return { title: c.doneTitle, body: c.doneBody };
  }
}

interface Props {
  uid: string;
  onComplete: () => void;
}

export default function OnboardingScreen({ uid, onComplete }: Props) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const [stage, setStage] = useState<Stage>('welcome');
  const [poi, setPoi] = useState<Pick>('supermarket');
  const [walk, setWalk] = useState<WalkState>('still');
  const [brushed, setBrushed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    // Leave Back to Android when there is no previous screen.
    if (stage === 'welcome') { return; }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // Cancel pending walk and paint transitions and let the user replay them.
      setWalk('still');
      setBrushed(false);
      setStage(PREVIOUS_STAGE[stage]);
      return true;
    });
    return () => sub.remove();
  }, [stage]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(err => reportHandledError('[OnboardingScreen] reduce motion check failed', err));
  }, []);

  const { title, body } = stageWords(stage, poi);
  const spoken = useRef('');
  spoken.current = `${title.replace('\n', ' ')} ${body}`;
  useEffect(() => { AccessibilityInfo.announceForAccessibility(spoken.current); }, [stage]);

  const choose = useCallback((picked: Pick) => {
    setPoi(picked);
    setStage('waiting');
  }, []);

  const startWalk = useCallback(() => {
    if (reduceMotion) { setStage('near'); return; }
    AccessibilityInfo.announceForAccessibility(COPY.onboarding.walkingA11y);
    setWalk('walking');
  }, [reduceMotion]);

  useEffect(() => {
    if (walk === 'still') { return; }
    const next = walk === 'walking'
      ? setTimeout(() => setWalk('arrived'), WALK_MS)
      : setTimeout(() => { setWalk('still'); setStage('near'); }, ARRIVED_MS);
    return () => clearTimeout(next);
  }, [walk]);

  const brush = useCallback(() => setBrushed(true), []);
  useEffect(() => {
    if (!brushed) { return; }
    const next = setTimeout(() => setStage('done'), BRUSHED_MS);
    return () => clearTimeout(next);
  }, [brushed]);

  const finish = useCallback((addSomething: boolean) => {
    // KAN-582: the phone's copy has it at once; finishing never waits for the server.
    upsertUser(uid, { onboardingDone: true })
      .catch(err => reportHandledError('[OnboardingScreen] onboardingDone sync failed', err));
    // Today's own sheet, waiting open when Today appears.
    if (addSomething) { useNewTaskSheetStore.getState().open(); }
    onComplete();
  }, [uid, onComplete]);

  const welcome = stage === 'welcome';
  const canBrush = stage === 'near' && !brushed;
  const words = (
    <>
      <Text
        style={[styles.title, welcome && styles.centred, { color: palette.text }]}
        accessibilityRole="header">
        {title}
      </Text>
      <Text style={[styles.body, welcome && styles.welcomeBody, { color: palette.muted }]}>{body}</Text>
    </>
  );

  return (
    <ScrollView
      // A new screen starts at its top, also after a scroll with large text.
      key={welcome || stage === 'pick' ? stage : 'practice'}
      style={{ backgroundColor: palette.bg }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + (welcome ? 0 : 48), paddingBottom: insets.bottom + 24 },
      ]}
      alwaysBounceVertical={false}
      showsVerticalScrollIndicator={false}>
      {welcome ? (
        <>
          <View style={styles.welcome}>
            <BrushLogo size={66} />
            <View style={styles.welcomeWords}>{words}</View>
          </View>
          <MainButton label={COPY.onboarding.letsBegin} onPress={() => setStage('pick')} />
          <Text style={[styles.small, styles.centred, styles.underButton, { color: palette.muted }]}>
            {COPY.onboarding.nothingSaved}
          </Text>
        </>
      ) : (
        <>
          <View style={styles.words}>{words}</View>

          {stage === 'pick' && (
            <View style={[styles.picks, { borderColor: palette.line }]}>
              {PICKS.map(key => {
                const { task, place } = COPY.onboarding.picks[key];
                return (
                  <Pressable
                    key={key}
                    style={({ pressed }) => [styles.pick, { borderColor: palette.line, opacity: pressed ? 0.65 : 1 }]}
                    onPress={() => choose(key)}
                    accessibilityRole="button"
                    accessibilityLabel={`${task}, ${place}`}>
                    <View style={[styles.pickTile, { backgroundColor: palette.surface2 }]}>
                      <PoiIcon type={key} color={palette.muted} size={20} />
                    </View>
                    <View style={styles.pickText}>
                      <Text style={[styles.pickTask, { color: palette.text }]}>{task}</Text>
                      <Text style={[styles.small, { color: palette.muted }]}>{place}</Text>
                    </View>
                    <ChevronRightIcon color={palette.faint} size={14} strokeWidth={1.8} />
                  </Pressable>
                );
              })}
            </View>
          )}

          {stage === 'waiting' && (
            <>
              <Walk poi={poi} walk={walk} />
              {/* Right under the walk, where the eye is. Its room stays while they walk. */}
              <View style={styles.walkAction}>
                {walk === 'still' && <MainButton label={COPY.onboarding.walk} onPress={startWalk} />}
              </View>
            </>
          )}
          {stage === 'near' && <PracticeNearby poi={poi} />}
          {(stage === 'near' || stage === 'done') && (
            <PracticeRow
              poi={poi}
              canBrush={canBrush}
              brushed={brushed}
              onBrush={brush}
              showFinger={canBrush && !reduceMotion}
            />
          )}
          {canBrush && (
            <Text style={[styles.hint, { color: palette.text }]}>{COPY.onboarding.swipeHint}</Text>
          )}

          <View style={styles.spacer} />

          {stage === 'done' && (
            <>
              <Text style={[styles.small, styles.centred, styles.overButton, { color: palette.muted }]}>
                {COPY.onboarding.onlyPractice}
              </Text>
              <MainButton label={COPY.onboarding.addSomething} onPress={() => finish(true)} />
              <Pressable
                style={({ pressed }) => [styles.later, { opacity: pressed ? 0.6 : 1 }]}
                onPress={() => finish(false)}
                accessibilityRole="button"
                accessibilityLabel={COPY.onboarding.later}>
                <Text style={[styles.laterLabel, { color: palette.muted }]}>{COPY.onboarding.later}</Text>
              </Pressable>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: spacing.page },
  spacer: { flexGrow: 1, minHeight: 24 },
  centred: { textAlign: 'center' },

  logo: { flexDirection: 'row', alignItems: 'flex-end' },
  logoText: { fontFamily: 'Geist-SemiBold', fontWeight: '600', includeFontPadding: false },
  logoH: { overflow: 'visible' },

  welcome: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  welcomeWords: { marginTop: 36, alignItems: 'center' },
  welcomeBody: { textAlign: 'center', maxWidth: 280, marginTop: 10 },

  words: { minHeight: 98 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '600', fontFamily: 'Geist-SemiBold', letterSpacing: -0.52 },
  body: { marginTop: 8, fontSize: 17, lineHeight: 25, fontFamily: 'Geist-Regular' },
  small: { fontSize: 13, lineHeight: 18, fontFamily: 'Geist-Regular', fontVariant: ['tabular-nums'] },
  hint: { marginTop: 14, fontSize: 15, lineHeight: 21, fontFamily: 'Geist-Regular' },

  mainButton: {
    minHeight:         54,
    borderRadius:      radius.card,
    paddingVertical:   14,
    paddingHorizontal: 16,
    alignItems:        'center',
    justifyContent:    'center',
  },
  mainButtonLabel: { fontSize: 16, fontWeight: '600', fontFamily: 'Geist-SemiBold', textAlign: 'center' },
  underButton: { marginTop: 14 },
  overButton: { marginBottom: 16 },
  later: { marginTop: 4, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  laterLabel: { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium' },

  picks: { marginTop: 32, borderTopWidth: 1 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1 },
  pickTile: { width: 36, height: 36, borderRadius: radius.listIcon, alignItems: 'center', justifyContent: 'center' },
  pickText: { flex: 1, gap: 2 },
  pickTask: { fontSize: 15, lineHeight: 20, fontWeight: '500', fontFamily: 'Geist-Medium' },

  scene: { marginTop: 32, minHeight: 132, justifyContent: 'center' },
  placeTile: { width: TILE, height: TILE, borderRadius: radius.heroIcon, alignItems: 'center', justifyContent: 'center' },
  street: { flexDirection: 'row', justifyContent: 'space-between' },
  // Let both labels wrap at large font sizes, reserving a quarter of the street for movement.
  walker: { maxWidth: '35%', alignSelf: 'flex-end', alignItems: 'center', marginTop: 40 },
  walkerFigure: { width: WALKER, height: WALKER },
  you: { textAlign: 'center', fontSize: 13, lineHeight: 18, fontWeight: '500', fontFamily: 'Geist-Medium' },
  streetPlace: { maxWidth: '40%', alignItems: 'center', gap: 6 },
  litTile: { borderWidth: 1 },
  walkAction: { marginTop: 24, minHeight: 54 },

  nearHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  nearDot: { width: 6, height: 6, borderRadius: 3 },
  nearLabel: { fontSize: 11, fontWeight: '500', fontFamily: 'Geist-Medium', letterSpacing: 1.76 },
  nearCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.card, borderWidth: 1 },
  nearText: { flex: 1, gap: 4 },
  nearPlace: { fontSize: 11, fontWeight: '600', fontFamily: 'Geist-SemiBold', letterSpacing: 0.8, fontVariant: ['tabular-nums'] },
  nearTask: { fontSize: 17, lineHeight: 22, fontWeight: '500', fontFamily: 'Geist-Medium' },

  row: {
    marginTop:         24,
    paddingVertical:   16,
    borderTopWidth:    1,
    borderBottomWidth: 1,
    flexDirection:     'row',
    alignItems:        'center',
    gap:               12,
  },
  rowBody: { flex: 1, gap: 6 },
  rowTitle: { alignSelf: 'flex-start' },
  rowTitleText: { fontSize: 15, lineHeight: 20, fontFamily: 'Geist-Regular' },
  rowChip: { alignSelf: 'flex-start' },
  finger: {
    position:     'absolute',
    left:         FINGER_LEFT,
    top:          '50%',
    marginTop:    16 - FINGER / 2,
    width:        FINGER,
    height:       FINGER,
    borderRadius: FINGER / 2,
    borderWidth:  1.5,
  },
});
