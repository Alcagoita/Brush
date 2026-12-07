/**
 * useGoOut — KAN-414
 *
 * The logic behind the Go out card: one place, one day, the things wanted
 * out of it. GoOutSheetBody only renders what this returns (the same split
 * useTripPlanner uses).
 *
 * The place field decides by itself whether the user is starting now or
 * planning ahead: a place within DAY_AREA_RADIUS_M of the last settled
 * position means "already there" — today, no "Around when?".
 *
 * KAN-417: given `editOutingId`, the same card edits a waiting day: it opens
 * filled from the day, and saving updates it instead of making a second one.
 * A line taken off goes back to the list; nothing is deleted. The place is
 * fixed from the day's own date on.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAuth } from '@react-native-firebase/auth/lib/modular';
import '@react-native-firebase/auth';
import { searchDestinationAutocomplete, type PlaceAutocompleteSuggestion } from '../services/maps';
import { getLastSearchCoords } from '../services/proximity';
import {
  bringAlongCandidates,
  isAtPlace,
  isPlenty,
  lookupKnownCounts,
  placeKindKey,
  tasksThePlaceServes,
  type KnownCounts,
  type PlaceKind,
} from '../services/dayOut';
import {
  createOuting, ensureCurrentDay, getOuting, getOutingTasks, updateOuting,
  type NewOuting, type NewOutingLine,
} from '../services/firestore';
import { isKeepsake } from '../services/dayMemory';
import { keptLine } from '../services/dayBefore';
import { learnDayArea, moveDayAreaExpiry } from '../services/dayArea';
import { cancelDayMorning, ensureNotificationPermission, scheduleDayMorning } from '../services/notifications';
import { placeTypeLabel } from '../components/day/placeTypeLabel';
import { useToastStore } from '../store/toastStore';
import { todayISO } from '../utils/date';
import { COPY } from '../constants/copy';
import type { OutingWindow, Task } from '../types';

const AUTOCOMPLETE_DEBOUNCE_MS = 300;

export interface GoOutPlace { name: string; lat: number; lng: number }

export interface GoOutLine {
  key: string;
  title: string;
  poi?: string;
  poiBrand?: string;
  /** KAN-417: a line already on the day being edited (its task's id). */
  taskId?: string;
  /** KAN-528: made from a chosen kind of place, not typed; dropped if an open task turns out to cover it. */
  generated?: boolean;
}

/**
 * The kind a line is looked up by, or null when the lookup can't stand
 * behind an answer: no type, or a store brand (the source counts brands for
 * gyms and banks only, and every store is not that store).
 */
export function lineKind(line: Pick<GoOutLine, 'poi' | 'poiBrand'>): PlaceKind | null {
  if (!line.poi) { return null; }
  if (line.poi === 'store' && line.poiBrand) { return null; }
  return { poi: line.poi, poiBrand: line.poiBrand };
}

interface UseGoOutOptions {
  onDone: () => void;
  /** Text for the place field when opened from elsewhere (KAN-526 `prefillPlace`). */
  initialQuery?: string;
  /** For the toast's weekday. */
  language: string;
  /** KAN-417: the waiting day to edit instead of making a new one. */
  editOutingId?: string;
  /** KAN-532: the area the user is in, chosen already: the card opens being made. */
  initialArea?: GoOutPlace;
  /** KAN-532: open tasks brought along from the start. */
  initialBring?: string[];
}

