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
