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
 *
 * KAN-573: paper and ink. Fields and rows sit on `bg` over the paper, the
 * app's own lines speak in `tabBack`, and answers fade in when they arrive.
 */

import { PlaceSearchAction } from '../PlaceSearchAction';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import { useTheme } from '../../theme';
import { fonts, radius } from '../../theme/tokens';
import { COPY } from '../../constants/copy';
import { placeTypeLabel, placeTypeLabelSingular } from './placeTypeLabel';
import { addLocalDays, dayDateParts, todayISO } from '../../utils/date';
import { AreaIcon, CheckIcon, ChevronRightIcon, CloseIcon, PinIcon, PoiIcon } from '../AppIcon';
import FadeIn from './FadeIn';
import { useFindWhere } from '../../hooks/useFindWhere';
import { logTap } from '../../services/analytics';
import { FIND_BASE_KINDS, FIND_MAX_KINDS, FIND_MORE_KINDS, FIND_REACH_MAX_M, areaRow, reachLine, stepReach } from '../../services/findWhere';
import ReachSlider from './ReachSlider';
import MiniCalendar from '../MiniCalendar';
import DayCard, { DayCardFooterText } from './DayCard';
import DayLine from './DayLine';
import KindChips from './KindChips';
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
  /** In the add sheet: the sheet is closed but still there, so the field must not hold the cursor (KAN-677). */
  closed?: boolean;
  /** The sheet header's back chevron: set while the find screen is open. */
  onBackChange?: (back: (() => void) | null) => void;
}

type Mode = 'choose' | 'know' | 'find';

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** KAN-573: one of the two ways in, a filled row with an icon tile. */
function ChoiceRow({ testID, title, sub, Icon, onPress }: {
  testID: string;
  title: string;
  sub: string;
  Icon: typeof PinIcon;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.choice, { backgroundColor: palette.bg, borderColor: palette.dayPaperLine, opacity: pressed ? 0.6 : 1 }]}>
      <View style={[styles.choiceTile, { backgroundColor: palette.dayPaper }]}>
        <Icon color={palette.text} size={20} />
      </View>
      <View style={styles.choiceBody}>
        <Text style={[styles.choiceTitle, { color: palette.text }]}>{title}</Text>
        <Text style={[styles.choiceSub, { color: palette.tabBack }]} numberOfLines={2}>{sub}</Text>
      </View>
      <ChevronRightIcon color={palette.faint} size={16} />
    </Pressable>
  );
}

