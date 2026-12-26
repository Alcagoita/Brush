/**
 * BrushCircle — KAN-640
 *
 * The circle beside a task: an outline while it waits, a dab of paint across it
 * once brushed. Never a filled disc and never a tick, which are a checkbox.
 * Drawn the same on Today, on a day's lines and in the Calendar.
 *
 * Only the drawing: the press and what a screen reader hears belong to the row.
 */

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme';
import BrushStroke from './BrushStroke';

const SIZE = 22;
const BORDER = 1.5;
const DAB_WIDTH = 28;
const DAB_HEIGHT = 16;
const DAB_MS = 200;

interface BrushCircleProps {
  done: boolean;
  /** Can't be brushed yet (a coming day in the Calendar): a fainter outline. */
  quiet?: boolean;
  testID?: string;
}

export default function BrushCircle({ done, quiet = false, testID }: BrushCircleProps) {
  const { palette } = useTheme();
  // Starts where it ends for a task already brushed, so opening a list plays nothing.
  const dab = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    dab.value = done ? withTiming(1, { duration: DAB_MS }) : 0;
  }, [done, dab]);
  // The wrapper moves, never the SVG (KAN-157).
  const dabStyle = useAnimatedStyle(() => ({
    opacity: dab.value,
    transform: [{ scale: 0.4 + dab.value * 0.6 }],
  }));

  const outline = done ? palette.muted : quiet ? palette.faint : palette.text;

  return (
    <View testID={testID} style={[styles.circle, { borderColor: outline }]}>
      {done ? (
        <Animated.View testID="brush-dab" pointerEvents="none" style={[styles.dab, dabStyle]}>
          <BrushStroke width={DAB_WIDTH} height={DAB_HEIGHT} opacity={0.95} color={palette.accent} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width:        SIZE,
    height:       SIZE,
    borderRadius: SIZE / 2,
    borderWidth:  BORDER,
    flexShrink:   0,
  },
  // Centred on the circle and a little wider than it. Placed from inside the border.
  dab: {
    position: 'absolute',
    left:     (SIZE - DAB_WIDTH) / 2 - BORDER,
    top:      (SIZE - DAB_HEIGHT) / 2 - BORDER,
    width:    DAB_WIDTH,
    height:   DAB_HEIGHT,
  },
});
