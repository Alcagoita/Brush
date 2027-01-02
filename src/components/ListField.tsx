/**
 * ListField — KAN-706
 *
 * Where a thing is written, in the quick to-do and in the shop. Return adds it
 * and stays in the field, one letter alone does nothing; pasted lines become
 * several things.
 */

import React, { forwardRef } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { useTheme } from '../theme';
import { fonts } from '../theme/tokens';
import { linesFromPaste } from '../services/taskList';

interface ListFieldProps extends Pick<TextInputProps, 'editable' | 'autoFocus' | 'onFocus' | 'onBlur' | 'testID'> {
  value: string;
  onChange: (text: string) => void;
  onAdd: (words: string[]) => void;
  /** False leaves the field as it is: there is no room for them (KAN-711). */
  canAdd?: (words: string[]) => boolean;
  placeholder: string;
}

const ListField = forwardRef<TextInput, ListFieldProps>(function ListField({ value, onChange, onAdd, canAdd = () => true, placeholder, ...rest }, ref) {
  const { palette } = useTheme();
  const submit = () => {
    const words = value.trim();
    if (words.length < 2 || !canAdd([words])) { return; }
    onChange('');
    onAdd([words]);
  };
  return (
    <TextInput
      ref={ref}
      {...rest}
      style={[styles.input, { color: palette.text }]}
      value={value}
      onChangeText={text => {
        // Return on a keyboard that writes a line break instead, wherever the cursor is.
        if (text !== value && text.replace(/\r?\n/, '') === value) { submit(); return; }
        const pasted = linesFromPaste(value, text);
        if (!pasted) { onChange(text); return; }
        if (!canAdd(pasted)) { return; }
        onChange('');
        onAdd(pasted);
      }}
      onSubmitEditing={submit}
      // A field of one line would drop the line breaks of a pasted list.
      multiline
      submitBehavior="submit"
      returnKeyType="next"
      placeholder={placeholder}
      placeholderTextColor={palette.muted}
      accessibilityLabel={placeholder}
    />
  );
});

export default ListField;

const styles = StyleSheet.create({
  input: {
    flex:              1,
    fontSize:          16,
    fontFamily:        fonts.families.regular,
    paddingVertical:   10,
    paddingHorizontal: 0,
    textAlignVertical: 'center',
  },
});
