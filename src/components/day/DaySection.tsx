/**
 * DaySection — KAN-415, KAN-416
 *
 * Today's section for a day out: the day card in its live state, above the
 * task list. The head row (date block, place, window) explains why these
 * things come first and opens the day. Lines brushed today stay, struck,
 * above the open ones. No count, no fraction, no bar: the strokes are the
 * only picture of progress. Keepsakes sit below the lines, quiet, with no
 * circle and no stroke: they are never brushed.
 *
 * Once the day has ended the same card turns into its memory, in place — the
 * section's slot is never empty (KAN-416). The memory says only what the app
 * knows: what was brushed, and the places the user was near. Its footer asks
 * once, "Anything else from today?", and lets the user count keepsakes. There
 * is no close button, and no target on any count.
 *
 * KAN-566: a day the user is still at runs past midnight. After midnight its
 * caption says since when ("Since yesterday evening"), from the arrival, and
 * a memory shown on a later date asks about its weekday ("Anything else from
 * Saturday?").
 *
 * KAN-566: once a fix finds the user beyond 3 km, the live card asks under
 * its head row, "Looks like you've left Belém. Is that the day?". Never a
 * pop-up; ignoring it changes nothing.
 *
 * Fades in over seconds, not frames (opacity only, KAN-157); Reanimated skips
 * it when Reduce Motion is on.
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { COPY } from '../../constants/copy';
import { useTheme } from '../../theme';
import { fonts } from '../../theme/tokens';
import type { Outing, Task } from '../../types';
import { dayPart, weekdayOf, writeDayMemory } from '../../services/dayMemory';
import type { ClusterLeisureSuggestion } from '../../services/clusterLeisure';
import { displayPlaceName } from '../../services/poiName';
import { PlusIcon } from '../AppIcon';
import DayCard, { DayCardFooterText, DayCardText } from './DayCard';
import DayLine from './DayLine';
import DayShareButton from './DayShareButton';
import { KeepsakeLine } from './KeepsakeLine';
import { placeTypeLabel } from './placeTypeLabel';

/** How long the section, and its change into the memory, take to appear. */
export const DAY_SECTION_FADE_MS = 1200;

/** Under the place while live: the window, or since when once past midnight. */
export function dayLiveCaption(day: Pick<Outing, 'date' | 'window' | 'arrivedAt'>, today: string): string {
  if (day.date < today && day.arrivedAt) {
    return COPY.dayLive.sinceYesterday(dayPart(day.arrivedAt.toDate().getHours()));
  }
  switch (day.window) {
    case 'morning':   return COPY.dayLive.windowMorning;
    case 'afternoon': return COPY.dayLive.windowAfternoon;
    case 'evening':   return COPY.dayLive.windowEvening;
    case 'allDay':    return COPY.dayLive.windowAllDay;
    default:          return COPY.dayLive.noWindow;
  }
}

interface DaySectionProps {
  day: Outing;
  /** Today's local date (YYYY-MM-DD): past midnight, the day's date is not it. */
  today: string;
  state: 'live' | 'ended';
  lines: Task[];
  keepsakes?: Task[];
  onToggle: (taskId: string, done: boolean) => void;
  onOpen: () => void;
  onAddKeepsake?: (title: string) => Promise<void>;
  onKeepsakeCount?: (taskId: string, count: number) => void;
  onAnswer?: () => void;
  /** KAN-566: the user seems to have left; ask whether that's the day. */
  leftAsked?: boolean;
  onLeftAnswer?: (ended: boolean) => void;
  /** KAN-418: the one landmark right where the user stands, or none. */
  landmark?: ClusterLeisureSuggestion | null;
  onDismissLandmark?: () => void;
}

