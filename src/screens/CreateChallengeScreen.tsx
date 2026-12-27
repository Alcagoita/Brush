/**
 * CreateChallengeScreen — KAN-102 / KAN-651. One screen: the kind, its number or
 * its day, and the friends. Send shows up once there is something to send.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { spacing, radius as radii } from '../theme/tokens';
import { CheckIcon, ChevronLeftIcon } from '../components/AppIcon';
import FriendRow from '../components/FriendRow';
import MiniCalendar from '../components/MiniCalendar';
import { friendsErrorMessage, getFriends } from '../services/friends';
import { MAX_GOAL, MAX_INVITED, MIN_GOAL, newChallengeId, notFriendIn, sendChallenge } from '../services/challenges';
import { logTap } from '../services/analytics';
import { reportHandledError } from '../services/crashlytics';
import { useToastStore } from '../store/toastStore';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Person } from '../types';
import { COPY } from '../constants/copy';
import { addLocalDays, todayISO } from '../utils/date';
import { getScreenKeyboardAvoidingBehavior } from '../utils/keyboardAvoiding';

type Nav  = NativeStackNavigationProp<RootStackParamList, 'CreateChallenge'>;
type Kind = 'goal' | 'time';

const GOAL_PRESETS = [5, 10, 15, 20];
/** Below this the whole list is quicker to read than to search. */
const SEARCH_ABOVE = 8;
/** The server takes a day that ends within a year. */
const MAX_DAYS_AHEAD = 364;

const toast = (message: string) => useToastStore.getState().showToast(message);

