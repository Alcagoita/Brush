/**
 * SharedTaskInboxScreen — unified Notifications screen (KAN-87 / KAN-212)
 *
 * Shows all incoming social events in one chronological feed:
 *   - Follow notifications (from /users/{uid}/inbox, type: follow_request)
 *   - Shared task notifications (from /sharedTasks/{uid}/incoming)
 *
 * Follow row: tap → PublicProfile; "Follow back" button inline.
 * Shared task row: Accept / Decline inline.
 * Inbox entries are marked read when the screen mounts.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { spacing, radius as radii } from '../theme/tokens';
import { ChevronLeftIcon } from '../components/AppIcon';
import Avatar from '../components/Avatar';
import {
  subscribeToIncomingSharedTasks,
  acceptSharedTask,
  declineSharedTask,
} from '../services/sharing';
import {
  getUser,
  isFollowing,
  followUser,
  getInboxEntries,
  markInboxEntryRead,
} from '../services/firestore';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { SharedTask, InboxEntry } from '../types';
import { COPY } from '../constants/copy';
import { connectionMessage, onlineOnly } from '../services/connection';
import { useToastStore } from '../store/toastStore';
import { reportHandledError } from '../services/crashlytics';

/** KAN-584: the line shown while an action waits for an answer. */
function showWaiting(message: string): void {
  useToastStore.getState().showToast(message);
}

/** KAN-584: a toast for a connection error; other errors stay as before. */
function showConnectionMessage(err: unknown): void {
  const message = connectionMessage(err);
  if (message) { useToastStore.getState().showToast(message); }
}
import { relativeTime, toDateSafe } from '../utils/date';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SharedTaskInbox'>;

// ─── Feed item union ──────────────────────────────────────────────────────────

type FeedItem =
  | { kind: 'follow'; data: InboxEntry }
  | { kind: 'task';   data: SharedTask };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function itemTimestamp(item: FeedItem): number {
  if (item.kind === 'follow') {
    return toDateSafe(item.data.createdAt)?.getTime() ?? 0;
  }
  return toDateSafe(item.data.sentAt)?.getTime() ?? 0;
}

// ─── Follow row ───────────────────────────────────────────────────────────────

interface FollowRowProps {
  entry:       InboxEntry;
  currentUid:  string;
  currentUsername: string;
  currentName: string;
  palette:     ReturnType<typeof useTheme>['palette'];
  onViewProfile: (username: string) => void;
}

function FollowRow({ entry, currentUid, currentUsername, currentName, palette, onViewProfile }: FollowRowProps) {
  const [alreadyFollowing, setAlreadyFollowing] = useState<boolean | null>(null);
  const [followingBack, setFollowingBack]       = useState(false);

  useEffect(() => {
    isFollowing(currentUid, entry.fromUid)
      .then(setAlreadyFollowing)
      .catch(err => { reportHandledError('[Notifications] follow check failed', err); setAlreadyFollowing(false); });
  }, [currentUid, entry.fromUid]);

  const handleFollowBack = async () => {
    if (followingBack || alreadyFollowing) { return; }
    setFollowingBack(true);
    try {
      await onlineOnly(() => followUser(
        currentUid,
        currentUsername,
        currentName,
        entry.fromUid,
        entry.fromUsername,
        entry.fromDisplayName,
      ), showWaiting);
      setAlreadyFollowing(true);
    } catch (err) {
      reportHandledError('[Notifications] follow back failed', err);
      showConnectionMessage(err);
    } finally {
      setFollowingBack(false);
    }
  };

  const handle = entry.fromUsername ? `@${entry.fromUsername}` : entry.fromDisplayName;

  return (
    <Pressable
      style={[styles.row, { backgroundColor: palette.surface2 }]}
      onPress={() => entry.fromUsername && onViewProfile(entry.fromUsername)}
      accessibilityRole="button"
      accessibilityLabel={COPY.sharedTaskInbox.startedFollowingA11y(handle)}>
      <View style={styles.rowTop}>
        <Avatar photoURL={null} size={32} accessibilityLabel={handle} />
        <View style={styles.rowText}>
          <Text style={[styles.rowMain, { color: palette.text }]} numberOfLines={2}>
            <Text style={{ fontFamily: 'Geist-SemiBold' }}>{handle}</Text>
            {COPY.sharedTaskInbox.startedFollowingSuffix}
          </Text>
          <Text style={[styles.time, { color: palette.faint }]}>
            {relativeTime(entry.createdAt)}
          </Text>
        </View>
      </View>
      {alreadyFollowing === false && (
        <Pressable
          style={({ pressed }) => [
            styles.followBackBtn, { backgroundColor: palette.text },
            (pressed || followingBack) && { opacity: 0.7 },
          ]}
          onPress={handleFollowBack}
          disabled={followingBack}
          accessibilityRole="button"
          accessibilityLabel={COPY.sharedTaskInbox.followBackA11y(handle)}>
          <Text style={[styles.followBackLabel, { color: palette.bg }]}>
            {followingBack ? '…' : COPY.sharedTaskInbox.followBack}
          </Text>
        </Pressable>
      )}
      {alreadyFollowing === true && (
        <Text style={[styles.followingLabel, { color: palette.muted }]}>{COPY.sharedTaskInbox.following}</Text>
      )}
    </Pressable>
  );
}

