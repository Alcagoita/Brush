/**
 * GoOutSheetBody — KAN-414
 *
 * The Go out body: the card being made. The place field comes first; once a
 * place is picked it folds into the card's head, and tapping the name brings
 * the field back (KAN-526). Renders DayCard in its `making` state — the sheet
 * is the card — with the lines and the app's answer under each. All logic
 * lives in useGoOut.
 *
 * KAN-528: nothing is focused on open. Two equal rows ask "I know where"
 * (the place field) or "Not sure where?" (the find screen, inside the card:
 * kinds, a reach, and up to three areas). Three modes: choose, know, find.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { COPY } from '../../constants/copy';
import { placeTypeLabel } from './placeTypeLabel';
import { addLocalDays, dayDateParts, todayISO } from '../../utils/date';
import { CheckIcon, CloseIcon, PlusIcon } from '../AppIcon';
import { useFindWhere } from '../../hooks/useFindWhere';
import { logTap } from '../../services/analytics';
import { FIND_BASE_KINDS, FIND_MAX_KINDS, FIND_MORE_KINDS, FIND_REACH_MAX_M, areaRow, reachLine, stepReach } from '../../services/findWhere';
import ReachSlider from './ReachSlider';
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
  /** The sheet header's back chevron: set while the find screen is open. */
  onBackChange?: (back: (() => void) | null) => void;
}

