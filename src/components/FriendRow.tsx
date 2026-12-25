/**
 * FriendRow — KAN-650. One person in a list: picture, @username and what can be
 * done, the same in search, Friends, Blocked, the friend picker and challenges.
 */
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { COPY } from '../constants/copy';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';
import Avatar from './Avatar';

interface FriendRowProps {
  username:  string;
  photoURL?: string | null;
  muted?:    boolean;
  /** What stands on the right. */
  children?: React.ReactNode;
  onPress?:  () => void;
  /** For a row that is picked rather than opened. */
  picked?:   { role: 'radio' | 'checkbox'; checked: boolean };
}

export default function FriendRow({ username, photoURL, muted = false, children, onPress, picked }: FriendRowProps) {
  const { palette } = useTheme();
  const handle = `@${username}`;
  const person = (
    <>
      <Avatar
        photoURL={photoURL}
        displayName={username}
        size={36}
        accessibilityLabel={COPY.friends.pictureA11y(handle)}
      />
      <Text style={[styles.handle, { color: muted ? palette.muted : palette.text }]} numberOfLines={1}>
        {handle}
      </Text>
    </>
  );
  return (
    <View style={[styles.row, { borderBottomColor: palette.line }]}>
      {onPress ? (
        <Pressable
          style={({ pressed }) => [styles.person, pressed && styles.pressed]}
          onPress={onPress}
          accessibilityRole={picked?.role ?? 'button'}
          accessibilityState={picked ? { checked: picked.checked } : undefined}
          accessibilityLabel={picked ? handle : COPY.friends.openA11y(handle)}>
          {person}
          {picked ? children : null}
        </Pressable>
      ) : (
        <View style={styles.person}>{person}</View>
      )}
      {picked ? null : children}
    </View>
  );
}

/** A small action at the end of a row. */
export function RowAction({ label, a11y, onPress, busy = false, filled = false }: {
  label: string; a11y: string; onPress: () => void; busy?: boolean; filled?: boolean;
}) {
  const { palette } = useTheme();
  const color = filled ? palette.bg : palette.text;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.action,
        filled && [styles.filled, { backgroundColor: palette.text }],
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      disabled={busy}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ busy }}
      accessibilityLabel={a11y}>
      {busy
        ? <ActivityIndicator size="small" color={color} />
        : <Text style={[styles.actionLabel, { color }]}>{label}</Text>}
    </Pressable>
  );
}

/** How the person stands to the user, when there is nothing to do about it. */
export function RowStatus({ label }: { label: string }) {
  const { palette } = useTheme();
  return <Text style={[styles.actionLabel, { color: palette.tabBack }]}>{label}</Text>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[3],
    minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  person:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 56 },
  handle:      { flex: 1, fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium' },
  pressed:     { opacity: 0.7 },
  action:      { height: 32, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  filled:      { paddingHorizontal: 14, borderRadius: radius.chip },
  actionLabel: { fontSize: 13, fontWeight: '500', fontFamily: 'Geist-Medium' },
});
