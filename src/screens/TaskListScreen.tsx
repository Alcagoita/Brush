/**
 * TaskListScreen — KAN-706
 *
 * The list inside a task, for the shop: one line per thing, painted with a tap
 * or a swipe and never moved, and a field under the last one for what was forgotten.
 * One not painted can be taken out, and put back from the same place (KAN-712).
 * Nothing ends here; leaving decides (services/leaveList.ts).
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import { useTheme } from '../theme';
import { fonts, radius, spacing } from '../theme/tokens';
import { COPY } from '../constants/copy';
import { ChevronLeftIcon, CloseIcon, PlusIcon } from '../components/AppIcon';
import BrushCircle from '../components/BrushCircle';
import BrushWash from '../components/BrushWash';
import ListField from '../components/ListField';
import TitleBristles from '../components/TitleBristles';
import { useBrushPaint } from '../hooks/useBrushPaint';
import { useNoConnection } from '../hooks/useNoConnection';
import { addListLines, editListLines, getSavedTask, getTask, setLinePainted } from '../services/firestore';
import { tellTaskListChanged } from '../services/brushSignal';
import { leaveList, listChanged } from '../services/leaveList';
import { isListFull } from '../services/friends';
import { unsayKept } from '../services/listRest';
import { changeSharedList, hasRoom, isListOpen, isShared, newChangeId, onSharedTaskRead, setOpenList, sharedListProblem, TaskGoneError } from '../services/sharedTasks';
import { byWritten, hasList, listLines, newLines, takesList, type Line } from '../services/taskList';
import { getScreenKeyboardAvoidingBehavior } from '../utils/keyboardAvoiding';
import { reportHandledError } from '../services/crashlytics';
import { useToastStore } from '../store/toastStore';
import type { RootStackParamList } from '../navigation/AppNavigator';
import type { ListLine, Task } from '../types';

/** The list as the visit found it, once a friend's changes came in: those are not this visit's. */
function withTheirs(opened: Task['list'], shown: Task['list'] = {}, now: Task['list'] = {}, mine: Record<string, ListLine> = {}): Task['list'] {
  const next = { ...opened };
  for (const id of new Set([...Object.keys(shown), ...Object.keys(now)])) {
    if (mine[id] || (!!shown[id] === !!now[id] && !!shown[id]?.painted === !!now[id]?.painted)) { continue; }
    if (now[id]) { next[id] = now[id]; } else { delete next[id]; }
  }
  return next;
}

type Nav = NativeStackNavigationProp<RootStackParamList, 'TaskList'>;

