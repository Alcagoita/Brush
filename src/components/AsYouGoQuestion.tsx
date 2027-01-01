/**
 * AsYouGoQuestion — KAN-708
 *
 * "Just one, or as you go?", under the place of a task that is somewhere to
 * visit. In the quick to-do and in the full form.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COPY } from '../constants/copy';
import { useTheme } from '../theme';
import { fonts, radius } from '../theme/tokens';

export default function AsYouGoQuestion({ poi, value, onChange }: { poi: string; value: boolean; onChange: (asYouGo: boolean) => void }) {
  const { palette } = useTheme();
  const answers = [
    { asYouGo: true, label: COPY.asYouGo.asYouGo },
    { asYouGo: false, label: COPY.asYouGo.justOne(poi) },
  ];
  return (
    <View testID="as-you-go">
      <Text style={[styles.question, { color: palette.text }]}>{COPY.asYouGo.question(poi)}</Text>
      <View style={styles.answers} accessibilityRole="radiogroup" accessibilityLabel={COPY.asYouGo.question(poi)}>
        {answers.map(({ asYouGo, label }) => {
          const checked = asYouGo === value;
          return (
            <Pressable
              key={label}
              onPress={() => onChange(asYouGo)}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              style={[styles.answer, {
                borderColor: checked ? palette.nearBorder : palette.line,
                backgroundColor: checked ? palette.nearTint : palette.bg,
              }]}>
              <Text style={[styles.label, { color: checked ? palette.nearText : palette.text }]}>{label}</Text>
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
