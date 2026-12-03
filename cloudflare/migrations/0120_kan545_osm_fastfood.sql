-- KAN-545. 9 OSM fast food (amenity=fast_food, served as restaurant), tiers A + B, each with a cuisine.
-- Owner, 2026-12-02: none already in the DB. As first applied, 4 rows without a cuisine tag or a type in the name were written as portuguese; that default belonged to the 112 only, and 0122 withdraws them (docs/kan-545/no-cuisine-tag-fastfood.md).
-- Built by docs/kan-545/build_migration.py. Rejection guard inside the SQL.
-- Withdraw with: UPDATE curated_poi SET status = 'removed' WHERE import_run_id = 'kan545-osm-fastfood-20261202';
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, address, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) SELECT * FROM (VALUES
('osm:node/10577983382', 'community', 'Flor da Charneca', 'flor da charneca', 38.4800369, -9.0972321, 'eycdbvp', 'restaurant', NULL, 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'node/10577983382', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202'),
('osm:node/11284347631', 'community', 'Food & Friends', 'food friends', 37.8385449, -25.7939563, 'eqtxm03', 'restaurant', NULL, 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'node/11284347631', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202'),
('osm:node/12089647865', 'community', 'CK Burger', 'ck burger', 40.7295888, -8.1717863, 'ez4pwn9', 'restaurant', NULL, 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'node/12089647865', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202'),
('osm:node/12962330984', 'community', 'Messe Militar das Antas', 'messe militar das antas', 41.1769006, -8.5837139, 'ez3fk8j', 'restaurant', 'Rua Professor Duarte Leite, 81, 4200-101, Porto', 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'node/12962330984', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202'),
('osm:node/13753531654', 'community', 'Petiscos do Pedro', 'petiscos do pedro', 32.7362727, -16.7443061, 'etu44zr', 'restaurant', 'Caminho da Ribeira Natal, 9200-057, Caniçal', 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'node/13753531654', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202'),
('osm:node/5249090551', 'community', 'Nicos Burguer', 'nicos burguer', 32.6629354, -16.9340677, 'etgcydh', 'restaurant', 'Rua Maximiano Sousa', 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'node/5249090551', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202'),
('osm:node/5773067742', 'community', 'Bar de Engenharia II', 'bar de engenharia ii', 41.453187, -8.2892109, 'ez65g67', 'restaurant', NULL, 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'node/5773067742', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202'),
('osm:node/6083687202', 'community', 'O Chiringo', 'o chiringo', 41.9146878, -8.8297522, 'ez3wrn6', 'restaurant', NULL, 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'node/6083687202', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202'),
('osm:way/208553430', 'community', 'Bar de Minas', 'bar de minas', 41.1785076, -8.5974698, 'ez3fk27', 'restaurant', NULL, 'active', '2026-12-02T22:22:00Z', 'kan-545', '2026-12-02T22:22:00Z', 'kan-545', 'openstreetmap', 'way/208553430', 'ODbL-1.0', '2026-12-02T22:22:00Z', 'kan545-osm-fastfood-20261202')
) AS v WHERE NOT EXISTS (SELECT 1 FROM poi_source_correction c WHERE c.visible = 0 AND c.source = CASE v.column15 WHEN 'openstreetmap' THEN 'openstreetmap' WHEN 'osm' THEN 'openstreetmap' WHEN 'foursquare' THEN 'foursquare' WHEN 'foursquare_os_places' THEN 'foursquare' WHEN 'overture' THEN 'overture' END AND c.source_id = v.column16)
ON CONFLICT (origin_source, origin_id) WHERE origin_source IS NOT NULL AND origin_id IS NOT NULL DO NOTHING
ON CONFLICT (poi_id) DO NOTHING;

INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT * FROM (VALUES
('osm:node/10577983382', 'food_cuisine', 'portuguese'),
('osm:node/11284347631', 'food_cuisine', 'burger'),
('osm:node/12089647865', 'food_cuisine', 'burger'),
('osm:node/12962330984', 'food_cuisine', 'portuguese'),
('osm:node/13753531654', 'food_cuisine', 'burger'),
('osm:node/13753531654', 'food_cuisine', 'portuguese'),
('osm:node/13753531654', 'food_cuisine', 'sandwich'),
('osm:node/5249090551', 'food_cuisine', 'burger'),
('osm:node/5773067742', 'food_cuisine', 'portuguese'),
('osm:node/6083687202', 'food_cuisine', 'american'),
('osm:node/6083687202', 'food_cuisine', 'burger'),
('osm:way/208553430', 'food_cuisine', 'portuguese')
) AS v WHERE EXISTS (SELECT 1 FROM curated_poi p WHERE p.poi_id = v.column1);

