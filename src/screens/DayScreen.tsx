/**
 * DayScreen — KAN-415
 *
 * The day opened from Today's section: the card with its lines, a field to
 * add one more, and the way to end it ("That's the day"). The place and the
 * date of a live day are not offered for change (epic rulings).
 *
 * Brushing here ends the day when it was the last open line, as on Today.
 * Today re-reads the day when it is shown again (every write here marks the
 * task list dirty).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
import { ChevronLeftIcon, PlusIcon } from '../components/AppIcon';
import DayCard from '../components/day/DayCard';
import DayLine from '../components/day/DayLine';
import { dayLiveCaption } from '../components/day/DaySection';
import { placeTypeLabel } from '../components/day/placeTypeLabel';
import { dayState, lastLineBrushed, orderDayLines } from '../services/dayLive';
import { addOutingLine, endOuting, getOuting, getOutingTasks } from '../services/firestore/outings';
import { setTaskDone } from '../services/firestore/tasks';
import { markTasksDirty } from '../services/taskMutationSignal';
import { resolveLine } from '../hooks/useGoOut';
import type { Outing, Task } from '../types';
import type { RootStackParamList } from '../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Day'>;

export default function DayScreen() {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { outingId } = useRoute<RouteProp<RootStackParamList, 'Day'>>().params;
  const uid = getAuth().currentUser?.uid ?? '';

  const [day, setDay] = useState<Outing | null>(null);
  const [lines, setLines] = useState<Task[]>([]);
  const [draft, setDraft] = useState('');
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    if (!uid) { return; }
    Promise.all([getOuting(uid, outingId), getOutingTasks(uid, outingId)])
      .then(([outing, its]) => { setDay(outing); setLines(its); })
      .catch(err => console.warn('[DayScreen] load failed', err));
  }, [uid, outingId]);

  const live = day != null && dayState(day, todayISO()) === 'live';

  const end = useCallback(async (openIds: string[]) => {
    if (!day || ending) { return; }
    setEnding(true);
    try {
      await endOuting(uid, day.id, openIds);
      markTasksDirty();
      navigation.goBack();
    } catch (err) {
      console.warn('[DayScreen] end failed', err);
      setEnding(false);
    }
  }, [day, ending, navigation, uid]);

  const toggle = useCallback(async (taskId: string, done: boolean) => {
    const next = lines.map(line => (
      line.id === taskId ? { ...line, done, completedAt: done ? Timestamp.now() : undefined } : line
    ));
    setLines(next);
    try {
      await setTaskDone(uid, taskId, done);
      if (done && lastLineBrushed(next)) { await end([]); }
    } catch (err) {
      console.warn('[DayScreen] brush failed', err);
      setLines(lines);
    }
  }, [end, lines, uid]);

  const addLine = useCallback(async () => {
    const title = draft.trim();
    if (!title || !day) { return; }
    setDraft('');
    const kind = await resolveLine(title);
    const line = { title, category: 'personal' as const, ...kind };
    try {
      const id = await addOutingLine(uid, day.id, line);
      setLines(prev => [...prev, { ...line, id, done: false, outingId: day.id, createdAt: Timestamp.now() } as Task]);
    } catch (err) {
      console.warn('[DayScreen] add failed', err);
      setDraft(title);
    }
  }, [day, draft, uid]);

  const shown = orderDayLines(live ? lines : lines.filter(line => line.done));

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
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {day ? (
          <DayCard state="live" date={day.date} place={day.destination} caption={dayLiveCaption(day.window)}>
            {shown.map(line => (
              <DayLine
                key={line.id}
                title={line.title}
                sub={line.poi ? placeTypeLabel(line.poi) : undefined}
                brushed={line.done}
                onToggle={live ? () => { void toggle(line.id, !line.done); } : undefined}
              />
            ))}
            {live ? (
              <View style={[styles.addRow, { borderTopColor: palette.dayPaperLine }]}>
                <TextInput
                  testID="day-add-line"
                  value={draft}
                  onChangeText={setDraft}
                  onSubmitEditing={() => { void addLine(); }}
                  returnKeyType="done"
                  placeholder={COPY.dayLive.addLinePlaceholder}
                  placeholderTextColor={palette.muted}
                  style={[styles.lineInput, { color: palette.text }]}
                />
                <Pressable
                  testID="day-add-line-button"
                  onPress={() => { void addLine(); }}
                  hitSlop={11}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.dayLive.addLineA11y}>
                  <PlusIcon color={palette.text} size={20} />
                </Pressable>
              </View>
            ) : null}
          </DayCard>
        ) : null}

        {live ? (
          <Pressable
            testID="day-end"
            onPress={() => { void end(lines.filter(line => !line.done).map(line => line.id)); }}
            accessibilityRole="button"
            style={[styles.end, { borderColor: palette.line }]}>
            <Text style={[styles.endLabel, { color: palette.text }]}>{COPY.dayLive.end}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.page, paddingBottom: 12 },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.page, paddingTop: 8, gap: 16 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, minHeight: 44 },
  lineInput: { flex: 1, fontSize: 14.5, fontFamily: fonts.families.regular, paddingVertical: 10 },
  end: { height: 52, borderWidth: 1, borderRadius: radius.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  endLabel: { fontSize: 16, fontFamily: fonts.families.medium },
});
