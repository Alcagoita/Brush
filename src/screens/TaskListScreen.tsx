/**
 * TaskListScreen — KAN-706
 *
 * The list inside a task, for the shop: one line per thing, painted with a tap
 * and never moved. The field at the bottom adds what was forgotten. Painting the
 * last line does not end the task; "Brush it away" does, through Today's own brush.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { fonts, radius, spacing } from '../theme/tokens';
import { COPY } from '../constants/copy';
import { ChevronLeftIcon, PlusIcon } from '../components/AppIcon';
import BrushCircle from '../components/BrushCircle';
import ListField from '../components/ListField';
import TitleBristles from '../components/TitleBristles';
import { addListLines, getSavedTask, getTask, setLinePainted } from '../services/firestore';
import { askToBrush, tellTasksChanged } from '../services/brushSignal';
import { listLines, newLines, type Line } from '../services/taskList';
import { getScreenKeyboardAvoidingBehavior } from '../utils/keyboardAvoiding';
import { reportHandledError } from '../services/crashlytics';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { Task } from '../types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'TaskList'>;

function PaintedLine({ line, onToggle }: { line: Line; onToggle: (line: Line) => void }) {
  const { palette } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const painted = !!line.painted;
  return (
    <Pressable
      testID={`list-line-${line.id}`}
      onPress={() => onToggle(line)}
      accessibilityRole="checkbox"
      accessibilityLabel={line.text}
      accessibilityState={{ checked: painted }}
      style={({ pressed }) => [styles.line, { borderTopColor: palette.line, opacity: pressed ? 0.6 : 1 }]}>
      <BrushCircle done={painted} />
      <View style={styles.wordsWrap}>
        {painted ? (
          <View testID="list-line-stroke" pointerEvents="none" style={StyleSheet.absoluteFill}>
            <TitleBristles width={size.width} height={size.height} />
          </View>
        ) : null}
        <Text
          style={[styles.words, { color: painted ? palette.tabBack : palette.text }]}
          onLayout={e => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
          {line.text}
        </Text>
      </View>
    </Pressable>
  );
}

export default function TaskListScreen() {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { taskId } = useRoute<RouteProp<RootStackParamList, 'TaskList'>>().params;
  const uid = getAuth().currentUser?.uid ?? '';

  const [task, setTask] = useState<Task | null>(null);
  const taskRef = useRef<Task | null>(null);
  const [words, setWords] = useState('');
  const wordsRef = useRef('');
  const scrollRef = useRef<FlatList<Line>>(null);
  const added = useRef(false);
  const brushing = useRef(false);

  const show = useCallback((next: Task) => { taskRef.current = next; setTask(next); }, []);
  const write = useCallback((text: string) => { wordsRef.current = text; setWords(text); }, []);

  // Again on every return: "Change" may have renamed the task, or thrown it away.
  useFocusEffect(useCallback(() => {
    let away = false;
    // Not on this phone yet: asked for.
    getSavedTask(uid, taskId).catch(() => getTask(uid, taskId))
      .catch(err => { reportHandledError('[TaskListScreen] load failed', err); return null; })
      .then(found => {
        if (away) { return; }
        // Gone, brushed since an alert named it, or another account's.
        if (!found || found.done) { navigation.popToTop(); return; }
        show(found);
      });
    return () => { away = true; };
  }, [uid, taskId, navigation, show]));

  /** On this screen and on Today, which holds its own copy. */
  const showList = useCallback((list: Task['list']) => {
    if (!taskRef.current) { return; }
    show({ ...taskRef.current, list });
    tellTasksChanged({ patch: { id: taskId, list } });
  }, [show, taskId]);

  const add = useCallback((things: string[]) => {
    const lines = newLines(things);
    // While another task loads, the one on screen is not the one to write to.
    if (taskRef.current?.id !== taskId || Object.keys(lines).length === 0) { return; }
    addListLines(uid, taskId, lines);
    showList({ ...taskRef.current.list, ...lines });
    added.current = true;
  }, [uid, taskId, showList]);

  const toggle = useCallback((line: Line) => {
    const list = taskRef.current?.list;
    if (taskRef.current?.id !== taskId || !list?.[line.id]) { return; }
    const painted = !list[line.id].painted;
    Vibration.vibrate(Platform.OS === 'android' ? 18 : 1);
    setLinePainted(uid, taskId, line.id, painted);
    showList({ ...list, [line.id]: { ...list[line.id], painted } });
  }, [uid, taskId, showList]);

  /** Words still in the field are a thing too: never lost by leaving. */
  const addWritten = useCallback(() => {
    if (wordsRef.current.trim()) { add([wordsRef.current]); }
    wordsRef.current = '';
  }, [add]);
  useEffect(() => addWritten, [addWritten]);

  // Android 15 and later draw under the keyboard without resizing: the field is
  // lifted by what the keyboard covers, and by nothing where the system already
  // made room (the same measure as TaskFormScreen, KAN-369).
  const height = useRef(0);
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') { return; }
    const shown = Keyboard.addListener('keyboardDidShow', e => setCovered(Math.max(height.current - e.endCoordinates.screenY, 0)));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setCovered(0));
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  const end = async () => {
    if (brushing.current) { return; }
    brushing.current = true;
    addWritten();
    setWords('');
    const brushed = await askToBrush(taskId).catch(err => {
      reportHandledError('[TaskListScreen] brush failed', err);
      return false;
    });
    brushing.current = false;
    if (brushed) { navigation.popToTop(); }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.bg, paddingTop: insets.top, paddingBottom: covered }]}
      testID="task-list"
      onLayout={e => { height.current = e.nativeEvent.layout.height; }}
      behavior={getScreenKeyboardAvoidingBehavior()}>
      <View style={styles.top}>
        <Pressable
          style={styles.back}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel={COPY.taskList.backA11y}>
          <ChevronLeftIcon color={palette.text} size={22} />
        </Pressable>
        {task ? (
          <Pressable
            style={styles.change}
            onPress={() => navigation.navigate('TaskForm', { uid, task })}
            accessibilityRole="button"
            accessibilityLabel={COPY.taskRow.editA11y(task.title)}>
            <Text style={[styles.quiet, { color: palette.tabBack }]}>{COPY.taskList.change}</Text>
          </Pressable>
        ) : null}
      </View>

      {task ? (
        <>
          <FlatList
            data={listLines(task)}
            keyExtractor={line => line.id}
            renderItem={({ item }) => <PaintedLine line={item} onToggle={toggle} />}
            initialNumToRender={20}
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              if (!added.current) { return; }
              added.current = false;
              scrollRef.current?.scrollToEnd({ animated: true });
            }}
            ListHeaderComponent={
              <View style={styles.head}>
                <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">{task.title}</Text>
                {task.description ? <Text style={[styles.notes, { color: palette.tabBack }]}>{task.description}</Text> : null}
              </View>
            }
            ListFooterComponent={
              <Pressable
                style={({ pressed }) => [styles.end, { borderTopColor: palette.line, opacity: pressed ? 0.6 : 1 }]}
                onPress={end}
                accessibilityRole="button">
                <Text style={[styles.quiet, { color: palette.tabBack }]}>{COPY.taskList.end}</Text>
              </Pressable>
            }
          />

          <View style={[styles.foot, { borderTopColor: palette.line, paddingBottom: covered > 0 ? 12 : Math.max(insets.bottom + 12, 28) }]}>
            <View style={[styles.field, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              <PlusIcon color={palette.tabBack} size={18} />
              <ListField value={words} onChange={write} onAdd={add} placeholder={COPY.taskList.next} />
            </View>
          </View>
        </>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 11 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  change: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 11 },
  quiet: { fontSize: 15, fontFamily: fonts.families.medium },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.page, paddingBottom: 12 },
  head: { paddingTop: 6, paddingBottom: 18, gap: 4 },
  title: { fontSize: 22, lineHeight: 28, fontFamily: fonts.families.semibold },
  notes: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular },
  line: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 8, borderTopWidth: 1 },
  wordsWrap: { flexShrink: 1, position: 'relative' },
  words: { fontSize: 18, lineHeight: 24, fontFamily: fonts.families.regular },
  end: { alignItems: 'center', paddingVertical: 16, borderTopWidth: 1 },
  foot: { paddingHorizontal: spacing.page, paddingTop: 12, borderTopWidth: 1 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52,
    borderWidth: 1, borderRadius: radius.ctaBtn, paddingHorizontal: 14,
  },
});
