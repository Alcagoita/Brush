/**
 * mallRoute.ts — KAN-282 "Mall/single-venue option for 'One trip for all of
 * these'".
 *
 * Adds an optional "In one place" card to the Itinerary Options screen: a
 * destination shopping mall within range that we know can solve some of the
 * trip's tasks, as a single-stop alternative to the stop-by-stop route.
 * Finding the malls is opportunistic — findMallOptions only reads data
 * already on hand (the user's mall snapshot and the offline habitat cache).
 * No qualifying mall is a normal outcome: the screen shows only the
 * stop-by-stop card.
 *
 * WHAT A MALL SOLVES (KAN-668, owner 2026-12-24). We say what we know and
 * assume nothing: a mall's number is how many of the trip's tasks we know a
 * place for inside it, asked of our API one mall at a time, and a mall we
 * know nothing useful in is not offered. The highest number comes first;
 * distance only breaks a tie.
 *
 * WHAT COUNTS AS A MALL (2026-07-19, decided with Olegário after a long
 * detour — see git history / Jira for the dead ends). Two things had to be
 * true and neither was reachable through Google Places:
 *
 *   1. It must be a REAL mall, not a store mistagged as one. Google's Nearby
 *      Search routinely returned individual shops carrying `shopping_mall`
 *      as a type, with no geometry to tell them apart, and was capped at 20
 *      results so a real distant mall could be crowded out entirely. OSM's
 *      `shop=mall` tag doesn't have this problem: a real mall is a `way` or
 *      `relation` (a mapped building footprint); a store or a tiny gallery
 *      is a bare `node` (a point) or a small footprint. So mall discovery is
 *      OSM-only now — Google is out of it entirely. The habitat cache
 *      (populated by proximity's background OSM refresh and trip-area
 *      downloads) is the source, and it works offline by construction.
 *   2. It must be BIG enough to be worth the trip. No API exposes a store
 *      count, but the OSM footprint area is a factual, free proxy: a Lisbon
 *      sample showed every famous destination mall (Colombo 117k m², Almada
 *      Forum 89k, Amoreiras 36k, Vasco da Gama 26k) sits well above the
 *      neighborhood galleries (mostly < 15k, down to sub-1k). A candidate
 *      qualifies only if its footprint area >= MALL_MIN_FOOTPRINT_M2. Bare
 *      nodes (no footprint) fail this automatically — the size gate subsumes
 *      the node-vs-footprint distinction, no separate check needed.
 *
 * The user's own mall snapshot (KAN-237 — a mall they explicitly downloaded)
 * is exempt from the size gate: they already vouched for it.
 *
 * Copy built from a mall states its name and the number of tasks we know a
 * place for there — never a distance (a straight line, KAN-470), never what
 * we don't know about it, never "biggest"/"largest" (not claimed).
 */

import { getDistanceMeters } from './maps';
import { queryHabitatCache } from './habitatCache';
import { ROUTE_MAX_RADIUS_M } from './destinationResolver';
import { poiTypeAllowsAnyBrand } from './brandDictionary';
import { cloudflareMallKnownProxy, type CloudflareMallNeed } from './cloudflarePoiFunctions';
import { insideRings } from './geoDistance';
import { buildMallRows } from './mallSuggestions';
import { buildNearbySearchRequests } from './nearbySearchRequests';
import { getVenueInventory, listStoredVenues, searchVenueUnits } from './venueInventory';
import type { MallSnapshot, Task } from '../types';
import { reportHandledError } from './crashlytics';

/** Minimum OSM building-footprint area (m²) for a cached mall to qualify as
 *  a destination worth the trip — calibrated against a real Lisbon sample
 *  (every famous mall sits well above this; neighborhood galleries below).
 *  The user's own downloaded snapshot is exempt (see header). */
const MALL_MIN_FOOTPRINT_M2 = 25_000;

/** How close two candidates must be to be treated as the same physical mall
 *  (dedup) — mall-footprint scale, not the whole trip's search radius. */
const MALL_DEDUP_RADIUS_M = 250;

/** Generic words stripped before comparing mall names for the duplicate-
 *  merge heuristic — without this, "Colombo Shopping Center" and "Galeria
 *  Uruguai" would share nothing, but so would two genuinely different malls
 *  that both happen to be a "Shopping Center". Only a shared MEANINGFUL word
 *  (the actual proper name) counts as a match. */
const MALL_NAME_STOPWORDS = new Set([
  'shopping', 'center', 'centre', 'centro', 'comercial', 'mall', 'galeria', 'the', 'de', 'do', 'da', 'of',
]);

export interface MallOption {
  placeId: string;
  /** OpenStreetMap element (`way/123`): how our API knows the mall. */
  osmId?: string;
  name: string;
  lat: number;
  lng: number;
  distanceMeters: number;
}

