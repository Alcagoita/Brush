/**
 * DayCard — KAN-527
 *
 * A day out is one object the user watches change: being made, waiting,
 * live, and remembered. This is that object, presentational only — every
 * later ticket (KAN-414, KAN-415, KAN-416, KAN-417, KAN-526) supplies data.
 *
 * Told apart by paper tone, the date block and structure — never a new hue,
 * never a shadow. Amber stays Nearby's; olive stays the shopping centre's.
 *
 * States:
 *   making  — the Go out sheet (KAN-414). No outer border: the sheet is the
 *             card. The date block is pressable (onPressDate).
 *   waiting — Places → Trips tab (KAN-417). The whole card is pressable.
 *   live    — the Today section (KAN-415). Lines are children.
 *   memory  — Today at the end of the day and Places (KAN-416). Text
 *             children; the footer holds the send action (KAN-531).
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { dayDateParts } from '../../utils/date';
import DateBlock from './DateBlock';

export type DayCardState = 'making' | 'waiting' | 'live' | 'memory';

export interface DayCardProps {
  state: DayCardState;
  /** YYYY-MM-DD */
  date: string;
  /** "Belém" */
  place: string;
  /** "Afternoon", "This afternoon", "Saturday afternoon" */
  caption?: string;
  /** Lines (DayLine) or memory text. */
  children?: React.ReactNode;
  /** One row pinned to the card's bottom (KAN-416, KAN-531). */
  footer?: React.ReactNode;
  onPress?: () => void;
  /** What a pressable card's body says, for screen readers ("Four things"):
   *  the button's label replaces its children's text. */
  accessibilitySummary?: string;
  /** Fires only in 'making'. */
  onPressDate?: () => void;
}

export default function DayCard({
  state,
  date,
  place,
  caption,
  children,
  footer,
  onPress,
  accessibilitySummary,
  onPressDate,
}: DayCardProps) {
  const { palette, language } = useTheme();

  const cardStyle = [
    styles.card,
    { backgroundColor: palette.dayPaper, borderColor: palette.dayPaperLine },
    state === 'making' && styles.borderless,
  ];

  const content = (
    <>
      <View style={styles.head}>
        <DateBlock date={date} onPress={state === 'making' ? onPressDate : undefined} />
        <View style={styles.headText}>
          <Text style={[styles.place, { color: palette.text }]} numberOfLines={1}>
            {place}
          </Text>
          {caption ? (
            <Text style={[styles.caption, { color: palette.muted }]} numberOfLines={1}>
              {caption}
            </Text>
          ) : null}
        </View>
      </View>

      {children}

      {footer ? (
        <View testID="day-card-footer" style={[styles.footer, { borderTopColor: palette.dayPaperLine }]}>
          {footer}
        </View>
      ) : null}
    </>
  );

  if (onPress) {
    const { full } = dayDateParts(date, language);
    return (
      <Pressable
        testID="day-card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={[place, full, caption, accessibilitySummary].filter(Boolean).join(', ')}
        style={({ pressed }) => [...cardStyle, { opacity: pressed ? 0.75 : 1 }]}>
        {content}
      </Pressable>
    );
  }

  return (
    <View testID="day-card" style={cardStyle}>
      {content}
    </View>
  );
}

/** Body text inside the card (memory sentences), 14.5 px — use it for text children. */
export function DayCardText({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  const { palette } = useTheme();
  return (
    <Text style={[styles.body, { color: muted ? palette.muted : palette.text }]}>
      {children}
    </Text>
  );
}

/** A footer item in the card's footer row: 13 px, muted. */
export function DayCardFooterText({ children }: { children: React.ReactNode }) {
  const { palette } = useTheme();
  return <Text style={[styles.footerText, { color: palette.muted }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  card: {
    flexGrow:          1,
    borderRadius:      radius.card,
    borderWidth:       1,
    paddingVertical:   14,
    paddingHorizontal: 16,
  },
  borderless: {
    borderWidth: 0,
  },
  head: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           11,
    marginBottom:  10,
  },
  headText: {
    flex: 1,
  },
  place: {
    fontSize:   16,
    lineHeight: 19,
    fontWeight: fonts.weights.semibold,
    fontFamily: fonts.families.semibold,
  },
  caption: {
    fontSize:   12.5,
    lineHeight: 17,
    fontFamily: fonts.families.regular,
  },
  body: {
    fontSize:   14.5,
    lineHeight: 20,
    fontFamily: fonts.families.regular,
  },
  footer: {
    marginTop:      'auto',
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop:     10,
  },
  footerText: {
    fontSize:   13,
    lineHeight: 18,
    fontFamily: fonts.families.regular,
  },
});
