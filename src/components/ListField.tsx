/**
 * ListField — KAN-706
 *
 * Where a thing is written, in the quick to-do and in the shop. Return adds it
 * and stays in the field; pasted lines become several things.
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
  return (
    <TextInput
      ref={ref}
      {...rest}
      style={[styles.input, { color: palette.text }]}
      value={value}
      onChangeText={text => {
        const pasted = linesFromPaste(value, text);
        if (!pasted) { onChange(text); return; }
        if (!canAdd(pasted)) { return; }
        onChange('');
        onAdd(pasted);
      }}
      onSubmitEditing={() => {
        if (!value.trim() || !canAdd([value])) { return; }
        onChange('');
        onAdd([value.trim()]);
      }}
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
