/**
 * useOutingDay — KAN-415. The day out Today shows a section for, and the
 * moments that change it: arriving, brushing, leaving, the day rolling over.
 *
 * Reads with one-shot gets, never a listener (KAN-153): on mount and whenever
 * Today reloads its tasks. Positions are the proximity engine's settled ones
 * (KAN-231: no watcher of its own), so an arrival is noticed the first time
 * the app is open there.
 *
 * KAN-566: a day the user arrived at runs past midnight. It ends when the user
 * ends it, brushes the last line, arrives at the next day's spot, is at Home
 * on the next date, or the next date is over. Leaving beyond 3 km never ends
 * it: it asks, once per leave ("Not yet" holds until the user is back within
 * 1.5 km). Each settled fix that finds the user still there is kept as
 * `lastSeenAt`, so the memory never takes its hour from a backstop or a tap.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Timestamp } from '@react-native-firebase/firestore';
import { CLUSTER_LEISURE_TYPES } from '../types';
import type { NearPlace, Outing, Task } from '../types';
import type { Coords } from '../services/dayOut';
import type { PlacesMap } from '../services/proximity';
import { isKeepsake, nearPlacesFrom } from '../services/dayMemory';
import {
  arrivalFor,
  dayState,
  daysToClose,
  endsAtHome,
  hasLeft,
  isBack,
  isTimeOver,
  lastLineBrushed,
  orderDayLines,
  shownDay,
} from '../services/dayLive';
import {
  addKeepsake as writeKeepsake,
  answerKeepsakes as writeAnswered,
  dismissLeisure as writeLeisureDismissed,
  endOuting,
  getOutings,
  getOutingTasks,
  markOutingArrived,
  markOutingSeen,
  releaseOpenLines,
  setKeepsakeCount as writeKeepsakeCount,
  setNearPlaces,
  onOutingRefused,
} from '../services/firestore/outings';
import { upcomingDay } from '../services/dayBefore';
import { findLeisureAt } from '../services/clusterLeisure';
import type { ClusterLeisureSuggestion } from '../services/clusterLeisure';
import { cancelDayMorning } from '../services/notifications';
import { learnWaitingDayAreas } from '../services/dayArea';
import { todayISO } from '../utils/date';

export interface OutingDay {
  /** The day with a section on Today: live (since today or, past midnight,
   *  yesterday), or ended today after arriving. */
  day: Outing | null;
  /** The local date the hook last read for (YYYY-MM-DD). */
  today: string;
  /** 'live' or 'ended' while `day` is set. */
  state: 'live' | 'ended' | null;
  /** Brushed first in the order brushed, then open. Only brushed once ended.
   *  Never a keepsake. */
  lines: Task[];
  /** KAN-416: the day's keepsakes, in the order written. Never brushed. */
  keepsakes: Task[];
  addKeepsake: (title: string) => Promise<void>;
  setKeepsakeCount: (taskId: string, count: number) => void;
  /** "Anything else from today?" answered: not asked again for this day. */
  answerKeepsakes: () => void;
  /** Brush or un-brush a line. Brushing the last open one ends the day. */
  toggleLine: (taskId: string, done: boolean) => Promise<void>;
  /** Re-read the days, e.g. when Today reloads its tasks. */
  reload: () => Promise<void>;
  /** Re-read only if the local day changed since the last read (midnight), or
   *  a timed day's hour passed (KAN-596). */
  reloadIfNewDay: () => void;
  /** KAN-530: the nearest waiting day in its last days, for Today's quiet row. */
  upcoming: Outing | null;
  /** KAN-566: a fix beyond 3 km found the user gone: "Is that the day?". */
  leftAsked: boolean;
  /** KAN-418: the one landmark right where the user stands, while the day is
   *  live; null otherwise. Read from the engine's places, never searched for. */
  landmark: ClusterLeisureSuggestion | null;
  /** "Not today": not offered again for this day. */
  dismissLandmark: () => void;
  /** The answer: true ends the day; false holds until the user is back. */
  answerLeft: (ended: boolean) => void;
  /** KAN-532: every day the user has, once the first read finished. */
  outings: Outing[];
  /** The first read of the days finished: until then, "no days" is unknown. */
  loaded: boolean;
  /** KAN-532: a day live, or waiting for today. */
  hasDayToday: boolean;
  /** KAN-532: a day written elsewhere (the unplanned memory), shown at once. */
  keepDay: (outing: Outing) => void;
}

