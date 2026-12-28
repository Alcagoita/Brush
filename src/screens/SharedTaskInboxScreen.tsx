/**
 * SharedTaskInboxScreen — KAN-87 / KAN-650. Notifications.
 *
 * What other people wait for an answer to, newest first: an invite to be
 * friends, a task they sent, or a challenge. Each stays until it is answered.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { categories, spacing, radius as radii } from '../theme/tokens';
import { ChevronLeftIcon } from '../components/AppIcon';
import Avatar from '../components/Avatar';
import { answerInvite, answerTask, friendsErrorMessage, subscribeToRequests } from '../services/friends';
import { answerChallenge } from '../services/challenges';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { FriendRequest, TaskRequest } from '../types';
import { COPY } from '../constants/copy';
import { useToastStore } from '../store/toastStore';
import { reportHandledError } from '../services/crashlytics';
import { relativeTime } from '../utils/date';
import { challengeTitle } from '../utils/challengeText';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SharedTaskInbox'>;

const toast = (message: string) => useToastStore.getState().showToast(message);

/** A category of the sender's own comes with its name; its id means nothing here. */
function categoryLabel({ task, categoryName }: TaskRequest): string | undefined {
  return categories[task.category as keyof typeof categories]?.label ?? categoryName;
}

function RequestRow({ request, onOpenProfile }: { request: FriendRequest; onOpenProfile: (username: string) => void }) {
  const { palette } = useTheme();
  const [answering, setAnswering] = useState<'yes' | 'no' | null>(null);
  const handle = `@${request.username}`;
  const category = request.type === 'task' ? categoryLabel(request) : undefined;

  const answer = async (accept: boolean) => {
    setAnswering(accept ? 'yes' : 'no');
    try {
      if (request.type === 'invite') {
        await answerInvite(request.from, accept, toast);
      } else {
        const { gone } = request.type === 'task'
          ? await answerTask(request.from, request.taskId, accept, toast)
          : await answerChallenge(request.challengeId, accept, toast);
        if (gone && accept) { toast(COPY.friends.requestGone); }
        // It can still be here, and be answered again if the sender takes their brush back.
        if (gone) { setAnswering(null); }
      }
      // The list is live, so an answered row leaves by itself.
    } catch (err) {
      reportHandledError('[Notifications] answer failed', err);
      toast(friendsErrorMessage(err));
      setAnswering(null);
    }
  };

  const labels = request.type === 'invite'
    ? { yes: COPY.friends.acceptInviteA11y(handle), no: COPY.friends.declineInviteA11y(handle) }
    : request.type === 'challenge'
      ? { yes: COPY.challenges.acceptA11y(handle), no: COPY.challenges.declineA11y(handle) }
      : { yes: COPY.sharedTaskInbox.acceptTaskA11y, no: COPY.sharedTaskInbox.declineTaskA11y };
  const says = {
    invite: COPY.friends.inviteSuffix, task: ` ${COPY.share.activityFeedSuffix}`, challenge: COPY.challenges.inviteSuffix,
  }[request.type];

  return (
    <View style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <Pressable
        style={({ pressed }) => [styles.rowTop, pressed && styles.pressed]}
        onPress={() => onOpenProfile(request.username)}
        accessibilityRole="button"
        accessibilityHint={COPY.friends.openA11y(handle)}>
        <Avatar
          photoURL={request.photoURL}
          displayName={request.username}
          size={32}
          accessibilityLabel={COPY.friends.pictureA11y(handle)}
        />
        <View style={styles.rowText}>
          <Text style={[styles.rowMain, { color: palette.text }]} numberOfLines={2}>
            <Text style={styles.strong}>{handle}</Text>
            {says}
          </Text>
          <Text style={[styles.time, { color: palette.muted }]}>{relativeTime(request.createdAt)}</Text>
        </View>
      </Pressable>

      {request.type === 'task' ? (
        <Text style={[styles.taskTitle, { color: palette.text }]}>{request.task.title}</Text>
      ) : null}
      {request.type === 'challenge' ? (
        <View style={styles.about}>
          <Text style={[styles.challenge, { color: palette.text }]}>{challengeTitle(request.challenge)}</Text>
          {request.others.length > 0 ? (
            <Text style={[styles.time, { color: palette.muted }]}>
              {COPY.challenges.alsoInvited(COPY.challenges.handles(request.others.map(name => `@${name}`)))}
            </Text>
          ) : null}
        </View>
      ) : null}
      {category ? (
        <View style={[styles.categoryChip, { backgroundColor: palette.surface2 }]}>
          <Text style={[styles.categoryLabel, { color: palette.muted }]}>{category}</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [
            styles.actionBtn, { backgroundColor: palette.text }, (pressed || answering) && styles.pressed,
          ]}
          onPress={() => answer(true)}
          disabled={answering !== null}
          accessibilityRole="button"
          accessibilityLabel={labels.yes}>
          {answering === 'yes'
            ? <ActivityIndicator size="small" color={palette.bg} />
            : <Text style={[styles.actionLabel, { color: palette.bg }]}>{COPY.sharedTaskInbox.accept}</Text>}
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.actionBtn, styles.declineBtn, { borderColor: palette.line }, (pressed || answering) && styles.pressed,
          ]}
          onPress={() => answer(false)}
          disabled={answering !== null}
          accessibilityRole="button"
          accessibilityLabel={labels.no}>
          {answering === 'no'
            ? <ActivityIndicator size="small" color={palette.text} />
            : <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.sharedTaskInbox.decline}</Text>}
        </Pressable>
      </View>
    </View>
  );
}

