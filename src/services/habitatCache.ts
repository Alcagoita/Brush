/**
 * habitatCache.ts — offline "habitat" POI cache (KAN-228).
 *
 * A local SQLite cache of POIs sourced from OpenStreetMap (see osmPlaces.ts),
 * refreshed opportunistically whenever the live proximity search runs online
 * (wired in proximity.ts). No separate "frequently visited area" detection —
 * caching around wherever the live search already runs means places the user
 * actually visits stay fresh (re-refreshed each time), while rarely-visited
 * ones simply go stale and get evicted under the size budget. "Habitat"
 * emerges as a property of the cache's contents rather than a tracked signal.
 *
 * Cross-source place identity: the same physical place may be seen via our
 * API (Overture, or one of our own records), OSM, or — on rows cached before
 * KAN-342 — Google. Each source's id lives in its own column (see
 * placeIdentity.ts for why they must not share one).
 * `upsertPlace` is the single entry point every path goes through — it matches
 * an incoming candidate against existing rows (same POI type, within
 * IDENTITY_MATCH_RADIUS_M, similar normalized name) and merges the source ref
 * in rather than creating a duplicate, so a place seen via one source today
 * and the other tomorrow resolves to the same internal id. Consumers must
 * always key off this internal id, never a raw source id (KAN-228 AC).
 *
 * Google coordinates are never persisted long-term (Places ToS forbids it —
 * place IDs only): a Google-sourced candidate can only *merge into* an
 * already OSM-anchored row (updating its identity ref), never create a new
 * row or overwrite a row's lat/lng. Only OSM-sourced candidates create rows
 * or move a row's coordinates. `osm_fetched_at` tracks OSM freshness
 * specifically (for the 14-day staleness check) — `last_matched_at` tracks
 * any sighting (Google or OSM) for LRU eviction.
 *
 * Note: does NOT read from the cache to answer live proximity queries — that
 * wiring is KAN-229 ("cache-backed offline proximity"). This file only
 * builds and maintains the cache; queryHabitatCache is exposed for KAN-229
 * to call.
 *
 * Trip areas (KAN-234): a manually-downloaded travel area writes rows via
 * upsertTripPlace instead of upsertPlace, tagging them with a cache_area_id
 * (joins to the Trip Firestore doc) and an expires_at (date-tied to the
 * trip, instead of the opportunistic pool's osm_fetched_at/staleness
 * regime). Trip rows are exempt from enforceSizeBudget's LRU eviction —
 * only deleteExpiredTripPlaces or an explicit deleteTripAreaPlaces (trip
 * deletion) removes them — so an unrelated burst of opportunistic caching
 * elsewhere can never silently evict an unexpired trip's coverage.
 * queryHabitatCache is untouched: it already answers by lat/lng + poiType
 * regardless of cache_area_id, so a downloaded trip area transparently
 * serves offline queries once the user is physically there.
 */

import * as SQLite from 'expo-sqlite';
import NetInfo from '@react-native-community/netinfo';
import { normalize } from './poiInference';
import { getCanonicalBrand } from './brandDictionary';
import type { NearbyPlace } from './maps';
import { getDistanceMeters, searchNearbyPlaces } from './maps';
import { parsePlaceNames } from './poiName';
import { OverpassHttpError, OverpassRateLimitedError, searchOsmPlacesStrict } from './osmPlaces';
import { POI_OSM_TAGS, SUPPLEMENTARY_OSM_TAGS, isPoiApiServableType, searchTypesFor } from '../types';
import { placeSourceRef, isFreelyStorable as refIsFreelyStorable, type PlaceSourceRef } from './placeIdentity';
import {
  inferRestaurantFoodTypeFromPlaceName,
  listRestaurantFoodTypes,
  type RestaurantFoodType,
} from './restaurantFoodTypes';
import {
  inferStoreSubtypeFromPlaceName,
  listStoreSubtypes,
  type StoreSubtype,
} from './storeSubtypes';
import { listFinancialServiceKinds, type FinancialServiceKind } from './financialServiceKinds';
import { reportHandledError } from './crashlytics';
import { getHomeLocation, isHomeKnown } from './home';

// ─── Constants ────────────────────────────────────────────────────────────────

/** A cached place's OSM data is re-fetched once older than this. */
export const HABITAT_CACHE_STALE_MS = 14 * 24 * 60 * 60 * 1_000; // 14 days

/** Default query/refresh radius around a search origin. */
export const HABITAT_RADIUS_M = 5_000;

/**
 * How far around the user the proactive download reaches (KAN-366).
 *
 * Its own constant, deliberately not shared with HABITAT_RADIUS_M or any
 * nearby radius even where the number happens to match: this one answers
 * "how much do we pull down ahead of time", and it will move on its own
 * evidence (data cost, testing) without dragging query or hero behaviour
 * with it. 1 km is more than a walking user gets through before the next
 * prefetch runs.
 */
export const HABITAT_PREFETCH_RADIUS_M = 1_000;

/**
 * Whether the proactive download waits for Wi-Fi (KAN-366). Off by default:
 * the download is how the app works, and at 21–36 KB per kilometre it is not
 * a cost worth asking anyone to opt into. The switch exists for the one real
 * concern — roaming or a metered plan — and only ever holds it back.
 *
 * Module-level and set from the app, matching how proximity.ts takes its own
 * preferences: this file is reached from background/best-effort paths that
 * have no user context to read Firestore with.
 */
let _wifiOnlyDownloads = false;

export function setWifiOnlyDownloads(enabled: boolean): void {
  _wifiOnlyDownloads = enabled;
}

/** The same preference, for other downloaders that must honour it (KAN-382 venue inventory). */
export function getWifiOnlyDownloads(): boolean {
  return _wifiOnlyDownloads;
}

/** Hard cap on total cached rows — keeps the on-device footprint small. */
export const MAX_CACHED_PLACES = 2_000;

/**
 * Separate cap for `shopping_mall` rows (KAN-282). They're excluded from the
 * MAX_CACHED_PLACES pool because ordinary LRU eviction is the wrong signal
 * for them (see enforceSizeBudget) — but "exempt from LRU" must not mean
 * "unbounded", or a well-travelled user's mall rows would grow forever.
 * Generous relative to reality (a dense metro yields ~45 within 5 km), so it
 * only ever bites after many cities.
 */
export const MAX_CACHED_MALLS = 200;

/** Two candidates within this distance (same POI type, similar name) are treated as the same place. */
const IDENTITY_MATCH_RADIUS_M = 150;

/** Caps each query type bucket — a global top-N across the whole query
 *  radius. Kept generous (not 5) mainly for mall discovery (KAN-282):
 *  mallRoute reads ALL `shopping_mall` rows in range to size-filter them, so
 *  a low cap could return only the nearest few small galleries and never
 *  surface the big destination mall further out. Ordinary POI resolution is
 *  unaffected either way — it only ever reads the nearest ([0]) result. */
const MAX_RESULTS_PER_TYPE = 50;

const DB_NAME = 'habitat_cache.db';

const DEG_TO_RAD = Math.PI / 180;
const METRES_PER_DEGREE_LAT = 111_195;

/**
 * A bounding box (in degrees) around lat/lng covering radiusMeters in every
 * direction. Longitude degrees shrink toward the poles (they're only
 * equivalent to latitude degrees at the equator), so the longitude delta is
 * corrected by cos(latitude) — clamped away from 0 so it never blows up near
 * the poles.
 */
type LongitudeRange = readonly [min: number, max: number];

function boundingBoxDeg(lat: number, lng: number, radiusMeters: number) {
  const latDeg = radiusMeters / METRES_PER_DEGREE_LAT;
  const cosLat = Math.max(Math.cos(lat * DEG_TO_RAD), 0.01);
  const lngDeg = radiusMeters / (METRES_PER_DEGREE_LAT * cosLat);

  // A longitude span covering half the globe or more contains every valid
  // longitude. This is only plausible very close to a pole, but avoids
  // generating invalid wrapped ranges there.
  const lngRanges: LongitudeRange[] = lngDeg >= 180
    ? [[-180, 180]]
    : lng - lngDeg < -180
      ? [[lng - lngDeg + 360, 180], [-180, lng + lngDeg]]
      : lng + lngDeg > 180
        ? [[lng - lngDeg, 180], [-180, lng + lngDeg - 360]]
        : [[lng - lngDeg, lng + lngDeg]];

  return {
    latMin: lat - latDeg, latMax: lat + latDeg,
    lngRanges,
  };
}

function longitudeRangePredicate(ranges: readonly LongitudeRange[]): string {
  return `(${ranges.map(() => 'lng BETWEEN ? AND ?').join(' OR ')})`;
}

function longitudeRangeParams(ranges: readonly LongitudeRange[]): number[] {
  return ranges.flatMap(([min, max]) => [min, max]);
}

// ─── DB handle (lazy, cached) ─────────────────────────────────────────────────

/** KAN-569 — bump to clear every stored area name once (see getDb). */
const AREA_NAME_SCHEMA_VERSION = 1;