export function useGoOut({ onDone, language, initialQuery, editOutingId, initialArea, initialBring }: UseGoOutOptions) {
  const uid = getAuth().currentUser?.uid ?? '';

  const [query, setQueryState] = useState(initialQuery ?? '');
  const [suggestions, setSuggestions] = useState<PlaceAutocompleteSuggestion[]>([]);
  const [place, setPlace] = useState<GoOutPlace | null>(null);
  const [here, setHere] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [timeWindow, setTimeWindow] = useState<OutingWindow | undefined>(undefined);
  const [lines, setLines] = useState<GoOutLine[]>([]);
  const [counts, setCounts] = useState<KnownCounts>({});
  const [openTasks, setOpenTasks] = useState<Task[]>([]);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  // KAN-532: tasks the user was told can be done around here come along even
  // before (or without) an answer from the lookup.
  const brought = useRef<Set<string>>(new Set(initialBring ?? []));
  const [saving, setSaving] = useState(false);
  // KAN-530: one notification that morning — only when switched on.
  const [notifyMorning, setNotifyMorningState] = useState(false);
  // KAN-417: editing waits for the day to load; its place is fixed from its
  // own date on, checked against the clock each time (the sheet may stay open
  // past midnight).
  const [loaded, setLoaded] = useState(!editOutingId);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadSeq, setLoadSeq] = useState(0);
  const [editDate, setEditDate] = useState<string | null>(null);
  const editPlace = useRef<GoOutPlace | null>(null);
  const editLineIds = useRef<string[]>([]);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const isPlaceLocked = useCallback(() => editDate != null && editDate <= todayISO(), [editDate]);
  const placeLocked = isPlaceLocked();

  const justSelectedRef = useRef(false);
  const lineSeqRef = useRef(0);
  // Kinds already asked about for the current place; reset when it changes.
  const askedRef = useRef<Set<string>>(new Set());
  const placeSeqRef = useRef(0);

  // The user's own open tasks, read once (again on a retry).
  // KAN-532: opened with tasks brought along, Keep waits for them: saving
  // before they are read would make the day without them. A failed read
  // shows the retry instead.
  const bringing = (initialBring?.length ?? 0) > 0;
  const [tasksLoaded, setTasksLoaded] = useState(false);
  useEffect(() => {
    if (!uid) { return; }
    let cancelled = false;
    ensureCurrentDay(uid)
      .then(({ tasks }) => {
        if (cancelled) { return; }
        setOpenTasks(tasks);
        setTasksLoaded(true);
      })
      .catch(err => {
        console.warn('[useGoOut] open tasks failed', err);
        if (!cancelled && bringing) { setLoadFailed(true); }
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bringing is fixed for the sheet's life
  }, [uid, loadSeq]);
  const ready = loaded && (!bringing || tasksLoaded);

  // Debounced place autocomplete — one call per 300 ms of typing.
  useEffect(() => {
    if (justSelectedRef.current) { justSelectedRef.current = false; return; }
    if (!query.trim()) { setSuggestions([]); return; }
    const timer = setTimeout(() => {
      // Places near the user first: Belém in Lisbon before Belém in Brazil.
      const near = getLastSearchCoords();
      searchDestinationAutocomplete(query, near?.lat, near?.lng)
        .then(setSuggestions)
        .catch(err => console.warn('[useGoOut] searchDestinationAutocomplete failed', err));
    }, AUTOCOMPLETE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const candidates = useMemo(() => bringAlongCandidates(openTasks), [openTasks]);

  // KAN-528: an area can be chosen before the open tasks are read. A line made from a kind
  // is dropped once a task is found that already covers it; typed lines stay.
  useEffect(() => {
    setLines(prev => {
      const next = prev.filter(line => !(line.generated && candidates.some(task => task.poi === line.poi)));
      return next.length === prev.length ? prev : next;
    });
  }, [candidates]);

  /** Asks about the kinds not yet asked for this place, in one lookup. */
  const ask = useCallback((at: GoOutPlace, kinds: PlaceKind[]) => {
    const fresh: PlaceKind[] = [];
    for (const kind of kinds) {
      const key = placeKindKey(kind);
      if (!askedRef.current.has(key)) { askedRef.current.add(key); fresh.push(kind); }
    }
    if (fresh.length === 0) { return; }
    const seq = placeSeqRef.current;
    lookupKnownCounts(at, fresh, getLastSearchCoords())
      .then(result => {
        if (seq !== placeSeqRef.current) { return; }
        setCounts(prev => ({ ...prev, ...result }));
      })
      .catch(err => console.warn('[useGoOut] lookup failed', err));
  }, []);

  // KAN-417: the day being edited: its place, day, window and lines. A failed
  // read shows itself with a retry; a day that no longer exists closes the sheet.
  useEffect(() => {
    if (!uid || !editOutingId) { return; }
    let cancelled = false;
    Promise.all([getOuting(uid, editOutingId), getOutingTasks(uid, editOutingId)])
      .then(([outing, tasks]) => {
        if (cancelled) { return; }
        if (!outing) { onDoneRef.current(); return; }
        const at: GoOutPlace = { name: outing.destination, lat: outing.centerLat, lng: outing.centerLng };
        const dayLines: GoOutLine[] = tasks
          .filter(task => !task.done && !isKeepsake(task))
          .sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis())
          .map(task => ({
            key: `line-${lineSeqRef.current++}`,
            title: task.title,
            taskId: task.id,
            ...(task.poi ? { poi: task.poi } : {}),
            ...(task.poiBrand ? { poiBrand: task.poiBrand } : {}),
          }));
        editLineIds.current = dayLines.map(line => line.taskId as string);
        editPlace.current = at;
        justSelectedRef.current = true;
        setQueryState(outing.destination);
        setPlace(at);
        setDate(outing.date);
        setTimeWindow(outing.window);
        setNotifyMorningState(outing.notifyMorning === true);
        setLines(dayLines);
        setEditDate(outing.date);
        setLoaded(true);
      })
      .catch(err => {
        if (cancelled) { return; }
        console.warn('[useGoOut] edit load failed', err);
        setLoadFailed(true);
      });
    return () => { cancelled = true; };
  }, [uid, editOutingId, loadSeq]);

  const retryLoad = useCallback(() => {
    setLoadFailed(false);
    setLoadSeq(n => n + 1);
  }, []);

  // KAN-417: once the edited day is in, ask about its place as picking it
  // would: the lines' kinds and the tasks that could come along. `ask` keeps
  // each kind to one lookup and drops answers for a place since changed.
  useEffect(() => {
    if ((!editOutingId && !initialArea) || !loaded || !place) { return; }
    const kinds = [
      ...lines.map(lineKind),
      ...candidates.map(task => lineKind(task)),
    ].filter((kind): kind is PlaceKind => kind != null);
    ask(place, kinds);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialArea is fixed for the sheet's life
  }, [ask, candidates, editOutingId, lines, loaded, place]);

  const setQuery = useCallback((text: string) => {
    if (isPlaceLocked()) { return; }
    setQueryState(text);
    if (place) {
      // Typing again un-chooses the place; its answers go with it.
      placeSeqRef.current += 1;
      askedRef.current = new Set();
      setPlace(null);
      setHere(false);
      setCounts({});
      setTicked(new Set());
    }
  }, [isPlaceLocked, place]);

  /**
   * KAN-528: takes the chosen place back, so the user can choose again. Its answers, ticks and
   * the lines made from chosen kinds go with it; lines the user typed stay.
   */
  const clearPlace = useCallback((keepText: boolean) => {
    if (isPlaceLocked()) { return; }
    placeSeqRef.current += 1;
    askedRef.current = new Set();
    justSelectedRef.current = false;
    if (!keepText) { setQueryState(''); }
    setSuggestions([]);
    setPlace(null);
    setHere(false);
    setCounts({});
    setTicked(new Set());
    setLines(prev => prev.filter(line => !line.generated));
  }, [isPlaceLocked]);

  const selectPlace = useCallback((suggestion: PlaceAutocompleteSuggestion) => {
    if (isPlaceLocked() || suggestion.lat == null || suggestion.lng == null) { return; }
    const chosen: GoOutPlace = { name: suggestion.name, lat: suggestion.lat, lng: suggestion.lng };
    // Skip the autocomplete only if the field's text actually changes; an
    // unchanged query never re-runs the effect, so the flag would linger.
    if (suggestion.name !== query) { justSelectedRef.current = true; }
    setQueryState(suggestion.name);
    setSuggestions([]);
    placeSeqRef.current += 1;
    askedRef.current = new Set();
    setCounts({});
    setTicked(new Set());
    setPlace(chosen);

    // Standing at the place starts the day now only when the day is today: a
    // day the user picked is never overwritten.
    const atPlace = isAtPlace(getLastSearchCoords(), chosen) && date === todayISO();
    setHere(atPlace);
    if (atPlace) { setTimeWindow(undefined); }

    const kinds = [
      ...lines.map(lineKind),
      ...candidates.map(task => lineKind(task)),
    ].filter((kind): kind is PlaceKind => kind != null);
    ask(chosen, kinds);
  }, [ask, candidates, date, isPlaceLocked, lines, query]);

  /**
   * KAN-528: an area chosen from "Not sure where?" becomes the place. One line
   * for each chosen kind no open task already covers, each with its honest answer.
   */
  const selectArea = useCallback((chosen: GoOutPlace, kinds: string[]) => {
    if (isPlaceLocked()) { return; }
    if (chosen.name !== query) { justSelectedRef.current = true; }
    setQueryState(chosen.name);
    setSuggestions([]);
    placeSeqRef.current += 1;
    askedRef.current = new Set();
    setCounts({});
    setTicked(new Set());
    setPlace(chosen);
    const atPlace = isAtPlace(getLastSearchCoords(), chosen) && date === todayISO();
    setHere(atPlace);
    if (atPlace) { setTimeWindow(undefined); }

    const covered = (kind: string) => candidates.some(task => task.poi === kind) || lines.some(line => line.poi === kind);
    const added: GoOutLine[] = kinds.filter(kind => !covered(kind)).map(kind => {
      const label = placeTypeLabel(kind);
      return { key: `line-${lineSeqRef.current++}`, title: label.charAt(0).toUpperCase() + label.slice(1), poi: kind, generated: true };
    });
    setLines(prev => [...prev, ...added]);
    ask(chosen, [
      ...kinds.map(kind => ({ poi: kind })),
      ...lines.map(lineKind),
      ...candidates.map(task => lineKind(task)),
    ].filter((kind): kind is PlaceKind => kind != null));
  }, [ask, candidates, date, isPlaceLocked, lines, query]);


  // KAN-532: opened on the area the user is in: the card is being made, with
  // the brought tasks ticked. Once, on open.
  const startedArea = useRef(false);
  useEffect(() => {
    if (!initialArea || startedArea.current) { return; }
    startedArea.current = true;
    selectArea(initialArea, []);
    setTicked(new Set(brought.current));
  }, [initialArea, selectArea]);

  // Switching on asks for notification permission through the system prompt;
  // refused, it stays off and says nothing more (KAN-530).
  const setNotifyMorning = useCallback(async (on: boolean) => {
    if (!on) { setNotifyMorningState(false); return; }
    try {
      setNotifyMorningState(await ensureNotificationPermission());
    } catch (err) {
      console.warn('[useGoOut] notification permission failed', err);
      setNotifyMorningState(false);
    }
  }, []);

  /**
   * A line is a kind of place, chosen from the chips: a first tap adds it (the
   * shape selectArea makes, but chosen on purpose: no open task and no change of
   * place drops it), a second takes it back. Never typed, so never
   * without a `poi`.
   */
  const toggleKind = useCallback((kind: string) => {
    const existing = lines.find(line => line.poi === kind);
    if (existing) {
      setLines(prev => prev.filter(line => line.key !== existing.key));
      return;
    }
    const label = placeTypeLabel(kind);
    setLines(prev => [...prev, {
      key: `line-${lineSeqRef.current++}`,
      title: label.charAt(0).toUpperCase() + label.slice(1),
      poi: kind,
    }]);
    if (place) { ask(place, [{ poi: kind }]); }
  }, [ask, lines, place]);

  const removeLine = useCallback((key: string) => {
    setLines(prev => prev.filter(line => line.key !== key));
  }, []);

  const toggleTick = useCallback((taskId: string) => {
    setTicked(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) { next.delete(taskId); } else { next.add(taskId); }
      return next;
    });
  }, []);

  const offered = useMemo(() => {
    if (!place) { return []; }
    const served = tasksThePlaceServes(candidates, counts);
    // Brought tasks come along only to the area they were found for: another
    // place gets only what it serves.
    if (place !== initialArea) { return served; }
    const extra = candidates.filter(task => brought.current.has(task.id) && !served.includes(task));
    return [...served, ...extra];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialArea is fixed for the sheet's life
  }, [candidates, counts, place]);

  /** What the app knows under a line: a count, "none", or nothing. */
  const answerFor = useCallback((line: Pick<GoOutLine, 'poi' | 'poiBrand'>, label: string): string | undefined => {
    if (!place) { return undefined; }
    const kind = lineKind(line);
    if (!kind) { return undefined; }
    const n = counts[placeKindKey(kind)];
    if (typeof n !== 'number') { return undefined; }
    if (n === 0) { return COPY.goOut.noneKnown(label, place.name, here); }
    return isPlenty(n) ? COPY.goOut.knownPlenty(place.name, here) : COPY.goOut.knownCount(n, place.name, here);
  }, [counts, here, place]);

  const save = useCallback(async () => {
    if (!place || !uid || saving || !ready) { return; }
    setSaving(true);
    // From the day's own date on, its place is the one it already had.
    const at = isPlaceLocked() && editPlace.current ? editPlace.current : place;
    // Only a day ahead has a morning to wait for: not one started now, not
    // today's. Otherwise the flag is not kept and any notification goes.
    const wantsMorning = notifyMorning && !here && date > todayISO();
    const outing: NewOuting = {
      destination: at.name,
      centerLat:   at.lat,
      centerLng:   at.lng,
      date,
      ...(!here && timeWindow ? { window: timeWindow } : {}),
      ...(wantsMorning ? { notifyMorning: true } : {}),
    };
    const newLines: NewOutingLine[] = lines.filter(line => !line.taskId).map(line => ({
      title:    line.title,
      category: 'personal',
      ...(line.poi ? { poi: line.poi } : {}),
      ...(line.poiBrand ? { poiBrand: line.poiBrand } : {}),
    }));
    // Only what the user ticked, and only what is still offered.
    const offeredIds = new Set(offered.map(task => task.id));
    const attach = [...ticked].filter(id => offeredIds.has(id));
    try {
      let outingId = editOutingId;
      if (editOutingId) {
        const kept = new Set(lines.map(line => line.taskId).filter(Boolean));
        const release = editLineIds.current.filter(id => !kept.has(id));
        await updateOuting(uid, editOutingId, outing, newLines, release, attach);
      } else {
        outingId = await createOuting(uid, outing, newLines, attach);
      }
      // Saved: the morning notification follows the day and the switch. A
      // failure here never undoes the save.
      try {
        if (wantsMorning && outingId) {
          await scheduleDayMorning({ outingId, destination: at.name, date, count: lines.length + attach.length });
        } else if (outingId) {
          await cancelDayMorning(outingId);
        }
      } catch (err) {
        console.warn('[useGoOut] morning notification failed', err);
      }
      // KAN-567: a day ahead in a place the phone knows nothing about starts
      // learning it now. Never a reason to fail the save.
      // Standing there learns nothing ahead, but a place already learned for
      // this day still expires with its (possibly edited) date.
      let learning = false;
      if (outingId) {
        try {
          if (here) {
            moveDayAreaExpiry(outingId, date);
          } else {
            learning = await learnDayArea(outingId, { lat: at.lat, lng: at.lng }, date);
          }
        } catch (err) {
          console.warn('[useGoOut] learning the place failed', err);
        }
      }
      useToastStore.getState().showToast(keptLine(at.name, date, here, todayISO(), language === 'pt-PT' ? 'pt-PT' : 'en', learning));
      onDone();
    } catch (err) {
      console.warn('[useGoOut] save failed', err);
      setSaving(false);
    }
  }, [date, editOutingId, here, isPlaceLocked, language, lines, notifyMorning, offered, onDone, place, ready, saving, ticked, timeWindow, uid]);

  return {
    query, setQuery, suggestions, selectPlace, selectArea, clearPlace,
    place, here, placeLocked, loadFailed, retryLoad, editing: editOutingId != null,
    date, setDate,
    timeWindow, setTimeWindow,
    lines, toggleKind, removeLine, answerFor,
    notifyMorning, setNotifyMorning,
    morningOffered: place != null && !here && date > todayISO(),
    offered, ticked, toggleTick,
    canSave: place != null && !saving && ready,
    /** KAN-532: opened with tasks brought along, so Bring along starts open. */
    bringOpenAtStart: (initialBring?.length ?? 0) > 0,
    saving, save,
  };
}
