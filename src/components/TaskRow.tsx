/**
 * TaskRow — KAN-15 / KAN-13
 *
 * Layout:
 *   [checkbox 22×22] [title + chips]           [time]
 *
 * Interactions (KAN-13):
 *   - Tap the checkbox circle  → onToggle (marks done/undone)
 *   - Tap the title/chips area → onPress  (opens the edit form, or the task's list)
 *   - Swipe right across it    → onToggle (KAN-640; only while undone)
 *
 * The circle is BrushCircle: an outline, with a dab of paint once brushed.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useTheme } from '../theme';
import { categories, fallbackCategoryColor } from '../theme/tokens';
import PoiChip from './PoiChip';
import BrushCircle from './BrushCircle';
import BrushWash from './BrushWash';
import TitleBristles from './TitleBristles';
import { useBrushPaint } from '../hooks/useBrushPaint';
import { CakeIcon, SendIcon, SuitcaseIcon, UsersIcon } from './AppIcon';
import PlacePill from './PlacePill';
import { COPY } from '../constants/copy';
import { Task, Category } from '../types';
import { logTap } from '../services/analytics';
import { hasList, thingsLine } from '../services/taskList';
import { storeSubtypeDisplayLabel } from '../services/storeSubtypes';
import { restaurantFoodTypeDisplayLabel } from '../services/restaurantFoodTypes';
import { financialServiceKindDisplayLabel } from '../services/financialServiceKinds';

interface TaskRowProps {
  task: Task;
  /** Currently active (nearby) POI type string — null until KAN-22 wires geolocation. */
  nearbyPoiType?: string | null;
  /** Tap on checkbox — toggles done state. */
  onToggle: (taskId: string, done: boolean) => void;
  /** Tap on row body — opens the edit form (KAN-13). Optional; row body is non-interactive if omitted. */
  onPress?: (task: Task) => void;
  /** Custom categories from Firestore — used to resolve non-built-in category IDs (KAN-61). */
  customCategories?: Category[];
  /** True when this task's POI is not in Nearby (KAN-279): the row shows a
   *  pill that opens the Maps search (KAN-616). */
  isFar?: boolean;
  /** KAN-616 — with isFar: a matching place is close by but closed, so the
   *  pill says "Closed?" instead of "Far". */
  closedNearby?: boolean;
  /** KAN-602: where the task's trip goes, for what a screen reader hears. */
  tripName?: string;
  /** KAN-706: the Nearby card is showing this task, with its things: not repeated here. */
  onCard?: boolean;
  /** KAN-708: what was seen on a task that stays open for a walk. With it, the row opens the list of them. */
  seen?: string | null;
}

/** Fallback for tasks whose category ID doesn't match any known category. */
const FALLBACK_CAT = { color: fallbackCategoryColor, label: 'Other' };

/** DEBUG — strip the react-native-svg pieces (BrushStroke overlay + brush-away
 *  sweep gradient) to test whether SVG-per-row is what locks the Today screen. */
const DEBUG_TASKROW_LIGHT = false;

/** KAN-601 — the suitcase the Lantern uses for a trip, with its word. */
function TripTag({ a11y }: { a11y: string }) {
  const { palette } = useTheme();
  return (
    <View
      testID="trip-tag"
      accessible
      accessibilityLabel={a11y}
      style={[styles.catChip, styles.tripTag, { backgroundColor: palette.surface2, borderColor: palette.line }]}>
      <SuitcaseIcon color={palette.muted} size={12} />
      <Text style={[styles.tripTagLabel, { color: palette.muted }]}>{COPY.taskRow.tripTag}</Text>
    </View>
  );
}

/**
 * KAN-650 — who a shared task went to, or came from. Hollow with the arrow while
 * it waits for the friend's answer.
 */
