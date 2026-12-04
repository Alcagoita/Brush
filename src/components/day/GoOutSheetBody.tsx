/**
 * GoOutSheetBody — KAN-414
 *
 * The Go out body: the card being made. The place field comes first; once a
 * place is picked it folds into the card's head, and tapping the name brings
 * the field back (KAN-526). Renders DayCard in its `making` state — the sheet
 * is the card — with the lines and the app's answer under each. All logic
 * lives in useGoOut.
 *
 * Slot left for a later ticket, not rendered here: "Not sure where?"
 * (KAN-528) under the place field.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { COPY } from '../../constants/copy';
import { placeTypeLabel } from './placeTypeLabel';
import { addLocalDays, dayDateParts, todayISO } from '../../utils/date';
import { CheckIcon, CloseIcon, PlusIcon } from '../AppIcon';
import MiniCalendar from '../MiniCalendar';
import DayCard, { DayCardFooterText } from './DayCard';
import DayLine from './DayLine';
import type { useGoOut } from '../../hooks/useGoOut';
import type { OutingWindow } from '../../types';

type GoOut = ReturnType<typeof useGoOut>;

/** The day in words beside the date block: "Today", "Tomorrow", or the full date. */
export function dayWord(iso: string, language: 'en' | 'pt-PT'): string {
  const today = todayISO();
  if (iso === today) { return COPY.goOut.dayToday; }
  if (iso === addLocalDays(today, 1)) { return COPY.goOut.dayTomorrow; }
  const { full } = dayDateParts(iso, language);
  return full.charAt(0).toUpperCase() + full.slice(1);
}

/** At most this many place suggestions, like the store-brand picker. */
const MAX_SUGGESTIONS = 5;

const WINDOWS: { key: OutingWindow; label: () => string }[] = [
  { key: 'morning',   label: () => COPY.goOut.windowMorning },
  { key: 'afternoon', label: () => COPY.goOut.windowAfternoon },
  { key: 'evening',   label: () => COPY.goOut.windowEvening },
  { key: 'allDay',    label: () => COPY.goOut.windowAllDay },
];

interface GoOutSheetBodyProps {
  goOut: GoOut;
  /** In the add sheet (KAN-526): each time this turns true, the place field
   *  takes focus, so the keyboard stays up across a tab switch. */
  active?: boolean;
}