let db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    // Only commit to the module-level `db` cache once every migration step
    // below has succeeded — assigning it upfront would mean a mid-migration
    // failure (e.g. the ALTER TABLE throwing on a real error) permanently
    // wedges the cache: `if (!db)` would be false forever after, so a later
    // call would never retry and would just hand back a half-migrated
    // handle for the rest of the process's lifetime.
    const database = SQLite.openDatabaseSync(DB_NAME);
    database.execSync(`
      CREATE TABLE IF NOT EXISTS habitat_places (
        id TEXT PRIMARY KEY,
        poi_type TEXT NOT NULL,
        name TEXT NOT NULL,
        is_generic_name INTEGER NOT NULL DEFAULT 0,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        google_place_id TEXT,
        osm_id TEXT,
        brand TEXT,
        osm_fetched_at INTEGER NOT NULL,
        last_matched_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_habitat_poi_type ON habitat_places(poi_type);
    `);
    // KAN-234 migration — habitat_places predates the cache_area_id/expires_at
    // columns (trip-area tagging + date-tied expiry), and CREATE TABLE IF NOT
    // EXISTS won't retrofit columns onto an already-existing on-device DB.
    // Check the actual schema instead of blindly ALTER-then-catch, so a real
    // failure (disk full, corruption) surfaces instead of being masked by a
    // blanket catch.
    const existingColumns = new Set(
      database.getAllSync<{ name: string }>('PRAGMA table_info(habitat_places)').map(c => c.name),
    );
    if (!existingColumns.has('cache_area_id')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN cache_area_id TEXT');
    }
    if (!existingColumns.has('expires_at')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN expires_at INTEGER');
    }
    // KAN-282 migration — building-footprint area for OSM-sourced malls, used
    // to filter destination malls from small ones. Nullable, and the NULL is
    // meaningful: it marks a row cached BEFORE this field existed, whose area
    // is simply unknown. A row fetched with geometry always stores a number
    // (0 for a bare node — see osmPlaces.OsmPlace.footprintAreaM2).
    if (!existingColumns.has('footprint_area_m2')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN footprint_area_m2 REAL');
    }
    // Backfill: a mall row with an unknown (NULL) area can never satisfy
    // mallRoute's size gate, so it would sit useless until it aged out
    // (HABITAT_CACHE_STALE_MS — up to 14 days). Force those rows stale so the
    // next refresh re-fetches them WITH geometry. Deliberately outside the
    // ADD COLUMN branch above: a device that already ran the build which
    // added the column still has NULL-area mall rows to repair. Self-
    // terminating — once refreshed every row holds a number (0 or an area),
    // so this matches nothing on later launches.
    database.runSync(
      `UPDATE habitat_places SET osm_fetched_at = 0
        WHERE poi_type = 'shopping_mall' AND footprint_area_m2 IS NULL AND osm_fetched_at > 0`,
    );
    // KAN-293 migration — the place's own site, from OSM's `website` tag. Only
    // ever read back to decide whether the cluster box's leisure line can
    // offer a ticket link; NULL simply means "OSM has no site for this place"
    // and the link is omitted. We never fetch to fill it.
    if (!existingColumns.has('website')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN website TEXT');
    }
    // KAN-317 migration — subtype metadata lets offline nearby matching keep
    // restaurant/store precision without relying only on name matching.
    if (!existingColumns.has('restaurant_food_type')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN restaurant_food_type TEXT');
    }
    if (!existingColumns.has('store_subtype')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN store_subtype TEXT');
    }
    // Financial services can carry more than one authoritative kind, unlike
    // the single restaurant/store fallback field. Keep the source-provided
    // list so offline route resolution can still honour a selected kind.
    if (!existingColumns.has('financial_service_kinds')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN financial_service_kinds TEXT');
    }
    // KAN-342 migration — Foursquare (via Cloudflare) became a third live
    // source, freely storable like OSM (Apache 2.0), with its own identity
    // column rather than being shoehorned into google_place_id or osm_id.
    if (!existingColumns.has('fsq_place_id')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN fsq_place_id TEXT');
    }
    // KAN-451 migration — our API serves Overture since KAN-438, and its own
    // registry records (community, manual, Multibanco) alongside. Each gets
    // its own column for the same reason Foursquare did: an id column that
    // lies about origin can't be audited against the source's terms, and
    // cross-source dedupe breaks the moment two namespaces share one. Rows
    // written between KAN-438 and this migration hold Overture ids under
    // fsq_place_id; they stay readable and count as coverage, and the next
    // live sighting fills overture_id beside them.
    if (!existingColumns.has('overture_id')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN overture_id TEXT');
    }
    if (!existingColumns.has('brush_id')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN brush_id TEXT');
    }
    // KAN-377 migration — the settlement this place sits in, as the POI source
    // named it. Stored per row so name coverage equals POI coverage: previously
    // the only offline names were reverseGeocodeCache's ~100 m cells, i.e. the
    // ground the user had physically stood on while online, while the POI cache
    // spans kilometres. NULL means a row cached before this existed, or from a
    // source that doesn't name areas (OSM) — the Lantern falls through to the
    // geocoded city, then to its no-name word, in that case.
    if (!existingColumns.has('area_name')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN area_name TEXT');
    }
    // KAN-368 follow-up — specific Store/Gym/Bank tasks match a canonical
    // brand. Keep it in the offline cache just like subtype metadata so a
    // cache-served tick does not erase a live match.
    if (!existingColumns.has('brand')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN brand TEXT');
    }
    // KAN-474: `name_en` is gone from this list. Nothing writes or reads it
    // any more, and a device that already added it keeps it, unused, until
    // the cache is rebuilt — dropping a nullable column nobody touches would
    // be a device migration for no gain.
    // KAN-382 — the floor inside a shopping centre ("-1", "0", "2"; KAN-503).
    // NULL means no floor stated, which is every place outside a centre.
    if (!existingColumns.has('floor')) {
      database.execSync('ALTER TABLE habitat_places ADD COLUMN floor TEXT');
    }
    // KAN-509 — the opening window the API serves, so a place read back from
    // the phone still knows whether it is open. NULL keeps meaning unknown.
    for (const column of ['open_min', 'close_min']) {
      if (!existingColumns.has(column)) {
        database.execSync(`ALTER TABLE habitat_places ADD COLUMN ${column} INTEGER`);
      }
    }
    for (const column of ['name_local', 'name_local_lang', 'names_json', 'country_code']) {
      if (!existingColumns.has(column)) {
        database.execSync(`ALTER TABLE habitat_places ADD COLUMN ${column} TEXT`);
      }
    }
    database.execSync('CREATE INDEX IF NOT EXISTS idx_habitat_cache_area ON habitat_places(cache_area_id);');
    // KAN-569 — until now `area_name` held the CITY the search ran in ("Lisboa").
    // It now holds the place's own smallest area ("Belém"). A row cached before
    // keeps the city until it is next fetched, and the nearest row names the
    // Lantern, so a stale city could beat a fresh district. Clear them once, and
    // mark the ordinary rows stale (as the KAN-282 repair above does) so the next
    // refresh fetches them again and fills in their own area. The places
    // themselves stay: only the name is dropped. Trip rows keep their own expiry.
    const schemaVersion = database.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
    if (schemaVersion < AREA_NAME_SCHEMA_VERSION) {
      database.execSync(
        `UPDATE habitat_places
            SET area_name = NULL,
                osm_fetched_at = CASE WHEN cache_area_id IS NULL THEN 0 ELSE osm_fetched_at END
          WHERE area_name IS NOT NULL`,
      );
      database.execSync(`PRAGMA user_version = ${AREA_NAME_SCHEMA_VERSION}`);
    }
    // KAN-600 — a place can be inside several trip areas. This table says
    // which; `cache_area_id` / `expires_at` on the row are its summary (in an
    // area at all, and the latest date any of them needs it).
    database.execSync(`
      CREATE TABLE IF NOT EXISTS habitat_place_areas (
        place_id TEXT NOT NULL,
        cache_area_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        PRIMARY KEY (place_id, cache_area_id)
      );
      CREATE INDEX IF NOT EXISTS idx_habitat_place_areas_area ON habitat_place_areas(cache_area_id);
    `);
    // Rows tagged before the table existed carry their one area on themselves.
    // Once: an empty table has nothing to lose, a filled one already knows.
    database.execSync(
      `INSERT OR IGNORE INTO habitat_place_areas (place_id, cache_area_id, expires_at)
         SELECT id, cache_area_id, COALESCE(expires_at, 0) FROM habitat_places
          WHERE cache_area_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM habitat_place_areas)`,
    );
    db = database;
  }
  return db;
}

/** Test-only: drop the cached DB handle so the next call re-opens/re-migrates. */
export function __resetHabitatDbForTests(): void {
  db = null;
}

// ─── Row shape ────────────────────────────────────────────────────────────────