function FriendTag({ task }: { task: Task }) {
  const { palette } = useTheme();
  const tag = friendTag(task);
  if (!tag) { return null; }
  const waiting = task.sharedWith?.state === 'waiting';
  const Icon = waiting ? SendIcon : UsersIcon;
  return (
    <View
      testID="friend-tag"
      accessible
      accessibilityLabel={tag.a11y}
      style={[
        styles.catChip, styles.tripTag, styles.friendTag,
        { backgroundColor: waiting ? 'transparent' : palette.surface2, borderColor: palette.line },
      ]}>
      <Icon color={palette.muted} size={12} />
      <Text style={[styles.tripTagLabel, styles.friendTag, { color: palette.muted }]} numberOfLines={1}>{tag.label}</Text>
    </View>
  );
}

function friendTag({ sharedWith, sharedFrom }: Task): { label: string; a11y: string } | null {
  if (sharedWith) {
    const handle = `@${sharedWith.username}`;
    return { label: COPY.friends.taskTo(handle), a11y: COPY.friends.taskToA11y(handle) };
  }
  if (sharedFrom) {
    const label = COPY.friends.taskFrom(`@${sharedFrom.username}`);
    return { label, a11y: label };
  }
  return null;
}

function TaskRow({ task, nearbyPoiType = null, onToggle, onPress, customCategories = [], isFar = false, closedNearby = false, tripName, onCard = false, seen = null }: TaskRowProps) {
  const { palette, language } = useTheme();
  const builtIn = categories[task.category as keyof typeof categories];
  const custom  = customCategories.find(c => c.id === task.category);
  const cat     = builtIn
    ? { color: builtIn.color, label: builtIn.label }
    : custom
    ? { color: custom.color,  label: custom.name }
    : task.category
    ? FALLBACK_CAT
    : null;
  const subtypeLabel = task.poi === 'store' && task.storeSubtype && task.storeSubtype !== 'any'
    ? storeSubtypeDisplayLabel(task.storeSubtype, language)
    : task.poi === 'restaurant' && task.restaurantFoodType
      ? restaurantFoodTypeDisplayLabel(task.restaurantFoodType, language)
      : task.poi === 'financial_service' && task.financialServiceKind
        ? financialServiceKindDisplayLabel(task.financialServiceKind, language)
      : null;
  const tripA11y = tripName ? COPY.tripThings.tagA11y(tripName) : COPY.taskRow.tripTag;
  const friendA11y = friendTag(task)?.a11y;
  // KAN-706: what is still to get, in the place chip's room.
  const things = seen || (task.done || onCard ? null : thingsLine(task));
  // With a list the row opens it, and a done task only shows itself, so "Change" would be wrong.
  const bodyAccessibilityLabel = `${onPress && !hasList(task) && !task.done && seen === null ? COPY.taskRow.editA11y(task.title) : task.title}${things ? `, ${things}` : ''}${subtypeLabel ? `, ${subtypeLabel}` : ''}${task.tripId ? `, ${tripA11y}` : ''}${friendA11y ? `, ${friendA11y}` : ''}`;

  const toggle = () => {
    if (!task.done) { logTap('task_complete', { category: task.category ?? 'none' }); }
    onToggle(task.id, !task.done);
  };
  const paint = useBrushPaint({ done: task.done, onSwiped: toggle, testID: `brush-swipe-${task.id}` });

  if (DEBUG_TASKROW_LIGHT) {
    // Fully static interactive row — Pressables wired, ZERO reanimated / onLayout.
    return (
      <View style={[styles.row, { borderBottomColor: palette.line }]}>
        <Pressable onPress={toggle} hitSlop={8}
          accessibilityRole="checkbox" accessibilityState={{ checked: task.done }}>
          <BrushCircle done={task.done} />
        </Pressable>
        <Pressable style={styles.body} onPress={onPress ? () => onPress(task) : undefined}>
          <View style={styles.content}>
            <Text style={[styles.title, { color: palette.text }]} numberOfLines={2}>
              {task.title}
            </Text>
            <View style={styles.chips}>
              {cat && (
                <View style={[styles.catChip, { backgroundColor: cat.color + '1a', borderColor: cat.color + '40' }]}>
                  <Text style={[styles.catLabel, { color: cat.color }]}>{cat.label}</Text>
                </View>
              )}
              {task.poi && (
                <PoiChip poi={task.poi} isNearby={task.poi === nearbyPoiType} />
              )}
              {task.tripId && <TripTag a11y={tripA11y} />}
              <FriendTag task={task} />
              {task.kind === 'birthday' && (
                <View
                  testID="birthday-cake-icon"
                  accessible
                  accessibilityLabel={COPY.taskFormScreen.birthdayToggleLabel}>
                  <CakeIcon color={cat?.color ?? palette.muted} size={14} />
                </View>
              )}
            </View>
          </View>
          {(task.time || task.pendingSync || isFar) ? (
            <View style={styles.trailing}>
              {task.time ? <Text style={[styles.time, { color: palette.muted }]}>{task.time}</Text> : null}
              {isFar && task.poi ? <PlacePill task={task} closed={closedNearby} /> : null}
              {task.pendingSync ? (
                <View
                  style={[styles.syncDot, { backgroundColor: palette.faint }]}
                  accessibilityLabel={COPY.taskRow.syncingA11y}
                  accessibilityRole="none"
                />
              ) : null}
            </View>
          ) : null}
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[styles.row, { borderBottomColor: palette.line }]}
      onLayout={paint.onRowLayout}>

      {/* First, so it lies behind the text (KAN-134, KAN-640) */}
      {paint.painting && <BrushWash {...paint.painting} styles={paint.washStyles} />}

      {/* ── Checkbox — toggles done ── */}
      <Pressable
        onPress={toggle}
        // 22 + 11 * 2 = a 44 pt target around the circle, as in DayLine.
        hitSlop={11}
        accessibilityRole="checkbox"
        accessibilityLabel={task.done ? COPY.taskRow.unbrush(task.title) : COPY.taskRow.brushAway(task.title)}
        accessibilityState={{ checked: task.done }}
        style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}>
        <BrushCircle done={task.done} />
      </Pressable>

      {/* ── Body: title + chips + time — opens edit form, or is swiped ── */}
      <GestureDetector gesture={paint.swipe}>
        <Pressable
          onLayout={paint.onBodyLayout}
          style={({ pressed }) => [styles.body, { opacity: pressed && onPress ? 0.65 : 1 }]}
          onPress={onPress ? () => onPress(task) : undefined}
          accessibilityRole={onPress ? 'button' : 'text'}
          accessibilityLabel={bodyAccessibilityLabel}>

          <View style={styles.content}>
            {/* The title, on the paint that stays */}
            <View style={styles.titleWrapper}>
              {/* Mounted only when done or being painted, so un-completing
                  takes it away at once (no fade-out animation needed per spec). */}
              {(task.done || paint.painting) && !DEBUG_TASKROW_LIGHT && (
                <Animated.View
                  pointerEvents="none"
                  style={[styles.titlePaint, paint.strokeStyle]}>
                  <TitleBristles {...paint.titleSize} />
                </Animated.View>
              )}
              <Text
                style={[styles.title, { color: palette.text }]}
                numberOfLines={2}
                onLayout={paint.onTitleLayout}>
                {task.title}
              </Text>
            </View>

            {things ? (
              <Text style={[styles.things, { color: palette.muted }]} numberOfLines={seen ? 2 : 1}>{things}</Text>
            ) : null}
            <View style={styles.chips}>
              {/* Category chip, only when one was chosen (KAN-705) */}
              {cat && (
                <View
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: cat.color + '1a',
                      borderColor:     cat.color + '40',
                    },
                  ]}>
                  <Text style={[styles.catLabel, { color: cat.color }]}>
                    {cat.label}
                  </Text>
                </View>
              )}

              {/* POI chip */}
              {task.poi && !things && !DEBUG_TASKROW_LIGHT && (
                <PoiChip
                  poi={task.poi}
                  isNearby={task.poi === nearbyPoiType}
                />
              )}

              {task.poi === 'store' && task.storeSubtype && task.storeSubtype !== 'any' && (
                <View style={[styles.catChip, { backgroundColor: palette.surface2, borderColor: palette.line }]}>
                  <Text style={[styles.catLabel, { color: palette.muted }]}>{storeSubtypeDisplayLabel(task.storeSubtype, language)}</Text>
                </View>
              )}
              {task.poi === 'financial_service' && task.financialServiceKind && (
                <View style={[styles.catChip, { backgroundColor: palette.surface2, borderColor: palette.line }]}>
                  <Text style={[styles.catLabel, { color: palette.muted }]}>{financialServiceKindDisplayLabel(task.financialServiceKind, language)}</Text>
                </View>
              )}
              {task.poi === 'restaurant' && task.restaurantFoodType && (
                <View style={[styles.catChip, { backgroundColor: palette.surface2, borderColor: palette.line }]}>
                  <Text style={[styles.catLabel, { color: palette.muted }]}>{restaurantFoodTypeDisplayLabel(task.restaurantFoodType, language)}</Text>
                </View>
              )}

              {task.tripId && <TripTag a11y={tripA11y} />}
              <FriendTag task={task} />
              {/* Birthday glyph (KAN-248) — quiet, no chip background, just the icon */}
              {task.kind === 'birthday' && (
                <View
                  testID="birthday-cake-icon"
                  accessible
                  accessibilityLabel={COPY.taskFormScreen.birthdayToggleLabel}>
                  <CakeIcon color={cat?.color ?? palette.muted} size={14} />
                </View>
              )}

            </View>
          </View>

          {/* Trailing: scheduled time + far-away indicator + pending-sync dot */}
          {(task.time || task.pendingSync || isFar) ? (
            <View style={styles.trailing}>
              {task.time ? (
                <Text style={[styles.time, { color: palette.muted }]}>
                  {task.time}
                </Text>
              ) : null}
              {isFar && task.poi ? <PlacePill task={task} closed={closedNearby} /> : null}
              {task.pendingSync ? (
                <View
                  style={[styles.syncDot, { backgroundColor: palette.faint }]}
                  accessibilityLabel={COPY.taskRow.syncingA11y}
                  accessibilityRole="none"
                />
              ) : null}
            </View>
          ) : null}
        </Pressable>
      </GestureDetector>
    </View>
  );
}

