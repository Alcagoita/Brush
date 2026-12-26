/**
 * AppDialogHost — KAN-522. Shows the dialog `services/dialog` holds, in the
 * app's own style: theme colours, Geist, a 1 px border, no shadow. The system
 * Alert cannot take any of that, so the app never uses it for its own words.
 *
 * Tapping outside does nothing: a question about the battery is answered with a
 * button, never by accident. The back button closes it with no action.
 */

import React from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';
import { dismissDialog, useCurrentDialog, type DialogAction } from '../services/dialog';

function DialogButton({ action }: { action: DialogAction }) {
  const { palette } = useTheme();
  const primary = action.kind === 'primary';
  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        primary
          ? { backgroundColor: palette.text }
          : { borderColor: palette.line, borderWidth: 1 },
        { opacity: pressed ? 0.7 : 1 },
      ]}
      onPress={() => { dismissDialog(); action.onPress?.(); }}
      accessibilityRole="button"
      accessibilityLabel={action.label}>
      <Text style={[styles.buttonLabel, { color: primary ? palette.bg : palette.text }]} numberOfLines={2}>
        {action.label}
      </Text>
    </Pressable>
  );
}

export default function AppDialogHost() {
  const { palette } = useTheme();
  const dialog = useCurrentDialog();
  if (!dialog) { return null; }

  const content = (
    <View style={[StyleSheet.absoluteFill, styles.scrim, { backgroundColor: palette.scrim }]}>
      <View
        style={[styles.card, { backgroundColor: palette.bg, borderColor: palette.line }]}
        accessibilityViewIsModal
        testID="app-dialog">
        <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">
          {dialog.title}
        </Text>
        {dialog.body ? <Text style={[styles.body, { color: palette.muted }]}>{dialog.body}</Text> : null}
        <View style={styles.actions}>
          {dialog.actions.map(action => <DialogButton key={action.label} action={action} />)}
        </View>
      </View>
    </View>
  );

  // KAN-558: on iOS a Modal is presented from the root screen, so it cannot show
  // while a screen is itself presented as a modal (the task form). The overlay is
  // drawn above everything.
  if (Platform.OS === 'ios') {
    return <FullWindowOverlay>{content}</FullWindowOverlay>;
  }
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => { dismissDialog(); dialog.onDismiss?.(); }}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    justifyContent:    'center',
    paddingHorizontal: spacing.page,
  },
  card: {
    borderRadius: radius.card,
    borderWidth:  1,
    padding:      20,
  },
  title: {
    fontSize:   17,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
  },
  body: {
    fontSize:   14,
    lineHeight: 20,
    fontFamily: 'Geist-Regular',
    marginTop:  8,
  },
  actions: {
    flexDirection: 'row',
    gap:           10,
    marginTop:     20,
  },
  button: {
    flex:            1,
    minHeight:       44,
    borderRadius:    radius.ctaBtn,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems:      'center',
    justifyContent:  'center',
  },
  buttonLabel: {
    fontSize:   15,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
    textAlign:  'center',
  },
});
