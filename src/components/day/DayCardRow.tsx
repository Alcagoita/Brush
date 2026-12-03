/**
 * DayCardRow — KAN-527
 *
 * The day card folded into one row, for Today's quiet-row slot (KAN-530,
 * KAN-532): date block, a title ("Belém on Saturday"), an optional sub-line,
 * a chevron. Same paper and date block as the card, so it reads as the same
 * object.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { ChevronRightIcon } from '../AppIcon';
import DateBlock from './DateBlock';

interface DayCardRowProps {
  /** YYYY-MM-DD */
  date: string;
  /** "Belém on Saturday" */
  title: string;
  /** "Four things" */
  sub?: string;
  onPress?: () => void;
}

export default function DayCardRow({ date, title, sub, onPress }: DayCardRowProps) {
  const { palette } = useTheme();

  return (
    <Pressable
      testID="day-card-row"
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={sub ? `${title}, ${sub}` : title}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: palette.dayPaper, borderColor: palette.dayPaperLine, opacity: pressed ? 0.75 : 1 },
      ]}>
      <DateBlock date={date} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>{title}</Text>
        {sub ? (
          <Text style={[styles.sub, { color: palette.muted }]} numberOfLines={1}>{sub}</Text>
        ) : null}
      </View>
      <ChevronRightIcon color={palette.faint} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               11,
    borderRadius:      radius.card,
    borderWidth:       1,
    paddingVertical:   10,
    paddingHorizontal: 14,
  },
  text: {
    flex: 1,
  },
  title: {
    fontSize:   14.5,
    lineHeight: 20,
    fontFamily: fonts.families.regular,
  },
  sub: {
    fontSize:   12.5,
    lineHeight: 17,
    fontFamily: fonts.families.regular,
  },
});
