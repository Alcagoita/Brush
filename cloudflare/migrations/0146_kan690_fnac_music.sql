-- KAN-690. FNAC sells records: every branch answers music_and_dvd as well (owner, 2026-12-28).
-- brandTypeSets.json carries the same for later branches. Only adds.

INSERT OR IGNORE INTO overture_poi_attribute (overture_id, dimension, value)
 SELECT o.overture_id, 'store_kind', 'music_and_dvd' FROM overture_poi o WHERE o.brand = 'Fnac'
 AND NOT EXISTS (SELECT 1 FROM poi_source_correction c WHERE c.source = 'overture' AND c.source_id = o.overture_id AND c.visible = 0);
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value)
 SELECT poi_id, 'store_kind', 'music_and_dvd' FROM curated_poi WHERE brand = 'Fnac' AND status = 'active';
-- 'music' is not a store kind; an earlier run of this file wrote it (58 rows).
DELETE FROM overture_poi_attribute WHERE dimension = 'store_kind' AND value = 'music'
 AND overture_id IN (SELECT overture_id FROM overture_poi WHERE brand = 'Fnac');
DELETE FROM curated_poi_attribute WHERE dimension = 'store_kind' AND value = 'music'
 AND poi_id IN (SELECT poi_id FROM curated_poi WHERE brand = 'Fnac');
