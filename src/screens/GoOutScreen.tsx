/**
 * GoOutScreen — KAN-414
 *
 * A temporary home for the Go out body until the add sheet's tabs land
 * (KAN-526), reached from Places → Trips → "Going somewhere?". Rendering
 * only: GoOutSheetBody draws the card, useGoOut holds the logic.
 */

import React, { useRef } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import { fonts, spacing } from '../theme/tokens';
import { getScreenKeyboardAvoidingBehavior } from '../utils/keyboardAvoiding';
import { ChevronLeftIcon } from '../components/AppIcon';
import GoOutSheetBody from '../components/day/GoOutSheetBody';
import { useGoOut } from '../hooks/useGoOut';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { COPY } from '../constants/copy';

type Nav = NativeStackNavigationProp<RootStackParamList, 'GoOut'>;

export default function GoOutScreen() {
  const { palette, language } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const goOut = useGoOut({ onDone: () => navigation.goBack(), language });
  // KAN-528: while the find screen is open, the header back returns to the two choices first.
  const backRef = useRef<(() => void) | null>(null);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.bg }]}
      behavior={getScreenKeyboardAvoidingBehavior()}>
      <View style={{ paddingTop: insets.top }}>
        <View style={styles.topBar}>
          <Pressable
            style={styles.navBtn}
            onPress={() => (backRef.current ? backRef.current() : navigation.goBack())}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={COPY.tripPlannerScreen.backA11y}>
            <ChevronLeftIcon color={palette.text} size={22} />
          </Pressable>
          {/* The card no longer asks it (KAN-526): the question lives here. */}
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{COPY.goOut.title}</Text>
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <GoOutSheetBody goOut={goOut} onBackChange={back => { backRef.current = back; }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.page, paddingVertical: 12 },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { marginLeft: 6, fontSize: 17, fontFamily: fonts.families.medium },
  content: { paddingHorizontal: spacing.page, paddingTop: 8 },
});
