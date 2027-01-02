/**
 * KAN-228 — habitatCache: SQLite-backed offline POI cache + cross-source
 * place identity resolution.
 *
 * expo-sqlite has no official Jest mock, so this file uses a small in-memory
 * mock DB that recognizes the exact queries habitatCache.ts issues (a full
 * SQL engine would be overkill for one module's fixed query set).
 *
 * Covers:
 *   - upsertPlace inserts a new row for OSM-sourced candidates only — a
 *     Google-only candidate with no existing match is never persisted with
 *     coordinates (Places ToS: no long-term Google coordinate caching)
 *   - upsertPlace merges into an existing row when proximity + type + name
 *     match, in both directions (Google-first-then-OSM and vice versa) —
 *     the ticket's key cross-source-identity AC
 *   - generic (nameless-fallback) OSM names only merge on an exact match,
 *     never via substring — a real name must not collide with a generic one
 *   - queryHabitatCache returns NearbyPlace-shaped results within radius,
 *     sorted by distance, capped at 50 per type unless a caller opts out
 *   - refreshHabitatCacheIfStale only fetches OSM for stale/missing types
 *     (judged by osm_fetched_at, not touched by Google-only seeding), and
 *     skips entirely when offline
 *   - enforceSizeBudget evicts the oldest (by last_matched_at) rows beyond
 *     the cap
 *   - findExistingPlaceId (KAN-229) is a read-only counterpart to upsertPlace:
 *     returns an already-established match's id, or null (never inserts, and
 *     never invents an id for an unmatched place)
 *   - every exported function degrades to a safe default (never throws)
 *     when the underlying DB call itself throws
 *   - refreshHabitatCacheIfStale (KAN-238 review) pre-filters to types some
 *     source can actually answer for, before deciding what's stale — a
 *     free-text POI string can never produce a row, so it must never keep
 *     "staleTypes" non-empty forever. KAN-407 widened that filter from
 *     "OSM-mappable" to "OSM-mappable OR servable by our API": the original
 *     rule predated KAN-366 and was keeping out leisure types our own
 *     database holds thousands of rows for; a mapped type that legitimately
 *     returns zero OSM results is throttled per (type, coarse area) instead
 *     of re-hitting Overpass on every single proximity tick; and
 *     enforceSizeBudget's full-table COUNT(*) is skipped when nothing was
 *     actually upserted
 *   - upsertTripPlace (KAN-234) stamps cache_area_id/expires_at: tags an
 *     untagged row on merge, never overwrites an existing trip's tag (first
 *     trip wins), but extends expires_at to the max of old/new; a plain
 *     upsertPlace call never touches an existing trip row's tag/expiry
 *   - enforceSizeBudget only counts/evicts within the cache_area_id IS NULL
 *     pool — a trip row survives LRU pressure regardless of last_matched_at
 *   - deleteTripAreaPlaces / deleteExpiredTripPlaces / estimateHabitatAreaSizeBytes
 *     scope correctly to cache_area_id / expires_at
 */

interface MockHabitatRow {
  id: string;
  poi_type: string;
  name: string;
  name_local?: string | null;
  name_local_lang?: string | null;
  names_json?: string | null;
  country_code?: string | null;
  is_generic_name: number;
  lat: number;
  lng: number;
  google_place_id: string | null;
  osm_id: string | null;
  /** KAN-342 — Foursquare id, via the Cloudflare POI backend. */
  fsq_place_id?: string | null;
  /** KAN-451 — Overture GERS id, via the Cloudflare POI backend. */
  overture_id?: string | null;
  /** KAN-451 — id of a record our own registry owns (community, manual, Multibanco). */
  brush_id?: string | null;
  osm_fetched_at: number;
  last_matched_at: number;
  cache_area_id: string | null;
  expires_at: number | null;
  /** KAN-282 — OSM building-footprint area; null when unknown (see habitatCache). */
  footprint_area_m2?: number | null;
  /** KAN-293 — the place's own site from OSM's `website` tag; null when it has none. */
  website?: string | null;
  /** KAN-317 — restaurant subtype metadata persisted in the local cache. */
  restaurant_food_type?: string | null;
  /** KAN-317 — store subtype metadata persisted in the local cache. */
  store_subtype?: string | null;
  /** Authoritative financial-service kinds persisted as JSON. */
  financial_service_kinds?: string | null;
  /** KAN-377 — settlement name carried by the POI source. */
  area_name?: string | null;
  /** KAN-368 follow-up — canonical chain retained for offline matching. */
  brand?: string | null;
  /** KAN-382 — floor inside a shopping centre, bare integer string. */
  floor?: string | null;
  /** KAN-509 — opening window in minutes of the day. */
  open_min?: number | null;
  close_min?: number | null;
}

// ─── In-memory expo-sqlite mock ────────────────────────────────────────────────

let rows: MockHabitatRow[] = [];
/** KAN-600 — which areas hold each place. What the statements do to shared places is tested against real SQLite (habitatTripSharing.test.ts). */
let links: { place_id: string; cache_area_id: string; expires_at: number }[] = [];
const areasOf = (placeId: string) => links.filter(l => l.place_id === placeId);
function summarise(row: MockHabitatRow) {
  const held = areasOf(row.id);
  row.cache_area_id = held[0]?.cache_area_id ?? null;
  row.expires_at = held.length ? Math.max(...held.map(l => l.expires_at)) : null;
}

function matchesBox(
  row: MockHabitatRow,
  latMin: number,
  latMax: number,
  lngRanges: Array<readonly [number, number]>,
): boolean {
  return row.lat >= latMin
    && row.lat <= latMax
    && lngRanges.some(([lngMin, lngMax]) => row.lng >= lngMin && row.lng <= lngMax);
}

function longitudeRangesFromParams(params: unknown[], start: number, count: number): Array<readonly [number, number]> {
  return Array.from({ length: count }, (_, index) => {
    const offset = start + index * 2;
    return [params[offset], params[offset + 1]] as [number, number];
  });
}

function longitudeRangeCount(sql: string): number {
  return (sql.match(/lng BETWEEN \? AND \?/g) ?? []).length;
}

/** KAN-678 — the places around home that enforceSizeBudget leaves alone. */
function isAroundHome(row: MockHabitatRow, sql: string, params: unknown[]): boolean {
  if (!sql.includes('AND NOT (lat BETWEEN ? AND ?')) { return false; }
  return matchesBox(row, params[0] as number, params[1] as number, longitudeRangesFromParams(params, 2, longitudeRangeCount(sql)));
}

// KAN-569 — a device that has run the area-name clear reports version 1.
let mockUserVersion = 1;

