/**
 * ChallengeDetailScreen — KAN-103 / KAN-651. One challenge: who is in it, each
 * person's count, and the way out. Counts are never ranked.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { spacing } from '../theme/tokens';
import { ChevronLeftIcon, MedalIcon } from '../components/AppIcon';
import FriendRow, { RowStatus } from '../components/FriendRow';
import { cancelChallenge, leaveChallenge, markResultSeen, subscribeToChallenge } from '../services/challenges';
import { friendsErrorMessage } from '../services/friends';
import { showDialog } from '../services/dialog';
import { reportHandledError } from '../services/crashlytics';
import { useToastStore } from '../store/toastStore';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Challenge } from '../types';
import { COPY } from '../constants/copy';
import { challengeState, challengeTitle, isDayOver, isRunning, peopleIn, playingIn } from '../utils/challengeText';

type Nav   = NativeStackNavigationProp<RootStackParamList, 'ChallengeDetail'>;
type Route = RouteProp<RootStackParamList, 'ChallengeDetail'>;

/** The longest a timer can wait. */
const MAX_WAIT_MS = 2 ** 31 - 1;

const toast = (message: string) => useToastStore.getState().showToast(message);

export default function ChallengeDetailScreen() {
  const { palette } = useTheme();
  const navigation  = useNavigation<Nav>();
  const insets      = useSafeAreaInsets();
  const id  = useRoute<Route>().params?.challengeId;
  const uid = getAuth().currentUser?.uid ?? '';

  /** Null when it isn't there, or isn't the user's any more. */
  const [challenge, setChallenge] = useState<Challenge | null | undefined>(id ? undefined : null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) { return; }
    // Another one's, until this one arrives.
    setChallenge(undefined);
    return subscribeToChallenge(id, setChallenge, err => {
      reportHandledError('[ChallengeDetailScreen] load failed', err);
      setChallenge(null);
    });
  }, [id]);

  // Its start and the end of its day change the screen, with nothing new to read.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const next = [challenge?.startsAt, challenge?.endsAt]
      .map(at => at?.toMillis?.() ?? 0).filter(ms => ms > Date.now()).sort((a, b) => a - b)[0];
    if (!next || challenge?.status === 'ended') { return; }
    const timer = setTimeout(() => setNow(Date.now()), Math.min(next - Date.now() + 1, MAX_WAIT_MS));
    return () => clearTimeout(timer);
  }, [challenge, now]);

  const ended = challenge?.id === id && challenge?.status === 'ended';
  useEffect(() => { if (ended && id) { markResultSeen(uid, id); } }, [ended, id, uid]);

  const run = async (c: Challenge, action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      navigation.goBack();
    } catch (err) {
      reportHandledError('[ChallengeDetailScreen] action failed', err);
      // The day may have ended while the question was open.
      toast(isDayOver(c) ? COPY.challenges.dayOver : friendsErrorMessage(err));
      setBusy(false);
    }
  };

  const t = COPY.challenges;
  const askToLeave = (c: Challenge) => showDialog({
    title: t.leaveTitle,
    body:  !isRunning(c) ? t.leaveBodyWaiting : playingIn(c).length === 2 ? t.leaveBodyTwo : t.leaveBodyGroup,
    actions: [{ label: t.leaveYes, kind: 'primary', onPress: () => run(c, () => leaveChallenge(c.id, toast)) }, { label: t.leaveNo }],
  });
  const askToCancel = (c: Challenge) => showDialog({
    title: t.cancelTitle,
    body:  playingIn(c).length > 1 ? t.cancelBody : t.cancelBodyWaiting,
    actions: [{ label: t.cancelYes, kind: 'primary', onPress: () => run(c, () => cancelChallenge(c.id, toast)) }, { label: t.cancelNo }],
  });

  const wayOut = (label: string, onPress: () => void) => (
    <Pressable
      style={({ pressed }) => [styles.wayOut, (pressed || busy) && styles.pressed]}
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button">
      <Text style={[styles.wayOutLabel, { color: palette.muted }]}>{label}</Text>
    </Pressable>
  );

  const body = (c: Challenge) => {
    const running = isRunning(c);
    const isCreator = c.createdBy === uid;
    const counted = running || c.status === 'ended';
    return (
      <FlatList
        data={peopleIn(c, uid)}
        keyExtractor={([personUid]) => personUid}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        ListHeaderComponent={(
          <>
            <Text style={[styles.name, { color: palette.text }]} accessibilityRole="header">{challengeTitle(c)}</Text>
            <Text style={[styles.state, { color: palette.tabBack }]}>{challengeState(c, uid) ?? t.countsFrom}</Text>
          </>
        )}
        renderItem={({ item: [personUid, p] }) => (
          <FriendRow
            username={personUid === uid ? t.youRow(p.username) : p.username}
            photoURL={p.photoURL}>
            {p.status === 'pending' ? <RowStatus label={t.notAnswered} />
              : !counted ? <RowStatus label={t.isIn} />
                : (
                  <View style={styles.count} accessible accessibilityLabel={t.countA11y(p.completedCount)}>
                    {c.result === 'won' && c.top?.includes(personUid) ? <MedalIcon color={palette.text} size={16} /> : null}
                    <Text style={[styles.number, { color: palette.text }]}>{p.completedCount}</Text>
                  </View>
                )}
          </FriendRow>
        )}
        ListFooterComponent={c.status !== 'ended' && !isDayOver(c) && c.participants[uid] ? (
          <View style={styles.waysOut}>
            {/* With nobody else to go on, leaving and cancelling are the same thing. */}
            {!isCreator || (running && playingIn(c).length > 2) ? wayOut(t.leave, () => askToLeave(c)) : null}
            {isCreator ? wayOut(t.cancel, () => askToCancel(c)) : null}
          </View>
        ) : null}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <Pressable
          style={styles.navBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={COPY.socialHub.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: palette.text }]}>{t.screenTitle}</Text>
        <View style={styles.navBtn} />
      </View>
      {challenge ? body(challenge) : (
        <View style={styles.center}>
          {challenge === undefined
            ? <ActivityIndicator color={palette.accent} />
            : <Text style={[styles.state, { color: palette.muted }]}>{t.gone}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.page, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title:  { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.page },

  content: { paddingHorizontal: spacing.page, paddingTop: 20 },
  name:    { fontSize: 20, fontWeight: '600', fontFamily: 'Geist-SemiBold', fontVariant: ['tabular-nums'] },
  state: {
    fontSize: 14, fontFamily: 'Geist-Regular', lineHeight: 20, marginTop: 4, marginBottom: 12, fontVariant: ['tabular-nums'],
  },
  count:   { flexDirection: 'row', alignItems: 'center', gap: 6 },
  number:  { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold', fontVariant: ['tabular-nums'] },

  waysOut:     { marginTop: 24, alignItems: 'flex-start' },
  wayOut:      { minHeight: 44, justifyContent: 'center' },
  wayOutLabel: { fontSize: 14, fontWeight: '500', fontFamily: 'Geist-Medium' },
  pressed:     { opacity: 0.7 },
});
