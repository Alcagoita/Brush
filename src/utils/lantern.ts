/**
 * lantern.ts — KAN-301 Lantern state resolver + home hysteresis.
 *
 * Pure decision logic for the Today header "Lantern": given the current place
 * context (mall/trip, already prioritized by proximity.ts's
 * findActivePlaceContext), the distance to the stored home, connectivity and a
 * reverse-geocoded city name, it decides the single state to render.
 *
 * Kept independent of geolocation/Firestore/theme so the mall > trip >
 * home/outside priority, the no-home branch and the home-boundary
 * hysteresis are all unit-testable without mocking any of them — mirroring
 * contextChip.ts, whose priority order this deliberately reuses.
 *
 * The resolver returns a copy-free discriminated union (raw names, not
 * localized strings); the Lantern component maps each kind to its icon, halo
 * token and localized label.
 */
import type { PlaceContext } from '../services/proximity';
import type { PoiCoverageStatus, PoiSearchSource } from '../services/maps';
import { isTodayWithinTripDates } from './contextChip';

export type LanternStateKind =
  | 'mall' | 'trip' | 'home' | 'outside' | 'locating' | 'unavailable';

export type LanternState =
  | { kind: 'mall'; name: string }
  | { kind: 'trip'; destination: string }
  | { kind: 'home' }
  | { kind: 'outside'; cityName: string | null }
  /** The position isn't known yet (no fix). A held state with
   *  its own visual ("Looking around…") — never Outside, which would flash on
   *  cold start and stick for a no-POI-task user until a fix arrives. Produced
   *  by the resolver; useLanternState owns the timing around it. */
  | { kind: 'locating' }
  /** The fix never arrived (past the ceiling). "Can't find you." Produced by
   *  useLanternState's timing, never the resolver. */
  | { kind: 'unavailable' };

/**
 * What the Lantern draws: a place state, or a day out on top of it (KAN-595).
 * The day is only shown. Everything that decides something from the Lantern
 * (quiet rows, calls, hints) keeps reading the place state, so no rule
 * changes while a day is live.
 */
export type LanternShown = LanternState | { kind: 'day'; name: string };

/**
 * A live day out wins over every state but a shopping centre, where the floor
 * leads (owner, 2026-12-13): centre, then day, then trip and the rest.
 * `liveDayName` is null while a day is waiting or has ended.
 */
export function showDayOut(state: LanternState, liveDayName: string | null): LanternShown {
  if (!liveDayName || state.kind === 'mall') { return state; }
  return { kind: 'day', name: liveDayName };
}

/**
 * Home-boundary hysteresis (KAN-301). GPS jitter at a boundary would otherwise
 * flip Home → Outside → Home every few seconds, so we use a distance buffer,
 * not a timer: enter Home at ≤1000 m, but leave only past 1200 m.
 *
 * Scaled up from the original 150 m / 200 m test values (KAN-342 follow-up):
 * Home is meant to represent the area the user lives in, not the building —
 * see HOME_RADIUS_M in services/home.ts. The buffer scales with the radius so
 * the boundary still sits well clear of normal walking-around jitter.
 */
export const HOME_ENTER_M = 1000;
export const HOME_LEAVE_M = 1200;

/**
 * Applies the enter-fast / leave-slow buffer to a known home distance.
 * Enter Home at ≤1000 m; once Home, leave only past 1200 m.
 */
export function resolveHomeProximity(distanceM: number, wasHome: boolean): boolean {
  return wasHome ? distanceM <= HOME_LEAVE_M : distanceM <= HOME_ENTER_M;
}

/** What the Lantern zone owes the user an explanation about (KAN-349). */
export type AreaNotice = 'building' | 'degraded' | 'nearestOnly';

export interface ResolveAreaNoticeInput {
  /** Which source answered the last search (getLastPoiSearchState). */
  source: PoiSearchSource | null;
  /** The Worker's latest answer for this location, from checkAreaCoverage — undefined until one lands. */
  coverageStatus: PoiCoverageStatus | undefined;
  /** KAN-605 — showing the temporary places of a town still being built. */
  firstPlaces?: boolean;
}

/**
 * Which line, if any, the Lantern zone shows (KAN-349).
 *
 * Only an `osm` answer can produce a line at all. That is the whole of the
 * "never on a normal empty result" rule: a Cloudflare answer with zero places
 * is a settled, complete answer about a covered area — an empty answer IS an
 * answer — and it reports `cloudflare`, so it falls straight through here.
 *
 * Given we are on the fallback source, the Worker's own coverage answer says
 * which of the two situations it is:
 *   • `building` — the area is being prepared. Temporary, progressing.
 *   • anything else, or no answer yet — a fault: our API didn't serve us and
 *     we are running thin. Not progress, so it gets the other line.
 *
 * `cache` (offline) and `null` (no search yet) produce nothing: offline is the
 * KAN-316 dot's territory, and that dot requires `source !== 'osm'` while both
 * lines here require `source === 'osm'`. The two are mutually exclusive by
 * construction — verified in the tests, never enforced by suppression logic.
 */
export function resolveAreaNotice({ source, coverageStatus, firstPlaces }: ResolveAreaNoticeInput): AreaNotice | null {
  if (firstPlaces) { return 'nearestOnly'; }
  if (source !== 'osm') { return null; }
  return coverageStatus === 'building' ? 'building' : 'degraded';
}

/** Every line the Lantern's one notice slot can show. */
export type LanternNotice = AreaNotice | 'updateNeeded' | 'looking' | 'noAnswer' | 'saving' | 'favouriteNear' | 'firstDaysHint' | 'nothingInCentre' | 'nothingNear' | 'closedNear';

