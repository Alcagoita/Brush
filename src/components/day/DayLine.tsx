/**
 * DayLine — KAN-527
 *
 * One line of a day (used by KAN-414 and KAN-415): what the user wants out
 * of it, with an optional sub-line (the kind of place, or the app's answer).
 * Same brush circle as TaskRow (owner, 2026-12-03). A brushed line keeps its
 * place with the painted stroke across it — never a line-through.
 *
 * Presentational: the line's own behaviour (what brushing does) belongs to
 * the tickets that use it, through onToggle.
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { fonts } from '../../theme/tokens';
import { COPY } from '../../constants/copy';
import BrushStroke from '../BrushStroke';
import FadeIn from './FadeIn';

interface DayLineProps {
  title: string;
  sub?: string;
  brushed?: boolean;
  onToggle?: () => void;
  /** The making sheet's rows: no rule above and no circle, only the words. */
  bare?: boolean;
  /** KAN-573: the sub-line is the app's answer; it fades in when it arrives. */
  fadeSub?: boolean;
}

export default function DayLine({ title, sub, brushed = false, onToggle, bare = false, fadeSub = false }: DayLineProps) {
  const { palette } = useTheme();
  const [titleWidth, setTitleWidth] = useState(0);

  const circle = (
    <View
      testID="day-line-circle"
      style={[
        styles.circle,
        {
          borderColor:     brushed ? palette.faint : palette.text,
          backgroundColor: brushed ? palette.faint : undefined,
        },
      ]}
    />
  );

  return (
    <View style={[styles.line, bare ? styles.bare : { borderTopColor: palette.dayPaperLine }]}>
      {bare ? null : onToggle ? (
        <Pressable
          onPress={onToggle}
          // 22 + 11 * 2 = a 44 pt target around the circle, without making the line taller.
          hitSlop={11}
          accessibilityRole="checkbox"
          accessibilityLabel={brushed ? COPY.taskRow.unbrush(title) : COPY.taskRow.brushAway(title)}
          accessibilityState={{ checked: brushed }}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          {circle}
        </Pressable>
      ) : circle}

      <View style={styles.body}>
        <View style={styles.titleWrapper}>
          <Text
            style={bare ? [styles.title, styles.bareTitle, { color: brushed ? palette.muted : palette.text }] : [styles.title, { color: brushed ? palette.muted : palette.text }]}
            onLayout={e => setTitleWidth(e.nativeEvent.layout.width)}>
            {title}
          </Text>
          {brushed ? (
            <View testID="day-line-stroke" pointerEvents="none" style={styles.strokeOverlay}>
              <BrushStroke width={titleWidth} color={palette.accent} />
            </View>
          ) : null}
        </View>
        {sub ? (
          fadeSub ? (
            <FadeIn duration={180}>
              <Text style={[styles.sub, styles.bareSub, { color: palette.tabBack }]}>{sub}</Text>
            </FadeIn>
          ) : (
            <Text style={bare ? [styles.sub, styles.bareSub, { color: palette.tabBack }] : [styles.sub, { color: palette.muted }]}>{sub}</Text>
          )
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             12,
    borderTopWidth:  1,
    paddingVertical: 8,
  },
  bare: { borderTopWidth: 0 },
  // Same circle as TaskRow's checkbox.
  circle: {
    width:        22,
    height:       22,
    borderRadius: 11,
    borderWidth:  1.5,
  },
  body: {
    flex: 1,
  },
  titleWrapper: {
    position:  'relative',
    alignSelf: 'flex-start',
  },
  strokeOverlay: {
    position: 'absolute',
    top:      0,
    left:     0,
    right:    0,
  },
  title: {
    fontSize:   14.5,
    lineHeight: 20,
    fontFamily: fonts.families.regular,
  },
  // KAN-573: in the making sheet a line leads a little more, and its answer is the app's voice.
  bareTitle: {
    fontFamily: fonts.families.medium,
  },
  bareSub: {
    fontSize:   13,
    lineHeight: 18,
  },
  sub: {
    fontSize:   12.5,
    lineHeight: 17,
    fontFamily: fonts.families.regular,
  },
});
