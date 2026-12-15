-- KAN-609. The steps a town build has finished, and the shopping centre
-- outlines its OpenStreetMap request found. A finished step is never run
-- again, so a build that stopped picks up at the step it stopped at.
CREATE TABLE IF NOT EXISTS place_step (
  place_id    TEXT NOT NULL,
  step        TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  note        TEXT,
  PRIMARY KEY (place_id, step)
);

-- Read by the admin places page only (owner, 2026-12-15). The app's centre
-- list stays the file.
CREATE TABLE IF NOT EXISTS town_venue (
  venue_id   TEXT PRIMARY KEY,   -- osm-way-123 / osm-relation-123
  place_id   TEXT NOT NULL,
  name       TEXT NOT NULL,
  osm        TEXT NOT NULL,      -- way/123
  lat        REAL NOT NULL,
  lng        REAL NOT NULL,
  rings_json TEXT NOT NULL
);

-- The whole country's Overture places, or one state's for a large country,
-- brought in after its first town. One row per area, so it happens once.
CREATE TABLE IF NOT EXISTS area_import (
  scope_key    TEXT PRIMARY KEY,   -- 'ES', or 'US-NY'
  country_code TEXT NOT NULL,
  region       TEXT,               -- NULL for a whole country
  place_id     TEXT NOT NULL,      -- the town that started it
  status       TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'stopped')),
  r2_key       TEXT,               -- the downloaded places; deleted when done
  chunks       INTEGER,
  chunks_done  INTEGER NOT NULL DEFAULT 0,
  places       INTEGER,
  attempts     INTEGER NOT NULL DEFAULT 0,
  min_lat      REAL,
  max_lat      REAL,
  min_lng      REAL,
  max_lng      REAL,
  note         TEXT,
  updated_at   TEXT NOT NULL
);

-- The town's ISO 3166-2 region, from the same Nominatim answer as the town.
-- It picks the local language in a country with several.
ALTER TABLE place ADD COLUMN region TEXT;
