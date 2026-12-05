-- KAN-570 part 1. The area job (KAN-568) left 51 served Foursquare places with no
-- area. Reading them showed coordinates that do not fit their names (Torre de Belém
-- in Nazaré, "Dover England" in Sines). The owner decided they go.
--
-- Withdrawn the way other curated rows are: status = 'removed', which nearby's
-- `status = 'active'` filter honours. Nothing is deleted; the row keeps its
-- provenance. One audit row each. Re-running changes nothing (both statements
-- only touch rows that are still active).
INSERT OR IGNORE INTO manual_poi_audit (audit_id, target_kind, target_id, action, actor, detail_json, created_at)
SELECT 'kan-570:' || poi_id, 'curated_poi', poi_id, 'removed', 'kan-570',
       '{"reason":"foursquare place with no area; position does not fit its name","origin_source":"foursquare_os_places"}',
       '2026-12-05T00:00:00Z'
  FROM curated_poi
 WHERE origin_source = 'foursquare_os_places' AND area_id IS NULL AND status = 'active';

UPDATE curated_poi
   SET status = 'removed',
       removed_at = '2026-12-05',
       removed_by = 'kan-570',
       removal_reason = 'KAN-570: Foursquare place with no area; position does not fit its name'
 WHERE origin_source = 'foursquare_os_places' AND area_id IS NULL AND status = 'active';
