/** Nearby alerts already shown. Deleting a task also removes its saved places. */
import { loadToldAlerts, saveToldAlerts, type ToldPlace } from './proximitySnapshot';

export const alertHistory = {
  uid: null as string | null,
  places: [] as ToldPlace[],
  taskIds: new Set<string>(),
};

export function loadTold(uid: string): void {
  if (alertHistory.uid === uid) { return; }
  const saved = loadToldAlerts(uid);
  alertHistory.uid = uid;
  alertHistory.places = saved?.places ?? [];
  alertHistory.taskIds = new Set(saved?.taskIds);
}

export function saveTold(uid: string): void {
  if (alertHistory.uid !== uid) { return; }
  saveToldAlerts(uid, {
    places: alertHistory.places.filter(place => !place.temporary),
    taskIds: [...alertHistory.taskIds],
  });
}

export function forgetTaskAlerts(uid: string, taskId: string): void {
  // A watch deletion may arrive before the first search or after an account switch.
  if (alertHistory.uid !== uid) {
    const saved = loadToldAlerts(uid);
    if (saved) {
      saveToldAlerts(uid, {
        places: saved.places.filter(place => place.taskId !== taskId),
        taskIds: saved.taskIds.filter(id => id !== taskId),
      });
    }
    return;
  }
  const places = alertHistory.places.filter(place => place.taskId !== taskId);
  if (alertHistory.taskIds.delete(taskId) || places.length !== alertHistory.places.length) {
    alertHistory.places = places;
    saveTold(uid);
  }
}
