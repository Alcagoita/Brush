/**
 * GoOutSheetBody — KAN-414
 *
 * The Go out body: the card being made. Renders DayCard in its `making`
 * state — the sheet is the card — with the place field, the lines and the
 * app's answer under each. All logic lives in useGoOut.
 *
 * Slots left for later tickets, not rendered here: "Not sure where?"
 * (KAN-528) under the place field, "Tell me that morning" (KAN-530) above
 * the action.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { COPY } from '../../constants/copy';
import { localPoiLabel } from '../../services/poiTypeCache';
import { isCatalogPoiType, poiCatalogLabel } from '../../types';
import { todayISO } from '../../utils/date';
import { CheckIcon, CloseIcon, PlusIcon } from '../AppIcon';
import MiniCalendar from '../MiniCalendar';
import DayCard, { DayCardFooterText } from './DayCard';
import DayLine from './DayLine';
import type { useGoOut } from '../../hooks/useGoOut';
import type { OutingWindow } from '../../types';

/** A place type's name, as the add sheet shows it. */
function placeTypeLabel(type: string): string {
  return isCatalogPoiType(type) ? poiCatalogLabel(type) : localPoiLabel(type);
}

type GoOut = ReturnType<typeof useGoOut>;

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
  const { palette } = useTheme();
  const placeRef = useRef<TextInput>(null);
  useEffect(() => {
    if (active) { placeRef.current?.focus(); }
  }, [active]);
  const [lineDraft, setLineDraft] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [bringOpen, setBringOpen] = useState(false);
  const {
    query, setQuery, suggestions, selectPlace,
    place, here, date, setDate, timeWindow, setTimeWindow,
    lines, addLine, removeLine, answerFor,
    offered, ticked, toggleTick, canSave, save,
  } = goOut;

  const caption = here
    ? undefined
    : timeWindow
      ? WINDOWS.find(w => w.key === timeWindow)?.label()
      : COPY.newTaskSheet.timePlaceholder;

  const submitLine = () => {
    if (!lineDraft.trim()) { return; }
    addLine(lineDraft);
    setLineDraft('');
  };

  return (
    <View style={styles.root}>
      <DayCard
        state="making"
        date={date}
        place={place?.name ?? COPY.goOut.title}
        caption={place ? caption : undefined}
        onPressDate={here ? undefined : () => setCalendarOpen(open => !open)}
        footer={place ? (
          <DayCardFooterText>{here ? COPY.goOut.footerHere : COPY.goOut.footerAhead}</DayCardFooterText>
        ) : undefined}>

        {calendarOpen && !here ? (
          <MiniCalendar
            value={date}
            minimumDate={todayISO()}
            onChange={iso => { setDate(iso); setCalendarOpen(false); }}
          />
        ) : null}

        <TextInput
          ref={placeRef}
          testID="go-out-place"
          value={query}
          onChangeText={setQuery}
          placeholder={COPY.goOut.placeholder}
          placeholderTextColor={palette.faint}
          accessibilityLabel={COPY.goOut.title}
          style={[styles.input, { color: palette.text, borderColor: palette.dayPaperLine }]}
        />
        {suggestions.length > 0 ? (
          <View style={[styles.suggestions, { borderColor: palette.dayPaperLine }]}>
            {suggestions.map(s => (
              <Pressable
                key={s.placeId}
                testID="go-out-suggestion"
                onPress={() => selectPlace(s)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.suggestion, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.suggestionName, { color: palette.text }]}>{s.name}</Text>
                {s.address ? <Text style={[styles.small, { color: palette.muted }]}>{s.address}</Text> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
        {/* KAN-528 slot: "Not sure where?" goes here. */}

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

      {/* KAN-530 slot: "Tell me that morning" goes here. */}

      {place ? (
        <Pressable
          testID="go-out-keep"
          onPress={save}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          style={[styles.keep, { backgroundColor: palette.text }, !canSave && styles.keepDisabled]}>
          <Text style={[styles.keepLabel, { color: palette.bg }]}>{COPY.goOut.keep}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  input: {
    marginTop:         12,
    height:            44,
    borderWidth:       1,
    borderRadius:      radius.chip,
    paddingHorizontal: 12,
    fontSize:          15,
    fontFamily:        fonts.families.regular,
  },
  suggestions: { marginTop: 6, borderWidth: 1, borderRadius: radius.chip },
  suggestion: { paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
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
  keep: { height: 52, marginHorizontal: 16, borderRadius: radius.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  keepDisabled: { opacity: 0.5 },
  keepLabel: { fontSize: 16, fontFamily: fonts.families.semibold },
});
