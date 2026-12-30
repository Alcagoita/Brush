/**
 * useBrushPaint — KAN-640
 *
 * The paint of one row: the wash across it (KAN-134), which the swipe draws under
 * the finger, and the small stroke it leaves behind the title. The row says
 * whether it is done; this hook only moves and fades (never layout, KAN-157),
 * and the swipe runs on the UI thread, so a drag re-renders nothing per frame.
 *
 * Reduced motion: the paint still follows the finger. Reanimated then jumps
 * every withTiming below straight to its end, so nothing moves after letting go.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, type LayoutChangeEvent } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { ROW_OVERRUN } from '../utils/bristles';

interface Size { width: number; height: number }
const NOTHING: Size = { width: 0, height: 0 };

/** How far across the row, as a part of its width, a swipe must go to brush. */
export const BRUSH_SWIPE_PART = 0.4;

/** Sideways travel before the swipe takes the touch, and the up or down travel that gives it to the list. */
const SIDEWAYS_START = 16;
const SCROLL_START = 10;

/** `wash` from 0 to here is the paint crossing the row; from here to 1 it fades into the title's stroke. */
const WASH_ACROSS = 0.58;
const WASH_MS = 660;
const PUT_BACK_MS = 220;

/** How far the paint still has to slide, in dp: 0 once it is across the row. */
function leftToSlide(wash: number, rowWidth: number): number {
  'worklet';
  return (1 - Math.min(1, wash / WASH_ACROSS)) * (rowWidth + ROW_OVERRUN);
}

interface BrushPaintOptions {
  done: boolean;
  /** False while the row can only be looked at. On by default. */
  enabled?: boolean;
  /** The swipe went far enough. Called once per swipe. */
  onSwiped: () => void;
  /** Names the gesture, for tests. */
  testID?: string;
}

export function useBrushPaint({ done, enabled = true, onSwiped, testID }: BrushPaintOptions) {
  /** The row's size while the wash is on it (a swipe under way, or the paint finishing), or null. */
  const [painting, setPainting] = useState<Size | null>(null);
  const [titleSize, setTitleSize] = useState(NOTHING);
  // Read only when a paint starts, so measuring a row doesn't render it again.
  const rowSize = useRef(NOTHING);
  const rowWidth = useSharedValue(0);
  /** Where the swiped part starts inside the row (the circle comes first). */
  const bodyLeft = useSharedValue(0);
  const stroke = useSharedValue(done ? 1 : 0);
  const wash = useSharedValue(0);
  const touchStart = useSharedValue(0);

  const doneRef = useRef(done);
  const onSwipedRef = useRef(onSwiped);
  onSwipedRef.current = onSwiped;
  /** A swipe asked for the brush and is drawing it already. */
  const swipedRef = useRef(false);

  /** The paint came to rest: leave only what the row's own state calls for. */
  const settle = useCallback(() => {
    swipedRef.current = false;
    setPainting(null);
    stroke.value = doneRef.current ? 1 : 0;
    wash.value = 0;
  }, [stroke, wash]);

  const start = useCallback(() => setPainting(rowSize.current), []);
  const putBack = useCallback(() => setPainting(null), []);

  useEffect(() => {
    const was = doneRef.current;
    doneRef.current = done;
    if (done === was) { return; }
    if (!done) {
      // Undone, or the save failed: no paint stays behind.
      settle();
      return;
    }
    // Swiped: the paint is already going on from the finger.
    if (swipedRef.current) { return; }
    // The title's stroke comes as the wash goes, or at once with reduced motion.
    stroke.value = withDelay(WASH_MS * WASH_ACROSS, withTiming(1, { duration: WASH_MS * (1 - WASH_ACROSS) }));
    // Undone before the answer below came: it belongs to a brush that is gone.
    let gone = false;
    const sweep = () => {
      if (gone) { return; }
      start();
      wash.value = 0;
      wash.value = withTiming(1, { duration: WASH_MS, easing: Easing.bezier(0.4, 0, 0.2, 1) }, finished => {
        if (finished) { runOnJS(settle)(); }
      });
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(reduced => { if (!reduced) { sweep(); } })
      // Without an answer, the paint plays.
      .catch(sweep);
    return () => { gone = true; };
  }, [done, settle, start, stroke, wash]);

  const swiped = useCallback(() => {
    if (swipedRef.current || doneRef.current) { return; }
    swipedRef.current = true;
    onSwipedRef.current();
  }, []);

  const swipe = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(enabled && !done)
      // A second finger moves e.x without anything being swiped: it ends the swipe.
      .maxPointers(1)
      .activeOffsetX(SIDEWAYS_START)
      .failOffsetX(-SCROLL_START)
      .failOffsetY([-SCROLL_START, SCROLL_START])
      .onBegin(e => { touchStart.value = e.x; })
      .onStart(() => { runOnJS(start)(); })
      .onUpdate(e => {
        const part = rowWidth.value > 0 ? (bodyLeft.value + e.x) / rowWidth.value : 0;
        wash.value = Math.max(0, Math.min(1, part)) * WASH_ACROSS;
      })
      // Also called, with success false, when the system takes the touch away.
      .onEnd((e, success) => {
        const farEnough = rowWidth.value > 0 && (e.x - touchStart.value) / rowWidth.value >= BRUSH_SWIPE_PART;
        const easing = Easing.out(Easing.quad);
        if (success && farEnough) {
          runOnJS(swiped)();
          // On from the finger, never from the start again.
          wash.value = withTiming(1, { duration: WASH_MS * (1 - wash.value), easing }, finished => {
            if (finished) { runOnJS(settle)(); }
          });
        } else {
          wash.value = withTiming(0, { duration: PUT_BACK_MS, easing }, finished => {
            // The paint is back at 0 already. Writing it again from JavaScript
            // could wipe a new swipe that has just begun.
            if (finished) { runOnJS(putBack)(); }
          });
        }
      });
    return testID ? pan.withTestId(testID) : pan;
  }, [done, enabled, testID, settle, start, putBack, swiped, wash, touchStart, rowWidth, bodyLeft]);

  const strokeStyle = useAnimatedStyle(() => ({
    opacity: Math.max(stroke.value, interpolate(wash.value, [WASH_ACROSS, 1], [0, 1], Extrapolation.CLAMP)),
  }));

  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(wash.value, [0, 0.01, WASH_ACROSS, 1], [0, 1, 1, 0]),
  }));
  // `wash` and `rowWidth` are read here, not inside the helper: Reanimated runs a
  // style again only for the shared values it sees in the style itself.
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -leftToSlide(wash.value, rowWidth.value) }] }));
  // Undoes the slide, for what stays still inside it.
  const still = useAnimatedStyle(() => ({ transform: [{ translateX: leftToSlide(wash.value, rowWidth.value) }] }));

  const onRowLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    rowWidth.value = width;
    rowSize.current = { width, height };
    // Resized while painted: the paint takes the new size, and goes on from where it is.
    setPainting(size => (size && (size.width !== width || size.height !== height) ? { width, height } : size));
  }, [rowWidth]);
  const onBodyLayout = useCallback((e: LayoutChangeEvent) => { bodyLeft.value = e.nativeEvent.layout.x; }, [bodyLeft]);
  const onTitleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setTitleSize(size => (size.width === width && size.height === height ? size : { width, height }));
  }, []);

  return {
    swipe, painting, titleSize, strokeStyle, washStyles: { fade, slide, still },
    onRowLayout, onBodyLayout, onTitleLayout,
  };
}
