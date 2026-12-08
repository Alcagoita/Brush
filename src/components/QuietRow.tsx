/**
 * QuietRow — KAN-504. The neutral bordered row of Today's quiet-row slot:
 * 1 px line, no fill, no shadow, never amber. One or two lines of text.
 * The slot decides which row shows (services/quietRow.ts); this is how a
 * plain one looks.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';

interface QuietRowProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  trailing: React.ReactNode;
  onPress: () => void;
  a11yLabel: string;
  testID?: string;
}

export default function QuietRow({ icon, title, subtitle, trailing, onPress, a11yLabel, testID }: QuietRowProps) {
  const { palette } = useTheme();
  return (
    <Pressable
      testID={testID}
      style={[styles.row, { borderColor: palette.line }]}
      hitSlop={4}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}>
      {icon}
      <View style={styles.text}>
        <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: palette.muted }]} numberOfLines={1}>{subtitle}</Text>
        ) : null}
      </View>
      {trailing}
    </Pressable>
  );
}

// Same measures as Today's "One trip for all of these" row (styles.oneTripForAllRow).
const styles = StyleSheet.create({
  row: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               8,
    minHeight:         44,
    marginHorizontal:  spacing.page,
    marginTop:         10,
    paddingVertical:   10,
    paddingHorizontal: 12,
    borderRadius:      radius.ctaBtn,
    borderWidth:       1,
  },
  text: {
    flex: 1,
  },
  title: {
    fontSize:   14,
    fontWeight: '500',
    fontFamily: 'Geist-Regular',
  },
  subtitle: {
    marginTop:   2,
    fontSize:    13,
    fontFamily:  'Geist-Regular',
    fontVariant: ['tabular-nums'],
  },
});
