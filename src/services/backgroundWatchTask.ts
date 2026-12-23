/**
 * backgroundWatchTask — KAN-637. Receives the location service's fixes.
 *
 * Imported once from index.js: the task must be defined before React mounts.
 */

import * as TaskManager from 'expo-task-manager';
import type { LocationObject } from 'expo-location';
import { BACKGROUND_WATCH_TASK, deliverBackgroundFix } from './geolocation';

TaskManager.defineTask(BACKGROUND_WATCH_TASK, async ({ data, error }) => {
  await deliverBackgroundFix((data as { locations?: LocationObject[] } | undefined)?.locations, error);
});
