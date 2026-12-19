-- KAN-610. The owner's places page (brushaway.app/places-admin).
--
-- A town keeps the step its last build stopped at. Before this, the failed
-- step went only to the Worker log, which nobody reads back. Cleared when the
-- town builds.
ALTER TABLE place ADD COLUMN last_failure_stage TEXT;
ALTER TABLE place ADD COLUMN last_failure_error TEXT;
ALTER TABLE place ADD COLUMN last_failed_at TEXT;

-- The page's two settings: when the owner last pressed Seen on the new towns,
-- and how many places inside make a shopping centre big. Seen starts now, so
-- the towns built before the page existed do not all arrive as new.
CREATE TABLE IF NOT EXISTS admin_setting (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT OR IGNORE INTO admin_setting (key, value) VALUES ('towns_seen_at', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
INSERT OR IGNORE INTO admin_setting (key, value) VALUES ('big_centre_min', '20');

-- A big shopping centre the owner marked done leaves "Needs you".
CREATE TABLE IF NOT EXISTS centre_review (
  centre_id TEXT PRIMARY KEY,
  done_at   TEXT NOT NULL
);

-- One email per event: a callback retried after a lost response finds its
-- event already here and sends nothing.
CREATE TABLE IF NOT EXISTS town_event (
  event_id TEXT PRIMARY KEY,
  sent_at  TEXT NOT NULL
);