const mockDb = {
  // Models the two statements of the KAN-569 area-name clear on the persisted
  // rows and on the stored version; every other statement is a no-op here.
  execSync: jest.fn((sql: string) => {
    const s = String(sql).replace(/\s+/g, ' ').trim();
    if (s.startsWith('UPDATE habitat_places SET area_name = NULL')) {
      for (const row of rows) {
        if (row.area_name == null) { continue; }
        row.area_name = null;
        if (row.cache_area_id == null) { row.osm_fetched_at = 0; }
      }
    }
    const version = /^PRAGMA user_version = (\d+)$/.exec(s);
    if (version) { mockUserVersion = Number(version[1]); }
  }),
  getAllSync: jest.fn(<T>(sql: string, params: unknown[] = []): T[] => {
    const s = sql.replace(/\s+/g, ' ').trim();

    if (s.startsWith('SELECT place_id FROM habitat_place_areas WHERE cache_area_id = ?')) {
      return links.filter(l => l.cache_area_id === params[0]) as unknown as T[];
    }

    if (s.startsWith('PRAGMA table_info(habitat_places)')) {
      return [
        { name: 'id' }, { name: 'poi_type' }, { name: 'name' }, { name: 'is_generic_name' },
        { name: 'lat' }, { name: 'lng' }, { name: 'google_place_id' }, { name: 'osm_id' }, { name: 'fsq_place_id' },
        { name: 'overture_id' }, { name: 'brush_id' },
        { name: 'osm_fetched_at' }, { name: 'last_matched_at' }, { name: 'cache_area_id' }, { name: 'expires_at' },
        { name: 'footprint_area_m2' }, { name: 'website' }, { name: 'restaurant_food_type' }, { name: 'store_subtype' }, { name: 'financial_service_kinds' },
        { name: 'area_name' }, { name: 'brand' }, { name: 'name_local' }, { name: 'name_local_lang' },
        { name: 'names_json' }, { name: 'country_code' }, { name: 'floor' }, { name: 'open_min' }, { name: 'close_min' },
      ] as unknown as T[];
    }
    if (s.startsWith('SELECT MAX(last_matched_at) as maxTs FROM habitat_places WHERE cache_area_id IS NULL')) {
      const untagged = rows.filter(r => r.cache_area_id == null);
      const maxTs = untagged.length > 0 ? Math.max(...untagged.map(r => r.last_matched_at)) : null;
      return [{ maxTs }] as unknown as T[];
    }
    if (s.startsWith('SELECT COUNT(*) as count FROM habitat_places WHERE cache_area_id IS NULL')) {
      // KAN-282 — two budgets are counted separately: the ordinary pool
      // (malls excluded) and the malls' own.
      const mallsOnly = s.includes("poi_type = 'shopping_mall'");
      const excludesMalls = s.includes("poi_type != 'shopping_mall'");
      return [{
        count: rows.filter(r =>
          r.cache_area_id == null
          && (mallsOnly ? r.poi_type === 'shopping_mall' : true)
          && !(excludesMalls && r.poi_type === 'shopping_mall')
          && !isAroundHome(r, s, params),
        ).length,
      }] as unknown as T[];
    }
    if (s.startsWith('SELECT COUNT(*)')) {
      return [{ count: rows.length }] as unknown as T[];
    }
    if (s.startsWith('SELECT 1 as one FROM habitat_places')) {
      return (rows.length > 0 ? [{ one: 1 }] : []) as unknown as T[];
    }
    if (s.startsWith('SELECT poi_type FROM habitat_places WHERE poi_type IN')) {
      const rangeCount = longitudeRangeCount(s);
      const inCount = (s.match(/\?/g) ?? []).length - 3 - rangeCount * 2; // poiTypes + lat bounds + lng ranges + cutoff
      const poiTypes = params.slice(0, inCount) as string[];
      const [latMin, latMax] = params.slice(inCount, inCount + 2) as number[];
      const lngRanges = longitudeRangesFromParams(params, inCount + 2, rangeCount);
      const cutoff = params[inCount + 2 + rangeCount * 2] as number;
      // KAN-366 / KAN-451 — any storable source anchors a row, so all count as coverage.
      return rows.filter(r =>
        poiTypes.includes(r.poi_type) && matchesBox(r, latMin, latMax, lngRanges)
        && (r.osm_id != null || r.fsq_place_id != null || r.overture_id != null || r.brush_id != null)
        && r.osm_fetched_at >= cutoff,
      ) as unknown as T[];
    }
    if (s.startsWith('SELECT lat, lng, area_name FROM habitat_places WHERE area_name IS NOT NULL')) {
      // getCachedAreaName (KAN-377) — named rows only, same bbox prefilter.
      const [latMin, latMax] = params as number[];
      const lngRanges = longitudeRangesFromParams(params, 2, longitudeRangeCount(s));
      return rows
        .filter(r => r.area_name != null && matchesBox(r, latMin, latMax, lngRanges))
        .map(r => ({ lat: r.lat, lng: r.lng, area_name: r.area_name })) as unknown as T[];
    }
    if (s.startsWith('SELECT lat, lng FROM habitat_places WHERE lat BETWEEN')) {
      // hasCachedPlacesNear (KAN-316) — type-blind bounding-box prefilter.
      const [latMin, latMax] = params as number[];
      const lngRanges = longitudeRangesFromParams(params, 2, longitudeRangeCount(s));
      return rows
        .filter(r => matchesBox(r, latMin, latMax, lngRanges))
        .map(r => ({ lat: r.lat, lng: r.lng })) as unknown as T[];
    }
    if (s.startsWith('SELECT * FROM habitat_places WHERE poi_type IN')) {
      const rangeCount = longitudeRangeCount(s);
      const inCount = (s.match(/\?/g) ?? []).length - 2 - rangeCount * 2;
      const poiTypes = params.slice(0, inCount) as string[];
      const [latMin, latMax] = params.slice(inCount, inCount + 2) as number[];
      const lngRanges = longitudeRangesFromParams(params, inCount + 2, rangeCount);
      return rows.filter(r => poiTypes.includes(r.poi_type) && matchesBox(r, latMin, latMax, lngRanges)) as unknown as T[];
    }
    if (s.startsWith('SELECT * FROM habitat_places WHERE poi_type = ?')) {
      const [poiType, latMin, latMax] = params as [string, number, number];
      const lngRanges = longitudeRangesFromParams(params, 3, longitudeRangeCount(s));
      return rows.filter(r => r.poi_type === poiType && matchesBox(r, latMin, latMax, lngRanges)) as unknown as T[];
    }
    throw new Error(`mockDb.getAllSync: unrecognized query: ${s}`);
  }),
  getFirstSync: jest.fn(<T>(sql: string, params: unknown[] = []): T | null => {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (s === 'PRAGMA user_version') { return { user_version: mockUserVersion } as unknown as T; }
    if (s.startsWith('SELECT 1 AS one FROM habitat_place_areas')) {
      return (links.some(l => l.cache_area_id === params[0]) ? { one: 1 } : null) as unknown as T | null;
    }
    if (s.startsWith('SELECT * FROM habitat_places WHERE id = ?')) {
      const [id] = params as [string];
      return (rows.find(r => r.id === id) ?? null) as T | null;
    }
    throw new Error(`mockDb.getFirstSync: unrecognized query: ${s}`);
  }),
  runSync: jest.fn((sql: string, params: unknown[] = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();

    if (s.startsWith('INSERT INTO habitat_place_areas')) {
      const [placeId, cacheAreaId, expiresAt] = params as [string, string, number];
      const held = areasOf(placeId).find(l => l.cache_area_id === cacheAreaId);
      if (held) { held.expires_at = Math.max(held.expires_at, expiresAt); }
      else { links.push({ place_id: placeId, cache_area_id: cacheAreaId, expires_at: expiresAt }); }
      return {} as any;
    }
    if (s.startsWith('UPDATE habitat_place_areas SET expires_at = ?')) {
      const [expiresAt, cacheAreaId] = params as [number, string];
      links.forEach(l => { if (l.cache_area_id === cacheAreaId) { l.expires_at = expiresAt; } });
      return {} as any;
    }
    if (s.startsWith('UPDATE habitat_places SET cache_area_id = (SELECT a.cache_area_id') && s.includes('WHERE id IN')) {
      rows.filter(r => areasOf(r.id).some(l => l.cache_area_id === params[0])).forEach(summarise);
      return {} as any;
    }
    const elsewhere = (id: string, area: unknown) => areasOf(id).filter(l => l.cache_area_id !== area);
    if (s.startsWith('DELETE FROM habitat_places WHERE id IN (SELECT place_id FROM habitat_place_areas')) {
      const area = params[0];
      rows = rows.filter(r => !(areasOf(r.id).some(l => l.cache_area_id === area) && elsewhere(r.id, area).length === 0));
      return {} as any;
    }
    if (s.startsWith('UPDATE habitat_places SET cache_area_id = (SELECT a.cache_area_id') && s.includes('a.cache_area_id != ?')) {
      const area = params[0];
      rows.filter(r => areasOf(r.id).some(l => l.cache_area_id === area)).forEach(r => {
        const left = elsewhere(r.id, area);
        r.cache_area_id = left[0]?.cache_area_id ?? null;
        r.expires_at = left.length ? Math.max(...left.map(l => l.expires_at)) : null;
      });
      return {} as any;
    }
    if (s.startsWith('DELETE FROM habitat_place_areas WHERE cache_area_id = ?')) {
      links = links.filter(l => l.cache_area_id !== params[0]);
      return {} as any;
    }
    if (s.startsWith('DELETE FROM habitat_place_areas WHERE expires_at < ?')) {
      links = links.filter(l => l.expires_at >= (params[0] as number));
      return {} as any;
    }
    if (s.startsWith('UPDATE habitat_places SET cache_area_id = (SELECT a.cache_area_id') && s.includes('NOT EXISTS')) {
      rows.forEach(r => {
        if (r.cache_area_id != null && !areasOf(r.id).some(l => l.cache_area_id === r.cache_area_id)) {
          r.cache_area_id = areasOf(r.id)[0]?.cache_area_id ?? null;
        }
      });
      return {} as any;
    }

    if (s.startsWith('INSERT INTO habitat_places')) {
      const [id, poi_type, name, name_local, name_local_lang, names_json, country_code, is_generic_name, lat, lng, google_place_id, osm_id, fsq_place_id, overture_id, brush_id, osm_fetched_at, last_matched_at, cache_area_id, expires_at, footprint_area_m2, website, restaurant_food_type, store_subtype, financial_service_kinds, brand, area_name, floor, open_min, close_min] = params as [
        string, string, string, string | null, string | null, string | null, string | null, number, number, number,
        string | null, string | null, string | null, string | null, string | null, number, number, string | null, number | null,
        number | null, string | null, string | null, string | null, string | null, string | null, string | null,
        string | null, number | null, number | null,
      ];
      rows.push({ id, poi_type, name, name_local, name_local_lang, names_json, country_code, is_generic_name, lat, lng, google_place_id, osm_id, fsq_place_id, overture_id, brush_id, osm_fetched_at, last_matched_at, cache_area_id, expires_at, footprint_area_m2, website, restaurant_food_type, store_subtype, financial_service_kinds, brand, area_name, floor, open_min, close_min });
      return {} as any;
    }
    if (s.startsWith('UPDATE habitat_places')) {
      const [
        google, osm, fsq, overture, brush, osmFlag1, lat, osmFlag2, lng, osmFlag3, osmFetchedAt,
        footprintAreaM2, website,
        restaurantFoodType, storeSubtype, financialServiceKinds, brand, floor, openMin, closeMin,
        nameLocal, nameLocalLang, namesJson, countryCode,
        areaName,
        tripCacheAreaId, tripExpiresAtA, tripExpiresAtB, tripExpiresAtC,
        lastMatchedAt, id,
      ] = params as [
        string | null, string | null, string | null, string | null, string | null, number, number, number, number, number, number,
        number | null, string | null,
        string | null, string | null, string | null, string | null, string | null, number | null, number | null,
        string | null, string | null, string | null, string | null,
        string | null,
        string | null, number | null, number | null, number | null,
        number, string,
      ];
      const row = rows.find(r => r.id === id);
      if (row) {
        row.google_place_id = row.google_place_id ?? google;
        row.osm_id = row.osm_id ?? osm;
        row.fsq_place_id = row.fsq_place_id ?? fsq;
        row.overture_id = row.overture_id ?? overture;
        row.brush_id = row.brush_id ?? brush;
        if (osmFlag1 === 1) { row.lat = lat; }
        if (osmFlag2 === 1) { row.lng = lng; }
        if (osmFlag3 === 1) { row.osm_fetched_at = osmFetchedAt; }
        // COALESCE(?, footprint_area_m2) — a known area fills an unknown one,
        // and a row that already has one is never downgraded to NULL.
        row.footprint_area_m2 = footprintAreaM2 ?? row.footprint_area_m2 ?? null;
        // COALESCE(?, website) — same shape: a discovered site fills an
        // unknown one, and a row that already has one is never cleared.
        row.website = website ?? row.website ?? null;
        row.restaurant_food_type = restaurantFoodType ?? row.restaurant_food_type ?? null;
        row.store_subtype = storeSubtype ?? row.store_subtype ?? null;
        row.financial_service_kinds = financialServiceKinds ?? row.financial_service_kinds ?? null;
        row.brand = brand ?? row.brand ?? null;
        row.floor = floor ?? row.floor ?? null;
        row.open_min = openMin ?? row.open_min ?? null;
        row.close_min = closeMin ?? row.close_min ?? null;
        row.name_local = nameLocal ?? row.name_local ?? null;
        row.name_local_lang = nameLocalLang ?? row.name_local_lang ?? null;
        row.names_json = namesJson ?? row.names_json ?? null;
        row.country_code = countryCode ?? row.country_code ?? null;
        // COALESCE(?, area_name) — a Cloudflare sighting names an OSM-seeded
        // row, and a row that already has a name is never cleared (KAN-377).
        row.area_name = areaName ?? row.area_name ?? null;
        row.cache_area_id = row.cache_area_id ?? tripCacheAreaId;
        if (tripExpiresAtA != null) {
          row.expires_at = row.expires_at == null ? tripExpiresAtB : Math.max(row.expires_at, tripExpiresAtC!);
        }
        row.last_matched_at = lastMatchedAt;
      }
      return {} as any;
    }
    if (s.startsWith('DELETE FROM habitat_places WHERE id IN')) {
      const limit = params[params.length - 1] as number;
      // KAN-282 — two distinct eviction passes: the ordinary pool (malls
      // excluded, ordered by last_matched_at) and the malls' own budget
      // (malls only, ordered by osm_fetched_at — oldest DATA first).
      const mallsOnly = s.includes("poi_type = 'shopping_mall'");
      const excludesMalls = s.includes("poi_type != 'shopping_mall'");
      const pool = rows.filter(r =>
        r.cache_area_id == null
        && (mallsOnly ? r.poi_type === 'shopping_mall' : true)
        && !(excludesMalls && r.poi_type === 'shopping_mall')
        && !isAroundHome(r, s, params),
      );
      const oldestFirst = mallsOnly
        ? [...pool].sort((a, b) => a.osm_fetched_at - b.osm_fetched_at)
        : [...pool].sort((a, b) => a.last_matched_at - b.last_matched_at);
      const toDelete = new Set(oldestFirst.slice(0, limit).map(r => r.id));
      rows = rows.filter(r => !toDelete.has(r.id));
      return {} as any;
    }
    if (s.startsWith('DELETE FROM habitat_places WHERE cache_area_id = ?')) {
      const [cacheAreaId] = params as [string];
      rows = rows.filter(r => r.cache_area_id !== cacheAreaId);
      return {} as any;
    }
    if (s.startsWith('DELETE FROM habitat_places WHERE expires_at IS NOT NULL AND expires_at < ?')) {
      const [now] = params as [number];
      rows = rows.filter(r => !(r.expires_at != null && r.expires_at < now));
      return {} as any;
    }
    throw new Error(`mockDb.runSync: unrecognized query: ${s}`);
  }),
  // Mirrors expo-sqlite's real BEGIN/task/COMMIT-or-ROLLBACK+rethrow behavior
  // closely enough for tests: snapshot `rows` first, restore it if task()
  // throws, so a mid-batch failure genuinely undoes earlier deletes/inserts.
  withTransactionSync: jest.fn((task: () => void) => {
    const snapshot = rows.map(r => ({ ...r }));
    const linkSnapshot = links.map(l => ({ ...l }));
    try {
      task();
    } catch (err) {
      rows = snapshot;
      links = linkSnapshot;
      throw err;
    }
  }),
};

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(() => mockDb),
}));

// Ordinary prefetch uses maps.searchNearbyPlaces; the destination-mall sweep
// uses OSM directly because its building footprint is needed for qualification.
const mockSearchOsmPlacesStrict = jest.fn();
jest.mock('../../src/services/osmPlaces', () => ({
  searchOsmPlaces: jest.fn().mockResolvedValue({}),
  searchOsmPlacesStrict: (...args: unknown[]) => mockSearchOsmPlacesStrict(...args),
  OverpassRateLimitedError: class OverpassRateLimitedError extends Error {},
  OverpassHttpError: jest.requireActual('../../src/services/osmPlaces').OverpassHttpError,
}));

// KAN-366 — the prefetch now goes through maps.searchNearbyPlaces, which owns
// the our-API-then-OSM order and reports which source answered. Mocked at that
// boundary so these tests assert the prefetch's own behaviour (radius,
// freshness, cooldown, what gets written) rather than re-testing the chain,
// which maps.test.ts already covers. getDistanceMeters is re-exported real —
// the cache uses it for every identity and radius decision in this file.
const mockSearchNearbyPlaces = jest.fn();
jest.mock('../../src/services/maps', () => ({
  getDistanceMeters: (aLat: number, aLng: number, bLat: number, bLng: number) => {
    const R = 6371000, toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(bLat - aLat), dLng = toRad(bLng - aLng);
    const a = Math.sin(dLat / 2) ** 2
      + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },
  searchNearbyPlaces: (...args: unknown[]) => mockSearchNearbyPlaces(...args),
}));

