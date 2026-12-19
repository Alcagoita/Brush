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
 *             card. With no place yet the whole head row changes the day;
 *             once there is one, the name changes the place (onPressPlace)
 *             and the date block or the faint chevron change the day.
 *   waiting — Places → Trips tab (KAN-417). The whole card is pressable.
 *   live    — the Today section (KAN-415). Lines are children.
 *   memory  — Today at the end of the day and Places (KAN-416). Text
 *             children; the footer holds the send action (KAN-531).
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { dayDateParts } from '../../utils/date';
import { COPY } from '../../constants/copy';
import { ChevronRightIcon } from '../AppIcon';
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
  /** 'making' only: the place name becomes its own button (KAN-526). */
  onPressPlace?: () => void;
  /** 'making' only: the day picker is open, so the chevron points down. */
  dateOpen?: boolean;
  /** Not 'making': the head row alone is a button (KAN-415 opens the day),
   *  so lines inside the card keep their own buttons. */
  onPressHead?: () => void;
  /** Places → Trips (KAN-604): the head opens and closes the card. The chevron
   *  follows the place name, and `headAction` (the ×) sits at the card's edge. */
  open?: boolean;
  headAction?: React.ReactNode;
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
  onPressPlace,
  dateOpen = false,
  onPressHead,
  open,
  headAction,
}: DayCardProps) {
  const { palette, language } = useTheme();

  const making = state === 'making';
  const cardStyle = [
    styles.card,
    { backgroundColor: palette.dayPaper, borderColor: palette.dayPaperLine },
    state === 'making' && styles.borderless,
  ];

  const changesDay = making && onPressDate != null;
  const placeIsButton = making && onPressPlace != null;
  const full = dayDateParts(date, language).full;

  const headText = (
    <View style={styles.headText}>
      {/* KAN-573: in the Go out sheet the day or place leads, and a long name may take two lines. */}
      <Text style={making ? [styles.place, styles.placeMaking, { color: palette.text }] : [styles.place, { color: palette.text }]} numberOfLines={making ? 2 : 1}>
        {place}
      </Text>
      {caption ? (
        <Text style={[styles.caption, { color: palette.muted }]} numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </View>
  );

  const chevron = changesDay ? (
    <View testID="day-card-chevron" style={dateOpen ? styles.chevronOpen : undefined}>
      <ChevronRightIcon color={dateOpen ? palette.muted : palette.faint} size={18} />
    </View>
  ) : null;

  let head: React.ReactNode;
  if (open !== undefined) {
    head = (
      <View style={[styles.head, !children && !footer && styles.headAlone]}>
        <Pressable
          testID="day-card-head"
          onPress={onPressHead}
          accessibilityRole="button"
          accessibilityLabel={[place, full, caption].filter(Boolean).join(', ')}
          accessibilityState={{ expanded: open }}
          style={({ pressed }) => [styles.head, styles.headInner, styles.headTarget, { opacity: pressed ? 0.6 : 1 }]}>
          <DateBlock date={date} />
          <View style={styles.headText}>
            <View style={styles.placeLine}>
              <Text style={[styles.place, styles.placeShrink, { color: palette.text }]} numberOfLines={1}>{place}</Text>
              <View testID="day-card-chevron" style={open ? styles.chevronOpen : undefined}>
                <ChevronRightIcon color={open ? palette.muted : palette.faint} size={14} />
              </View>
            </View>
            {caption ? <Text style={[styles.caption, { color: palette.muted }]} numberOfLines={1}>{caption}</Text> : null}
          </View>
        </Pressable>
        {headAction ? <View style={styles.headAction}>{headAction}</View> : null}
      </View>
    );
  } else if (!making && onPressHead) {
    head = (
      <Pressable
        testID="day-card-head"
        onPress={onPressHead}
        accessibilityRole="button"
        accessibilityLabel={[place, full, caption].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.head, styles.headTarget, { opacity: pressed ? 0.6 : 1 }]}>
        <DateBlock date={date} />
        {headText}
        <ChevronRightIcon color={palette.faint} size={18} />
      </Pressable>
    );
  } else if (changesDay && !placeIsButton) {
    // No place yet: the whole row is one target that changes the day.
    head = (
      <Pressable
        testID="day-card-head"
        onPress={onPressDate}
        accessibilityRole="button"
        accessibilityLabel={COPY.dayCard.changeDayA11y(full)}
        accessibilityState={{ expanded: dateOpen }}
        style={({ pressed }) => [styles.head, styles.headTarget, { opacity: pressed ? 0.6 : 1 }]}>
        <DateBlock date={date} ink />
        {headText}
        {chevron}
      </Pressable>
    );
  } else {
    head = (
      <View style={making ? [styles.head, styles.headTarget] : styles.head}>
        <DateBlock date={date} ink={making} onPress={changesDay ? onPressDate : undefined} />
        {placeIsButton ? (
          <Pressable
            testID="day-card-place"
            onPress={onPressPlace}
            accessibilityRole="button"
            accessibilityLabel={COPY.dayCard.changePlaceA11y(place)}
            style={({ pressed }) => [styles.headText, styles.headTarget, styles.placeTarget, { opacity: pressed ? 0.6 : 1 }]}>
            {headText}
          </Pressable>
        ) : headText}
        {changesDay ? (
          // The date block already says "change day" to screen readers.
          <Pressable
            onPress={onPressDate}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.chevronTarget}>
            {chevron}
          </Pressable>
        ) : null}
      </View>
    );
  }

  const footerNode = footer ? (
    <View testID="day-card-footer" style={[styles.footer, state === 'making' ? styles.footerQuiet : { borderTopColor: palette.dayPaperLine }]}>
      {footer}
    </View>
  ) : null;

  if (onPress) {
    const pressable = (style: StyleProp<ViewStyle>) => (
      <Pressable
        testID="day-card"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={[place, full, caption, accessibilitySummary].filter(Boolean).join(', ')}
        style={({ pressed }) => [style, { opacity: pressed ? 0.75 : 1 }]}>
        {head}
        {children}
      </Pressable>
    );
    if (!footerNode) { return pressable(cardStyle); }
    // A footer holds its own controls (KAN-531): it sits beside the pressable
    // body, not inside it, so a screen reader reaches it as a separate control.
    return (
      <View style={cardStyle}>
        {pressable(undefined)}
        {footerNode}
      </View>
    );
  }

  return (
    <View testID="day-card" style={cardStyle}>
      {head}
      {children}
      {footerNode}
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
  headAlone: { marginBottom: 0 },
  headInner: { flex: 1, marginBottom: 0 },
  placeLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  placeShrink: { flexShrink: 1 },
  // The card's padding and border: the × lines up with the rows' own.
  headAction: { marginRight: -17 },
  // Head rows that act as buttons are at least 44 pt tall.
  headTarget: {
    minHeight: 44,
  },
  placeTarget: {
    justifyContent: 'center',
  },
  chevronTarget: {
    width:          44,
    height:         44,
    marginRight:    -13,
    alignItems:     'center',
    justifyContent: 'center',
  },
  chevronOpen: {
    transform: [{ rotate: '90deg' }],
  },
  place: {
    fontSize:   16,
    lineHeight: 19,
    fontWeight: fonts.weights.semibold,
    fontFamily: fonts.families.semibold,
  },
  placeMaking: {
    fontSize:      22,
    lineHeight:    27,
    letterSpacing: -0.3,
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
  // The making sheet ends in space, not a rule.
  footerQuiet: { borderTopWidth: 0, paddingTop: 16 },
  footerText: {
    fontSize:   13,
    lineHeight: 18,
    fontFamily: fonts.families.regular,
  },
});
