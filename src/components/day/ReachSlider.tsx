/**
 * ReachSlider — KAN-528
 *
 * How far "Not sure where?" looks, as a slider with a few stops: tap a stop, or
 * adjust it with a screen reader. Snapped, never continuous: the answer is a
 * straight line and "about". Tokens only, no shadow.
 */

import React from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { useTheme } from '../../theme';
import { COPY } from '../../constants/copy';
import { FIND_REACH_STEPS_M, snapReach, stepReach } from '../../services/findWhere';

interface ReachSliderProps {
  value: number;
  onChange: (meters: number) => void;
}

export default function ReachSlider({ value, onChange }: ReachSliderProps) {
  const { palette } = useTheme();
  const current = snapReach(value);
  const km = Math.round(current / 1000);

  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') { onChange(stepReach(current, 1)); }
    if (event.nativeEvent.actionName === 'decrement') { onChange(stepReach(current, -1)); }
  };

  return (
    <View
      testID="go-out-reach-slider"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={COPY.goOut.find.reachA11y}
      accessibilityValue={{ text: COPY.goOut.find.reachValueA11y(km) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}
      style={styles.root}>
      <View style={[styles.track, { backgroundColor: palette.dayPaperLine }]} />
      <View style={styles.stops}>
        {FIND_REACH_STEPS_M.map(step => {
          const selected = step === current;
          return (
            <Pressable
              key={step}
              testID={`go-out-reach-${step}`}
              onPress={() => onChange(step)}
              accessible={false}
              style={styles.stopHit}>
              <View
                style={[
                  styles.dot,
                  selected
                    ? { backgroundColor: palette.text, borderColor: palette.text, width: 18, height: 18, borderRadius: 9 }
                    : { backgroundColor: palette.surface2, borderColor: palette.faint },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: 44, justifyContent: 'center' },
  track: { position: 'absolute', left: 22, right: 22, height: 1 },
  stops: { flexDirection: 'row', justifyContent: 'space-between' },
  stopHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1 },
});