export interface HabitatRow {
  id: string;
  poi_type: string;
  name: string;
  name_local: string | null;
  name_local_lang: string | null;
  names_json: string | null;
  country_code: string | null;
  is_generic_name: number;
  lat: number;
  lng: number;
  google_place_id: string | null;
  osm_id: string | null;
  /** Foursquare id (KAN-342): a row cached before KAN-438, or a `legacy` fallback row our API still serves. Also holds an Overture id on rows written before KAN-451's migration. */
  fsq_place_id: string | null;
  /** Overture GERS id via our API (KAN-451) — null for rows never matched to an Overture result. */
  overture_id: string | null;
  /** Id of a record our own registry owns — community correction, manual POI, Multibanco ATM (KAN-451). */
  brush_id: string | null;
  osm_fetched_at: number;
  last_matched_at: number;
  /** Non-null when this row belongs to a KAN-234 trip download — joins to Trip.cacheAreaId. Null for ordinary opportunistic habitat rows. */
  cache_area_id: string | null;
  /** Epoch ms this row is valid until (trip rows only) — null for ordinary habitat rows, which are governed by osm_fetched_at/HABITAT_CACHE_STALE_MS instead. */
  expires_at: number | null;
  /** OSM building-footprint area in m² (KAN-282) — only set for OSM way/relation malls; null for everything else. */
  footprint_area_m2: number | null;
  /** The place's own site from OSM's `website` tag (KAN-293); null when OSM has none. */
  website: string | null;
  /** Settlement name carried by the POI source (KAN-377); null for rows cached before this, or from a source that doesn't name areas. */
  area_name: string | null;
  /** Restaurant food subtype inferred at cache-write time (KAN-317). */
  restaurant_food_type: RestaurantFoodType | null;
  /** Store subtype inferred at cache-write time (KAN-317). */
  store_subtype: StoreSubtype | null;
  /** JSON-encoded authoritative financial-service kinds from the POI source. */
  financial_service_kinds: string | null;
  /** Canonical Store/Gym/Bank brand when known from a live source. */
  brand: string | null;
  /** Floor inside a shopping centre, bare integer string (KAN-382/503); null elsewhere. */
  floor: string | null;
  /** KAN-509 — opening window in minutes of the day, as served; NULL when unknown. */
  open_min: number | null;
  close_min: number | null;
}

/** SQL predicate: the row is anchored by a source whose coordinates we may keep (see placeIdentity.isFreelyStorable). */
const ANCHORED_BY_A_STORABLE_SOURCE = '(osm_id IS NOT NULL OR fsq_place_id IS NOT NULL OR overture_id IS NOT NULL OR brush_id IS NOT NULL)';

