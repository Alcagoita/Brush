/**
 * DateBlock — KAN-527
 *
 * The day's mark: weekday over the day of month, on the app's background,
 * inside the day card's paper. The app is dateless everywhere else; this is
 * the one thing with a day.
 *
 * Pressable only while making a day (to change it); otherwise one accessible
 * element whose label is the full date.
 *
 * KAN-573: `ink` is the Go out sheet's block, the day in ink on paper
 * (mirrors MiniCalendar's `ink`). Every other surface keeps the plain block.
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
  /** KAN-573: the Go out sheet only. 48 x 52, filled with ink. */
  ink?: boolean;
}

export default function DateBlock({ date, onPress, ink = false }: DateBlockProps) {
  const { palette, language } = useTheme();
  const { weekday, day, full } = dayDateParts(date, language);

  const block = (
    <View
      testID={ink ? 'date-block-ink' : undefined}
      style={ink
        ? [styles.block, styles.inkBlock, { backgroundColor: palette.text, borderColor: palette.text }]
        : [styles.block, { backgroundColor: palette.bg, borderColor: palette.dayPaperLine }]}
      accessible={!onPress}
      accessibilityLabel={onPress ? undefined : full}>
      <Text style={ink ? [styles.inkWeekday, { color: palette.faint }] : [styles.weekday, { color: palette.muted }]}>{weekday}</Text>
      <Text style={ink ? [styles.day, styles.inkDay, { color: palette.bg }] : [styles.day, { color: palette.text }]}>{day}</Text>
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
  inkBlock: {
    width:          48,
    height:         52,
    borderRadius:   radius.heroIcon,
    paddingTop:     0,
    paddingBottom:  0,
    justifyContent: 'center',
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
  inkWeekday: {
    fontSize:   11.5,
    lineHeight: 14,
    fontFamily: fonts.families.medium,
  },
  inkDay: {
    fontSize:   20,
    lineHeight: 24,
  },
});