/** Shapes a searchNearbyPlaces answer the way the prefetch consumes it. */
function nearbyAnswer(
  results: Record<string, Array<{ placeId: string; name: string; lat: number; lng: number; sourceKind?: 'overture' | 'community' | 'manual' | 'multibanco' | 'legacy'; areaName?: string | null; floor?: string | null }>>,
  source: 'cloudflare' | 'osm' = 'cloudflare',
  areaName: string | null = null,
) {
  const withDistance = Object.fromEntries(
    Object.entries(results).map(([type, places]) => [
      type, places.map(p => ({ ...p, distanceMeters: 0 })),
    ]),
  );
  return { results: withDistance, source, areaName };
}

const mockNetInfoFetch = jest.fn();
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: (...args: unknown[]) => mockNetInfoFetch(...args) },
}));

// habitatCache imports maps.ts (for getDistanceMeters), which transitively
// pulls in placesFunctions -> @react-native-firebase/functions, a native
// module unavailable under Jest. Mock ONLY that native boundary, so maps.ts
// still contributes its real haversine — the identity-match radius and
// bounding-box assertions below depend on exact distance behaviour.
jest.mock('../../src/services/placesFunctions', () => ({
  searchNearbyPlacesProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  getPlaceDetailsProxy:    jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy:   jest.fn(),
}));

// ─── Imports (after mocks) ────────────────────────────────────────────────────

import {
  upsertPlace,
  upsertTripPlace,
  queryHabitatCache,
  refreshHabitatCacheIfStale,
  enforceSizeBudget,
  refreshMallsIfDue,
  findExistingPlaceId,
  getHabitatPlaceById,
  hasCachedPlaces,
  hasCachedPlacesNear,
  getCachedAreaName,
  subscribeHabitatWrites,
  setWifiOnlyDownloads,
  getMostRecentHabitatUpdateAt,
  deleteTripAreaPlaces,
  setAreaExpiry,
  deleteExpiredTripPlaces,
  writeTripAreaPlaces,
  estimateHabitatAreaSizeBytes,
  __resetHabitatDbForTests,
  __resetEmptyResultAttemptsForTests,
  MAX_CACHED_PLACES,
  MAX_CACHED_MALLS,
  HABITAT_CACHE_STALE_MS,
  HABITAT_BYTES_PER_ROW,
} from '../../src/services/habitatCache';
import { setHomeLocation, __resetHomeLocation } from '../../src/services/home';
import { displayPlaceName, setPlaceNameChoices } from '../../src/services/poiName';
import { OverpassHttpError, OverpassRateLimitedError } from '../../src/services/osmPlaces';

const ORIGIN = { lat: 0, lng: 0 };

beforeEach(() => {
  setHomeLocation(null);
  rows = [];
  links = [];
  mockUserVersion = 1;
  jest.clearAllMocks();
  __resetHabitatDbForTests();
  __resetEmptyResultAttemptsForTests();
  mockNetInfoFetch.mockResolvedValue({ isConnected: true });
});

describe('migration (KAN-234 review fix — schema check instead of blanket catch)', () => {
  it('does not run ALTER TABLE when the columns already exist', () => {
    upsertPlace({ poiType: 'pharmacy', name: 'Corner Pharmacy', lat: 0, lng: 0, source: { osm: 'node/1' } });

    const alterCalls = mockDb.execSync.mock.calls.filter(([sql]) => String(sql).includes('ALTER TABLE'));
    expect(alterCalls).toHaveLength(0);
  });

  // KAN-282 — the footprint backfill runs on EVERY open, not only when the
  // column is first added: a device that already ran the build which added
  // the column still has NULL-area mall rows to repair. Forcing them stale
  // is what makes the next refresh re-fetch them WITH geometry.
  it('marks mall rows with an unknown footprint as stale, so they get re-fetched', () => {
    upsertPlace({ poiType: 'pharmacy', name: 'Corner Pharmacy', lat: 0, lng: 0, source: { osm: 'node/1' } });

    const backfill = mockDb.runSync.mock.calls.find(([sql]) =>
      String(sql).includes('SET osm_fetched_at = 0') && String(sql).includes("poi_type = 'shopping_mall'"),
    );

    expect(backfill).toBeDefined();
    expect(String(backfill![0])).toContain('footprint_area_m2 IS NULL');
  });

  it('runs ALTER TABLE only for columns missing from the real schema', () => {
    mockDb.getAllSync.mockImplementationOnce(() => [
      { name: 'id' }, { name: 'poi_type' }, { name: 'name' }, { name: 'is_generic_name' },
      { name: 'lat' }, { name: 'lng' }, { name: 'google_place_id' }, { name: 'osm_id' },
      { name: 'osm_fetched_at' }, { name: 'last_matched_at' },
      // cache_area_id / expires_at intentionally omitted — simulates a pre-KAN-234 on-device DB.
    ]);

    upsertPlace({ poiType: 'pharmacy', name: 'Corner Pharmacy', lat: 0, lng: 0, source: { osm: 'node/1' } });

    const alterCalls = mockDb.execSync.mock.calls.map(([sql]) => String(sql));
    expect(alterCalls.some(sql => sql.includes('ADD COLUMN cache_area_id'))).toBe(true);
    expect(alterCalls.some(sql => sql.includes('ADD COLUMN expires_at'))).toBe(true);
  });

  it('surfaces a genuine migration failure via a warning instead of silently swallowing it', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => []); // schema check reports nothing — both columns "missing"
    mockDb.execSync
      .mockImplementationOnce(() => {}) // CREATE TABLE ... ; CREATE INDEX ...
      .mockImplementationOnce(() => { throw new Error('disk full'); }); // ALTER TABLE cache_area_id — a real failure, not "column already exists"

    // upsertPlace's own outer try/catch keeps the module's existing
    // "never throws to callers" contract — but the migration failure must
    // now be logged (not silently discarded the way a blanket catch would).
    upsertPlace({ poiType: 'pharmacy', name: 'Corner Pharmacy', lat: 0, lng: 0, source: { osm: 'node/1' } });

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] upsertPlace failed', expect.objectContaining({ message: 'disk full' }));
    warnSpy.mockRestore();
  });

  it('retries the migration on the next call instead of reusing a stuck db state after a failed migration', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    // First call: schema check reports both columns missing, ALTER TABLE throws.
    mockDb.getAllSync.mockImplementationOnce(() => []);
    mockDb.execSync
      .mockImplementationOnce(() => {}) // CREATE TABLE ... ; CREATE INDEX ...
      .mockImplementationOnce(() => { throw new Error('disk full'); }); // ALTER TABLE cache_area_id

    upsertPlace({ poiType: 'pharmacy', name: 'First', lat: 0, lng: 0, source: { osm: 'node/1' } });
    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] upsertPlace failed', expect.objectContaining({ message: 'disk full' }));
    warnSpy.mockClear();

    // Second call: schema check again reports both columns missing (the
    // migration never committed) — this time everything succeeds. If `db`
    // had been wedged non-null after the first failure, this ALTER TABLE
    // would never even run.
    mockDb.getAllSync.mockImplementationOnce(() => []);

    upsertPlace({ poiType: 'cafe', name: 'Second', lat: 0, lng: 0, source: { osm: 'node/2' } });

    expect(warnSpy).not.toHaveBeenCalled();
    const alterCalls = mockDb.execSync.mock.calls.map(([sql]) => String(sql));
    expect(alterCalls.filter(sql => sql.includes('ADD COLUMN cache_area_id'))).toHaveLength(2);
    expect(rows.some(r => r.name === 'Second')).toBe(true);
    warnSpy.mockRestore();
  });
});

