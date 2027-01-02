/**
 * DoneTaskScreen — KAN-713
 *
 * A done task can't be changed. This says what it was: its name, its place, its
 * list, and the part of life, date and notes it had, if any. Only the paint on
 * the list can be taken off or put back; leaving decides (services/leaveList.ts).
 *
 * KAN-708: also a task that stays open for a walk, once something on it is
 * marked as seen. Leaving that one never ends it.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { categories, fonts, radius, spacing } from '../theme/tokens';
import { COPY } from '../constants/copy';
import { CakeIcon, CalendarIcon, ChevronLeftIcon, PoiIcon } from '../components/AppIcon';
import PaintedLine from '../components/PaintedLine';
import TitleBristles from '../components/TitleBristles';
import { placeTypeLabel } from '../components/day/placeTypeLabel';
import { useDeleteTask } from '../hooks/useDeleteTask';
import { useSeenLines } from '../hooks/useSeenLines';
import { tellTaskListChanged } from '../services/brushSignal';
import { reportHandledError } from '../services/crashlytics';
import { financialServiceKindDisplayLabel } from '../services/financialServiceKinds';
import { getCategories, setLinePainted } from '../services/firestore';
import { doneListChanged, leaveDoneList, paintTakenOff } from '../services/leaveList';
import { restaurantFoodTypeDisplayLabel } from '../services/restaurantFoodTypes';
import { onSharedTaskRead } from '../services/sharedTasks';
import { storeSubtypeDisplayLabel } from '../services/storeSubtypes';
import { listLines, listPlace, withTheirs, type Line } from '../services/taskList';
import { dayAndMonth } from '../utils/date';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Task } from '../types';

/** "Store · Shoes", "Gym · Solinca": the place, and what was asked of it. */
function placeWords(task: Task, language: 'en' | 'pt-PT'): string {
  const detail = task.poiBrand ?? task.poiNameQuery
    ?? (task.storeSubtype && task.storeSubtype !== 'any' ? storeSubtypeDisplayLabel(task.storeSubtype, language) : null)
    ?? (task.restaurantFoodType ? restaurantFoodTypeDisplayLabel(task.restaurantFoodType, language) : null)
    ?? (task.financialServiceKind ? financialServiceKindDisplayLabel(task.financialServiceKind, language) : null);
  return [placeTypeLabel(task.poi!), detail].filter(Boolean).join(' · ');
}

/** The part of life chosen for it, or null: none, or not read yet. */
function usePartOfLife(uid: string, id: string | undefined): { label: string; color: string } | null {
  const builtIn = categories[id as keyof typeof categories];
  const [custom, setCustom] = useState<{ label: string; color: string } | null>(null);
  useEffect(() => {
    if (!id || builtIn) { return; }
    getCategories(uid)
      .then(all => {
        const found = all.find(one => one.id === id);
        if (found) { setCustom({ label: found.name, color: found.color }); }
      })
      .catch(err => reportHandledError('[DoneTaskScreen] categories failed', err));
  }, [uid, id, builtIn]);
  return builtIn ?? custom;
}