function generateId(): string {
  return `hp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function serializePlaceNames(names: Record<string, string> | null | undefined): string | null {
  if (!names) return null;
  const entries = Object.entries(names).filter(([, value]) => typeof value === 'string' && value.trim().length > 0);
  return entries.length > 0 ? JSON.stringify(Object.fromEntries(entries)) : null;
}

// ─── Identity resolution ──────────────────────────────────────────────────────

export interface PlaceCandidate {
  poiType: string;
  name: string;
  nameLocal?: string | null;
  nameLocalLang?: string | null;
  names?: Record<string, string>;
  countryCode?: string | null;
  /** True when `name` is a generic tag-value fallback, not a real identifying name (see osmPlaces.ts). */
  isGenericName?: boolean;
  lat: number;
  lng: number;
  /**
   * Which source's id anchors this candidate — see placeIdentity.ts for the
   * namespaces. `google` is never written by any live code path anymore
   * (KAN-342) and survives only because pre-KAN-342 rows may carry one.
   * Every other namespace is freely storable and may create or move a row;
   * Google could only ever merge into an existing one (see upsertPlaceCore).
   */
  source: PlaceSourceRef;
  /** OSM building-footprint area in m² (KAN-282) — only OSM way/relation malls carry this; omitted otherwise. */
  footprintAreaM2?: number;
  /** The settlement this place sits in, as the source named it (KAN-377). Omitted by sources that don't name areas. */
  areaName?: string | null;
  /** The place's own site from OSM's `website` tag (KAN-293); omitted when OSM has none. */
  website?: string;
  /** Optional subtype metadata for restaurant rows (KAN-317). */
  restaurantFoodType?: RestaurantFoodType | null;
  /** Optional subtype metadata for store rows (KAN-317). */
  storeSubtype?: StoreSubtype | null;
  /** Authoritative financial-service kinds returned by the POI source. */
  financialServiceKinds?: FinancialServiceKind[] | null;
  /** Canonical brand supplied by the source; never a free-form guess. */
  brand?: string | null;
  /** Floor inside a shopping centre, bare integer string (KAN-382/503). Omitted or null elsewhere. */
  floor?: string | null;
  /** KAN-509 — opening window as served (minutes of the day); omitted or null when unknown. */
  openMin?: number | null;
  closeMin?: number | null;
}

/**
 * Brush's own API is the truth (KAN-600 review): what it served, or left
 * unclassified, is cached as it came. Only the Overpass fallback, which has no
 * API in front of it, gets a guess from the place's name.
 */
function servedByBrushApi(source: { overture?: string | null; brush?: string | null }): boolean {
  return !!(source.overture || source.brush);
}

function candidateRestaurantFoodType(candidate: PlaceCandidate): RestaurantFoodType | null {
  if (candidate.poiType !== 'restaurant') { return null; }
  if (servedByBrushApi(candidate.source)) { return candidate.restaurantFoodType ?? null; }
  return candidate.restaurantFoodType ?? inferRestaurantFoodTypeFromPlaceName(candidate.name);
}

function candidateStoreSubtype(candidate: PlaceCandidate): StoreSubtype | null {
  if (candidate.poiType !== 'store') { return null; }
  if (servedByBrushApi(candidate.source)) { return candidate.storeSubtype ?? null; }
  return candidate.storeSubtype ?? inferStoreSubtypeFromPlaceName(candidate.name);
}

/** The served brand, null included, for an API row; a name-derived one only for rows the API never served. */
function cachedBrand(row: HabitatRow): string | null | undefined {
  if (servedByBrushApi({ overture: row.overture_id, brush: row.brush_id })) { return row.brand; }
  return row.brand ?? getCanonicalBrand(row.poi_type, row.name) ?? undefined;
}

function normalizeCachedRestaurantFoodType(value: RestaurantFoodType | string | null): RestaurantFoodType | undefined {
  if (value == null) { return undefined; }
  return (listRestaurantFoodTypes() as string[]).includes(value) ? value as RestaurantFoodType : undefined;
}

function normalizeCachedStoreSubtype(value: StoreSubtype | string | null): StoreSubtype | undefined {
  if (value == null) { return undefined; }
  return (listStoreSubtypes() as string[]).includes(value) ? value as StoreSubtype : undefined;
}

/** Parses and validates persisted financial-service kinds at the cache boundary. */
function normalizeCachedFinancialServiceKinds(value: string | null | undefined): FinancialServiceKind[] | undefined {
  if (!value) { return undefined; }
  try {
    const kinds = JSON.parse(value);
    if (!Array.isArray(kinds)) { return undefined; }
    const knownKinds = new Set<string>(listFinancialServiceKinds());
    const validKinds = kinds.filter((kind): kind is FinancialServiceKind =>
      typeof kind === 'string' && knownKinds.has(kind),
    );
    return validKinds.length > 0 ? [...new Set(validKinds)] : undefined;
  } catch {
    // Unreadable: treated as not known.
    return undefined;
  }
}

/**
 * Resolve `candidate` to a stable internal place id: if an existing row of
 * the same POI type within IDENTITY_MATCH_RADIUS_M has a matching name,
 * merges the candidate's source ref into that row and returns its id.
 * Otherwise inserts a new row (OSM-sourced candidates only — see module
 * docs on why Google coordinates never create/move a row) and returns the
 * new id, or a transient (unpersisted) id for a Google-only candidate with
 * no existing match.
 *
 * Name matching: when either the candidate or the matched row has a generic
 * fallback name, only an exact normalized match counts — substring/contains
 * matching is reserved for real names, since a generic name like "pharmacy"
 * is a substring of nearly every real pharmacy's name and would otherwise
 * wrongly merge unrelated places.
 *
 * Never throws — a DB failure logs and returns a fresh (unpersisted) id
 * rather than blocking the caller (same "never blocks the app" contract as
 * the rest of the proximity stack).
 */
function findMatchingRow(
  database: SQLite.SQLiteDatabase,
  poiType: string,
  name: string,
  isGenericName: boolean | undefined,
  lat: number,
  lng: number,
  floor?: string | null,
): HabitatRow | null {
  const box = boundingBoxDeg(lat, lng, IDENTITY_MATCH_RADIUS_M);
  const rows = database.getAllSync<HabitatRow>(
    `SELECT * FROM habitat_places
     WHERE poi_type = ?
       AND lat BETWEEN ? AND ?
       AND ${longitudeRangePredicate(box.lngRanges)}`,
    [poiType, box.latMin, box.latMax, ...longitudeRangeParams(box.lngRanges)],
  );

  const candidateName = normalize(name);
  const candidateIsGeneric = isGenericName === true;
  return rows.find(row => {
    const dist = getDistanceMeters(lat, lng, row.lat, row.lng);
    if (dist > IDENTITY_MATCH_RADIUS_M) { return false; }
    // KAN-382 — one brand on two floors of a centre (OAKBERRY at Colombo,
    // Piso 0 and 2) is two places a few metres apart. When both floors are
    // known and differ they never merge; an unknown floor merges as before.
    if (floor != null && row.floor != null && floor !== row.floor) { return false; }
    const rowName = normalize(row.name);
    if (candidateIsGeneric || row.is_generic_name === 1) {
      return rowName === candidateName;
    }
    return rowName === candidateName || rowName.includes(candidateName) || candidateName.includes(rowName);
  }) ?? null;
}

/**
 * Read-only lookup: returns the internal id of an already-established
 * cross-source identity match, or null if this place has no counterpart in
 * the cache yet. Unlike `upsertPlace`, never inserts/updates a row — used by
 * KAN-229 to reconcile a live Google result with its cache identity (when
 * one already exists) without minting a throwaway id for places that have no
 * match yet, which would defeat the whole point (a fresh random id on every
 * search instead of the place's own stable Google placeId).
 *
 * Never throws — a DB failure returns null (caller falls back to the
 * place's own source id, same as if no match existed).
 */
export function findExistingPlaceId(
  poiType: string,
  name: string,
  lat: number,
  lng: number,
  isGenericName?: boolean,
): string | null {
  try {
    const match = findMatchingRow(getDb(), poiType, name, isGenericName, lat, lng);
    return match?.id ?? null;
  } catch (err) {
    reportHandledError('[habitatCache] findExistingPlaceId failed', err);
    return null;
  }
}

/** Only set on a KAN-234 trip download's writes — plain upsertPlace calls never pass this. */
interface TripStamp { cacheAreaId: string; expiresAt: number; }

/** Records that a place is inside this area; seen again, it keeps the later date. */
function joinArea(database: ReturnType<typeof getDb>, placeId: string, trip: TripStamp): void {
  database.runSync(
    `INSERT INTO habitat_place_areas (place_id, cache_area_id, expires_at) VALUES (?, ?, ?)
       ON CONFLICT (place_id, cache_area_id) DO UPDATE SET expires_at = MAX(expires_at, excluded.expires_at)`,
    [placeId, trip.cacheAreaId, trip.expiresAt],
  );
}

/** Rewrites a row's summary from the areas it is still in, for the places of one area. */
const SUMMARISE_AREA_PLACES = `UPDATE habitat_places
   SET cache_area_id = (SELECT a.cache_area_id FROM habitat_place_areas a WHERE a.place_id = habitat_places.id LIMIT 1),
       expires_at    = (SELECT MAX(a.expires_at) FROM habitat_place_areas a WHERE a.place_id = habitat_places.id)
 WHERE id IN (SELECT place_id FROM habitat_place_areas WHERE cache_area_id = ?)`;

/**
 * Takes an area away: its places go, except the ones another area also holds.
 * Whole-set statements, since an area holds tens of thousands of places.
 * Never catches and opens no transaction — callers own both.
 */
function removeArea(database: ReturnType<typeof getDb>, cacheAreaId: string): void {
  database.runSync(
    `DELETE FROM habitat_places
      WHERE id IN (SELECT place_id FROM habitat_place_areas WHERE cache_area_id = ?)
        AND id NOT IN (SELECT place_id FROM habitat_place_areas WHERE cache_area_id != ?)`,
    [cacheAreaId, cacheAreaId],
  );
  database.runSync(
    `UPDATE habitat_places
        SET cache_area_id = (SELECT a.cache_area_id FROM habitat_place_areas a WHERE a.place_id = habitat_places.id AND a.cache_area_id != ? LIMIT 1),
            expires_at    = (SELECT MAX(a.expires_at) FROM habitat_place_areas a WHERE a.place_id = habitat_places.id AND a.cache_area_id != ?)
      WHERE id IN (SELECT place_id FROM habitat_place_areas WHERE cache_area_id = ?)`,
    [cacheAreaId, cacheAreaId, cacheAreaId],
  );
  database.runSync('DELETE FROM habitat_place_areas WHERE cache_area_id = ?', [cacheAreaId]);
}

/**
 * Does the actual identity-merge/insert. Never catches — callers choose how
 * failures should behave: upsertPlaceInternal (below) swallows them for the
 * opportunistic never-throws contract; writeTripAreaPlaces lets them abort
 * (and roll back) a trip download's transaction instead.
 */
function upsertPlaceCore(candidate: PlaceCandidate, trip?: TripStamp): string {
  const database = getDb();
  const now = Date.now();
  // Every source but Google is freely storable — it can create a new row or
  // move an existing one's coordinates. Google cannot (restricted
  // coordinate-caching terms), which is the entire reason this flag exists:
  // it's the gate on "may this candidate actually persist its own lat/lng",
  // not just "is this a live hit". A Google-sourced candidate (source.google
  // set, only possible on pre-KAN-342 rows re-merging) can still update
  // OTHER fields below, just never lat/lng/fetched_at.
  const isFreelyStorable = refIsFreelyStorable(candidate.source);
  const match = findMatchingRow(
    database, candidate.poiType, candidate.name, candidate.isGenericName,
    candidate.lat, candidate.lng, candidate.floor,
  );

  if (match) {
    const storableFlag = isFreelyStorable ? 1 : 0;
    const tripCacheAreaId = trip?.cacheAreaId ?? null;
    const tripExpiresAt = trip?.expiresAt ?? null;
    const restaurantFoodType = match.restaurant_food_type == null ? candidateRestaurantFoodType(candidate) : null;
    const storeSubtype = match.store_subtype == null ? candidateStoreSubtype(candidate) : null;
    const financialServiceKinds = match.financial_service_kinds == null && candidate.financialServiceKinds?.length
      ? JSON.stringify(candidate.financialServiceKinds)
      : null;
    database.runSync(
      `UPDATE habitat_places
       SET google_place_id   = COALESCE(google_place_id, ?),
           osm_id            = COALESCE(osm_id, ?),
           fsq_place_id      = COALESCE(fsq_place_id, ?),
           overture_id       = COALESCE(overture_id, ?),
           brush_id          = COALESCE(brush_id, ?),
           lat               = CASE WHEN ? = 1 THEN ? ELSE lat END,
           lng               = CASE WHEN ? = 1 THEN ? ELSE lng END,
           osm_fetched_at    = CASE WHEN ? = 1 THEN ? ELSE osm_fetched_at END,
           footprint_area_m2 = COALESCE(?, footprint_area_m2),
           website           = COALESCE(?, website),
           restaurant_food_type = COALESCE(?, restaurant_food_type),
           store_subtype        = COALESCE(?, store_subtype),
           financial_service_kinds = COALESCE(?, financial_service_kinds),
           brand                = COALESCE(?, brand),
           floor                = COALESCE(?, floor),
           open_min             = COALESCE(?, open_min),
           close_min            = COALESCE(?, close_min),
           name_local           = COALESCE(?, name_local),
           name_local_lang      = COALESCE(?, name_local_lang),
           names_json           = COALESCE(?, names_json),
           country_code         = COALESCE(?, country_code),
           -- KAN-377: an OSM-seeded row later matched by a Cloudflare result
           -- picks up the settlement name here. Without this the name only ever
           -- reached rows Cloudflare created, and the prefetch seeds from OSM
           -- (KAN-366), so the common row would stay nameless forever.
           area_name            = COALESCE(?, area_name),
           cache_area_id     = COALESCE(cache_area_id, ?),
           expires_at        = CASE
                                WHEN ? IS NULL THEN expires_at
                                WHEN expires_at IS NULL THEN ?
                                ELSE MAX(expires_at, ?)
                              END,
           last_matched_at   = ?
       WHERE id = ?`,
      [
        candidate.source.google ?? null, candidate.source.osm ?? null, candidate.source.fsq ?? null,
        candidate.source.overture ?? null, candidate.source.brush ?? null,
        storableFlag, candidate.lat, storableFlag, candidate.lng, storableFlag, now,
        candidate.footprintAreaM2 ?? null,
        candidate.website ?? null,
        restaurantFoodType,
        storeSubtype,
        financialServiceKinds,
        candidate.brand ?? null,
        candidate.floor ?? null,
        candidate.openMin ?? null,
        candidate.closeMin ?? null,
        candidate.nameLocal ?? null,
        candidate.nameLocalLang ?? null,
        serializePlaceNames(candidate.names),
        candidate.countryCode ?? null,
        candidate.areaName ?? null,
        tripCacheAreaId,
        tripExpiresAt, tripExpiresAt, tripExpiresAt,
        now, match.id,
      ],
    );
    if (trip) { joinArea(database, match.id, trip); }
    return match.id;
  }

  // No existing row. Google coordinates are never persisted long-term
  // (Places ToS) — only a candidate anchored by a freely storable source
  // may create a new row.
  if (!isFreelyStorable) { return generateId(); }

  const id = generateId();
  const restaurantFoodType = candidateRestaurantFoodType(candidate);
  const storeSubtype = candidateStoreSubtype(candidate);
  const financialServiceKinds = candidate.financialServiceKinds?.length
    ? JSON.stringify(candidate.financialServiceKinds)
    : null;
  database.runSync(
    `INSERT INTO habitat_places
       (id, poi_type, name, name_local, name_local_lang, names_json, country_code, is_generic_name, lat, lng, google_place_id, osm_id, fsq_place_id, overture_id, brush_id, osm_fetched_at, last_matched_at, cache_area_id, expires_at, footprint_area_m2, website, restaurant_food_type, store_subtype, financial_service_kinds, brand, area_name, floor, open_min, close_min)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, candidate.poiType, candidate.name, candidate.nameLocal ?? null,
      candidate.nameLocalLang ?? null, serializePlaceNames(candidate.names),
      candidate.countryCode ?? null, candidate.isGenericName === true ? 1 : 0, candidate.lat, candidate.lng,
      candidate.source.google ?? null, candidate.source.osm ?? null, candidate.source.fsq ?? null,
      candidate.source.overture ?? null, candidate.source.brush ?? null, now, now,
      trip?.cacheAreaId ?? null, trip?.expiresAt ?? null, candidate.footprintAreaM2 ?? null,
      candidate.website ?? null, restaurantFoodType, storeSubtype, financialServiceKinds, candidate.brand ?? null, candidate.areaName ?? null,
      candidate.floor ?? null, candidate.openMin ?? null, candidate.closeMin ?? null],
  );
  if (trip) { joinArea(database, id, trip); }
  return id;
}