export default function GoOutSheetBody({ goOut, active }: GoOutSheetBodyProps) {
  const { palette, language } = useTheme();
  const placeRef = useRef<TextInput>(null);
  useEffect(() => {
    if (active) { placeRef.current?.focus(); }
  }, [active]);
  // The name in the head was tapped: the field is back, holding the place.
  const [editingPlace, setEditingPlace] = useState(false);
  const [lineDraft, setLineDraft] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [bringOpen, setBringOpen] = useState(false);
  const {
    query, setQuery, suggestions, selectPlace,
    place, here, placeLocked, date, setDate, timeWindow, setTimeWindow,
    lines, addLine, removeLine, answerFor,
    notifyMorning, setNotifyMorning, morningOffered, offered, ticked, toggleTick, canSave, save, loadFailed, retryLoad,
  } = goOut;

  const showField = !place || editingPlace;
  useEffect(() => {
    if (editingPlace) { placeRef.current?.focus(); }
  }, [editingPlace]);

  const day = dayWord(date, language);
  const windowLabel = timeWindow && !here ? WINDOWS.find(w => w.key === timeWindow)?.label() : undefined;
  // Before a place the day fills the head's slot; after one it sits under the name.
  const caption = showField ? undefined : windowLabel ? `${day} · ${windowLabel}` : day;

  const choose = (suggestion: Parameters<GoOut['selectPlace']>[0]) => {
    selectPlace(suggestion);
    setEditingPlace(false);
  };

  const submitLine = () => {
    if (!lineDraft.trim()) { return; }
    addLine(lineDraft);
    setLineDraft('');
  };

  // KAN-417: the day being edited could not be read.
  if (loadFailed) {
    return (
      <View style={[styles.root, styles.failed]}>
        <Text style={[styles.failedText, { color: palette.muted }]} accessibilityRole="alert">{COPY.dayLive.loadFailed}</Text>
        <Pressable
          testID="go-out-retry"
          onPress={retryLoad}
          accessibilityRole="button"
          style={[styles.retry, { borderColor: palette.line }]}>
          <Text style={[styles.retryLabel, { color: palette.text }]}>{COPY.today.retry}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {showField ? (
        <View style={styles.fieldWrap}>
          <TextInput
            ref={placeRef}
            testID="go-out-place"
            value={query}
            onChangeText={setQuery}
            onBlur={() => { if (place) { setEditingPlace(false); } }}
            placeholder={COPY.goOut.placeholder}
            placeholderTextColor={palette.muted}
            accessibilityLabel={COPY.goOut.title}
            style={[styles.input, { color: palette.text, backgroundColor: palette.surface, borderColor: palette.line }]}
          />
          {suggestions.length > 0 ? (
            <View style={[styles.suggestions, { backgroundColor: palette.surface, borderColor: palette.line }]}>
              {suggestions.slice(0, MAX_SUGGESTIONS).map(s => (
                <Pressable
                  key={s.placeId}
                  testID="go-out-suggestion"
                  onPress={() => choose(s)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: palette.surface2 }]}>
                  <Text style={[styles.suggestionName, { color: palette.text }]} numberOfLines={1}>{s.name}</Text>
                  {s.address ? (
                    <Text style={[styles.small, { color: palette.muted }]} numberOfLines={1}>{s.address}</Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}
          {/* KAN-528 slot: "Not sure where?" goes here. */}
        </View>
      ) : null}

      <DayCard
        state="making"
        date={date}
        place={showField || !place ? day : place.name}
        caption={caption}
        onPressDate={here ? undefined : () => setCalendarOpen(open => !open)}
        dateOpen={calendarOpen && !here}
        // KAN-417: editing a day on its own date, the place stays as it is.
        onPressPlace={showField || placeLocked ? undefined : () => { setCalendarOpen(false); setEditingPlace(true); }}
        footer={place ? (
          <DayCardFooterText>{here ? COPY.goOut.footerHere : COPY.goOut.footerAhead}</DayCardFooterText>
        ) : undefined}>

        {calendarOpen && !here ? (
          <MiniCalendar
            ink
            value={date}
            minimumDate={todayISO()}
            onChange={iso => { setDate(iso); setCalendarOpen(false); }}
          />
        ) : null}

        {place && !here ? (
          <View testID="go-out-when" style={styles.when}>
            <Text style={[styles.small, { color: palette.muted }]}>{COPY.newTaskSheet.timeQuestion}</Text>
            <View style={styles.chips}>
              {WINDOWS.map(w => {
                const selected = timeWindow === w.key;
                return (
                  <Pressable
                    key={w.key}
                    onPress={() => setTimeWindow(selected ? undefined : w.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[
                      styles.chip,
                      { borderColor: selected ? palette.text : palette.dayPaperLine },
                    ]}>
                    <Text style={[styles.chipLabel, { color: selected ? palette.text : palette.muted }]}>
                      {w.label()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {place ? (
          <>
            {lines.map(line => (
              <View key={line.key} style={styles.lineRow}>
                <View style={styles.lineBody}>
                  <DayLine
                    title={line.title}
                    sub={line.poi ? answerFor(line, placeTypeLabel(line.poi)) : undefined}
                  />
                </View>
                <Pressable
                  onPress={() => removeLine(line.key)}
                  hitSlop={11}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.goOut.removeLineA11y(line.title)}>
                  <CloseIcon color={palette.muted} size={18} />
                </Pressable>
              </View>
            ))}

            <View style={[styles.addRow, { borderTopColor: palette.dayPaperLine }]}>
              <TextInput
                testID="go-out-line"
                value={lineDraft}
                onChangeText={setLineDraft}
                onSubmitEditing={submitLine}
                returnKeyType="done"
                placeholder={COPY.goOut.linePlaceholder}
                placeholderTextColor={palette.faint}
                style={[styles.lineInput, { color: palette.text }]}
              />
              <Pressable
                testID="go-out-add-line"
                onPress={submitLine}
                hitSlop={11}
                accessibilityRole="button"
                accessibilityLabel={COPY.goOut.addLineA11y}>
                <PlusIcon color={palette.text} size={20} />
              </Pressable>
            </View>

            {offered.length > 0 ? (
              <View style={[styles.bring, { borderTopColor: palette.dayPaperLine }]}>
                <Pressable
                  testID="go-out-bring-along"
                  onPress={() => setBringOpen(open => !open)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: bringOpen }}>
                  <Text style={[styles.bringLabel, { color: palette.text }]}>
                    {COPY.goOut.bringAlong(offered.length)}
                  </Text>
                </Pressable>
                {bringOpen ? offered.map(task => {
                  const on = ticked.has(task.id);
                  return (
                    <Pressable
                      key={task.id}
                      testID={`go-out-tick-${task.id}`}
                      onPress={() => toggleTick(task.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={COPY.goOut.bringAlongTickA11y(task.title)}
                      style={styles.tickRow}>
                      <View style={[styles.tickBox, { borderColor: on ? palette.text : palette.faint }]}>
                        {on ? <CheckIcon color={palette.text} size={14} /> : null}
                      </View>
                      <Text style={[styles.tickTitle, { color: palette.text }]}>{task.title}</Text>
                    </Pressable>
                  );
                }) : null}
              </View>
            ) : null}
          </>
        ) : null}
      </DayCard>

      {/* KAN-530 — one switch, off unless the user asks. Only for a day ahead:
          a day started now, or today's, has no morning to wait for. */}
      {morningOffered ? (
        <View style={styles.morningRow}>
          <Text style={[styles.morningLabel, { color: palette.text }]}>{COPY.goOut.tellMeMorning}</Text>
          <Switch
            testID="go-out-tell-morning"
            value={notifyMorning}
            onValueChange={on => { void setNotifyMorning(on); }}
            accessibilityLabel={COPY.goOut.tellMeMorning}
            trackColor={{ false: palette.line, true: palette.text }}
          />
        </View>
      ) : null}

      {/* Only there when it can save; while a save runs it stays, undimmed,
          and ignores a second tap. */}
      {place ? (
        <Pressable
          testID="go-out-keep"
          onPress={canSave ? save : undefined}
          accessibilityRole="button"
          style={[styles.keep, { backgroundColor: palette.text }]}>
          <Text style={[styles.keepLabel, { color: palette.bg }]}>{COPY.goOut.keep}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {},
  failed: { paddingHorizontal: 16, paddingTop: 8, gap: 12, alignItems: 'flex-start' },
  failedText: { fontSize: 14.5, fontFamily: fonts.families.regular },
  retry: { minHeight: 44, paddingHorizontal: 16, borderWidth: 1, borderRadius: radius.ctaBtn, justifyContent: 'center' },
  retryLabel: { fontSize: 14.5, fontFamily: fonts.families.medium },
  // Lines up with the card's own 16 pt padding.
  fieldWrap: { paddingHorizontal: 16 },
  // To do's title field (NewTaskSheet titleInput).
  input: {
    fontSize:          16,
    fontFamily:        fonts.families.regular,
    paddingHorizontal: 16,
    paddingVertical:   14,
    borderRadius:      radius.ctaBtn,
    borderWidth:       1,
  },
  // The store-brand picker's list (StoreBrandInput).
  suggestions: { marginTop: 6, borderWidth: 1, borderRadius: radius.ctaBtn, overflow: 'hidden' },
  suggestion: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  suggestionName: { fontSize: 15, fontFamily: fonts.families.medium },
  small: { fontSize: 12.5, lineHeight: 17, fontFamily: fonts.families.regular },
  when: { marginTop: 12, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: radius.chip, paddingHorizontal: 12, minHeight: 32, justifyContent: 'center' },
  chipLabel: { fontSize: 13, fontFamily: fonts.families.medium },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineBody: { flex: 1 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, minHeight: 44 },
  lineInput: { flex: 1, fontSize: 14.5, fontFamily: fonts.families.regular, paddingVertical: 10 },
  bring: { borderTopWidth: 1, paddingTop: 10, gap: 4 },
  bringLabel: { fontSize: 14, fontFamily: fonts.families.medium, paddingVertical: 4 },
  tickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  tickBox: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tickTitle: { flex: 1, fontSize: 14.5, fontFamily: fonts.families.regular },
  morningRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginHorizontal: 16, minHeight: 44 },
  morningLabel: { flex: 1, fontSize: 14.5, fontFamily: fonts.families.regular },
  keep: { height: 52, marginTop: 16, marginHorizontal: 16, borderRadius: radius.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  keepLabel: { fontSize: 16, fontFamily: fonts.families.semibold },
});
