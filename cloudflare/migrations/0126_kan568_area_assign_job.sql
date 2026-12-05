-- KAN-568. The area assignment as a durable container job, the shape of the
-- landmark cleanup (0092): a run holds a batch lock, its scopes (one per geohash-4
-- cell, ~39 x 20 km) hold a lease each, the Container claims a few, checkpoints
-- each in D1, and exits; cron starts the next batch until none is claimable.
--
-- A dry run decides and reports (R2) and writes no `area_id`. An emit run replays
-- one finished dry run's decisions, so what was reviewed is what is written.
CREATE TABLE IF NOT EXISTS area_assign_run (
  run_id                 TEXT PRIMARY KEY,
  country_code           TEXT NOT NULL,
  mode                   TEXT NOT NULL CHECK (mode IN ('dry_run', 'emit')),
  source_run_id          TEXT REFERENCES area_assign_run(run_id),
  -- The one pinned Overture release, written onto every `area` row.
  release                TEXT NOT NULL,
  status                 TEXT NOT NULL CHECK (status IN ('running', 'done', 'failed')),
  started_at             TEXT NOT NULL,
  completed_at           TEXT,
  batch_worker_id        TEXT,
  batch_lease_expires_at TEXT,
  cancel_requested       INTEGER NOT NULL DEFAULT 0 CHECK (cancel_requested IN (0, 1)),
  last_error             TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_area_assign_one_running
  ON area_assign_run (country_code) WHERE status = 'running';

CREATE TABLE IF NOT EXISTS area_assign_scope (
  run_id           TEXT NOT NULL REFERENCES area_assign_run(run_id),
  scope_key        TEXT NOT NULL,      -- a geohash-4 prefix
  seq              INTEGER NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  worker_id        TEXT,
  lease_expires_at TEXT,
  attempts         INTEGER NOT NULL DEFAULT 0,
  places           INTEGER NOT NULL DEFAULT 0,  -- served places in the scope still without an area
  assigned         INTEGER NOT NULL DEFAULT 0,  -- of those, given an area (dry run: would be)
  nearest          INTEGER NOT NULL DEFAULT 0,  -- of assigned, by the nearest-within-150 m rule
  left_empty       INTEGER NOT NULL DEFAULT 0,
  written          INTEGER NOT NULL DEFAULT 0,  -- emit: rows actually updated
  areas            INTEGER NOT NULL DEFAULT 0,
  report_r2_key    TEXT,
  completed_at     TEXT,
  last_error       TEXT,
  PRIMARY KEY (run_id, scope_key)
);
CREATE INDEX IF NOT EXISTS idx_area_assign_scope_claim
  ON area_assign_scope (run_id, status, lease_expires_at);