const writeListeners = new Set<() => void>();
let writeNotifyQueued = false;

/**
 * KAN-569 — told once after a burst of place writes, so the Lantern can look
 * again for the area name of a search whose places landed AFTER it first
 * looked. Not a poll: it fires only when something was written.
 */
export function subscribeHabitatWrites(listener: () => void): () => void {
  writeListeners.add(listener);
  return () => { writeListeners.delete(listener); };
}

function notifyHabitatWrite(): void {
  if (writeNotifyQueued || writeListeners.size === 0) { return; }
  writeNotifyQueued = true;
  // A microtask, so a loop of upserts in one tick notifies once, after the last.
  queueMicrotask(() => {
    writeNotifyQueued = false;
    writeListeners.forEach(listener => listener());
  });
}

function upsertPlaceInternal(candidate: PlaceCandidate, trip?: TripStamp): string {
  try {
    const id = upsertPlaceCore(candidate, trip);
    notifyHabitatWrite();
    return id;
  } catch (err) {
    reportHandledError('[habitatCache] upsertPlace failed', err);
    return generateId();
  }
}

export function upsertPlace(candidate: PlaceCandidate): string {
  return upsertPlaceInternal(candidate);
}

export interface TripPlaceCandidate extends PlaceCandidate {
  /** Joins this row to Trip.cacheAreaId. */
  cacheAreaId: string;
  /** Epoch ms — merging into an already trip-tagged row extends this to the max of old/new rather than overwriting, so a place shared between two trips (or re-discovered by a refresh) keeps the longest-lived expiry. */
  expiresAt: number;
}

/**
 * Same identity-merge as upsertPlace, but stamps cache_area_id/expires_at
 * (KAN-234). Merging into an existing untagged row tags it with this trip's
 * cacheAreaId (the place is now known to be inside an active trip's
 * coverage); merging into an already trip-tagged row adds this area to the
 * ones that hold it (KAN-600), and the row keeps the latest date of them. A plain (non-trip) upsertPlace call never touches an existing
 * row's cache_area_id/expires_at at all.
 */
export function upsertTripPlace(candidate: TripPlaceCandidate): string {
  const { cacheAreaId, expiresAt, ...rest } = candidate;
  return upsertPlaceInternal(rest, { cacheAreaId, expiresAt });
}

/**
 * Replaces every row tagged with cacheAreaId with the given places, as a
 * single SQLite transaction (KAN-234 review fix). Trip downloads/refreshes
 * are user-initiated foreground actions where data integrity matters — unlike
 * the opportunistic upsertPlace/upsertTripPlace above, this does NOT swallow
 * DB errors: if any delete/insert fails, withTransactionSync rolls back the
 * whole batch and this throws, so a previously-good trip cache is never left
 * half-deleted by a failed refresh. Returns the number of places written on
 * success.
 */
export function writeTripAreaPlaces(
  cacheAreaId: string,
  expiresAt: number,
  places: PlaceCandidate[],
): number {
  const database = getDb();
  let written = 0;
  database.withTransactionSync(() => {
    removeArea(database, cacheAreaId);
    for (const place of places) {
      upsertPlaceCore(place, { cacheAreaId, expiresAt });
      written += 1;
    }
  });
  return written;
}

/**
 * Feeds a live search hit into the cache's identity table — source-aware
 * (KAN-342, KAN-451): the caller (proximity.ts) passes the ref
 * `placeIdentity.placeSourceRef` derived from which chain answered the tick
 * and which table our API read the row from. There is no `google` option
 * here — Google Places has no role in live search — but upsertPlace still
 * accepts it, since pre-KAN-342 rows may carry a real google_place_id and
 * this same merge path is what reconciles them going forward.
 *
 * Every live source is freely storable and may create a new row or move an
 * existing one's coordinates (see upsertPlaceCore).
 */
export function recordLiveResult(candidate: {
  poiType: string;
  name: string;
  nameLocal?: string | null;
  nameLocalLang?: string | null;
  names?: Record<string, string>;
  countryCode?: string | null;
  lat: number;
  lng: number;
  source: Omit<PlaceSourceRef, 'google'>;
  /** Settlement name from the same live answer (KAN-377). */
  areaName?: string | null;
  /** Canonical brand returned by the same live source. */
  brand?: string | null;
  /** Authoritative financial-service kinds returned by the same live source. */
  financialServiceKinds?: FinancialServiceKind[];
  /** Floor inside a shopping centre from the same live answer (KAN-382). */
  floor?: string | null;
  /** KAN-509 — opening window from the same live answer. */
  openMin?: number | null;
  closeMin?: number | null;
}): void {
  upsertPlace({
    poiType: candidate.poiType,
    name:    candidate.name,
    nameLocal: candidate.nameLocal,
    nameLocalLang: candidate.nameLocalLang,
    names: candidate.names,
    countryCode: candidate.countryCode,
    lat:     candidate.lat,
    lng:     candidate.lng,
    source:  candidate.source,
    brand:   candidate.brand,
    areaName: candidate.areaName,
    financialServiceKinds: candidate.financialServiceKinds,
    floor: candidate.floor,
    openMin: candidate.openMin,
    closeMin: candidate.closeMin,
  });
}

// ─── Query ────────────────────────────────────────────────────────────────────

/**
 * Query the cache for places of the given POI types within `radiusMeters` of
 * `lat`/`lng`. Shaped identically to maps.ts's searchNearbyPlaces (internal
 * id in the `placeId` field, capped at 5 results per type) so consumers stay
 * source-agnostic and KAN-229 can swap this in without changing call sites.
 *
 * Never throws — a DB failure returns an empty result per type.
 */
export function queryHabitatCache(
  lat: number,
  lng: number,
  poiTypes: string[],
  radiusMeters: number = HABITAT_RADIUS_M,
  options: { maxResultsPerType?: number | null } = {},
): Record<string, NearbyPlace[]> {
  if (
    options.maxResultsPerType != null
    && (!Number.isInteger(options.maxResultsPerType) || options.maxResultsPerType < 0)
  ) {
    throw new RangeError('maxResultsPerType must be a non-negative integer, null, or undefined');
  }

  const result: Record<string, NearbyPlace[]> = {};
  for (const poiType of poiTypes) { result[poiType] = []; }
  if (poiTypes.length === 0) { return result; }

  try {
    const database = getDb();
    const box = boundingBoxDeg(lat, lng, radiusMeters);
    // KAN-475. A search type (`haircut`) has no rows of its own: read the real
    // types it expands to and file each row under every requested type it solves.
    const requestersByRowType = new Map<string, string[]>();
    for (const poiType of poiTypes) {
      for (const rowType of searchTypesFor(poiType)) {
        requestersByRowType.set(rowType, [...(requestersByRowType.get(rowType) ?? []), poiType]);
      }
    }
    const rowTypes = [...requestersByRowType.keys()];
    const seenByType = new Map(poiTypes.map(poiType => [poiType, new Map<string, (string | null)[]>()]));
    const placeholders = rowTypes.map(() => '?').join(',');
    const rows = database.getAllSync<HabitatRow>(
      `SELECT * FROM habitat_places
       WHERE poi_type IN (${placeholders})
         AND lat BETWEEN ? AND ?
         AND ${longitudeRangePredicate(box.lngRanges)}`,
      [...rowTypes, box.latMin, box.latMax, ...longitudeRangeParams(box.lngRanges)],
    );

    for (const row of rows) {
      const distanceMeters = getDistanceMeters(lat, lng, row.lat, row.lng);
      if (distanceMeters > radiusMeters) { continue; }
      const place: NearbyPlace = {
        placeId: row.id,
        osmId: row.osm_id ?? undefined,
        name:    row.name,
        nameOriginal: row.name,
        nameLocal: row.name_local,
        nameLocalLang: row.name_local_lang,
        names: parsePlaceNames(row.names_json),
        countryCode: row.country_code,
        lat:     row.lat,
        lng:     row.lng,
        distanceMeters,
        footprintAreaM2: row.footprint_area_m2 ?? undefined,
        website:         row.website ?? undefined,
        restaurantFoodType: normalizeCachedRestaurantFoodType(row.restaurant_food_type),
        storeSubtype:       normalizeCachedStoreSubtype(row.store_subtype),
        financialServiceKinds: normalizeCachedFinancialServiceKinds(row.financial_service_kinds),
        brand:              cachedBrand(row),
        floor:              row.floor ?? null,
        openMin:            row.open_min ?? null,
        closeMin:           row.close_min ?? null,
      };
      for (const poiType of requestersByRowType.get(row.poi_type) ?? []) {
        // A place carrying both expanded types is one place, listed once. It has
        // one row per type, so it is known by name and position, not row id;
        // two different known floors are two places.
        const seen = seenByType.get(poiType)!;
        const samePlace = `${place.name}|${place.lat.toFixed(5)}|${place.lng.toFixed(5)}`;
        const floors = seen.get(samePlace) ?? [];
        if (!floors.some(floor => floor == null || place.floor == null || floor === place.floor)) {
          seen.set(samePlace, [...floors, place.floor ?? null]);
          result[poiType].push(place);
        }
      }
    }

    for (const poiType of poiTypes) {
      result[poiType].sort((a, b) => a.distanceMeters - b.distanceMeters);
      const maxResults = options.maxResultsPerType === undefined
        ? MAX_RESULTS_PER_TYPE
        : options.maxResultsPerType;
      if (maxResults != null && result[poiType].length > maxResults) {
        result[poiType] = result[poiType].slice(0, maxResults);
      }
    }
  } catch (err) {
    reportHandledError('[habitatCache] queryHabitatCache failed', err);
  }

  return result;
}

