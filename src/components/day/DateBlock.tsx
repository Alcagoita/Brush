/**
 * DateBlock — KAN-527
 *
 * The day's mark: weekday over the day of month, on the app's background,
 * inside the day card's paper. The app is dateless everywhere else; this is
 * the one thing with a day.
 *
 * Pressable only while making a day (to change it); otherwise one accessible
 * element whose label is the full date.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { COPY } from '../../constants/copy';
import { dayDateParts } from '../../utils/date';

interface DateBlockProps {
  /** YYYY-MM-DD */
  date: string;
  onPress?: () => void;
}

export default function DateBlock({ date, onPress }: DateBlockProps) {
  const { palette, language } = useTheme();
  const { weekday, day, full } = dayDateParts(date, language);

  const block = (
    <View
      style={[styles.block, { backgroundColor: palette.bg, borderColor: palette.dayPaperLine }]}
      accessible={!onPress}
      accessibilityLabel={onPress ? undefined : full}>
      <Text style={[styles.weekday, { color: palette.muted }]}>{weekday}</Text>
      <Text style={[styles.day, { color: palette.text }]}>{day}</Text>
    </View>
  );

  if (!onPress) { return block; }

  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={COPY.dayCard.changeDayA11y(full)}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {block}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: {
    width:         40,
    borderRadius:  radius.listIcon,
    borderWidth:   1,
    paddingTop:    3,
    paddingBottom: 4,
    alignItems:    'center',
  },
  weekday: {
    fontSize:   11,
    lineHeight: 13,
    fontFamily: fonts.families.regular,
  },
  day: {
    fontSize:    16,
    lineHeight:  18,
    fontWeight:  fonts.weights.semibold,
    fontFamily:  fonts.families.semibold,
    fontVariant: ['tabular-nums'],
  },
});
