/**
 * ReachSlider — KAN-528
 *
 * How far "Not sure where?" looks: a slider with a few stops, labelled in km.
 * Drag the dot or tap a stop; a screen reader adjusts it up and down. It always
 * lands on a stop, never between: the answer is a straight line and "about".
 * Tokens only, no shadow. The line above it says what the chosen stop means.
 */

import React, { useState } from 'react';
import { StyleSheet, Text, View, type AccessibilityActionEvent, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { useTheme } from '../../theme';
import { fonts } from '../../theme/tokens';
import { COPY } from '../../constants/copy';
import { FIND_REACH_STEPS_M, snapReach, stepReach } from '../../services/findWhere';

interface ReachSliderProps {
  value: number;
  /** The floor the search really uses now (it is 0 after "Include the closer ones"). */
  floor: number;
  onChange: (meters: number) => void;
}

/** A stop's hit area; its centre sits half of it in from the track's end. */
const STOP_W = 44;

export function stopAt(x: number, width: number): number {
  const span = Math.max(width - STOP_W, 1);
  const ratio = Math.min(Math.max((x - STOP_W / 2) / span, 0), 1);
  return FIND_REACH_STEPS_M[Math.round(ratio * (FIND_REACH_STEPS_M.length - 1))];
}

export default function ReachSlider({ value, floor, onChange }: ReachSliderProps) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const current = snapReach(value);
  const km = Math.round(current / 1000);

  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') { onChange(stepReach(current, 1)); }
    if (event.nativeEvent.actionName === 'decrement') { onChange(stepReach(current, -1)); }
  };
  const move = (event: GestureResponderEvent) => {
    if (width === 0) { return; }
    const stop = stopAt(event.nativeEvent.locationX, width);
    if (stop !== current) { onChange(stop); }
  };

  return (
    <View
      testID="go-out-reach-slider"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={COPY.goOut.find.reachA11y}
      accessibilityValue={{ text: COPY.goOut.find.reachValueA11y(km, Math.round(floor / 1000)) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      // The whole control is the touch target, so a drag keeps working off the
      // dot, and the sheet's own gestures never take it over.
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={move}
      onResponderMove={move}
      style={styles.root}>
      <View pointerEvents="none" style={styles.line}>
        <View style={[styles.track, { backgroundColor: palette.dayPaperLine }]} />
        <View style={styles.stops}>
          {FIND_REACH_STEPS_M.map(step => {
            const selected = step === current;
            return (
              <View key={step} testID={`go-out-reach-${step}`} style={styles.stop}>
                <View
                  style={[
                    styles.dot,
                    selected
                      ? { backgroundColor: palette.text, borderColor: palette.text, width: 22, height: 22, borderRadius: 11 }
                      : { backgroundColor: palette.surface2, borderColor: palette.faint },
                  ]}
                />
              </View>
            );
          })}
        </View>
      </View>
      <View pointerEvents="none" style={styles.stops}>
        {FIND_REACH_STEPS_M.map(step => (
          <Text
            key={step}
            style={[
              styles.label,
              { color: step === current ? palette.text : palette.muted },
              step === current && styles.labelOn,
            ]}>
            {`${Math.round(step / 1000)} km`}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: 4, paddingBottom: 4 },
  line: { height: 44, justifyContent: 'center' },
  track: { position: 'absolute', left: STOP_W / 2, right: STOP_W / 2, height: 1 },
  stops: { flexDirection: 'row', justifyContent: 'space-between' },
  stop: { width: STOP_W, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
  label: { width: STOP_W, textAlign: 'center', fontSize: 12, fontFamily: fonts.families.regular, fontVariant: ['tabular-nums'] },
  labelOn: { fontFamily: fonts.families.medium },
});
