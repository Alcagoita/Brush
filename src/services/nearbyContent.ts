/**
 * nearbyContent.ts — what the Nearby card can show for a task, from one scan.
 * Shared by NearbyCard and Today (KAN-504), so both decide from the same scan
 * in the same render.
 */

import type { NearbyPlace } from './maps';
import type { PlacesMap } from './proximity';
import { HERO_RADIUS_M, type Task } from '../types';
import { restaurantPlacesForTask, restaurantTaskMatchesAnyPlace } from './restaurantFoodTypes';
import { storePlacesForTask, storeTaskMatchesAnyPlace } from './storeSubtypes';
import { financialServiceTaskMatchesPlace } from './financialServiceKinds';
import { isAsYouGo, unseenPlaces } from './asYouGo';
import { openLines } from './taskList';

/** The places of a task's type that fit its food type or store subtype, without those marked as seen (KAN-708). */
export function placesForTask(task: Task, places: NearbyPlace[]): NearbyPlace[] {
  if (task.poi === 'restaurant') { return restaurantPlacesForTask(task, places); }
  if (task.poi === 'store') { return storePlacesForTask(task, places); }
  return unseenPlaces(task, places);
}

export function taskMatchesAnyPlace(task: Task, places: NearbyPlace[]): boolean {
  if (task.poi === 'restaurant') { return restaurantTaskMatchesAnyPlace(task, places); }
  if (task.poi === 'store') { return storeTaskMatchesAnyPlace(task, places); }
  return true;
}

export interface NearbyHeroEntry { task: Task; places: NearbyPlace[]; poiType: string }

const sharesSlide = (entry: NearbyHeroEntry, task: Task) => entry.poiType === task.poi && !isAsYouGo(entry.task);

/**
 * What the Nearby card puts on screen: the hero slides (under HERO_RADIUS_M,
 * nearest first), then the tasks with a grey row. A kind that holds a hero
 * slide has no grey rows. Shared with the favourite notice (KAN-628).
 */
export function nearbyCardRows(tasks: readonly Task[], poiPlaces: PlacesMap): { heroEntries: NearbyHeroEntry[]; greyTasks: Task[] } {
  const poiTasks = tasks.filter(t => !t.done && t.poi != null);

  // One carousel entry per POI type that has a place within the hero zone,
  // one per task for restaurants and stores, and for one that stays open for a walk:
  // what it shows depends on what was seen on it (KAN-708).
  const heroEntries = poiTasks.reduce<NearbyHeroEntry[]>(
    (acc, t) => {
      if (!t.poi) { return acc; }
      const places = placesForTask(t, poiPlaces[t.poi] ?? []);
      if (!places?.length || places[0].distanceMeters >= HERO_RADIUS_M) { return acc; }
      if (!taskMatchesAnyPlace(t, places)) { return acc; }
      if (t.poi !== 'restaurant' && t.poi !== 'store' && !isAsYouGo(t) && acc.some(e => sharesSlide(e, t))) {
        // One slide per kind of place: the task with a list to paint takes it,
        // or its things could not be seen in the shop (KAN-706).
        const held = acc.findIndex(e => sharesSlide(e, t));
        if (openLines(t).length > 0 && openLines(acc[held].task).length === 0) { acc[held] = { task: t, places, poiType: t.poi }; }
        return acc;
      }
      acc.push({ task: t, places, poiType: t.poi });
      return acc;
    },
    [],
  ).sort((a, b) => a.places[0].distanceMeters - b.places[0].distanceMeters);

  const heroIds = new Set(heroEntries.map(e => e.task.id));
  const heroPoiTypes = new Set(heroEntries.filter(e => !isAsYouGo(e.task)).map(e => e.poiType));
  const greyTasks = poiTasks.filter(t => {
    if (!t.poi || heroIds.has(t.id) || (!isAsYouGo(t) && heroPoiTypes.has(t.poi))) { return false; }
    const places = placesForTask(t, poiPlaces[t.poi] ?? []);
    return !!places?.length && taskMatchesAnyPlace(t, places);
  });

  return { heroEntries, greyTasks };
}

/** The Nearby card has something to show: an open task with a matching place in the scan. */
export function nearbyCardHasContent(tasks: Task[], poiPlaces: PlacesMap): boolean {
  return tasks.some(t => {
    if (t.done || !t.poi) { return false; }
    const places = placesForTask(t, poiPlaces[t.poi] ?? []);
    return places.length > 0 && taskMatchesAnyPlace(t, places);
  });
}

/** A task is nearby only when a nearby place matches its selected kind. */
export function taskHasNearbyPlace(task: Task, places: PlacesMap): boolean {
  if (!task.poi) { return false; }
  const nearbyPlaces = unseenPlaces(task, places[task.poi] ?? []);
  return nearbyPlaces.length > 0
    && restaurantTaskMatchesAnyPlace(task, nearbyPlaces)
    && storeTaskMatchesAnyPlace(task, nearbyPlaces)
    && nearbyPlaces.some(place => financialServiceTaskMatchesPlace(task, place));
}