describe('upsertPlace', () => {
  it('inserts a new row for an OSM-sourced candidate when no existing place matches', () => {
    const id = upsertPlace({
      poiType: 'pharmacy',
      name:    'Corner Pharmacy',
      lat:     0,
      lng:     0,
      source:  { osm: 'node/1' },
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(id);
    expect(rows[0].osm_id).toBe('node/1');
    expect(rows[0].google_place_id).toBeNull();
  });

  it('does NOT persist a Google-only candidate with no existing match (never caches Google coordinates long-term)', () => {
    const id = upsertPlace({
      poiType: 'pharmacy',
      name:    'Corner Pharmacy',
      lat:     0,
      lng:     0,
      source:  { google: 'g-1' },
    });

    expect(rows).toHaveLength(0);
    expect(id).toMatch(/^hp_/); // still returns a usable (but unpersisted) id
  });

  it('merges a later OSM sighting into the same internal id as an earlier Google sighting', () => {
    // Seed an OSM-anchored row first (a Google-only candidate alone would
    // not persist — see the test above).
    const osmSeedId = upsertPlace({
      poiType: 'pharmacy', name: 'Corner Pharmacy', lat: 0, lng: 0, source: { osm: 'node/seed' },
    });

    const googleId = upsertPlace({
      poiType: 'pharmacy',
      name:    'Corner Pharmacy',
      lat:     0.0001,
      lng:     0,
      source:  { google: 'g-1' },
    });

    expect(googleId).toBe(osmSeedId);
    expect(rows).toHaveLength(1);
    expect(rows[0].google_place_id).toBe('g-1');
  });

  it('merges a later Google sighting into the same internal id as an earlier OSM sighting, without moving its coordinates', () => {
    const osmId = upsertPlace({
      poiType: 'cafe',
      name:    'Nice Café',
      lat:     0,
      lng:     0,
      source:  { osm: 'node/42' },
    });

    const googleId = upsertPlace({
      poiType: 'cafe',
      name:    'Nice Cafe', // accent-insensitive match via normalize()
      lat:     0.0001,       // a different coordinate than the OSM row
      lng:     0.0001,
      source:  { google: 'g-2' },
    });

    expect(googleId).toBe(osmId);
    expect(rows).toHaveLength(1);
    expect(rows[0].google_place_id).toBe('g-2');
    expect(rows[0].osm_id).toBe('node/42');
    // Coordinates stay OSM-anchored — the Google sighting's lat/lng never wins.
    expect(rows[0].lat).toBe(0);
    expect(rows[0].lng).toBe(0);
  });

  it('does not merge places of a different POI type at the same location', () => {
    const id1 = upsertPlace({ poiType: 'cafe', name: 'Spot', lat: 0, lng: 0, source: { osm: 'node/1' } });
    const id2 = upsertPlace({ poiType: 'bank', name: 'Spot', lat: 0, lng: 0, source: { osm: 'node/2' } });

    expect(id1).not.toBe(id2);
    expect(rows).toHaveLength(2);
  });

  it('does not merge places beyond the identity match radius', () => {
    const id1 = upsertPlace({ poiType: 'atm', name: 'Same Name', lat: 0, lng: 0, source: { osm: 'node/1' } });
    // ~1km away — well beyond the ~150m identity match radius.
    const id2 = upsertPlace({ poiType: 'atm', name: 'Same Name', lat: 0.009, lng: 0, source: { osm: 'node/2' } });

    expect(id1).not.toBe(id2);
    expect(rows).toHaveLength(2);
  });

  describe('generic (nameless-fallback) name matching', () => {
    it('does not merge a real name into a nearby generic-named row (substring collision guard)', () => {
      // "pharmacy" (generic OSM fallback) is trivially a substring of almost
      // every real pharmacy name — that must not cause a false merge.
      const genericId = upsertPlace({
        poiType: 'pharmacy', name: 'pharmacy', isGenericName: true, lat: 0, lng: 0, source: { osm: 'node/1' },
      });
      const namedId = upsertPlace({
        poiType: 'pharmacy', name: 'Corner Pharmacy', lat: 0.0001, lng: 0, source: { osm: 'node/2' },
      });

      expect(namedId).not.toBe(genericId);
      expect(rows).toHaveLength(2);
    });

    it('still merges the exact same generic name at the same place (re-fetch of the same unnamed OSM node)', () => {
      const firstId = upsertPlace({
        poiType: 'atm', name: 'atm', isGenericName: true, lat: 0, lng: 0, source: { osm: 'node/1' },
      });
      const secondId = upsertPlace({
        poiType: 'atm', name: 'atm', isGenericName: true, lat: 0.0001, lng: 0, source: { osm: 'node/1' },
      });

      expect(secondId).toBe(firstId);
      expect(rows).toHaveLength(1);
    });
  });

  it('returns a fresh id and logs a warning instead of throwing when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    const id = upsertPlace({ poiType: 'atm', name: 'Test', lat: 0, lng: 0, source: { osm: 'node/1' } });

    expect(id).toMatch(/^hp_/);
    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] upsertPlace failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('findExistingPlaceId (KAN-229)', () => {
  it('returns the internal id of an already-established cross-source match', () => {
    const id = upsertPlace({ poiType: 'atm', name: 'Corner ATM', lat: 0, lng: 0, source: { osm: 'node/1' } });

    const found = findExistingPlaceId('atm', 'Corner ATM', 0.0001, 0);

    expect(found).toBe(id);
  });

  it('finds a matching place across the antimeridian', () => {
    const id = upsertPlace({
      poiType: 'atm', name: 'Date Line ATM', lat: 0, lng: -179.9995,
      source: { osm: 'node/date-line' },
    });

    expect(findExistingPlaceId('atm', 'Date Line ATM', 0, 179.9995)).toBe(id);
  });

  it('returns null when the place has no cache counterpart yet — never invents an id', () => {
    const found = findExistingPlaceId('atm', 'Some New Place', 0, 0);
    expect(found).toBeNull();
  });

  it('is read-only — never inserts or updates a row', () => {
    findExistingPlaceId('atm', 'Some New Place', 0, 0);
    expect(rows).toHaveLength(0);
    // Ignore the one-time footprint backfill that fires when the DB is first
    // opened (covered by its own migration test) — what matters here is that
    // findExistingPlaceId contributes no write of its own.
    const writes = mockDb.runSync.mock.calls.filter(([sql]) => !String(sql).includes('SET osm_fetched_at = 0'));
    expect(writes).toHaveLength(0);
  });

  it('returns null and logs a warning instead of throwing when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    const found = findExistingPlaceId('atm', 'Corner ATM', 0, 0);

    expect(found).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] findExistingPlaceId failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('getHabitatPlaceById', () => {
  it('returns persisted footprint, website, and validated subtype fields', () => {
    const id = upsertPlace({
      poiType: 'restaurant',
      name: 'Yakuza by Olivier',
      lat: 0,
      lng: 0,
      source: { osm: 'way/restaurant' },
      footprintAreaM2: 1234,
      website: 'https://example.com',
    });

    expect(getHabitatPlaceById(id)).toEqual(expect.objectContaining({
      placeId: id,
      footprintAreaM2: 1234,
      website: 'https://example.com',
      restaurantFoodType: 'sushi',
    }));
  });
});

describe('queryHabitatCache', () => {
  beforeEach(() => setPlaceNameChoices({}));
  it('recomputes the nearest places across a downloaded city as the phone moves', () => {
    const area = { cacheAreaId: 'trip-city', expiresAt: Date.now() + 86_400_000 };
    upsertTripPlace({ ...area, poiType: 'atm', name: 'South', lat: 0.0002, lng: 0, source: { osm: 'node/1' } });
    upsertTripPlace({ ...area, poiType: 'atm', name: 'North', lat: 0.003, lng: 0, source: { osm: 'node/2' } });
    const nearby = (lat: number) => queryHabitatCache(lat, 0, ['atm'], 400).atm;
    expect(nearby(0).map(p => p.name)).toEqual(['South', 'North']);
    expect(nearby(0.003).map(p => p.name)).toEqual(['North', 'South']);
    expect(nearby(0.005).map(p => p.name)).toEqual(['North']);
    expect(nearby(0.008)).toEqual([]);
  });

  it('retains source names through an offline cache read', () => {
    upsertPlace({ poiType: 'store', name: 'Livraria', nameLocal: 'Livraria',
      nameLocalLang: 'pt', names: { pt: 'Livraria', en: 'Bookshop' }, countryCode: 'PT',
      lat: 0.0003, lng: 0, source: { overture: 'gers-bookshop' } });

    expect(queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['store'], 500).store[0]).toEqual(
      expect.objectContaining({ name: 'Livraria', nameOriginal: 'Livraria',
        nameLocal: 'Livraria', nameLocalLang: 'pt' }),
    );
    setPlaceNameChoices({ PT: 'en' });
    expect(displayPlaceName(queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['store'], 500).store[0])).toBe('Bookshop');
  });

  it('does not persist empty language maps and fills one when a later source hit has names', () => {
    const candidate = { poiType: 'store', name: 'Bookshop', lat: 0, lng: 0, source: { overture: 'gers-bookshop' } };
    upsertPlace({ ...candidate, names: { en: '' } });
    expect(rows[0].names_json).toBeNull();
    upsertPlace({ ...candidate, names: { en: 'Bookshop', pt: 'Livraria' }, countryCode: 'PT' });
    expect(rows[0].names_json).toBe('{"en":"Bookshop","pt":"Livraria"}');
  });

  it('returns NearbyPlace-shaped results within radius, sorted by distance', () => {
    upsertPlace({ poiType: 'atm', name: 'Near ATM', lat: 0.0003, lng: 0, source: { osm: 'node/1' } }); // ~33m
    upsertPlace({ poiType: 'atm', name: 'Far ATM', lat: 0.002, lng: 0, source: { osm: 'node/2' } }); // ~222m
    upsertPlace({ poiType: 'atm', name: 'Way Far ATM', lat: 0.1, lng: 0, source: { osm: 'node/3' } }); // ~11km

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['atm'], 500);

    expect(result.atm).toHaveLength(2);
    expect(result.atm[0].name).toBe('Near ATM');
    expect(result.atm[1].name).toBe('Far ATM');
    expect(result.atm[0].distanceMeters).toBeLessThan(result.atm[1].distanceMeters);
    // placeId is the internal id, not a raw source id.
    expect(result.atm[0].placeId).toMatch(/^hp_/);
  });

  it('returns in-radius places across the antimeridian', () => {
    upsertPlace({
      poiType: 'atm', name: 'Date Line ATM', lat: 0, lng: -179.99,
      source: { osm: 'node/date-line' },
    });

    const result = queryHabitatCache(0, 179.999, ['atm'], 2_000);

    expect(result.atm.map(place => place.name)).toEqual(['Date Line ATM']);
  });

  it('returns stored restaurant and store subtype metadata with cached places', () => {
    upsertPlace({ poiType: 'restaurant', name: 'Yakuza by Olivier', lat: 0.0003, lng: 0, source: { osm: 'node/restaurant' } });
    upsertPlace({ poiType: 'store', name: 'Zara', lat: 0.0004, lng: 0, source: { osm: 'node/store' } });

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['restaurant', 'store'], 500);

    expect(rows.find(r => r.name === 'Yakuza by Olivier')?.restaurant_food_type).toBe('sushi');
    expect(rows.find(r => r.name === 'Zara')?.store_subtype).toBe('clothing');
    expect(result.restaurant[0]).toEqual(expect.objectContaining({ restaurantFoodType: 'sushi' }));
    expect(result.store[0]).toEqual(expect.objectContaining({ storeSubtype: 'clothing' }));
  });

  it('returns stored financial-service kinds with cached places', () => {
    upsertPlace({
      poiType: 'financial_service', name: 'Cofidis', lat: 0.0003, lng: 0,
      source: { fsq: 'cofidis' }, financialServiceKinds: ['consumer_credit'],
    });

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['financial_service'], 500);

    expect(rows[0].financial_service_kinds).toBe(JSON.stringify(['consumer_credit']));
    expect(result.financial_service[0]).toEqual(expect.objectContaining({ financialServiceKinds: ['consumer_credit'] }));
  });

  it('retains canonical brands for offline matching and derives one from a legacy exact-name row', () => {
    upsertPlace({ poiType: 'store', name: 'Zara', lat: 0.0004, lng: 0, source: { osm: 'node/store' }, brand: 'Zara' });
    upsertPlace({ poiType: 'store', name: 'Fnac', lat: 0.0005, lng: 0, source: { osm: 'node/fnac' } });

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['store'], 500);

    expect(rows.find(row => row.name === 'Zara')?.brand).toBe('Zara');
    expect(result.store.map(place => place.brand)).toEqual(['Zara', 'Fnac']);
  });

  it('keeps a live floor through insert, merge and read, and never clears it (KAN-382)', () => {
    upsertPlace({ poiType: 'store', name: 'Zara', lat: 0.0004, lng: 0, source: { overture: 'ov-zara' }, floor: '1' });
    upsertPlace({ poiType: 'store', name: 'Fnac', lat: 0.0005, lng: 0, source: { overture: 'ov-fnac' } });
    // A later sighting without a floor merges into the same row and must not erase it.
    upsertPlace({ poiType: 'store', name: 'Zara', lat: 0.0004, lng: 0, source: { overture: 'ov-zara' } });

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['store'], 500);

    expect(rows.filter(row => row.name === 'Zara')).toHaveLength(1);
    expect(result.store.map(place => [place.name, place.floor])).toEqual([['Zara', '1'], ['Fnac', null]]);
    const zaraId = rows.find(row => row.name === 'Zara')!.id;
    expect(getHabitatPlaceById(zaraId)?.floor).toBe('1');
  });

  it('drops stale cached subtype keys at the read boundary', () => {
    upsertPlace({ poiType: 'restaurant', name: 'Yakuza by Olivier', lat: 0.0003, lng: 0, source: { osm: 'node/restaurant' } });
    rows[0].restaurant_food_type = 'not_real';

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['restaurant'], 500);

    expect(result.restaurant[0].restaurantFoodType).toBeUndefined();
  });

  it('fills subtype metadata when a later sighting merges into an old row', () => {
    const id = upsertPlace({ poiType: 'store', name: 'Zara', lat: 0, lng: 0, source: { osm: 'node/old' } });
    rows[0].store_subtype = null; // Simulates a row created before KAN-317.

    const mergedId = upsertPlace({ poiType: 'store', name: 'Zara', lat: 0.0001, lng: 0, source: { google: 'g-zara' } });

    expect(mergedId).toBe(id);
    expect(rows).toHaveLength(1);
    expect(rows[0].store_subtype).toBe('clothing');
  });

  // KAN-282 raised the per-type cap from 5 to 50. mallRoute reads ALL
  // shopping_mall rows in range to size-filter them, so a cap of 5 could
  // return only the nearest few small galleries and never surface the big
  // destination mall further out. Ordinary POI resolution reads [0] and is
  // unaffected either way.
  it('caps results at MAX_RESULTS_PER_TYPE (50) per type', () => {
    for (let i = 0; i < 60; i++) {
      upsertPlace({ poiType: 'atm', name: `ATM ${i}`, lat: i * 0.0001, lng: 0, source: { osm: `node/${i}` } });
    }

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['atm'], 5000);

    expect(result.atm).toHaveLength(50);
  });

  it('uses the default cap when maxResultsPerType is explicitly undefined', () => {
    for (let i = 0; i < 60; i++) {
      upsertPlace({ poiType: 'atm', name: `ATM ${i}`, lat: i * 0.002, lng: 0, source: { osm: `node/${i}` } });
    }

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['atm'], 20_000, { maxResultsPerType: undefined });

    expect(result.atm).toHaveLength(50);
  });

  it('can opt out of the per-type cap for callers that rank beyond distance', () => {
    for (let i = 0; i < 60; i++) {
      upsertPlace({ poiType: 'tourist_attraction', name: `Attraction ${i}`, lat: i * 0.002, lng: 0, source: { osm: `way/${i}` } });
    }

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['tourist_attraction'], 20_000, { maxResultsPerType: null });

    expect(result.tourist_attraction).toHaveLength(60);
    expect(result.tourist_attraction[0].distanceMeters).toBeLessThan(result.tourist_attraction[59].distanceMeters);
  });

  it('preserves explicitly provided integer caps', () => {
    for (let i = 0; i < 10; i++) {
      upsertPlace({ poiType: 'atm', name: `ATM ${i}`, lat: i * 0.0001, lng: 0, source: { osm: `node/${i}` } });
    }

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['atm'], 5000, { maxResultsPerType: 3 });

    expect(result.atm).toHaveLength(3);
  });

  it('rejects negative maxResultsPerType values before querying results', () => {
    expect(() => queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['atm'], 5000, { maxResultsPerType: -1 }))
      .toThrow('maxResultsPerType must be a non-negative integer, null, or undefined');
    expect(mockDb.getAllSync).not.toHaveBeenCalled();
  });

  it('rejects fractional maxResultsPerType values before querying results', () => {
    expect(() => queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['atm'], 5000, { maxResultsPerType: 1.5 }))
      .toThrow('maxResultsPerType must be a non-negative integer, null, or undefined');
    expect(mockDb.getAllSync).not.toHaveBeenCalled();
  });

  it('returns an empty array for a type with no cached rows', () => {
    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['school'], 5000);
    expect(result.school).toEqual([]);
  });

  it('returns an empty result and logs a warning instead of throwing when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    const result = queryHabitatCache(ORIGIN.lat, ORIGIN.lng, ['atm'], 5000);

    expect(result).toEqual({ atm: [] });
    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] queryHabitatCache failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('refreshHabitatCacheIfStale', () => {
  const PREFETCH_RADIUS = 1000;
  const requestsFor = (types: string[]) => types.map(type => ({ key: type, type }));

  it('does nothing when offline (KAN-366 AC4)', async () => {
    mockNetInfoFetch.mockResolvedValue({ isConnected: false });
    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);
    expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  });

  it('downloads through our API first, at the prefetch radius (AC1, AC2)', async () => {
    mockSearchNearbyPlaces.mockResolvedValue(
      nearbyAnswer({ atm: [{ placeId: 'gers-1', name: 'New ATM', lat: 0, lng: 0 }] }, 'cloudflare', 'Lisboa'),
    );

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    expect(mockSearchNearbyPlaces).toHaveBeenCalledWith(
      ORIGIN.lat, ORIGIN.lng, ['atm'], PREFETCH_RADIUS, requestsFor(['atm']),
    );
    expect(rows).toHaveLength(1);
    // KAN-451 — an API row without a source is Overture, never Foursquare.
    expect(rows[0].overture_id).toBe('gers-1');
    expect(rows[0].fsq_place_id).toBeNull();
    // KAN-377 — a proactively downloaded area is nameable offline, not just
    // searchable. This is the pairing that makes that ticket's AC5 real.
    expect(rows[0].area_name).toBe('Lisboa');
  });

  it('writes an OSM-sourced answer under its own identity (AC1 fallback)', async () => {
    mockSearchNearbyPlaces.mockResolvedValue(
      nearbyAnswer({ atm: [{ placeId: 'node/9', name: 'Fallback ATM', lat: 0, lng: 0 }] }, 'osm'),
    );

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    expect(rows[0].osm_id).toBe('node/9');
    expect(rows[0].fsq_place_id).toBeNull();
    expect(rows[0].overture_id).toBeNull();
  });

  it('stores each API row under the namespace the Worker names (KAN-451)', async () => {
    mockSearchNearbyPlaces.mockResolvedValue(
      nearbyAnswer({ atm: [
        { placeId: 'gers-2', sourceKind: 'overture', name: 'Overture ATM', lat: 0, lng: 0 },
        { placeId: 'multibanco:77', sourceKind: 'multibanco', name: 'MB ATM', lat: 0.01, lng: 0 },
        { placeId: '4sq-old', sourceKind: 'legacy', name: 'Legacy ATM', lat: 0.02, lng: 0 },
      ] }, 'cloudflare', 'Lisboa'),
    );

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    const byName = Object.fromEntries(rows.map(r => [r.name, r]));
    expect(byName['Overture ATM']).toMatchObject({ overture_id: 'gers-2', fsq_place_id: null, brush_id: null });
    expect(byName['MB ATM']).toMatchObject({ brush_id: 'multibanco:77', overture_id: null });
    expect(byName['Legacy ATM']).toMatchObject({ fsq_place_id: '4sq-old', overture_id: null });
  });

  it('does not re-fetch a type whose data is still fresh', async () => {
    upsertPlace({ poiType: 'atm', name: 'Existing ATM', lat: 0, lng: 0, source: { osm: 'node/1' } });

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  });

  it('counts rows our API seeded as coverage, not just OSM ones (AC3)', async () => {
    // Before KAN-366 the freshness check required osm_id, so an area stocked
    // entirely by our API looked empty and re-downloaded on every tick.
    upsertPlace({ poiType: 'atm', name: 'Fsq ATM', lat: 0, lng: 0, source: { fsq: 'fsq-2' } });

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  });

  it('counts Overture- and Brush-anchored rows as coverage too (KAN-451)', async () => {
    upsertPlace({ poiType: 'atm', name: 'Overture ATM', lat: 0, lng: 0, source: { overture: 'gers-3' } });
    upsertPlace({ poiType: 'pharmacy', name: 'Manual Pharmacy', lat: 0, lng: 0, source: { brush: 'manual:5' } });

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm', 'pharmacy']);

    expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  });

  it('a live Overture sighting fills overture_id on a row that predates the migration (KAN-451)', () => {
    // Rows written between KAN-438 and KAN-451 hold an Overture id under
    // fsq_place_id. They are not rewritten; the next sighting adds the
    // honest column beside the old one and the row keeps counting as coverage.
    const id = upsertPlace({ poiType: 'atm', name: 'Old Row', lat: 0, lng: 0, source: { fsq: 'gers-9' } });
    upsertPlace({ poiType: 'atm', name: 'Old Row', lat: 0, lng: 0, source: { overture: 'gers-9' } });
    const row = rows.find(r => r.id === id)!;
    expect(row).toMatchObject({ fsq_place_id: 'gers-9', overture_id: 'gers-9' });
  });

  it('judges freshness over the radius it fetches, not a wider one (AC3)', async () => {
    // ~2 km away: inside the old 5 km freshness window, outside the 1 km we
    // actually fill. Treating it as coverage would leave the user's own
    // kilometre permanently empty while the check reported everything fine.
    upsertPlace({ poiType: 'atm', name: 'Far ATM', lat: 0.018, lng: 0, source: { osm: 'node/far' } });
    mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'cloudflare'));

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    expect(mockSearchNearbyPlaces).toHaveBeenCalled();
  });

  it('recognizes fresh data across the antimeridian', async () => {
    upsertPlace({
      poiType: 'atm', name: 'Date Line ATM', lat: 0, lng: -179.999,
      source: { osm: 'node/date-line' },
    });

    await refreshHabitatCacheIfStale(0, 179.9999, ['atm']);

    expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  });

  it('re-fetches a type whose data is older than the 14-day staleness window', async () => {
    upsertPlace({ poiType: 'atm', name: 'Stale ATM', lat: 0, lng: 0, source: { osm: 'node/1' } });
    rows[0].osm_fetched_at = Date.now() - HABITAT_CACHE_STALE_MS - 1000;
    mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    expect(mockSearchNearbyPlaces).toHaveBeenCalledWith(
      ORIGIN.lat, ORIGIN.lng, ['atm'], PREFETCH_RADIUS, requestsFor(['atm']),
    );
  });

  it('does not skip the refresh just because a live Google hit was seeded for the same type', async () => {
    // Seed a Google-only candidate first — per the ToS-compliance fix this
    // never persists a row, so the area still has zero source-backed rows and
    // must still be treated as stale.
    upsertPlace({ poiType: 'atm', name: 'Live Hit', lat: 0, lng: 0, source: { google: 'g-1' } });
    mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    expect(mockSearchNearbyPlaces).toHaveBeenCalledWith(
      ORIGIN.lat, ORIGIN.lng, ['atm'], PREFETCH_RADIUS, requestsFor(['atm']),
    );
  });

  describe('the empty-result cooldown belongs to OSM (AC7)', () => {
    it('an empty answer from our API does not arm it — that empty is what asks the worker to map the place', async () => {
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'cloudflare'));

      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(2); // asked again, not backed off
    });

    it('an empty answer from OSM still arms it', async () => {
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1); // second call backed off
    });
  });

  describe('"Only download on Wi-Fi" (AC5, AC6)', () => {
    afterEach(() => setWifiOnlyDownloads(false)); // module-level: restore the default

    it('runs on a cellular connection by default — the switch is off (AC6)', async () => {
      mockNetInfoFetch.mockResolvedValue({ isConnected: true, type: 'cellular' });
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

      expect(mockSearchNearbyPlaces).toHaveBeenCalled();
    });

    it('does not run on cellular once enabled (AC5)', async () => {
      setWifiOnlyDownloads(true);
      mockNetInfoFetch.mockResolvedValue({ isConnected: true, type: 'cellular' });

      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

      expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
    });

    it('still runs on Wi-Fi when enabled — it defers the download, never cancels it', async () => {
      setWifiOnlyDownloads(true);
      mockNetInfoFetch.mockResolvedValue({ isConnected: true, type: 'wifi' });
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

      expect(mockSearchNearbyPlaces).toHaveBeenCalled();
    });

    it('downloads when the connection type is unknown rather than guessing cellular', async () => {
      // Refusing on a guess would quietly leave the cache empty for someone
      // who never asked for that.
      setWifiOnlyDownloads(true);
      mockNetInfoFetch.mockRejectedValue(new Error('netinfo unavailable'));
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

      expect(mockSearchNearbyPlaces).toHaveBeenCalled();
    });
  });

  it('never fetches a custom type with no OSM mapping — it would never satisfy the freshness check and stay stale forever otherwise', async () => {
    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['my_custom_unmapped_type']);
    expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  });

  it('fetches only the OSM-mappable subset when poiTypes mixes mapped and unmapped types', async () => {
    mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm', 'my_custom_unmapped_type']);

    expect(mockSearchNearbyPlaces).toHaveBeenCalledWith(
      ORIGIN.lat, ORIGIN.lng, ['atm'], PREFETCH_RADIUS, requestsFor(['atm']),
    );
  });

  it('asks for leisure types our API can answer even though OSM cannot (KAN-407)', async () => {
    // historical_landmark and tourist_attraction have no OSM tag mapping, so
    // the old mappable-only filter dropped them before any fetch — 1,865 and
    // 128 rows in D1 that the leisure companion could never see. KAN-366 had
    // already made the prefetch go through our API first; only the filter was
    // still holding them out.
    mockSearchNearbyPlaces.mockResolvedValue(
      nearbyAnswer({ historical_landmark: [], tourist_attraction: [] }, 'cloudflare'),
    );

    await refreshHabitatCacheIfStale(
      ORIGIN.lat, ORIGIN.lng, ['historical_landmark', 'tourist_attraction'],
    );

    expect(mockSearchNearbyPlaces).toHaveBeenCalledWith(
      ORIGIN.lat, ORIGIN.lng,
      ['historical_landmark', 'tourist_attraction'],
      PREFETCH_RADIUS,
      requestsFor(['historical_landmark', 'tourist_attraction']),
    );
  });

  it('still refuses a free-text POI no source can answer for', async () => {
    // The guard the OSM filter used to provide. A custom string matches
    // nothing in either source, so admitting it would mean an empty answer
    // and a retry on every cooldown, forever.
    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['o meu sitio secreto']);

    expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  });

  it.each(['constructor', 'toString', '__proto__', 'valueOf', 'hasOwnProperty'])(
    'refuses inherited Object property %s as a POI type',
    async (inherited) => {
      // These are real free-text strings a user could type, and `key in obj`
      // is true for every one of them on any object literal. The mappable
      // check used `in`, so they passed the guard, got prefetched, matched
      // nothing, and came back for another try on every cooldown.
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, [inherited]);

      expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
    },
  );

  it('skips enforceSizeBudget\'s full-table COUNT(*) when OSM returned zero results for every fetched type', async () => {
    mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    const countCalls = mockDb.getAllSync.mock.calls.filter(([sql]) => String(sql).includes('SELECT COUNT(*)'));
    expect(countCalls).toHaveLength(0);
  });

  it('keeps two shops of one name on two floors apart (KAN-678 review)', async () => {
    const shop = { name: 'OAKBERRY', lat: 0, lng: 0 };
    mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ cafe: [
      { ...shop, placeId: 'node/1', floor: '-1' }, { ...shop, placeId: 'node/2', floor: '1' },
    ] }, 'osm'));
    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['cafe']);
    expect(rows.map(r => r.floor).sort()).toEqual(['-1', '1']);
  });

  it('says whether the area is held: not offline, not empty, not failed (KAN-678)', async () => {
    const ask = () => refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm'], true);
    mockNetInfoFetch.mockResolvedValueOnce({ isConnected: false });
    expect(await ask()).toBe(false);
    mockSearchNearbyPlaces.mockResolvedValueOnce(nearbyAnswer({ atm: [] }, 'cloudflare'));
    expect(await ask()).toBe(false);
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSearchNearbyPlaces.mockRejectedValueOnce(new Error('down'));
    expect(await ask()).toBe(false);
    warnSpy.mockRestore();
    mockSearchNearbyPlaces.mockResolvedValueOnce(nearbyAnswer({ atm: [{ placeId: 'node/1', name: 'ATM', lat: 0, lng: 0 }] }, 'osm'));
    expect(await ask()).toBe(true);
  });

  it('still runs enforceSizeBudget when at least one place was upserted', async () => {
    mockSearchNearbyPlaces.mockResolvedValue(
      nearbyAnswer({ atm: [{ placeId: 'node/1', name: 'New ATM', lat: 0, lng: 0 }] }, 'osm'),
    );

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    // Two counts, one per budget (KAN-282): the ordinary pool and the
    // separate shopping_mall cap.
    const countCalls = mockDb.getAllSync.mock.calls.filter(([sql]) => String(sql).includes('SELECT COUNT(*)'));
    expect(countCalls).toHaveLength(2);
  });

  describe('empty-result retry cooldown', () => {
    it('does not re-fetch a mapped type shortly after it returned zero OSM results', async () => {
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);
      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1);

      mockSearchNearbyPlaces.mockClear();
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);
      expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
    });

    it('retries once the cooldown window has passed', async () => {
      const nowSpy = jest.spyOn(Date, 'now');
      let now = 1_000_000;
      nowSpy.mockImplementation(() => now);

      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);
      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1);

      mockSearchNearbyPlaces.mockClear();
      now += 60 * 60 * 1_000 + 1; // just past the 1-hour cooldown
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);
      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1);

      nowSpy.mockRestore();
    });

    it('throttles independently per area — a different location for the same type still fetches', async () => {
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));
      await refreshHabitatCacheIfStale(0, 0, ['atm']);
      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1);

      mockSearchNearbyPlaces.mockClear();
      await refreshHabitatCacheIfStale(10, 10, ['atm']); // far enough to be a different grid cell
      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1);
    });
  });

  it('returns without throwing when the DB read fails', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    await expect(refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm'])).resolves.toBe(false);

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] refreshHabitatCacheIfStale failed', expect.any(Error));
    warnSpy.mockRestore();
  });

  describe('force (KAN-241 — ContextChip manual "Refresh now")', () => {
    it('re-fetches a type even when its OSM data is still fresh', async () => {
      upsertPlace({ poiType: 'atm', name: 'Fresh ATM', lat: 0, lng: 0, source: { osm: 'node/1' } });
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));

      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm'], true);

      expect(mockSearchNearbyPlaces).toHaveBeenCalledWith(
      ORIGIN.lat, ORIGIN.lng, ['atm'], PREFETCH_RADIUS, requestsFor(['atm']),
    );
    });

    it('re-fetches a type even during its empty-result cooldown window', async () => {
      mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({ atm: [] }, 'osm'));
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);
      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1);

      mockSearchNearbyPlaces.mockClear();
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm'], true);
      expect(mockSearchNearbyPlaces).toHaveBeenCalledTimes(1);
    });

    it('still does nothing when offline, even with force', async () => {
      mockNetInfoFetch.mockResolvedValue({ isConnected: false });
      await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm'], true);
      expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
    });
  });
});

