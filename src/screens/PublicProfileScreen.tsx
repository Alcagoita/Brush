/**
 * PublicProfileScreen — KAN-97 / KAN-105 / KAN-650
 *
 * Someone else, from the Friends screen, Notifications or a
 * `brushaway.app/u/{username}` link. Anyone sees the picture and the @username;
 * points and achievements are for friends. Never the name.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import { COPY } from '../constants/copy';
import { spacing, radius as radii } from '../theme/tokens';
import { ChevronLeftIcon } from '../components/AppIcon';
import Avatar from '../components/Avatar';
import AchievementTile, {
  buildAchievementCatalogue,
  achievementsGridStyle,
} from '../components/AchievementTile';
import {
  answerInvite, blockPerson, friendsErrorMessage, getProfile, invite, isNobody, removeFriend, reportPerson,
} from '../services/friends';
import { showDialog } from '../services/dialog';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { FriendProfile, Relation } from '../types';
import { reportHandledError } from '../services/crashlytics';
import { useToastStore } from '../store/toastStore';

type Nav   = NativeStackNavigationProp<RootStackParamList, 'PublicProfile'>;
type Route = RouteProp<RootStackParamList, 'PublicProfile'>;

const toast = (message: string) => useToastStore.getState().showToast(message);

function earnedOn(ms: number | null | undefined): string {
  return ms ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

export default function PublicProfileScreen() {
  const { palette } = useTheme();
  const navigation  = useNavigation<Nav>();
  const { username } = useRoute<Route>().params;
  const insets      = useSafeAreaInsets();
  const handle      = `@${username}`;

  const [person,  setPerson]  = useState<FriendProfile | null>(null);
  const [message, setMessage] = useState('');
  const [busy,    setBusy]    = useState(false);

  const load = useCallback(async (isCurrent: () => boolean = () => true, onFail: (text: string) => void = setMessage) => {
    try {
      const found = await getProfile({ username }, wait => { if (isCurrent()) { setMessage(wait); } });
      if (isCurrent()) { setPerson(found); setMessage(''); }
    } catch (err) {
      const nobody = isNobody(err);
      if (!nobody) { reportHandledError('[PublicProfileScreen] profile failed', err); }
      if (isCurrent()) { onFail(nobody ? COPY.friends.nobody(handle) : friendsErrorMessage(err)); }
    }
  }, [username, handle]);

  useEffect(() => {
    let current = true;
    setPerson(null);
    setMessage('');
    void load(() => current);
    return () => { current = false; };
  }, [load]);

  /** Runs one change; `after` only when it went through. */
  const run = async (change: () => Promise<unknown>, after: () => void | Promise<void>) => {
    if (busy) { return; }
    setBusy(true);
    try {
      await change();
      await after();
    } catch (err) {
      reportHandledError('[PublicProfileScreen] change failed', err);
      toast(friendsErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  /** The new relation shows at once; what else the profile holds is read again. */
  const relate = (change: () => Promise<{ relation: Relation }>) => run(async () => {
    const { relation } = await change();
    setPerson(now => now && { ...now, relation });
  }, () => load(undefined, toast));

  const ask = (title: string, body: string, verb: string, onYes: () => void) => showDialog({
    title, body, actions: [{ label: verb, kind: 'primary', onPress: onYes }, { label: COPY.friends.cancel }],
  });

  const confirmRemove = (uid: string) => ask(
    COPY.friends.removeTitle(handle), COPY.friends.removeBody, COPY.friends.removeConfirm,
    () => run(() => removeFriend(uid, toast), () => navigation.goBack()),
  );
  const confirmBlock = (uid: string) => ask(
    COPY.friends.blockTitle(handle), COPY.friends.blockBody, COPY.friends.block,
    () => run(() => blockPerson(uid, toast), () => navigation.goBack()),
  );
  const chooseReport = (uid: string) => {
    const send = (what: 'picture' | 'username') => () =>
      void run(() => reportPerson(uid, what, toast), () => toast(COPY.friends.reportThanks));
    showDialog({
      title: COPY.friends.reportTitle, body: '',
      actions: [
        { label: COPY.friends.reportPicture, onPress: send('picture') },
        { label: COPY.friends.reportUsername, onPress: send('username') },
        { label: COPY.friends.cancel },
      ],
    });
  };

  const catalogue = buildAchievementCatalogue();
  const earned = new Map(person?.achievements?.map(a => [a.type, a.earnedAt]));
  const isFriend = person?.relation === 'friend';

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]}>
      <View style={[styles.topBar, { borderBottomColor: palette.line }]}>
        <Pressable
          style={styles.navBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={COPY.publicProfile.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: palette.text }]}>{handle}</Text>
        <View style={styles.navBtn} />
      </View>

      {!person ? (
        <View style={styles.center}>
          {message
            ? <Text style={[styles.notFoundText, { color: palette.muted }]}>{message}</Text>
            : <ActivityIndicator size="large" color={palette.accent} />}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
            <Avatar
              photoURL={person.photoURL}
              displayName={person.username}
              size={72}
              accessibilityLabel={COPY.friends.pictureA11y(handle)}
            />
            <Text style={[styles.displayName, { color: palette.text }]}>@{person.username}</Text>
            {person.relation === 'none' ? (
              <CardButton
                label={COPY.friends.add} a11y={COPY.friends.addPersonA11y(handle)} filled busy={busy} style={styles.addBtn}
                onPress={() => relate(() => invite(person.uid, toast))}
              />
            ) : person.relation === 'invitedYou' ? (
              <View style={styles.answers}>
                <CardButton
                  label={COPY.friends.accept} a11y={COPY.friends.acceptInviteA11y(handle)} filled busy={busy}
                  onPress={() => relate(() => answerInvite(person.uid, true, toast))}
                />
                <CardButton
                  label={COPY.friends.decline} a11y={COPY.friends.declineInviteA11y(handle)} busy={busy}
                  onPress={() => relate(() => answerInvite(person.uid, false, toast))}
                />
              </View>
            ) : person.relation !== 'self' ? (
              <Text style={[styles.relation, { color: palette.tabBack }]}>
                {isFriend ? COPY.friends.isFriend : COPY.friends.invited}
              </Text>
            ) : null}
          </View>

          {person.achievements ? (
            <>
              <View style={[styles.statsCard, { backgroundColor: palette.surface2 }]}>
                <View style={styles.statItem}>
                  <Text style={[styles.statNum, { color: palette.text }]}>{person.totalPoints ?? 0}</Text>
                  <Text style={[styles.statLabel, { color: palette.muted }]}>{COPY.publicProfile.points}</Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: palette.line }]} />
                <View style={styles.statItem}>
                  <Text style={[styles.statNum, { color: palette.text }]}>
                    {catalogue.filter(def => earned.has(def.type)).length}
                  </Text>
                  <Text style={[styles.statLabel, { color: palette.muted }]}>{COPY.achievements.screenTitle}</Text>
                </View>
              </View>

              {isFriend ? (
                <Pressable
                  style={({ pressed }) => [
                    styles.compareBtn,
                    { backgroundColor: palette.surface2, borderColor: palette.line },
                    pressed && styles.pressed,
                  ]}
                  onPress={() => navigation.navigate('CompareAchievements', { friendUid: person.uid, friendUsername: person.username })}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.publicProfile.compareAchievementsA11y(handle)}>
                  <Text style={[styles.compareBtnLabel, { color: palette.text }]}>
                    {COPY.publicProfile.compareAchievements}
                  </Text>
                </Pressable>
              ) : null}

              <Text style={[styles.sectionHeading, { color: palette.text }]}>{COPY.achievements.screenTitle}</Text>
              <View style={achievementsGridStyle}>
                {catalogue.map(def => (
                  <AchievementTile
                    key={def.type}
                    def={def}
                    earned={earned.has(def.type)}
                    earnedAt={earnedOn(earned.get(def.type))}
                    palette={palette}
                  />
                ))}
              </View>
            </>
          ) : null}

          {person.relation !== 'self' ? (
            <View style={styles.quiet}>
              {isFriend ? <QuietAction label={COPY.friends.remove} onPress={() => confirmRemove(person.uid)} /> : null}
              <QuietAction label={COPY.friends.block} onPress={() => confirmBlock(person.uid)} />
              <QuietAction label={COPY.friends.report} onPress={() => chooseReport(person.uid)} />
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function CardButton({ label, a11y, onPress, busy, filled = false, style }: {
  label: string; a11y: string; onPress: () => void; busy: boolean; filled?: boolean; style?: object;
}) {
  const { palette } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.answerBtn, style,
        filled ? { backgroundColor: palette.text } : [styles.bordered, { borderColor: palette.line }],
        (pressed || busy) && styles.pressed,
      ]}
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ busy }}
      accessibilityLabel={a11y}>
      <Text style={[styles.btnLabel, { color: filled ? palette.bg : palette.text }]}>{label}</Text>
    </Pressable>
  );
}

