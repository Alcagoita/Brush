/**
 * awayHere.ts — KAN-532 part 1: far from home, outside a centre, the app says
 * what on the list can be done around here. Pure rules, no I/O.
 *
 * Only what the app already holds is read (the habitat cache, the engine's
 * own Nearby places): the row never makes a request of its own. A task counts
 * only when a known place of its kind (and brand, for a brand task) is within
 * AWAY_REACH_M, and never when Nearby already shows it.
 */

import type { NearbyPlace } from './maps';
import type { PlacesMap } from './proximity';
import type { LanternStateKind } from '../utils/lantern';
import type { Task } from '../types';
import { bringAlongCandidates } from './dayOut';
import { addLocalDays } from '../utils/date';

/** Beyond the user's everyday area, well short of a trip (KAN-524's 50 km). */
export const AWAY_MIN_M = 5_000;
/** How far "around here" reaches: a little further than Nearby's 400 m. */
export const AWAY_REACH_M = 1_500;
/** Fewer than this is not worth a row. */
export const AWAY_MIN_TASKS = 2;
/** Shown on this many days in a row without a tap: the row rests. */
export const AWAY_IGNORE_LIMIT = 3;
/** How long it rests. */
export const AWAY_QUIET_DAYS = 7;

/** A brand task needs that brand; any other only its kind. */
function placeServes(task: Task, place: NearbyPlace): boolean {
  return !task.poiBrand || place.brand === task.poiBrand;
}

export interface AwayInput {
  lantern: LanternStateKind;
  /** Metres from home; null when home is not set or there is no fix. */
  homeDistanceM: number | null;
  /** A day live or waiting today: the day's own section speaks instead. */
  hasDayToday: boolean;
  /** The app is on its fallback source or still learning this area. */
  areaNotice: boolean;
  /** The current area's name, for the Go out card. */
  areaName: string | null;
  tasks: Task[];
  /** The engine's Nearby places (what Nearby already shows). */
  nearby: PlacesMap;
  /** The cache's places of the open tasks' kinds within AWAY_REACH_M. */
  inReach: Record<string, NearbyPlace[]>;
}

/** The kinds worth looking up in the cache, or none when the row cannot show. */
export function awayKinds(input: Omit<AwayInput, 'inReach' | 'nearby'>): string[] {
  if (!awayGatesPass(input)) { return []; }
  return [...new Set(bringAlongCandidates(input.tasks).map(task => task.poi!))];
}

function awayGatesPass(input: Omit<AwayInput, 'inReach' | 'nearby'>): boolean {
  return input.lantern === 'outside'
    && input.homeDistanceM != null
    && input.homeDistanceM >= AWAY_MIN_M
    && !input.hasDayToday
    && !input.areaNotice
    && !!input.areaName;
}

/** The tasks the row speaks of, or null when it must not show. */
export function awayTasks(input: AwayInput): Task[] | null {
  if (!awayGatesPass(input)) { return null; }
  const found = bringAlongCandidates(input.tasks).filter(task => {
    const kind = task.poi!;
    if ((input.nearby[kind] ?? []).some(place => placeServes(task, place))) { return false; }
    return (input.inReach[kind] ?? []).some(place => place.distanceMeters <= AWAY_REACH_M && placeServes(task, place));
  });
  return found.length >= AWAY_MIN_TASKS ? found : null;
}

// ─── Pacing: once a day, a rest after three ignored days ────────────────────

export interface AwayPace {
  /** The last date the row showed. */
  shownOn?: string;
  /** The last date it was tapped. */
  tappedOn?: string;
  /** Days in a row it showed and was not tapped. */
  ignored: number;
  /** No row before this date. */
  quietUntil?: string;
}

export const NO_PACE: AwayPace = { ignored: 0 };

/**
 * The row may show today. When today is a new day, the last day it showed
 * without a tap counts as ignored, and the third in a row starts the rest.
 */
export function paceForToday(pace: AwayPace, today: string): { show: boolean; next: AwayPace } {
  if (pace.quietUntil && today < pace.quietUntil) { return { show: false, next: pace }; }
  if (pace.shownOn === today) { return { show: true, next: pace }; }
  const ignored = pace.shownOn && pace.tappedOn !== pace.shownOn ? pace.ignored + 1 : pace.ignored;
  if (ignored >= AWAY_IGNORE_LIMIT) {
    return { show: false, next: { ignored: 0, quietUntil: addLocalDays(today, AWAY_QUIET_DAYS) ?? undefined, tappedOn: pace.tappedOn } };
  }
  return { show: true, next: { ...pace, ignored, shownOn: today, quietUntil: undefined } };
}

/** Tapped: nothing is being ignored. */
export function paceTapped(pace: AwayPace, today: string): AwayPace {
  return { ...pace, tappedOn: today, ignored: 0 };
}
