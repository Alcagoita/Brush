-- KAN-476 — keys and locks have a type of their own: `locksmith`.
--
-- Read from production 2026-11-29. Until now a key shop was typed whatever was
-- nearest: shoe_repair for the mall units (KAN-439), and for Overture rows
-- whatever Meta filed them under — Chaviarte Caldas da Rainha and Botaminuto
-- Lagoa were supermarkets. The key-counter chains now decide their own
-- types (promote_overture_candidates.COUNTER_CHAIN_TYPES), and a name with
-- `fechaduras`, `locksmith`, `cópia de chaves` and a few brands adds the type.
--
--   6 served Overture rows retyped
--   9 pending Overture candidates promoted
--   1 pending candidate rejected (a car-parts maker)
--   18 curated units retyped or given a second type
--
-- Reviewed list, with ids: docs/kan-476/locksmith-review.md. Safe to run twice.

-- Locksmith Pro: store -> store, locksmith (category: hardware_store)
DELETE FROM overture_poi_type WHERE overture_id = '1462756c-9dbc-4427-8a08-2d3649c18726';
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT * FROM (SELECT '1462756c-9dbc-4427-8a08-2d3649c18726', 'store', 0 UNION ALL SELECT '1462756c-9dbc-4427-8a08-2d3649c18726', 'locksmith', 1) WHERE EXISTS (SELECT 1 FROM overture_poi WHERE overture_id = '1462756c-9dbc-4427-8a08-2d3649c18726');
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-11-29' WHERE overture_id = '1462756c-9dbc-4427-8a08-2d3649c18726';

-- Bota Minuto, Atrium Saldanha: store -> shoe_repair, locksmith (chain bota minuto: shoe_repair+locksmith)
DELETE FROM overture_poi_type WHERE overture_id = '3a61aae7-7a66-4ed1-803f-8ebdeea67538';
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT * FROM (SELECT '3a61aae7-7a66-4ed1-803f-8ebdeea67538', 'shoe_repair', 0 UNION ALL SELECT '3a61aae7-7a66-4ed1-803f-8ebdeea67538', 'locksmith', 1) WHERE EXISTS (SELECT 1 FROM overture_poi WHERE overture_id = '3a61aae7-7a66-4ed1-803f-8ebdeea67538');
DELETE FROM overture_poi_attribute WHERE overture_id = '3a61aae7-7a66-4ed1-803f-8ebdeea67538' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'shoe_repair', updated_at = '2026-11-29' WHERE overture_id = '3a61aae7-7a66-4ed1-803f-8ebdeea67538';

-- Chaviarte Caldas da Rainha: supermarket -> locksmith (chain chaviarte: locksmith)
DELETE FROM overture_poi_type WHERE overture_id = '0e8e7bd5-e984-4d07-912d-21e62f3683e0';
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT * FROM (SELECT '0e8e7bd5-e984-4d07-912d-21e62f3683e0', 'locksmith', 0) WHERE EXISTS (SELECT 1 FROM overture_poi WHERE overture_id = '0e8e7bd5-e984-4d07-912d-21e62f3683e0');
DELETE FROM overture_poi_attribute WHERE overture_id = '0e8e7bd5-e984-4d07-912d-21e62f3683e0' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'locksmith', updated_at = '2026-11-29' WHERE overture_id = '0e8e7bd5-e984-4d07-912d-21e62f3683e0';

-- Botaminuto Lagoa- Serviços rápidos de conveniência: supermarket -> shoe_repair, locksmith (chain botaminuto: shoe_repair+locksmith)
DELETE FROM overture_poi_type WHERE overture_id = '94f687d3-a434-4718-8cb3-9d1977452759';
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT * FROM (SELECT '94f687d3-a434-4718-8cb3-9d1977452759', 'shoe_repair', 0 UNION ALL SELECT '94f687d3-a434-4718-8cb3-9d1977452759', 'locksmith', 1) WHERE EXISTS (SELECT 1 FROM overture_poi WHERE overture_id = '94f687d3-a434-4718-8cb3-9d1977452759');
DELETE FROM overture_poi_attribute WHERE overture_id = '94f687d3-a434-4718-8cb3-9d1977452759' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'shoe_repair', updated_at = '2026-11-29' WHERE overture_id = '94f687d3-a434-4718-8cb3-9d1977452759';