/** A tap or a swipe paints it, with the to-do list's own paint (TaskRow). */
function PaintedLine({ line, onToggle, onRemove, busy, locked }: {
  line: Line; onToggle: (line: Line) => void; onRemove: (line: Line) => void;
  /** On its way out of a shared list. */
  busy: boolean;
  /** A shared list and no connection: nothing can be taken out. */
  locked: boolean;
}) {
  const { palette } = useTheme();
  const painted = !!line.painted;
  const paint = useBrushPaint({ done: painted, enabled: !busy, onSwiped: () => onToggle(line), testID: `brush-swipe-${line.id}` });
  return (
    <View testID={`list-line-${line.id}`} style={[styles.line, { borderTopColor: palette.line }]} onLayout={paint.onRowLayout}>
      {/* First, so it lies behind the words. */}
      {paint.painting ? <BrushWash {...paint.painting} styles={paint.washStyles} /> : null}
      <GestureDetector gesture={paint.swipe}>
        <Pressable
          onLayout={paint.onBodyLayout}
          onPress={() => onToggle(line)}
          disabled={busy}
          accessibilityRole="checkbox"
          accessibilityLabel={line.text}
          accessibilityState={{ checked: painted }}
          style={({ pressed }) => [styles.lineBody, { opacity: pressed || busy ? 0.6 : 1 }]}>
          <BrushCircle done={painted} />
          <View style={styles.wordsWrap}>
            {painted || paint.painting ? (
              <Animated.View testID="list-line-stroke" pointerEvents="none" style={[StyleSheet.absoluteFill, paint.strokeStyle]}>
                <TitleBristles {...paint.titleSize} />
              </Animated.View>
            ) : null}
            <Text
              style={[styles.words, { color: painted ? palette.tabBack : palette.text }]}
              onLayout={paint.onTitleLayout}>
              {line.text}
            </Text>
          </View>
        </Pressable>
      </GestureDetector>
      {/* Its room stays when it goes, so painting never wraps the words anew. */}
      <View style={styles.remove}>
        {painted || locked ? null : (
          <Pressable
            style={styles.removeBtn}
            onPress={() => onRemove(line)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={COPY.taskList.removeA11y(line.text)}>
            <CloseIcon color={palette.muted} size={15} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Where the last thing taken out was. No circle and no stroke: it was not painted. */
function TakenOutLine({ line, onPutBack, busy, locked, takesFocus }: {
  line: Line; onPutBack: (line: Line) => void; busy: boolean; locked: boolean;
  /** Just taken out: the screen reader goes on from here, not from the top. */
  takesFocus: React.RefObject<boolean>;
}) {
  const { palette } = useTheme();
  const button = useRef<View>(null);
  useEffect(() => {
    if (!takesFocus.current || !button.current) { return; }
    takesFocus.current = false;
    AccessibilityInfo.sendAccessibilityEvent(button.current, 'focus');
  }, [takesFocus]);
  return (
    <View testID={`list-out-${line.id}`} style={[styles.line, styles.out, { borderTopColor: palette.line }]}>
      <Text style={[styles.words, styles.outWords, { color: palette.tabBack }]}>{line.text}</Text>
      {locked ? null : (
        <Pressable
          ref={button}
          style={({ pressed }) => [styles.putBack, { opacity: pressed || busy ? 0.6 : 1 }]}
          onPress={() => onPutBack(line)}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={COPY.taskList.putBackA11y(line.text)}>
          <Text style={[styles.quiet, { color: palette.text }]}>{COPY.taskList.putBack}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** A second tap this soon was meant for what was there before. */
const DOUBLE_TAP_MS = 400;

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
  /** The list as this visit found it. */
  const opened = useRef<{ list: Task['list'] } | null>(null);

  // KAN-711: a shared list changes on the server, and only then shows as saved.
  const noConnection = useNoConnection();
  const [problem, setProblem] = useState<string | null>(null);
  const sending = useRef(false);
  /** What was sent and not answered yet: the same words sent again are the same lines. */
  const attempt = useRef<{ words: string; id: string; lines: Record<string, ListLine> } | null>(null);

  // KAN-712: the last thing taken out, and the one on its way out or back.
  const [out, setOut] = useState<Line | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef<string | null>(null);
  /** Under way on the server: what it did to the list, or null when it failed. */
  const moving = useRef<Promise<((list: Task['list']) => Task['list']) | null> | null>(null);
  const movedAt = useRef(0);
  const takesFocus = useRef(false);

  const show = useCallback((next: Task) => { taskRef.current = next; setTask(next); }, []);
  const write = useCallback((text: string) => { wordsRef.current = text; setWords(text); }, []);

  // Again on every return: "More details" may have renamed the task, or thrown it away.
  useFocusEffect(useCallback(() => {
    let away = false;
    // Not on this phone yet: asked for.
    getSavedTask(uid, taskId).catch(() => getTask(uid, taskId))
      .catch(err => { reportHandledError('[TaskListScreen] load failed', err); return null; })
      .then(found => {
        if (away) { return; }
        // Gone, brushed since an alert named it, or another account's.
        if (!found || found.done) { navigation.popToTop(); return; }
        if (!opened.current) {
          opened.current = { list: found.list };
          unsayKept(taskId);
        }
        // The form can take the last open line out.
        if (taskRef.current) { listChanged(uid, taskRef.current, found); }
        show(found);
        // Saved for a place with no list: a normal task from here on.
        if (!hasList(found) && !takesList(found.poi)) {
          write('');
          navigation.popToTop();
        }
      });
    return () => { away = true; setOut(null); };
  }, [uid, taskId, navigation, show, write]));

  /** A friend's change, or our own once the server has it. */
  useEffect(() => onSharedTaskRead((id, found) => {
    if (id !== taskId || !taskRef.current) { return; }
    // Something is open over the list, which is read again on the way back.
    if (!navigation.isFocused()) { return; }
    const isOver = !found || found.done;
    if (isOver || (!hasList(found) && !takesList(found.poi))) {
      attempt.current = null;
      write('');
      if (found && !isOver) { show(found); }
      navigation.popToTop();
      return;
    }
    if (opened.current) {
      opened.current = { list: withTheirs(opened.current.list, taskRef.current.list, found.list, attempt.current?.lines) };
    }
    listChanged(uid, taskRef.current, found);
    show(found);
    // There may be room now.
    setProblem(now => (now === COPY.taskList.sharedFull ? null : now));
    // Answered late: the words are on the list by now.
    if (attempt.current && Object.keys(attempt.current.lines).every(line => found.list?.[line])) {
      if (wordsRef.current === attempt.current.words) { write(''); }
      attempt.current = null;
      setProblem(null);
    }
  }), [uid, taskId, navigation, show, write]);

  useFocusEffect(useCallback(() => {
    setOpenList(taskId);
    // Another list may have opened over this one already.
    return () => { if (isListOpen(taskId)) { setOpenList(null); } };
  }, [taskId]));

  /** On this screen and on Today, which holds its own copy. */
  const showList = useCallback((list: Task['list']) => {
    if (!taskRef.current) { return; }
    const next = { ...taskRef.current, list };
    listChanged(uid, taskRef.current, next);
    show(next);
    tellTaskListChanged({ id: taskId, list });
  }, [show, uid, taskId]);

  const linesToSend = useCallback((things: string[]) => {
    const together = things.join(', ');
    if (attempt.current?.words !== together) { attempt.current = { words: together, id: newChangeId(), lines: newLines(things) }; }
    return attempt.current!;
  }, []);

  /** Brushed or taken back by the friend, before a change got there. */
  const sayGone = useCallback(() => {
    attempt.current = null;
    write('');
    useToastStore.getState().showToast(COPY.friends.requestGone);
    // Back on Today already, when the phone could read that it is gone.
    if (navigation.isFocused()) { navigation.popToTop(); }
  }, [write, navigation]);

  /** The words stay in the field until the server has them on both sides. */
  const addShared = useCallback(async (things: string[]) => {
    const { words: sent, id, lines } = linesToSend(things);
    write(sent);
    if (sending.current || Object.keys(lines).length === 0) { return; }
    sending.current = true;
    added.current = true;
    setProblem(null);
    try {
      await changeSharedList(uid, taskId, { add: lines }, id);
      if (taskRef.current?.id === taskId) { showList({ ...lines, ...taskRef.current.list }); }
      attempt.current = null;
      write('');
    } catch (err) {
      added.current = false;
      if (err instanceof TaskGoneError) { sayGone(); return; }
      setProblem(sharedListProblem(err)); // said on screen, with the words still there
    } finally {
      sending.current = false;
    }
  }, [uid, taskId, linesToSend, showList, write, sayGone]);

  const add = useCallback((things: string[]) => {
    if (taskRef.current?.id === taskId && isShared(taskRef.current)) { void addShared(things); return; }
    const lines = newLines(things);
    // While another task loads, the one on screen is not the one to write to.
    if (taskRef.current?.id !== taskId || Object.keys(lines).length === 0) { return; }
    addListLines(uid, taskId, lines);
    showList({ ...taskRef.current.list, ...lines });
    added.current = true;
  }, [uid, taskId, showList, addShared]);

  const toggle = useCallback((line: Line) => {
    const list = taskRef.current?.list;
    if (taskRef.current?.id !== taskId || !list?.[line.id] || busyRef.current === line.id) { return; }
    const painted = !list[line.id].painted;
    Vibration.vibrate(Platform.OS === 'android' ? 18 : 1);
    setLinePainted(uid, taskId, line.id, painted);
    showList({ ...list, [line.id]: { ...list[line.id], painted, paintedAt: Date.now() } });
  }, [uid, taskId, showList]);

  /** Takes a line out, or puts it back as it was. On a shared list, once the server has it. */
  const move = useCallback((line: Line, isBack: boolean) => {
    const held = taskRef.current;
    if (held?.id !== taskId || busyRef.current || Date.now() - movedAt.current < DOUBLE_TAP_MS) { return; }
    if (!isBack && !held.list?.[line.id]) { return; }
    if (isBack && !hasRoom(held)) { setProblem(COPY.taskList.sharedFull); return; }
    const { id, ...thing } = line;
    const moved = (list: Task['list']): Task['list'] => (isBack
      ? { [id]: thing, ...list }
      : Object.fromEntries(Object.entries(list ?? {}).filter(([other]) => other !== id)));
    const done = () => {
      if (taskRef.current?.id !== taskId) { return; }
      movedAt.current = Date.now();
      showList(moved(taskRef.current.list));
      if (isBack) { setOut(null); }
    };
    setProblem(null);
    if (!isBack) { takesFocus.current = true; setOut(line); }
    if (!isShared(held)) {
      if (isBack) { addListLines(uid, taskId, { [id]: thing }); } else { editListLines(uid, taskId, { [id]: thing }, {}); }
      done();
      return;
    }
    busyRef.current = id;
    setBusy(id);
    moving.current = changeSharedList(uid, taskId, isBack ? { add: { [id]: thing }, back: true } : { remove: [id] }, newChangeId())
      .then(() => { done(); return moved; }, err => {
        // Said on screen, with the line as it was.
        takesFocus.current = false;
        if (err instanceof TaskGoneError) { sayGone(); } else { setProblem(sharedListProblem(err)); }
        return null;
      })
      .finally(() => { busyRef.current = null; moving.current = null; setBusy(null); });
  }, [uid, taskId, showList, sayGone]);

  // Every way out: the button, the phone's back, the swipe. Opening the form is not one.
  useEffect(() => navigation.addListener('beforeRemove', () => {
    const left = wordsRef.current.trim();
    const leave = (list: Task['list']) => {
      if (!opened.current) { return; }
      const { list: found } = opened.current;
      const end = (last: Task['list']) => leaveList(uid, taskId, found, last)
        .catch(err => reportHandledError('[TaskListScreen] leaving failed', err));
      // What is on its way out is not left, nor kept for next time.
      if (moving.current) { void moving.current.then(moved => end(moved ? moved(list) : list)); } else { void end(list); }
    };
    // The friend filled it while these were being written.
    const room = !taskRef.current || hasRoom(taskRef.current);
    if (left && !room) { useToastStore.getState().showToast(COPY.taskList.sharedFull); }
    if (left && room && taskRef.current?.id === taskId && isShared(taskRef.current)) {
      const { list } = taskRef.current;
      const { id, lines } = linesToSend([left]);
      // Not without a connection. Everything painted then still ends the task.
      if (noConnection || problem) { leave(list); return; }
      changeSharedList(uid, taskId, { add: lines }, id)
        .then(() => leave({ ...list, ...lines }), err => {
          // Not added, as with no connection. One with no room says so.
          if (isListFull(err)) { useToastStore.getState().showToast(COPY.taskList.sharedFull); }
          leave(list);
        });
      return;
    }
    // Words still in the field are a thing too.
    if (left && room) { add([wordsRef.current]); }
    wordsRef.current = '';
    leave(taskRef.current?.list);
  }), [navigation, add, uid, taskId, linesToSend, noConnection, problem]);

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

  const type = useCallback((text: string) => {
    // On its way to the server: what is typed now would be lost with the answer.
    if (sending.current) { return; }
    write(text);
    // It was about the words before.
    setProblem(null);
  }, [write]);
  const canAdd = useCallback((things: string[]) => {
    const room = !taskRef.current || hasRoom(taskRef.current, things.length);
    if (!room) { setProblem(COPY.taskList.sharedFull); }
    return room;
  }, []);
  const offline = !!task && isShared(task) && noConnection;
  const full = !!task && !hasRoom(task);
  const held = task ? listLines(task) : [];
  const lines = out && !held.some(line => line.id === out.id) ? [...held, out].sort(byWritten) : held;
  const cannotAdd = problem ?? (offline ? COPY.taskList.needsConnection : full ? COPY.taskList.sharedFull : null);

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
            style={styles.more}
            onPress={() => navigation.navigate('TaskForm', { uid, task })}
            accessibilityRole="button"
            accessibilityLabel={COPY.newTaskSheet2.moreDetailsA11y}>
            <Text style={[styles.quiet, { color: palette.tabBack }]}>{COPY.newTaskSheet2.moreDetailsA11y}</Text>
          </Pressable>
        ) : null}
      </View>

      {task ? (
        <>
          <FlatList
            data={lines}
            keyExtractor={line => line.id}
            renderItem={({ item }) => (task.list?.[item.id]
              ? <PaintedLine line={item} onToggle={toggle} onRemove={line => move(line, false)} busy={busy === item.id} locked={offline} />
              : <TakenOutLine line={item} onPutBack={line => move(line, true)} busy={busy === item.id} locked={offline} takesFocus={takesFocus} />)}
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
          />

          {/* Right under the last line; a long list scrolls behind it. */}
          <View style={[styles.foot, { borderTopColor: palette.line, paddingBottom: covered > 0 ? 12 : Math.max(insets.bottom + 12, 28) }]}>
            {cannotAdd ? (
              <Text style={[styles.notes, { color: palette.muted }, words ? styles.over : null]} accessibilityLiveRegion="polite">{cannotAdd}</Text>
            ) : null}
            {/* Words already written stay, for when there is a connection, or room. */}
            {words || !(offline || full) ? (
              <View style={[styles.field, { backgroundColor: palette.surface, borderColor: palette.line }]}>
                <PlusIcon color={palette.tabBack} size={18} />
                <ListField value={words} onChange={type} onAdd={add} canAdd={canAdd} placeholder={hasList(task) ? COPY.taskList.next : COPY.taskList.first} />
              </View>
            ) : null}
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
  more: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 11 },
  quiet: { fontSize: 15, fontFamily: fonts.families.medium },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: spacing.page },
  head: { paddingTop: 6, paddingBottom: 18, gap: 4 },
  title: { fontSize: 22, lineHeight: 28, fontFamily: fonts.families.semibold },
  notes: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular },
  over: { paddingBottom: 10 },
  line: { borderTopWidth: 1, flexDirection: 'row' },
  lineBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 8 },
  wordsWrap: { flexShrink: 1, position: 'relative' },
  words: { fontSize: 18, lineHeight: 24, fontFamily: fonts.families.regular },
  remove: { width: 44, marginRight: -13 },
  removeBtn: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center' },
  // With large text the button goes under the words.
  out: { flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14, minHeight: 59, paddingLeft: 36 },
  outWords: { flexShrink: 1, paddingVertical: 8 },
  putBack: { minHeight: 44, justifyContent: 'center' },
  foot: { paddingHorizontal: spacing.page, paddingTop: 12, borderTopWidth: 1 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52,
    borderWidth: 1, borderRadius: radius.ctaBtn, paddingHorizontal: 14,
  },
});
