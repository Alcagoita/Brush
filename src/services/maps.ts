/**
 * maps.ts — place discovery and native Maps handoff.
 *
 * Live place discovery uses Brush's POI API. The "Open in Maps"
 * CTA deep-links to the device's native Maps application.
 */

import { Linking, Platform } from 'react-native';
import type { Feature, Polygon } from 'geojson';
import { cloudflareCoverageProxy, cloudflarePoiAllProxy, cloudflareRequestCoverageProxy, type CloudflareNearbyRequest, type RequestCoverageResponse } from './cloudflarePoiFunctions';
import { forgetTown, keepTown, loadTown, townPlacesAround } from './firstPlaces';
import { stopWatchingTown, watchTown } from './townReady';
import { getDistanceMeters } from './geoDistance';
import { getCachedCity, putCachedCity } from './reverseGeocodeCache';
import { PoiType, poiCatalogLabel } from '../types';
import type { RestaurantFoodType } from './restaurantFoodTypes';
import type { StoreSubtype } from './storeSubtypes';
import type { FinancialServiceKind } from './financialServiceKinds';
import type { PoiRecordSource } from './placeIdentity';
import { reportHandledError, reportSearchError, tellCrashlytics } from './crashlytics';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface NearbyPlace {
  /**
   * Stable source-specific id: an Overture GERS id or one of our own
   * prefixed registry ids when it came from Brush's API, an OSM element id
   * when it came from OSM — NOT a Google Places id. Which chain produced it
   * is on the PoiSearchResult (`source`); which table our API read it from
   * is `sourceKind` below. `placeIdentity.placeSourceRef` turns the pair
   * into the identity ref the habitat cache stores — callers writing
   * cross-source identity go through that, never guess from the id's shape.
   * Safe as a same-batch dedup/lookup key (a single searchNearbyPlaces call
   * is always single-source), not safe as a stable cross-tick or
   * cross-source identity.
   */
  placeId: string;
  /** The OpenStreetMap element (`way/123`) this place is known by; cache answers only. */
  osmId?: string;
  /**
   * The table our API read this row from (KAN-451) — only set on a
   * Cloudflare answer, and what makes `placeId` interpretable there.
   * Undefined for OSM and cache answers.
   */
  sourceKind?: PoiRecordSource;
  /** Human-readable place name. */
  name: string;
  /** Original source label and explicitly tagged translations, retained for offline caching. */
  nameOriginal?: string;
  nameLocal?: string | null;
  nameLocalLang?: string | null;
  names?: Record<string, string>;
  countryCode?: string | null;
  /** KAN-569: the smallest named area this place sits in (Belém), as served; null/absent when none is known. */
  areaName?: string | null;
  /** Latitude of the place. */
  lat: number;
  /** Longitude of the place. */
  lng: number;
  /** Straight-line distance from the search origin in metres. */
  distanceMeters: number;
  /** Google Places' own `primaryType` field — a place can carry several
   *  secondary type tags (e.g. a supermarket occasionally also tagged
   *  shopping_mall), so anything that needs to trust a SPECIFIC type (not
   *  just "this place matched one of our requested types") should check
   *  this, not assume the bucket it landed in reflects its true kind. Comes
   *  straight from the API — reliable, unlike guessing from `types[0]`
   *  (that array's order isn't guaranteed to put the primary type first). */
  primaryType?: string;
  /** Google's full `types` array (KAN-282) — even a place whose primaryType
   *  IS shopping_mall can still be an individual store inside a real mall
   *  that Google (or OSM) mistagged, distinguishable by ALSO carrying a
   *  specific category type (e.g. "clothing_store", "supermarket") — a real
   *  mall entity's types are just shopping_mall + generic boilerplate. */
  types?: string[];
  /** Approximate building-footprint area in m² (KAN-282), carried through
   *  from OSM (osmPlaces.OsmPlace / the habitat cache) — a real destination
   *  shopping mall is a large building; a small strip mall or a mistagged
   *  store is a tiny footprint or a bare point. Only ever set for OSM-sourced
   *  shopping_mall places; undefined for Google results (Nearby Search
   *  returns no geometry) and for point-only OSM nodes. */
  footprintAreaM2?: number;
  /** The place's own site, carried through from OSM's `website` tag via the
   *  habitat cache (KAN-293). Only ever populated for OSM-sourced rows —
   *  Google results never set it, since we don't request that field. Used
   *  solely to decide whether the cluster box's leisure line can offer a
   *  ticket link; undefined simply means "no known site", never "look one up". */
  website?: string;
  /** Stored offline subtype for restaurant places, when known from the local dictionary/cache. */
  restaurantFoodType?: RestaurantFoodType;
  /** All authoritative restaurant cuisines returned by Cloudflare, when known. */
  restaurantFoodTypes?: RestaurantFoodType[];
  /** Stored offline subtype for store places, when known from the local dictionary/cache. */
  storeSubtype?: StoreSubtype;
  /** All authoritative store kinds returned by Cloudflare, when known. */
  storeSubtypes?: StoreSubtype[];
  /** All authoritative financial-service kinds returned by Cloudflare, when known. */
  financialServiceKinds?: FinancialServiceKind[];
  /** KAN-318: default opening window, minutes from local midnight. null/undefined = always open (also 24h / unknown). */
  openMin?: number | null;
  closeMin?: number | null;
  /** Canonical brand returned by Brush's POI API, when classified. */
  brand?: string | null;
  /**
   * Which floor of a building this is on, as a bare integer string ("-1",
   * "0", "2" — KAN-503), or null. Null nearly everywhere; inside a shopping
   * centre it's what locates a shop (KAN-512). The app adds the word.
   */
  floor?: string | null;
}

/** A request-specific nearby bucket. Generic requests omit `attribute`; subtype
 * requests are independently limited by the API so one broad type cannot
 * crowd out a cuisine or store kind. */
export type NearbySearchRequest = CloudflareNearbyRequest;

// ─── Haversine distance ────────────────────────────────────────────────────────
//
// Moved to geoDistance.ts (KAN-342) — osmPlaces.ts needs it and maps.ts now
// needs osmPlaces.ts (the OSM failsafe in searchNearbyPlaces below), so it
// can't live in either file without creating a cycle. Re-exported here so
// every existing `from './maps'` import site is unaffected.