interface MallCandidate {
  placeId: string;
  osmId?: string;
  name: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  footprintAreaM2?: number;
  /** True for the user's own downloaded snapshot — exempt from the size gate. */
  userPinned: boolean;
}

/** A candidate qualifies if the user explicitly downloaded it (snapshot), or
 *  its OSM footprint is at least MALL_MIN_FOOTPRINT_M2 (a real destination
 *  mall, not a neighborhood gallery or a bare-node mistag). */
function qualifies(c: MallCandidate): boolean {
  return c.userPinned || (c.footprintAreaM2 ?? 0) >= MALL_MIN_FOOTPRINT_M2;
}

/** Strips generic mall-naming words/punctuation down to the meaningful
 *  proper-name tokens, for the duplicate-merge heuristic below. */
function meaningfulNameWords(name: string): string[] {
  return name
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !MALL_NAME_STOPWORDS.has(w));
}

/** Two candidates are treated as the SAME physical mall (e.g. the same mall
 *  cached under both a `way` and a `relation` OSM id) when they sit within
 *  MALL_DEDUP_RADIUS_M of each other AND share at least one meaningful name
 *  word. Distance alone would wrongly merge two unrelated neighbors; name
 *  alone would wrongly merge two branches of a chain across town. */
function isSameMall(a: MallCandidate, b: MallCandidate): boolean {
  if (getDistanceMeters(a.lat, a.lng, b.lat, b.lng) > MALL_DEDUP_RADIUS_M) { return false; }
  const wordsA = meaningfulNameWords(a.name);
  const wordsB = meaningfulNameWords(b.name);
  return wordsA.some(w => wordsB.includes(w));
}

/** Collapses near-duplicate entries for the same physical mall into one,
 *  keeping the nearest-to-user entry of each group as canonical, with the
 *  largest known footprint, so the size gate sees the best evidence, and that
 *  footprint's OSM id: the outline to look inside is the whole mall's. */
function mergeDuplicateMalls(candidates: MallCandidate[]): MallCandidate[] {
  const groups: MallCandidate[][] = [];
  for (const candidate of candidates) {
    const group = groups.find(g => g.some(existing => isSameMall(existing, candidate)));
    if (group) { group.push(candidate); } else { groups.push([candidate]); }
  }
  return groups.map(group => {
    const canonical = group.reduce((nearest, c) => c.distanceMeters < nearest.distanceMeters ? c : nearest);
    const largest = group.reduce((big, c) => (c.footprintAreaM2 ?? 0) > (big.footprintAreaM2 ?? 0) ? c : big, canonical);
    return { ...canonical, footprintAreaM2: largest.footprintAreaM2, osmId: largest.osmId, userPinned: group.some(c => c.userPinned) };
  });
}

function collectCandidates(
  coords: { lat: number; lng: number },
  mallSnapshot: MallSnapshot | null,
): MallCandidate[] {
  const candidates: MallCandidate[] = [];

  if (mallSnapshot) {
    const distanceToMall = getDistanceMeters(coords.lat, coords.lng, mallSnapshot.centerLat, mallSnapshot.centerLng);
    if (distanceToMall <= ROUTE_MAX_RADIUS_M) {
      candidates.push({
        placeId: mallSnapshot.placeId, name: mallSnapshot.name,
        lat: mallSnapshot.centerLat, lng: mallSnapshot.centerLng,
        distanceMeters: distanceToMall, userPinned: true,
      });
    }
  }

  const cachedMalls = queryHabitatCache(
    coords.lat, coords.lng, ['shopping_mall'], ROUTE_MAX_RADIUS_M, { maxResultsPerType: null },
  ).shopping_mall ?? [];
  candidates.push(...cachedMalls.map(c => ({
    placeId: c.placeId, osmId: c.osmId, name: c.name, lat: c.lat, lng: c.lng,
    distanceMeters: c.distanceMeters, footprintAreaM2: c.footprintAreaM2, userPinned: false,
  })));

  // Same physical mall from more than one source — dedupe by placeId, then
  // merge same-named neighbors (e.g. one mall cached under two OSM ids).
  const seen = new Set<string>();
  const deduped = candidates.filter(c => {
    if (seen.has(c.placeId)) { return false; }
    seen.add(c.placeId);
    return true;
  });

  return mergeDuplicateMalls(deduped);
}

/**
 * Every distinct qualifying mall within range, nearest first.
 * Qualifying = the user's own snapshot, or a cached OSM mall whose footprint
 * clears MALL_MIN_FOOTPRINT_M2 (see header). It is independent from walking
 * route resolution, so a mall remains a useful option when no walking POI
 * can be resolved. This is a local read only; the UI can cycle these options
 * without recalculating or searching again.
 */
