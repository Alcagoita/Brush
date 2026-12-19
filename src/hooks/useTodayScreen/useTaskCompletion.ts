/**
 * useTaskCompletion — KAN-59 / KAN-214
 *
 * Owns the task-done toggle: optimistic local update, Firestore persistence
 * (revert on failure), and the post-completion achievements/challenges side
 * effects (KAN-31 / KAN-32), deferred until interactions settle (KAN-157).
 */

import { useCallback, useRef, useState } from 'react';
import { Platform, Vibration } from 'react-native';
import { brushTask } from '../../services/brushTask';
import type { NearbyPlace } from '../../services/maps';
import type { Task } from '../../types';

export function useTaskCompletion(
  uid: string | undefined,
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>,
  latestTasksRef: React.RefObject<Task[]>,
  nearbyPoiTypeRef: React.RefObject<string | null>,
  setTotalPoints: React.Dispatch<React.SetStateAction<number>>,
  nearbyPlaceRef: React.RefObject<NearbyPlace | null>,
) {
  // KAN-509 — the brand of the last brush at a known place, from this flow
  // itself: the task list only learns its completedPlace* fields on reload.
  const [lastBrushed, setLastBrushed] = useState<{ poiType: string; name: string } | null>(null);

  // KAN-580: the latest toggle of each task. A server answer acts on the row
  // only while its toggle is still the latest; a newer one owns the row.
  const latestToggle = useRef(new Map<string, number>());

  // Resolves true once the brush is on the phone, false when it failed and the
  // row was put back — callers that act on a brush (KAN-415) need to know which.
  // `onRefused` hears a later refusal by the server, after true was returned,
  // so a caller with its own copy of the row (the day card) can put it back.
  const handleToggle = useCallback(async (taskId: string, done: boolean, onRefused?: () => void): Promise<boolean> => {
    if (!uid) { return false; }
    const toggle = (latestToggle.current.get(taskId) ?? 0) + 1;
    latestToggle.current.set(taskId, toggle);
    const isLatest = () => latestToggle.current.get(taskId) === toggle;

    Vibration.vibrate(Platform.OS === 'android' ? 18 : 1);

    // Captured before the optimistic update: its date and kind decide the
    // side effects (dated handoff, rewards).
    const taskBeforeToggle = latestTasksRef.current.find(t => t.id === taskId);

    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, done, pendingSync: true } : t));

    try {
      // Persist the hero/nearby place at brush time (KAN-226) — only when it
      // matches this task's own POI type, so we never tag a task with an
      // unrelated place the user happened to be near.
      const nearbyPlace = nearbyPlaceRef.current;
      const completedPlace =
        done && taskBeforeToggle?.poi && taskBeforeToggle.poi === nearbyPoiTypeRef.current && nearbyPlace
          ? { placeId: nearbyPlace.placeId, name: nearbyPlace.name, poiType: taskBeforeToggle.poi }
          : undefined;

      const { synced } = await brushTask(uid, taskId, done, {
        task: taskBeforeToggle,
        completedPlace,
        // KAN-303: only the header's points total is refreshed.
        onPoints: setTotalPoints,
      });
      if (completedPlace) { setLastBrushed({ poiType: completedPlace.poiType, name: completedPlace.name }); }

      // KAN-580: the brush is on the phone now. The dot stays until the server
      // has it, which offline is the next connection.
      synced.then(
        () => {
          if (!isLatest()) { return; }
          setTasks(prev => prev.map(t =>
            t.id === taskId && t.done === done ? { ...t, pendingSync: false } : t,
          ));
        },
        () => {
          if (!isLatest()) { return; }
          revert();
          onRefused?.();
        },
      );
      return true;
    } catch (err) {
      console.warn('[useTodayScreen] toggle failed — reverting', err);
      revert();
      return false;
    }

    function revert() {
      // Only revert if the row still reflects this failed write (done + pendingSync).
      // If the user toggled again before this rejected, that newer optimistic
      // update already owns the row — don't stomp it.
      if (!isLatest()) { return; }
      setTasks(prev => prev.map(t =>
        t.id === taskId && t.done === done && t.pendingSync
          ? { ...t, done: !done, pendingSync: false }
          : t,
      ));
    }
  }, [uid, setTasks, latestTasksRef, nearbyPoiTypeRef, setTotalPoints, nearbyPlaceRef]);

  return { handleToggle, lastBrushed };
}
