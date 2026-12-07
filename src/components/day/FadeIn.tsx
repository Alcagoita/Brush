/**
 * FadeIn — KAN-573
 *
 * Motion follows the data: what it wraps fades in (opacity only) when it
 * mounts, and again whenever `trigger` changes to a new answer. Never a
 * delay, never layout or SVG, and nothing at all under Reduce Motion.
 */

import React, { useEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

interface FadeInProps {
  children: React.ReactNode;
  /** A new value means a new answer arrived: fade again. */
  trigger?: unknown;
  /** 200 for a block of rows, 180 for a line (the ticket's two values). */
  duration?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export default function FadeIn({ children, trigger, duration = 200, style, testID }: FadeInProps) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const first = useRef(true);
  const lastTrigger = useRef(trigger);

  useEffect(() => {
    const isNew = first.current || lastTrigger.current !== trigger;
    first.current = false;
    lastTrigger.current = trigger;
    if (!isNew) { return; }
    if (reduceMotion) { opacity.value = 1; return; }
    opacity.value = 0;
    opacity.value = withTiming(1, { duration, easing: Easing.out(Easing.quad) });
  }, [trigger, duration, reduceMotion, opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View testID={testID} style={[style, animated]}>{children}</Animated.View>;
}