// KAN-282 review — refreshHabitatCacheIfStale treats a POI type as fresh if
// ANY row of it exists in the 5km box, so one cached small gallery would mark
// shopping_mall fresh for the whole area and a genuinely big mall that was
// never cached could stay invisible for the full 14-day staleness window.
// refreshMallsIfDue therefore forces the sweep, on its own cooldown.
describe('refreshMallsIfDue (KAN-282)', () => {
  beforeEach(() => {
    mockNetInfoFetch.mockResolvedValue({ isConnected: true });
    mockSearchOsmPlacesStrict.mockResolvedValue({ shopping_mall: [] });
  });

  it('sweeps even when a fresh shopping_mall row already exists in the area', async () => {
    // A small gallery, cached just now — enough to make the plain staleness
    // check consider the whole type fresh.
    upsertPlace({
      poiType: 'shopping_mall', name: 'Galeria Uruguai',
      lat: 0, lng: 0, source: { osm: 'node/11883971544' }, footprintAreaM2: 0,
    });

    await refreshMallsIfDue(0, 0, 4_500);

    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledWith(0, 0, ['shopping_mall'], 4_500);
  });

  it('caches a footprint-qualified mall beyond the ordinary 1 km prefetch radius', async () => {
    mockSearchOsmPlacesStrict.mockResolvedValue({ shopping_mall: [{
      osmId: 'way/123', name: 'Destination Mall', isGenericName: false,
      lat: 0.02, lng: 0, distanceMeters: 2_224, footprintAreaM2: 30_000,
    }] });

    await refreshMallsIfDue(0, 0, 4_500);

    expect(queryHabitatCache(0, 0, ['shopping_mall'], 4_500).shopping_mall)
      .toEqual(expect.arrayContaining([expect.objectContaining({
        name: 'Destination Mall', footprintAreaM2: 30_000, osmId: 'way/123',
      })]));
    expect(mockSearchNearbyPlaces).not.toHaveBeenCalled();
  });

  it('does not sweep the same area twice inside the cooldown', async () => {
    expect(await refreshMallsIfDue(0, 0, 4_500)).toBe(true);
    expect(await refreshMallsIfDue(0, 0, 4_500)).toBe(true);

    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(1);
  });

  it('still sweeps a different area during another area\'s cooldown', async () => {
    await refreshMallsIfDue(0, 0, 4_500);
    await refreshMallsIfDue(10, 10, 4_500);

    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(2);
  });

  it('answers a call made while the search is running with that search, not with "searched"', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSearchOsmPlacesStrict.mockRejectedValueOnce(new OverpassRateLimitedError('rate limited'));
    const both = [refreshMallsIfDue(0, 0, 4_500), refreshMallsIfDue(0, 0, 4_500)];
    expect(await Promise.all(both)).toEqual([false, false]);
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });

  it('never throws when the underlying refresh fails', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSearchOsmPlacesStrict.mockRejectedValue(new Error('Overpass request failed: 504'));
    await expect(refreshMallsIfDue(0, 0, 4_500)).resolves.toBe(false);
    await refreshMallsIfDue(0, 0, 4_500);
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(6);
    warnSpy.mockRestore();
  });

  it('recovers from a failed mall call during the same sweep', async () => {
    mockSearchOsmPlacesStrict
      .mockRejectedValueOnce(new Error('Overpass request failed: 504'))
      .mockRejectedValueOnce(new Error('Overpass request failed: 504'))
      .mockResolvedValueOnce({ shopping_mall: [{
        osmId: 'way/123', name: 'Destination Mall', isGenericName: false,
        lat: 0.02, lng: 0, distanceMeters: 2_224, footprintAreaM2: 30_000,
      }] });

    await refreshMallsIfDue(0, 0, 4_500);

    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(3);
    expect(queryHabitatCache(0, 0, ['shopping_mall'], 4_500).shopping_mall)
      .toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Destination Mall' })]));
  });

  it('does not retry a successful empty result', async () => {
    await refreshMallsIfDue(0, 0, 4_500);
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(1);
  });

  it('does not retry a rate limit or invalid request', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSearchOsmPlacesStrict.mockRejectedValueOnce(new OverpassRateLimitedError('rate limited'));
    await refreshMallsIfDue(0, 0, 4_500);
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(1);

    mockSearchOsmPlacesStrict.mockRejectedValueOnce(new OverpassHttpError(400));
    await refreshMallsIfDue(10, 10, 4_500);
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(2);
    warnSpy.mockRestore();
  });

  it('retries HTTP 408 but not a 400 with misleading message text', async () => {
    mockSearchOsmPlacesStrict
      .mockRejectedValueOnce(new OverpassHttpError(408))
      .mockResolvedValueOnce({ shopping_mall: [] });
    await refreshMallsIfDue(0, 0, 4_500);
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(2);

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const badRequest = new OverpassHttpError(400);
    badRequest.message = 'Overpass request failed: 504';
    mockSearchOsmPlacesStrict.mockRejectedValueOnce(badRequest);
    await refreshMallsIfDue(10, 10, 4_500);
    expect(mockSearchOsmPlacesStrict).toHaveBeenCalledTimes(3);
    warnSpy.mockRestore();
  });
});