export default function DaySection({
  day,
  today,
  state,
  lines,
  keepsakes = [],
  onToggle,
  onOpen,
  onAddKeepsake,
  onKeepsakeCount,
  onAnswer,
  leftAsked = false,
  onLeftAnswer,
  landmark = null,
  onDismissLandmark,
}: DaySectionProps) {
  const { palette } = useTheme();
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState('');

  if (state === 'live') {
    return (
      <Animated.View testID="day-section" entering={FadeIn.duration(DAY_SECTION_FADE_MS)} style={styles.wrap}>
        <DayCard
          state="live"
          date={day.date}
          place={day.destination}
          caption={dayLiveCaption(day, today)}
          onPressHead={onOpen}>
          {leftAsked && onLeftAnswer ? (
            <View testID="day-left-question" style={[styles.leftQuestion, { borderTopColor: palette.dayPaperLine }]}>
              <DayCardText>{COPY.dayLive.leftQuestion(day.destination)}</DayCardText>
              <View style={styles.leftAnswers}>
                <Pressable
                  testID="day-left-end"
                  onPress={() => onLeftAnswer(true)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.leftAnswer, { opacity: pressed ? 0.6 : 1 }]}>
                  <Text style={[styles.answeredLabel, { color: palette.text }]}>{COPY.dayLive.end}</Text>
                </Pressable>
                <Pressable
                  testID="day-left-not-yet"
                  onPress={() => onLeftAnswer(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.leftAnswer, { opacity: pressed ? 0.6 : 1 }]}>
                  <Text style={[styles.answeredLabel, { color: palette.muted }]}>{COPY.dayLive.notYet}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          {lines.map(line => (
            <DayLine
              key={line.id}
              title={line.title}
              sub={line.poi ? placeTypeLabel(line.poi) : undefined}
              brushed={line.done}
              onToggle={() => onToggle(line.id, !line.done)}
            />
          ))}
          {keepsakes.map(keepsake => <KeepsakeLine key={keepsake.id} keepsake={keepsake} counting={false} />)}
          {landmark && !leftAsked && onDismissLandmark ? (
            <Animated.View
              testID="day-landmark"
              entering={FadeIn.duration(DAY_SECTION_FADE_MS)}
              style={[styles.landmark, { borderTopColor: palette.dayPaperLine }]}>
              <DayCardText muted>{COPY.dayLive.landmarkLine(displayPlaceName(landmark.place))}</DayCardText>
              <Pressable
                testID="day-landmark-dismiss"
                onPress={onDismissLandmark}
                accessibilityRole="button"
                accessibilityLabel={COPY.dayLive.landmarkDismissA11y(displayPlaceName(landmark.place))}
                style={({ pressed }) => [styles.leftAnswer, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.answeredLabel, { color: palette.text }]}>{COPY.dayLive.landmarkDismiss}</Text>
              </Pressable>
            </Animated.View>
          ) : null}
        </DayCard>
      </Animated.View>
    );
  }

  // Ended: the same card, now the memory.
  const memory = writeDayMemory(day, lines, day.nearPlaces ?? []);
  const answered = day.keepsakesAnswered === true;
  const shownKeepsakes = asking ? keepsakes : keepsakes.filter(k => (k.keepsakeCount ?? 0) > 0);

  const addKeepsake = async () => {
    const title = draft.trim();
    if (!title || !onAddKeepsake) { return; }
    setDraft('');
    try {
      await onAddKeepsake(title);
    } catch (err) {
      console.warn('[DaySection] keepsake add failed', err);
      setDraft(current => current || title);
    }
  };

  const finish = () => {
    setAsking(false);
    onAnswer?.();
  };

  return (
    <Animated.View testID="day-section" entering={FadeIn.duration(DAY_SECTION_FADE_MS)} style={styles.wrap}>
      <DayCard
        state="memory"
        date={day.date}
        place={day.destination}
        caption={memory.caption}
        footer={!asking ? (
          <>
            {!answered ? (
              <Pressable
                testID="day-memory-question"
                onPress={() => setAsking(true)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.question, { opacity: pressed ? 0.6 : 1 }]}>
                <DayCardFooterText>
                  {day.date === today ? COPY.dayMemory.question : COPY.dayMemory.questionOn(weekdayOf(day.date))}
                </DayCardFooterText>
              </Pressable>
            ) : null}
            <DayShareButton day={day} lines={lines} keepsakes={keepsakes.filter(k => (k.keepsakeCount ?? 0) > 0)} />
          </>
        ) : undefined}>
        <Animated.View testID="day-memory" entering={FadeIn.duration(DAY_SECTION_FADE_MS)}>
          {memory.text ? (
            <View style={[styles.memoryText, { borderTopColor: palette.dayPaperLine }]}>
              <DayCardText>{memory.text}</DayCardText>
            </View>
          ) : null}
          {shownKeepsakes.map(keepsake => (
            <KeepsakeLine key={keepsake.id} keepsake={keepsake} counting={asking} onCount={onKeepsakeCount} />
          ))}
          {asking ? (
            <>
              <View style={[styles.addRow, { borderTopColor: palette.dayPaperLine }]}>
                <TextInput
                  testID="keepsake-add"
                  value={draft}
                  onChangeText={setDraft}
                  onSubmitEditing={() => { void addKeepsake(); }}
                  returnKeyType="done"
                  placeholder={COPY.dayMemory.keepsakePlaceholder}
                  placeholderTextColor={palette.muted}
                  style={[styles.input, { color: palette.text }]}
                />
                <Pressable
                  testID="keepsake-add-button"
                  onPress={() => { void addKeepsake(); }}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.dayMemory.addKeepsakeA11y}
                  style={styles.stepper}>
                  <PlusIcon color={palette.text} size={20} />
                </Pressable>
              </View>
              <Pressable
                testID="day-memory-answered"
                onPress={finish}
                accessibilityRole="button"
                style={({ pressed }) => [styles.answered, { borderTopColor: palette.dayPaperLine, opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.answeredLabel, { color: palette.text }]}>{COPY.dayMemory.answered}</Text>
              </Pressable>
            </>
          ) : null}
        </Animated.View>
      </DayCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 22,
    marginTop:        14,
  },
  leftQuestion: {
    borderTopWidth: 1,
    paddingTop:     8,
  },
  landmark: {
    borderTopWidth: 1,
    paddingTop:     8,
  },
  leftAnswers: {
    flexDirection: 'row',
    gap:           16,
  },
  leftAnswer: {
    minHeight:      44,
    justifyContent: 'center',
  },
  memoryText: {
    borderTopWidth:  1,
    paddingVertical: 8,
  },
  stepper: {
    minWidth:       44,
    minHeight:      44,
    alignItems:     'center',
    justifyContent: 'center',
  },
  addRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            8,
    borderTopWidth: 1,
    minHeight:      44,
  },
  input: {
    flex:            1,
    fontSize:        14.5,
    fontFamily:      fonts.families.regular,
    paddingVertical: 10,
  },
  question: {
    minHeight:      44,
    justifyContent: 'center',
  },
  answered: {
    borderTopWidth: 1,
    minHeight:      44,
    justifyContent: 'center',
  },
  answeredLabel: {
    fontSize:   14.5,
    fontFamily: fonts.families.medium,
  },
});
