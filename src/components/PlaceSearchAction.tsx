import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { fonts } from '../theme/tokens';
import { reportHandledError } from '../services/crashlytics';
import { COPY } from '../constants/copy';
import type { SearchStatus } from '../hooks/usePlaceSearch';

export function PlaceSearchAction({ status, submit }: { status: SearchStatus; submit: () => void }) {
  const { palette } = useTheme();
  const copy = COPY.placeSearch;
  const label = { color: palette.muted, fontFamily: fonts.families.regular, fontSize: fonts.sizes.label };
  if (status === 'found') {
    return (
      <Pressable accessibilityRole="link" style={styles.link}
        onPress={() => { Linking.openURL('https://locationiq.com/').catch(err => reportHandledError('[PlaceSearchAction] opening attribution failed', err)); }}>
        <Text style={label}>{copy.attribution}</Text>
      </Pressable>
    );
  }
  if (status === 'searching') {
    return <Text accessibilityLiveRegion="polite" style={label}>{copy.searching}</Text>;
  }
  return (
    <View style={styles.row}>
      <Text accessibilityLiveRegion="polite" style={[label, styles.message]}>
        {status === 'idle' ? '' : copy[status]}
      </Text>
      <Pressable accessibilityRole="button" onPress={submit} hitSlop={6} style={styles.button}>
        <Text style={[label, { color: palette.accent, fontFamily: fonts.families.semibold }]}>{copy.submit}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  message: { flex: 1 },
  button: { paddingVertical: 12 },
});
