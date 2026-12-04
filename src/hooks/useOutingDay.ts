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
import { endOuting, getOutings, getOutingTasks, markOutingArrived, releaseOpenLines } from '../services/firestore/outings';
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
  /** The app's own brush (points, reminders, learned places). Resolves false
   *  when the write failed and the row was put back. */
  brush: (taskId: string, done: boolean) => Promise<boolean>,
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
  // Days being ended right now, and brushes not yet saved.
  const ending = useRef(new Set<string>());
  const pending = useRef(new Set<string>());
  // The fix an end failed at: leaving is tried again only from a new fix, so a
  // failing write never loops on the same one.
  const failedFix = useRef<Coords | null>(null);

  const end = useCallback(async (outing: Outing, fix?: Coords) => {
    if (!uid || ending.current.has(outing.id)) { return; }
    ending.current.add(outing.id);
    setOutings(prev => prev.map(o => (o.id === outing.id ? { ...o, endedAt: nowStamp() } : o)));
    try {
      // Reads the open lines itself: what this screen holds may not be loaded.
      await endOuting(uid, outing.id);
    } catch (err) {
      console.warn('[useOutingDay] end failed', err);
      if (fix) { failedFix.current = fix; }
      // Not saved: the day is still live, and a later end may try again.
      setOutings(prev => prev.map(o => (o.id === outing.id ? { ...o, endedAt: outing.endedAt } : o)));
      return;
    } finally {
      ending.current.delete(outing.id);
    }
    try {
      await refreshTasks();
    } catch (err) {
      console.warn('[useOutingDay] list refresh after end failed', err);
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
        await endOuting(uid, outing.id);
      }
      const closed = new Set(stale.map(o => o.id));
      // A read that started before an end landed must not bring the day back:
      // an end seen here is kept (endedAt is never unset).
      setOutings(prev => all.map(o => {
        if (closed.has(o.id)) { return { ...o, endedAt: nowStamp() }; }
        const local = prev.find(p => p.id === o.id);
        return !o.endedAt && local?.endedAt ? { ...o, endedAt: local.endedAt } : o;
      }));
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
  const endedRef = useRef(false);
  endedRef.current = state === 'ended';

  // The shown day's lines, re-read when it changes or the days are reloaded.
  useEffect(() => {
    if (!uid || !dayId) { setLines([]); return; }
    let cancelled = false;
    getOutingTasks(uid, dayId)
      .then(async its => {
        if (cancelled) { return; }
        setLines(its);
        // An ended day keeps no open line: one added while it was ending, or
        // a brush refused after the end, goes back to the list.
        if (endedRef.current && its.some(task => !task.done)) {
          const released = await releaseOpenLines(uid, dayId);
          if (released > 0) { await refreshTasks(); }
        }
      })
      .catch(err => console.warn('[useOutingDay] lines failed', err));
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read on these only (see loadCount)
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
    if (live && failedFix.current !== coords && hasLeft(live, nowDay, coords)) { void end(live, coords); }
  }, [uid, coords, outings, end]);

  const toggleLine = useCallback(async (taskId: string, done: boolean) => {
    if (!day || state !== 'live') { return; }
    const before = linesRef.current.find(line => line.id === taskId);
    if (!before) { return; }
    setLines(prev => prev.map(line => (
      line.id === taskId ? { ...line, done, completedAt: done ? nowStamp() : undefined } : line
    )));
    pending.current.add(taskId);
    const saved = await brush(taskId, done);
    pending.current.delete(taskId);
    if (!saved) {
      // Put back only this line; others may have saved meanwhile.
      setLines(prev => prev.map(line => (
        line.id === taskId ? { ...line, done: before.done, completedAt: before.completedAt } : line
      )));
      return;
    }
    // The day ends on the last brush only once every brush is saved; the end
    // itself reads which lines are still open.
    const now = linesRef.current.map(line => (line.id === taskId ? { ...line, done } : line));
    if (done && pending.current.size === 0 && lastLineBrushed(now)) { await end(day); }
  }, [day, state, brush, end]);

  const ordered = useMemo(() => {
    const shown = state === 'ended' ? lines.filter(line => line.done) : lines;
    return orderDayLines(shown);
  }, [lines, state]);

  return { day, state, lines: ordered, toggleLine, reload, reloadIfNewDay };
}