/**
 * Look up a single cached place by its internal id — the same id
 * `queryHabitatCache`/`upsertPlace` key off (KAN-228 cross-source identity),
 * and what a task's `completedPlaceId` carries. Unlike `queryHabitatCache`,
 * this doesn't need a search origin: the place's location is resolved from the
 * id alone.
 *
 * Never throws — a DB failure or missing row returns null.
 */
export function getHabitatPlaceById(id: string): NearbyPlace | null {
  try {
    const database = getDb();
    const row = database.getFirstSync<HabitatRow>(
      'SELECT * FROM habitat_places WHERE id = ?',
      [id],
    );
    if (!row) { return null; }
    return {
      placeId: row.id,
      name: row.name,
      nameOriginal: row.name,
      nameLocal: row.name_local,
      nameLocalLang: row.name_local_lang,
      names: parsePlaceNames(row.names_json),
      countryCode: row.country_code,
      lat: row.lat,
      lng: row.lng,
      distanceMeters: 0,
      footprintAreaM2: row.footprint_area_m2 ?? undefined,
      website:         row.website ?? undefined,
      restaurantFoodType: normalizeCachedRestaurantFoodType(row.restaurant_food_type),
      storeSubtype:       normalizeCachedStoreSubtype(row.store_subtype),
      financialServiceKinds: normalizeCachedFinancialServiceKinds(row.financial_service_kinds),
      brand:              cachedBrand(row),
      floor:              row.floor ?? null,
      openMin:            row.open_min ?? null,
      closeMin:           row.close_min ?? null,
    };
  } catch (err) {
    reportHandledError('[habitatCache] getHabitatPlaceById failed', err);
    return null;
  }
}

// ─── Refresh ──────────────────────────────────────────────────────────────────

/**
 * A type with no OSM tag mapping (arbitrary custom-category Google Places
 * strings) can never produce an OSM-backed row, so it would never satisfy
 * the freshness check below and would stay "stale" — and get re-fetched —
 * forever. Filtering to mappable types up front is what makes staleTypes
 * capable of ever reaching empty for a custom-only request (KAN-238 review).
 */
function isOsmMappable(poiType: string): boolean {
  // hasOwnProperty, not `in`. `'constructor' in POI_OSM_TAGS` is true, as are
  // toString, valueOf and __proto__ — every object inherits them. A task can
  // carry a free-text POI the user typed, so those are reachable strings, and
  // `in` waved them straight past the very guard this function is.
  return hasOwn(POI_OSM_TAGS, poiType) || hasOwn(SUPPLEMENTARY_OSM_TAGS, poiType);
}

function hasOwn(table: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(table, key);
}

/**
 * Types the prefetch below is allowed to ask for (KAN-407).
 *
 * The comment above describes why this used to be `isOsmMappable` alone, and
 * that reason expired with KAN-366: the fetch is `searchNearbyPlaces` (our
 * API first, Overpass second), and the freshness query counts a row anchored
 * by any source as coverage, not only an `osm_id` one. A type our API
 * can answer for no longer needs an OSM tag to escape being permanently
 * stale — it just needed to be asked for.
 *
 * The runaway-refetch guard the OSM filter provided is preserved by
 * `isPoiApiServableType`, which admits the imported vocabulary and still
 * excludes free-text custom POI strings.
 */
function isPrefetchable(poiType: string): boolean {
  return isOsmMappable(poiType) || isPoiApiServableType(poiType);
}

/** Refetch cooldown for a (poiType, area) pair that came back with zero OSM
 * results last time — a mapped type can legitimately have nothing nearby
 * (e.g. no bus stop in this suburb); without this, a sparse area would hit
 * Overpass again on every single proximity tick indefinitely. */
const EMPTY_RESULT_RETRY_COOLDOWN_MS = 60 * 60 * 1_000; // 1 hour

/** ~5.5 km per cell at the equator — coarser than IDENTITY_MATCH_RADIUS_M on
 * purpose; this only throttles re-fetch attempts, not identity matching. */
const EMPTY_RESULT_GRID_CELL_DEG = 0.05;

/**
 * In-memory only (not persisted — resets on app restart, which just means
 * one extra retry, not a correctness issue). Keyed by poiType + coarse grid
 * cell; unbounded growth isn't a concern since the key space is naturally
 * capped by (POI types) × (cells the user actually visits).
 */
const _emptyResultAttempts = new Map<string, number>();

function emptyResultAttemptKey(poiType: string, lat: number, lng: number): string {
  const cellLat = Math.round(lat / EMPTY_RESULT_GRID_CELL_DEG);
  const cellLng = Math.round(lng / EMPTY_RESULT_GRID_CELL_DEG);
  return `${poiType}@${cellLat},${cellLng}`;
}

/** Test-only: clears the empty-result retry throttle between test cases. */
export function __resetEmptyResultAttemptsForTests(): void {
  _emptyResultAttempts.clear();
  _mallSweepAttempts.clear();
}

/** How long before another full mall sweep of the same area is allowed (see refreshMallsIfDue). */
const MALL_SWEEP_COOLDOWN_MS = 6 * 60 * 60 * 1_000; // 6 hours
const MALL_SWEEP_MAX_ATTEMPTS = 3;

/** Same in-memory, coarse-grid throttle as _emptyResultAttempts above. */
const _mallSweepAttempts = new Map<string, { at: number; searched: Promise<boolean> }>();

/**
 * Fetches malls with OSM footprints across the card's full search radius,
 * at most once per MALL_SWEEP_COOLDOWN_MS.
 *
 * Why forced rather than a plain refreshHabitatCacheIfStale call: that
 * function treats a POI type as fresh if ANY row of it exists in the prefetch
 * box. One cached small gallery therefore marks `shopping_mall` fresh for
 * the whole area, so a plain call would no-op and a genuinely big mall that
 * was never cached could stay invisible for the full HABITAT_CACHE_STALE_MS
 * (14 days) — the exact "mall card never appears" failure this ticket
 * chased. Presence of *a* mall says nothing about whether we ever swept the
 * area for *all* of them, so the sweep needs its own cadence.
 *
 * Resolves to whether the area has been searched: false when the search was
 * skipped or failed, so nobody reads "no malls" into it (KAN-668). Within the
 * cooldown it is the last search's own answer, still running or not.
 *
 * Never throws; safe to call fire-and-forget.
 */
export function refreshMallsIfDue(lat: number, lng: number, radiusMeters: number): Promise<boolean> {
  const key = emptyResultAttemptKey('shopping_mall_sweep', lat, lng);
  const lastAttempt = _mallSweepAttempts.get(key);
  if (lastAttempt != null && Date.now() - lastAttempt.at < MALL_SWEEP_COOLDOWN_MS) { return lastAttempt.searched; }
  const attempt = { at: Date.now(), searched: sweepMalls(lat, lng, radiusMeters) };
  _mallSweepAttempts.set(key, attempt);
  void attempt.searched.then(searched => {
    // Only a finished search earns the cooldown.
    if (!searched && _mallSweepAttempts.get(key) === attempt) { _mallSweepAttempts.delete(key); }
  });
  return attempt.searched;
}

async function sweepMalls(lat: number, lng: number, radiusMeters: number): Promise<boolean> {
  try {
    let isConnected: boolean | null = null;
    let connectionType: string | null = null;
    try {
      const netState = await NetInfo.fetch();
      isConnected = netState.isConnected;
      connectionType = netState.type;
    } catch { /* treat as unknown */ }
    if (isConnected === false || (_wifiOnlyDownloads && connectionType != null && connectionType !== 'wifi')) {
      return false;
    }

    // The general POI API has no footprint area; OSM geometry is required to
    // distinguish a destination mall from a small gallery or mistagged shop.
    let malls: Awaited<ReturnType<typeof searchOsmPlacesStrict>>['shopping_mall'] = [];
    for (let attempt = 0; attempt < MALL_SWEEP_MAX_ATTEMPTS; attempt++) {
      try {
        malls = (await searchOsmPlacesStrict(lat, lng, ['shopping_mall'], radiusMeters)).shopping_mall ?? [];
        break;
      } catch (err) {
        // A fresh deadline lets a transient 504/timeout recover without asking
        // the user to reopen the screen. A 429 is a stop signal, not a retry.
        const nonRetryableResponse = err instanceof OverpassHttpError
          && err.status >= 400 && err.status < 500 && err.status !== 408;
        if (err instanceof OverpassRateLimitedError || nonRetryableResponse
          || attempt === MALL_SWEEP_MAX_ATTEMPTS - 1) { throw err; }
      }
    }
    for (const mall of malls) {
      upsertPlace({
        poiType: 'shopping_mall', name: mall.name, isGenericName: mall.isGenericName,
        lat: mall.lat, lng: mall.lng, source: { osm: mall.osmId },
        footprintAreaM2: mall.footprintAreaM2, website: mall.website, brand: mall.brand,
      });
    }
    if (malls.length > 0) { enforceSizeBudget(); }
    return true;
  } catch (err) {
    reportHandledError('[habitatCache] refreshMallsIfDue failed', err);
    return false;
  }
}