// ─── Shared task row ──────────────────────────────────────────────────────────

interface TaskRowProps {
  item:            SharedTask;
  currentUid:      string;
  currentUsername: string;
  currentName:     string;
  onAccept:        (item: SharedTask) => Promise<void>;
  onDecline:       (item: SharedTask) => Promise<void>;
  palette:         ReturnType<typeof useTheme>['palette'];
}

function SharedTaskRow({
  item, currentUid, currentUsername, currentName,
  onAccept, onDecline, palette,
}: TaskRowProps) {
  const [actioning,  setActioning]  = useState(false);
  const [followed,   setFollowed]   = useState<boolean | null>(null);
  const [following,  setFollowing]  = useState(false);

  useEffect(() => {
    if (!item.sentBy || item.sentBy === currentUid) { return; }
    isFollowing(currentUid, item.sentBy)
      .then(setFollowed)
      .catch(err => { reportHandledError('[Notifications] follow check failed', err); setFollowed(false); });
  }, [currentUid, item.sentBy]);

  const handleAccept  = async () => { setActioning(true); await onAccept(item).catch(err => { reportHandledError('[Notifications] accept failed', err); setActioning(false); }); };
  const handleDecline = async () => { setActioning(true); await onDecline(item).catch(err => { reportHandledError('[Notifications] decline failed', err); setActioning(false); }); };

  const handleFollow = async () => {
    if (following || !item.sentBy) { return; }
    setFollowing(true);
    try {
      await onlineOnly(() => followUser(currentUid, currentUsername, currentName, item.sentBy!, item.sentByUsername ?? '', item.sentByName), showWaiting);
      setFollowed(true);
    } catch (e) {
      reportHandledError('[Notifications] follow failed', e);
      showConnectionMessage(e);
    } finally {
      setFollowing(false);
    }
  };

  const senderHandle = item.sentByUsername ? `@${item.sentByUsername}` : null;

  return (
    <View style={[styles.row, { backgroundColor: palette.surface2 }]}>
      <View style={styles.rowTop}>
        <Avatar photoURL={null} size={32} accessibilityLabel={COPY.sharedTaskInbox.avatarA11y(item.sentByName)} />
        <View style={styles.rowText}>
          <Text style={[styles.senderName, { color: palette.text }]}>
            {senderHandle ?? item.sentByName}
          </Text>
          <Text style={[styles.time, { color: palette.faint }]}>
            {relativeTime(item.sentAt)}
          </Text>
        </View>
      </View>
      <Text style={[styles.taskTitle, { color: palette.text }]}>{item.title}</Text>
      <View style={[styles.categoryChip, { backgroundColor: palette.surface }]}>
        <Text style={[styles.categoryLabel, { color: palette.muted }]}>
          {item.category}
        </Text>
      </View>
      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.actionBtn, { backgroundColor: palette.text }, (pressed || actioning) && { opacity: 0.7 }]}
          onPress={handleAccept}
          disabled={actioning}
          accessibilityRole="button"
          accessibilityLabel={COPY.sharedTaskInbox.acceptTaskA11y}>
          {actioning
            ? <ActivityIndicator size="small" color={palette.bg} />
            : <Text style={[styles.actionLabel, { color: palette.bg }]}>{COPY.sharedTaskInbox.accept}</Text>}
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.actionBtn, styles.declineBtn, { borderColor: palette.line }, (pressed || actioning) && { opacity: 0.7 }]}
          onPress={handleDecline}
          disabled={actioning}
          accessibilityRole="button"
          accessibilityLabel={COPY.sharedTaskInbox.declineTaskA11y}>
          <Text style={[styles.actionLabel, { color: palette.muted }]}>{COPY.sharedTaskInbox.decline}</Text>
        </Pressable>
      </View>
      {followed === false && !following && item.sentBy !== currentUid && (
        <Pressable onPress={handleFollow} style={styles.followPrompt} accessibilityRole="button">
          <Text style={[styles.followLabel, { color: palette.accent }]}>
            {COPY.sharedTaskInbox.followPrompt(senderHandle ?? item.sentByName)}
          </Text>
        </Pressable>
      )}
      {following && <ActivityIndicator size="small" color={palette.accent} style={styles.followPrompt} />}
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SharedTaskInboxScreen() {
  const { palette } = useTheme();
  const navigation  = useNavigation<Nav>();
  const insets      = useSafeAreaInsets();

  const currentUser = getAuth().currentUser;
  const currentUid  = currentUser?.uid ?? '';
  const currentName = currentUser?.displayName ?? '';

  const [sharedTasks,      setSharedTasks]      = useState<SharedTask[]>([]);
  const [inboxEntries,     setInboxEntries]      = useState<InboxEntry[]>([]);
  const [currentUsername,  setCurrentUsername]   = useState('');

  // Fetch username once for follow calls
  useEffect(() => {
    if (!currentUid) { return; }
    getUser(currentUid)
      .then(u => setCurrentUsername(u?.username ?? ''))
      .catch(err => reportHandledError('[Notifications] username failed', err));
  }, [currentUid]);

  // Fetch follow inbox entries and mark them all read
  useEffect(() => {
    if (!currentUid) { return; }
    let cancelled = false;
    getInboxEntries(currentUid).then(entries => {
      if (cancelled) { return; }
      setInboxEntries(entries);
      entries.filter(e => !e.read).forEach(e =>
        markInboxEntryRead(currentUid, e.id).catch(err => reportHandledError('[Notifications] mark read failed', err)),
      );
    }).catch(err => reportHandledError('[Notifications] inbox failed', err));
    return () => { cancelled = true; };
  }, [currentUid]);

  // Real-time subscription for shared tasks
  useEffect(() => {
    if (!currentUid) { return; }
    return subscribeToIncomingSharedTasks(
      currentUid,
      setSharedTasks,
      err => reportHandledError('[Notifications] shared task subscription error', err),
    );
  }, [currentUid]);

  // KAN-584: online only. The row stays locked until the action really finishes;
  // it resets on a throw, and the reason is shown here.
  const handleAccept = useCallback(async (item: SharedTask) => {
    try { await onlineOnly(() => acceptSharedTask(currentUid, item), showWaiting); }
    catch (err) { showConnectionMessage(err); throw err; }
  }, [currentUid]);
  const handleDecline = useCallback(async (item: SharedTask) => {
    try { await onlineOnly(() => declineSharedTask(currentUid, item.id), showWaiting); }
    catch (err) { showConnectionMessage(err); throw err; }
  }, [currentUid]);

  // Merge and sort all events newest first
  const feedItems: FeedItem[] = [
    ...inboxEntries.map(e  => ({ kind: 'follow' as const, data: e })),
    ...sharedTasks.map(t   => ({ kind: 'task'   as const, data: t })),
  ].sort((a, b) => itemTimestamp(b) - itemTimestamp(a));

  const unreadCount = inboxEntries.filter(e => !e.read).length + sharedTasks.length;

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>

      {/* Top bar */}
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <Pressable
          style={styles.navBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={COPY.sharedTaskInbox.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: palette.text }]}>
          {COPY.sharedTaskInbox.notifications}
          {unreadCount > 0 ? COPY.sharedTaskInbox.unreadSuffix(unreadCount) : ''}
        </Text>
        <View style={styles.navBtn} />
      </View>

      <FlatList<FeedItem>
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        data={feedItems}
        keyExtractor={item =>
          item.kind === 'follow' ? `follow:${item.data.id}` : `task:${item.data.id}`
        }
        renderItem={({ item }) => {
          if (item.kind === 'follow') {
            return (
              <FollowRow
                entry={item.data}
                currentUid={currentUid}
                currentUsername={currentUsername}
                currentName={currentName}
                palette={palette}
                onViewProfile={username => navigation.navigate('PublicProfile', { username })}
              />
            );
          }
          return (
            <SharedTaskRow
              item={item.data}
              currentUid={currentUid}
              currentUsername={currentUsername}
              currentName={currentName}
              onAccept={handleAccept}
              onDecline={handleDecline}
              palette={palette}
            />
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>{COPY.sharedTaskInbox.allCaughtUp}</Text>
            <Text style={[styles.emptySubtitle, { color: palette.muted }]}>
              {COPY.emptyState.inboxNoShared}
            </Text>
          </View>
        }
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },

  topBar: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: spacing.page,
    paddingVertical:   12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title:  { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },

  content:   { paddingHorizontal: spacing.page, paddingTop: 20 },
  separator: { height: 12 },

  // ── Shared row shell ──
  row:    { borderRadius: radii.card, padding: 16, gap: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowText: { flex: 1, gap: 2 },
  rowMain: { fontSize: 14, fontFamily: 'Geist-Regular', lineHeight: 18 },
  time:    { fontSize: 12, fontFamily: 'Geist-Regular' },

  // ── Shared task row extras ──
  senderName:    { fontSize: 14, fontWeight: '500', fontFamily: 'Geist-Medium' },
  taskTitle:     { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium' },
  categoryChip:  { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999 },
  categoryLabel: { fontSize: 12, fontFamily: 'Geist-Regular', textTransform: 'capitalize' },

  // ── Accept / Decline ──
  actions:    { flexDirection: 'row', gap: 10, marginTop: 2 },
  actionBtn:  { flex: 1, height: 40, borderRadius: radii.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  declineBtn: { borderWidth: 1 },
  actionLabel: { fontSize: 14, fontWeight: '500', fontFamily: 'Geist-Medium' },

  // ── Follow prompt (shared task) ──
  followPrompt: { alignSelf: 'flex-start' },
  followLabel:  { fontSize: 13, fontFamily: 'Geist-Medium', fontWeight: '500' },

  // ── Follow back (follow row) ──
  followBackBtn:   { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 7, borderRadius: radii.chip },
  followBackLabel: { fontSize: 13, fontFamily: 'Geist-Medium', fontWeight: '500' },
  followingLabel:  { fontSize: 12, fontFamily: 'Geist-Regular' },

  // ── Empty ──
  empty:         { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 8 },
  emptyTitle:    { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  emptySubtitle: { fontSize: 14, fontFamily: 'Geist-Regular', textAlign: 'center' },
});