-- Mister Minit: store -> shoe_repair, locksmith (chain mister minit: shoe_repair+locksmith)
DELETE FROM overture_poi_type WHERE overture_id = '70e4bbf7-4d1b-4fef-a62b-e1a443c69c5a';
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT * FROM (SELECT '70e4bbf7-4d1b-4fef-a62b-e1a443c69c5a', 'shoe_repair', 0 UNION ALL SELECT '70e4bbf7-4d1b-4fef-a62b-e1a443c69c5a', 'locksmith', 1) WHERE EXISTS (SELECT 1 FROM overture_poi WHERE overture_id = '70e4bbf7-4d1b-4fef-a62b-e1a443c69c5a');
DELETE FROM overture_poi_attribute WHERE overture_id = '70e4bbf7-4d1b-4fef-a62b-e1a443c69c5a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'shoe_repair', updated_at = '2026-11-29' WHERE overture_id = '70e4bbf7-4d1b-4fef-a62b-e1a443c69c5a';

-- Super Rapido Macedo & Costa Chaves e Fechaduras: store -> store, locksmith (category: building_supply_store)
DELETE FROM overture_poi_type WHERE overture_id = '3973e7aa-bf25-4472-aece-72e727fc389e';
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT * FROM (SELECT '3973e7aa-bf25-4472-aece-72e727fc389e', 'store', 0 UNION ALL SELECT '3973e7aa-bf25-4472-aece-72e727fc389e', 'locksmith', 1) WHERE EXISTS (SELECT 1 FROM overture_poi WHERE overture_id = '3973e7aa-bf25-4472-aece-72e727fc389e');
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-11-29' WHERE overture_id = '3973e7aa-bf25-4472-aece-72e727fc389e';