export default function DoneTaskScreen() {
  const { palette, language } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'DoneTask'>>();
  const { task } = useRoute<RouteProp<RootStackParamList, 'DoneTask'>>().params;
  const uid = getAuth().currentUser?.uid ?? '';
  const partOfLife = usePartOfLife(uid, task.category);

  const [list, setList] = useState(task.list);
  const listRef = useRef(task.list);
  /** The list as this visit found it, with what a friend changed since. */
  const opened = useRef(task.list);
  const [titleSize, setTitleSize] = useState({ width: 0, height: 0 });
  const { deleting, askToDelete } = useDeleteTask(uid, task, navigation.goBack);

  const toggle = useCallback(({ id }: Line) => {
    const line = listRef.current?.[id];
    if (!line) { return; }
    const painted = !line.painted;
    const next = { ...listRef.current, [id]: { ...line, painted, paintedAt: Date.now() } };
    listRef.current = next;
    setList(next);
    Vibration.vibrate(Platform.OS === 'android' ? 18 : 1);
    setLinePainted(uid, task.id, id, painted);
    doneListChanged(uid, task.id, opened.current, next);
    tellTaskListChanged({ id: task.id, list: next });
  }, [uid, task]);

  // Every way out: the button, the phone's back, the swipe.
  useEffect(() => navigation.addListener('beforeRemove', () => {
    leaveDoneList(uid, task.id, opened.current, listRef.current)
      .catch(err => reportHandledError('[DoneTaskScreen] leaving failed', err));
  }), [navigation, uid, task]);

  // Changed, deleted, or waiting again, from somewhere else.
  useEffect(() => onSharedTaskRead((id, found) => {
    if (id !== task.id) { return; }
    if (!found || found.done !== task.done) { navigation.popToTop(); return; }
    setFriendSeen(found.friendSeen);
    opened.current = withTheirs(opened.current, listRef.current, found.list);
    listRef.current = found.list;
    setList(found.list);
    doneListChanged(uid, id, opened.current, found.list);
  }), [navigation, uid, task.id, task.done]);

  const lines = listLines({ list });
  const [friendSeen, setFriendSeen] = useState(task.friendSeen);
  const walk = useMemo(() => ({ ...task, friendSeen }), [task, friendSeen]);
  const { seen, count, toggleSeen } = useSeenLines(uid, walk);

  return (
    <View style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top }]} testID="done-task">
      <Pressable
        style={styles.back}
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel={COPY.taskFormScreen.goBackA11y}>
        <ChevronLeftIcon color={palette.text} size={22} />
      </Pressable>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View
          style={styles.titleWrap}
          onLayout={e => setTitleSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
          {task.done ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <TitleBristles {...titleSize} />
            </View>
          ) : null}
          <Text
            style={[styles.title, { color: palette.text }]}
            accessibilityRole="header"
            accessibilityLabel={task.done ? COPY.tripMemory.lineA11y(task.title) : task.title}>
            {task.title}
          </Text>
        </View>
        {/* With every mark taken back it says nothing, and keeps its room so no line moves under the finger. */}
        {count || seen.some(({ mine }) => mine) ? (
          <Text
            style={[styles.count, { color: palette.tabBack }]}
            accessibilityLiveRegion="polite"
            accessibilityElementsHidden={!count}
            importantForAccessibility={count ? 'auto' : 'no'}>
            {count ?? ' '}
          </Text>
        ) : null}

        {task.kind === 'birthday' || task.poi ? (
          <View style={styles.row}>
            <View style={[styles.tile, { backgroundColor: palette.surface2 }]}>
              {task.kind === 'birthday'
                ? <CakeIcon color={palette.muted} size={20} />
                : <PoiIcon type={task.poi!} color={palette.muted} size={20} />}
            </View>
            <Text style={[styles.words, { color: palette.text }]}>
              {task.kind === 'birthday' ? COPY.taskFormScreen.birthday : placeWords(task, language)}
            </Text>
          </View>
        ) : null}

        {lines.length > 0 ? (
          <View>
            {listPlace(task.poi) === 'supermarket' ? (
              <Text style={[styles.label, { color: palette.muted }]} accessibilityRole="header">{COPY.taskList.heading}</Text>
            ) : null}
            {lines.map(line => <PaintedLine key={line.id} line={line} onToggle={toggle} />)}
            {paintTakenOff(opened.current, list).length > 0 ? (
              <Text style={[styles.waits, { color: palette.tabBack }]} accessibilityLiveRegion="polite">{COPY.taskList.waitsAgain}</Text>
            ) : null}
          </View>
        ) : null}

        {seen.length > 0 ? (
          <View>
            {seen.map(({ line, username, mine }) => (
              <PaintedLine key={line.id} line={line} onToggle={mine ? toggleSeen : undefined} note={username ? `@${username}` : undefined} />
            ))}
          </View>
        ) : null}

        {partOfLife || task.scheduledDate ? (
          <View style={styles.facts}>
            {partOfLife ? (
              <View style={styles.row}>
                <View style={styles.mark}><View style={[styles.dot, { backgroundColor: partOfLife.color }]} /></View>
                <Text style={[styles.words, { color: palette.text }]}>{partOfLife.label}</Text>
              </View>
            ) : null}
            {task.scheduledDate ? (
              <View style={styles.row}>
                <View style={styles.mark}><CalendarIcon color={palette.muted} size={20} /></View>
                <Text style={[styles.words, styles.numbers, { color: palette.text }]}>
                  {[dayAndMonth(task.scheduledDate, language), task.time].filter(Boolean).join(' · ')}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {task.description ? (
          <View>
            <Text style={[styles.label, { color: palette.muted }]} accessibilityRole="header">{COPY.taskFormScreen.notesLabel}</Text>
            <Text style={[styles.words, { color: palette.text }]}>{task.description}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={askToDelete}
          disabled={deleting}
          style={({ pressed }) => [styles.delete, { opacity: deleting || pressed ? 0.6 : 1 }]}
          accessibilityRole="button">
          <Text style={[styles.words, { color: palette.danger }]}>{COPY.taskFormScreen.deleteTaskA11y}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { width: 44, height: 44, marginLeft: 11, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, paddingHorizontal: spacing.page, paddingTop: 6, gap: 22 },
  titleWrap: { alignSelf: 'flex-start' },
  title: { fontSize: 22, lineHeight: 28, fontFamily: fonts.families.semibold },
  // Right under the title.
  count: { marginTop: -16, fontSize: 14, lineHeight: 20, fontFamily: fonts.families.regular, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tile: { width: 36, height: 36, borderRadius: radius.listIcon, alignItems: 'center', justifyContent: 'center' },
  // As wide as the tile, so the words line up.
  mark: { width: 36, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  words: { flexShrink: 1, fontSize: 16, lineHeight: 22, fontFamily: fonts.families.regular },
  numbers: { fontVariant: ['tabular-nums'] },
  label: { fontSize: 13, lineHeight: 18, paddingBottom: 8, fontFamily: fonts.families.medium },
  waits: { fontSize: 13, lineHeight: 18, paddingTop: 8, fontFamily: fonts.families.regular },
  facts: { gap: 12 },
  // At the bottom of the screen on a short task, after the rest on a long one.
  delete: { marginTop: 'auto', paddingVertical: 20, alignItems: 'center', justifyContent: 'center' },
});
