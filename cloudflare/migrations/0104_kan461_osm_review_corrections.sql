-- KAN-461 review (CodeRabbit on PR #460, checked in D1 2026-11-28). Corrections to the OSM batches:
-- 1. Five wrong brands cleared. The batch matcher compared accent-folded words anywhere in the name,
--    so the Portuguese word 'Nós' read as NOS, 'C & A Costa' (building materials) as C&A, an independent
--    shop selling MEO and NOS as MEO, and two independent groceries as the Celeiro chain. Names unchanged.
-- 2. Nine rows withdrawn: a bar OSM marks closed, an IKEA pick-up point, and seven stores whose name is
--    only the category (owner rule: no generic names for stores). Status 'removed' plus a rejection
--    marker so no importer writes them again. Reversible by poi_id.

UPDATE curated_poi SET brand = NULL WHERE poi_id IN ('osm:node/5966903466', 'osm:node/6012523885', 'osm:node/10880615305', 'osm:node/2616449980', 'osm:node/3215759056') AND origin_source = 'openstreetmap';
INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('openstreetmap', 'node/4602944777', 0, 'KAN-461 review: OSM marks it closed ("fechada")', '2026-11-28'),
  ('openstreetmap', 'node/14017410345', 0, 'KAN-461 review: store name is only the category', '2026-11-28'),
  ('openstreetmap', 'node/1699828184', 0, 'KAN-461 review: store name is only the category', '2026-11-28'),
  ('openstreetmap', 'node/1899613096', 0, 'KAN-461 review: store name is only the category', '2026-11-28'),
  ('openstreetmap', 'node/2128098306', 0, 'KAN-461 review: store name is only the category', '2026-11-28'),
  ('openstreetmap', 'node/5012151425', 0, 'KAN-461 review: store name is only the category', '2026-11-28'),
  ('openstreetmap', 'node/5048210421', 0, 'KAN-461 review: store name is only the category', '2026-11-28'),
  ('openstreetmap', 'node/5609029281', 0, 'KAN-461 review: store name is only the category', '2026-11-28'),
  ('openstreetmap', 'way/850655183', 0, 'KAN-461 review: a pick-up point, not a store', '2026-11-28')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: OSM marks it closed ("fechada")' WHERE poi_id = 'osm:node/4602944777' AND status = 'active';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: store name is only the category' WHERE poi_id = 'osm:node/14017410345' AND status = 'active';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: store name is only the category' WHERE poi_id = 'osm:node/1699828184' AND status = 'active';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: store name is only the category' WHERE poi_id = 'osm:node/1899613096' AND status = 'active';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: store name is only the category' WHERE poi_id = 'osm:node/2128098306' AND status = 'active';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: store name is only the category' WHERE poi_id = 'osm:node/5012151425' AND status = 'active';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: store name is only the category' WHERE poi_id = 'osm:node/5048210421' AND status = 'active';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: store name is only the category' WHERE poi_id = 'osm:node/5609029281' AND status = 'active';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-11-28', removed_by = 'kan-461', removal_reason = 'KAN-461 review: a pick-up point, not a store' WHERE poi_id = 'osm:way/850655183' AND status = 'active';