describe('enforceSizeBudget', () => {
  it('evicts the oldest (by last_matched_at) rows beyond MAX_CACHED_PLACES', () => {
    for (let i = 0; i < MAX_CACHED_PLACES + 5; i++) {
      const id = upsertPlace({ poiType: 'atm', name: `ATM ${i}`, lat: i * 0.01, lng: 0, source: { osm: `node/${i}` } });
      const row = rows.find(r => r.id === id);
      if (row) { row.last_matched_at = i; } // ascending — first inserted is oldest
    }

    enforceSizeBudget();

    expect(rows).toHaveLength(MAX_CACHED_PLACES);
    // The 5 oldest (lowest last_matched_at, i.e. i=0..4) should be gone.
    expect(rows.some(r => r.name === 'ATM 0')).toBe(false);
    expect(rows.some(r => r.name === `ATM ${MAX_CACHED_PLACES + 4}`)).toBe(true);
  });

  // KAN-678 — Settings promises help around home with no signal.
  it('never evicts a place around home, and does not count it', () => {
    setHomeLocation({ address: 'Home', lat: -1, lng: 0 });
    const place = { poiType: 'atm', lng: 0 };
    const homeId = upsertPlace({ ...place, name: 'Home ATM', lat: -1.005, source: { osm: 'node/home' } });
    const awayId = upsertPlace({ ...place, name: 'Away ATM', lat: -1.05, source: { osm: 'node/away' } });
    rows.forEach(r => { r.last_matched_at = -1; }); // older than every other row
    for (let i = 0; i < MAX_CACHED_PLACES; i++) {
      upsertPlace({ ...place, name: `ATM ${i}`, lat: i * 0.01, source: { osm: `node/${i}` } });
    }

    enforceSizeBudget();

    expect(rows.some(r => r.id === homeId)).toBe(true);
    expect(rows.some(r => r.id === awayId)).toBe(false);
    expect(rows).toHaveLength(MAX_CACHED_PLACES + 1);
  });

  it('drops nothing until it knows whether there is a home (KAN-678)', () => {
    __resetHomeLocation();
    for (let i = 0; i < MAX_CACHED_PLACES + 1; i++) {
      upsertPlace({ poiType: 'atm', name: `ATM ${i}`, lat: i * 0.01, lng: 0, source: { osm: `node/${i}` } });
    }
    enforceSizeBudget();
    expect(rows).toHaveLength(MAX_CACHED_PLACES + 1);
  });

  it('does nothing when under the cap', () => {
    upsertPlace({ poiType: 'atm', name: 'Only ATM', lat: 0, lng: 0, source: { osm: 'node/1' } });
    enforceSizeBudget();
    expect(rows).toHaveLength(1);
  });

  it('does not throw when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(() => enforceSizeBudget()).not.toThrow();

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] enforceSizeBudget failed', expect.any(Error));
    warnSpy.mockRestore();
  });

  // KAN-282 regression: proximity's live searches bump last_matched_at for
  // ordinary task POI types but NEVER for shopping_mall, so mall rows always
  // sort oldest and were the first evicted every time the pool crossed the
  // cap — the mall card worked once, then silently lost all its data.
  it('never evicts a shopping_mall row, however stale its last_matched_at (KAN-282)', () => {
    const mallId = upsertPlace({
      poiType: 'shopping_mall', name: 'Centro Comercial Colombo',
      lat: 0, lng: 0, source: { osm: 'way/42645796' }, footprintAreaM2: 116_791,
    });
    const mallRow = rows.find(r => r.id === mallId);
    if (mallRow) { mallRow.last_matched_at = -1; } // older than every other row

    for (let i = 0; i < MAX_CACHED_PLACES + 5; i++) {
      const id = upsertPlace({ poiType: 'atm', name: `ATM ${i}`, lat: (i + 1) * 0.01, lng: 0, source: { osm: `node/${i}` } });
      const row = rows.find(r => r.id === id);
      if (row) { row.last_matched_at = i; }
    }

    enforceSizeBudget();

    expect(rows.some(r => r.id === mallId)).toBe(true);
    // ...and the mall didn't consume budget either: the ordinary pool is
    // trimmed to exactly the cap, rather than the cap minus the mall.
    expect(rows.filter(r => r.poi_type === 'atm')).toHaveLength(MAX_CACHED_PLACES);
  });

  // KAN-282 review — "exempt from LRU" must not mean "unbounded": mall rows
  // get their own cap, trimmed by osm_fetched_at (oldest DATA first), since
  // last_matched_at is meaningless for a type nothing ever re-matches.
  it('trims shopping_mall rows beyond MAX_CACHED_MALLS, oldest-fetched first', () => {
    for (let i = 0; i < MAX_CACHED_MALLS + 3; i++) {
      const id = upsertPlace({
        poiType: 'shopping_mall', name: `Mall ${i}`,
        lat: (i + 1) * 0.01, lng: 0, source: { osm: `way/${i}` }, footprintAreaM2: 30_000,
      });
      const row = rows.find(r => r.id === id);
      if (row) { row.osm_fetched_at = i; } // ascending — Mall 0 has the oldest data
    }

    enforceSizeBudget();

    expect(rows.filter(r => r.poi_type === 'shopping_mall')).toHaveLength(MAX_CACHED_MALLS);
    expect(rows.some(r => r.name === 'Mall 0')).toBe(false);
    expect(rows.some(r => r.name === `Mall ${MAX_CACHED_MALLS + 2}`)).toBe(true);
  });

  it('leaves malls alone while under their own cap, even when the ordinary pool overflows', () => {
    upsertPlace({
      poiType: 'shopping_mall', name: 'Colombo', lat: 0, lng: 0,
      source: { osm: 'way/42645796' }, footprintAreaM2: 116_791,
    });
    for (let i = 0; i < MAX_CACHED_PLACES + 5; i++) {
      upsertPlace({ poiType: 'atm', name: `ATM ${i}`, lat: (i + 1) * 0.01, lng: 0, source: { osm: `node/${i}` } });
    }

    enforceSizeBudget();

    expect(rows.some(r => r.name === 'Colombo')).toBe(true);
    expect(rows.filter(r => r.poi_type === 'atm')).toHaveLength(MAX_CACHED_PLACES);
  });

  it('never evicts a trip-tagged row (KAN-234) — only counts/evicts within the cache_area_id IS NULL pool', () => {
    const tripId = upsertTripPlace({
      poiType: 'atm', name: 'Trip ATM', lat: 0, lng: 0, source: { osm: 'node/trip' },
      cacheAreaId: 'trip-1', expiresAt: Date.now() + 1_000_000,
    });

    for (let i = 0; i < MAX_CACHED_PLACES + 5; i++) {
      const id = upsertPlace({ poiType: 'atm', name: `ATM ${i}`, lat: (i + 1) * 0.01, lng: 0, source: { osm: `node/${i}` } });
      const row = rows.find(r => r.id === id);
      if (row) { row.last_matched_at = i; } // ascending — first inserted is oldest, would normally be evicted first
    }

    enforceSizeBudget();

    expect(rows).toHaveLength(MAX_CACHED_PLACES + 1); // the cap only applies to the untagged pool
    expect(rows.some(r => r.id === tripId)).toBe(true);
  });
});