export default function SharedTaskInboxScreen() {
  const { palette } = useTheme();
  const navigation  = useNavigation<Nav>();
  const insets      = useSafeAreaInsets();
  const uid         = getAuth().currentUser?.uid ?? '';
  const [requests, setRequests] = useState<FriendRequest[] | null>(null);

  useEffect(() => {
    if (!uid) { return; }
    return subscribeToRequests(uid, setRequests, err => {
      reportHandledError('[Notifications] requests failed', err);
      toast(COPY.friends.actionFailed);
    });
  }, [uid]);

  const openProfile = useCallback(
    (username: string) => navigation.navigate('PublicProfile', { username }), [navigation],
  );

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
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
          {requests?.length ? COPY.sharedTaskInbox.unreadSuffix(requests.length) : ''}
        </Text>
        <View style={styles.navBtn} />
      </View>

      <FlatList
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        data={requests ?? []}
        keyExtractor={request => request.id}
        renderItem={({ item }) => <RequestRow request={item} onOpenProfile={openProfile} />}
        ItemSeparatorComponent={Separator}
        // Empty is said only once the list is known.
        ListEmptyComponent={requests ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>{COPY.sharedTaskInbox.allCaughtUp}</Text>
            <Text style={[styles.emptySubtitle, { color: palette.muted }]}>{COPY.emptyState.inboxNoShared}</Text>
          </View>
        ) : null}
      />
    </View>
  );
}

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.page, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title:  { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold', fontVariant: ['tabular-nums'] },

  content:   { paddingHorizontal: spacing.page, paddingTop: 20 },
  separator: { height: 12 },

  row:     { borderRadius: radii.card, borderWidth: 1, padding: 16, gap: 10 },
  rowTop:  { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  rowText: { flex: 1, gap: 2 },
  rowMain: { fontSize: 14, fontFamily: 'Geist-Regular', lineHeight: 18 },
  strong:  { fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  time:    { fontSize: 12, fontFamily: 'Geist-Regular', fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.7 },

  about:         { gap: 2 },
  challenge:     { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium', fontVariant: ['tabular-nums'] },
  taskTitle:     { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium' },
  categoryChip:  { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.chip },
  categoryLabel: { fontSize: 12, fontFamily: 'Geist-Regular' },

  actions:     { flexDirection: 'row', gap: 10, marginTop: 2 },
  actionBtn:   { flex: 1, height: 44, borderRadius: radii.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  declineBtn:  { borderWidth: 1 },
  actionLabel: { fontSize: 14, fontWeight: '500', fontFamily: 'Geist-Medium' },

  empty:         { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 8 },
  emptyTitle:    { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  emptySubtitle: { fontSize: 14, fontFamily: 'Geist-Regular', textAlign: 'center' },
});