const DEG_TO_RAD = Math.PI / 180;

export { getDistanceMeters } from './geoDistance';

// ─── Reverse geocoding — city / area name (KAN-301) ────────────────────────────
//
// Uses OpenStreetMap's free Nominatim service — no API key, no Google, and the
// same source the app already uses for places (osmPlaces.ts / Overpass). Called
// straight from the device (like Overpass), gated by useLanternState so it only
// fires when an Outside city label will actually be shown; volume is far under
// Nominatim's usage policy. Any failure falls back to "Outside" at the caller.

const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
const NOMINATIM_TIMEOUT_MS = 8_000;
// Nominatim (like Overpass) asks every client to identify itself; unlabeled
// traffic risks being rate-limited or blocked. Shared by reverse geocoding
// (this section) and the destination/address autocomplete below.
const NOMINATIM_USER_AGENT = `BrushApp/${require('../../package.json').version}`;
// Nominatim's usage policy caps traffic at 1 request/second per caller.
const NOMINATIM_MIN_INTERVAL_MS = 1_000;
// reverseGeocode and the autocomplete search below get their OWN clock each
// (KAN-320 review) — they used to share one, and reverseGeocode fires on
// every GPS fix from useLanternState's background polling (TodayScreen stays
// mounted under a pushed Trip Planner/off-grid screen, so it keeps ticking
// even while the user is searching). Sharing a clock meant a user's search
// almost always lost the race against that ambient background traffic and
// came back with zero results. Two independent 1 req/s clocks are still
// trivially inside Nominatim's policy for this app's real-world volume.
let lastReverseGeocodeRequestAt = 0;

// In-memory cache of resolved cells for this session (the fast path; the
// SQLite layer below makes a name survive restarts). Keyed on coords rounded to
// ~3 decimals (≈100 m) so nearby fixes reuse one result. `null` = resolved, no
// name — cached too, so we don't re-hit Nominatim for the same empty cell.
const reverseGeocodeMem = new Map<string, string | null>();

/** Rounds a coordinate to a ~100 m cache cell key. */
function reverseGeocodeCell(lat: number, lng: number): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

/** The subset of Nominatim's `address` object we consider for a city label. */
export interface OsmAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  suburb?: string;
  county?: string;
}

/**
 * Preference order for the Lantern's "Outside" label: the most specific
 * populated-place field Nominatim returns wins. We stop at `county` — never a
 * state or country, since a bare region name is worse than the "Outside"
 * fallback the caller supplies. Exported (with the extractor) for unit testing.
 */
const CITY_FIELD_PRIORITY: (keyof OsmAddress)[] = [
  'city', 'town', 'village', 'municipality', 'suburb', 'county',
];

/** Pure extractor — the best display name from a Nominatim `address`, or null. */
export function extractCityName(address: OsmAddress | null | undefined): string | null {
  if (!address) { return null; }
  for (const field of CITY_FIELD_PRIORITY) {
    const value = address[field];
    if (value) { return value; }
  }
  return null;
}

