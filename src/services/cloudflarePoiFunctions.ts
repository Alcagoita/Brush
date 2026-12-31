/**
 * cloudflarePoiFunctions.ts — typed calls against Brush's Cloudflare POI API.
 *
 * KAN-367: these three used to go through Firebase callables of the same
 * names; they now call poi-api.brushaway.app directly with the user's
 * Firebase ID token (see poiApi.ts). The exported names keep the `Proxy`
 * suffix to avoid unrelated call-site churn. The old Firebase callables were
 * retired in KAN-350.
 */

import type { PlaceAutocompleteSuggestion } from './maps';
import { Platform } from 'react-native';
import { getAndroidId } from 'expo-application';
import { poiApiGet, poiApiGetBinary, poiApiPost } from './poiApi';
import type { PoiRecordSource } from './placeIdentity';
import { reportHandledError } from './crashlytics';

export interface CoverageResponse {
  status: 'none' | 'building' | 'ready';
  placeId: string | null;
  buildId?: string | null;
  /** Exact byte size of the ready R2 SQLite export, when available. */
  exportBytes?: number | null;
}

/**
 * KAN-346's own response shape, distinct from CoverageResponse above (GET
 * /coverage) — `coverageStatus` answers for the exact requested location,
 * not a whole city, and `retryAfterSeconds` is only ever present once
 * KAN-354's extraction worker exists (this endpoint cannot return
 * `building` before then — see cloudflare/src/index.ts).
 */
export interface RequestCoverageResponse {
  coverageStatus: 'none' | 'building' | 'ready';
  placeId: string | null;
  retryAfterSeconds?: number;
  /** KAN-605 — places to show while the town is built, by type. */
  places?: Record<string, Array<{ id: string; name: string; lat: number; lng: number }>>;
}

export interface CloudflareNearbyRequest {
  /** Stable client key: response buckets are keyed by this, not broad POI type. */
  key: string;
  type: string;
  attribute?: {
    dimension: 'food_cuisine' | 'store_kind' | 'financial_service_kind';
    values: [string];
  };
  /** Canonical Gym/Bank brand. Validated by the proxy and Worker. */
  brand?: string;
}

interface PoiAllResponse {
  /** KAN-377 — the settlement the requested point falls in, as the place table names it. Null when the point is in no known settlement. */
  placeName?: string | null;
  results: Record<string, Array<{
    /**
     * Stable API identity in the namespace of `source`: an Overture GERS id,
     * a Foursquare id for a `legacy` row, or one of our own prefixed ids
     * (`community:`, `manual:`, …). Never a generated stand-in.
     */
    poi_id: string;
    /** Which table the row came from — what makes `poi_id` interpretable (KAN-451). Absent from an older Worker; read as Overture. */
    source?: PoiRecordSource;
    name: string;
    name_local?: string | null;
    name_local_lang?: string | null;
    names?: Record<string, string>;
    country_code?: string | null;
    /** KAN-569: the smallest named area this place sits in, as served. Null where none is known; absent from an older Worker. */
    area_name?: string | null;
    lat: number;
    lng: number;
    primary_poi_type: string;
    brand: string | null;
    category_label: string | null;
    address: string | null;
    /** KAN-318: default opening window, minutes from local midnight; null = always open. */
    open_min: number | null;
    close_min: number | null;
    /** Bare integer string ("-1", "2") or null (KAN-503). Absent from an older Worker. */
    floor?: string | null;
    distanceMeters: number;
    attributes: Record<string, string[]>;
  }>>;
}

export interface PlaceNameLanguagesResponse {
  countryCode: string | null;
  languages: string[];
}

/** Small settings lookup; a country import publishes its actual Overture language keys. */
export function cloudflarePlaceNameLanguages(
  location: { lat: number; lng: number } | { countryCode: string },
): Promise<PlaceNameLanguagesResponse> {
  const query = 'countryCode' in location
    ? `countryCode=${encodeURIComponent(location.countryCode)}`
    : `lat=${encodeURIComponent(location.lat)}&lng=${encodeURIComponent(location.lng)}`;
  return poiApiGet<PlaceNameLanguagesResponse>(`/poi/name-languages?${query}`);
}

