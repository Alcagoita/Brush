/**
 * TaskListEditor — KAN-706
 *
 * The list on the full form: things are added, corrected and taken out, as in
 * the quick to-do. Painting belongs to the list screen.
 */

import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../theme';
import { fonts } from '../theme/tokens';
import { COPY } from '../constants/copy';
import { byWritten, newLines } from '../services/taskList';
import type { Task } from '../types';
import { CloseIcon } from './AppIcon';
import ListField from './ListField';

interface TaskListEditorProps {
  list: NonNullable<Task['list']>;
  onChange: (update: (list: NonNullable<Task['list']>) => NonNullable<Task['list']>) => void;
  /** The words still in the field. */
  words: string;
  onWords: (words: string) => void;
  /** Where the field being written in starts, for the form to keep it above the keyboard. */
  onFocusAt: (y: number) => void;
  onBlur: () => void;
  /** False while the form saves: what was written then would be lost. */
  editable: boolean;
  /** KAN-711: said in place of the add field, which stays only while there are words in it. */
  cannotAdd?: string | null;
  /** Nothing more can be added: no connection, or no room. */
  closed?: boolean;
  canAdd?: (words: string[]) => boolean;
  /** The things can't be corrected or taken out: no connection. */
  locked?: boolean;
}

export default function TaskListEditor({ list, onChange, words, onWords, onFocusAt, onBlur, editable, cannotAdd = null, closed = false, canAdd, locked = false }: TaskListEditorProps) {
  const { palette } = useTheme();
  const tops = useRef<Record<string, number>>({});
  // One emptied to be written again stays in its place.
  const lines = Object.entries(list).map(([id, line]) => ({ ...line, id })).sort(byWritten);

  return (
    <View testID="task-form-list">
      {cannotAdd ? (
        <Text style={[styles.cannot, { color: palette.muted }]} accessibilityLiveRegion="polite">{cannotAdd}</Text>
      ) : null}
      {!closed || words ? <View style={[styles.field, { borderBottomColor: palette.nearBorder }]}>
        <ListField
          testID="task-form-list-field"
          value={words}
          onChange={onWords}
          canAdd={canAdd}
          onAdd={things => onChange(now => ({ ...now, ...newLines(things) }))}
          placeholder={lines.length === 0 ? COPY.taskList.first : COPY.taskList.next}
          onFocus={() => onFocusAt(0)}
          onBlur={onBlur}
          editable={editable}
        />
      </View> : null}
      {/* Newest first, right under the field, as in the quick to-do. */}
      {lines.map(line => (
        <View
          key={line.id}
          onLayout={e => { tops.current[line.id] = e.nativeEvent.layout.y; }}
          style={[styles.line, { borderBottomColor: palette.line }]}>
          <TextInput
            testID={`task-form-line-${line.id}`}
            style={[styles.words, { color: line.painted ? palette.tabBack : palette.text }]}
            value={line.text}
            onChangeText={text => onChange(now => ({ ...now, [line.id]: { ...now[line.id], text } }))}
            onFocus={() => onFocusAt(tops.current[line.id] ?? 0)}
            onBlur={onBlur}
            editable={editable && !locked}
            multiline
            submitBehavior="blurAndSubmit"
            maxLength={200}
          />
          <Pressable
            style={styles.remove}
            disabled={!editable || locked}
            onPress={() => onChange(({ [line.id]: _gone, ...rest }) => rest)}
            accessibilityRole="button"
            accessibilityLabel={COPY.taskList.removeA11y(line.text)}>
            <CloseIcon color={palette.muted} size={15} />
          </Pressable>
        </View>
      )).reverse()}
    </View>
  );
}

const styles = StyleSheet.create({
  cannot: { fontSize: 13, lineHeight: 18, paddingVertical: 8, fontFamily: fonts.families.regular },
  field: { minHeight: 44, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: 1 },
  words: { flex: 1, fontSize: 16, paddingVertical: 8, paddingHorizontal: 0, fontFamily: fonts.families.regular },
  remove: { width: 44, height: 44, marginRight: -13, alignItems: 'center', justifyContent: 'center' },
});