type Mode = 'choose' | 'know' | 'find';

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export default function GoOutSheetBody({ goOut, active, onBackChange }: GoOutSheetBodyProps) {
  const { palette, language } = useTheme();
  const placeRef = useRef<TextInput>(null);
  const [lineDraft, setLineDraft] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [bringOpen, setBringOpen] = useState(false);
  const [reachOpen, setReachOpen] = useState(false);
  const [offlineNote, setOfflineNote] = useState(false);
  const {
    query, setQuery, suggestions, selectPlace, selectArea, clearPlace,
    place, here, placeLocked, date, setDate, timeWindow, setTimeWindow,
    lines, addLine, removeLine, answerFor,
    notifyMorning, setNotifyMorning, morningOffered, offered, ticked, toggleTick, canSave, save, loadFailed, retryLoad,
  } = goOut;
  const find = useFindWhere();
  // Opened with a place or a prefill (edit, KAN-526): the field is already the answer.
  const [mode, setMode] = useState<Mode>(() => (place || query ? 'know' : 'choose'));

  // A place from anywhere (edit load, a chosen area) means the card is being made.
  useEffect(() => { if (place) { setMode('know'); } }, [place]);
  // Only the field takes focus, and only in `know`: nothing is focused on open.
  useEffect(() => {
    if (active && mode === 'know' && !place) { placeRef.current?.focus(); }
  }, [active, mode, place]);

  const openFind = () => {
    setOfflineNote(false);
    find.retry();
    setMode('find');
    logTap('find_place_started');
  };
  // Where the place was chosen from, so back returns there: the find screen keeps its chips and answer.
  const via = useRef<'know' | 'find' | null>(null);
  const backToChoices = () => { setReachOpen(false); setMode('choose'); };
  const backFromPlace = () => {
    const from = via.current ?? 'know';
    clearPlace(from === 'know');
    setMode(from);
  };
  // The header's back chevron: from the find screen or the place field to the two choices,
  // and from a chosen place to where it was chosen. Not when the day is being edited.
  const canBackFromPlace = place != null && !placeLocked && via.current != null && !goOut.editing;
  useEffect(() => {
    if (!onBackChange) { return; }
    const back = place
      ? (canBackFromPlace ? backFromPlace : null)
      : (mode === 'find' || mode === 'know' ? backToChoices : null);
    onBackChange(back);
    return () => onBackChange(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, place, canBackFromPlace, onBackChange]);

  // Offline or a server failure: say so, and the place field takes over.
  useEffect(() => {
    if (find.status === 'failed' && mode === 'find') { setOfflineNote(true); setMode('know'); }
  }, [find.status, mode]);

  const showField = mode === 'know' && !place;

  const chooseArea = (row: ReturnType<typeof areaRow>) => {
    via.current = 'find';
    logTap('find_place_chosen', { kinds: find.answeredKinds.length, found: row.area.found.length, missing: row.area.missing.length });
    selectArea({ name: row.name, lat: row.area.lat, lng: row.area.lng }, find.answeredKinds);
  };

  const day = dayWord(date, language);
  const windowLabel = timeWindow && !here ? WINDOWS.find(w => w.key === timeWindow)?.label() : undefined;
  // Before a place the day fills the head's slot; after one it sits under the name.
  const caption = !place ? undefined : windowLabel ? `${day} · ${windowLabel}` : day;

  const choose = (suggestion: Parameters<GoOut['selectPlace']>[0]) => { via.current = 'know'; selectPlace(suggestion); };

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
      <DayCard
        state="making"
        date={date}
        place={!place ? day : place.name}
        caption={caption}
        onPressDate={here ? undefined : () => setCalendarOpen(open => !open)}
        dateOpen={calendarOpen && !here}
        // KAN-417: editing a day on its own date, the place stays as it is.
        onPressPlace={!place || placeLocked ? undefined : () => { setCalendarOpen(false); clearPlace(false); setMode('choose'); }}
        footer={place ? (
          <DayCardFooterText>{here ? COPY.goOut.footerHere : COPY.goOut.footerAhead}</DayCardFooterText>
        ) : undefined}>


        {!place && mode === 'choose' ? (
          <View style={styles.choices}>
            <Pressable
              testID="go-out-know"
              onPress={() => { setOfflineNote(false); setMode('know'); }}
              accessibilityRole="button"
              style={[styles.choice, { borderColor: palette.dayPaperLine }]}>
              <Text style={[styles.choiceTitle, { color: palette.text }]}>{COPY.goOut.find.knowTitle}</Text>
              <Text style={[styles.small, { color: palette.muted }]}>{COPY.goOut.find.knowSub}</Text>
            </Pressable>
            <Pressable
              testID="go-out-not-sure"
              onPress={openFind}
              accessibilityRole="button"
              style={[styles.choice, { borderColor: palette.dayPaperLine }]}>
              <Text style={[styles.choiceTitle, { color: palette.text }]}>{COPY.goOut.find.notSureTitle}</Text>
              <Text style={[styles.small, { color: palette.muted }]}>{COPY.goOut.find.notSureSub}</Text>
            </Pressable>
          </View>
        ) : null}

        {showField ? (
          <View style={styles.fieldWrap}>
            {offlineNote ? (
              <Text testID="go-out-offline" style={[styles.small, styles.note, { color: palette.muted }]}>{COPY.goOut.find.offline}</Text>
            ) : null}
            <TextInput
              ref={placeRef}
              testID="go-out-place"
              value={query}
              onChangeText={text => { setOfflineNote(false); setQuery(text); }}
              onBlur={() => { if (!place && !query.trim() && suggestions.length === 0) { setMode('choose'); } }}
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
          </View>
        ) : null}

        {!place && mode === 'find' ? (
          <View testID="go-out-find" style={styles.find}>
            <Text style={[styles.findQuestion, { color: palette.text }]}>{COPY.goOut.find.question}</Text>
            <View style={styles.findChips}>
              {[...FIND_BASE_KINDS, ...(find.moreOpen ? FIND_MORE_KINDS : [])].map(kind => {
                const selected = find.kinds.includes(kind);
                // At the Worker's limit of kinds only deselecting works.
                const atLimit = !selected && find.kinds.length >= FIND_MAX_KINDS;
                return (
                  <Pressable
                    key={kind}
                    testID={`go-out-kind-${kind}`}
                    onPress={() => find.toggleKind(kind)}
                    hitSlop={{ top: 2, bottom: 2 }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected, disabled: atLimit }}
                    style={[
                      atLimit && styles.dim,
                      styles.findChip,
                      selected
                        ? { backgroundColor: palette.text, borderColor: palette.text }
                        : { backgroundColor: palette.surface2, borderColor: palette.dayPaperLine },
                    ]}>
                    <Text style={[styles.findChipLabel, { color: selected ? palette.bg : palette.text }]}>
                      {cap(placeTypeLabel(kind))}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                testID="go-out-kind-more"
                onPress={() => find.setMoreOpen(!find.moreOpen)}
                hitSlop={{ top: 2, bottom: 2 }}
                accessibilityRole="button"
                accessibilityState={{ expanded: find.moreOpen }}
                style={[styles.findChip, { borderColor: palette.dayPaperLine }]}>
                <Text style={[styles.findChipLabel, { color: palette.muted }]}>
                  {find.moreOpen ? COPY.goOut.find.fewer : COPY.goOut.find.more}
                </Text>
              </Pressable>
            </View>

            {/* The reach is a setting of the question, so it sits under the chips. */}
            <View style={styles.reachRow}>
              <Text testID="go-out-reach-line" style={[styles.reachText, { color: palette.muted }]}>
                {reachLine(find.reach, null, find.floor)}
              </Text>
              <Pressable
                testID="go-out-reach-toggle"
                onPress={() => setReachOpen(open => !open)}
                accessibilityRole="button"
                accessibilityState={{ expanded: reachOpen }}
                style={styles.reachAction}>
                <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.goOut.find.reachAction}</Text>
              </Pressable>
            </View>
            {reachOpen ? <ReachSlider value={find.reach} floor={find.floor} onChange={find.setReach} /> : null}

            {find.floor > 0 ? (
              <Pressable testID="go-out-include-closer" onPress={find.includeTheCloser} accessibilityRole="button" style={styles.action}>
                <Text style={[styles.actionLabel, { color: palette.muted }]}>{COPY.goOut.find.reachCloser}</Text>
              </Pressable>
            ) : null}

            <Text style={[styles.waitLine, { color: palette.muted }]}>{COPY.goOut.find.takesLonger}</Text>

            {find.kinds.length > 0 ? (
              <View style={[styles.answers, { borderTopColor: palette.dayPaperLine }]}>
                <View style={find.pending && find.rows.length > 0 ? styles.dim : undefined}>
                  {find.rows.map((area, index) => {
                    const row = areaRow(area, find.answeredKinds.length, kind => placeTypeLabel(kind).toLowerCase());
                    return (
                      <Pressable
                        key={row.id}
                        testID={`go-out-area-${row.id}`}
                        onPress={() => chooseArea(row)}
                        accessibilityRole="button"
                        accessibilityLabel={COPY.goOut.find.areaA11y(row.area.city ? `${row.name}, ${row.area.city}` : row.name, row.line)}
                        style={[styles.areaRow, index > 0 && { borderTopWidth: 1, borderTopColor: palette.dayPaperLine }]}>
                        <Text style={[styles.areaName, { color: palette.text }]} numberOfLines={2}>
                          {row.name}
                          {row.cityAfterName ? <Text style={{ color: palette.muted, fontFamily: fonts.families.regular }}>{`, ${row.cityAfterName}`}</Text> : null}
                        </Text>
                        <Text style={[styles.areaLine, { color: palette.text }]}>{row.line}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                {find.slow ? (
                  <Text testID="go-out-still-looking" style={[styles.note13, { color: palette.muted }]}>{COPY.goOut.find.stillLooking}</Text>
                ) : null}

                {find.status === 'empty' && !find.pending ? (
                  <View style={styles.none}>
                    <Text testID="go-out-none" style={[styles.areaLine, { color: palette.text }]}>
                      {find.floor > 0
                        ? COPY.goOut.find.noneBand(Math.round(find.floor / 1000), Math.round(find.reach / 1000), find.reach >= FIND_REACH_MAX_M)
                        : COPY.goOut.find.noneNearby}
                    </Text>
                    {find.floor > 0 ? (
                      <>
                        {find.reach < FIND_REACH_MAX_M ? (
                          <Pressable testID="go-out-look-further" onPress={() => find.setReach(stepReach(find.reach, 1))} accessibilityRole="button" style={styles.action}>
                            <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.goOut.find.reachFurther}</Text>
                          </Pressable>
                        ) : null}
                        <Pressable testID="go-out-none-closer" onPress={find.includeTheCloser} accessibilityRole="button" style={styles.action}>
                          <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.goOut.find.reachCloser}</Text>
                        </Pressable>
                      </>
                    ) : null}
                    <Pressable
                      testID="go-out-none-know"
                      onPress={() => { setMode('know'); }}
                      accessibilityRole="button"
                      style={[styles.choice, { borderColor: palette.dayPaperLine }]}>
                      <Text style={[styles.choiceTitle, { color: palette.text }]}>{COPY.goOut.find.knowTitle}</Text>
                      <Text style={[styles.small, { color: palette.muted }]}>{COPY.goOut.find.knowSub}</Text>
                    </Pressable>
                  </View>
                ) : null}

                {find.rows.length > 0 ? (
                  <View style={styles.actions}>
                    {find.canShowOther ? (
                      <Pressable testID="go-out-other-areas" onPress={find.showOther} accessibilityRole="button" style={styles.action}>
                        <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.goOut.find.otherAreas}</Text>
                      </Pressable>
                    ) : null}
                    {find.pageIndex > 0 ? (
                      <Pressable testID="go-out-back-to-first" onPress={find.backToFirst} accessibilityRole="button" style={styles.action}>
                        <Text style={[styles.actionLabel, { color: palette.muted }]}>{COPY.goOut.find.backToFirst}</Text>
                      </Pressable>
                    ) : null}
                    {find.endedShort ? (
                      <Text testID="go-out-thats-all" style={[styles.note13, { color: palette.muted }]}>{COPY.goOut.find.thatsAll}</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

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
                    hitSlop={{ top: 2, bottom: 2 }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[
                      styles.findChip,
                      selected
                        ? { backgroundColor: palette.text, borderColor: palette.text }
                        : { backgroundColor: palette.surface2, borderColor: palette.dayPaperLine },
                    ]}>
                    <Text style={[styles.findChipLabel, { color: selected ? palette.bg : palette.text }]}>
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
  fieldWrap: { paddingTop: 4 },
  note: { marginBottom: 8 },
  choices: { gap: 10, paddingTop: 4 },
  choice: { borderWidth: 1, borderRadius: radius.ctaBtn, minHeight: 64, paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center', gap: 2 },
  choiceTitle: { fontSize: 16, fontFamily: fonts.families.medium },
  // KAN-528: To do's rhythm (20 between blocks), not a slab of 6 and 10 pt gaps.
  find: { paddingTop: 8, paddingBottom: 8 },
  findQuestion: { fontSize: 15, fontFamily: fonts.families.medium, letterSpacing: -0.15, marginBottom: 12 },
  findChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  findChip: { borderWidth: 1, borderRadius: radius.chip, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  findChipLabel: { fontSize: 14, fontFamily: fonts.families.medium },
  reachRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, minHeight: 44 },
  reachText: { flex: 1, fontSize: 13.5, lineHeight: 19, fontFamily: fonts.families.regular, fontVariant: ['tabular-nums'] },
  reachAction: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  waitLine: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular, marginTop: 4, marginBottom: 20 },
  answers: { borderTopWidth: 1 },
  dim: { opacity: 0.6 },
  areaRow: { minHeight: 64, justifyContent: 'center', paddingVertical: 12, gap: 3 },
  areaName: { fontSize: 16, fontFamily: fonts.families.medium },
  areaLine: { fontSize: 13.5, lineHeight: 19, fontFamily: fonts.families.regular, fontVariant: ['tabular-nums'] },
  note13: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular, marginTop: 8 },
  none: { paddingTop: 12, gap: 4 },
  actions: { marginTop: 4 },
  action: { minHeight: 44, justifyContent: 'center' },
  actionLabel: { fontSize: 14, fontFamily: fonts.families.medium },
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
  // KAN-528 spacing: To do's rhythm (20 between blocks, 40 pt chips), the same as the find screen.
  when: { marginTop: 20, marginBottom: 12, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: radius.chip, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  chipLabel: { fontSize: 14, fontFamily: fonts.families.medium },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineBody: { flex: 1 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, minHeight: 52, marginTop: 4 },
  lineInput: { flex: 1, fontSize: 15, fontFamily: fonts.families.regular, paddingVertical: 14 },
  bring: { borderTopWidth: 1, marginTop: 8, paddingTop: 8, gap: 4 },
  bringLabel: { fontSize: 15, fontFamily: fonts.families.medium, paddingVertical: 12 },
  tickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  tickBox: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tickTitle: { flex: 1, fontSize: 14.5, fontFamily: fonts.families.regular },
  morningRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginHorizontal: 16, minHeight: 44 },
  morningLabel: { flex: 1, fontSize: 14.5, fontFamily: fonts.families.regular },
  keep: { height: 52, marginTop: 20, marginHorizontal: 16, borderRadius: radius.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  keepLabel: { fontSize: 16, fontFamily: fonts.families.semibold },
});