function QuietAction({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button">
      <Text style={[styles.quietLabel, { color: palette.tabBack }]}>{label}</Text>
    </Pressable>
  );
}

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
  navBtn: {
    width:          44,
    height:         44,
    alignItems:     'center',
    justifyContent: 'center',
  },
  title: {
    fontSize:   17,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
  },

  center: {
    flex:              1,
    alignItems:        'center',
    justifyContent:    'center',
    paddingHorizontal: spacing.page,
  },
  notFoundText: {
    fontSize:   15,
    fontFamily: 'Geist-Regular',
    textAlign:  'center',
  },

  scroll: {
    paddingHorizontal: spacing.page,
    paddingTop:        20,
    gap:               12,
  },

  // ── Profile card ──
  card: {
    borderRadius: radii.card,
    borderWidth:  1,
    padding:      24,
    alignItems:   'center',
    gap:          12,
  },
  displayName: {
    fontSize:   20,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
    marginTop:  4,
  },
  answers:    { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  answerBtn:  { flex: 1, height: 44, borderRadius: radii.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  addBtn:     { flex: 0, paddingHorizontal: 36, alignSelf: 'center' },
  bordered:   { borderWidth: 1 },
  btnLabel:   { fontSize: 15, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  relation:   { fontSize: 13, fontFamily: 'Geist-Regular' },
  pressed:    { opacity: 0.7 },

  // ── Quiet actions ──
  quiet:      { marginTop: 12, alignItems: 'flex-start' },
  quietBtn:   { minHeight: 44, justifyContent: 'center' },
  quietLabel: { fontSize: 14, fontFamily: 'Geist-Regular' },

  // ── Stats row ──
  statsCard: {
    borderRadius:  radii.card,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems:    'center',
  },
  statItem: {
    flex:       1,
    alignItems: 'center',
    gap:         2,
  },
  statNum: {
    fontSize:    22,
    fontWeight:  '600',
    fontFamily:  'Geist-SemiBold',
    fontVariant: ['tabular-nums'],
  },
  statLabel:   { fontSize: 12, fontFamily: 'Geist-Regular' },
  statDivider: { width: 1, height: 28 },

  // ── Compare button ──
  compareBtn: {
    height:        52,
    borderRadius:  radii.card,
    borderWidth:   1,
    alignItems:    'center',
    justifyContent:'center',
  },
  compareBtnLabel: {
    fontSize:   15,
    fontWeight: '500',
    fontFamily: 'Geist-Medium',
  },

  // ── Achievements section ──
  sectionHeading: {
    fontSize:     15,
    fontWeight:   '600',
    fontFamily:   'Geist-SemiBold',
    marginBottom: 4,
    marginTop:    4,
  },
});
