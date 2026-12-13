-- KAN-605. A country is done only when every step ran for it: the sweep and
-- all the gap-filling and cleanup after it (owner, 2026-12-13). A sweep alone
-- does not set this. Done countries get no town build and no Google places.
ALTER TABLE country ADD COLUMN completed_at TEXT;
UPDATE country SET completed_at = '2026-12-13T00:00:00.000Z' WHERE country_code = 'PT';