export default function CreateChallengeScreen() {
  const { palette } = useTheme();
  const navigation  = useNavigation<Nav>();
  const insets      = useSafeAreaInsets();
  const uid = getAuth().currentUser?.uid ?? '';

  const [kind,    setKind]    = useState<Kind | null>(null);
  const [preset,  setPreset]  = useState(GOAL_PRESETS[0]);
  const [typed,   setTyped]   = useState('');
  const [day,     setDay]     = useState(() => addLocalDays(todayISO(), 7) ?? todayISO());
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [failed,  setFailed]  = useState(false);
  const [search,  setSearch]  = useState('');
  const [picked,  setPicked]  = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error,   setError]   = useState('');

  useEffect(() => {
    if (!uid) { return; }
    getFriends(uid).then(setFriends).catch(err => {
      reportHandledError('[CreateChallengeScreen] friends failed', err);
      setFailed(true);
    });
  }, [uid]);

  const t = COPY.challenges;
  const isGroup   = picked.length > 1;
  // A group starts a day from now, and needs time to play after that.
  const firstDay  = (isGroup && addLocalDays(todayISO(), 2)) || todayISO();
  const lastDay   = addLocalDays(todayISO(), MAX_DAYS_AHEAD) ?? undefined;
  const until     = day < firstDay ? firstDay : day;
  const goalCount = typed ? parseInt(typed, 10) : preset;
  const goodGoal  = goalCount >= MIN_GOAL && goalCount <= MAX_GOAL;
  const ready     = picked.length > 0 && (kind === 'time' || (kind === 'goal' && goodGoal));

  // The same challenge sent again after a lost answer is still one challenge.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const id = useMemo(() => newChallengeId(), [kind, goalCount, until, picked]);

  const handleOf = (friendUid: string) => `@${friends?.find(f => f.uid === friendUid)?.username ?? ''}`;
  const query = search.trim().replace(/^@/, '').toLowerCase();
  const shown = friends?.filter(f => f.username.includes(query)) ?? [];

  const toggle = (friendUid: string) => {
    if (picked.includes(friendUid)) { setPicked(picked.filter(other => other !== friendUid)); return; }
    if (picked.length >= MAX_INVITED) { toast(t.tooMany(MAX_INVITED)); return; }
    setPicked([...picked, friendUid]);
  };

  const send = async () => {
    if (!kind) { return; }
    setSending(true);
    setError('');
    try {
      await sendChallenge(
        kind === 'goal' ? { id, uids: picked, type: kind, goalCount } : { id, uids: picked, type: kind, until }, toast,
      );
      logTap('challenge_create', { type: kind });
      // Friends lists it: that is how the user sees it was sent.
      navigation.goBack();
    } catch (err) {
      reportHandledError('[CreateChallengeScreen] send failed', err);
      const gone = notFriendIn(err);
      setError(gone ? t.notFriend(handleOf(gone)) : friendsErrorMessage(err));
      setSending(false);
    }
  };

  const kindRow = (value: Kind, name: string, line: string) => (
    <Pressable
      style={[styles.kind, { backgroundColor: palette.surface, borderColor: kind === value ? palette.text : palette.line }]}
      onPress={() => setKind(value)}
      accessibilityRole="radio"
      accessibilityState={{ checked: kind === value }}
      accessibilityLabel={`${name}. ${line}`}>
      <Text style={[styles.kindName, { color: palette.text }]}>{name}</Text>
      <Text style={[styles.small, { color: palette.tabBack }]}>{line}</Text>
    </Pressable>
  );
  const question = (text: string) => (
    <Text style={[styles.question, { color: palette.text }]} accessibilityRole="header">{text}</Text>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}
      behavior={getScreenKeyboardAvoidingBehavior()}>
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <Pressable
          style={styles.navBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={COPY.socialHub.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: palette.text }]}>{t.newTitle}</Text>
        <View style={styles.navBtn} />
      </View>

      <FlatList
        data={kind ? shown : []}
        extraData={picked}
        keyExtractor={friend => friend.uid}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={(
          <>
            <View style={styles.kinds} accessibilityRole="radiogroup">
              {kindRow('goal', t.goalKind, t.goalLine)}
              {kindRow('time', t.dayKind, t.dayLine)}
            </View>

            {kind === 'goal' ? (
              <>
                {question(t.howMany)}
                <View style={styles.chips}>
                  {GOAL_PRESETS.map(n => {
                    const on = !typed && preset === n;
                    return (
                      <Pressable
                        key={n}
                        style={[styles.chip, { backgroundColor: on ? palette.text : palette.surface2, borderColor: on ? palette.text : palette.line }]}
                        onPress={() => { setPreset(n); setTyped(''); }}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={t.countA11y(n)}>
                        <Text style={[styles.chipLabel, { color: on ? palette.bg : palette.text }]}>{n}</Text>
                      </Pressable>
                    );
                  })}
                  <TextInput
                    style={[styles.chip, styles.other, styles.chipLabel, {
                      color: palette.text, backgroundColor: palette.surface2, borderColor: typed ? palette.text : palette.line,
                    }]}
                    placeholder={t.otherNumber}
                    placeholderTextColor={palette.muted}
                    accessibilityLabel={t.otherNumberA11y}
                    keyboardType="number-pad"
                    maxLength={3}
                    value={typed}
                    onChangeText={text => setTyped(text.replace(/[^0-9]/g, ''))}
                  />
                </View>
                {goodGoal ? null : (
                  <Text style={[styles.small, styles.hint, { color: palette.tabBack }]} accessibilityLiveRegion="polite">
                    {t.goalRange(MIN_GOAL, MAX_GOAL)}
                  </Text>
                )}
              </>
            ) : null}

            {kind === 'time' ? (
              <>
                {question(t.whatDay)}
                <MiniCalendar value={until} minimumDate={firstDay} maximumDate={lastDay} onChange={setDay} />
              </>
            ) : null}

            {kind ? (
              <>
                {question(t.who)}
                {friends && friends.length > SEARCH_ABOVE ? (
                  <TextInput
                    style={[styles.search, { color: palette.text, backgroundColor: palette.surface, borderColor: palette.line }]}
                    placeholder={COPY.friendPicker.searchPlaceholder}
                    placeholderTextColor={palette.muted}
                    accessibilityLabel={COPY.friendPicker.searchA11y}
                    value={search}
                    onChangeText={setSearch}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                ) : null}
                {failed ? <Text style={[styles.line, { color: palette.muted }]}>{COPY.friends.loadError}</Text>
                  : !friends ? <ActivityIndicator color={palette.accent} accessibilityLabel={COPY.friendPicker.loadingA11y} />
                    : shown.length === 0 ? (
                      <Text style={[styles.line, { color: palette.muted }]}>
                        {friends.length === 0 ? COPY.friends.none : COPY.friendPicker.noMatches(search)}
                      </Text>
                    ) : null}
              </>
            ) : null}
          </>
        )}
        renderItem={({ item: friend }) => {
          const checked = picked.includes(friend.uid);
          return (
            <FriendRow
              username={friend.username}
              photoURL={friend.photoURL}
              picked={{ role: 'checkbox', checked }}
              onPress={() => toggle(friend.uid)}>
              <View style={[
                styles.checkbox,
                { borderColor: checked ? palette.text : palette.muted },
                checked && { backgroundColor: palette.text },
              ]}>
                {checked ? <CheckIcon color={palette.bg} size={14} /> : null}
              </View>
            </FriendRow>
          );
        }}
        ListFooterComponent={ready ? (
          <View style={styles.send}>
            <Text style={[styles.line, { color: palette.tabBack }]}>
              {isGroup ? t.groupStart(t.handles(picked.map(handleOf))) : t.oneStart(handleOf(picked[0]))}
            </Text>
            {error ? (
              <Text style={[styles.line, { color: palette.danger }]} accessibilityRole="alert">{error}</Text>
            ) : null}
            <Pressable
              style={({ pressed }) => [styles.sendBtn, { backgroundColor: palette.text }, (pressed || sending) && styles.pressed]}
              onPress={send}
              disabled={sending}
              accessibilityRole="button"
              accessibilityState={{ busy: sending }}
              accessibilityLabel={t.send}>
              {sending
                ? <ActivityIndicator size="small" color={palette.bg} />
                : <Text style={[styles.sendLabel, { color: palette.bg }]}>{t.send}</Text>}
            </Pressable>
          </View>
        ) : null}
      />
    </KeyboardAvoidingView>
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

  content:  { paddingHorizontal: spacing.page, paddingTop: 20 },
  question: { fontSize: 16, fontWeight: '600', fontFamily: 'Geist-SemiBold', marginTop: 24, marginBottom: 10 },
  line:     { fontSize: 14, fontFamily: 'Geist-Regular', lineHeight: 20 },
  small:    { fontSize: 13, fontFamily: 'Geist-Regular', lineHeight: 18 },
  hint:     { marginTop: 8, fontVariant: ['tabular-nums'] },
  pressed:  { opacity: 0.7 },

  kinds:    { gap: 8 },
  kind:     { borderWidth: 1, borderRadius: radii.card, padding: 14, gap: 4 },
  kindName: { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium' },

  chips:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip:      { minWidth: 52, height: 44, paddingHorizontal: 14, borderRadius: radii.chip, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chipLabel: { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium', fontVariant: ['tabular-nums'] },
  other:     { minWidth: 84, paddingVertical: 0, textAlign: 'center' },

  search: {
    height: 44, paddingHorizontal: 14, paddingVertical: 0, marginBottom: 6,
    borderWidth: 1, borderRadius: radii.ctaBtn, fontSize: 15, fontFamily: 'Geist-Regular',
  },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },

  send:      { marginTop: 24, gap: 12 },
  sendBtn:   { height: 52, borderRadius: radii.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  sendLabel: { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium' },
});