/**
 * Opportunistically refreshes the cache around `lat`/`lng` for `poiTypes`:
 * if online and the area has no OSM-fetched rows or any are older than
 * HABITAT_CACHE_STALE_MS, fetches fresh data from OSM and upserts it, then
 * enforces the size budget.
 *
 * Freshness is judged by `osm_fetched_at` specifically, not by any live
 * Google sighting — otherwise seeding Google results (which also touch a
 * row's last_matched_at, but never osm_fetched_at) could never itself mask a
 * genuinely stale OSM refresh.
 *
 * `force` (KAN-241, ContextChip's manual "Refresh now") skips both the
 * staleness check and the empty-result retry cooldown — a deliberate,
 * human-triggered tap shouldn't silently no-op just because the area was
 * already fresh or recently came back empty, unlike the opportunistic
 * background path this function otherwise serves.
 *
 * Never throws. True when the area is held as asked: already fresh, or
 * fetched with places in the answer. False when offline, held back to Wi-Fi,
 * failed, or empty (a town we do not hold yet).
 */
export async function refreshHabitatCacheIfStale(
  lat: number,
  lng: number,
  poiTypes: string[],
  force = false,
): Promise<boolean> {
  const mappableTypes = poiTypes.filter(isPrefetchable);
  if (mappableTypes.length === 0) { return true; }

  try {
    let isConnected: boolean | null = null;
    let connectionType: string | null = null;
    try {
      const netState = await NetInfo.fetch();
      isConnected = netState.isConnected;
      connectionType = netState.type;
    } catch { /* treat as unknown */ }
    if (isConnected === false) { return false; }
    // KAN-366 — the user asked us to wait for Wi-Fi. An unknown connection
    // type (the fetch threw) is not treated as cellular: refusing to download
    // on a guess would quietly leave the cache empty for someone who never
    // asked for that.
    if (_wifiOnlyDownloads && connectionType != null && connectionType !== 'wifi') { return false; }

    const now = Date.now();
    let typesToFetch: string[];
    if (force) {
      typesToFetch = mappableTypes;
    } else {
      const database = getDb();
      // KAN-366: freshness is judged over the radius we actually fill. Asking
      // about a wider area than was ever fetched reports stale forever and
      // re-downloads on every tick.
      const box = boundingBoxDeg(lat, lng, HABITAT_PREFETCH_RADIUS_M);
      const placeholders = mappableTypes.map(() => '?').join(',');
      const staleCutoff = now - HABITAT_CACHE_STALE_MS;

      // A row counts as real coverage if ANY freely storable source anchored
      // it. Before KAN-366 only osm_id qualified, because OSM was the only
      // thing that filled this cache; now that our API seeds it too (Overture,
      // our own records, the legacy fallback), requiring osm_id would call a
      // fully-stocked area stale and re-fetch it forever.
      const freshRows = database.getAllSync<{ poi_type: string }>(
        `SELECT poi_type FROM habitat_places
         WHERE poi_type IN (${placeholders})
           AND lat BETWEEN ? AND ?
           AND ${longitudeRangePredicate(box.lngRanges)}
           AND ${ANCHORED_BY_A_STORABLE_SOURCE}
           AND osm_fetched_at >= ?`,
        [...mappableTypes, box.latMin, box.latMax, ...longitudeRangeParams(box.lngRanges), staleCutoff],
      );
      const freshTypes = new Set(freshRows.map(r => r.poi_type));
      const staleTypes = mappableTypes.filter(t => !freshTypes.has(t));
      if (staleTypes.length === 0) { return true; }

      typesToFetch = staleTypes.filter(t => {
        const lastAttempt = _emptyResultAttempts.get(emptyResultAttemptKey(t, lat, lng));
        return lastAttempt == null || now - lastAttempt >= EMPTY_RESULT_RETRY_COOLDOWN_MS;
      });
      if (typesToFetch.length === 0) { return true; }
    }

    // KAN-366 — our API first, OSM second, mirroring the live chain. This used
    // to call OSM directly, which inverted the migration: online the user got
    // our API's data, offline they got whatever Overpass had, in
    // exactly the areas OSM is thinnest. searchNearbyPlaces owns that ordering
    // already and reports which source answered, which is what the cooldown
    // below needs. It also returns the settlement name (KAN-377), so a
    // proactively downloaded area is nameable offline, not just searchable.
    const search = await searchNearbyPlaces(
      lat, lng, typesToFetch, HABITAT_PREFETCH_RADIUS_M,
      typesToFetch.map(type => ({ key: type, type })),
    );
    let didUpsert = false;
    for (const poiType of typesToFetch) {
      const places = search.results[poiType] ?? [];
      if (places.length === 0) {
        // The cooldown exists for Overpass, which returns empty often and
        // cheaply. An empty answer from OUR api means something else entirely
        // — the Place isn't mapped yet, which is precisely what asks the
        // extraction worker to map it (KAN-354). Backing off there would slow
        // down the thing we want to happen, so the cooldown stays with the
        // source it was built for.
        if (search.source === 'osm') {
          _emptyResultAttempts.set(emptyResultAttemptKey(poiType, lat, lng), now);
        }
        continue;
      }
      for (const place of places) {
        upsertPlace({
          poiType,
          name:            place.nameOriginal ?? place.name,
          nameLocal:       place.nameLocal,
          nameLocalLang:   place.nameLocalLang,
          names:           place.names,
          countryCode:     place.countryCode,
          lat:             place.lat,
          lng:             place.lng,
          source:          placeSourceRef(place.placeId, search.source, place.sourceKind),
          footprintAreaM2: place.footprintAreaM2,
          website:         place.website,
          brand:           place.brand,
          financialServiceKinds: place.financialServiceKinds,
          areaName:        place.areaName ?? search.areaName,
          // Two shops of one name on two floors are two places (KAN-382).
          floor:           place.floor ?? null,
          openMin:         place.openMin,
          closeMin:        place.closeMin,
        });
        didUpsert = true;
      }
    }

    // Skip the full-table COUNT(*) when nothing was actually written.
    if (didUpsert) { enforceSizeBudget(); }
    return didUpsert;
  } catch (err) {
    reportHandledError('[habitatCache] refreshHabitatCacheIfStale failed', err);
    return false;
  }
}

/**
 * True if the cache has any row at all, anywhere — a cheap, position-free
 * check used to tell "nothing cached yet" (fresh install/new phone) apart
 * from "nothing cached near here" (KAN-236's offline-messaging states).
 *
 * Never throws — a DB failure returns false (the more cautious of the two
 * states to assume).
 */
export function hasCachedPlaces(): boolean {
  try {
    const rows = getDb().getAllSync<{ one: number }>('SELECT 1 as one FROM habitat_places LIMIT 1');
    return rows.length > 0;
  } catch (err) {
    reportHandledError('[habitatCache] hasCachedPlaces failed', err);
    return false;
  }
}

/**
 * True if the cache holds any place within `radiusMeters` of `lat`/`lng` — the
 * "nothing cached near here" half of the distinction hasCachedPlaces() above
 * can't make (KAN-316).
 *
 * Type-blind on purpose: this answers "is there cached ground where you're
 * standing", not "can I solve one of your tasks here". A place of any type
 * within reach means we learned this area while we had a connection.
 *
 * Never throws — a DB failure returns false (the cautious answer: claim
 * nothing).
 */
/**
 * The settlement name stored with the cached places around `lat`/`lng`, or
 * null if none of them carries one (KAN-377).
 *
 * The nearest naming row wins. Rows from sources that don't name areas (OSM)
 * and rows cached before this column existed hold NULL and are skipped, so an
 * older cache degrades to the previous behaviour rather than to a wrong name.
 *
 * This is what makes an area nameable offline across the whole downloaded
 * region instead of only the ~100 m cells reverseGeocodeCache happened to
 * record. Costs no network call of any kind.
 *
 * Never throws — a DB failure returns null, and the caller falls back to the
 * literal "Outside".
 */
export function getCachedAreaName(
  lat: number,
  lng: number,
  radiusMeters: number = HABITAT_RADIUS_M,
): string | null {
  try {
    const box = boundingBoxDeg(lat, lng, radiusMeters);
    const rows = getDb().getAllSync<{ lat: number; lng: number; area_name: string | null }>(
      `SELECT lat, lng, area_name FROM habitat_places
       WHERE area_name IS NOT NULL
         AND lat BETWEEN ? AND ?
         AND ${longitudeRangePredicate(box.lngRanges)}`,
      [box.latMin, box.latMax, ...longitudeRangeParams(box.lngRanges)],
    );
    let best: { name: string; distance: number } | null = null;
    for (const row of rows) {
      if (!row.area_name) { continue; }
      const distance = getDistanceMeters(lat, lng, row.lat, row.lng);
      if (distance > radiusMeters) { continue; }
      if (!best || distance < best.distance) { best = { name: row.area_name, distance }; }
    }
    return best?.name ?? null;
  } catch (err) {
    reportHandledError('[habitatCache] getCachedAreaName failed', err);
    return null;
  }
}

