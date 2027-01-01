/**
 * TwoAnswers — a question with two answers side by side, one of them picked
 * (KAN-707, KAN-708).
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { fonts, radius } from '../theme/tokens';

interface TwoAnswersProps {
  testID: string;
  question: string;
  /** Cut the question to one line: it carries words of any length. */
  oneLine?: boolean;
  answers: { value: boolean; label: string }[];
  value: boolean;
  onChange: (value: boolean) => void;
}

export default function TwoAnswers({ testID, question, oneLine, answers, value, onChange }: TwoAnswersProps) {
  const { palette } = useTheme();
  return (
    <View testID={testID}>
      <Text style={[styles.question, { color: palette.text }]} numberOfLines={oneLine ? 1 : undefined}>{question}</Text>
      <View style={styles.answers} accessibilityRole="radiogroup" accessibilityLabel={question}>
        {answers.map(answer => {
          const checked = answer.value === value;
          return (
            <Pressable
              key={answer.label}
              onPress={() => onChange(answer.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              style={[styles.answer, {
                borderColor: checked ? palette.nearBorder : palette.line,
                backgroundColor: checked ? palette.nearTint : palette.bg,
              }]}>
              <Text style={[styles.label, { color: checked ? palette.nearText : palette.text }]}>{answer.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  question: { fontSize: 15, letterSpacing: -0.15, fontFamily: fonts.families.medium },
  answers: { flexDirection: 'row', gap: 8, paddingTop: 10 },
  answer: {
    flex: 1, minHeight: 44, paddingHorizontal: 8, paddingVertical: 8,
    borderRadius: radius.listIcon, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  label: { fontSize: 14, textAlign: 'center', fontFamily: fonts.families.medium },
});
