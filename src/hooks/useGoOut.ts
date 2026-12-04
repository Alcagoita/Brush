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
import { inferPoiForQuickAdd } from '../services/poiLlm';
import { findRequiredBrandInText, poiTypeRequiresBrand } from '../services/brandDictionary';
import {
  bringAlongCandidates,
  isAtPlace,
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

/** Type and brand for a typed line: the add sheet's inference, nothing new. */
/** The kind of place a line names, if any (shared with the opened day, KAN-415). */
export async function resolveLine(title: string): Promise<Pick<GoOutLine, 'poi' | 'poiBrand'>> {
  const poi = await inferPoiForQuickAdd(title);
  if (!poi) { return {}; }
  if (poiTypeRequiresBrand(poi)) {
    const required = findRequiredBrandInText(title);
    if (required?.poiType === poi) { return { poi, poiBrand: required.brand }; }
    // A bank only matches through its brand; without one it stays a plain line.
    return poi === 'bank' ? {} : { poi };
  }
  return { poi };
}

interface UseGoOutOptions {
  onDone: () => void;
  /** Text for the place field when opened from elsewhere (KAN-526 `prefillPlace`). */
  initialQuery?: string;
  /** For the toast's weekday. */
  language: string;
  /** KAN-417: the waiting day to edit instead of making a new one. */
  editOutingId?: string;
}

export function useGoOut({ onDone, language, initialQuery, editOutingId }: UseGoOutOptions) {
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
  const [saving, setSaving] = useState(false);
  // KAN-417: editing waits for the day to load; its place is fixed on its date.
  const [loaded, setLoaded] = useState(!editOutingId);
  const [placeLocked, setPlaceLocked] = useState(false);
  const editLineIds = useRef<string[]>([]);

  const justSelectedRef = useRef(false);
  const lineSeqRef = useRef(0);
  // Kinds already asked about for the current place; reset when it changes.
  const askedRef = useRef<Set<string>>(new Set());
  const placeSeqRef = useRef(0);

  // The user's own open tasks, read once.
  useEffect(() => {
    if (!uid) { return; }
    let cancelled = false;
    ensureCurrentDay(uid)
      .then(({ tasks }) => { if (!cancelled) { setOpenTasks(tasks); } })
      .catch(err => console.warn('[useGoOut] open tasks failed', err));
    return () => { cancelled = true; };
  }, [uid]);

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

  // KAN-417: the day being edited, read once: its place, day, window and lines.
  useEffect(() => {
    if (!uid || !editOutingId) { return; }
    let cancelled = false;
    Promise.all([getOuting(uid, editOutingId), getOutingTasks(uid, editOutingId)])
      .then(([outing, tasks]) => {
        if (cancelled || !outing) { return; }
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
        justSelectedRef.current = true;
        setQueryState(outing.destination);
        setPlace(at);
        setDate(outing.date);
        setTimeWindow(outing.window);
        setLines(dayLines);
        setPlaceLocked(outing.date <= todayISO());
        setLoaded(true);
      })
      .catch(err => console.warn('[useGoOut] edit load failed', err));
    return () => { cancelled = true; };
  }, [uid, editOutingId]);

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

  const setQuery = useCallback((text: string) => {
    if (placeLocked) { return; }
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
  }, [place, placeLocked]);

  const selectPlace = useCallback((suggestion: PlaceAutocompleteSuggestion) => {
    if (placeLocked || suggestion.lat == null || suggestion.lng == null) { return; }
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

    const atPlace = isAtPlace(getLastSearchCoords(), chosen);
    setHere(atPlace);
    if (atPlace) {
      setDate(todayISO());
      setTimeWindow(undefined);
    }

    const kinds = [
      ...lines.map(lineKind),
      ...candidates.map(task => lineKind(task)),
    ].filter((kind): kind is PlaceKind => kind != null);
    ask(chosen, kinds);
  }, [ask, candidates, lines, placeLocked, query]);

  const addLine = useCallback(async (rawTitle: string) => {
    const title = rawTitle.trim();
    if (!title) { return; }
    const key = `line-${lineSeqRef.current++}`;
    setLines(prev => [...prev, { key, title }]);
    const resolved = await resolveLine(title);
    setLines(prev => prev.map(line => (line.key === key ? { ...line, ...resolved } : line)));
    const kind = lineKind(resolved);
    if (place && kind) { ask(place, [kind]); }
  }, [ask, place]);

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

  const offered = useMemo(
    () => (place ? tasksThePlaceServes(candidates, counts) : []),
    [candidates, counts, place],
  );

  /** What the app knows under a line: a count, "none", or nothing. */
  const answerFor = useCallback((line: Pick<GoOutLine, 'poi' | 'poiBrand'>, label: string): string | undefined => {
    if (!place) { return undefined; }
    const kind = lineKind(line);
    if (!kind) { return undefined; }
    const n = counts[placeKindKey(kind)];
    if (typeof n !== 'number') { return undefined; }
    return n > 0 ? COPY.goOut.knownCount(n, place.name) : COPY.goOut.noneKnown(label);
  }, [counts, place]);

  const save = useCallback(async () => {
    if (!place || !uid || saving || !loaded) { return; }
    setSaving(true);
    const outing: NewOuting = {
      destination: place.name,
      centerLat:   place.lat,
      centerLng:   place.lng,
      date,
      ...(!here && timeWindow ? { window: timeWindow } : {}),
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
      if (editOutingId) {
        const kept = new Set(lines.map(line => line.taskId).filter(Boolean));
        const release = editLineIds.current.filter(id => !kept.has(id));
        await updateOuting(uid, editOutingId, outing, newLines, release, attach);
      } else {
        await createOuting(uid, outing, newLines, attach);
      }
      const weekday = new Date(`${date}T12:00:00`).toLocaleDateString(
        language === 'pt-PT' ? 'pt-PT' : 'en-GB',
        { weekday: 'long' },
      );
      useToastStore.getState().showToast(COPY.goOut.keptToast(place.name, weekday));
      onDone();
    } catch (err) {
      console.warn('[useGoOut] save failed', err);
      setSaving(false);
    }
  }, [date, editOutingId, here, language, lines, loaded, offered, onDone, place, saving, ticked, timeWindow, uid]);

  return {
    query, setQuery, suggestions, selectPlace,
    place, here, placeLocked,
    date, setDate,
    timeWindow, setTimeWindow,
    lines, addLine, removeLine, answerFor,
    offered, ticked, toggleTick,
    canSave: place != null && !saving && loaded,
    saving, save,
  };
}