/** KAN-647: cuisines and shop kinds, ranked for the country at this position. */
export function cloudflareTypeOrder(
  lat: number,
  lng: number,
): Promise<{ countryCode: string | null; food_cuisine: string[]; store_kind: string[] }> {
  return poiApiGet(`/poi/type-order?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
}

export function cloudflareCoverageProxy(lat: number, lng: number, placeId?: string): Promise<CoverageResponse> {
  const held = placeId ? `&placeId=${encodeURIComponent(placeId)}` : '';
  return poiApiGet<CoverageResponse>(
    `/coverage?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}${held}`,
  );
}

/** KAN-343 — authenticated SQLite export, streamed by the Worker from R2. Shape: docs/kan-450-overture-place-build.md. */
export function cloudflareExportProxy(placeId: string): Promise<Uint8Array> {
  return poiApiGetBinary(`/export/${encodeURIComponent(placeId)}`);
}

/** KAN-347 global typed nearby search — POST /poi/nearby. */
export function cloudflarePoiAllProxy(
  lat: number,
  lng: number,
  radiusMeters: number,
  requests: CloudflareNearbyRequest[],
  limitPerRequest = 20,
): Promise<PoiAllResponse> {
  // `radius`, not `radiusMeters` — the Worker's own field name, which the
  // retired Firebase proxy used to translate.
  return poiApiPost<PoiAllResponse>('/poi/nearby', {
    lat, lng, radius: radiusMeters, requests, limitPerRequest,
  });
}

/** What a task needs inside a shopping centre: a nearby request, or the gym the user named. */
export interface CloudflareMallNeed extends CloudflareNearbyRequest {
  name?: string;
}

/** The Worker answers at most this many needs per call. */
const MALL_NEEDS_PER_CALL = 32;

/**
 * KAN-668 — POST /malls/known: for each need, whether we know a place for it
 * inside this shopping centre (`osmId` is `way/123` or `relation/123`). False
 * means we don't know one; null, that we hold no outline for the centre. The
 * centre travels in the body because a failed call logs its path, and a centre
 * near the user says roughly where they are.
 */
export async function cloudflareMallKnownProxy(
  osmId: string,
  needs: CloudflareMallNeed[],
): Promise<Record<string, boolean> | null> {
  const calls: Promise<{ known: Record<string, boolean> | null }>[] = [];
  for (let start = 0; start < needs.length; start += MALL_NEEDS_PER_CALL) {
    calls.push(poiApiPost('/malls/known', { osm: osmId, requests: needs.slice(start, start + MALL_NEEDS_PER_CALL) }));
  }
  const answers = await Promise.all(calls);
  return answers.some(({ known }) => known === null) ? null : Object.assign({}, ...answers.map(({ known }) => known));
}

/** A page of a trip area is thousands of places, so it gets a longer transport budget than a nearby search. */
const POI_AREA_TIMEOUT_MS = 30_000;

/** KAN-600 — one page of the places inside a circle. `nextCursor` is null on the last page. */
export interface PoiAreaResponse {
  results: PoiAllResponse['results'];
  nextCursor: number | null;
}

/** KAN-600 — POST /poi/area: the Trip planner's offline area, a few geohash cells at a time. */
export function cloudflareAreaProxy(
  lat: number,
  lng: number,
  radiusMeters: number,
  types: string[],
  cursor: number,
): Promise<PoiAreaResponse> {
  return poiApiPost<PoiAreaResponse>('/poi/area', { lat, lng, radius: radiusMeters, types, cursor }, POI_AREA_TIMEOUT_MS);
}

/**
 * KAN-624 — this phone's ANDROID_ID, so the Worker can hold one phone to its
 * daily share of new towns whatever account it signs in with. Stable across
 * reinstalls; the Worker keeps only a hash of it. None on iOS.
 */
function phoneId(): string | undefined {
  if (Platform.OS !== 'android') { return undefined; }
  try {
    return getAndroidId() || undefined;
  } catch (err) {
    reportHandledError('[cloudflarePoiFunctions] no phone id', err);
    return undefined;
  }
}

/** KAN-346 — records demand for an uncovered location. See searchNearbyPlacesCloudflare (maps.ts) for the deduped fire-and-forget caller. */
export function cloudflareRequestCoverageProxy(lat: number, lng: number, types?: string[]): Promise<RequestCoverageResponse> {
  const phone = phoneId();
  return poiApiPost<RequestCoverageResponse>('/coverage/request', {
    lat, lng, ...(types?.length ? { types } : {}), ...(phone ? { phone } : {}),
  });
}

/** KAN-529 — one area the Worker found, as served. No rating or ranking field exists. */
export interface CloudflareArea {
  /** Stable id of the area: send it back in `exclude` to ask for other areas. */
  id: string;
  name: string;
  /** The municipality the area belongs to; equals `name` for a town; null where unknown. */
  city: string | null;
  lat: number;
  lng: number;
  /** Straight-line metres from the request point to the area's centre. */
  distance: number;
  found: string[];
  missing: string[];
  /** Largest distance in metres between the chosen types' nearest members in the area. */
  span: number;
}

/** KAN-529 — POST /poi/areas: which areas within `reach` hold the chosen types close together. `exclude` lists area ids already shown; `minDistance` leaves out areas closer than that (a "further" band); `hasMore` says whether other areas qualify. An empty list is a complete answer. */
export function cloudflarePoiAreasProxy(
  lat: number,
  lng: number,
  reach: number,
  types: string[],
  limit = 3,
  exclude: string[] = [],
  minDistance = 0,
): Promise<{ areas: CloudflareArea[]; hasMore: boolean }> {
  return poiApiPost<{ areas: CloudflareArea[]; hasMore: boolean }>('/poi/areas', { lat, lng, reach, types, limit, exclude, minDistance });
}

// Keep addresses in the authenticated POST body, never in the request URL.
export async function cloudflarePlaceSearch(
  query: string, kind: 'address' | 'destination', lat?: number, lng?: number,
): Promise<PlaceAutocompleteSuggestion[]> {
  const text = query.trim();
  if (!text) { return []; }
  const near = lat != null && lng != null
    ? { lat: Number(lat.toFixed(2)), lng: Number(lng.toFixed(2)) } : undefined;
  const { results } = await poiApiPost<{ results: PlaceAutocompleteSuggestion[] }>('/search', { text, kind, near });
  if (!Array.isArray(results)) { throw new Error('Search unavailable'); }
  return results.slice(0, 5);
}
