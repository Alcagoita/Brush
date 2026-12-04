-- KAN-568. The smallest named area a place sits in ("Belém", "Gràcia"), stored
-- with the place so "where is X" is a lookup, not a computation.
--
-- Nullable and additive: existing rows are untouched and nearby reads exactly
-- what it read before. The columns fill from `extraction/assign_areas.py`,
-- Lisbon first. The indexes are 0125 and are applied AFTER the backfill, so the
-- backfill does not pay to maintain them row by row.
--
-- Apply with `wrangler d1 execute brush-poi-registry --remote --file=...`
-- (the migration tracker is not in use; see cloudflare/CLAUDE.md).
ALTER TABLE overture_poi ADD COLUMN area_id TEXT;
ALTER TABLE curated_poi ADD COLUMN area_id TEXT;
ALTER TABLE multibanco_poi ADD COLUMN area_id TEXT;

-- One row per area. `area_id` is the Overture division id, stable across
-- releases. `level` says which kind of division the name came from, so a
-- coarse name (a county where nothing smaller exists) stays recognisable as one.
-- `name` is the area's own-language name (names.primary), shortened by
-- `assign_areas.area_display_name`.
CREATE TABLE IF NOT EXISTS area (
  area_id      TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  level        TEXT NOT NULL CHECK (level IN ('macrohood', 'neighborhood', 'locality', 'county')),
  lat          REAL NOT NULL,
  lng          REAL NOT NULL,
  country_code TEXT NOT NULL,
  source_release TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_area_country_geo ON area (country_code, lat, lng);

-- Which area a ~1.2 km x 0.6 km geohash-6 cell belongs to, by its centre. A
-- place added one at a time (a curated submission) takes its area from here;
-- bulk rows are assigned exactly, by polygon, and never read this.
CREATE TABLE IF NOT EXISTS area_cell (
  cell    TEXT PRIMARY KEY,
  area_id TEXT NOT NULL REFERENCES area(area_id)
) WITHOUT ROWID;
