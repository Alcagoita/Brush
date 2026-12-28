/**
 * BrushWash — KAN-134 / KAN-640
 *
 * The peach paint that crosses a row as it is brushed. It lies behind the row's
 * text, so the title stays readable under the finger: render it first in the row.
 */

import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme';

interface BrushWashProps {
  /** Unique per row: SVG gradients share one namespace. */
  id: string;
  /** `washStyle` of useBrushPaint. */
  style: AnimatedStyle<ViewStyle>;
}

export default function BrushWash({ id, style }: BrushWashProps) {
  const { palette } = useTheme();
  return (
    <View pointerEvents="none" style={styles.clip}>
      <Animated.View style={[styles.paint, style]}>
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`brushSweep_${id}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0"   stopColor={palette.nearTint}  stopOpacity="1" />
              <Stop offset="0.7" stopColor={palette.nearTint2} stopOpacity="1" />
              <Stop offset="1"   stopColor={palette.accent}    stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#brushSweep_${id})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  paint: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    borderTopRightRadius: 40,
    borderBottomRightRadius: 40,
  },
});