export default function GoOutSheetBody({ goOut, active, closed = false, onBackChange }: GoOutSheetBodyProps) {
  const { palette, language } = useTheme();
  const placeRef = useRef<TextInput>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [bringOpen, setBringOpen] = useState(false);
  const [reachOpen, setReachOpen] = useState(false);
  const [offlineNote, setOfflineNote] = useState(false);
  const [fieldFocused, setFieldFocused] = useState(false);
  const {
    query, setQuery, suggestions, submitSearch, searchStatus, selectPlace, selectArea, clearPlace,
    place, here, placeLocked, date, setDate, minimumDate, heldText, editHeld, timeWindow, setTimeWindow,
    lines, toggleKind, removeLine, answerFor,
    notifyMorning, setNotifyMorning, morningOffered, offered, ticked, toggleTick, canSave, save, loadFailed, retryLoad,
  } = goOut;
  const find = useFindWhere();
  // KAN-626: a new day out needs the place search, so offline the tab says so instead.
  // Changing a saved day out, or a day whose place is already chosen, still works offline.
  const net = useNetInfo();
  const noConnection = (net.isConnected === false || net.isInternetReachable === false) && !goOut.editing && !place;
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
    if (noConnection) { onBackChange(null); return; }
    const back = place
      ? (canBackFromPlace ? backFromPlace : null)
      : (mode === 'find' || mode === 'know' ? backToChoices : null);
    onBackChange(back);
    return () => onBackChange(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, place, canBackFromPlace, onBackChange, noConnection]);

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
  // KAN-596: All day is the default, so only a part of the day is named.
  const windowLabel = timeWindow !== 'allDay' && !here ? WINDOWS.find(w => w.key === timeWindow)?.label() : undefined;
  // Before a place the day fills the head's slot; after one it sits under the name.
  const caption = !place ? undefined : windowLabel ? `${day} · ${windowLabel}` : day;

  const choose = (suggestion: Parameters<GoOut['selectPlace']>[0]) => { via.current = 'know'; selectPlace(suggestion); };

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

  if (noConnection) {
    return (
      <View style={[styles.root, styles.failed]}>
        <Text testID="go-out-no-connection" style={[styles.failedText, { color: palette.muted }]} accessibilityRole="alert">{COPY.goOut.noConnection}</Text>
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
          // Mode changes reuse the tab switch's 180 ms fade (KAN-573).
          <FadeIn duration={180} style={styles.choices}>
            <ChoiceRow
              testID="go-out-know"
              title={COPY.goOut.find.knowTitle}
              sub={COPY.goOut.find.knowSub}
              Icon={PinIcon}
              onPress={() => { setOfflineNote(false); setMode('know'); }}
            />
            <ChoiceRow
              testID="go-out-not-sure"
              title={COPY.goOut.find.notSureTitle}
              sub={COPY.goOut.find.notSureSub}
              Icon={AreaIcon}
              onPress={openFind}
            />
          </FadeIn>
        ) : null}

        {showField ? (
          <FadeIn duration={180} style={styles.fieldWrap}>
            {offlineNote ? (
              <Text testID="go-out-offline" style={[styles.voice, styles.note, { color: palette.tabBack }]}>{find.failedWhy ?? COPY.goOut.find.offline}</Text>
            ) : null}
            <TextInput
              ref={placeRef}
              testID="go-out-place"
              returnKeyType="search"
              onSubmitEditing={submitSearch}
              value={query}
              editable={!closed}
              onChangeText={text => { setOfflineNote(false); setQuery(text); }}
              onFocus={() => setFieldFocused(true)}
              onBlur={() => { setFieldFocused(false); if (!place && !query.trim() && suggestions.length === 0) { setMode('choose'); } }}
              placeholder={COPY.goOut.placeholder}
              placeholderTextColor={palette.muted}
              accessibilityLabel={COPY.goOut.title}
              style={[styles.input, { color: palette.text, backgroundColor: palette.bg, borderColor: fieldFocused ? palette.text : palette.dayPaperLine }]}
            />
            {!closed && !place && !!query.trim() && <PlaceSearchAction status={searchStatus} submit={submitSearch} />}
            {suggestions.length > 0 ? (
              <View style={[styles.suggestions, { backgroundColor: palette.bg, borderColor: palette.dayPaperLine }]}>
                {suggestions.slice(0, MAX_SUGGESTIONS).map(s => (
                  <Pressable
                    key={s.placeId}
                    testID="go-out-suggestion"
                    onPress={() => choose(s)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.suggestion, { opacity: pressed ? 0.6 : 1 }]}>
                    <Text style={[styles.suggestionName, { color: palette.text }]} numberOfLines={1}>{s.name}</Text>
                    {s.address ? (
                      <Text style={[styles.small, { color: palette.muted }]} numberOfLines={1}>{s.address}</Text>
                    ) : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
          </FadeIn>
        ) : null}

        {!place && mode === 'find' ? (
          <FadeIn duration={180} testID="go-out-find" style={styles.find}>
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
                      styles.kindChip,
                      selected
                        ? { backgroundColor: palette.text, borderColor: palette.text }
                        : { backgroundColor: palette.bg, borderColor: palette.dayPaperLine },
                    ]}>
                    <PoiIcon type={kind} color={selected ? palette.bg : palette.muted} size={16} />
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
                style={[styles.findChip, { backgroundColor: palette.bg, borderColor: palette.dayPaperLine }]}>
                <Text style={[styles.findChipLabel, styles.findMoreLabel, { color: palette.text }]}>
                  {find.moreOpen ? COPY.goOut.find.fewer : COPY.goOut.find.more}
                </Text>
              </Pressable>
            </View>

            {/* The reach is a setting of the question, so it sits under the chips. */}
            <View style={styles.reachRow}>
              <Text testID="go-out-reach-line" style={[styles.reachText, { color: palette.tabBack }]}>
                {reachLine(find.reach, null, find.floor)}
              </Text>
              <Pressable
                testID="go-out-reach-toggle"
                onPress={() => setReachOpen(open => !open)}
                accessibilityRole="button"
                accessibilityState={{ expanded: reachOpen }}
                style={({ pressed }) => [styles.reachAction, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.goOut.find.reachAction}</Text>
              </Pressable>
            </View>
            {reachOpen ? <ReachSlider value={find.reach} floor={find.floor} onChange={find.setReach} /> : null}

            {find.floor > 0 ? (
              <Pressable testID="go-out-include-closer" onPress={find.includeTheCloser} accessibilityRole="button" style={styles.action}>
                <Text style={[styles.actionLabel, { color: palette.tabBack }]}>{COPY.goOut.find.reachCloser}</Text>
              </Pressable>
            ) : null}

            {/* Before any chip the app says what it will do; once one is on, that it is on it. */}
            <Text testID="go-out-wait-line" style={[styles.waitLine, { color: palette.tabBack }]}>
              {find.kinds.length === 0 ? COPY.goOut.find.pickToLook : COPY.goOut.find.takesLonger}
            </Text>

            {find.kinds.length > 0 ? (
              <View style={[styles.answers, { borderTopColor: palette.dayPaperLine }]}>
                {/* The rows arrive together, so they fade in as one block; paging swaps them plainly. */}
                <FadeIn trigger={find.answerId} testID="go-out-area-rows">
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
                        style={({ pressed }) => [styles.areaRow, index > 0 && { borderTopWidth: 1, borderTopColor: palette.dayPaperLine }, { opacity: pressed ? 0.6 : 1 }]}>
                        <Text style={[styles.areaName, { color: palette.text }]} numberOfLines={2}>
                          {row.name}
                          {row.cityAfterName ? <Text style={{ color: palette.muted, fontFamily: fonts.families.regular }}>{`, ${row.cityAfterName}`}</Text> : null}
                        </Text>
                        <Text style={[styles.areaLine, { color: palette.tabBack }]}>{row.line}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                </FadeIn>

                {find.slow ? (
                  <Text testID="go-out-still-looking" style={[styles.note13, { color: palette.tabBack }]}>{COPY.goOut.find.stillLooking}</Text>
                ) : null}

                {find.status === 'empty' && !find.pending ? (
                  <View style={styles.none}>
                    <Text testID="go-out-none" style={[styles.areaLine, { color: palette.tabBack }]}>
                      {/* Told in the bounds that answer was asked with, not a reach changed since. */}
                      {find.answeredFloor > 0
                        ? COPY.goOut.find.noneBand(Math.round(find.answeredFloor / 1000), Math.round(find.answeredReach / 1000), find.answeredReach >= FIND_REACH_MAX_M)
                        : COPY.goOut.find.noneWithin(Math.round(find.answeredReach / 1000), find.answeredReach >= FIND_REACH_MAX_M)}
                    </Text>
                    {/* Below the furthest the app looks, it offers to look further. */}
                    {find.reach < FIND_REACH_MAX_M ? (
                      <Pressable testID="go-out-look-further" onPress={() => find.setReach(stepReach(find.reach, 1))} accessibilityRole="button" style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
                        <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.goOut.find.reachFurther}</Text>
                      </Pressable>
                    ) : null}
                    {find.floor > 0 ? (
                      <Pressable testID="go-out-none-closer" onPress={find.includeTheCloser} accessibilityRole="button" style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
                        <Text style={[styles.actionLabel, { color: palette.text }]}>{COPY.goOut.find.reachCloser}</Text>
                      </Pressable>
                    ) : null}
                    <View style={styles.noneKnow}>
                      <ChoiceRow
                        testID="go-out-none-know"
                        title={COPY.goOut.find.knowTitle}
                        sub={COPY.goOut.find.knowSub}
                        Icon={PinIcon}
                        onPress={() => { setMode('know'); }}
                      />
                    </View>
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
                        <Text style={[styles.actionLabel, { color: palette.tabBack }]}>{COPY.goOut.find.backToFirst}</Text>
                      </Pressable>
                    ) : null}
                    {find.endedShort ? (
                      <Text testID="go-out-thats-all" style={[styles.note13, { color: palette.tabBack }]}>{COPY.goOut.find.thatsAll}</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </FadeIn>
        ) : null}

        {calendarOpen && !here ? (
          <MiniCalendar
            ink
            value={date}
            minimumDate={minimumDate}
            onChange={iso => { setDate(iso); setCalendarOpen(false); }}
          />
        ) : null}

        {/* KAN-596: the date already has a day out. One line; its tap opens that day. */}
        {heldText ? (
          <Pressable
            testID="go-out-held"
            onPress={editHeld}
            accessibilityRole="button"
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.actionLabel, { color: palette.tabBack }]}>{heldText}</Text>
          </Pressable>
        ) : null}

        {place && !here ? (
          <View testID="go-out-when" style={styles.when}>
            <Text style={[styles.findQuestion, { color: palette.text }]}>{COPY.newTaskSheet.timeQuestion}</Text>
            <View style={styles.chips}>
              {WINDOWS.map(w => {
                const selected = timeWindow === w.key;
                return (
                  <Pressable
                    key={w.key}
                    onPress={() => setTimeWindow(w.key)}
                    hitSlop={{ top: 2, bottom: 2 }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[
                      styles.findChip,
                      selected
                        ? { backgroundColor: palette.text, borderColor: palette.text }
                        : { backgroundColor: palette.bg, borderColor: palette.dayPaperLine },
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
            <View style={styles.addKinds}>
              <Text style={[styles.findQuestion, { color: palette.text }]}>{COPY.goOut.lineQuestion}</Text>
              <KindChips
                idPrefix="go-out-line-kind"
                selected={lines.flatMap(line => (line.poi ? [line.poi] : []))}
                onToggle={toggleKind}
              />
            </View>

            <View style={styles.chosen}>
            {lines.map(line => (
              <View key={line.key} style={styles.lineRow}>
                <View style={styles.lineBody}>
                  <DayLine
                    bare
                    title={line.title}
                    sub={line.poi ? answerFor(line, placeTypeLabelSingular(line.poi)) : undefined}
                    fadeSub
                  />
                </View>
                <Pressable
                  onPress={() => removeLine(line.key)}
                  hitSlop={13}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.goOut.removeLineA11y(line.title)}>
                  <CloseIcon color={palette.muted} size={18} />
                </Pressable>
              </View>
            ))}
            </View>

            {offered.length > 0 ? (
              <View style={styles.bring}>
                <Pressable
                  testID="go-out-bring-along"
                  onPress={() => setBringOpen(open => !open)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: bringOpen }}
                  style={({ pressed }) => [styles.bringAction, { opacity: pressed ? 0.6 : 1 }]}>
                  <Text style={[styles.bringLabel, { color: palette.tabBack }]}>
                    {COPY.goOut.bringAlong(offered.length)}
                  </Text>
                  <View style={bringOpen ? styles.chevronOpen : undefined}>
                    <ChevronRightIcon color={palette.tabBack} size={16} />
                  </View>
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
            trackColor={{ false: palette.line, true: palette.tabBack }}
          />
        </View>
      ) : null}

      {/* Only there when it can save; while a save runs it stays, undimmed,
          and ignores a second tap. */}
      {place && !heldText ? (
        <Pressable
          testID="go-out-keep"
          onPress={canSave ? save : undefined}
          accessibilityRole="button"
          style={({ pressed }) => [styles.keep, { backgroundColor: palette.text, opacity: pressed && canSave ? 0.6 : 1 }]}>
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
  // KAN-573: both rows the same fixed height, filled, with an icon tile.
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: radius.ctaBtn, minHeight: 80, paddingHorizontal: 16, paddingVertical: 14 },
  choiceTile: { width: 36, height: 36, borderRadius: radius.listIcon, alignItems: 'center', justifyContent: 'center' },
  choiceBody: { flex: 1, gap: 2 },
  choiceTitle: { fontSize: 16, lineHeight: 21, fontFamily: fonts.families.semibold },
  choiceSub: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular },
  noneKnow: { marginTop: 8 },
  // The app's own voice on paper (KAN-573): tabBack, never muted.
  voice: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular },
  // KAN-528: To do's rhythm (20 between blocks), not a slab of 6 and 10 pt gaps.
  find: { paddingTop: 8, paddingBottom: 8 },
  findQuestion: { fontSize: 15, fontFamily: fonts.families.medium, letterSpacing: -0.15, marginBottom: 12 },
  findChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  findChip: { borderWidth: 1, borderRadius: radius.chip, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  // A place icon leads a kind chip (KAN-573).
  kindChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 12, paddingRight: 14 },
  findMoreLabel: { fontFamily: fonts.families.regular },
  findChipLabel: { fontSize: 14, fontFamily: fonts.families.medium },
  reachRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, minHeight: 44 },
  reachText: { flex: 1, fontSize: 13.5, lineHeight: 19, fontFamily: fonts.families.regular, fontVariant: ['tabular-nums'] },
  reachAction: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  waitLine: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular, marginTop: 4, marginBottom: 20 },
  answers: { borderTopWidth: 1 },
  dim: { opacity: 0.6 },
  areaRow: { minHeight: 64, justifyContent: 'center', paddingVertical: 12, gap: 3 },
  areaName: { fontSize: 16, fontFamily: fonts.families.semibold },
  areaLine: { fontSize: 13, lineHeight: 18, fontFamily: fonts.families.regular, fontVariant: ['tabular-nums'] },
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
  // "Around when?" asks like "What do you want there?" (findQuestion, its own 12 pt gap).
  when: { marginTop: 20, marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: radius.chip, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  chipLabel: { fontSize: 14, fontFamily: fonts.families.medium },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineBody: { flex: 1 },
  addKinds: { paddingTop: 20 },
  chosen: { marginTop: 12, gap: 4 },
  // A quiet offer, not a heading: no rules, small, regular.
  bring: { marginTop: 12, gap: 4 },
  bringAction: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start' },
  bringLabel: { fontSize: 13.5, lineHeight: 19, fontFamily: fonts.families.regular, flexShrink: 1 },
  chevronOpen: { transform: [{ rotate: '90deg' }] },
  tickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  tickBox: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tickTitle: { flex: 1, fontSize: 14.5, fontFamily: fonts.families.regular },
  morningRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginHorizontal: 16, minHeight: 44 },
  morningLabel: { flex: 1, fontSize: 14.5, fontFamily: fonts.families.regular },
  keep: { height: 52, marginTop: 20, marginHorizontal: 16, borderRadius: radius.ctaBtn, alignItems: 'center', justifyContent: 'center' },
  keepLabel: { fontSize: 16, fontFamily: fonts.families.semibold },
});
