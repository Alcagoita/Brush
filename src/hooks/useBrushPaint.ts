/**
 * useBrushPaint — KAN-640
 *
 * The paint of one row: the stroke over its title (KAN-109), the wash across it
 * (KAN-134), and the swipe that draws both under the finger. The row says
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
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

/** How far across the row, as a part of its width, a swipe must go to brush. */
export const BRUSH_SWIPE_PART = 0.4;

/** Sideways travel before the swipe takes the touch, and the up or down travel that gives it to the list. */
const SIDEWAYS_START = 16;
const SCROLL_START = 10;

/** `wash` from 0 to here is the paint crossing the row; from here to 1 it fades. */
const WASH_ACROSS = 0.58;
const WASH_MS = 660;
const STROKE_MS = 380;
const PUT_BACK_MS = 220;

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
  /** The wash is on the row: a swipe under way, or the paint finishing. */
  const [painting, setPainting] = useState(false);
  // State for BrushStroke's SVG width, shared value for the worklets.
  const [titleDisplayWidth, setTitleDisplayWidth] = useState(0);
  const titleWidth = useSharedValue(0);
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
    setPainting(false);
    stroke.value = doneRef.current ? 1 : 0;
    wash.value = 0;
  }, [stroke, wash]);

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
    stroke.value = withTiming(1, { duration: STROKE_MS, easing: Easing.bezier(0.25, 0.1, 0.25, 1) });
    // Undone before the answer below came: it belongs to a brush that is gone.
    let gone = false;
    const sweep = () => {
      if (gone) { return; }
      setPainting(true);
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
  }, [done, settle, stroke, wash]);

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
      .onStart(() => { runOnJS(setPainting)(true); })
      .onUpdate(e => {
        const part = (x: number, width: number) => (width > 0 ? Math.max(0, Math.min(1, x / width)) : 0);
        wash.value = part(bodyLeft.value + e.x, rowWidth.value) * WASH_ACROSS;
        stroke.value = part(e.x, titleWidth.value);
      })
      // Also called, with success false, when the system takes the touch away.
      .onEnd((e, success) => {
        const farEnough = rowWidth.value > 0 && (e.x - touchStart.value) / rowWidth.value >= BRUSH_SWIPE_PART;
        const easing = Easing.out(Easing.quad);
        if (success && farEnough) {
          runOnJS(swiped)();
          // On from the finger, never from the start again.
          stroke.value = withTiming(1, { duration: STROKE_MS * (1 - stroke.value), easing });
          wash.value = withTiming(1, { duration: WASH_MS * (1 - wash.value), easing }, finished => {
            if (finished) { runOnJS(settle)(); }
          });
        } else {
          stroke.value = withTiming(0, { duration: PUT_BACK_MS, easing });
          wash.value = withTiming(0, { duration: PUT_BACK_MS, easing }, finished => {
            // The paint is back at 0 already. Writing it again from JavaScript
            // could wipe a new swipe that has just begun.
            if (finished) { runOnJS(setPainting)(false); }
          });
        }
      });
    return testID ? pan.withTestId(testID) : pan;
  }, [done, enabled, testID, settle, swiped, stroke, wash, touchStart, rowWidth, titleWidth, bodyLeft]);

  // Stands in for transformOrigin 'left center': RN scales from the centre.
  // Android: scaleX 0 at mount zeroes the GPU layer and can stop repaints, so
  // the empty stroke is also transparent.
  const strokeStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, stroke.value * 6),
    transform: [
      { translateX: -(titleWidth.value / 2) * (1 - stroke.value) },
      { scaleX: stroke.value },
    ],
  }));

  const washStyle = useAnimatedStyle(() => ({
    opacity: interpolate(wash.value, [0, 0.01, WASH_ACROSS, 1], [0, 0.9, 0.9, 0]),
    transform: [{ translateX: (interpolate(wash.value, [0, WASH_ACROSS, 1], [0, 1, 1]) - 1) * rowWidth.value }],
  }));

  const onRowLayout = useCallback((e: LayoutChangeEvent) => { rowWidth.value = e.nativeEvent.layout.width; }, [rowWidth]);
  const onBodyLayout = useCallback((e: LayoutChangeEvent) => { bodyLeft.value = e.nativeEvent.layout.x; }, [bodyLeft]);
  const onTitleLayout = useCallback((e: LayoutChangeEvent) => {
    titleWidth.value = e.nativeEvent.layout.width;
    setTitleDisplayWidth(e.nativeEvent.layout.width);
  }, [titleWidth]);

  return { swipe, painting, titleDisplayWidth, strokeStyle, washStyle, onRowLayout, onBodyLayout, onTitleLayout };
}
