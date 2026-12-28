/**
 * useTaskCompletion — KAN-59 / KAN-214
 *
 * Owns the task-done toggle: optimistic local update and Firestore
 * persistence (revert on failure).
 */

import { useCallback, useRef } from 'react';
import { Platform, Vibration } from 'react-native';
import { brushTask } from '../../services/brushTask';
import { getAchievementsOnPhone } from '../../services/firestore/points';
import { takeMoment } from '../../services/moments';
import { restaurantTaskFoodType, restaurantTaskMatchesPlaceName, type RestaurantFoodType } from '../../services/restaurantFoodTypes';
import { strokesThisHour } from '../../services/strokeFacts';
import { useToastStore } from '../../store/toastStore';
import type { NearbyPlace } from '../../services/maps';
import type { Task } from '../../types';
import { reportHandledError } from '../../services/crashlytics';

/** The food the task asks for, when this place serves it. */
function foodAt(task: Task, place: NearbyPlace): RestaurantFoodType | undefined {
  const food = restaurantTaskFoodType(task);
  return food && restaurantTaskMatchesPlaceName(task, place) ? food : undefined;
}

/** KAN-684: the moment on screen, so undoing its brush takes it away. */
let shown: { taskId: string; line: string } | null = null;

function showMoment(taskId: string, line: string | null): void {
  if (!line) { return; }
  shown = { taskId, line };
  useToastStore.getState().showToast(line, undefined, true);
}

function hideMoment(taskId: string): void {
  if (shown?.taskId !== taskId) { return; }
  const { message, hideToast } = useToastStore.getState();
  if (message === shown.line) { hideToast(); }
  shown = null;
}

export function useTaskCompletion(
  uid: string | undefined,
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>,
  latestTasksRef: React.RefObject<Task[]>,
  nearbyPoiTypeRef: React.RefObject<string | null>,
  nearbyPlaceRef: React.RefObject<NearbyPlace | null>,
) {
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
          ? { placeId: nearbyPlace.placeId, name: nearbyPlace.name, poiType: taskBeforeToggle.poi, food: foodAt(taskBeforeToggle, nearbyPlace) }
          : undefined;

      const { synced, facts } = await brushTask(uid, taskId, done, {
        task: taskBeforeToggle,
        completedPlace,
      });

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
      if (!done) { hideMoment(taskId); }
      else if (taskBeforeToggle) {
        const brushed = {
          task: taskBeforeToggle, facts, near: !!completedPlace, food: completedPlace?.food, strokesThisHour: strokesThisHour(uid),
        };
        // Nobody waits for it, and a brush never fails because of it.
        getAchievementsOnPhone(uid)
          .then(held => { if (isLatest()) { showMoment(taskId, takeMoment(uid, brushed, held)); } })
          .catch(err => reportHandledError('[useTodayScreen] no moment this time', err));
      }
      return true;
    } catch (err) {
      reportHandledError('[useTodayScreen] toggle failed — reverting', err);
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
  }, [uid, setTasks, latestTasksRef, nearbyPoiTypeRef, nearbyPlaceRef]);

  return { handleToggle };
}
