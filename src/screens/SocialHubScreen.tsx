/**
 * SocialHubScreen — KAN-100 / KAN-650. Friends.
 *
 * Finding someone by @username (the bar under the top bar; results take the
 * screen while there is something to look for), then: send a task or a
 * challenge, tasks waiting for an answer, challenges, friends, and who is
 * blocked.
 * Invites are answered in Notifications.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { spacing, radius as radii } from '../theme/tokens';
import {
  AddFriendIcon, ChevronLeftIcon, CloseIcon, RefreshIcon, ShareIcon, TrophyIcon,
} from '../components/AppIcon';
import Avatar from '../components/Avatar';
import FriendRow, { RowAction, RowStatus } from '../components/FriendRow';
import {
  SEARCH_MIN, answerInvite, friendsErrorMessage, getBlocked, getFriends, getRequests, invite, searchPeople, unblockPerson,
} from '../services/friends';
import { getChallenges } from '../services/challenges';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Challenge, Person, Relation, TaskRequest } from '../types';
import { relativeTime } from '../utils/date';
import { challengeState, challengeTitle, countsLine } from '../utils/challengeText';
import { COPY } from '../constants/copy';
import { reportHandledError } from '../services/crashlytics';
import { useToastStore } from '../store/toastStore';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SocialHub'>;

const LOAD_TIMEOUT_MS = 5_000;
/** Typing pauses this long before anything is asked. */
const SEARCH_PAUSE_MS = 300;

const toast = (message: string) => useToastStore.getState().showToast(message);

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Load timed out')), ms)),
  ]);
}

/** Friends still opens when these cannot be read, or not in time. */
const challengesOf = (uid: string) => withTimeout(getChallenges(uid), LOAD_TIMEOUT_MS).catch((err): Challenge[] => {
  reportHandledError('[SocialHubScreen] challenges failed', err);
  return [];
});

interface Lists {
  tasks:   TaskRequest[];
  challenges: Challenge[];
  friends: Person[];
  blocked: Pick<Person, 'uid' | 'username'>[];
}

