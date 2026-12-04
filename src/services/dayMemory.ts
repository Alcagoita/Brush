/**
 * dayMemory.ts — what a day out leaves behind (KAN-416). Pure: no React, no I/O.
 *
 * The memory is written only from what the app already knows: the places
 * something was brushed at (KAN-226) and the places the user passed close to
 * while the day was live (`Outing.nearPlaces`). No place is named that was
 * not one or the other, and no count is stated that was not observed.
 *
 * KAN-532 reuses writeDayMemory for a day nobody set up.
 */

import { COPY, getCopyLanguage } from '../constants/copy';
import { HERO_RADIUS_M, CLUSTER_LEISURE_TYPES, type NearPlace, type Outing, type Task } from '../types';
import type { NearbyPlace } from './maps';
import { getDistanceMeters } from './geoDistance';
import type { Coords } from './dayOut';

/** The most places a day keeps as "near" (the rule allows no more). */
export const NEAR_PLACES_MAX = 20;
/** The most places one sentence names; the rest are counted. */
export const MEMORY_NAMES_MAX = 4;

export type DayPart = 'morning' | 'afternoon' | 'evening';

export function isKeepsake(task: Pick<Task, 'kind'>): boolean {
  return task.kind === 'keepsake';
}

// ─── Near places ─────────────────────────────────────────────────────────────

/** Served names are final (the API's answer is the truth): compared exactly,
 *  stored and shown as served. A blank name is not a name. */
function isNamed(name: string | undefined): name is string {
  return !!name && name.trim().length > 0;
}

/**
 * The day's near places after one settled search: the ones already kept, then
 * any named place of a kind the day's lines carry (or a leisure kind) within
 * HERO_RADIUS_M of where that search ran. First-seen order, at most
 * NEAR_PLACES_MAX. Returns null when nothing new was seen, so nothing is written.
 */
export function nearPlacesFrom(
  kept: NearPlace[] | undefined,
  places: Partial<Record<string, NearbyPlace[]>>,
  at: Coords,
  lineTypes: readonly string[],
): NearPlace[] | null {
  const list = [...(kept ?? [])];
  if (list.length >= NEAR_PLACES_MAX) { return null; }
  const wanted = new Set<string>([...lineTypes, ...CLUSTER_LEISURE_TYPES]);
  let added = false;
  for (const [poiType, found] of Object.entries(places)) {
    if (!wanted.has(poiType) || !found) { continue; }
    for (const place of found) {
      const name = place.name;
      if (!isNamed(name) || list.length >= NEAR_PLACES_MAX) { continue; }
      if (getDistanceMeters(at.lat, at.lng, place.lat, place.lng) > HERO_RADIUS_M) { continue; }
      if (list.some(kept => kept.name === name)) { continue; }
      list.push({ name, poiType });
      added = true;
    }
  }
  return added ? list : null;
}

// ─── The caption: what happened, not what was chosen ─────────────────────────

/** The part of the day an hour falls in. Small hours count as evening. */
export function dayPart(hour: number): DayPart {
  if (hour >= 5 && hour < 12) { return 'morning'; }
  if (hour >= 12 && hour < 18) { return 'afternoon'; }
  return 'evening';
}

function hourOf(stamp: Outing['arrivedAt']): number | null {
  return stamp ? stamp.toDate().getHours() : null;
}

function isoOf(stamp: NonNullable<Outing['endedAt']>): string {
  const d = stamp.toDate();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function weekdayOf(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const locale = getCopyLanguage() === 'pt-PT' ? 'pt-PT' : 'en-GB';
  const long = new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: 'long' });
  return long.charAt(0).toLocaleUpperCase() + long.slice(1);
}

/**
 * "Saturday afternoon", or "Saturday, afternoon into evening" when the day
 * ran on. From the hours the user arrived and the day ended — the window the
 * user chose labels nothing here (epic rule 5).
 */
export function dayMemoryCaption(outing: Pick<Outing, 'date' | 'arrivedAt' | 'endedAt'>): string {
  const weekday = weekdayOf(outing.date);
  const start = hourOf(outing.arrivedAt);
  if (start == null) { return weekday; }
  const end = hourOf(outing.endedAt) ?? start;
  const from = dayPart(start);
  // A day still open at midnight is closed when the app is next opened, so an
  // end stamped on a later date says when the app noticed, not when the user
  // left. All that is known is that the day ran into the evening.
  const endedLater = outing.endedAt != null && isoOf(outing.endedAt) > outing.date;
  const to = endedLater ? 'evening' : dayPart(end);
  return COPY.dayMemory.caption(weekday, from, to);
}

// ─── The sentences ───────────────────────────────────────────────────────────

export interface DayMemory {
  caption: string;
  /** The sentences, or null when nothing was brushed and nothing was near. */
  text: string | null;
}

/**
 * The memory of a day. `brushedTasks` are the day's brushed lines (keepsakes
 * are ignored); `observedPlaces` the places the user passed close to.
 */
export function writeDayMemory(
  outing: Pick<Outing, 'date' | 'arrivedAt' | 'endedAt'>,
  brushedTasks: Pick<Task, 'done' | 'kind' | 'completedPlaceName'>[],
  observedPlaces: NearPlace[],
): DayMemory {
  const brushed = brushedTasks.filter(task => task.done && !isKeepsake(task));
  const names: string[] = [];
  const keep = (name: string | undefined) => {
    if (isNamed(name) && !names.includes(name)) { names.push(name); }
  };
  brushed.forEach(task => keep(task.completedPlaceName));
  observedPlaces.forEach(place => keep(place.name));

  const sentences: string[] = [];
  if (brushed.length > 0) { sentences.push(COPY.dayMemory.brushed(brushed.length)); }
  if (names.length > 0) {
    const shown = names.slice(0, MEMORY_NAMES_MAX);
    sentences.push(COPY.dayMemory.near(shown, names.length - shown.length));
  }
  return { caption: dayMemoryCaption(outing), text: sentences.length > 0 ? sentences.join(' ') : null };
}