// Memoized: the Today list re-renders whenever proximity data (poiPlaces /
// nearbyPoiType) changes. Without memo, every row rebuilt its ~5 shared values
// and SVG on each of those updates (KAN-156 render storm). With stable props
// from TodayScreen, rows now only re-render when their own data changes.
export default React.memo(TaskRow);

const styles = StyleSheet.create({
  row: {
    flexDirection:  'row',
    alignItems:     'center',
    paddingVertical: 14,
    gap:            12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: {
    flex:          1,
    flexDirection: 'row',
    alignItems:    'center',
    gap:           12,
  },
  content: {
    flex: 1,
    gap:  6,
  },
  titleWrapper: {
    position:  'relative',
    alignSelf: 'flex-start',
  },
  // absoluteFill, never clipped: the bristles reach a little past the title.
  titlePaint: StyleSheet.absoluteFill,
  title: {
    fontSize:   15,
    fontFamily: 'Geist-Regular',
    lineHeight: 20,
  },
  things: { fontSize: 12.5, lineHeight: 17, fontFamily: 'Geist-Regular', fontVariant: ['tabular-nums'] },
  chips: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    alignItems:    'center',
    gap:           6,
  },
  catChip: {
    paddingHorizontal: 8,
    paddingVertical:   3,
    borderRadius:      9999,
    borderWidth:       StyleSheet.hairlineWidth,
  },
  tripTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  friendTag: { flexShrink: 1 },
  tripTagLabel: { fontSize: 12, fontWeight: '500', fontFamily: 'Geist-Medium' },
  catLabel: {
    fontSize:   11,
    fontWeight: '600',
    fontFamily: 'Geist-SemiBold',
  },
  time: {
    fontSize:    12,
    fontFamily:  'Geist-Regular',
    fontVariant: ['tabular-nums'],
    alignSelf:   'flex-start',
    paddingTop:  1,
  },
  trailing: {
    alignItems: 'flex-end',
    gap:        4,
  },
  syncDot: {
    width:        5,
    height:       5,
    borderRadius: 9999,
    alignSelf:    'flex-end',
  },
});