/**
 * Reverse-geocode a coordinate to a city / area name for the Lantern's
 * "Outside" state via OSM Nominatim. Cached (session memory + SQLite) and rate
 * limited to 1 request/second per Nominatim's usage policy. Returns null on a
 * cache/rate-limit skip or any failure (offline, no result) — the caller shows
 * "Outside" instead. Never throws.
 */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  const cell = reverseGeocodeCell(lat, lng);

  // 1) Session cache — free, no network, no rate-limit cost.
  if (reverseGeocodeMem.has(cell)) { return reverseGeocodeMem.get(cell) ?? null; }

  // 2) Persistent cache — a name resolved in a previous session/before a restart.
  const persisted = getCachedCity(cell);
  if (persisted.hit) {
    reverseGeocodeMem.set(cell, persisted.city);
    return persisted.city;
  }

  // 3) Rate limit — never two reverse-geocode requests within 1 s. Skips
  // rather than waits: this is a background label refresh, not a user action
  // waiting on a result — see the autocomplete search below for the
  // user-facing counterpart, which waits instead.
  const now = Date.now();
  if (now - lastReverseGeocodeRequestAt < NOMINATIM_MIN_INTERVAL_MS) { return null; }
  lastReverseGeocodeRequestAt = now;

  const url = `${NOMINATIM_REVERSE_URL}?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NOMINATIM_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': NOMINATIM_USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) { tellCrashlytics('[maps] Nominatim refused', { status: res.status }); return null; }
    const json = (await res.json()) as { address?: OsmAddress };
    const city = extractCityName(json.address);
    reverseGeocodeMem.set(cell, city);
    putCachedCity(cell, city);
    return city;
  } catch (err) {
    reportHandledError('[maps] naming the place failed', err);
    // Transient failure — don't cache, so a later attempt can retry.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Test-only: clears the session reverse-geocode cache and rate-limit clock. */
export function __resetReverseGeocodeForTests(): void {
  reverseGeocodeMem.clear();
  lastReverseGeocodeRequestAt = 0;
}

// ─── Places API — Nearby Search ───────────────────────────────────────────────

/**
 * Which live source actually answered a searchNearbyPlaces call — 'cache'
 * is set by callers that answer from the on-device habitat cache instead
 * of calling searchNearbyPlaces at all (e.g. proximity.ts's KAN-237
 * trip/mall-area and offline-fallback branches), not by this file.
 *
 * There is no 'google' value — Google Places has no role in this path.
 * The 'osm' value remains for older cached answers and explicit OSM workflows;
 * live nearby search uses Brush's own API only.
 */
export type PoiSearchSource = 'cloudflare' | 'osm' | 'cache';

/** Mirrors the Cloudflare Worker's own `city.status` — see cloudflarePoiFunctions.ts's PoiAllResponse. */
export type PoiCoverageStatus = 'none' | 'building' | 'ready';

export interface PoiSearchResult {
  results: Record<string, NearbyPlace[]>;
  source: PoiSearchSource;
  /** True when Brush's API completed a query with no matching places. */
  cloudflareSettledEmpty?: boolean;
  /** Only meaningful for a live API answer — undefined for a cached answer. */
  coverageStatus?: PoiCoverageStatus;
  /** Present only when coverageStatus is 'building' and the Worker has an ETA to offer — currently always undefined (no ETA data exists yet); kept in the shape now so KAN-348/349 don't need to touch this contract again once it does. */
  retryAfterSeconds?: number;
  /**
   * The settlement the search ran in, named by the POI source (KAN-377).
   * Stored with the places it came with, so the area stays nameable offline
   * wherever we hold POIs. Only Cloudflare answers carry it — OSM doesn't
   * name settlements, and a cache answer already has whatever name it stored.
   */
  areaName?: string | null;
  /** KAN-605 — these are the temporary places of a town still being built: show them, never store them with ours. */
  firstPlaces?: boolean;
  /** KAN-605 — our own data has just taken over from them. */
  townReady?: boolean;
}

/**
 * Whether `source`/`coverageStatus` represent our best, fully-covered
 * answer — DERIVED, never stored. A separately-stored `degraded` boolean
 * that can drift out of sync with the source/coverageStatus it's supposed
 * to summarize is exactly the class of bug this function exists to
 * prevent (KAN-342 review) — compute it fresh every time instead.
 *
 * Only a Cloudflare answer from a 'ready' city counts as non-degraded.
 * OSM (older or explicit workflows) and 'cache' (an offline or bounded-area
 * fallback) are always degraded, even on a tick that found
 * real results — this describes the SOURCE's completeness, not whether
 * this particular search happened to find anything (see NearbyPlace vs.
 * "empty is not a failure" — a fully-covered city with genuinely zero
 * matching places nearby is NOT degraded).
 */
export function isPoiSearchDegraded(source: PoiSearchSource, coverageStatus?: PoiCoverageStatus): boolean {
  return !(source === 'cloudflare' && coverageStatus === 'ready');
}

interface CloudflareAttempt {
  ok: boolean;
  results?: Record<string, NearbyPlace[]>;
  /** Settlement name from the same answer (KAN-377) — undefined when the attempt failed. */
  placeName?: string | null;
  /** A completed global query with no matches. This is the only API result
   * that can contribute to the settled-zero coverage-demand decision. */
  settledEmpty?: boolean;
  error?: Error;
}

/**
 * Brush's own Cloudflare-backed global POI database (poi-api.brushaway.app).
 * A completed empty answer is valid; a transport failure remains an error so
 * callers can use their existing cache or retry behavior.
 *
 * KAN-347's single /poi/nearby call returns already-filtered buckets for the
 * requested types. A venue can correctly appear in more than one bucket.
 */
// KAN-346: which coarse cells we've already asked the Worker to record
// demand for this app session — records demand once per area, not once per
// proximity tick (proximity.ts re-searches every 200m/3min). Cleared on
// restart; the real, permanent dedupe lives server-side (the Worker dedupes
// on the reverse-geocoded municipality id, forever) — this Set is purely a
// courtesy to skip pointless round-trips, not a correctness requirement.
const coverageDemandRequestedCells = new Set<string>();

/** ~1km cells (2 decimal places) — matches KAN-354's eventual tier-1 scale, coarse enough that nearby ticks within the same area collapse to one request. */
function coverageDemandCellKey(lat: number, lng: number): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

/**
 * KAN-355 — the "zero check" (docs/poi-coverage-model.md). Reverse-geocodes
 * a coordinate to classify it into the three cases that decide whether an
 * empty search result deserves a worker trigger: an unmapped settlement
 * (record demand), a country with no settlement here — desert, farmland,
 * between towns (no worker, nothing to map), or no country at all — ocean,
 * Antarctica (no worker; a zero here is simply the truth). Reuses
 * extractCityName rather than re-implementing settlement-name extraction —
 * see its own doc comment for the field-priority reasoning.
 *
 * Own Nominatim call, deliberately not sharing reverseGeocode's cache or
 * rate-limit clock above: this only runs on a settled empty API result,
 * not a per-tick call that needs pacing against
 * Nominatim's policy the way the Lantern's ambient polling does.
 *
 * Returns null on any transport failure — callers must treat that as
 * "couldn't classify," and not record demand on a guess.
 */
export type LocationClassification = 'no-country' | 'no-settlement' | 'settlement';

async function classifyLocation(lat: number, lng: number): Promise<LocationClassification | null> {
  const url = `${NOMINATIM_REVERSE_URL}?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NOMINATIM_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': NOMINATIM_USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) { tellCrashlytics('[maps] Nominatim refused', { status: res.status }); return null; }
    const json = (await res.json()) as { address?: OsmAddress & { country_code?: string } };
    if (!json.address?.country_code) { return 'no-country'; }
    return extractCityName(json.address) ? 'settlement' : 'no-settlement';
  } catch (err) {
    reportHandledError('[maps] looking up the town failed', err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ask the Worker what it holds for this exact location, and how long to wait
 * before asking again (KAN-349).
 *
 * Distinct from requestCoverageDemandOnce below in the two ways the notice
 * needs: it returns the answer instead of discarding it, and it is NOT
 * deduped — a re-check is the whole point, and the dedupe cell would suppress
 * every one after the first for the rest of the session.
 *
 * Never throws: a failed check is "we still don't know", which leaves whatever
 * line is showing exactly as it was.
 */
export async function checkAreaCoverage(
  lat: number,
  lng: number,
): Promise<{ coverageStatus: PoiCoverageStatus; retryAfterSeconds?: number } | null> {
  try {
    const { coverageStatus, retryAfterSeconds } = await cloudflareRequestCoverageProxy(lat, lng);
    return { coverageStatus, retryAfterSeconds };
  } catch (err) {
    reportHandledError('[maps] area check failed', err);
    return null;
  }
}

/**
 * KAN-605 — record demand for the town and take the places to show while it is
 * built. Asked once per cell for the same types; one that asked for places and
 * got none may be repeated, up to three times. Undefined means there was no
 * answer.
 */
async function askTown(
  lat: number,
  lng: number,
  requests: NearbySearchRequest[],
  holding: boolean,
): Promise<RequestCoverageResponse | undefined> {
  if (!holding && await classifyLocation(lat, lng) !== 'settlement') { return undefined; }
  const types = plainTypes(requests);
  const cell = coverageDemandCellKey(lat, lng);
  const key = `${cell}|${types.join()}`;
  if (coverageDemandRequestedCells.has(key)) { return undefined; }
  coverageDemandRequestedCells.add(key);
  try {
    const answer = await cloudflareRequestCoverageProxy(lat, lng, types);
    if (answer.coverageStatus === 'building' && answer.placeId) { watchTown(answer.placeId); }
    // A lookup or a Google call that failed looks like this: worth another try.
    const empty = answer.coverageStatus !== 'ready' && Object.keys(answer.places ?? {}).length === 0;
    if (empty && types.length > 0) {
      const tries = (emptyAnswers.get(key) ?? 0) + 1;
      emptyAnswers.set(key, tries);
      if (tries < MAX_EMPTY_ANSWERS) { coverageDemandRequestedCells.delete(key); }
    }
    return answer;
  } catch (err) {
    reportHandledError('[maps] asking for the town failed', err);
    // Un-mark the cell so a later proximity tick retries.
    coverageDemandRequestedCells.delete(key);
    return undefined;
  }
}

const MAX_EMPTY_ANSWERS = 3;
const emptyAnswers = new Map<string, number>();

/** Ours first; a temporary place with the same name within 50 m is the same shop. */
function mergeNearby(ours: NearbyPlace[], held: NearbyPlace[]): NearbyPlace[] {
  const extra = held.filter(h => !ours.some(o => o.name.toLowerCase() === h.name.toLowerCase()
    && getDistanceMeters(o.lat, o.lng, h.lat, h.lng) <= 50));
  return [...ours, ...extra].sort((a, b) => a.distanceMeters - b.distanceMeters);
}

/** Google knows no brand or kind, so a narrowed task waits for our own data. */
function plainTypes(requests: NearbySearchRequest[]): string[] {
  return [...new Set(requests.filter(r => !r.brand && !r.attribute).map(r => r.type))];
}

/** Queries typed Cloudflare buckets with the caller's per-bucket result limit. */
async function searchNearbyPlacesCloudflare(
  lat: number,
  lng: number,
  poiTypes: string[],
  radiusMeters: number,
  requests: NearbySearchRequest[],
  limitPerRequest: number,
): Promise<CloudflareAttempt> {
  try {
    const result: Record<string, NearbyPlace[]> = {};
    for (const poiType of poiTypes) { result[poiType] = []; }
    // The Worker accepts at most 32 independent request buckets. A user can
    // legitimately have more distinct Store brands than that, so split the
    // request rather than allowing one oversized batch to discard every type.
    const MAX_NEARBY_REQUESTS_PER_CALL = 32;
    const data = { results: {} as Awaited<ReturnType<typeof cloudflarePoiAllProxy>>['results'], placeName: null as string | null };
    for (let start = 0; start < requests.length; start += MAX_NEARBY_REQUESTS_PER_CALL) {
      const response = await cloudflarePoiAllProxy(
        lat,
        lng,
        radiusMeters,
        requests.slice(start, start + MAX_NEARBY_REQUESTS_PER_CALL),
        limitPerRequest,
      );
      Object.assign(data.results, response.results);
      data.placeName ??= response.placeName ?? null;
    }
    const placesByType = new Map<string, Map<string, NearbyPlace>>();
    for (const request of requests) {
      const places = placesByType.get(request.type) ?? new Map<string, NearbyPlace>();
      placesByType.set(request.type, places);
      // KAN-344: a place returned in a subtype request's bucket matched that
      // subtype on the server. For group cuisines (pizza/asian/…) that match
      // is against raw_category_labels, so the place's own classified
      // food_cuisine can differ (a Pizzeria is often classified 'italian').
      // Tag the requested value onto the place so the client-side per-task
      // filter honors the server's decision instead of re-deriving it from
      // the classified value or the name.
      const requestFoodValues = (request.attribute?.dimension === 'food_cuisine' ? request.attribute.values : []) as RestaurantFoodType[];
      const requestStoreValues = (request.attribute?.dimension === 'store_kind' ? request.attribute.values : []) as StoreSubtype[];
      const requestFinancialServiceValues = (request.attribute?.dimension === 'financial_service_kind' ? request.attribute.values : []) as FinancialServiceKind[];
      for (const p of data.results[request.key] ?? []) {
        const existing = places.get(p.poi_id);
        if (existing) {
          const restaurantFoodTypes = [...new Set([
            ...(existing.restaurantFoodTypes ?? []),
            ...(p.attributes?.food_cuisine ?? []),
            ...requestFoodValues,
          ])] as RestaurantFoodType[];
          const storeSubtypes = [...new Set([
            ...(existing.storeSubtypes ?? []),
            ...(p.attributes?.store_kind ?? []),
            ...requestStoreValues,
          ])] as StoreSubtype[];
          const financialServiceKinds = [...new Set([
            ...(existing.financialServiceKinds ?? []),
            ...(p.attributes?.financial_service_kind ?? []),
            ...requestFinancialServiceValues,
          ])] as FinancialServiceKind[];
          if (restaurantFoodTypes.length > 0) {
            existing.restaurantFoodTypes = restaurantFoodTypes;
            existing.restaurantFoodType = restaurantFoodTypes[0];
          }
          if (storeSubtypes.length > 0) {
            existing.storeSubtypes = storeSubtypes;
            existing.storeSubtype = storeSubtypes[0];
          }
          if (financialServiceKinds.length > 0) {
            existing.financialServiceKinds = financialServiceKinds;
          }
          continue;
        }
        const restaurantFoodTypes = [...new Set([...(p.attributes?.food_cuisine ?? []), ...requestFoodValues])] as RestaurantFoodType[];
        const storeSubtypes = [...new Set([...(p.attributes?.store_kind ?? []), ...requestStoreValues])] as StoreSubtype[];
        const financialServiceKinds = [...new Set([...(p.attributes?.financial_service_kind ?? []), ...requestFinancialServiceValues])] as FinancialServiceKind[];
        const place: NearbyPlace = {
          placeId: p.poi_id,
          sourceKind: p.source,
          name: p.name,
          nameOriginal: p.name,
          nameLocal: p.name_local,
          nameLocalLang: p.name_local_lang,
          names: p.names,
          countryCode: p.country_code,
          areaName: p.area_name ?? null,
          lat: p.lat,
          lng: p.lng,
          distanceMeters: p.distanceMeters,
          primaryType: p.primary_poi_type,
          brand: p.brand,
          restaurantFoodType: restaurantFoodTypes[0],
          restaurantFoodTypes: restaurantFoodTypes.length > 0 ? restaurantFoodTypes : undefined,
          storeSubtype: storeSubtypes[0],
          storeSubtypes: storeSubtypes.length > 0 ? storeSubtypes : undefined,
          financialServiceKinds: financialServiceKinds.length > 0 ? financialServiceKinds : undefined,
          openMin: p.open_min,
          closeMin: p.close_min,
          floor: p.floor ?? null,
        };
        places.set(p.poi_id, place);
        result[request.type].push(place);
      }
    }
    for (const poiType of poiTypes) {
      result[poiType].sort((a, b) => a.distanceMeters - b.distanceMeters);
    }
    if (poiTypes.every(poiType => result[poiType].length === 0)) {
      return { ok: true, results: result, placeName: data.placeName ?? null, settledEmpty: true };
    }
    return { ok: true, results: result, placeName: data.placeName ?? null };
  } catch (error) {
    reportSearchError('[maps] places search failed', error);
    // Network error/timeout before any response — genuinely unknown, not
    // "none". A caller that cares can treat undefined as "couldn't tell."
    return { ok: false, error: error instanceof Error ? error : new Error('Brush POI search unavailable') };
  }
}

/**
 * Search for places of all given POI types within `radiusMeters` of `lat`/`lng`.
 *
 * `poiTypes` accepts our internal PoiType keys.
 *
 * Returns `{ results, source, coverageStatus?, retryAfterSeconds? }` —
 * `results` is a map keyed by the original poiType, each entry sorted
 * ascending by straight-line distance. See PoiSearchSource/isPoiSearchDegraded
 * above for what `source`/`coverageStatus` mean and how to use them.
 *
 * KAN-350: Brush's own API is the only live source. An empty API result is a
 * settled answer. A failed request throws so proximity and other callers can
 * use their existing offline-cache or retry behavior without treating an
 * unknown result as a genuine zero.
 */
export async function searchNearbyPlaces(
  lat: number,
  lng: number,
  poiTypes: string[],
  radiusMeters: number,
  requestedSearches: NearbySearchRequest[] = poiTypes.map(type => ({ key: type, type })),
  limitPerRequest = 20,
  /**
   * KAN-605 — only the live nearby search shows a new town's temporary places.
   * Every other caller may store what it gets, so it never receives them.
   */
  showFirstPlaces = false,
): Promise<PoiSearchResult> {
  if (poiTypes.length === 0) { return { results: {}, source: 'cloudflare' }; }

  const search = () => searchNearbyPlacesCloudflare(lat, lng, poiTypes, radiusMeters, requestedSearches, limitPerRequest);
  let cf = await search();

  // KAN-605 — a town we do not hold yet.
  /** The plain types our own answer has nothing of. */
  const nothingOfOurs = () => requestedSearches.filter(r => plainTypes([r]).length > 0
    && (cf.results?.[r.type]?.length ?? 0) === 0);
  let town = showFirstPlaces ? loadTown(lat, lng) : null;
  let townReady = false;
  if (!showFirstPlaces) {
    // Still record the demand, without asking for places and without waiting.
    if (cf.ok && cf.settledEmpty) { void askTown(lat, lng, [], false); }
  } else if (town) {
    // Whether it is ready comes from our database alone; the request that looks
    // the town up, and may cost a call, is only for a type showing nothing.
    const held = town;
    const covered = await cloudflareCoverageProxy(lat, lng, held.placeId).catch(err => {
      reportHandledError('[maps] town check failed', err);
      return undefined;
    });
    let ready = covered?.status === 'ready';
    if (!ready) {
      const missing = nothingOfOurs().filter(r => townPlacesAround(held, r.type, lat, lng, radiusMeters, 1).length === 0);
      const answer = missing.length > 0 ? await askTown(lat, lng, missing, true) : undefined;
      if (answer?.placeId && answer.placeId !== held.placeId) { town = null; }
      if (answer?.coverageStatus === 'ready') {
        ready = answer.placeId === held.placeId;
        town = ready ? held : null;
      } else if (answer?.placeId && answer.places && Object.keys(answer.places).length > 0) {
        town = keepTown(answer.placeId, lat, lng, answer.places);
      }
    }
    if (ready) {
      // Our answer above may be from before the build ended: ask again, and
      // keep the temporary places if that fails.
      const fresh = await search();
      if (fresh.ok) {
        cf = fresh;
        forgetTown();
        stopWatchingTown(held.placeId);
        townReady = true;
        town = null;
      }
    }
  } else if (cf.ok && (cf.settledEmpty || nothingOfOurs().length > 0)) {
    // A town still being built can answer in part: ask for what it lacks. The
    // Worker gives nothing for a town we hold.
    const answer = await askTown(lat, lng, nothingOfOurs(), false);
    if (answer?.coverageStatus !== 'ready' && answer?.placeId && answer.places && Object.keys(answer.places).length > 0) {
      town = keepTown(answer.placeId, lat, lng, answer.places);
    }
  }

  if (town) {
    // Until the build ends, ours and the places already paid for are shown
    // together; only ours knows a brand or a kind.
    const results: Record<string, NearbyPlace[]> = {};
    const plain = plainTypes(requestedSearches);
    let temporary = false;
    for (const type of poiTypes) {
      const ours = cf.results?.[type] ?? [];
      const held = plain.includes(type)
        ? townPlacesAround(town, type, lat, lng, radiusMeters, limitPerRequest)
        : [];
      if (held.length === 0) {
        results[type] = ours;
        continue;
      }
      temporary = true;
      // Ours and the ones already paid for, side by side (owner, 2026-12-17).
      results[type] = mergeNearby(ours, held);
    }
    // Nothing temporary showing where we have places of our own: that is an ordinary answer.
    if (temporary || !cf.ok || cf.settledEmpty) {
      return {
        results,
        source: 'cloudflare',
        coverageStatus: 'building',
        areaName: cf.placeName ?? null,
        firstPlaces: true,
      };
    }
  }

  if (cf.ok && cf.results) {
    return {
      results: cf.results,
      source: 'cloudflare',
      coverageStatus: 'ready',
      areaName: cf.placeName ?? null,
      cloudflareSettledEmpty: cf.settledEmpty === true,
      ...(townReady ? { townReady } : {}),
    };
  }
  throw cf.error ?? new Error('Brush POI search unavailable');
}

// ─── Deep-link to native Maps ─────────────────────────────────────────────────

/**
 * Opens the device's native Maps application and starts navigation to the
 * given coordinates.
 *
 * Android: `geo:0,0?q={lat},{lng}({label})`  — opens Google Maps or default
 * iOS:     `maps://?daddr={lat},{lng}`        — opens Apple Maps
 *          Falls back to Google Maps URL if Apple Maps cannot open.
 */
export async function openInMaps(
  lat: number,
  lng: number,
  label: string,
): Promise<void> {
  const encodedLabel = encodeURIComponent(label);

  let url: string;
  if (Platform.OS === 'android') {
    url = `geo:0,0?q=${lat},${lng}(${encodedLabel})`;
  } else {
    // Try Apple Maps first; fall back to Google Maps if unavailable.
    const appleMapsUrl = `maps://?daddr=${lat},${lng}`;
    const canOpenApple = await Linking.canOpenURL(appleMapsUrl);
    url = canOpenApple
      ? appleMapsUrl
      : `https://maps.google.com/?daddr=${lat},${lng}&q=${encodedLabel}`;
  }

  const canOpen = await Linking.canOpenURL(url);
  if (!canOpen) {
    // Last resort: open Google Maps in browser.
    url = `https://maps.google.com/?daddr=${lat},${lng}&q=${encodedLabel}`;
  }

  await Linking.openURL(url);
}

/**
 * Opens the device's native Maps app with a text search for `queryText`
 * anchored near `lat`/`lng` — Maps resolves the nearest matching place
 * itself (KAN-279). Unlike `openInMaps`, this never pins a specific place
 * we picked; the app deliberately doesn't rank/resolve a destination.
 *
 * Android: `geo:{lat},{lng}?q={queryText}` — a search, not a pin
 * iOS:     `maps://?q={queryText}&near={lat},{lng}` — Apple Maps search
 *          Falls back to a Google Maps search URL if Apple Maps can't open.
 */
export async function openMapsSearch(
  lat: number,
  lng: number,
  queryText: string,
): Promise<void> {
  const encodedQuery = encodeURIComponent(queryText);

  let url: string;
  if (Platform.OS === 'android') {
    url = `geo:${lat},${lng}?q=${encodedQuery}`;
  } else {
    const appleMapsUrl = `maps://?q=${encodedQuery}&near=${lat},${lng}`;
    const canOpenApple = await Linking.canOpenURL(appleMapsUrl);
    url = canOpenApple
      ? appleMapsUrl
      : `https://www.google.com/maps/search/?api=1&query=${encodedQuery}+near+${lat},${lng}`;
  }

  const canOpen = await Linking.canOpenURL(url);
  if (!canOpen) {
    url = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}+near+${lat},${lng}`;
  }

  await Linking.openURL(url);
}

/**
 * Opens a multi-stop Google Maps directions URL (KAN-281) — origin, ordered
 * waypoints, and a final destination, handed off to whatever Maps app the
 * device resolves the universal link to. We never compute the route
 * ourselves; this is purely a stop-order handoff.
 *
 * `stops` must already be in the desired visit order (see oneTripForAll.ts's
 * greedy ordering) and capped to Maps' own ~9-waypoint limit by the caller.
 */
export async function openMultiStopDirections(
  /** Null: Maps starts from where the phone is now (KAN-620). */
  origin: { lat: number; lng: number } | null,
  stops: { lat: number; lng: number }[],
): Promise<void> {
  if (stops.length === 0) { return; }

  const destination = stops[stops.length - 1];
  const waypoints = stops.slice(0, -1);

  // No travelmode param — Maps opens with its own default and the user
  // picks walking/driving/etc. themselves inside the app.
  let url = `https://www.google.com/maps/dir/?api=1`
    + (origin ? `&origin=${origin.lat},${origin.lng}` : '')
    + `&destination=${destination.lat},${destination.lng}`;

  if (waypoints.length > 0) {
    const waypointsParam = waypoints.map(w => `${w.lat},${w.lng}`).join('|');
    url += `&waypoints=${encodeURIComponent(waypointsParam)}`;
  }

  await Linking.openURL(url);
}

// ─── Distance display helper ───────────────────────────────────────────────────

/**
 * Formats a distance in metres for display.
 *   < 1000 m → "850 m"
 *   ≥ 1000 m → "1.2 km"
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * KAN-504 — a straight-line distance said loosely, for "about …":
 *   under 1 km → nearest 100 m, never below "500 m" (nearer is Nearby's job)
 *   from 1 km  → one decimal ("1.1 km")
 * 950 m rounds up to a kilometre, so it reads "1.0 km", not "1000 m".
 */
export function formatApproxDistance(meters: number): string {
  const hundreds = Math.max(500, Math.round(meters / 100) * 100);
  if (hundreds < 1000) {
    return `${hundreds} m`;
  }
  // Rounded in whole hundreds first: 950 / 1000 is 0.95, which toFixed(1)
  // would print as "0.9".
  return `${(Math.round(meters / 100) / 10).toFixed(1)} km`;
}

// ─── Place type search ────────────────────────────────────────────────────────

/**
 * Generic place type strings that convey no useful information to a user
 * (returned by the Places API alongside specific types like "gym").
 * We filter these out before displaying search results.
 */
const GENERIC_PLACE_TYPES = new Set([
  'establishment', 'point_of_interest', 'food', 'store', 'health', 'finance',
  'service', 'political', 'locality', 'sublocality', 'country', 'route',
  'street_address', 'premise', 'subpremise', 'postal_code', 'natural_feature',
  'transit_station', 'place_of_worship', 'geocode',
]);

/**
 * True for a generic Google Places type that conveys no useful information to
 * a user (see GENERIC_PLACE_TYPES above). Exported so other callers building
 * their own type list — e.g. poiTypeCache.ts's seed step — apply the exact
 * same exclusion policy as searchPlaceTypes' live results, instead of a
 * separately-maintained copy that can drift out of sync.
 */
export function isGenericPlaceType(type: string): boolean {
  return GENERIC_PLACE_TYPES.has(type);
}

/**
 * Human-readable labels for common Google Places primary types.
 * Covers the full taxonomy that users are likely to search for as
 * category location types.
 */
export const PLACE_TYPE_LABELS: Record<string, string> = {
  // Food & drink
  atm:                  'ATM',
  bakery:               'Bakery',
  bank:                 'Bank',
  bar:                  'Bar',
  cafe:                 'Café',
  fast_food_restaurant: 'Fast Food',
  night_club:           'Night Club',
  restaurant:           'Restaurant',

  // Health
  dentist:              'Dentist',
  doctor:               'Doctor',
  drugstore:            'Drugstore',
  gym:                  'Gym',
  fitness_center:       'Fitness Center',
  hospital:             'Hospital',
  pharmacy:             'Pharmacy',
  physiotherapist:      'Physiotherapist',
  spa:                  'Spa',
  sports_complex:       'Sports Complex',
  veterinary_care:      'Veterinary',

  // Shopping & retail
  beauty_salon:         'Beauty Salon',
  bicycle_store:        'Bicycle Store',
  book_store:           'Book Store',
  car_dealer:           'Car Dealer',
  car_rental:           'Car Rental',
  clothing_store:       'Clothing Store',
  convenience_store:    'Convenience Store',
  department_store:     'Department Store',
  electronics_store:    'Electronics Store',
  florist:              'Florist',
  grocery_store:        'Grocery Store',
  hair_care:            'Hair Salon',
  hardware_store:       'Hardware Store',
  home_goods_store:     'Home Goods',
  jewelry_store:        'Jewelry Store',
  laundry:              'Laundry',
  liquor_store:         'Liquor Store',
  locksmith:            'Locksmith',
  meal_delivery:        'Delivery',
  meal_takeaway:        'Takeaway',
  pet_store:            'Pet Store',
  shoe_store:           'Shoe Store',
  shopping_mall:        'Shopping Mall',
  storage:              'Storage',
  supermarket:          'Supermarket',

  // Services & finance
  accounting:           'Accounting',
  car_repair:           'Car Repair',
  car_wash:             'Car Wash',
  city_hall:            'City Hall',
  gas_station:          'Gas Station',
  insurance_agency:     'Insurance',
  post_office:          'Post Office',
  real_estate_agency:   'Real Estate',

  // Transport
  airport:              'Airport',
  bus_station:          'Bus Station',
  light_rail_station:   'Light Rail',
  subway_station:       'Subway Station',
  taxi_stand:           'Taxi',
  train_station:        'Train Station',
  transit_station:      'Transit Station',

  // Education & culture
  art_gallery:          'Art Gallery',
  library:              'Library',
  museum:               'Museum',
  primary_school:       'Primary School',
  school:               'School',
  secondary_school:     'Secondary School',
  university:           'University',

  // Outdoor & leisure
  amusement_park:       'Amusement Park',
  aquarium:             'Aquarium',
  campground:           'Campground',
  lodging:              'Hotel',
  movie_theater:        'Movie Theater',
  park:                 'Park',
  stadium:              'Stadium',
  tourist_attraction:   'Tourist Attraction',
  zoo:                  'Zoo',
};

/**
 * Returns a human-readable label for a Google Places type string.
 * Falls back to title-casing the raw type (e.g. "fitness_center" → "Fitness Center").
 */
export function placeTypeLabel(type: string): string {
  return (
    poiCatalogLabel(type as PoiType) ??
    PLACE_TYPE_LABELS[type] ??
    type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
  );
}

/** A single autocomplete suggestion returned by an autocomplete search. */
export interface PlaceAutocompleteSuggestion {
  /** OSM Nominatim place id, prefixed so it cannot be mistaken for another source. */
  placeId: string;
  /** Display name of the place (e.g. "Nike Store", "Faro"). */
  name: string;
  /** Formatted secondary address line (e.g. "Oxford Street, London"). */
  address: string;
  lat?: number;
  lng?: number;
}

// ─── Nominatim search — destination / address autocomplete (KAN-320) ─────────
//
// Google Places' free establishment autocomplete has no OSM equivalent, but
// city and free-form address geocoding do — Nominatim's /search endpoint,
// same service already used for reverse geocoding above. Unlike Google
// Places, Nominatim returns lat/lon directly in the search response, so
// these two search functions need no follow-up getPlaceDetails call.

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

/**
 * `addresstype` values that mean "this result IS a settlement" — city/town/
 * village/etc, as opposed to a street, POI, or a bigger administrative region
 * (county/state/country) that also comes back tagged `category: "boundary"`.
 * Verified against live Nominatim responses (KAN-320 review) — `category`
 * alone can't distinguish these: Lisboa, Faro, and "Beja" (a county) all come
 * back as `category: "boundary", type: "administrative"`; `addresstype` is
 * the field that actually says "city" vs "county" vs "state".
 */
const NOMINATIM_SETTLEMENT_ADDRESS_TYPES = new Set([
  'city', 'town', 'village', 'hamlet', 'municipality',
]);

interface NominatimSearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  addresstype?: string;
  name?: string;
}

// Own clock, independent of reverseGeocode's (KAN-320 review) — see the
// NOMINATIM_MIN_INTERVAL_MS comment above for why these must not share one.
let lastAutocompleteRequestAt = 0;

/**
 * Blocks until it's safe to fire the next autocomplete request. Unlike
 * reverseGeocode's skip-and-return-null (fine for a background "Outside"
 * label refresh), a user-initiated search must not be silently dropped —
 * that read as "search is broken, no results ever come back" (KAN-320
 * review). Re-checks after each wait in case a concurrent search call
 * claimed the slot first.
 */
async function waitForAutocompleteSlot(): Promise<void> {
  for (;;) {
    const wait = NOMINATIM_MIN_INTERVAL_MS - (Date.now() - lastAutocompleteRequestAt);
    if (wait <= 0) { return; }
    await new Promise(resolve => setTimeout(resolve, wait));
  }
}

async function fetchNominatimAutocomplete(
  query: string,
  citiesOnly: boolean,
  lat?: number,
  lng?: number,
): Promise<PlaceAutocompleteSuggestion[]> {
  if (!query.trim()) { return []; }

  await waitForAutocompleteSlot();
  lastAutocompleteRequestAt = Date.now();

  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '8',
  });
  // Soft bias (not a hard restriction) toward the caller's current region,
  // same intent as a local destination search.
  if (lat != null && lng != null) {
    const delta = 0.5; // ~55 km at the equator — plenty for a soft bias box
    params.set('viewbox', `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`);
    params.set('bounded', '0');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NOMINATIM_TIMEOUT_MS);
  try {
    const res = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
      method: 'GET',
      headers: { 'User-Agent': NOMINATIM_USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) { tellCrashlytics('[maps] Nominatim refused', { status: res.status }); return []; }

    const raw = (await res.json()) as NominatimSearchResult[];
    const filtered = citiesOnly
      ? raw.filter(r => !!r.addresstype && NOMINATIM_SETTLEMENT_ADDRESS_TYPES.has(r.addresstype))
      : raw;

    return filtered.slice(0, 5).map((r) => {
      const parts = r.display_name.split(', ');
      return {
        placeId: `osm:${r.place_id}`,
        name:    r.name || parts[0],
        address: parts.slice(1).join(', '),
        lat:     parseFloat(r.lat),
        lng:     parseFloat(r.lon),
      };
    });
  } catch (err) {
    reportHandledError('[maps] address search failed', err);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Search for cities/towns/regions matching the user-typed `query` string
 * (KAN-234 Trip Planner destination search) — excludes individual businesses/
 * landmarks/street addresses, unlike searchAddressAutocomplete.
 *
 * `lat`/`lng`, when available, bias ambiguous queries (e.g. "Faro" — several
 * exist worldwide) toward the caller's current region — a soft bias, it
 * doesn't exclude far-away matches, just ranks nearby ones higher.
 *
 * Uses OSM Nominatim (KAN-320) — replaces the former Google Places `(cities)`
 * search. Results carry lat/lng directly, no getPlaceDetails follow-up needed.
 */
export async function searchDestinationAutocomplete(
  query: string,
  lat?: number,
  lng?: number,
): Promise<PlaceAutocompleteSuggestion[]> {
  return fetchNominatimAutocomplete(query, true, lat, lng);
}

/**
 * Free-form address search for the Settings "Home" flow (KAN-247) — no
 * settlement-only restriction, so a specific street address/premise resolves
 * just as well as a named place. Same 5-result cap and best-effort (never
 * throws) contract as the rest of this file's search functions.
 *
 * Uses OSM Nominatim (KAN-320) — replaces the former Google Places free-form
 * search. Results carry lat/lng directly, no getPlaceDetails follow-up needed.
 */
export async function searchAddressAutocomplete(
  query: string,
  lat?: number,
  lng?: number,
): Promise<PlaceAutocompleteSuggestion[]> {
  return fetchNominatimAutocomplete(query, false, lat, lng);
}

/** Test-only: clears the autocomplete rate-limit clock. */
export function __resetNominatimAutocompleteForTests(): void {
  lastAutocompleteRequestAt = 0;
}

// ─── Trip radius map preview (KAN-321) ────────────────────────────────────────
//
// Renders via @maplibre/maplibre-react-native against OpenFreeMap's free,
// keyless vector tiles (https://openfreemap.org) — no Google dependency on
// either platform, unlike react-native-maps (which has no non-Google native
// provider on Android). See TripPlannerScreen for the <Map>/<Camera>/
// <GeoJSONSource> usage.

const METERS_PER_DEGREE_LAT = 111_195;

/** OpenFreeMap's "Liberty" style — free, keyless vector tiles, no usage limits. */
export const TRIP_PREVIEW_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * A trip radius circle should occupy roughly this fraction of the preview
 * frame's smaller half-dimension, leaving visible padding around it rather
 * than touching the frame's edges.
 */
export const CIRCLE_FRACTION_OF_HALF_DIM = 0.4;

/**
 * Computes the MapLibre zoom level that fits a `radiusMeters` circle at
 * `lat` inside a `width`×`height` frame, leaving CIRCLE_FRACTION_OF_HALF_DIM
 * padding on the frame's smaller dimension — same visual contract as the
 * Google Static Maps preview this replaced (KAN-321/KAN-234).
 *
 * Standard Web Mercator meters-per-pixel formula:
 *   metersPerPixel = 156543.03392 * cos(lat) / 2^zoom
 * solved for the zoom that makes the desired radius match the padding
 * fraction of the frame's half-dimension.
 */
export function computeTripPreviewZoom(
  lat: number,
  radiusMeters: number,
  width: number,
  height: number,
): number {
  const halfDim = Math.min(width, height) / 2;
  const desiredMetersPerPixel = radiusMeters / (halfDim * CIRCLE_FRACTION_OF_HALF_DIM);
  const metersPerPixelAtZoom0 = 156_543.03392 * Math.cos(lat * DEG_TO_RAD);
  const zoom = Math.log2(metersPerPixelAtZoom0 / desiredMetersPerPixel);
  return Math.max(1, Math.min(20, zoom));
}

const CIRCLE_POLYGON_STEPS = 64;

/**
 * Builds a geographic circle polygon (GeoJSON Feature) centered on
 * `lat`/`lng` with the given `radiusMeters` — for a MapLibre <GeoJSONSource>/
 * <Layer type="fill"|"line"> radius overlay, which (unlike react-native-maps'
 * meters-based <Circle>) has no built-in geographic circle primitive; a
 * circle-radius paint property is always in screen pixels, not meters.
 *
 * Equirectangular approximation (same quality bar as getDistanceMeters/
 * osmPlaces.ts elsewhere in this file) — accurate enough for a small preview
 * circle, not meant for precise geodesy at any radius/latitude.
 */
export function buildTripPreviewCircle(
  lat: number,
  lng: number,
  radiusMeters: number,
): Feature<Polygon> {
  const latDegPerMeter = 1 / METERS_PER_DEGREE_LAT;
  const lngDegPerMeter = 1 / (METERS_PER_DEGREE_LAT * Math.cos(lat * DEG_TO_RAD));

  const coordinates: [number, number][] = [];
  for (let i = 0; i <= CIRCLE_POLYGON_STEPS; i++) {
    const angle = (i / CIRCLE_POLYGON_STEPS) * 2 * Math.PI;
    coordinates.push([
      lng + radiusMeters * Math.sin(angle) * lngDegPerMeter,
      lat + radiusMeters * Math.cos(angle) * latDegPerMeter,
    ]);
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [coordinates] },
  };
}
