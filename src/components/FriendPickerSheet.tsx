/**
 * FriendPickerSheet — KAN-101 / KAN-650. Sends a task to one friend. It stays on
 * the user's own list too, marked with that friend's name.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';
import { getScreenKeyboardAvoidingBehavior } from '../utils/keyboardAvoiding';
import FriendRow from './FriendRow';
import { friendsErrorMessage, getFriends, sendTask } from '../services/friends';
import type { Person, Task } from '../types';
import { COPY } from '../constants/copy';
import { CheckIcon, CloseIcon } from './AppIcon';
import { reportHandledError } from '../services/crashlytics';
import { listLines } from '../services/taskList';
import { SHARED_LIST_MAX } from '../utils/sharedList';
import { useToastStore } from '../store/toastStore';

export interface FriendPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  /** The task reached the server; the sheet closes itself. */
  onSent?: (taskId: string) => void;
  task:    Pick<Task, 'id' | 'title' | 'list'>;
  uid:     string;
}

export default function FriendPickerSheet({ visible, onClose, onSent, task, uid }: FriendPickerSheetProps) {
  const { palette } = useTheme();
  const insets      = useSafeAreaInsets();

  const [friends, setFriends] = useState<Person[] | null>(null);
  const [failed,  setFailed]  = useState(false);
  const [query,   setQuery]   = useState('');
  const [picked,  setPicked]  = useState<Person | null>(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!visible || !uid) { return; }
    setFailed(false);
    getFriends(uid)
      .then(setFriends)
      .catch(err => { reportHandledError('[FriendPickerSheet] friends failed', err); setFailed(true); });
  }, [visible, uid]);

  const close = useCallback(() => {
    // Locked until the send really finishes, so it never goes twice.
    if (sending) { return; }
    setQuery('');
    setPicked(null);
    setMessage('');
    onClose();
  }, [onClose, sending]);

  const shown = useMemo(() => {
    const q = query.trim().replace(/^@/, '').toLowerCase();
    return (friends ?? []).filter(friend => friend.username.includes(q));
  }, [friends, query]);

  /** Nobody is offered for a list longer than a shared one holds (KAN-711). */
  const isTooLong = listLines(task).length > SHARED_LIST_MAX;

  const send = async () => {
    if (!picked || sending) { return; }
    const handle = `@${picked.username}`;
    setSending(true);
    setMessage('');
    try {
      await sendTask(picked.uid, task.id, setMessage);
      useToastStore.getState().showToast(COPY.friendPicker.sent(handle));
      setQuery('');
      setPicked(null);
      setMessage('');
      onSent?.(task.id);
      onClose();
    } catch (err) {
      reportHandledError('[FriendPickerSheet] send failed', err);
      setMessage(friendsErrorMessage(err, COPY.friendPicker.sendFailed(handle)));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={[styles.scrim, { backgroundColor: palette.scrim }]} onPress={close} accessibilityLabel={COPY.friendPicker.closeA11y} />
      <KeyboardAvoidingView
        behavior={getScreenKeyboardAvoidingBehavior()}
        style={styles.wrapper}>
        <View style={[styles.sheet, {
          backgroundColor: palette.surface,
          paddingBottom:   insets.bottom + 16,
          borderTopColor:  palette.line,
        }]}>

          {/* Header */}
          <View style={[styles.header, { borderBottomColor: palette.line }]}>
            <Text style={[styles.title, { color: palette.text }]}>{COPY.friendPicker.title}</Text>
            <Pressable onPress={close} hitSlop={14} accessibilityRole="button" accessibilityLabel={COPY.friendPicker.closeA11y}>
              <CloseIcon color={palette.muted} size={18} />
            </Pressable>
          </View>

          {/* Task preview */}
          <View style={[styles.taskPreview, { backgroundColor: palette.surface2, borderColor: palette.line }]}>
            <Text style={[styles.taskLabel, { color: palette.muted }]}>{COPY.friendPicker.taskLabel}</Text>
            <Text style={[styles.taskTitle, { color: palette.text }]} numberOfLines={1}>
              {task.title}
            </Text>
          </View>

          {/* Search */}
          {isTooLong ? null : <View style={[styles.searchRow, { backgroundColor: palette.surface2, borderColor: palette.line }]}>
            <TextInput
              style={[styles.searchInput, { color: palette.text }]}
              placeholder={COPY.friendPicker.searchPlaceholder}
              placeholderTextColor={palette.faint}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={COPY.friendPicker.searchA11y}
            />
          </View>}

          {isTooLong || failed || friends?.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={[styles.emptyText, { color: palette.muted }]}>
                {isTooLong ? COPY.taskList.sharedFull : failed ? COPY.friends.loadError : COPY.friends.none}
              </Text>
            </View>
          ) : !friends ? (
            <View style={styles.emptyWrap}>
              <ActivityIndicator color={palette.muted} accessibilityLabel={COPY.friendPicker.loadingA11y} />
            </View>
          ) : (
            <FlatList
              data={shown}
              keyExtractor={friend => friend.uid}
              renderItem={({ item }) => (
                <FriendRow
                  username={item.username}
                  photoURL={item.photoURL}
                  picked={{ role: 'radio', checked: picked?.uid === item.uid }}
                  onPress={() => { if (!sending) { setPicked(item); setMessage(''); } }}>
                  {picked?.uid === item.uid ? <CheckIcon color={palette.text} size={18} /> : null}
                </FriendRow>
              )}
              style={styles.list}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptyText, { color: palette.muted }]}>{COPY.friendPicker.noMatches(query)}</Text>
                </View>
              }
            />
          )}

          {message ? (
            <Text style={[styles.errorText, { color: palette.muted }]} accessibilityLiveRegion="polite">{message}</Text>
          ) : null}

          {/* Its place is kept, so the list doesn't move under the finger. */}
          <View style={styles.sendSlot}>
            {picked ? (
              <Pressable
                style={({ pressed }) => [
                  styles.sendBtn, { backgroundColor: palette.text }, (pressed || sending) && { opacity: 0.8 },
                ]}
                onPress={send}
                disabled={sending}
                accessibilityRole="button"
                accessibilityState={{ busy: sending }}
                accessibilityLabel={COPY.share.sendButton(`@${picked.username}`)}>
                {sending
                  ? <ActivityIndicator color={palette.bg} />
                  : (
                    <Text style={[styles.sendLabel, { color: palette.bg }]} numberOfLines={1}>
                      {COPY.share.sendButton(`@${picked.username}`)}
                    </Text>
                  )}
              </Pressable>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill },
  wrapper: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius:  20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.page, paddingVertical: 16, borderBottomWidth: 1,
  },
  title:    { fontSize: 16, fontFamily: 'Geist-SemiBold', fontWeight: '600' },

  taskPreview: {
    marginHorizontal: spacing.page, marginTop: 14,
    borderRadius: radius.card, borderWidth: 1,
    paddingHorizontal: 14, paddingVertical: 10, gap: 2,
  },
  taskLabel: { fontSize: 11, fontFamily: 'Geist-Medium', fontWeight: '500', letterSpacing: 0.3 },
  taskTitle: { fontSize: 14, fontFamily: 'Geist-Medium', fontWeight: '500' },

  searchRow: {
    marginHorizontal: spacing.page, marginTop: 12,
    borderRadius: radius.ctaBtn, borderWidth: 1,
    paddingHorizontal: 14, height: 40, justifyContent: 'center',
  },
  searchInput: { fontSize: 14, fontFamily: 'Geist-Regular', height: '100%' },

  list: { marginTop: 4, maxHeight: 260 },
  listContent: { paddingHorizontal: spacing.page },

  emptyWrap: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: spacing.page },
  emptyText: { fontSize: 14, fontFamily: 'Geist-Regular', textAlign: 'center' },

  errorText: { marginHorizontal: spacing.page, marginTop: 8, fontSize: 13, fontFamily: 'Geist-Regular' },

  sendSlot: { height: 62, paddingTop: 12, paddingHorizontal: spacing.page },
  sendBtn: {
    paddingHorizontal: 16,
    height: 50, borderRadius: radius.ctaBtn,
    alignItems: 'center', justifyContent: 'center',
  },
  sendLabel: { fontSize: 15, fontFamily: 'Geist-SemiBold', fontWeight: '600' },
});
