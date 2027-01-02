/** MissingLine — KAN-704. Under a question: what the app still needs to hear. */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme';
import type { MissingAnswer, MissingLineState } from '../hooks/useMissingAnswer';

interface MissingLineProps {
  line: MissingLineState | null;
  /** The question this one stands under. */
  at: MissingAnswer;
}

export default function MissingLine({ line, at }: MissingLineProps) {
  const { palette } = useTheme();
  if (line?.at !== at) { return null; }
  return (
    <Text
      testID="missing-line"
      style={[styles.line, line.strong && styles.strong, line.silent && styles.silent, { color: palette.nearText }]}
      accessibilityElementsHidden={line.silent}
      importantForAccessibility={line.silent ? 'no-hide-descendants' : 'auto'}>
      {line.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: { fontSize: 14, lineHeight: 19, fontFamily: 'Geist-Regular' },
  strong: { fontFamily: 'Geist-SemiBold', fontWeight: '600' },
  silent: { opacity: 0 },
});