describe('upsertTripPlace / trip areas (KAN-234)', () => {
  it('inserts a new row tagged with cacheAreaId and expiresAt', () => {
    const expiresAt = Date.now() + 1_000_000;
    const id = upsertTripPlace({
      poiType: 'atm', name: 'Trip ATM', lat: 0, lng: 0, source: { osm: 'node/1' },
      cacheAreaId: 'trip-1', expiresAt,
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(id);
    expect(rows[0].cache_area_id).toBe('trip-1');
    expect(rows[0].expires_at).toBe(expiresAt);
  });

  it('tags an existing untagged (ordinary habitat) row when a trip download rediscovers it', () => {
    const habitatId = upsertPlace({ poiType: 'atm', name: 'Corner ATM', lat: 0, lng: 0, source: { osm: 'node/1' } });
    expect(rows[0].cache_area_id).toBeNull();

    const expiresAt = Date.now() + 1_000_000;
    const tripId = upsertTripPlace({
      poiType: 'atm', name: 'Corner ATM', lat: 0.0001, lng: 0, source: { osm: 'node/1' },
      cacheAreaId: 'trip-1', expiresAt,
    });

    expect(tripId).toBe(habitatId);
    expect(rows[0].cache_area_id).toBe('trip-1');
    expect(rows[0].expires_at).toBe(expiresAt);
  });

  it('never overwrites an already trip-tagged row\'s cacheAreaId (first trip wins), but extends expiresAt to the max of old/new', () => {
    const firstExpiry = Date.now() + 1_000_000;
    const id = upsertTripPlace({
      poiType: 'atm', name: 'Shared ATM', lat: 0, lng: 0, source: { osm: 'node/1' },
      cacheAreaId: 'trip-1', expiresAt: firstExpiry,
    });

    const laterExpiry = firstExpiry + 5_000_000;
    upsertTripPlace({
      poiType: 'atm', name: 'Shared ATM', lat: 0.0001, lng: 0, source: { osm: 'node/1' },
      cacheAreaId: 'trip-2', expiresAt: laterExpiry,
    });

    expect(rows.find(r => r.id === id)?.cache_area_id).toBe('trip-1'); // unchanged — first trip wins
    expect(rows.find(r => r.id === id)?.expires_at).toBe(laterExpiry); // extended
  });

  it('a plain upsertPlace call never touches an existing trip row\'s cacheAreaId/expiresAt', () => {
    const expiresAt = Date.now() + 1_000_000;
    const id = upsertTripPlace({
      poiType: 'atm', name: 'Trip ATM', lat: 0, lng: 0, source: { osm: 'node/1' },
      cacheAreaId: 'trip-1', expiresAt,
    });

    upsertPlace({ poiType: 'atm', name: 'Trip ATM', lat: 0.0001, lng: 0, source: { google: 'g-1' } });

    expect(rows.find(r => r.id === id)?.cache_area_id).toBe('trip-1');
    expect(rows.find(r => r.id === id)?.expires_at).toBe(expiresAt);
  });

  it('returns a fresh id and logs a warning instead of throwing when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    const id = upsertTripPlace({
      poiType: 'atm', name: 'Trip ATM', lat: 0, lng: 0, source: { osm: 'node/1' },
      cacheAreaId: 'trip-1', expiresAt: Date.now(),
    });

    expect(id).toMatch(/^hp_/);
    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] upsertPlace failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('deleteTripAreaPlaces', () => {
  it('deletes only rows tagged with the given cacheAreaId', () => {
    upsertTripPlace({ poiType: 'atm', name: 'A', lat: 0, lng: 0, source: { osm: 'node/1' }, cacheAreaId: 'trip-1', expiresAt: Date.now() });
    upsertTripPlace({ poiType: 'cafe', name: 'B', lat: 10, lng: 10, source: { osm: 'node/2' }, cacheAreaId: 'trip-2', expiresAt: Date.now() });
    upsertPlace({ poiType: 'bank', name: 'C', lat: 20, lng: 20, source: { osm: 'node/3' } }); // ordinary habitat row

    deleteTripAreaPlaces('trip-1');

    expect(rows).toHaveLength(2);
    expect(rows.some(r => r.cache_area_id === 'trip-1')).toBe(false);
    expect(rows.some(r => r.cache_area_id === 'trip-2')).toBe(true);
    expect(rows.some(r => r.cache_area_id == null)).toBe(true);
  });

  it('does not throw when the DB call fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.runSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(() => deleteTripAreaPlaces('trip-1')).not.toThrow();

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] deleteTripAreaPlaces failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('writeTripAreaPlaces (KAN-234 review fix — atomic delete+reinsert)', () => {
  it('replaces existing rows for cacheAreaId with the new places, in one transaction', () => {
    upsertTripPlace({ poiType: 'atm', name: 'Old ATM', lat: 0, lng: 0, source: { osm: 'node/old' }, cacheAreaId: 'trip-1', expiresAt: 1 });

    const written = writeTripAreaPlaces('trip-1', 2_000, [
      { poiType: 'cafe', name: 'New Cafe', lat: 1, lng: 1, source: { osm: 'node/new1' } },
      { poiType: 'bank', name: 'New Bank', lat: 2, lng: 2, source: { osm: 'node/new2' } },
    ]);

    expect(written).toBe(2);
    expect(rows).toHaveLength(2);
    expect(rows.every(r => r.cache_area_id === 'trip-1' && r.expires_at === 2_000)).toBe(true);
    expect(rows.some(r => r.name === 'Old ATM')).toBe(false);
  });

  it('rolls back the delete when an insert fails partway — the previous cache is left intact, not half-deleted', () => {
    upsertTripPlace({ poiType: 'atm', name: 'Old ATM', lat: 0, lng: 0, source: { osm: 'node/old' }, cacheAreaId: 'trip-1', expiresAt: 1 });

    // Wrap the real dispatcher so the 2nd INSERT within the transaction throws.
    const realRunSync = mockDb.runSync.getMockImplementation()!;
    let insertCount = 0;
    mockDb.runSync.mockImplementation((sql: string, params: unknown[] = []) => {
      const s = sql.replace(/\s+/g, ' ').trim();
      if (s.startsWith('INSERT INTO habitat_places')) {
        insertCount += 1;
        if (insertCount === 2) { throw new Error('disk full'); }
      }
      return realRunSync(sql, params);
    });

    expect(() => writeTripAreaPlaces('trip-1', 2_000, [
      { poiType: 'cafe', name: 'New Cafe', lat: 1, lng: 1, source: { osm: 'node/new1' } },
      { poiType: 'bank', name: 'New Bank', lat: 2, lng: 2, source: { osm: 'node/new2' } },
    ])).toThrow('disk full');

    // Rollback restored the original row — the delete never actually "stuck".
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Old ATM');
  });

  it('propagates the underlying error instead of swallowing it', () => {
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(() => writeTripAreaPlaces('trip-1', 2_000, [
      { poiType: 'cafe', name: 'New Cafe', lat: 1, lng: 1, source: { osm: 'node/new1' } },
    ])).toThrow('disk full');
  });
});

describe('setAreaExpiry when the write fails (KAN-587)', () => {
  it('says so, so the trip is not saved with dates its places lack', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.runSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(setAreaExpiry('trip-1', 5_000)).toBe(false);
    warn.mockRestore();
  });
});

describe('deleteExpiredTripPlaces', () => {
  it('deletes only rows whose expiresAt has passed', () => {
    const expiredId = upsertTripPlace({ poiType: 'atm', name: 'Expired', lat: 0, lng: 0, source: { osm: 'node/1' }, cacheAreaId: 'trip-1', expiresAt: Date.now() - 1_000 });
    const activeId = upsertTripPlace({ poiType: 'cafe', name: 'Active', lat: 10, lng: 10, source: { osm: 'node/2' }, cacheAreaId: 'trip-2', expiresAt: Date.now() + 1_000_000 });
    const habitatId = upsertPlace({ poiType: 'bank', name: 'Habitat', lat: 20, lng: 20, source: { osm: 'node/3' } }); // expires_at NULL

    deleteExpiredTripPlaces();

    expect(rows.some(r => r.id === expiredId)).toBe(false);
    expect(rows.some(r => r.id === activeId)).toBe(true);
    expect(rows.some(r => r.id === habitatId)).toBe(true);
  });

  it('does not throw when the DB call fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.runSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(() => deleteExpiredTripPlaces()).not.toThrow();

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] deleteExpiredTripPlaces failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('estimateHabitatAreaSizeBytes', () => {
  it('returns 0 for an empty cache', () => {
    expect(estimateHabitatAreaSizeBytes()).toBe(0);
  });

  it('scales with the number of untagged (ordinary habitat) rows', () => {
    upsertPlace({ poiType: 'atm', name: 'A', lat: 0, lng: 0, source: { osm: 'node/1' } });
    upsertPlace({ poiType: 'cafe', name: 'B', lat: 10, lng: 10, source: { osm: 'node/2' } });

    expect(estimateHabitatAreaSizeBytes()).toBe(2 * HABITAT_BYTES_PER_ROW);
  });

  it('excludes trip-tagged rows', () => {
    upsertPlace({ poiType: 'atm', name: 'A', lat: 0, lng: 0, source: { osm: 'node/1' } });
    upsertTripPlace({ poiType: 'cafe', name: 'B', lat: 10, lng: 10, source: { osm: 'node/2' }, cacheAreaId: 'trip-1', expiresAt: Date.now() });

    expect(estimateHabitatAreaSizeBytes()).toBe(1 * HABITAT_BYTES_PER_ROW);
  });

  it('returns 0 and logs a warning instead of throwing when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(estimateHabitatAreaSizeBytes()).toBe(0);

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] estimateHabitatAreaSizeBytes failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('hasCachedPlaces (KAN-236)', () => {
  it('returns false when the cache is empty', () => {
    expect(hasCachedPlaces()).toBe(false);
  });

  it('returns true when the cache has at least one row, anywhere', () => {
    upsertPlace({ poiType: 'atm', name: 'Some ATM', lat: 40, lng: -70, source: { osm: 'node/1' } });
    expect(hasCachedPlaces()).toBe(true);
  });

  it('returns false and logs a warning instead of throwing when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(hasCachedPlaces()).toBe(false);

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] hasCachedPlaces failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('area names of the cache (KAN-569)', () => {
  const seedRow = (id: string, extra: Partial<MockHabitatRow>): MockHabitatRow => {
    const row = {
      id, poi_type: 'cafe', name: id, is_generic_name: 0, lat: 0, lng: 0,
      google_place_id: null, osm_id: null, fsq_place_id: null, overture_id: null, brush_id: null,
      osm_fetched_at: 5_000, last_matched_at: 5_000, cache_area_id: null, expires_at: null,
      footprint_area_m2: null, website: null, restaurant_food_type: null, store_subtype: null,
      financial_service_kinds: null, brand: null, area_name: null, floor: null,
      name_local: null, name_local_lang: null, names_json: null, country_code: null,
      ...extra,
    } as MockHabitatRow;
    rows.push(row);
    return row;
  };

  it('clears the old city names once, keeps the places, marks ordinary rows stale, and advances the version', () => {
    mockUserVersion = 0;
    const ordinary = seedRow('ordinary', { area_name: 'Lisboa' });
    const trip = seedRow('trip', { area_name: 'Lisboa', cache_area_id: 'trip-1', expires_at: 9_999 });
    const unnamed = seedRow('unnamed', {});

    upsertPlace({ poiType: 'cafe', name: 'Trigger', lat: 10, lng: 10, source: { osm: 'node/9' } });

    expect(rows).toHaveLength(4);                                 // nothing deleted
    expect(ordinary.area_name).toBeNull();
    expect(ordinary.osm_fetched_at).toBe(0);                      // refetched on the next refresh
    expect(trip.area_name).toBeNull();
    expect(trip.osm_fetched_at).toBe(5_000);                      // a trip row keeps its own expiry
    expect(unnamed.osm_fetched_at).toBe(5_000);                   // never named: nothing to redo
    expect(mockUserVersion).toBe(1);
  });

  it('keeps a name written after the clear when the cache is opened again', () => {
    mockUserVersion = 0;
    seedRow('old', { area_name: 'Lisboa' });
    upsertPlace({ poiType: 'cafe', name: 'Trigger', lat: 10, lng: 10, source: { osm: 'node/9' } });
    expect(mockUserVersion).toBe(1);

    upsertPlace({ poiType: 'cafe', name: 'Belém Café', lat: 20, lng: 20, source: { overture: 'gers-9' }, areaName: 'Belém' });
    __resetHabitatDbForTests();                                   // the app is opened again
    upsertPlace({ poiType: 'cafe', name: 'Another', lat: 30, lng: 30, source: { osm: 'node/10' } });

    expect(rows.find(r => r.name === 'Belém Café')?.area_name).toBe('Belém');
    expect(mockUserVersion).toBe(1);
  });

  it('tells a subscriber once after a burst of writes, and stops after it unsubscribes', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeHabitatWrites(listener);

    upsertPlace({ poiType: 'cafe', name: 'One', lat: 0, lng: 0, source: { osm: 'node/1' } });
    upsertPlace({ poiType: 'cafe', name: 'Two', lat: 0.1, lng: 0.1, source: { osm: 'node/2' } });
    expect(listener).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    upsertPlace({ poiType: 'cafe', name: 'Three', lat: 0.2, lng: 0.2, source: { osm: 'node/3' } });
    await Promise.resolve();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("a downloaded place keeps its own area, and falls back to the search's city only where it has none", async () => {
    mockSearchNearbyPlaces.mockResolvedValue(nearbyAnswer({
      atm: [
        { placeId: 'gers-belem', name: 'ATM Belém', lat: 0, lng: 0, areaName: 'Belém' },
        { placeId: 'gers-none', name: 'ATM Elsewhere', lat: 0.5, lng: 0.5 },
      ],
    }, 'cloudflare', 'Lisboa'));

    await refreshHabitatCacheIfStale(ORIGIN.lat, ORIGIN.lng, ['atm']);

    expect(rows.find(r => r.overture_id === 'gers-belem')?.area_name).toBe('Belém');
    expect(rows.find(r => r.overture_id === 'gers-none')?.area_name).toBe('Lisboa');
  });
});

describe('getCachedAreaName (KAN-377)', () => {
  const LISBON = { lat: 38.7223, lng: -9.1393 };

  it('names a row that was first seeded from OSM and later matched by our API', () => {
    // The common shape once the prefetch runs (KAN-366 rewires it to our API,
    // but today it seeds from OSM): the row exists before any settlement name
    // does, so the name has to arrive through the merge, not the insert.
    upsertPlace({
      poiType: 'cafe', name: 'Corner Cafe', lat: LISBON.lat, lng: LISBON.lng,
      source: { osm: 'node/7' },
    });
    expect(getCachedAreaName(LISBON.lat, LISBON.lng, 400)).toBeNull();

    upsertPlace({
      poiType: 'cafe', name: 'Corner Cafe', lat: LISBON.lat, lng: LISBON.lng,
      source: { fsq: 'fsq-7' }, areaName: 'Lisboa',
    });
    expect(getCachedAreaName(LISBON.lat, LISBON.lng, 400)).toBe('Lisboa');
  });

  it('never clears a stored name when a later sighting carries none', () => {
    upsertPlace({
      poiType: 'cafe', name: 'Corner Cafe', lat: LISBON.lat, lng: LISBON.lng,
      source: { fsq: 'fsq-8' }, areaName: 'Lisboa',
    });
    upsertPlace({
      poiType: 'cafe', name: 'Corner Cafe', lat: LISBON.lat, lng: LISBON.lng,
      source: { osm: 'node/8' },
    });
    expect(getCachedAreaName(LISBON.lat, LISBON.lng, 400)).toBe('Lisboa');
  });

  it('returns null when nothing nearby carries a name', () => {
    upsertPlace({ poiType: 'atm', name: 'Bank ATM', lat: LISBON.lat, lng: LISBON.lng, source: { osm: 'node/1' } });
    expect(getCachedAreaName(LISBON.lat, LISBON.lng, 400)).toBeNull();
  });

  it('returns the settlement stored with a nearby place', () => {
    upsertPlace({
      poiType: 'cafe', name: 'Corner Cafe', lat: LISBON.lat, lng: LISBON.lng,
      source: { fsq: 'fsq-1' }, areaName: 'Lisboa',
    });
    expect(getCachedAreaName(LISBON.lat, LISBON.lng, 400)).toBe('Lisboa');
  });

  it('prefers the nearest naming row', () => {
    upsertPlace({
      poiType: 'cafe', name: 'Far Cafe', lat: LISBON.lat + 0.002, lng: LISBON.lng,
      source: { fsq: 'fsq-far' }, areaName: 'Farther Parish',
    });
    upsertPlace({
      poiType: 'atm', name: 'Near ATM', lat: LISBON.lat, lng: LISBON.lng,
      source: { fsq: 'fsq-near' }, areaName: 'Nearer Parish',
    });
    expect(getCachedAreaName(LISBON.lat, LISBON.lng, 400)).toBe('Nearer Parish');
  });

  it('ignores names stored outside the radius', () => {
    upsertPlace({
      poiType: 'cafe', name: 'Distant Cafe', lat: LISBON.lat + 0.02, lng: LISBON.lng,
      source: { fsq: 'fsq-2' }, areaName: 'Somewhere Else',
    });
    expect(getCachedAreaName(LISBON.lat, LISBON.lng, 400)).toBeNull();
  });
});

describe('hasCachedPlacesNear (KAN-316)', () => {
  const LISBON = { lat: 38.7223, lng: -9.1393 };
  const TOKYO  = { lat: 35.6762, lng: 139.6503 };

  it('returns false when the cache is empty', () => {
    expect(hasCachedPlacesNear(LISBON.lat, LISBON.lng, 400)).toBe(false);
  });

  it('true when a place of any type sits within the radius — type-blind', () => {
    upsertPlace({ poiType: 'atm', name: 'Bank ATM', lat: LISBON.lat, lng: LISBON.lng, source: { osm: 'node/1' } });
    expect(hasCachedPlacesNear(LISBON.lat, LISBON.lng, 400)).toBe(true);
  });

  it('finds cached places across the antimeridian', () => {
    upsertPlace({
      poiType: 'cafe', name: 'Date Line Cafe', lat: 0, lng: -179.99,
      source: { osm: 'node/date-line' },
    });

    expect(hasCachedPlacesNear(0, 179.999, 2_000)).toBe(true);
  });

  it('false for a cache seeded somewhere else entirely — the Lisbon/Tokyo case', () => {
    upsertPlace({ poiType: 'atm', name: 'Bank ATM', lat: LISBON.lat, lng: LISBON.lng, source: { osm: 'node/1' } });
    expect(hasCachedPlaces()).toBe(true);                              // seeded
    expect(hasCachedPlacesNear(TOKYO.lat, TOKYO.lng, 400)).toBe(false); // but not here
  });

  it('excludes a place inside the bounding box but outside the circle', () => {
    // ~0.0035° of latitude ≈ 390 m north; the same offset applied on both axes
    // lands inside the square and outside the 400 m circle (~550 m away).
    upsertPlace({
      poiType: 'cafe', name: 'Corner Cafe',
      lat: LISBON.lat + 0.0035, lng: LISBON.lng + 0.0045,
      source: { osm: 'node/2' },
    });
    expect(hasCachedPlacesNear(LISBON.lat, LISBON.lng, 400)).toBe(false);
    expect(hasCachedPlacesNear(LISBON.lat, LISBON.lng, 700)).toBe(true);
  });

  it('returns false and logs a warning instead of throwing when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(hasCachedPlacesNear(LISBON.lat, LISBON.lng, 400)).toBe(false);

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] hasCachedPlacesNear failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});

describe('getMostRecentHabitatUpdateAt (KAN-241)', () => {
  it('returns null for an empty cache', () => {
    expect(getMostRecentHabitatUpdateAt()).toBeNull();
  });

  it('returns the most recent last_matched_at among untagged rows', () => {
    const dateSpy = jest.spyOn(Date, 'now');
    dateSpy.mockReturnValue(1_000);
    upsertPlace({ poiType: 'atm', name: 'A', lat: 0, lng: 0, source: { osm: 'node/1' } });
    dateSpy.mockReturnValue(2_000);
    upsertPlace({ poiType: 'cafe', name: 'B', lat: 10, lng: 10, source: { osm: 'node/2' } });

    expect(getMostRecentHabitatUpdateAt()).toBe(2_000);
    dateSpy.mockRestore();
  });

  it('excludes trip-tagged rows even when they are more recent than any untagged row', () => {
    const dateSpy = jest.spyOn(Date, 'now');
    dateSpy.mockReturnValue(1_000);
    upsertPlace({ poiType: 'atm', name: 'A', lat: 0, lng: 0, source: { osm: 'node/1' } });

    dateSpy.mockReturnValue(9_999_999); // far more recent, but trip-tagged
    upsertTripPlace({ poiType: 'cafe', name: 'B', lat: 10, lng: 10, source: { osm: 'node/2' }, cacheAreaId: 'trip-1', expiresAt: 9_999_999 });

    expect(getMostRecentHabitatUpdateAt()).toBe(1_000);
    dateSpy.mockRestore();
  });

  it('returns null and logs a warning instead of throwing when the DB read fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDb.getAllSync.mockImplementationOnce(() => { throw new Error('disk full'); });

    expect(getMostRecentHabitatUpdateAt()).toBeNull();

    expect(warnSpy).toHaveBeenCalledWith('[habitatCache] getMostRecentHabitatUpdateAt failed', expect.any(Error));
    warnSpy.mockRestore();
  });
});