/** The line that is a call (KAN-509): only it carries the dot. */
export function isLanternCall(notice: LanternNotice | null | undefined): notice is 'favouriteNear' {
  return notice === 'favouriteNear';
}

export interface ResolveLanternNoticeInput {
  /** KAN-682 — this Brush is too old to search for places. */
  updateNeeded?: boolean;
  /** The coverage line owed here, from resolveAreaNotice. */
  areaNotice: AreaNotice | null;
  /** KAN-720 — Nearby is empty because nothing has answered yet: still checking, or couldn't. */
  lookingLine?: 'looking' | 'noAnswer' | null;
  /** The battery saver is on (KAN-516). */
  batterySaver: boolean;
  /** Inside a centre we hold completely that solves none of the open place tasks (KAN-519). */
  nothingInCentre: boolean;
  /** The first-days hint is owed on this open (KAN-508, useLanternHint). */
  firstDaysHint?: boolean;
  /** A starred favourite is close by (KAN-509, resolveFavouriteNear). */
  favouriteNear?: boolean;
  /**
   * Outside a centre, nothing on the list within Nearby's reach (KAN-504,
   * resolveClusterRow's `sentence`). Never true together with nothingInCentre:
   * one needs the mall state, the other excludes it.
   */
  nothingNear: boolean;
  /**
   * KAN-616 — with nothingNear: a place matching a task is close by but
   * closed. The line says so instead of "nothing close by".
   */
  closedNear?: boolean;
}

/**
 * The one line the zone shows, if any. First wins (owner, 2026-12-08): an
 * update I need before I can look around (KAN-682), a
 * favourite close by (KAN-509, even while saving battery, never while the
 * area is learning or degraded), still checking or couldn't check (KAN-720,
 * owner 2027-01-02, same exception), saving battery (KAN-516), the coverage line
 * (KAN-349), the first-days hint (KAN-508), then "nothing on your list in
 * here" (KAN-519) or "nothing on your list close by" (KAN-504). The last two
 * are claims of knowledge, so they never show while the area is still learning
 * or degraded. The dot goes with the call only (isLanternCall).
 */
export function resolveLanternNotice(
  {
    updateNeeded = false, areaNotice, lookingLine = null, batterySaver, nothingInCentre, firstDaysHint = false, favouriteNear = false, nothingNear, closedNear = false,
  }: ResolveLanternNoticeInput,
): LanternNotice | null {
  if (updateNeeded) { return 'updateNeeded'; }
  if (favouriteNear && !areaNotice) { return 'favouriteNear'; }
  if (lookingLine && !areaNotice) { return lookingLine; }
  if (batterySaver) { return 'saving'; }
  if (areaNotice) { return areaNotice; }
  if (firstDaysHint) { return 'firstDaysHint'; }
  if (nothingInCentre) { return 'nothingInCentre'; }
  if (!nothingNear) { return null; }
  return closedNear ? 'closedNear' : 'nothingNear';
}

export interface ResolveLanternStateInput {
  /** Mall/trip context for the last position fix, or null (from proximity.ts). */
  placeContext: PlaceContext;
  todayIso: string;
  /** Whether a home address is stored at all (services/home). Optional: without one there is only outside (KAN-678). */
  homeSet: boolean;
  /** Whether the current position is known. */
  located: boolean;
  /** Distance in metres from the current position to the stored home, or null when the position isn't known yet. */
  homeDistanceM: number | null;
  /** Whether the previous render resolved to Home — feeds the hysteresis buffer. */
  wasHome: boolean;
  /**
   * The name to show for the current area, or null when we have none.
   *
   * Supplying only a name we can stand behind is the caller's job (KAN-377):
   * a live reverse geocode for this position, or the settlement name stored
   * with the POIs cached around it. This used to be blanked whenever the
   * device was offline, on the grounds that any name might be stale — but a
   * name stored against the places at this position is data about here, not a
   * guess, and blanking it meant an offline user got the word "Outside" while
   * the app held every shop around them.
   */
  cityName: string | null;
}

/**
 * Priority: mall > trip > home/outside. Mall and trip never need a position
 * fix. When there's no mall/trip context: locating while the position isn't
 * known yet (never guess Outside — that would flash on cold start and stick for
 * a no-POI-task user); otherwise home/outside via the hysteresis buffer, or
 * always outside when no home is stored (KAN-678).
 *
 * Exactly one kind is ever returned — never two indicators (doctrine §9).
 * Off-grid trips are excluded (a distinct concept, KAN-246).
 */
export function resolveLanternState({
  placeContext, todayIso, homeSet, located, homeDistanceM, wasHome, cityName,
}: ResolveLanternStateInput): LanternState {
  if (placeContext?.kind === 'centre') {
    // KAN-513 — inside the centre's outline; the name comes with the stored
    // outline, so it's correct offline too.
    return { kind: 'mall', name: placeContext.name };
  }
  if (placeContext?.kind === 'mall') {
    // The mall name comes from the stored snapshot, so it's correct offline too.
    return { kind: 'mall', name: placeContext.snapshot.name };
  }

  if (
    placeContext?.kind === 'trip' &&
    placeContext.trip.kind !== 'offgrid' &&
    isTodayWithinTripDates(placeContext.trip, todayIso)
  ) {
    return { kind: 'trip', destination: placeContext.trip.destination };
  }

  if (!located) { return { kind: 'locating' }; }
  if (homeSet) {
    if (homeDistanceM == null) { return { kind: 'locating' }; }
    if (resolveHomeProximity(homeDistanceM, wasHome)) { return { kind: 'home' }; }
  }

  // Outside. A null name reads as "Out and about" (the component substitutes
  // it) — the last resort, a word that claims no place.
  return { kind: 'outside', cityName };
}