export default function SocialHubScreen() {
  const { palette } = useTheme();
  const navigation  = useNavigation<Nav>();
  const insets      = useSafeAreaInsets();
  const uid = getAuth().currentUser?.uid ?? '';

  const [lists,     setLists]     = useState<Lists | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [failed,    setFailed]    = useState(false);
  const [searching, setSearching] = useState(false);
  const [busyUid,   setBusyUid]   = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!uid) { setLoading(false); return; }
    setLoading(true);
    setFailed(false);
    try {
      const [[requests, friends, blocked], challenges] = await Promise.all([
        withTimeout(Promise.all([getRequests(uid), getFriends(uid), getBlocked(uid)]), LOAD_TIMEOUT_MS),
        challengesOf(uid),
      ]);
      setLists({ tasks: requests.filter((r): r is TaskRequest => r.type === 'task'), challenges, friends, blocked });
    } catch (err) {
      reportHandledError('[SocialHubScreen] load failed', err);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [uid]);

  // On every return too: a profile can end a friendship, and an answer add one.
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const openProfile = (username: string) => navigation.navigate('PublicProfile', { username });

  const unblock = async (person: Pick<Person, 'uid' | 'username'>) => {
    setBusyUid(person.uid);
    try {
      await unblockPerson(person.uid, toast);
      await load();
    } catch (err) {
      reportHandledError('[SocialHubScreen] unblock failed', err);
      toast(friendsErrorMessage(err));
    } finally {
      setBusyUid(null);
    }
  };

  const closeSearch = useCallback(() => { setSearching(false); void load(); }, [load]);

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <View style={styles.side}>
          <Pressable
            style={styles.navBtn}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={COPY.socialHub.backA11y}>
            <ChevronLeftIcon color={palette.text} size={22} />
          </Pressable>
        </View>
        <Text style={[styles.title, { color: palette.text }]}>{COPY.socialHub.screenTitle}</Text>
        <View style={[styles.side, styles.sideEnd]}>
          <Pressable
            style={styles.navBtn}
            onPress={load}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel={COPY.socialHub.refreshA11y}>
            <RefreshIcon color={loading ? palette.faint : palette.text} size={20} />
          </Pressable>
          <Pressable
            style={styles.navBtn}
            onPress={() => (searching ? closeSearch() : setSearching(true))}
            accessibilityRole="button"
            accessibilityLabel={searching ? COPY.friends.closeSearchA11y : COPY.friends.addA11y}>
            {searching
              ? <CloseIcon color={palette.text} size={20} />
              : <AddFriendIcon color={palette.text} size={20} />}
          </Pressable>
        </View>
      </View>

      <Search open={searching} onClose={closeSearch} onOpenProfile={openProfile}>
        {!lists && loading ? (
          <View style={styles.center}><ActivityIndicator color={palette.accent} /></View>
        ) : !lists || failed ? (
          <View style={styles.center}>
            <Text style={[styles.line, styles.centered, { color: palette.muted }]}>{COPY.friends.loadError}</Text>
            <TouchableOpacity
              style={[styles.retryBtn, { backgroundColor: palette.text }]}
              onPress={load}
              accessibilityRole="button"
              accessibilityLabel={COPY.socialHub.retry}>
              <Text style={[styles.actionLabel, { color: palette.bg }]}>{COPY.socialHub.retry}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            data={lists.friends}
            keyExtractor={friend => friend.uid}
            renderItem={({ item }) => <FriendRow {...item} onPress={() => openProfile(item.username)} />}
            ListEmptyComponent={<Text style={[styles.line, styles.empty, { color: palette.muted }]}>{COPY.friends.none}</Text>}
            ListHeaderComponent={
              <>
                {lists.friends.length > 0 ? (
                  <View style={styles.quickActions}>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: palette.text }]}
                      onPress={() => navigation.navigate('ShareToDo')}
                      accessibilityRole="button"
                      accessibilityLabel={COPY.share.screenTitle}>
                      <ShareIcon color={palette.bg} size={18} />
                      <Text style={[styles.actionLabel, { color: palette.bg }]}>{COPY.socialHub.brushToDoAction}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: palette.surface2 }]}
                      onPress={() => navigation.navigate('CreateChallenge')}
                      accessibilityRole="button"
                      accessibilityLabel={COPY.socialHub.challengeAction}>
                      <TrophyIcon color={palette.text} size={18} />
                      <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.socialHub.challengeAction}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {lists.tasks.length > 0 ? (
                  <>
                    <SectionTitle title={COPY.socialHub.sectionSharedTasks} />
                    <View style={styles.cards}>
                      {lists.tasks.map(request => (
                        <TouchableOpacity
                          key={request.id}
                          style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}
                          onPress={() => navigation.navigate('SharedTaskInbox')}
                          accessibilityRole="button"
                          accessibilityLabel={`${COPY.socialHub.sharedTaskA11y(`@${request.username}`)}, ${request.task.title}`}>
                          <Avatar photoURL={request.photoURL} displayName={request.username} size={32} />
                          <View style={styles.cardText}>
                            <Text style={[styles.line, { color: palette.text }]} numberOfLines={1}>
                              <Text style={styles.strong}>@{request.username}</Text>
                              {' '}{COPY.share.activityFeedSuffix}
                            </Text>
                            <Text style={[styles.small, { color: palette.muted }]} numberOfLines={1}>{request.task.title}</Text>
                          </View>
                          <Text style={[styles.small, styles.time, { color: palette.muted }]}>
                            {relativeTime(request.createdAt)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                ) : null}

                {lists.challenges.length > 0 ? (
                  <>
                    <SectionTitle title={COPY.challenges.section} />
                    <View style={styles.cards}>
                      {lists.challenges.map(challenge => (
                        <ChallengeRow
                          key={challenge.id}
                          title={challengeTitle(challenge)}
                          line={challengeState(challenge, uid) ?? countsLine(challenge, uid)}
                          onPress={() => navigation.navigate('ChallengeDetail', { challengeId: challenge.id })}
                        />
                      ))}
                    </View>
                  </>
                ) : null}

                <SectionTitle title={COPY.friends.section} />
              </>
            }
            ListFooterComponent={lists.blocked.length > 0 ? (
              <>
                <SectionTitle title={COPY.friends.blockedSection} />
                {lists.blocked.map(person => (
                  <FriendRow key={person.uid} username={person.username} muted>
                    <RowAction
                      label={COPY.friends.unblock}
                      a11y={COPY.friends.unblockA11y(`@${person.username}`)}
                      busy={busyUid === person.uid}
                      onPress={() => unblock(person)}
                    />
                  </FriendRow>
                ))}
              </>
            ) : null}
          />
        )}
      </Search>
    </View>
  );
}

