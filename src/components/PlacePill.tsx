/**
 * PlacePill — KAN-616
 *
 * Where a task's place is, when it is not in Nearby: "Closed?" (a matching
 * place is close by but closed now) or "Far" (nothing close by). Replaces the
 * 13 px arrow, which meant both and was hard to hit. Each state has its own
 * colour, neither amber (solvable now) nor red. The tap opens the same Maps
 * search as before; the target is at least 44 tall.
 */
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme';
import { ClockIcon, NavigateIcon } from './AppIcon';
import { COPY } from '../constants/copy';
import { getPlacePillA11yLabel, openTakeMeThereMaps } from '../services/takeMeThere';
import type { Task } from '../types';
import { reportHandledError } from '../services/crashlytics';

type PillTask = Pick<Task, 'poi' | 'title' | 'poiBrand' | 'storeSubtype' | 'restaurantFoodType' | 'financialServiceKind'>;

export default function PlacePill({ task, closed, testID }: { task: PillTask; closed: boolean; testID?: string }) {
  const { palette } = useTheme();
  if (!task.poi) { return null; }
  const colors = closed
    ? { backgroundColor: palette.closedTint, borderColor: palette.closedBorder, text: palette.closedText }
    : { backgroundColor: palette.farTint, borderColor: palette.farBorder, text: palette.farText };
  const Icon = closed ? ClockIcon : NavigateIcon;
  return (
    <Pressable
      testID={testID ?? (closed ? 'place-pill-closed' : 'place-pill-far')}
      onPress={() => { openTakeMeThereMaps(task).catch(err => reportHandledError('[PlacePill] opening maps failed', err)); }}
      hitSlop={{ top: 11, bottom: 11, left: 8, right: 8 }}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: colors.backgroundColor, borderColor: colors.borderColor, opacity: pressed ? 0.7 : 1 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={getPlacePillA11yLabel(task.poi, closed)}>
      <Icon color={colors.text} size={12} />
      <Text style={[styles.label, { color: colors.text }]}>
        {closed ? COPY.takeMeThere.closedLabel : COPY.takeMeThere.farLabel}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 11, fontWeight: '500', fontFamily: 'Geist-Medium' },
});
