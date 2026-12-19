/**
 * useTaskCompletion — KAN-59 / KAN-214
 *
 * Owns the task-done toggle: optimistic local update, Firestore persistence
 * (revert on failure), and the post-completion achievements/challenges side
 * effects (KAN-31 / KAN-32), deferred until interactions settle (KAN-157).
 */

import { useCallback, useState } from 'react';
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

  // Resolves true once the brush is saved, false when it failed and the row
  // was put back — callers that act on a brush (KAN-415) need to know which.
  const handleToggle = useCallback(async (taskId: string, done: boolean): Promise<boolean> => {
    if (!uid) { return false; }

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

      await brushTask(uid, taskId, done, {
        task: taskBeforeToggle,
        completedPlace,
        // KAN-303: only the header's points total is refreshed.
        onPoints: setTotalPoints,
      });
      if (completedPlace) { setLastBrushed({ poiType: completedPlace.poiType, name: completedPlace.name }); }

      // Only clear pendingSync if the row still reflects this write (same
      // optimistic done value) — a newer toggle that landed while this write
      // was in flight already owns the row's pendingSync state.
      setTasks(prev => prev.map(t =>
        t.id === taskId && t.done === done
          ? { ...t, pendingSync: false }
          : t,
      ));
      return true;
    } catch (err) {
      // Only revert if the row still reflects this failed write (done + pendingSync).
      // If the user toggled again before this rejected, that newer optimistic
      // update already owns the row — don't stomp it.
      setTasks(prev => prev.map(t =>
        t.id === taskId && t.done === done && t.pendingSync
          ? { ...t, done: !done, pendingSync: false }
          : t,
      ));
      console.warn('[useTodayScreen] toggle failed — reverting', err);
      return false;
    }
  }, [uid, setTasks, latestTasksRef, nearbyPoiTypeRef, setTotalPoints, nearbyPlaceRef]);

  return { handleToggle, lastBrushed };
}
