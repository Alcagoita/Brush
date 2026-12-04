-- KAN-568. Apply AFTER the area backfill (0124 added the columns).
-- "Everything of type X in this area" becomes an index range, not a scan.
CREATE INDEX IF NOT EXISTS idx_overture_poi_area_type ON overture_poi (area_id, primary_poi_type);
CREATE INDEX IF NOT EXISTS idx_curated_poi_area_type ON curated_poi (area_id, primary_poi_type);
CREATE INDEX IF NOT EXISTS idx_multibanco_poi_area_type ON multibanco_poi (area_id, primary_poi_type);
