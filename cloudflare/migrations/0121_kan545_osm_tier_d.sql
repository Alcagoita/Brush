-- KAN-545. 6 OSM restaurants from tier D (old edit, contact details) whose website is live and names the place.
-- Owner, 2026-12-02: none already in the DB. As first applied, 5 rows without a cuisine tag were written with a guessed cuisine (portuguese, or spanish for the 3 in Spain); 0122 withdraws them (docs/kan-545/no-cuisine-tag-tier-d.md).
-- Built by docs/kan-545/build_migration.py. Rejection guard inside the SQL.
-- Withdraw with: UPDATE curated_poi SET status = 'removed' WHERE import_run_id = 'kan545-osm-tier-d-20261202';
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, address, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) SELECT * FROM (VALUES
('osm:node/11278183508', 'community', 'Restaurante Falesia', 'restaurante falesia', 37.0936743, -8.182837, 'eyd5jb9', 'restaurant', NULL, 'active', '2026-12-02T23:00:00Z', 'kan-545', '2026-12-02T23:00:00Z', 'kan-545', 'openstreetmap', 'node/11278183508', 'ODbL-1.0', '2026-12-02T23:00:00Z', 'kan545-osm-tier-d-20261202'),
('osm:node/3686195757', 'community', 'A Casa do Cura', 'a casa do cura', 41.968226, -6.8957185, 'ez7ng04', 'restaurant', NULL, 'active', '2026-12-02T23:00:00Z', 'kan-545', '2026-12-02T23:00:00Z', 'kan-545', 'openstreetmap', 'node/3686195757', 'ODbL-1.0', '2026-12-02T23:00:00Z', 'kan545-osm-tier-d-20261202'),
('osm:node/5250314934', 'community', 'Restaurante Corazón de Las Arribes', 'restaurante corazon de las arribes', 41.2172729, -6.6107263, 'ez763x6', 'restaurant', NULL, 'active', '2026-12-02T23:00:00Z', 'kan-545', '2026-12-02T23:00:00Z', 'kan-545', 'openstreetmap', 'node/5250314934', 'ODbL-1.0', '2026-12-02T23:00:00Z', 'kan545-osm-tier-d-20261202'),
('osm:node/8063469669', 'community', 'Mesón da Lamprea', 'meson da lamprea', 42.1106579, -8.3356619, 'ez6pd64', 'restaurant', NULL, 'active', '2026-12-02T23:00:00Z', 'kan-545', '2026-12-02T23:00:00Z', 'kan-545', 'openstreetmap', 'node/8063469669', 'ODbL-1.0', '2026-12-02T23:00:00Z', 'kan545-osm-tier-d-20261202'),
('osm:relation/11842901', 'community', 'Pousada do Crato', 'pousada do crato', 39.3068516, -7.6485831, 'eyfx9gw', 'restaurant', NULL, 'active', '2026-12-02T23:00:00Z', 'kan-545', '2026-12-02T23:00:00Z', 'kan-545', 'openstreetmap', 'relation/11842901', 'ODbL-1.0', '2026-12-02T23:00:00Z', 'kan545-osm-tier-d-20261202'),
('osm:way/1146038834', 'community', 'Cadafaz Restaurante & Sky Lounge', 'cadafaz restaurante sky lounge', 39.4813865, -7.9569736, 'ez42dgm', 'restaurant', 'Cadafaz, 6040-052, Gavião', 'active', '2026-12-02T23:00:00Z', 'kan-545', '2026-12-02T23:00:00Z', 'kan-545', 'openstreetmap', 'way/1146038834', 'ODbL-1.0', '2026-12-02T23:00:00Z', 'kan545-osm-tier-d-20261202')
) AS v WHERE NOT EXISTS (SELECT 1 FROM poi_source_correction c WHERE c.visible = 0 AND c.source = CASE v.column15 WHEN 'openstreetmap' THEN 'openstreetmap' WHEN 'osm' THEN 'openstreetmap' WHEN 'foursquare' THEN 'foursquare' WHEN 'foursquare_os_places' THEN 'foursquare' WHEN 'overture' THEN 'overture' END AND c.source_id = v.column16)
ON CONFLICT (origin_source, origin_id) WHERE origin_source IS NOT NULL AND origin_id IS NOT NULL DO NOTHING
ON CONFLICT (poi_id) DO NOTHING;

INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT * FROM (VALUES
('osm:node/11278183508', 'food_cuisine', 'portuguese'),
('osm:node/3686195757', 'food_cuisine', 'spanish'),
('osm:node/5250314934', 'food_cuisine', 'spanish'),
('osm:node/8063469669', 'food_cuisine', 'spanish'),
('osm:relation/11842901', 'food_cuisine', 'portuguese'),
('osm:way/1146038834', 'food_cuisine', 'portuguese')
) AS v WHERE EXISTS (SELECT 1 FROM curated_poi p WHERE p.poi_id = v.column1);

