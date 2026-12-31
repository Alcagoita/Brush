/**
 * PaintedLine — KAN-706
 *
 * One thing on a list: a tap or a swipe paints it, with the to-do list's own
 * paint (TaskRow). On the list screen and on a done task's summary (KAN-713).
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useTheme } from '../theme';
import { fonts } from '../theme/tokens';
import { COPY } from '../constants/copy';
import { useBrushPaint } from '../hooks/useBrushPaint';
import type { Line } from '../services/taskList';
import { CloseIcon } from './AppIcon';
import BrushCircle from './BrushCircle';
import BrushWash from './BrushWash';
import TitleBristles from './TitleBristles';

export default function PaintedLine({ line, onToggle, onRemove, locked = false, note }: {
  line: Line;
  /** None on a friend's: it is only read (KAN-708). */
  onToggle?: (line: Line) => void;
  /** None on a done task: nothing is taken out there. */
  onRemove?: (line: Line) => void;
  /** A shared list and no connection: nothing can be taken out. */
  locked?: boolean;
  /** After the words: whose it is, on a shared task (KAN-708). */
  note?: string;
}) {
  const { palette } = useTheme();
  const painted = !!line.painted;
  const paint = useBrushPaint({ done: painted, onSwiped: () => onToggle?.(line), testID: `brush-swipe-${line.id}` });
  const Body = (onToggle ? Pressable : View) as React.ElementType;
  return (
    <View testID={`list-line-${line.id}`} style={[lineStyles.line, { borderTopColor: palette.line }]} onLayout={paint.onRowLayout}>
      {/* First, so it lies behind the words. */}
      {paint.painting ? <BrushWash {...paint.painting} styles={paint.washStyles} /> : null}
      <GestureDetector gesture={paint.swipe}>
        <Body
          onLayout={paint.onBodyLayout}
          accessibilityLabel={note ? `${line.text}, ${note}` : line.text}
          {...(onToggle ? {
            onPress: () => onToggle(line),
            accessibilityRole: 'checkbox',
            accessibilityState: { checked: painted },
            style: ({ pressed }: { pressed: boolean }) => [styles.lineBody, { opacity: pressed ? 0.6 : 1 }],
          } : { accessible: true, style: styles.lineBody })}>
          {/* The circle says a tap does something: a friend's line keeps only its room. */}
          {onToggle ? <BrushCircle done={painted} /> : <View style={styles.noCircle} />}
          <View style={styles.wordsWrap}>
            {painted || paint.painting ? (
              <Animated.View testID="list-line-stroke" pointerEvents="none" style={[StyleSheet.absoluteFill, paint.strokeStyle]}>
                <TitleBristles {...paint.titleSize} />
              </Animated.View>
            ) : null}
            <Text
              style={[lineStyles.words, { color: painted ? palette.tabBack : palette.text }]}
              onLayout={paint.onTitleLayout}>
              {line.text}
            </Text>
          </View>
          {note ? <Text style={[styles.note, { color: palette.muted }]} numberOfLines={1}>{note}</Text> : null}
        </Body>
      </GestureDetector>
      {/* Its room stays when it goes, so painting never wraps the words anew. */}
      {onRemove ? (
        <View style={styles.remove}>
          {painted || locked ? null : (
            <Pressable
              style={styles.removeBtn}
              onPress={() => onRemove(line)}
              accessibilityRole="button"
              accessibilityLabel={COPY.taskList.removeA11y(line.text)}>
              <CloseIcon color={palette.muted} size={15} />
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

/** Shared with the line a thing taken out leaves behind. */
export const lineStyles = StyleSheet.create({
  line: { borderTopWidth: 1, flexDirection: 'row' },
  words: { fontSize: 18, lineHeight: 24, fontFamily: fonts.families.regular },
});

const styles = StyleSheet.create({
  lineBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 8 },
  noCircle: { width: 22 },
  wordsWrap: { flexShrink: 1, position: 'relative' },
  note: { flexShrink: 0, maxWidth: '40%', marginLeft: 'auto', fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular },
  remove: { width: 44, marginRight: -13 },
  removeBtn: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center' },
});
