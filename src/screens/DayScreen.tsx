/**
 * DayScreen — KAN-415
 *
 * The day opened from Today's section: the card with its lines, a field to
 * add one more, and the way to end it ("That's the day"). The place and the
 * date of a live day are not offered for change (epic rulings).
 *
 * Brushing goes through the same path as Today (brushTask), and ends the day
 * when it was the last open line — once every brush here is saved. Today
 * re-reads the day when it is shown again (every write marks the list dirty).
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { Timestamp } from '@react-native-firebase/firestore';
import { useTheme } from '../theme';
import { fonts, radius, spacing } from '../theme/tokens';
import { COPY } from '../constants/copy';
import { getScreenKeyboardAvoidingBehavior } from '../utils/keyboardAvoiding';
import { todayISO } from '../utils/date';
import { ChevronLeftIcon } from '../components/AppIcon';
import DateBlock from '../components/day/DateBlock';
import DayLine from '../components/day/DayLine';
import KindChips from '../components/day/KindChips';
import { dayLiveCaption } from '../components/day/DaySection';
import { placeTypeLabel } from '../components/day/placeTypeLabel';
import { dayState, lastLineBrushed, orderDayLines } from '../services/dayLive';
import { addOutingLine, endOuting, getOuting, getOutingTasks } from '../services/firestore/outings';
import { brushTask } from '../services/brushTask';
import { isKeepsake, writeDayMemory } from '../services/dayMemory';
import { markTasksDirty } from '../services/taskMutationSignal';
import { useNewTaskSheetStore } from '../store/newTaskSheetStore';
import type { Outing, Task } from '../types';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { reportHandledError } from '../services/crashlytics';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Day'>;

export default function DayScreen() {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { outingId } = useRoute<RouteProp<RootStackParamList, 'Day'>>().params;
  const uid = getAuth().currentUser?.uid ?? '';

  const [day, setDay] = useState<Outing | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [lines, setLines] = useState<Task[]>([]);
  // KAN-416: keepsakes are not lines: shown quiet, below them, never brushed.
  const [keepsakes, setKeepsakes] = useState<Task[]>([]);
  const linesRef = useRef<Task[]>([]);
  linesRef.current = lines;
  const [ending, setEnding] = useState(false);
  const endingRef = useRef(false);
  const pending = useRef(new Set<string>());

  const load = useCallback(() => {
    if (!uid) { return; }
    setLoadFailed(false);
    Promise.all([getOuting(uid, outingId), getOutingTasks(uid, outingId)])
      .then(([outing, its]) => {
        setDay(outing);
        setLines(its.filter(task => !isKeepsake(task)));
        setKeepsakes(its.filter(isKeepsake));
      })
      .catch(err => {
        reportHandledError('[DayScreen] load failed', err);
        setLoadFailed(true);
      });
  }, [uid, outingId]);

  useEffect(() => { load(); }, [load]);

  const today = todayISO();
  const live = day != null && dayState(day, today) === 'live';

  const end = useCallback(async () => {
    if (!day || endingRef.current) { return; }
    endingRef.current = true;
    setEnding(true);
    try {
      // Reads the open lines itself and sends them back to the list.
      // KAN-581: resolves once the end is on the phone; the screen goes back
      // without waiting for the server. A refused end is undone on the phone,
      // and Today shows the day live again on its next read.
      await endOuting(uid, day.id);
      markTasksDirty();
      navigation.goBack();
    } catch (err) {
      reportHandledError('[DayScreen] end failed', err);
      endingRef.current = false;
      setEnding(false);
    }
  }, [day, navigation, uid]);

  const toggle = useCallback(async (taskId: string, done: boolean) => {
    const before = linesRef.current.find(line => line.id === taskId);
    if (!before || isKeepsake(before)) { return; }
    Vibration.vibrate(Platform.OS === 'android' ? 18 : 1);
    setLines(prev => prev.map(line => (
      line.id === taskId ? { ...line, done, completedAt: done ? Timestamp.now() : undefined } : line
    )));
    // Put back only this line; others may have saved meanwhile.
    const putBack = () => setLines(prev => prev.map(line => (
      line.id === taskId ? { ...line, done: before.done, completedAt: before.completedAt } : line
    )));
    pending.current.add(taskId);
    try {
      // KAN-580: resolves once the brush is on the phone, offline included.
      const { synced } = await brushTask(uid, taskId, done, { task: before });
      synced.catch(err => {
        reportHandledError('[DayScreen] brush refused by the server', err);
        putBack();
      });
    } catch (err) {
      reportHandledError('[DayScreen] brush failed', err);
      pending.current.delete(taskId);
      putBack();
      return;
    }
    pending.current.delete(taskId);
    markTasksDirty();
    const now = linesRef.current.map(line => (line.id === taskId ? { ...line, done } : line));
    if (done && pending.current.size === 0 && lastLineBrushed(now)) { await end(); }
  }, [end, uid]);

  // A line is a kind of place chosen from the chips: never typed, so never without a `poi`.
  const addLine = useCallback(async (kind: string) => {
    if (!day || endingRef.current) { return; }
    const label = placeTypeLabel(kind);
    const line = { title: label.charAt(0).toUpperCase() + label.slice(1), category: 'personal' as const, poi: kind };
    // KAN-581: shown at once; taken away if the server refuses it.
    const { id, saved } = addOutingLine(uid, day.id, line);
    // Reported where it is written (outings.ts).
    saved.catch(() => setLines(prev => prev.filter(l => l.id !== id)));
    setLines(prev => [...prev, { ...line, id, done: false, outingId: day.id, createdAt: Timestamp.now() } as Task]);
  }, [day, uid]);

  const shown = orderDayLines(live ? lines : lines.filter(line => line.done));

  const header = day ? (
    <View style={[styles.cardTop, { backgroundColor: palette.dayPaper, borderColor: palette.dayPaperLine }]}>
      <View style={styles.head}>
        <DateBlock date={day.date} />
        <View style={styles.headText}>
          <Text style={[styles.place, { color: palette.text }]} numberOfLines={1}>{day.destination}</Text>
          <Text style={[styles.caption, { color: palette.muted }]} numberOfLines={1}>{live ? dayLiveCaption(day, today) : writeDayMemory(day, lines, day.nearPlaces ?? []).caption}</Text>
        </View>
      </View>
    </View>
  ) : loadFailed ? (
    <View style={styles.failed}>
      <Text style={[styles.failedText, { color: palette.muted }]} accessibilityRole="alert">{COPY.dayLive.loadFailed}</Text>
      <Pressable
        testID="day-retry"
        onPress={load}
        style={[styles.retry, { borderColor: palette.line }]}
        accessibilityRole="button">
        <Text style={[styles.retryLabel, { color: palette.text }]}>{COPY.today.retry}</Text>
      </Pressable>
    </View>
  ) : null;

  const footer = day ? (
    <>
      <View style={[styles.cardBottom, { backgroundColor: palette.dayPaper, borderColor: palette.dayPaperLine }]}>
        {keepsakes.map(keepsake => (
          <View key={keepsake.id} testID={`keepsake-${keepsake.id}`} style={[styles.keepsake, { borderTopColor: palette.dayPaperLine }]}>
            <Text style={[styles.keepsakeTitle, { color: palette.muted }]}>{keepsake.title}</Text>
          </View>
        ))}
        {live ? (
          <View style={[styles.addKinds, { borderTopColor: palette.dayPaperLine }]}>
            <Text style={[styles.addQuestion, { color: palette.text }]}>{COPY.dayLive.addLineQuestion}</Text>
            <KindChips
              idPrefix="day-add-kind"
              frozen={ending}
              selected={lines.flatMap(line => (line.poi ? [line.poi] : []))}
              locked={lines.flatMap(line => (line.poi ? [line.poi] : []))}
              onToggle={kind => { void addLine(kind); }}
            />
          </View>
        ) : null}
      </View>
      {live ? (
        <Pressable
          testID="day-end"
          onPress={() => { void end(); }}
          accessibilityRole="button"
          style={[styles.end, { borderColor: palette.line }]}>
          <Text style={[styles.endLabel, { color: palette.text }]}>{COPY.dayLive.end}</Text>
        </Pressable>
      ) : null}
      {/* KAN-532: a day nobody set up says once that it can be set up first. */}
      {day.unplanned ? (
        <>
          <Text testID="day-unplanned-next" style={[styles.unplannedNext, { color: palette.muted }]}>{COPY.goOut.unplannedNext}</Text>
          <Pressable
            testID="day-show-me-how"
            onPress={() => {
              navigation.goBack();
              useNewTaskSheetStore.getState().open({ tab: 'goOut' });
            }}
            accessibilityRole="button"
            style={[styles.end, { borderColor: palette.line }]}>
            <Text style={[styles.endLabel, { color: palette.text }]}>{COPY.goOut.unplannedShowMe}</Text>
          </Pressable>
        </>
      ) : null}
    </>
  ) : null;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.bg }]}
      behavior={getScreenKeyboardAvoidingBehavior()}>
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Pressable
          style={styles.navBtn}
          onPress={() => navigation.goBack()}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={COPY.dayLive.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
      </View>
      {/* The card is drawn in three parts around a virtualized list: its top
          (head row), the lines, and its bottom (the add field). */}
      <FlatList
        data={day ? shown : []}
        keyExtractor={line => line.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        renderItem={({ item: line }) => (
          <View style={[styles.cardMiddle, { backgroundColor: palette.dayPaper, borderColor: palette.dayPaperLine }]}>
            <DayLine
              title={line.title}
              sub={line.poi ? placeTypeLabel(line.poi) : undefined}
              brushed={line.done}
              onToggle={live ? () => { void toggle(line.id, !line.done); } : undefined}
            />
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const CARD_PAD = 16;

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.page, paddingBottom: 12 },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.page, paddingTop: 8 },
  // DayCard's paper and border, split so the lines between can be a list.
  cardTop: {
    borderWidth: 1, borderBottomWidth: 0,
    borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card,
    paddingTop: 14, paddingHorizontal: CARD_PAD,
  },
  cardMiddle: { borderLeftWidth: 1, borderRightWidth: 1, paddingHorizontal: CARD_PAD },
  cardBottom: {
    borderWidth: 1, borderTopWidth: 0,
    borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card,
    paddingHorizontal: CARD_PAD, paddingBottom: 6, minHeight: 8,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 10 },
  headText: { flex: 1 },
  place: { fontSize: 16, lineHeight: 19, fontFamily: fonts.families.semibold },
  caption: { fontSize: 12.5, lineHeight: 17, fontFamily: fonts.families.regular },
  keepsake: { borderTopWidth: 1, paddingVertical: 9 },
  keepsakeTitle: { fontSize: 14.5, lineHeight: 20, fontFamily: fonts.families.regular },
  addKinds: { borderTopWidth: 1, paddingVertical: 12, gap: 12 },
  addQuestion: { fontSize: 14.5, fontFamily: fonts.families.medium },
  end: {
    marginTop: 16, height: 52, borderWidth: 1, borderRadius: radius.ctaBtn,
    alignItems: 'center', justifyContent: 'center',
  },
  endLabel: { fontSize: 16, fontFamily: fonts.families.medium },
  unplannedNext: { marginTop: 18, fontSize: 14.5, lineHeight: 20, fontFamily: fonts.families.regular },
  failed: { paddingTop: 24, gap: 12, alignItems: 'flex-start' },
  failedText: { fontSize: 14.5, fontFamily: fonts.families.regular },
  retry: { minHeight: 44, paddingHorizontal: 16, borderWidth: 1, borderRadius: radius.ctaBtn, justifyContent: 'center' },
  retryLabel: { fontSize: 14.5, fontFamily: fonts.families.medium },
});
