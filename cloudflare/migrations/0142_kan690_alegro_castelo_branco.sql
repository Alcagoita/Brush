-- KAN-690. Alegro Castelo Branco holds exactly the units its operator lists (read 2026-12-28).
-- Outline way/186473680, buffer 25 m. Written with reconcile_mall_list.py from alegro_castelo_branco.txt.
-- Nothing deleted.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', '335a543b-2d1c-45b4-8738-8e3cb086891b', 0, 'KAN-690: not on the Alegro Castelo Branco tenant list', '2026-12-28'),
  ('overture', '64e5864b-b87c-43ee-8af7-6178f64d2001', 0, 'KAN-690: not on the Alegro Castelo Branco tenant list', '2026-12-28'),
  ('overture', 'b0145bed-324f-4352-a69e-14171fc0a7ea', 0, 'KAN-690: not on the Alegro Castelo Branco tenant list', '2026-12-28'),
  ('overture', 'eac6c3a2-345d-48f3-a003-b4a9ce2c963e', 0, 'KAN-690: not on the Alegro Castelo Branco tenant list', '2026-12-28')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
UPDATE overture_poi SET primary_poi_type = 'supermarket', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '1bf80646-caed-41bc-b4cf-814250e1b4c1';
DELETE FROM overture_poi_type WHERE overture_id = '1bf80646-caed-41bc-b4cf-814250e1b4c1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1bf80646-caed-41bc-b4cf-814250e1b4c1', 'supermarket', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '1bf80646-caed-41bc-b4cf-814250e1b4c1' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'barber', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'ed2fb0f5-f6b1-4000-937e-fbf64ffeb621';
DELETE FROM overture_poi_type WHERE overture_id = 'ed2fb0f5-f6b1-4000-937e-fbf64ffeb621';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ed2fb0f5-f6b1-4000-937e-fbf64ffeb621', 'barber', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ed2fb0f5-f6b1-4000-937e-fbf64ffeb621' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'movie_theater', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '16bd19c2-3eb7-49d1-bc2b-e99d9aad3f93';
DELETE FROM overture_poi_type WHERE overture_id = '16bd19c2-3eb7-49d1-bc2b-e99d9aad3f93';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('16bd19c2-3eb7-49d1-bc2b-e99d9aad3f93', 'movie_theater', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '16bd19c2-3eb7-49d1-bc2b-e99d9aad3f93' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a1e39243-6575-475d-b374-b04ec36d769e';
DELETE FROM overture_poi_type WHERE overture_id = 'a1e39243-6575-475d-b374-b04ec36d769e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a1e39243-6575-475d-b374-b04ec36d769e', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a1e39243-6575-475d-b374-b04ec36d769e' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a1e39243-6575-475d-b374-b04ec36d769e', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'gym', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'b535362b-b0b1-4d59-86b9-d7a2bbad69cb';
DELETE FROM overture_poi_type WHERE overture_id = 'b535362b-b0b1-4d59-86b9-d7a2bbad69cb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b535362b-b0b1-4d59-86b9-d7a2bbad69cb', 'gym', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b535362b-b0b1-4d59-86b9-d7a2bbad69cb' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '416dc810-e071-437d-9252-73c7322c27d7';
DELETE FROM overture_poi_type WHERE overture_id = '416dc810-e071-437d-9252-73c7322c27d7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('416dc810-e071-437d-9252-73c7322c27d7', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '416dc810-e071-437d-9252-73c7322c27d7' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('416dc810-e071-437d-9252-73c7322c27d7', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '7a8badba-3765-41ee-a2a0-531fd314392d';
DELETE FROM overture_poi_type WHERE overture_id = '7a8badba-3765-41ee-a2a0-531fd314392d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7a8badba-3765-41ee-a2a0-531fd314392d', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7a8badba-3765-41ee-a2a0-531fd314392d' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7a8badba-3765-41ee-a2a0-531fd314392d', 'store_kind', 'sports');
UPDATE curated_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/10234941346';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10234941346' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('osm:node/10234941346', 'store_kind', 'shoes');
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) VALUES
('mall:alegro-castelo-branco:112-pc', 'community', '112 PC', '112 pc', 39.8159489, -7.5201656, 'ez4dsb7bx', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:112-pc', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:alberto-oculista', 'community', 'Alberto Oculista', 'alberto oculista', 39.8159489, -7.5201656, 'ez4dsb7bx', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:alberto-oculista', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:alfapress-tabacaria', 'community', 'Alfapress Tabacaria', 'alfapress tabacaria', 39.8159489, -7.5201656, 'ez4dsb7bx', 'tobacco', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:alfapress-tabacaria', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:centroxogo', 'community', 'CENTROXOGO', 'centroxogo', 39.8159489, -7.5201656, 'ez4dsb7bx', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:centroxogo', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:comfortzone-n-n', 'community', 'Comfortzone N&N', 'comfortzone n n', 39.8159489, -7.5201656, 'ez4dsb7bx', 'beauty_salon', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:comfortzone-n-n', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:crisdietetica', 'community', 'CrisDietética', 'crisdietetica', 39.8159489, -7.5201656, 'ez4dsb7bx', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:crisdietetica', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:domino-s', 'community', 'Domino’s', 'domino s', 39.8156809, -7.5209301, 'ez4dsb5rj', 'restaurant', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:domino-s', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:espaco-casa', 'community', 'Espaço Casa', 'espaco casa', 39.8159489, -7.5201656, 'ez4dsb7bx', 'store', 'Espaço Casa', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:espaco-casa', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:farmacia-vitta', 'community', 'Farmácia Vitta', 'farmacia vitta', 39.8165191, -7.5200436, 'ez4dsbkh4', 'pharmacy', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:farmacia-vitta', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:mr-minit', 'community', 'Mr Minit', 'mr minit', 39.8159489, -7.5201656, 'ez4dsb7bx', 'shoe_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:mr-minit', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:normal', 'community', 'Normal', 'normal', 39.8155659, -7.5199456, 'ez4dsbhnk', 'store', 'Normal', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:normal', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:padaria-montalvao', 'community', 'Padaria Montalvão', 'padaria montalvao', 39.8159489, -7.5201656, 'ez4dsb7bx', 'bakery', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:padaria-montalvao', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:parfois', 'community', 'Parfois', 'parfois', 39.8163421, -7.518915, 'ez4dsbkgh', 'store', 'Parfois', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:parfois', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:phonesinn', 'community', 'PhonesInn', 'phonesinn', 39.8159489, -7.5201656, 'ez4dsb7bx', 'phone_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:phonesinn', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:pluricosmetica', 'community', 'PLURICOSMÉTICA', 'pluricosmetica', 39.8159489, -7.5201656, 'ez4dsb7bx', 'store', 'Pluricosmética', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:pluricosmetica', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:prontowash', 'community', 'ProntoWash', 'prontowash', 39.8159489, -7.5201656, 'ez4dsb7bx', 'car_wash', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:prontowash', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:quiosque-2life', 'community', 'Quiosque 2Life', 'quiosque 2life', 39.8159489, -7.5201656, 'ez4dsb7bx', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:quiosque-2life', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco'),
('mall:alegro-castelo-branco:shop1one', 'community', 'Shop1One', 'shop1one', 39.8159489, -7.5201656, 'ez4dsb7bx', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-castelo-branco:shop1one', 'ODbL', '2026-12-28', 'kan690-alegro-castelo-branco')
ON CONFLICT (poi_id) DO NOTHING;
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('mall:alegro-castelo-branco:112-pc', 'store_kind', 'electronics'),
('mall:alegro-castelo-branco:alberto-oculista', 'store_kind', 'eyewear_and_optician'),
('mall:alegro-castelo-branco:centroxogo', 'store_kind', 'toys'),
('mall:alegro-castelo-branco:crisdietetica', 'store_kind', 'vitamins_and_supplements'),
('mall:alegro-castelo-branco:espaco-casa', 'store_kind', 'home'),
('mall:alegro-castelo-branco:mr-minit', 'poi_type', 'locksmith'),
('mall:alegro-castelo-branco:normal', 'store_kind', 'discount_store'),
('mall:alegro-castelo-branco:parfois', 'store_kind', 'jewelry'),
('mall:alegro-castelo-branco:phonesinn', 'store_kind', 'phone'),
('mall:alegro-castelo-branco:phonesinn', 'poi_type', 'store'),
('mall:alegro-castelo-branco:pluricosmetica', 'store_kind', 'beauty'),
('mall:alegro-castelo-branco:quiosque-2life', 'store_kind', 'pawn'),
('mall:alegro-castelo-branco:shop1one', 'store_kind', 'clothing');
