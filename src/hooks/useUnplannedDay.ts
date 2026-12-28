/**
 * useUnplannedDay — KAN-532 part 2. After a day of three or more brushes away
 * from home, nobody having set it up, the app keeps the memory of it and
 * Today's quiet row hands it over, once, on that evening or the next day.
 *
 * Reads the day's brushes and where their places are (on the phone); writes
 * the memory locally first, the server gets it when it can.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Outing } from '../types';
import { getTasksBrushedOn } from '../services/firestore/tasks';
import { createUnplannedOuting } from '../services/firestore/outings';
import { getCachedAreaName, getHabitatPlaceById } from '../services/habitatCache';
import { distanceFromHome } from '../services/home';
import { UNPLANNED_AREA_M, unplannedBlocked, unplannedDates, unplannedFind, type BrushSpot } from '../services/unplannedDay';
import { readPrompt, writePrompt } from '../services/dayPrompts';
import { addLocalDays } from '../utils/date';
import { reportHandledError } from '../services/crashlytics';

/** Per user: two people signing in on one phone never share it. */
const promptKey = (uid: string) => `unplanned:${uid}`;
/** Looks again at most this often (each Today focus asks). */
const LOOK_EVERY_MS = 10 * 60 * 1000;

interface UnplannedPrompt {
  /** The last memory the phone made, kept even if the user forgets it. */
  last?: { id: string; date: string; count: number };
  /** Memories already opened from the row. */
  opened: string[];
}
const NOTHING: UnplannedPrompt = { opened: [] };

export interface UnplannedRow {
  outing: Outing;
  count: number;
  /** The memory is today's (else yesterday's). */
  isToday: boolean;
}

export function useUnplannedDay(
  uid: string | undefined,
  outings: Outing[],
  loaded: boolean,
  today: string,
  keepDay: (outing: Outing) => void,
): { row: UnplannedRow | null; look: () => void; opened: (id: string) => void } {
  const [prompt, setPrompt] = useState<UnplannedPrompt>(() => (uid ? readPrompt(promptKey(uid), NOTHING) : NOTHING));
  const outingsRef = useRef(outings);
  outingsRef.current = outings;
  const promptRef = useRef(prompt);
  promptRef.current = prompt;
  const lastLook = useRef(0);
  const looking = useRef(false);

  // A new user reads their own.
  const promptFor = useRef(uid);
  useEffect(() => {
    if (promptFor.current === uid) { return; }
    promptFor.current = uid;
    const next = uid ? readPrompt(promptKey(uid), NOTHING) : NOTHING;
    promptRef.current = next;
    setPrompt(next);
    lastLook.current = 0;
  }, [uid]);

  const save = useCallback((next: UnplannedPrompt) => {
    promptRef.current = next;
    if (uid) { writePrompt(promptKey(uid), next); }
    setPrompt(next);
  }, [uid]);

  const look = useCallback(() => {
    if (!uid || !loaded || looking.current || Date.now() - lastLook.current < LOOK_EVERY_MS) { return; }
    looking.current = true;
    lastLook.current = Date.now();
    void (async () => {
      try {
        for (const date of unplannedDates(new Date())) {
          if (unplannedBlocked(outingsRef.current, date, promptRef.current.last?.date)) { continue; }
          const brushed = await getTasksBrushedOn(uid, date);
          const spots: BrushSpot[] = [];
          for (const task of brushed) {
            if (task.outingId || !task.completedPlaceId || !task.completedAt) { continue; }
            const place = getHabitatPlaceById(task.completedPlaceId);
            if (!place) { continue; }
            spots.push({ taskId: task.id, lat: place.lat, lng: place.lng, inCentre: place.floor != null, at: task.completedAt.toMillis() });
          }
          const found = unplannedFind(spots, distanceFromHome);
          if (!found) { continue; }
          const name = getCachedAreaName(found.center.lat, found.center.lng, UNPLANNED_AREA_M);
          // A memory the app can't name isn't made.
          if (!name) { continue; }
          // The days may have changed while the brushes were read.
          if (unplannedBlocked(outingsRef.current, date, promptRef.current.last?.date)) { continue; }
          const { outing, saved } = createUnplannedOuting(
            uid,
            { destination: name, centerLat: found.center.lat, centerLng: found.center.lng, date },
            found.endedAt,
            found.taskIds,
          );
          saved.catch(err => {
            reportHandledError('[useUnplannedDay] save failed', err);
            // The server refused it, so it was never made: it must not hold
            // the 30 days.
            if (promptRef.current.last?.id === outing.id) { save({ ...promptRef.current, last: undefined }); }
          });
          keepDay(outing);
          save({ ...promptRef.current, last: { id: outing.id, date, count: found.taskIds.length } });
          return;
        }
      } catch (err) {
        reportHandledError('[useUnplannedDay] look failed', err);
      } finally {
        looking.current = false;
      }
    })();
  }, [uid, loaded, keepDay, save]);

  // A look once the days are read, and on each new date.
  useEffect(() => { look(); }, [look, today]);

  const opened = useCallback((id: string) => {
    if (promptRef.current.opened.includes(id)) { return; }
    save({ ...promptRef.current, opened: [...promptRef.current.opened, id] });
  }, [save]);

  const row = useMemo((): UnplannedRow | null => {
    const last = prompt.last;
    if (!last || prompt.opened.includes(last.id)) { return null; }
    if (last.date !== today && last.date !== addLocalDays(today, -1)) { return null; }
    // Forgotten in Places: nothing to hand over.
    const outing = outings.find(o => o.id === last.id);
    return outing ? { outing, count: last.count, isToday: last.date === today } : null;
  }, [prompt, outings, today]);

  return { row, look, opened };
}