-- Pending candidates the rule now promotes, written by the promoter's own page path.
INSERT OR IGNORE INTO overture_poi (overture_id, name, name_local, name_local_lang, names_json, country_code, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, category, confidence, source_datasets, open_min, close_min, imported_at, updated_at) VALUES ('4bbb4e7e-3ab6-41b5-9aae-ed41c85b846d','Chaviarte Setúbal',NULL,NULL,NULL,'PT','chaviarte setubal',38.5380454,-8.8660349,'eycenpx','locksmith',NULL,'38.537845,-8.866653',NULL,0.9655,'Overture|Microsoft',NULL,NULL,'2026-11-29','2026-11-29'),
('8d184c2f-eb9f-4547-aa57-77659fc2c668','Chaviarte Setubal',NULL,NULL,NULL,'PT','chaviarte setubal',38.533316,-8.883316,'eycejyg','locksmith',NULL,'C.C. Continente','corporate_office',0.8310831785202026,'Overture|meta',NULL,NULL,'2026-11-29','2026-11-29'),
('36c3c9c2-ae34-47a5-96e2-8efe4bb35817','Mister Minit',NULL,NULL,NULL,'PT','mister minit',38.6943972671565,-8.942140180797507,'eycshs0','shoe_repair',NULL,'Zona Industrial do Pau Queimado, Rua da Azinheira','shopping',0.77,'Overture|Foursquare',NULL,NULL,'2026-11-29','2026-11-29'),
('28c6493d-85e1-485a-a402-5bbf8dc3a63b','Duplichaves - Chaves, Fechaduras, Assistência a Portas Blindadas Dierre',NULL,NULL,NULL,'PT','duplichaves chaves fechaduras assistencia a portas blindadas dierre',38.94073774,-9.25178534,'eycmt2z','locksmith',NULL,'Travessa Rio da Lagoa 21','automotive_services_and_repair',0.6596910357475281,'Overture|meta',NULL,NULL,'2026-11-29','2026-11-29'),
('b76690a4-b71c-4f60-b8bf-ca3a8db74fda','Chaviarte Santarem',NULL,NULL,NULL,'PT','chaviarte santarem',39.21948715424,-8.668212890625,'eycz4g8','locksmith',NULL,'Rua Alexandre Herculano, Hipermercado Continente, Loja Chaviarte',NULL,0.8062109351158142,'Overture|meta',NULL,NULL,'2026-11-29','2026-11-29'),
('65a43142-4fcf-4676-8769-c6be0a9c8674','FICHET CHAVES DA FOZ, LDA - Portas Blindadas, fechaduras e Cofres.',NULL,NULL,NULL,'PT','fichet chaves da foz lda portas blindadas fechaduras e cofres',41.156298,-8.6811779,'ez3f4kq','locksmith',NULL,'Avenida do Brasil 470','safe_store',0.85,'Overture|Microsoft',NULL,NULL,'2026-11-29','2026-11-29'),
('06885059-81f8-4924-a10c-6949e81079d3','PowerChav Chaves Cofres e Fechaduras',NULL,NULL,NULL,'PT','powerchav chaves cofres e fechaduras',41.15941878,-8.59853672,'ez3fhkf','locksmith',NULL,'Rua de Santos Pousada 1198',NULL,0.5955533385276794,'Overture|meta',NULL,NULL,'2026-11-29','2026-11-29'),
('6d32b5eb-41e1-4c9d-b5ff-ebd3e1d59b5b','Chaves e Fechaduras',NULL,NULL,NULL,'PT','chaves e fechaduras',41.1858594,-8.58117768,'ez3fk9x','locksmith',NULL,'R. Dom Afonso Henriques 558','shopping_center',0.7001497745513916,'Overture|meta',NULL,NULL,'2026-11-29','2026-11-29'),
('80f4c562-33f0-4685-a0c1-70900375d69c','Chaviarte Famalicão',NULL,NULL,NULL,'PT','chaviarte famalicao',41.41305182355136,-8.466099145844439,'ez3gx75','locksmith',NULL,'Galeria Comercial  Jumbo Famalicão Loja 11',NULL,0.6679601073265076,'Overture|meta',NULL,NULL,'2026-11-29','2026-11-29');
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4bbb4e7e-3ab6-41b5-9aae-ed41c85b846d','locksmith',0),
('8d184c2f-eb9f-4547-aa57-77659fc2c668','locksmith',0),
('36c3c9c2-ae34-47a5-96e2-8efe4bb35817','shoe_repair',0),
('36c3c9c2-ae34-47a5-96e2-8efe4bb35817','locksmith',1),
('28c6493d-85e1-485a-a402-5bbf8dc3a63b','locksmith',0),
('b76690a4-b71c-4f60-b8bf-ca3a8db74fda','locksmith',0),
('65a43142-4fcf-4676-8769-c6be0a9c8674','locksmith',0),
('06885059-81f8-4924-a10c-6949e81079d3','locksmith',0),
('6d32b5eb-41e1-4c9d-b5ff-ebd3e1d59b5b','locksmith',0),
('80f4c562-33f0-4685-a0c1-70900375d69c','locksmith',0);
UPDATE overture_candidate SET promotion_status = 'promoted', promotion_note = CASE overture_id WHEN '4bbb4e7e-3ab6-41b5-9aae-ed41c85b846d' THEN 'chain chaviarte: locksmith' WHEN '8d184c2f-eb9f-4547-aa57-77659fc2c668' THEN 'chain chaviarte: locksmith' WHEN '36c3c9c2-ae34-47a5-96e2-8efe4bb35817' THEN 'chain mister minit: shoe_repair+locksmith' WHEN '28c6493d-85e1-485a-a402-5bbf8dc3a63b' THEN 'name: locksmith' WHEN 'b76690a4-b71c-4f60-b8bf-ca3a8db74fda' THEN 'chain chaviarte: locksmith' WHEN '65a43142-4fcf-4676-8769-c6be0a9c8674' THEN 'name: locksmith' WHEN '06885059-81f8-4924-a10c-6949e81079d3' THEN 'name: locksmith' WHEN '6d32b5eb-41e1-4c9d-b5ff-ebd3e1d59b5b' THEN 'name: locksmith' WHEN '80f4c562-33f0-4685-a0c1-70900375d69c' THEN 'chain chaviarte: locksmith' ELSE promotion_note END WHERE promotion_status = 'pending' AND overture_id IN ('4bbb4e7e-3ab6-41b5-9aae-ed41c85b846d','8d184c2f-eb9f-4547-aa57-77659fc2c668','36c3c9c2-ae34-47a5-96e2-8efe4bb35817','28c6493d-85e1-485a-a402-5bbf8dc3a63b','b76690a4-b71c-4f60-b8bf-ca3a8db74fda','65a43142-4fcf-4676-8769-c6be0a9c8674','06885059-81f8-4924-a10c-6949e81079d3','6d32b5eb-41e1-4c9d-b5ff-ebd3e1d59b5b','80f4c562-33f0-4685-a0c1-70900375d69c');
UPDATE overture_candidate SET promotion_status = 'rejected', promotion_note = CASE overture_id WHEN 'cf6445c0-cd8b-4539-9cc0-fab6644f14cd' THEN 'rejected category: auto_manufacturers_and_distributors' ELSE promotion_note END WHERE promotion_status = 'pending' AND overture_id IN ('cf6445c0-cd8b-4539-9cc0-fab6644f14cd');

