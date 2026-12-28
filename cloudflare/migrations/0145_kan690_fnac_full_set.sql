-- KAN-690. Two FNAC shops answered books only; every branch carries the chain's set
-- (brandTypeSets.json): electronics, phone and phone repair too. Only adds.

INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value)
 SELECT poi_id, 'store_kind', 'electronics' FROM curated_poi WHERE poi_id IN ('mall:vasco_da_gama:fnac', 'mall:mar_shopping_algarve:fnac');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value)
 SELECT poi_id, 'store_kind', 'phone' FROM curated_poi WHERE poi_id IN ('mall:vasco_da_gama:fnac', 'mall:mar_shopping_algarve:fnac');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value)
 SELECT poi_id, 'poi_type', 'phone_repair' FROM curated_poi WHERE poi_id IN ('mall:vasco_da_gama:fnac', 'mall:mar_shopping_algarve:fnac');
UPDATE curated_poi SET updated_at = '2026-12-28' WHERE poi_id IN ('mall:vasco_da_gama:fnac', 'mall:mar_shopping_algarve:fnac');
