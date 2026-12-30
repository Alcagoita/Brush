/**
 * BrushWash — KAN-134 / KAN-640 / KAN-703
 *
 * The paint that crosses a row as it is brushed, in separate bristles with a
 * ragged front. It lies behind the row's text, so the title stays readable under
 * the finger: render it first in the row, and only while the row is painted.
 *
 * The drawing never changes: the paint slides in, and the wet lines stay where
 * they are while a window opens over them (never layout per frame, KAN-157).
 */

import React, { useMemo } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';
import { BODY_OPACITY, bristlePaths, ROW_OVERRUN, STREAK_OPACITY, STREAK_WIDTH } from '../utils/bristles';

/** Kept clear of the row's top and bottom lines. */
const INSET = 4;
/** Rounds the window's front, so the wet lines taper off instead of being cut. */
const WINDOW_ROUND = 32;

export interface WashStyles {
  fade: AnimatedStyle<ViewStyle>;
  slide: AnimatedStyle<ViewStyle>;
  still: AnimatedStyle<ViewStyle>;
}

interface BrushWashProps {
  /** The row's measured size. */
  width: number;
  height: number;
  /** `washStyles` of useBrushPaint. */
  styles: WashStyles;
}

export default function BrushWash({ width, height, styles: moving }: BrushWashProps) {
  const { palette } = useTheme();
  const paths = useMemo(() => bristlePaths(width, height - INSET * 2, 'row'), [width, height]);
  if (!paths.body) { return null; }
  return (
    <Animated.View
      testID="brush-wash"
      pointerEvents="none"
      style={[styles.clip, moving.fade]}>
      <Animated.View style={[styles.fill, { width: width + ROW_OVERRUN }, moving.slide]}>
        <Svg width={width + ROW_OVERRUN} height={height} viewBox={`0 ${-INSET} ${width + ROW_OVERRUN} ${height}`}>
          <Path d={paths.body} stroke={palette.accent} strokeOpacity={BODY_OPACITY} strokeWidth={paths.thickness} strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.fill, styles.window, { width: width + WINDOW_ROUND }, moving.slide]}>
        <Animated.View style={moving.still}>
          <Svg width={width} height={height} viewBox={`0 ${-INSET} ${width} ${height}`}>
            <Path d={paths.streaks} stroke={palette.wetPaint} strokeOpacity={STREAK_OPACITY} strokeWidth={STREAK_WIDTH} strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  window: { overflow: 'hidden', borderTopRightRadius: WINDOW_ROUND, borderBottomRightRadius: WINDOW_ROUND },
});
