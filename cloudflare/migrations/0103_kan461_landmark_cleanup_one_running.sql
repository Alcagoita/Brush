-- KAN-461 review (2026-11-28): one running landmark cleanup per country, enforced by D1.
-- startLandmarkCleanup checks first, but two starts can pass the check before either
-- insert; this index makes the second insert fail. Prod has no country with two
-- running runs (checked 2026-11-28), so it builds cleanly.
CREATE UNIQUE INDEX IF NOT EXISTS idx_landmark_cleanup_one_running
  ON landmark_cleanup_run (country_code) WHERE status = 'running';
