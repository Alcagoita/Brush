/**
 * useOutingDay — KAN-415. The day out Today shows a section for, and the
 * moments that change it: arriving, brushing, leaving, the day rolling over.
 *
 * Reads with one-shot gets, never a listener (KAN-153): on mount and whenever
 * Today reloads its tasks. Positions are the proximity engine's settled ones
 * (KAN-231: no watcher of its own), so an arrival is noticed the first time
 * the app is open there.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Timestamp } from '@react-native-firebase/firestore';
import type { Outing, Task } from '../types';
import type { Coords } from '../services/dayOut';
import {
  arrivalFor,
  dayState,
  daysToClose,
  hasLeft,
  lastLineBrushed,
  orderDayLines,
  shownDay,
} from '../services/dayLive';
import { endOuting, getOutings, getOutingTasks, markOutingArrived } from '../services/firestore/outings';
import { todayISO } from '../utils/date';

export interface OutingDay {
  /** The day with a section on Today: live, or ended today after arriving. */
  day: Outing | null;
  /** 'live' or 'ended' while `day` is set. */
  state: 'live' | 'ended' | null;
  /** Brushed first in the order brushed, then open. Only brushed once ended. */
  lines: Task[];
  /** Brush or un-brush a line. Brushing the last open one ends the day. */
  toggleLine: (taskId: string, done: boolean) => Promise<void>;
  /** Re-read the days, e.g. when Today reloads its tasks. */
  reload: () => Promise<void>;
  /** Re-read only if the local day changed since the last read (midnight). */
  reloadIfNewDay: () => void;
}

function nowStamp(): Timestamp {
  return Timestamp.now();
}

export function useOutingDay(
  uid: string | undefined,
  coords: Coords | null,
  /** The app's own brush (points, reminders, learned places). */
  brush: (taskId: string, done: boolean) => Promise<void>,
  /** Today's task list, re-read after a day ends (its open lines return to it). */
  refreshTasks: () => Promise<void> | void,
): OutingDay {
  const [outings, setOutings] = useState<Outing[]>([]);
  const [today, setToday] = useState(todayISO);
  const [lines, setLines] = useState<Task[]>([]);
  // Bumped by each reload, so the lines are re-read then — and only then, or
  // when the shown day changes: a local brush must never be overwritten by a
  // read that raced it.
  const [loadCount, setLoadCount] = useState(0);
  const linesRef = useRef<Task[]>([]);
  linesRef.current = lines;
  const ending = useRef(new Set<string>());

  const end = useCallback(async (outing: Outing, openTaskIds: string[]) => {
    if (!uid || ending.current.has(outing.id)) { return; }
    ending.current.add(outing.id);
    setOutings(prev => prev.map(o => (o.id === outing.id ? { ...o, endedAt: nowStamp() } : o)));
    setLines(prev => prev.filter(line => line.done));
    try {
      await endOuting(uid, outing.id, openTaskIds);
      if (openTaskIds.length > 0) { await refreshTasks(); }
    } catch (err) {
      console.warn('[useOutingDay] end failed', err);
    }
  }, [uid, refreshTasks]);

  const reload = useCallback(async () => {
    if (!uid) { return; }
    const nowDay = todayISO();
    setToday(nowDay);
    try {
      const all = await getOutings(uid);
      // A day whose date passed ends now, with no memory; its open lines go home.
      const stale = daysToClose(all, nowDay);
      for (const outing of stale) {
        const its = await getOutingTasks(uid, outing.id);
        await endOuting(uid, outing.id, its.filter(t => !t.done).map(t => t.id));
      }
      const closed = new Set(stale.map(o => o.id));
      setOutings(all.map(o => (closed.has(o.id) ? { ...o, endedAt: nowStamp() } : o)));
      setLoadCount(n => n + 1);
      if (stale.length > 0) { await refreshTasks(); }
    } catch (err) {
      console.warn('[useOutingDay] load failed', err);
    }
  }, [uid, refreshTasks]);

  useEffect(() => { void reload(); }, [reload]);

  const reloadIfNewDay = useCallback(() => {
    if (todayISO() !== today) { void reload(); }
  }, [today, reload]);

  const day = useMemo(() => shownDay(outings, today), [outings, today]);
  const state = day ? (dayState(day, today) === 'live' ? 'live' : 'ended') : null;
  const dayId = day?.id ?? null;

  // The shown day's lines, re-read when it changes or the days are reloaded.
  useEffect(() => {
    if (!uid || !dayId) { setLines([]); return; }
    let cancelled = false;
    getOutingTasks(uid, dayId)
      .then(its => { if (!cancelled) { setLines(its); } })
      .catch(err => console.warn('[useOutingDay] lines failed', err));
    return () => { cancelled = true; };
  }, [uid, dayId, loadCount]);

  // Each settled fix: arrive at today's day, or leave the live one.
  useEffect(() => {
    if (!uid || !coords) { return; }
    const nowDay = todayISO();
    const arriving = arrivalFor(outings, nowDay, coords);
    if (arriving) {
      setOutings(prev => prev.map(o => (o.id === arriving.id ? { ...o, arrivedAt: nowStamp() } : o)));
      markOutingArrived(uid, arriving.id).catch(err => console.warn('[useOutingDay] arrive failed', err));
      return;
    }
    const live = outings.find(o => dayState(o, nowDay) === 'live');
    if (live && hasLeft(live, nowDay, coords)) {
      const open = live.id === dayId ? linesRef.current.filter(l => !l.done).map(l => l.id) : null;
      if (open) { void end(live, open); }
      else {
        getOutingTasks(uid, live.id)
          .then(its => end(live, its.filter(t => !t.done).map(t => t.id)))
          .catch(err => console.warn('[useOutingDay] leave failed', err));
      }
    }
  }, [uid, coords, outings, dayId, end]);

  const toggleLine = useCallback(async (taskId: string, done: boolean) => {
    if (!day || state !== 'live') { return; }
    const next = linesRef.current.map(line => (
      line.id === taskId ? { ...line, done, completedAt: done ? nowStamp() : undefined } : line
    ));
    setLines(next);
    await brush(taskId, done);
    if (done && lastLineBrushed(next)) { await end(day, []); }
  }, [day, state, brush, end]);

  const ordered = useMemo(() => {
    const shown = state === 'ended' ? lines.filter(line => line.done) : lines;
    return orderDayLines(shown);
  }, [lines, state]);

  return { day, state, lines: ordered, toggleLine, reload, reloadIfNewDay };
}
