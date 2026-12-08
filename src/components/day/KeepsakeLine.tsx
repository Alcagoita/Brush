/**
 * KeepsakeLine — KAN-416
 *
 * A keepsake on the memory card: muted, no circle, no stroke. Its own file so
 * the picture of a day (KAN-531) can draw it without importing the section.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COPY } from '../../constants/copy';
import { useTheme } from '../../theme';
import { fonts } from '../../theme/tokens';
import type { Task } from '../../types';
import { MinusIcon, PlusIcon } from '../AppIcon';

export function KeepsakeLine({ keepsake, counting, onCount }: {
  keepsake: Task;
  counting: boolean;
  onCount?: (taskId: string, count: number) => void;
}) {
  const { palette } = useTheme();
  const count = keepsake.keepsakeCount ?? 0;
  return (
    <View testID={`keepsake-${keepsake.id}`} style={[styles.keepsake, { borderTopColor: palette.dayPaperLine }]}>
      <Text style={[styles.keepsakeTitle, { color: palette.muted }]} numberOfLines={2}>{keepsake.title}</Text>
      {counting && onCount ? (
        <View style={styles.counter}>
          <Pressable
            testID={`keepsake-less-${keepsake.id}`}
            onPress={() => onCount(keepsake.id, count - 1)}
            disabled={count === 0}
            accessibilityRole="button"
            accessibilityLabel={COPY.dayMemory.lowerA11y(keepsake.title)}
            accessibilityState={{ disabled: count === 0 }}
            style={({ pressed }) => [styles.stepper, { opacity: count === 0 ? 0.35 : pressed ? 0.6 : 1 }]}>
            <MinusIcon color={palette.text} size={18} />
          </Pressable>
          <Text testID={`keepsake-count-${keepsake.id}`} style={[styles.count, { color: palette.text }]}>{count}</Text>
          <Pressable
            testID={`keepsake-more-${keepsake.id}`}
            onPress={() => onCount(keepsake.id, count + 1)}
            accessibilityRole="button"
            accessibilityLabel={COPY.dayMemory.raiseA11y(keepsake.title)}
            style={({ pressed }) => [styles.stepper, { opacity: pressed ? 0.6 : 1 }]}>
            <PlusIcon color={palette.text} size={18} />
          </Pressable>
        </View>
      ) : count > 0 ? (
        <Text style={[styles.count, { color: palette.muted }]}>{count}</Text>
      ) : null}
    </View>
  );
}


const styles = StyleSheet.create({
  keepsake: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             8,
    borderTopWidth:  1,
    minHeight:       38,
    paddingVertical: 4,
  },
  keepsakeTitle: {
    flex:       1,
    fontSize:   14.5,
    lineHeight: 20,
    fontFamily: fonts.families.regular,
  },
  counter: {
    flexDirection: 'row',
    alignItems:    'center',
  },
  stepper: {
    minWidth:       44,
    minHeight:      44,
    alignItems:     'center',
    justifyContent: 'center',
  },
  count: {
    minWidth:    22,
    textAlign:   'center',
    fontSize:    14.5,
    fontFamily:  fonts.families.medium,
    fontVariant: ['tabular-nums'],
  },
});