function nowStamp(): Timestamp {
  return Timestamp.now();
}

type Stamp = NonNullable<Outing['lastSeenAt']>;
function later(a: Stamp | undefined, b: Stamp | undefined): Stamp | undefined {
  if (!a || !b) { return a ?? b; }
  return b.toMillis() > a.toMillis() ? b : a;
}

const NO_PLACES: PlacesMap = {};

export function useOutingDay(
  uid: string | undefined,
  coords: Coords | null,
  /** The app's own brush (points, reminders, learned places). Resolves false
   *  when the write failed and the row was put back. */
  brush: (taskId: string, done: boolean, onRefused?: () => void) => Promise<boolean>,
  /** Today's task list, re-read after a day ends (its open lines return to it). */
  refreshTasks: () => Promise<void> | void,
  /** KAN-416: the proximity engine's places from its last settled search,
   *  found around `coords`. Read, never searched for here. */
  places: PlacesMap = NO_PLACES,
  /** KAN-418: leisure places the engine holds around `coords`, published apart
   *  from `places` whether or not a task asks for these kinds. */
  leisurePlaces: PlacesMap = NO_PLACES,
): OutingDay {
  const [outings, setOutings] = useState<Outing[]>([]);
  const [today, setToday] = useState(todayISO);
  // KAN-596: the clock of the last read. A timed day's hour is checked against
  // it, so the screen changes only when the days are read again.
  const [readAt, setReadAt] = useState(() => new Date());
  const [loaded, setLoaded] = useState(false);
  const [lines, setLines] = useState<Task[]>([]);
  // The day the held lines were read for: an empty list is only "no lines" once
  // that day's own read has finished (KAN-418).
  const [linesFor, setLinesFor] = useState<string | null>(null);
  const [keepsakes, setKeepsakes] = useState<Task[]>([]);
  // Bumped by each reload, so the lines are re-read then — and only then, or
  // when the shown day changes: a local brush must never be overwritten by a
  // read that raced it.
  const [loadCount, setLoadCount] = useState(0);
  const linesRef = useRef<Task[]>([]);
  linesRef.current = lines;
  // Days being ended right now, and brushes not yet saved.
  const ending = useRef(new Set<string>());
  const pending = useRef(new Set<string>());
  // The fix an end failed at: leaving is tried again only from a new fix, so a
  // failing write never loops on the same one.
  const failedFix = useRef<Coords | null>(null);
  // KAN-532: days kept here before any read returned them (the unplanned
  // memory). A read that started earlier must not drop them.
  const keptLocally = useRef(new Set<string>());
  // KAN-596: a read (and its closes) under way: a foreground check never
  // starts a second one that would close the same days again.
  const reading = useRef(false);
  // KAN-581: one clock for local writes and reads. A day kept or changed here
  // after a read started wins over that read; once the server refuses a write
  // to a day, the phone's copy (Firestore has undone it) wins over what this
  // screen holds. A refused end is not tried again: the rules said no.
  const clock = useRef(0);
  const editedAt = useRef(new Map<string, number>());
  const refusedAt = useRef(new Map<string, number>());
  const refusedEnds = useRef(new Set<string>());

  const end = useCallback(async (outing: Outing, fix?: Coords) => {
    if (!uid || ending.current.has(outing.id)) { return; }
    ending.current.add(outing.id);
    setOutings(prev => prev.map(o => (o.id === outing.id ? { ...o, endedAt: nowStamp() } : o)));
    // Not saved: the day is still live, and a later end may try again.
    const putBack = (err: unknown) => {
      console.warn('[useOutingDay] end failed', err);
      if (fix) { failedFix.current = fix; }
      setOutings(prev => prev.map(o => (o.id === outing.id ? { ...o, endedAt: outing.endedAt } : o)));
    };
    try {
      // Reads the open lines itself: what this screen holds may not be loaded.
      // KAN-581: resolves once the end is on the phone, offline included.
      const { saved } = await endOuting(uid, outing.id);
      saved.catch(putBack);
    } catch (err) {
      putBack(err);
      return;
    } finally {
      ending.current.delete(outing.id);
    }
    // Re-read the lines: the memory names where each was brushed (KAN-416).
    setLoadCount(n => n + 1);
    try {
      await refreshTasks();
    } catch (err) {
      console.warn('[useOutingDay] list refresh after end failed', err);
    }
  }, [uid, refreshTasks]);

  const reload = useCallback(async () => {
    if (!uid) { return; }
    const now = new Date();
    const nowDay = todayISO();
    setToday(nowDay);
    reading.current = true;
    const startedAt = ++clock.current;
    try {
      const all = await getOutings(uid);
      // A day whose date (or, timed, whose hour) passed ends now; its open
      // lines go home. Only one arrived at leaves a memory.
      const stale = daysToClose(all, nowDay, now).filter(o => !refusedEnds.current.has(o.id));
      // KAN-581: each end is on the phone once this settles; the server's
      // answer is never waited for, so a past day never hides today's. One
      // that fails stays as it was and the others still show.
      const landed = await Promise.all(stale.map(outing => endOuting(uid, outing.id).then(
        () => true,
        err => { console.warn('[useOutingDay] closing a past day failed', err); return false; },
      )));
      // Only a read whose closes all landed moves the clock on: a failed one
      // is tried again at the next foreground check.
      if (landed.every(Boolean)) { setReadAt(now); }
      const closed = new Set(stale.filter((_, i) => landed[i]).map(o => o.id));
      const read = new Set(all.map(o => o.id));
      const editedSince = (id: string) => (editedAt.current.get(id) ?? 0) > startedAt;
      for (const id of read) {
        if (!editedSince(id)) { keptLocally.current.delete(id); editedAt.current.delete(id); }
      }
      // A read that started before an end landed must not bring the day back:
      // an end seen here is kept (endedAt is never unset), unless the server
      // refused it.
      setOutings(prev => [...all.map(o => {
        const refused = refusedAt.current.get(o.id);
        if (refused !== undefined && refused < startedAt) { refusedAt.current.delete(o.id); return o; }
        const local = prev.find(p => p.id === o.id);
        if (local && editedSince(o.id)) { return local; }
        if (closed.has(o.id)) { return { ...o, endedAt: nowStamp() }; }
        if (!local) { return o; }
        // Writes only ever add to these, so the fuller copy is the newer one.
        return {
          ...o,
          endedAt: o.endedAt ?? local.endedAt,
          keepsakesAnswered: o.keepsakesAnswered ?? local.keepsakesAnswered,
          leisureDismissed: o.leisureDismissed ?? local.leisureDismissed,
          lastSeenAt: later(o.lastSeenAt, local.lastSeenAt),
          nearPlaces: (local.nearPlaces?.length ?? 0) > (o.nearPlaces?.length ?? 0) ? local.nearPlaces : o.nearPlaces,
        };
      }), ...prev.filter(o => keptLocally.current.has(o.id) && !read.has(o.id))]);
      setLoaded(true);
      setLoadCount(n => n + 1);
      // KAN-567: a waiting day whose place is still unknown gets another go.
      learnWaitingDayAreas(all.filter(o => !closed.has(o.id)), nowDay)
        .catch(err => console.warn('[useOutingDay] learning waiting days failed', err));
      if (stale.length > 0) { await refreshTasks(); }
    } catch (err) {
      console.warn('[useOutingDay] load failed', err);
    } finally {
      reading.current = false;
    }
  }, [uid, refreshTasks]);

  useEffect(() => { void reload(); }, [reload]);

  // KAN-581: a write to a day the server refused, from any screen (Go out has
  // closed, the day screen has gone back). Firestore has undone it on the
  // phone, so the day, its lines and the list are read again from there.
  useEffect(() => onOutingRefused((outingId, kind) => {
    keptLocally.current.delete(outingId);
    editedAt.current.delete(outingId);
    refusedAt.current.set(outingId, ++clock.current);
    if (kind === 'end') { refusedEnds.current.add(outingId); }
    void reload();
    Promise.resolve(refreshTasks()).catch(err => console.warn('[useOutingDay] list refresh after a refusal failed', err));
  }), [reload, refreshTasks]);

  // Midnight, or a timed day's hour passing since the last read (KAN-596):
  // noticed the first time the app is open after it, never by a timer.
  const reloadIfNewDay = useCallback(() => {
    const now = new Date();
    if (reading.current) { return; }
    const hourPassed = outings.some(o => !o.endedAt && isTimeOver(o, now) && !isTimeOver(o, readAt));
    if (todayISO() !== today || hourPassed) { void reload(); }
  }, [today, readAt, outings, reload]);

  const day = useMemo(() => shownDay(outings, today, readAt), [outings, today, readAt]);
  const upcoming = useMemo(() => upcomingDay(outings, today), [outings, today]);
  const state = day ? (dayState(day, today, readAt) === 'live' ? 'live' : 'ended') : null;
  const dayId = day?.id ?? null;
  const dayIdRef = useRef<string | null>(null);
  dayIdRef.current = dayId;
  const endedRef = useRef(false);
  endedRef.current = state === 'ended';

  // The shown day's lines, re-read when it changes or the days are reloaded.
  useEffect(() => {
    if (!uid || !dayId) { setLines([]); setKeepsakes([]); setLinesFor(null); return; }
    let cancelled = false;
    getOutingTasks(uid, dayId)
      .then(async its => {
        if (cancelled) { return; }
        setLines(its.filter(task => !isKeepsake(task)));
        setLinesFor(dayId);
        setKeepsakes(its.filter(isKeepsake).sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis()));
        // An ended day keeps no open line: one added while it was ending, or
        // a brush refused after the end, goes back to the list.
        if (endedRef.current && its.some(task => !task.done && !isKeepsake(task))) {
          const released = await releaseOpenLines(uid, dayId);
          if (released > 0) { await refreshTasks(); }
        }
      })
      .catch(err => console.warn('[useOutingDay] lines failed', err));
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read on these only (see loadCount)
  }, [uid, dayId, loadCount]);

  // Each settled fix: arrive at today's day, ask once the user has left the
  // live one, or — on the date after it — find them at Home (KAN-566). A fix
  // that finds the user still there is kept as lastSeenAt, once per fix.
  const seenFix = useRef<Coords | null>(null);
  // The day whose "Is that the day?" row is showing, and days answered
  // "Not yet" until the user is back within DAY_ARRIVE_M. In memory only.
  const [askedFor, setAskedFor] = useState<string | null>(null);
  const notYet = useRef(new Set<string>());
  useEffect(() => {
    if (!uid || !coords) { return; }
    const nowDay = todayISO();
    const arriving = arrivalFor(outings, nowDay, coords);
    if (arriving) {
      // A day still live from yesterday gives way to today's.
      const earlier = outings.find(o => o.date < nowDay && dayState(o, nowDay) === 'live');
      if (earlier) { void end(earlier); }
      setOutings(prev => prev.map(o => (o.id === arriving.id ? { ...o, arrivedAt: nowStamp() } : o)));
      markOutingArrived(uid, arriving.id).catch(err => console.warn('[useOutingDay] arrive failed', err));
      // Arrived: the morning notification has nothing left to say (KAN-530).
      cancelDayMorning(arriving.id).catch(err => console.warn('[useOutingDay] cancel morning failed', err));
      return;
    }
    // Today's live day first, as the section shows it; yesterday's only alone.
    const lives = outings.filter(o => dayState(o, nowDay) === 'live');
    const live = lives.find(o => o.date === nowDay) ?? lives[0];
    if (!live || ending.current.has(live.id)) { return; }
    if (endsAtHome(live, nowDay, coords)) {
      // An ending fix is never a sighting; a failed end waits for a new fix.
      if (failedFix.current !== coords) { void end(live, coords); }
      return;
    }
    if (hasLeft(live, nowDay, coords)) {
      // Not a sighting: the memory's end stays at the last fix there.
      if (!notYet.current.has(live.id)) { setAskedFor(live.id); }
      return;
    }
    if (isBack(live, coords)) {
      notYet.current.delete(live.id);
      setAskedFor(prev => (prev === live.id ? null : prev));
    }
    if (seenFix.current === coords) { return; }
    seenFix.current = coords;
    const id = live.id;
    setOutings(prev => prev.map(o => (o.id === id ? { ...o, lastSeenAt: nowStamp() } : o)));
    markOutingSeen(uid, id).catch(err => console.warn('[useOutingDay] seen failed', err));
  }, [uid, coords, outings, end]);

  const toggleLine = useCallback(async (taskId: string, done: boolean) => {
    if (!day || state !== 'live') { return; }
    const before = linesRef.current.find(line => line.id === taskId);
    if (!before) { return; }
    setLines(prev => prev.map(line => (
      line.id === taskId ? { ...line, done, completedAt: done ? nowStamp() : undefined } : line
    )));
    // Put back only this line; others may have saved meanwhile.
    const putBack = () => setLines(prev => prev.map(line => (
      line.id === taskId ? { ...line, done: before.done, completedAt: before.completedAt } : line
    )));
    pending.current.add(taskId);
    // KAN-580: a refusal by the server after the brush is on the phone.
    const saved = await brush(taskId, done, putBack);
    pending.current.delete(taskId);
    if (!saved) {
      putBack();
      return;
    }
    // The day ends on the last brush only once every brush is saved; the end
    // itself reads which lines are still open.
    const now = linesRef.current.map(line => (line.id === taskId ? { ...line, done } : line));
    if (done && pending.current.size === 0 && lastLineBrushed(now)) { await end(day); }
  }, [day, state, brush, end]);

  // KAN-416 — each settled search while live: the named places within
  // HERO_RADIUS_M of a kind the day's lines carry (or a leisure kind) are kept
  // on the day. Read from the engine's own results; no search of its own.
  const lastPlaces = useRef<PlacesMap | null>(null);
  // A list kept on screen whose write failed: tried again on the next search,
  // even when that search adds nothing new.
  const unsavedNear = useRef<{ dayId: string; list: NearPlace[] } | null>(null);
  useEffect(() => {
    if (!uid || !day || state !== 'live' || !coords || places === lastPlaces.current) { return; }
    lastPlaces.current = places;
    const lineTypes = linesRef.current.map(line => line.poi).filter((poi): poi is string => !!poi);
    const found = nearPlacesFrom(day.nearPlaces, places, coords, lineTypes);
    const retry = unsavedNear.current?.dayId === day.id ? unsavedNear.current.list : null;
    const next = found ?? retry;
    if (!next) { return; }
    if (found) { setOutings(prev => prev.map(o => (o.id === day.id ? { ...o, nearPlaces: found } : o))); }
    const id = day.id;
    setNearPlaces(uid, id, next)
      .then(() => {
        if (unsavedNear.current?.dayId === id && unsavedNear.current.list.length <= next.length) { unsavedNear.current = null; }
      })
      .catch(err => {
        console.warn('[useOutingDay] near places failed', err);
        unsavedNear.current = { dayId: id, list: next };
      });
  }, [uid, day, state, coords, places]);

  const addKeepsake = useCallback(async (title: string) => {
    const clean = title.trim();
    if (!uid || !day || !clean) { return; }
    const writtenFor = day.id;
    // KAN-581: shown at once; taken away if the server refuses it.
    const { id, saved } = writeKeepsake(uid, writtenFor, clean);
    saved.catch(() => setKeepsakes(prev => prev.filter(k => k.id !== id)));
    setKeepsakes(prev => [...prev, {
      id, title: clean, category: 'personal', kind: 'keepsake', keepsakeCount: 0,
      done: false, outingId: writtenFor, createdAt: nowStamp(),
    } as Task]);
  }, [uid, day]);

  // Per keepsake: the last count Firestore confirmed, and the latest write
  // issued. Only the latest write settles what is shown: a success shows its
  // count, a failure shows the last confirmed one.
  const confirmedCount = useRef(new Map<string, number>());
  const countSeq = useRef(new Map<string, number>());
  const setKeepsakeCount = useCallback((taskId: string, count: number) => {
    if (!uid) { return; }
    const next = Math.max(0, count);
    if (!confirmedCount.current.has(taskId)) {
      confirmedCount.current.set(taskId, keepsakes.find(k => k.id === taskId)?.keepsakeCount ?? 0);
    }
    const seq = (countSeq.current.get(taskId) ?? 0) + 1;
    countSeq.current.set(taskId, seq);
    const show = (value: number) => setKeepsakes(prev => prev.map(k => (k.id === taskId ? { ...k, keepsakeCount: value } : k)));
    show(next);
    writeKeepsakeCount(uid, taskId, next)
      .then(() => {
        // Writes land in the order issued, so a later success is newer.
        confirmedCount.current.set(taskId, next);
      })
      .catch(err => {
        console.warn('[useOutingDay] keepsake count failed', err);
        if (countSeq.current.get(taskId) === seq) { show(confirmedCount.current.get(taskId) ?? 0); }
      });
  }, [uid, keepsakes]);

  const answerKeepsakes = useCallback(() => {
    if (!uid || !day) { return; }
    const id = day.id;
    setOutings(prev => prev.map(o => (o.id === id ? { ...o, keepsakesAnswered: true } : o)));
    writeAnswered(uid, id).catch(err => {
      console.warn('[useOutingDay] answer failed', err);
      setOutings(prev => prev.map(o => (o.id === id ? { ...o, keepsakesAnswered: undefined } : o)));
    });
  }, [uid, day]);

  const dismissLandmark = useCallback(() => {
    if (!uid || !day) { return; }
    const id = day.id;
    setOutings(prev => prev.map(o => (o.id === id ? { ...o, leisureDismissed: true } : o)));
    writeLeisureDismissed(uid, id).catch(err => {
      console.warn('[useOutingDay] landmark dismiss failed', err);
      setOutings(prev => prev.map(o => (o.id === id ? { ...o, leisureDismissed: undefined } : o)));
    });
  }, [uid, day]);

  const answerLeft = useCallback((ended: boolean) => {
    if (!day || state !== 'live') { return; }
    setAskedFor(null);
    if (ended) { void end(day); } else { notYet.current.add(day.id); }
  }, [day, state, end]);

  // KAN-418: the landmark line. One mention per day: once a place is shown it is
  // the only one this day may show, so it leaves when no longer true and never
  // gives way to another. Not while the "Is that the day?" row is showing.
  const heldLandmark = useRef<{ dayId: string; placeId: string } | null>(null);
  const leftAsked = state === 'live' && askedFor != null && askedFor === day?.id;
  const linesLoaded = !!day && linesFor === day.id;
  const landmark = useMemo(() => {
    // Not before this day's own lines are read: an empty list is not yet "none".
    if (!day || !linesLoaded || state !== 'live' || !coords || day.leisureDismissed || leftAsked) { return null; }
    const held = heldLandmark.current?.dayId === day.id ? heldLandmark.current.placeId : null;
    return findLeisureAt(leisurePlaces, coords, {
      // A leisure line does not hide the leisure kinds: only the other kinds do.
      skipTypes: lines
        .map(line => line.poi)
        .filter((poi): poi is string => !!poi && !(CLUSTER_LEISURE_TYPES as readonly string[]).includes(poi)),
      onlyPlaceId: held,
    });
  }, [day, linesLoaded, state, coords, leisurePlaces, lines, leftAsked]);
  // Reserved only once the render committed, so a discarded render holds nothing.
  useEffect(() => {
    if (day && landmark && heldLandmark.current?.dayId !== day.id) {
      heldLandmark.current = { dayId: day.id, placeId: landmark.place.placeId };
    }
  }, [day, landmark]);

  const hasDayToday = useMemo(
    () => outings.some(o => {
      const s = dayState(o, today, readAt);
      return s === 'live' || (s === 'waiting' && o.date === today);
    }),
    [outings, today, readAt],
  );
  // A day kept or changed on the phone (KAN-532, KAN-581): shown at once, and
  // a read that started earlier must not drop it or bring back the old copy.
  const keepDay = useCallback((outing: Outing) => {
    keptLocally.current.add(outing.id);
    editedAt.current.set(outing.id, ++clock.current);
    setOutings(prev => (prev.some(o => o.id === outing.id)
      ? prev.map(o => (o.id === outing.id ? outing : o))
      : [...prev, outing]));
  }, []);

  const ordered = useMemo(() => {
    const shown = state === 'ended' ? lines.filter(line => line.done) : lines;
    return orderDayLines(shown);
  }, [lines, state]);

  return {
    day, today, state, upcoming, lines: ordered, keepsakes, toggleLine, reload, reloadIfNewDay,
    addKeepsake, setKeepsakeCount, answerKeepsakes,
    leftAsked,
    answerLeft,
    landmark, dismissLandmark,
    outings, loaded, hasDayToday, keepDay,
  };
}