export function findMallOptions(
  coords: { lat: number; lng: number },
  mallSnapshot: MallSnapshot | null,
): MallOption[] {
  return collectCandidates(coords, mallSnapshot)
    .filter(qualifies)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .map(({ placeId, osmId, name, lat, lng, distanceMeters }) => ({ placeId, osmId, name, lat, lng, distanceMeters }));
}

/** The nearest qualifying mall, retained for callers that need one result. */
export function findMallOption(
  coords: { lat: number; lng: number },
  mallSnapshot: MallSnapshot | null,
): MallOption | null {
  return findMallOptions(coords, mallSnapshot)[0] ?? null;
}

/** A mall and how many of the trip's tasks we know a place for inside it. */
export interface KnownMall extends MallOption {
  known: number;
}

export interface MallAnswer {
  /** The malls that solve something, most tasks first, then the nearest. */
  malls: KnownMall[];
  /** We looked inside every mall we could and none solves any of the tasks. */
  noneKnown: boolean;
  /** Some mall got no answer; asking again may add it. */
  unanswered: boolean;
}

/** We hold no outline for this mall, so there is nothing to say about it. */
const NO_OUTLINE = 'no-outline';
type Count = number | typeof NO_OUTLINE | null;

/** Counted on the phone, from a mapped centre's complete store list; null when we hold none for this mall. */
function countFromStoredList(mall: MallOption, tasks: Task[]): number | null {
  const venue = listStoredVenues().find(stored => insideRings(mall.lat, mall.lng, stored.rings));
  if (!venue || !getVenueInventory(venue.id)?.complete) { return null; }
  let unanswered = false;
  const rows = buildMallRows(tasks, poiType => searchVenueUnits(venue.id, { poiType }, () => { unanswered = true; }), []);
  return unanswered ? null : rows.length;
}

/**
 * The one thing a task needs, or undefined when nothing can answer it (a bank
 * task without its bank). A gym the user named is asked for by that name: any
 * other gym would not solve it.
 */
function needOf(task: Task): CloudflareMallNeed | undefined {
  const gymName = poiTypeAllowsAnyBrand(task.poi) && !task.poiBrand ? task.poiNameQuery?.trim() : undefined;
  return gymName
    ? { key: `gym:name:${gymName}`, type: 'gym', name: gymName }
    : buildNearbySearchRequests([task])[0];
}

async function countKnown(mall: MallOption, tasks: Task[]): Promise<Count> {
  const needs = tasks.map(needOf);
  const distinct = [...new Map(needs.flatMap(need => (need ? [[need.key, need] as const] : []))).values()];
  if (distinct.length === 0) { return 0; }
  let noAnswer: Count = null;
  if (mall.osmId) {
    try {
      const known = await cloudflareMallKnownProxy(mall.osmId, distinct);
      // A task counts once however many shops solve it, and two tasks that
      // need the same thing count as two: each reads its own need's answer.
      if (known) { return needs.filter(need => need && known[need.key] === true).length; }
      noAnswer = NO_OUTLINE;
    } catch { /* the stored list may still answer */ }
  }
  return countFromStoredList(mall, tasks) ?? noAnswer;
}

/**
 * Counts, for one trip's tasks, what we know in each mall it is given. One
 * request per mall, all together; a mall already answered is not asked again,
 * so the malls a later search adds are the only new requests. Never rejects:
 * a mall that got no answer and has no store list on the phone is left out.
 */
export function createMallCounter(tasks: Task[]): (malls: MallOption[]) => Promise<MallAnswer> {
  const answers = new Map<string, Promise<Count>>();
  const ask = (mall: MallOption): Promise<Count> => {
    // By what was looked into: a later search can give the same row another outline.
    const key = mall.osmId ?? `place:${mall.placeId}`;
    const held = answers.get(key);
    if (held) { return held; }
    const answer = countKnown(mall, tasks).catch(err => {
      reportHandledError('[mallRoute] no answer for a centre', err);
      return null;
    });
    answers.set(key, answer);
    void answer.then(count => { if (count === null) { answers.delete(key); } });
    return answer;
  };
  return async malls => {
    const counts = await Promise.all(malls.map(ask));
    const known = malls
      .map((mall, i) => ({ ...mall, known: typeof counts[i] === 'number' ? counts[i] as number : 0 }))
      .filter(mall => mall.known > 0)
      .sort((a, b) => b.known - a.known || a.distanceMeters - b.distanceMeters);
    return {
      malls: known,
      noneKnown: counts.includes(0) && counts.every(count => count === 0 || count === NO_OUTLINE),
      unanswered: counts.includes(null),
    };
  };
}