-- Curated mall and OSM units (tenant_type_overrides.json rulings).
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:way-1464366473', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:way-1464366473');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:pt-38.767559--9.099486', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:pt-38.767559--9.099486');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:way-1465714964', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:way-1465714964');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:way-1528272977', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:way-1528272977');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:ubbo:mister-minit', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:ubbo:mister-minit');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:amoreiras:botaminuto', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:amoreiras:botaminuto');
UPDATE curated_poi SET primary_poi_type = 'locksmith', updated_at = '2026-11-29', updated_by = 'kan-476' WHERE poi_id = 'mall:norteshopping:chaviarte';
UPDATE curated_poi SET primary_poi_type = 'locksmith', updated_at = '2026-11-29', updated_by = 'kan-476' WHERE poi_id = 'mall:norteshopping:chaviarte-premium';
UPDATE curated_poi SET primary_poi_type = 'locksmith', updated_at = '2026-11-29', updated_by = 'kan-476' WHERE poi_id = 'mall:norteshopping:point-fort-fichet';
UPDATE curated_poi SET primary_poi_type = 'locksmith', updated_at = '2026-11-29', updated_by = 'kan-476' WHERE poi_id = 'mall:leiriashopping:chaviarte-express';
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:braga_parque:mister-minit', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:braga_parque:mister-minit');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:forum_coimbra:mister-minit', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:forum_coimbra:mister-minit');
UPDATE curated_poi SET primary_poi_type = 'locksmith', updated_at = '2026-11-29', updated_by = 'kan-476' WHERE poi_id = 'mall:alma_shopping:chaviarte';
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:forum_algarve:mister-minit', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:forum_algarve:mister-minit');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:mar_shopping_algarve:mister-minit', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:mar_shopping_algarve:mister-minit');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:algarveshopping:mister-minit', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:algarveshopping:mister-minit');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'mall:vasco_da_gama:bota-minuto', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'mall:vasco_da_gama:bota-minuto');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT 'osm:node/4140456765', 'poi_type', 'locksmith' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'osm:node/4140456765');