function ChallengeRow({ title, line, onPress }: { title: string; line: string; onPress: () => void }) {
  const { palette } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card, { backgroundColor: palette.surface, borderColor: palette.line }, pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}>
      <View style={[styles.tile, { backgroundColor: palette.surface2 }]}>
        <TrophyIcon color={palette.muted} size={20} />
      </View>
      <View style={styles.cardText}>
        <Text style={[styles.challenge, { color: palette.text }]}>{title}</Text>
        <Text style={[styles.counts, { color: palette.tabBack }]}>{line}</Text>
      </View>
    </Pressable>
  );
}

function SectionTitle({ title }: { title: string }) {
  const { palette } = useTheme();
  return <Text style={[styles.sectionTitle, { color: palette.muted }]} accessibilityRole="header">{title}</Text>;
}

// ─── Search ───────────────────────────────────────────────────────────────────

/** The bar, and the results in place of `children` once there is something to look for. */
function Search({ open, onClose, onOpenProfile, children }: {
  open: boolean; onClose: () => void; onOpenProfile: (username: string) => void; children: React.ReactNode;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [text,    setText]    = useState('');
  const [people,  setPeople]  = useState<(Person & { relation: Relation })[] | null>(null);
  const [message, setMessage] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [visit,   setVisit]   = useState(0);
  const latest = useRef(0);

  const query = text.trim().replace(/^@/, '').toLowerCase();

  useEffect(() => { if (!open) { setText(''); } }, [open]);

  // Only while this screen is in front: a profile opened from here has its own Back.
  useFocusEffect(useCallback(() => {
    if (!open) { return; }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [open, onClose]));

  // A profile can end a friendship or block someone, so a return looks again.
  useFocusEffect(useCallback(() => { setVisit(n => n + 1); }, []));

  useEffect(() => {
    const mine = ++latest.current;
    const isLatest = () => latest.current === mine;
    setPeople(null);
    setMessage('');
    if (query.length < SEARCH_MIN) { return; }
    const timer = setTimeout(() => {
      searchPeople(query, wait => { if (isLatest()) { setMessage(wait); } })
        .then(found => {
          if (!isLatest()) { return; }
          setPeople(found);
          setMessage(found.length === 0 ? COPY.friends.nobody(`@${query}`) : '');
        })
        .catch(err => {
          reportHandledError('[SocialHubScreen] search failed', err);
          if (isLatest()) { setPeople([]); setMessage(friendsErrorMessage(err, COPY.friends.searchFailed)); }
        });
    }, SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [query, visit]);

  // Nothing found after the screen is left.
  useEffect(() => () => { latest.current += 1; }, []);

  /** Adding someone who already invited the user is a yes, and the other way round. */
  const act = async (person: Person & { relation: Relation }) => {
    setBusyUid(person.uid);
    try {
      const { relation } = person.relation === 'invitedYou'
        ? await answerInvite(person.uid, true, toast)
        : await invite(person.uid, toast);
      setPeople(prev => prev?.map(p => (p.uid === person.uid ? { ...p, relation } : p)) ?? prev);
    } catch (err) {
      reportHandledError('[SocialHubScreen] adding failed', err);
      toast(friendsErrorMessage(err));
    } finally {
      setBusyUid(null);
    }
  };

  const looking = open && query.length >= SEARCH_MIN;
  return (
    <>
      {open ? (
        <TextInput
          style={[styles.search, { color: palette.text, backgroundColor: palette.surface, borderColor: palette.line }]}
          placeholder={COPY.friends.searchPlaceholder}
          placeholderTextColor={palette.faint}
          accessibilityLabel={COPY.friends.searchPlaceholder}
          value={text}
          onChangeText={setText}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          maxLength={21}
        />
      ) : null}
      {open && !looking ? (
        <Text style={[styles.small, styles.hint, { color: palette.muted }]}>{COPY.friends.searchHint}</Text>
      ) : null}
      {looking ? (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
          keyboardShouldPersistTaps="handled">
          {!people && !message ? <ActivityIndicator style={styles.empty} color={palette.accent} /> : null}
          {message ? (
            <Text style={[styles.line, styles.empty, { color: palette.muted }]} accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
          {people?.map(person => (
            <FriendRow
              key={person.uid}
              username={person.username}
              photoURL={person.photoURL}
              onPress={() => onOpenProfile(person.username)}>
              {person.relation === 'friend' ? <RowStatus label={COPY.friends.isFriend} />
                : person.relation === 'invited' ? <RowStatus label={COPY.friends.invited} />
                  : (
                    <RowAction
                      filled
                      label={person.relation === 'invitedYou' ? COPY.friends.accept : COPY.friends.add}
                      a11y={person.relation === 'invitedYou'
                        ? COPY.friends.acceptInviteA11y(`@${person.username}`)
                        : COPY.friends.addPersonA11y(`@${person.username}`)}
                      busy={busyUid === person.uid}
                      onPress={() => act(person)}
                    />
                  )}
            </FriendRow>
          ))}
        </ScrollView>
      ) : children}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.page, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // Both sides as wide, so the title stays in the middle.
  side:    { width: 88, flexDirection: 'row' },
  sideEnd: { justifyContent: 'flex-end' },
  navBtn:  { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title:   { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },

  search: {
    marginHorizontal: spacing.page, marginTop: 12, height: 44, paddingHorizontal: 14, paddingVertical: 0,
    borderWidth: 1, borderRadius: radii.ctaBtn, fontSize: 15, fontFamily: 'Geist-Regular',
  },
  hint: { marginHorizontal: spacing.page, marginTop: 8 },

  center: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.page, gap: 16,
  },
  centered: { textAlign: 'center' },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: radii.ctaBtn },

  content:      { paddingHorizontal: spacing.page, paddingTop: 16 },
  quickActions: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 52, borderRadius: radii.ctaBtn,
  },
  actionLabel:  { fontSize: 14, fontWeight: '500', fontFamily: 'Geist-Medium' },
  sectionTitle: { fontSize: 13, fontWeight: '600', fontFamily: 'Geist-SemiBold', marginTop: 16, marginBottom: 6 },

  cards: { gap: 8 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radii.card, borderWidth: 1,
  },
  cardText: { flex: 1, gap: 2 },
  tile:      { width: 36, height: 36, borderRadius: radii.listIcon, alignItems: 'center', justifyContent: 'center' },
  challenge: { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium', fontVariant: ['tabular-nums'] },
  counts:    { fontSize: 13, fontFamily: 'Geist-Regular', lineHeight: 18, fontVariant: ['tabular-nums'] },
  pressed:   { opacity: 0.7 },
  line:     { fontSize: 14, fontFamily: 'Geist-Regular', lineHeight: 20 },
  strong:   { fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  small:    { fontSize: 12, fontFamily: 'Geist-Regular' },
  time:     { fontVariant: ['tabular-nums'] },
  empty:    { paddingVertical: 10 },
});