export function hasCachedPlacesNear(
  lat: number,
  lng: number,
  radiusMeters: number = HABITAT_RADIUS_M,
): boolean {
  try {
    const box = boundingBoxDeg(lat, lng, radiusMeters);
    const rows = getDb().getAllSync<{ lat: number; lng: number }>(
      `SELECT lat, lng FROM habitat_places
       WHERE lat BETWEEN ? AND ?
         AND ${longitudeRangePredicate(box.lngRanges)}`,
      [box.latMin, box.latMax, ...longitudeRangeParams(box.lngRanges)],
    );
    // The bounding box is a square around a circle, so the corners still need
    // the real distance check before we claim anything.
    return rows.some(row => getDistanceMeters(lat, lng, row.lat, row.lng) <= radiusMeters);
  } catch (err) {
    reportHandledError('[habitatCache] hasCachedPlacesNear failed', err);
    return false;
  }
}

/**
 * Epoch ms of the most recent sighting anywhere in the ambient habitat pool
 * (`cache_area_id IS NULL` — excludes trip areas, which have their own
 * separate lifecycle), or null if the cache is empty. Powers ContextChip's
 * "learned {date}" line (KAN-241).
 */
export function getMostRecentHabitatUpdateAt(): number | null {
  try {
    const [{ maxTs } = { maxTs: null }] = getDb().getAllSync<{ maxTs: number | null }>(
      'SELECT MAX(last_matched_at) as maxTs FROM habitat_places WHERE cache_area_id IS NULL',
    );
    return maxTs ?? null;
  } catch (err) {
    reportHandledError('[habitatCache] getMostRecentHabitatUpdateAt failed', err);
    return null;
  }
}

// ─── Size budget ──────────────────────────────────────────────────────────────

/**
 * Deletes the oldest (by last_matched_at) rows beyond MAX_CACHED_PLACES —
 * scoped to `cache_area_id IS NULL` (the ordinary opportunistic habitat
 * pool) only. KAN-234 trip rows are deliberately exempt from LRU eviction:
 * they have their own explicit expiry contract (deleteExpiredTripPlaces),
 * so a burst of opportunistic caching elsewhere could otherwise silently
 * evict an unexpired trip's coverage mid-trip with no user-facing signal —
 * breaking the "I'll know it until <date>" promise.
 *
 * `shopping_mall` rows are held out of that pool (KAN-282) and trimmed under
 * their own MAX_CACHED_MALLS budget instead, because both halves of ordinary
 * LRU are wrong for them:
 *
 *   - As a BUDGET: `last_matched_at` is bumped by proximity's ordinary live
 *     searches, which cover the user's TASK POI types (pharmacy, cafe, ...)
 *     and never shopping_mall. Mall rows are therefore never re-matched,
 *     always sort oldest, and were evicted first every time the pool crossed
 *     the cap — the mall card worked once, then silently lost all its data.
 *   - As an ORDER: for the same reason, `last_matched_at` says nothing about
 *     a mall's usefulness. Malls are trimmed by `osm_fetched_at` instead —
 *     oldest DATA first, which is the only age that means anything here.
 *
 * Trip rows stay exempt from both budgets (see above). So are the places around
 * home (KAN-678): Settings promises help there with no signal. Until we know
 * whether there is a home, nothing is dropped.
 */
export function enforceSizeBudget(): void {
  if (!isHomeKnown()) { return; }
  try {
    const database = getDb();
    const home = getHomeLocation();
    const box = home ? boundingBoxDeg(home.lat, home.lng, HABITAT_PREFETCH_RADIUS_M) : null;
    const notHome = box ? ` AND NOT (lat BETWEEN ? AND ? AND ${longitudeRangePredicate(box.lngRanges)})` : '';
    const homeParams = box ? [box.latMin, box.latMax, ...longitudeRangeParams(box.lngRanges)] : [];

    const [{ count } = { count: 0 }] = database.getAllSync<{ count: number }>(
      `SELECT COUNT(*) as count FROM habitat_places WHERE cache_area_id IS NULL AND poi_type != 'shopping_mall'${notHome}`,
      homeParams,
    );
    if (count > MAX_CACHED_PLACES) {
      database.runSync(
        `DELETE FROM habitat_places WHERE id IN (
           SELECT id FROM habitat_places
            WHERE cache_area_id IS NULL AND poi_type != 'shopping_mall'${notHome}
            ORDER BY last_matched_at ASC LIMIT ?
         )`,
        [...homeParams, count - MAX_CACHED_PLACES],
      );
    }

    const [{ count: mallCount } = { count: 0 }] = database.getAllSync<{ count: number }>(
      `SELECT COUNT(*) as count FROM habitat_places WHERE cache_area_id IS NULL AND poi_type = 'shopping_mall'${notHome}`,
      homeParams,
    );
    if (mallCount > MAX_CACHED_MALLS) {
      database.runSync(
        `DELETE FROM habitat_places WHERE id IN (
           SELECT id FROM habitat_places
            WHERE cache_area_id IS NULL AND poi_type = 'shopping_mall'${notHome}
            ORDER BY osm_fetched_at ASC LIMIT ?
         )`,
        [...homeParams, mallCount - MAX_CACHED_MALLS],
      );
    }
  } catch (err) {
    reportHandledError('[habitatCache] enforceSizeBudget failed', err);
  }
}

// ─── Trip areas (KAN-234) ─────────────────────────────────────────────────────

/** Rough per-row on-device storage cost (SQLite row + index overhead) — illustrative, not measured. Shared by estimateHabitatAreaSizeBytes below and tripDownload.ts's pre-download size estimate. */
export const HABITAT_BYTES_PER_ROW = 200;

/**
 * KAN-507 — whether a trip's learned area is on the phone: any row tagged
 * with its cacheAreaId (indexed). A failed or deleted download has none.
 * Never throws: a DB failure reads as "not on the phone".
 */
export function tripAreaOnPhone(cacheAreaId: string): boolean {
  try {
    return getDb().getFirstSync<{ one: number }>(
      'SELECT 1 AS one FROM habitat_place_areas WHERE cache_area_id = ? LIMIT 1', [cacheAreaId],
    ) != null;
  } catch (err) {
    reportHandledError('[habitatCache] tripAreaOnPhone failed', err);
    return false;
  }
}

export function deleteTripAreaPlaces(cacheAreaId: string): void {
  try {
    const database = getDb();
    database.withTransactionSync(() => removeArea(database, cacheAreaId));
  } catch (err) {
    reportHandledError('[habitatCache] deleteTripAreaPlaces failed', err);
  }
}

/** KAN-567: moves the expiry of every row tagged with cacheAreaId (a day out's date changed). No rows, no change. */
export function setAreaExpiry(cacheAreaId: string, expiresAt: number): boolean {
  try {
    const database = getDb();
    database.withTransactionSync(() => {
      database.runSync('UPDATE habitat_place_areas SET expires_at = ? WHERE cache_area_id = ?', [expiresAt, cacheAreaId]);
      database.runSync(SUMMARISE_AREA_PLACES, [cacheAreaId]);
    });
    return true;
  } catch (err) {
    reportHandledError('[habitatCache] setAreaExpiry failed', err);
    return false;
  }
}

/** Deletes any row (trip or not) whose expires_at has passed. Ordinary habitat rows have expires_at IS NULL and are never touched here — run once per boot alongside the trip pre-refresh check. */
export function deleteExpiredTripPlaces(): void {
  try {
    const database = getDb();
    const now = Date.now();
    database.withTransactionSync(() => {
      // A row's date is the latest of its areas, so a past one means all are.
      database.runSync('DELETE FROM habitat_places WHERE expires_at IS NOT NULL AND expires_at < ?', [now]);
      database.runSync('DELETE FROM habitat_place_areas WHERE expires_at < ?', [now]);
      // A place a later area still holds may carry an ended one's tag.
      database.runSync(`UPDATE habitat_places
          SET cache_area_id = (SELECT a.cache_area_id FROM habitat_place_areas a WHERE a.place_id = habitat_places.id LIMIT 1)
        WHERE cache_area_id IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM habitat_place_areas a
                           WHERE a.place_id = habitat_places.id AND a.cache_area_id = habitat_places.cache_area_id)`);
    });
  } catch (err) {
    reportHandledError('[habitatCache] deleteExpiredTripPlaces failed', err);
  }
}

/** Rough size estimate for the always-on habitat area (cache_area_id IS NULL rows only) — shown in the "Places I Know" list. */
export function estimateHabitatAreaSizeBytes(): number {
  try {
    const [{ count } = { count: 0 }] = getDb().getAllSync<{ count: number }>(
      'SELECT COUNT(*) as count FROM habitat_places WHERE cache_area_id IS NULL',
    );
    return count * HABITAT_BYTES_PER_ROW;
  } catch (err) {
    reportHandledError('[habitatCache] estimateHabitatAreaSizeBytes failed', err);
    return 0;
  }
}
