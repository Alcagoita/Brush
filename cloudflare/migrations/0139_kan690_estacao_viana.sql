-- KAN-690. Estação Viana Shopping holds exactly the units its operator lists (read 2026-12-28).
-- Outline way/159362294, buffer 50 m. Written with reconcile_mall_list.py from estacao_viana.txt.
-- Nothing deleted.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', '9bbe4c49-8cf6-42dd-a1a7-6a9c20c1b345', 0, 'KAN-690: same shop as listed ''STEAKS BY BODEGÃO'', held twice; the other row kept', '2026-12-28'),
  ('overture', '050d3331-45cb-442e-b5c1-322078776f0f', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28'),
  ('overture', '2047bb7e-8d1c-4f68-86ab-47094178aab8', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28'),
  ('overture', '38bc72ec-83e7-4b9d-b1a3-3bbdb6853535', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28'),
  ('overture', '7ce3e015-927d-4e8f-bdab-9f7dcf8feaac', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28'),
  ('overture', 'b07c3552-a0e5-4242-9975-cce0443e7fa3', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28'),
  ('overture', 'c096ccde-376f-4181-9e8d-7ff9c71eaf46', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28'),
  ('overture', 'cca27a31-8e2a-406c-b693-bb708be8e674', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28'),
  ('overture', 'df842572-a01e-4803-85a9-13ebcbbf89e7', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28'),
  ('overture', 'ff1b490d-b80d-408d-8d0e-bd1effd430a2', 0, 'KAN-690: not on the Estação Viana Shopping tenant list', '2026-12-28')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: same shop as listed ''ZU'', held twice; the other row kept' WHERE status = 'active' AND poi_id = 'osm:node/10248165317';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Estação Viana Shopping tenant list' WHERE status = 'active' AND poi_id = 'fsq:50db2a05e4b0f4385ec7dc8f';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Estação Viana Shopping tenant list' WHERE status = 'active' AND poi_id = 'fsq:ce9d6ba44c3240ec0e43cfed';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f6a4b4f1-11e4-4ce8-99cb-aef0b55a0435';
DELETE FROM overture_poi_type WHERE overture_id = 'f6a4b4f1-11e4-4ce8-99cb-aef0b55a0435';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f6a4b4f1-11e4-4ce8-99cb-aef0b55a0435', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f6a4b4f1-11e4-4ce8-99cb-aef0b55a0435' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f6a4b4f1-11e4-4ce8-99cb-aef0b55a0435', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '69bf63ba-6527-43ec-a724-42262c42c2a6';
DELETE FROM overture_poi_type WHERE overture_id = '69bf63ba-6527-43ec-a724-42262c42c2a6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('69bf63ba-6527-43ec-a724-42262c42c2a6', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '69bf63ba-6527-43ec-a724-42262c42c2a6' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('69bf63ba-6527-43ec-a724-42262c42c2a6', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '2c95ba29-7044-49fa-bd3e-adda904ca593';
DELETE FROM overture_poi_type WHERE overture_id = '2c95ba29-7044-49fa-bd3e-adda904ca593';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2c95ba29-7044-49fa-bd3e-adda904ca593', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '2c95ba29-7044-49fa-bd3e-adda904ca593' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2c95ba29-7044-49fa-bd3e-adda904ca593', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '8e47c8fc-dd4f-4f27-859e-eabf1bdd09c2';
DELETE FROM overture_poi_type WHERE overture_id = '8e47c8fc-dd4f-4f27-859e-eabf1bdd09c2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8e47c8fc-dd4f-4f27-859e-eabf1bdd09c2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8e47c8fc-dd4f-4f27-859e-eabf1bdd09c2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('8e47c8fc-dd4f-4f27-859e-eabf1bdd09c2', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'bd5bc99a-dff5-4c28-a1d3-bdd0eee66f3b';
DELETE FROM overture_poi_type WHERE overture_id = 'bd5bc99a-dff5-4c28-a1d3-bdd0eee66f3b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bd5bc99a-dff5-4c28-a1d3-bdd0eee66f3b', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'bd5bc99a-dff5-4c28-a1d3-bdd0eee66f3b' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'fb45c53e-bb7e-4e94-859f-66c4eb0c7ffd';
DELETE FROM overture_poi_type WHERE overture_id = 'fb45c53e-bb7e-4e94-859f-66c4eb0c7ffd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fb45c53e-bb7e-4e94-859f-66c4eb0c7ffd', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'fb45c53e-bb7e-4e94-859f-66c4eb0c7ffd' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('fb45c53e-bb7e-4e94-859f-66c4eb0c7ffd', 'store_kind', 'electronics');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'd9a3c8ce-d217-4c27-88d0-6269a0ef88a6';
DELETE FROM overture_poi_type WHERE overture_id = 'd9a3c8ce-d217-4c27-88d0-6269a0ef88a6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d9a3c8ce-d217-4c27-88d0-6269a0ef88a6', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd9a3c8ce-d217-4c27-88d0-6269a0ef88a6' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d9a3c8ce-d217-4c27-88d0-6269a0ef88a6', 'store_kind', 'fashion_accessories');
UPDATE overture_poi SET primary_poi_type = 'supermarket', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'ea57ffda-ecd3-4ea8-8b12-3e177db60f05';
DELETE FROM overture_poi_type WHERE overture_id = 'ea57ffda-ecd3-4ea8-8b12-3e177db60f05';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ea57ffda-ecd3-4ea8-8b12-3e177db60f05', 'supermarket', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ea57ffda-ecd3-4ea8-8b12-3e177db60f05' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '0432c249-fc1e-4507-9911-7c4a484263cd';
DELETE FROM overture_poi_type WHERE overture_id = '0432c249-fc1e-4507-9911-7c4a484263cd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0432c249-fc1e-4507-9911-7c4a484263cd', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '0432c249-fc1e-4507-9911-7c4a484263cd' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'b9e7e261-a3e0-4cca-bd5b-45c3d15aec8a';
DELETE FROM overture_poi_type WHERE overture_id = 'b9e7e261-a3e0-4cca-bd5b-45c3d15aec8a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b9e7e261-a3e0-4cca-bd5b-45c3d15aec8a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b9e7e261-a3e0-4cca-bd5b-45c3d15aec8a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('b9e7e261-a3e0-4cca-bd5b-45c3d15aec8a', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '4193b049-7762-482c-9d6f-deb48a3667e9';
DELETE FROM overture_poi_type WHERE overture_id = '4193b049-7762-482c-9d6f-deb48a3667e9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4193b049-7762-482c-9d6f-deb48a3667e9', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '4193b049-7762-482c-9d6f-deb48a3667e9' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'c063c737-8a53-479e-8d5a-4bda63904910';
DELETE FROM overture_poi_type WHERE overture_id = 'c063c737-8a53-479e-8d5a-4bda63904910';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c063c737-8a53-479e-8d5a-4bda63904910', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c063c737-8a53-479e-8d5a-4bda63904910' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c063c737-8a53-479e-8d5a-4bda63904910', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '242e0b46-5361-4c73-abdf-7403bf460154';
DELETE FROM overture_poi_type WHERE overture_id = '242e0b46-5361-4c73-abdf-7403bf460154';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('242e0b46-5361-4c73-abdf-7403bf460154', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '242e0b46-5361-4c73-abdf-7403bf460154' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'bd42604b-cd8d-431d-9239-575d90e97296';
DELETE FROM overture_poi_type WHERE overture_id = 'bd42604b-cd8d-431d-9239-575d90e97296';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bd42604b-cd8d-431d-9239-575d90e97296', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'bd42604b-cd8d-431d-9239-575d90e97296' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('bd42604b-cd8d-431d-9239-575d90e97296', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'phone_repair', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '7c3611ed-8691-431b-a25b-d98d2df93d15';
DELETE FROM overture_poi_type WHERE overture_id = '7c3611ed-8691-431b-a25b-d98d2df93d15';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7c3611ed-8691-431b-a25b-d98d2df93d15', 'phone_repair', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7c3611ed-8691-431b-a25b-d98d2df93d15' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '0f91b5f9-9e57-4605-af85-9b4c9dadaaa1';
DELETE FROM overture_poi_type WHERE overture_id = '0f91b5f9-9e57-4605-af85-9b4c9dadaaa1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0f91b5f9-9e57-4605-af85-9b4c9dadaaa1', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '0f91b5f9-9e57-4605-af85-9b4c9dadaaa1' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('0f91b5f9-9e57-4605-af85-9b4c9dadaaa1', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '8b883950-916c-4e8a-964e-51daf54fe669';
DELETE FROM overture_poi_type WHERE overture_id = '8b883950-916c-4e8a-964e-51daf54fe669';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8b883950-916c-4e8a-964e-51daf54fe669', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8b883950-916c-4e8a-964e-51daf54fe669' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('8b883950-916c-4e8a-964e-51daf54fe669', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '0c6ce6d2-a5fb-42d2-b403-8e65c218071d';
DELETE FROM overture_poi_type WHERE overture_id = '0c6ce6d2-a5fb-42d2-b403-8e65c218071d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0c6ce6d2-a5fb-42d2-b403-8e65c218071d', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '0c6ce6d2-a5fb-42d2-b403-8e65c218071d' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('0c6ce6d2-a5fb-42d2-b403-8e65c218071d', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '6e99bc48-6455-425f-b097-7ba1c818e5ec';
DELETE FROM overture_poi_type WHERE overture_id = '6e99bc48-6455-425f-b097-7ba1c818e5ec';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6e99bc48-6455-425f-b097-7ba1c818e5ec', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6e99bc48-6455-425f-b097-7ba1c818e5ec' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('6e99bc48-6455-425f-b097-7ba1c818e5ec', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '09392a7c-4832-4f70-9562-33c484046f8a';
DELETE FROM overture_poi_type WHERE overture_id = '09392a7c-4832-4f70-9562-33c484046f8a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('09392a7c-4832-4f70-9562-33c484046f8a', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '09392a7c-4832-4f70-9562-33c484046f8a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'cba034be-379d-4509-84b2-3d47f4a1a041';
DELETE FROM overture_poi_type WHERE overture_id = 'cba034be-379d-4509-84b2-3d47f4a1a041';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cba034be-379d-4509-84b2-3d47f4a1a041', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'cba034be-379d-4509-84b2-3d47f4a1a041' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('cba034be-379d-4509-84b2-3d47f4a1a041', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'b451308b-6f63-4d5c-be61-9598fa7b4d7f';
DELETE FROM overture_poi_type WHERE overture_id = 'b451308b-6f63-4d5c-be61-9598fa7b4d7f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b451308b-6f63-4d5c-be61-9598fa7b4d7f', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b451308b-6f63-4d5c-be61-9598fa7b4d7f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('b451308b-6f63-4d5c-be61-9598fa7b4d7f', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'ce092214-3950-4ea8-9160-5b042578bb68';
DELETE FROM overture_poi_type WHERE overture_id = 'ce092214-3950-4ea8-9160-5b042578bb68';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ce092214-3950-4ea8-9160-5b042578bb68', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ce092214-3950-4ea8-9160-5b042578bb68' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('ce092214-3950-4ea8-9160-5b042578bb68', 'store_kind', 'discount_store');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '747fd57d-fa3a-40bd-a514-b4fdda4d77bc';
DELETE FROM overture_poi_type WHERE overture_id = '747fd57d-fa3a-40bd-a514-b4fdda4d77bc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('747fd57d-fa3a-40bd-a514-b4fdda4d77bc', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '747fd57d-fa3a-40bd-a514-b4fdda4d77bc' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('747fd57d-fa3a-40bd-a514-b4fdda4d77bc', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'deb885e9-da02-4d84-a3a1-7cbb38fb68ad';
DELETE FROM overture_poi_type WHERE overture_id = 'deb885e9-da02-4d84-a3a1-7cbb38fb68ad';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('deb885e9-da02-4d84-a3a1-7cbb38fb68ad', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'deb885e9-da02-4d84-a3a1-7cbb38fb68ad' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('deb885e9-da02-4d84-a3a1-7cbb38fb68ad', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '687ffb01-3a9e-40f4-905a-a28d199857c5';
DELETE FROM overture_poi_type WHERE overture_id = '687ffb01-3a9e-40f4-905a-a28d199857c5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('687ffb01-3a9e-40f4-905a-a28d199857c5', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '687ffb01-3a9e-40f4-905a-a28d199857c5' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('687ffb01-3a9e-40f4-905a-a28d199857c5', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '57075f81-1e32-403e-90d8-5e3811a4ed22';
DELETE FROM overture_poi_type WHERE overture_id = '57075f81-1e32-403e-90d8-5e3811a4ed22';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('57075f81-1e32-403e-90d8-5e3811a4ed22', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '57075f81-1e32-403e-90d8-5e3811a4ed22' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '387480ae-9ece-4624-bd09-3278517291f5';
DELETE FROM overture_poi_type WHERE overture_id = '387480ae-9ece-4624-bd09-3278517291f5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('387480ae-9ece-4624-bd09-3278517291f5', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '387480ae-9ece-4624-bd09-3278517291f5' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('387480ae-9ece-4624-bd09-3278517291f5', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c88b7453-74b8-4fc6-b3ef-816ba03043e2';
DELETE FROM overture_poi_type WHERE overture_id = 'c88b7453-74b8-4fc6-b3ef-816ba03043e2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c88b7453-74b8-4fc6-b3ef-816ba03043e2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c88b7453-74b8-4fc6-b3ef-816ba03043e2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c88b7453-74b8-4fc6-b3ef-816ba03043e2', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '9fd0f221-2628-4476-8b96-7de7cda1b8ea';
DELETE FROM overture_poi_type WHERE overture_id = '9fd0f221-2628-4476-8b96-7de7cda1b8ea';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9fd0f221-2628-4476-8b96-7de7cda1b8ea', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9fd0f221-2628-4476-8b96-7de7cda1b8ea' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'a82f7b1e-b793-41ed-8ad9-4cd56150dd45';
DELETE FROM overture_poi_type WHERE overture_id = 'a82f7b1e-b793-41ed-8ad9-4cd56150dd45';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a82f7b1e-b793-41ed-8ad9-4cd56150dd45', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a82f7b1e-b793-41ed-8ad9-4cd56150dd45' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a82f7b1e-b793-41ed-8ad9-4cd56150dd45', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '3219f326-eef1-4bf2-957a-b22e7ea608e6';
DELETE FROM overture_poi_type WHERE overture_id = '3219f326-eef1-4bf2-957a-b22e7ea608e6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3219f326-eef1-4bf2-957a-b22e7ea608e6', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3219f326-eef1-4bf2-957a-b22e7ea608e6' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('3219f326-eef1-4bf2-957a-b22e7ea608e6', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '1d2b0b50-a0a6-4bdb-8343-3290acc9e1ff';
DELETE FROM overture_poi_type WHERE overture_id = '1d2b0b50-a0a6-4bdb-8343-3290acc9e1ff';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1d2b0b50-a0a6-4bdb-8343-3290acc9e1ff', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '1d2b0b50-a0a6-4bdb-8343-3290acc9e1ff' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('1d2b0b50-a0a6-4bdb-8343-3290acc9e1ff', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'ce490ef1-d55d-4623-8d20-826e082c7f5b';
DELETE FROM overture_poi_type WHERE overture_id = 'ce490ef1-d55d-4623-8d20-826e082c7f5b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ce490ef1-d55d-4623-8d20-826e082c7f5b', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ce490ef1-d55d-4623-8d20-826e082c7f5b' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('ce490ef1-d55d-4623-8d20-826e082c7f5b', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '44dd2f2b-cd02-4179-8582-00e98057c96f';
DELETE FROM overture_poi_type WHERE overture_id = '44dd2f2b-cd02-4179-8582-00e98057c96f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('44dd2f2b-cd02-4179-8582-00e98057c96f', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '44dd2f2b-cd02-4179-8582-00e98057c96f' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '5d9f1c62-2cd3-4419-a91b-eea5501c2d7d';
DELETE FROM overture_poi_type WHERE overture_id = '5d9f1c62-2cd3-4419-a91b-eea5501c2d7d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5d9f1c62-2cd3-4419-a91b-eea5501c2d7d', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5d9f1c62-2cd3-4419-a91b-eea5501c2d7d' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('5d9f1c62-2cd3-4419-a91b-eea5501c2d7d', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'c3a4123e-2502-401c-901b-68370e0f993e';
DELETE FROM overture_poi_type WHERE overture_id = 'c3a4123e-2502-401c-901b-68370e0f993e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c3a4123e-2502-401c-901b-68370e0f993e', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c3a4123e-2502-401c-901b-68370e0f993e' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c3a4123e-2502-401c-901b-68370e0f993e', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '6c41f4c5-0ce8-4d51-ba93-8f3cd6358fc3';
DELETE FROM overture_poi_type WHERE overture_id = '6c41f4c5-0ce8-4d51-ba93-8f3cd6358fc3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6c41f4c5-0ce8-4d51-ba93-8f3cd6358fc3', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6c41f4c5-0ce8-4d51-ba93-8f3cd6358fc3' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('6c41f4c5-0ce8-4d51-ba93-8f3cd6358fc3', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'ebb9afad-c9ba-4479-9896-30437645fab0';
DELETE FROM overture_poi_type WHERE overture_id = 'ebb9afad-c9ba-4479-9896-30437645fab0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ebb9afad-c9ba-4479-9896-30437645fab0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ebb9afad-c9ba-4479-9896-30437645fab0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('ebb9afad-c9ba-4479-9896-30437645fab0', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'phone_repair', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '84c6c59b-6416-4a16-9e79-88094d1e0c02';
DELETE FROM overture_poi_type WHERE overture_id = '84c6c59b-6416-4a16-9e79-88094d1e0c02';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('84c6c59b-6416-4a16-9e79-88094d1e0c02', 'phone_repair', 0), ('84c6c59b-6416-4a16-9e79-88094d1e0c02', 'store', 1);
DELETE FROM overture_poi_attribute WHERE overture_id = '84c6c59b-6416-4a16-9e79-88094d1e0c02' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('84c6c59b-6416-4a16-9e79-88094d1e0c02', 'store_kind', 'electronics');
UPDATE overture_poi SET primary_poi_type = 'ice_cream', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'e6db6865-0690-43fd-b27d-fdbe78e370d3';
DELETE FROM overture_poi_type WHERE overture_id = 'e6db6865-0690-43fd-b27d-fdbe78e370d3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e6db6865-0690-43fd-b27d-fdbe78e370d3', 'ice_cream', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e6db6865-0690-43fd-b27d-fdbe78e370d3' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'd1395933-2a99-4772-9e6d-d6bb51d1e737';
DELETE FROM overture_poi_type WHERE overture_id = 'd1395933-2a99-4772-9e6d-d6bb51d1e737';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d1395933-2a99-4772-9e6d-d6bb51d1e737', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd1395933-2a99-4772-9e6d-d6bb51d1e737' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d1395933-2a99-4772-9e6d-d6bb51d1e737', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '7030be1b-4496-4e52-aa46-ace6bb0ef842';
DELETE FROM overture_poi_type WHERE overture_id = '7030be1b-4496-4e52-aa46-ace6bb0ef842';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7030be1b-4496-4e52-aa46-ace6bb0ef842', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7030be1b-4496-4e52-aa46-ace6bb0ef842' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7030be1b-4496-4e52-aa46-ace6bb0ef842', 'store_kind', 'pet');
UPDATE curated_poi SET primary_poi_type = 'bakery', floor = '1', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/10248159587';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10248159587' AND dimension IN ('store_kind', 'poi_type');
UPDATE curated_poi SET primary_poi_type = 'cafe', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/10248159598';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10248159598' AND dimension IN ('store_kind', 'poi_type');
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) VALUES
('mall:estacao-viana:bijou-brigitte', 'community', 'BIJOU BRIGITTE', 'bijou brigitte', 41.6943887, -8.8333928, 'ez3tnypxr', 'store', 'Bijou Brigitte', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:bijou-brigitte', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:boutique-da-flor', 'community', 'Boutique da Flor', 'boutique da flor', 41.6944327, -8.8328748, 'ez3tpn0pe', 'florist', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:boutique-da-flor', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:chaviarte', 'community', 'CHAVIARTE', 'chaviarte', 41.6945421, -8.8331925, 'ez3tnyrb7', 'locksmith', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:chaviarte', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:crisdietetica', 'community', 'CRISDIETÉTICA', 'crisdietetica', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:crisdietetica', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:d-oro-joias', 'community', 'D’ORO JÓIAS', 'd oro joias', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:d-oro-joias', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:d-oro-joias-2', 'community', 'D’ORO JÓIAS 2', 'd oro joias 2', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:d-oro-joias-2', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:delta-gourmet', 'community', 'Delta Gourmet', 'delta gourmet', 41.6944327, -8.8328748, 'ez3tpn0pe', 'cafe', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:delta-gourmet', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:faulha', 'community', 'FAÚLHA', 'faulha', 41.6944327, -8.8328748, 'ez3tpn0pe', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:faulha', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:flying-tiger', 'community', 'FLYING TIGER', 'flying tiger', 41.6947513, -8.8328954, 'ez3tpn21d', 'store', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:flying-tiger', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:forte-store', 'community', 'FORTE Store', 'forte store', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:forte-store', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:fotosport', 'community', 'FOTOSPORT', 'fotosport', 41.6948283, -8.8327831, 'ez3tpn21v', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:fotosport', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:giovanni-galli', 'community', 'GIOVANNI GALLI', 'giovanni galli', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:giovanni-galli', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:gourmet-cafe', 'community', 'Gourmet Café', 'gourmet cafe', 41.6944327, -8.8328748, 'ez3tpn0pe', 'cafe', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:gourmet-cafe', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:hebe-gyros', 'community', 'HEBE GYROS', 'hebe gyros', 41.6944327, -8.8328748, 'ez3tpn0pe', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:hebe-gyros', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:kiko-ourivesarias', 'community', 'KIKO OURIVESARIAS', 'kiko ourivesarias', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:kiko-ourivesarias', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:kyos-press-center', 'community', 'KYOS PRESS CENTER', 'kyos press center', 41.6944327, -8.8328748, 'ez3tpn0pe', 'lottery', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:kyos-press-center', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:la-casa-de-las-carcasas', 'community', 'La Casa de las Carcasas', 'la casa de las carcasas', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:la-casa-de-las-carcasas', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:lion-of-porches', 'community', 'LION OF PORCHES', 'lion of porches', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', 'Lion of Porches', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:lion-of-porches', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:lpoint', 'community', 'Lpoint', 'lpoint', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:lpoint', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:meo', 'community', 'MEO', 'meo', 41.6950844, -8.832422, 'ez3tpn27m', 'store', 'MEO', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:meo', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:nespresso', 'community', 'NESPRESSO', 'nespresso', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:nespresso', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:one', 'community', 'ONE', 'one', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:one', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:opticalia', 'community', 'OPTICÁLIA', 'opticalia', 41.6953103, -8.8321069, 'ez3tpn2su', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:opticalia', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:pluricosmetica', 'community', 'PLURICOSMÉTICA', 'pluricosmetica', 41.6954808, -8.8318658, 'ez3tpn2vf', 'store', 'Pluricosmética', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:pluricosmetica', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:primor', 'community', 'PRIMOR', 'primor', 41.6943537, -8.8332535, 'ez3tnypz4', 'store', 'Primor', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:primor', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:quiosque-dos-sabores', 'community', 'QUIOSQUE DOS SABORES', 'quiosque dos sabores', 41.6944327, -8.8328748, 'ez3tpn0pe', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:quiosque-dos-sabores', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:salsa', 'community', 'SALSA', 'salsa', 41.6954154, -8.8317813, 'ez3tpn2vk', 'store', 'Salsa', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:salsa', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:secret-pack', 'community', 'SECRET PACK', 'secret pack', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:secret-pack', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:studio-auto', 'community', 'STUDIO AUTO', 'studio auto', 41.6944327, -8.8328748, 'ez3tpn0pe', 'car_wash', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:studio-auto', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:suits-inc', 'community', 'SUITS INC', 'suits inc', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:suits-inc', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:tiffosi', 'community', 'TIFFOSI', 'tiffosi', 41.6949848, -8.8323714, 'ez3tpn26y', 'store', 'Tiffosi', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:tiffosi', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:tomatino', 'community', 'TOMATINO', 'tomatino', 41.6949355, -8.8324389, 'ez3tpn26t', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:tomatino', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:top-atlantico', 'community', 'TOP ATLÂNTICO', 'top atlantico', 41.6948902, -8.8325011, 'ez3tpn267', 'travel_agency', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:top-atlantico', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:uzo', 'community', 'UZO', 'uzo', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:uzo', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:vilanova', 'community', 'VILANOVA', 'vilanova', 41.6948073, -8.8326146, 'ez3tpn23c', 'store', 'Vilanova', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:vilanova', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:vitaminas', 'community', 'VITAMINAS', 'vitaminas', 41.6947586, -8.8326814, 'ez3tpn21x', 'restaurant', 'Vitaminas', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:vitaminas', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:wizink', 'community', 'WIZINK', 'wizink', 41.6944327, -8.8328748, 'ez3tpn0pe', 'bank', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:wizink', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:women-secret', 'community', 'WOMEN’SECRET', 'women secret', 41.6946718, -8.8328003, 'ez3tpn21h', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:women-secret', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:woo', 'community', 'WOO', 'woo', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:woo', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:woox', 'community', 'WOOX', 'woox', 41.6944327, -8.8328748, 'ez3tpn0pe', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:woox', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:zara-kids', 'community', 'ZARA KIDS', 'zara kids', 41.6945968, -8.8329032, 'ez3tpn20d', 'store', 'Zara', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:zara-kids', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:zbu-steakhouse', 'community', 'ZBU STEAKHOUSE', 'zbu steakhouse', 41.6944327, -8.8328748, 'ez3tpn0pe', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:zbu-steakhouse', 'ODbL', '2026-12-28', 'kan690-estacao-viana'),
('mall:estacao-viana:zippy-kidstore', 'community', 'ZIPPY KIDSTORE', 'zippy kidstore', 41.694552, -8.8329645, 'ez3tpn203', 'store', 'Zippy', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:estacao-viana:zippy-kidstore', 'ODbL', '2026-12-28', 'kan690-estacao-viana')
ON CONFLICT (poi_id) DO NOTHING;
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('mall:estacao-viana:bijou-brigitte', 'store_kind', 'jewelry'),
('mall:estacao-viana:crisdietetica', 'store_kind', 'vitamins_and_supplements'),
('mall:estacao-viana:d-oro-joias', 'store_kind', 'jewelry'),
('mall:estacao-viana:d-oro-joias-2', 'store_kind', 'jewelry'),
('mall:estacao-viana:flying-tiger', 'store_kind', 'gift'),
('mall:estacao-viana:forte-store', 'store_kind', 'clothing'),
('mall:estacao-viana:fotosport', 'store_kind', 'photography_store_and_services'),
('mall:estacao-viana:giovanni-galli', 'store_kind', 'mens_clothing'),
('mall:estacao-viana:kiko-ourivesarias', 'store_kind', 'jewelry'),
('mall:estacao-viana:kyos-press-center', 'store_kind', 'tobacco'),
('mall:estacao-viana:kyos-press-center', 'poi_type', 'store'),
('mall:estacao-viana:la-casa-de-las-carcasas', 'store_kind', 'phone'),
('mall:estacao-viana:lion-of-porches', 'store_kind', 'clothing'),
('mall:estacao-viana:lpoint', 'store_kind', 'shoes'),
('mall:estacao-viana:meo', 'store_kind', 'phone'),
('mall:estacao-viana:nespresso', 'store_kind', 'coffee_supplies'),
('mall:estacao-viana:one', 'store_kind', 'watch'),
('mall:estacao-viana:opticalia', 'store_kind', 'eyewear_and_optician'),
('mall:estacao-viana:pluricosmetica', 'store_kind', 'beauty'),
('mall:estacao-viana:primor', 'store_kind', 'beauty'),
('mall:estacao-viana:salsa', 'store_kind', 'clothing'),
('mall:estacao-viana:secret-pack', 'store_kind', 'gift'),
('mall:estacao-viana:suits-inc', 'store_kind', 'clothing'),
('mall:estacao-viana:tiffosi', 'store_kind', 'clothing'),
('mall:estacao-viana:uzo', 'store_kind', 'phone'),
('mall:estacao-viana:vilanova', 'store_kind', 'fashion_accessories'),
('mall:estacao-viana:women-secret', 'store_kind', 'clothing'),
('mall:estacao-viana:woo', 'store_kind', 'phone'),
('mall:estacao-viana:woox', 'store_kind', 'phone'),
('mall:estacao-viana:zara-kids', 'store_kind', 'clothing'),
('mall:estacao-viana:zippy-kidstore', 'store_kind', 'clothing');
