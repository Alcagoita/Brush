-- KAN-690. CascaiShopping holds exactly the units its operator lists (read 2026-12-28).
-- Outline way/231390585, buffer 75 m. Written with reconcile_mall_list.py from cascaishopping.txt.
-- Nothing deleted.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', '0f216e3b-9d91-4cfb-a72a-135b33ec9121', 0, 'KAN-690: same shop as listed ''KIKO MILANO'', held twice; the other row kept', '2026-12-28'),
  ('overture', '1a4705b4-4661-475e-a7bb-fea75d1c80db', 0, 'KAN-690: same shop as listed ''ALI BABA – KEBAB HOUSE'', held twice; the other row kept', '2026-12-28'),
  ('overture', 'f5c3c3dc-4443-4ac4-9278-5823dd7a9f10', 0, 'KAN-690: same shop as listed ''QUIOSQUE DOS SABORES'', held twice; the other row kept', '2026-12-28'),
  ('overture', '1b671d51-0c1a-4c56-b474-58605b540323', 0, 'KAN-690: CascaiShopping''s address but not on its tenant list, pinned 559 m outside', '2026-12-28'),
  ('overture', '204c6b6c-602e-4778-8721-0c652e334a8b', 0, 'KAN-690: listed ''FLYING TIGER COPENHAGEN'' pinned 569 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', '490526fa-361a-444d-a205-6f26f7408559', 0, 'KAN-690: listed ''MCDONALD’S'' pinned 1141 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', '5921a69a-cc5d-44b6-a7b3-d10aa43d66d6', 0, 'KAN-690: listed ''LACOSTE'' pinned 1072 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', '5fd09d95-eff8-4367-9adc-81c1e7413a7e', 0, 'KAN-690: listed ''PERFUMES & COMPANHIA'' pinned 1179 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', '84b0ade3-29e5-45d5-b5a9-6def95335888', 0, 'KAN-690: listed ''RITUALS'' pinned 817 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'a108822a-8d25-4683-ae84-77ea7cdefb8d', 0, 'KAN-690: listed ''STRADIVARIUS'' pinned 289 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'a13c5bf9-3a4d-480e-826b-b1f9dcf26cd4', 0, 'KAN-690: CascaiShopping''s address but not on its tenant list, pinned 179 m outside', '2026-12-28'),
  ('overture', 'c095620e-320a-4385-a30a-259fb705197e', 0, 'KAN-690: listed ''LION OF PORCHES'' pinned 292 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'd2bb76fa-25cb-4c91-a707-bfb19f4e1615', 0, 'KAN-690: CascaiShopping''s address but not on its tenant list, pinned 128 m outside', '2026-12-28'),
  ('overture', 'dfc51a48-f239-4ca6-a472-aec7190ba96d', 0, 'KAN-690: listed ''LACOSTE'' pinned 904 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'e7123ac1-d47e-4435-ae19-9980cc8c5bc5', 0, 'KAN-690: listed ''A-100'' pinned 1102 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'c0662e27-f01e-4b11-b20e-b20d6a0276b5', 0, 'KAN-690: listed ''CLAIRE´S'' pinned 798 m outside CascaiShopping; the unit is served from a row inside', '2026-12-28'),
  ('overture', '1dd59839-6983-4d79-b4b2-7f9dfc06ff23', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '35cf0c18-c12b-4fe8-ab5f-a8e237a70bfb', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '61835f17-0c9e-42bb-8a9c-6e50b62c24fe', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '6942223b-bb69-4618-b751-b353a02937f5', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '70e7788d-daad-4ebb-8bfc-ef73d267a650', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '72484d3b-ef16-4640-9283-ddd763de1671', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '850359f9-5348-42db-957c-d91ecd6ec155', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '88578f5d-fd6b-452b-a7e2-7b3d746ab099', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '89848bfc-be4e-4b9c-aad6-d3ed6434a24b', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'a07d155c-2aed-4dfe-bb1c-f830dd335e57', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'a37b7ec8-0240-4fec-9c57-fc9e1d478589', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'b6fa3c23-7614-4aa0-a7e4-c9061555aa84', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'c24ab9ac-6516-4987-a141-267074fad610', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'd8052d54-2387-4c4c-a7eb-5f628e7d98c7', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'daa3c90c-5990-4e5a-bad5-ffb03cadcc8f', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'dbacb4fd-2a84-4d74-815f-1f46cc84c1ee', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'e9ff7991-462d-44a5-9690-87f85b335631', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', 'efe0ba47-082a-447d-8c1f-b4cc4639cc46', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28'),
  ('overture', '5ff593be-9d0f-454c-b379-efbe40e590df', 0, 'KAN-690: not on the CascaiShopping tenant list', '2026-12-28')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the CascaiShopping tenant list' WHERE status = 'active' AND poi_id = 'osm:way/992545774';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the CascaiShopping tenant list' WHERE status = 'active' AND poi_id = 'osm:way/992545766';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the CascaiShopping tenant list' WHERE status = 'active' AND poi_id = 'osm:node/9170406275';
UPDATE overture_poi SET primary_poi_type = 'laundry', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'd7f2fd95-82e9-4a8d-be55-8992fec17a15';
DELETE FROM overture_poi_type WHERE overture_id = 'd7f2fd95-82e9-4a8d-be55-8992fec17a15';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d7f2fd95-82e9-4a8d-be55-8992fec17a15', 'laundry', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd7f2fd95-82e9-4a8d-be55-8992fec17a15' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'a0014dac-1edf-4e85-bfa7-fc9cc4f610b8';
DELETE FROM overture_poi_type WHERE overture_id = 'a0014dac-1edf-4e85-bfa7-fc9cc4f610b8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a0014dac-1edf-4e85-bfa7-fc9cc4f610b8', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a0014dac-1edf-4e85-bfa7-fc9cc4f610b8' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a0014dac-1edf-4e85-bfa7-fc9cc4f610b8', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f3628579-1960-4901-b09c-bceee6ad339a';
DELETE FROM overture_poi_type WHERE overture_id = 'f3628579-1960-4901-b09c-bceee6ad339a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f3628579-1960-4901-b09c-bceee6ad339a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f3628579-1960-4901-b09c-bceee6ad339a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f3628579-1960-4901-b09c-bceee6ad339a', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '5bceb27c-6f99-4b09-8b72-0348edef16b2';
DELETE FROM overture_poi_type WHERE overture_id = '5bceb27c-6f99-4b09-8b72-0348edef16b2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5bceb27c-6f99-4b09-8b72-0348edef16b2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5bceb27c-6f99-4b09-8b72-0348edef16b2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('5bceb27c-6f99-4b09-8b72-0348edef16b2', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '20f6f30e-1474-4472-b934-cfef92b84db6';
DELETE FROM overture_poi_type WHERE overture_id = '20f6f30e-1474-4472-b934-cfef92b84db6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('20f6f30e-1474-4472-b934-cfef92b84db6', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '20f6f30e-1474-4472-b934-cfef92b84db6' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '65f873d9-453f-449d-ab8f-babcb9c7c365';
DELETE FROM overture_poi_type WHERE overture_id = '65f873d9-453f-449d-ab8f-babcb9c7c365';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('65f873d9-453f-449d-ab8f-babcb9c7c365', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '65f873d9-453f-449d-ab8f-babcb9c7c365' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '39a99344-0481-405d-b6d7-ea9dfa6a4ab4';
DELETE FROM overture_poi_type WHERE overture_id = '39a99344-0481-405d-b6d7-ea9dfa6a4ab4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('39a99344-0481-405d-b6d7-ea9dfa6a4ab4', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '39a99344-0481-405d-b6d7-ea9dfa6a4ab4' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('39a99344-0481-405d-b6d7-ea9dfa6a4ab4', 'store_kind', 'home');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c49a1c9f-bac7-4273-8637-961a46ad2be2';
DELETE FROM overture_poi_type WHERE overture_id = 'c49a1c9f-bac7-4273-8637-961a46ad2be2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c49a1c9f-bac7-4273-8637-961a46ad2be2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c49a1c9f-bac7-4273-8637-961a46ad2be2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c49a1c9f-bac7-4273-8637-961a46ad2be2', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'e3fb9e8f-c965-4146-85af-8558d2ca5339';
DELETE FROM overture_poi_type WHERE overture_id = 'e3fb9e8f-c965-4146-85af-8558d2ca5339';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e3fb9e8f-c965-4146-85af-8558d2ca5339', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e3fb9e8f-c965-4146-85af-8558d2ca5339' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e3fb9e8f-c965-4146-85af-8558d2ca5339', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'abee36d9-74ad-4c57-9dbf-313949774081';
DELETE FROM overture_poi_type WHERE overture_id = 'abee36d9-74ad-4c57-9dbf-313949774081';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('abee36d9-74ad-4c57-9dbf-313949774081', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'abee36d9-74ad-4c57-9dbf-313949774081' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('abee36d9-74ad-4c57-9dbf-313949774081', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'ecd2a5f9-2554-4cb0-b188-727d577357ac';
DELETE FROM overture_poi_type WHERE overture_id = 'ecd2a5f9-2554-4cb0-b188-727d577357ac';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ecd2a5f9-2554-4cb0-b188-727d577357ac', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ecd2a5f9-2554-4cb0-b188-727d577357ac' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('ecd2a5f9-2554-4cb0-b188-727d577357ac', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '60c2f110-f252-42d0-80d2-e89ffb90ff9c';
DELETE FROM overture_poi_type WHERE overture_id = '60c2f110-f252-42d0-80d2-e89ffb90ff9c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('60c2f110-f252-42d0-80d2-e89ffb90ff9c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '60c2f110-f252-42d0-80d2-e89ffb90ff9c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('60c2f110-f252-42d0-80d2-e89ffb90ff9c', 'store_kind', 'coffee_supplies');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a62c9840-fa8e-4ba2-a35f-75f9dc317ab3';
DELETE FROM overture_poi_type WHERE overture_id = 'a62c9840-fa8e-4ba2-a35f-75f9dc317ab3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a62c9840-fa8e-4ba2-a35f-75f9dc317ab3', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a62c9840-fa8e-4ba2-a35f-75f9dc317ab3' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a62c9840-fa8e-4ba2-a35f-75f9dc317ab3', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'cafe', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'e13c2d7d-6b91-45bd-84e2-046cf0d61992';
DELETE FROM overture_poi_type WHERE overture_id = 'e13c2d7d-6b91-45bd-84e2-046cf0d61992';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e13c2d7d-6b91-45bd-84e2-046cf0d61992', 'cafe', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e13c2d7d-6b91-45bd-84e2-046cf0d61992' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '4dc61fb5-3620-4c23-be3d-9ca3289572b2';
DELETE FROM overture_poi_type WHERE overture_id = '4dc61fb5-3620-4c23-be3d-9ca3289572b2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4dc61fb5-3620-4c23-be3d-9ca3289572b2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '4dc61fb5-3620-4c23-be3d-9ca3289572b2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('4dc61fb5-3620-4c23-be3d-9ca3289572b2', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '6a236e15-065e-442f-a556-403dcd568be2';
DELETE FROM overture_poi_type WHERE overture_id = '6a236e15-065e-442f-a556-403dcd568be2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6a236e15-065e-442f-a556-403dcd568be2', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6a236e15-065e-442f-a556-403dcd568be2' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'd1b5982e-e6e3-449b-8da8-f682458f2f7f';
DELETE FROM overture_poi_type WHERE overture_id = 'd1b5982e-e6e3-449b-8da8-f682458f2f7f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d1b5982e-e6e3-449b-8da8-f682458f2f7f', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd1b5982e-e6e3-449b-8da8-f682458f2f7f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d1b5982e-e6e3-449b-8da8-f682458f2f7f', 'store_kind', 'womens_clothing');
UPDATE overture_poi SET primary_poi_type = 'mini_market', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '79fabf8b-d727-48db-9f3b-f9d17bd48ad6';
DELETE FROM overture_poi_type WHERE overture_id = '79fabf8b-d727-48db-9f3b-f9d17bd48ad6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('79fabf8b-d727-48db-9f3b-f9d17bd48ad6', 'mini_market', 0), ('79fabf8b-d727-48db-9f3b-f9d17bd48ad6', 'store', 1);
DELETE FROM overture_poi_attribute WHERE overture_id = '79fabf8b-d727-48db-9f3b-f9d17bd48ad6' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('79fabf8b-d727-48db-9f3b-f9d17bd48ad6', 'store_kind', 'health_food');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f47f83fc-f5e8-4cad-8a05-0686d525bf45';
DELETE FROM overture_poi_type WHERE overture_id = 'f47f83fc-f5e8-4cad-8a05-0686d525bf45';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f47f83fc-f5e8-4cad-8a05-0686d525bf45', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f47f83fc-f5e8-4cad-8a05-0686d525bf45' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'movie_theater', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'fe02bfbf-2a01-4ef0-b8ea-0e627784e3e1';
DELETE FROM overture_poi_type WHERE overture_id = 'fe02bfbf-2a01-4ef0-b8ea-0e627784e3e1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fe02bfbf-2a01-4ef0-b8ea-0e627784e3e1', 'movie_theater', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'fe02bfbf-2a01-4ef0-b8ea-0e627784e3e1' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '611630f1-f5f8-41e9-9e8f-9f92abc3cd21';
DELETE FROM overture_poi_type WHERE overture_id = '611630f1-f5f8-41e9-9e8f-9f92abc3cd21';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('611630f1-f5f8-41e9-9e8f-9f92abc3cd21', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '611630f1-f5f8-41e9-9e8f-9f92abc3cd21' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('611630f1-f5f8-41e9-9e8f-9f92abc3cd21', 'store_kind', 'fashion_accessories');
UPDATE overture_poi SET primary_poi_type = 'supermarket', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '6d6d647c-9259-47cb-9f9f-5aec4236099e';
DELETE FROM overture_poi_type WHERE overture_id = '6d6d647c-9259-47cb-9f9f-5aec4236099e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6d6d647c-9259-47cb-9f9f-5aec4236099e', 'supermarket', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6d6d647c-9259-47cb-9f9f-5aec4236099e' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'hairdresser', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'f356e3bc-e4c9-499a-b32f-6ac13eb40654';
DELETE FROM overture_poi_type WHERE overture_id = 'f356e3bc-e4c9-499a-b32f-6ac13eb40654';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f356e3bc-e4c9-499a-b32f-6ac13eb40654', 'hairdresser', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f356e3bc-e4c9-499a-b32f-6ac13eb40654' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c7a8014e-8142-427c-aa0b-34e9e4056c4d';
DELETE FROM overture_poi_type WHERE overture_id = 'c7a8014e-8142-427c-aa0b-34e9e4056c4d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c7a8014e-8142-427c-aa0b-34e9e4056c4d', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c7a8014e-8142-427c-aa0b-34e9e4056c4d' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c7a8014e-8142-427c-aa0b-34e9e4056c4d', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '57c0f6ad-a97b-4d34-914a-3569b79c3b43';
DELETE FROM overture_poi_type WHERE overture_id = '57c0f6ad-a97b-4d34-914a-3569b79c3b43';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('57c0f6ad-a97b-4d34-914a-3569b79c3b43', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '57c0f6ad-a97b-4d34-914a-3569b79c3b43' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'c962c696-cfbf-4aad-878a-4e513c2f3ca1';
DELETE FROM overture_poi_type WHERE overture_id = 'c962c696-cfbf-4aad-878a-4e513c2f3ca1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c962c696-cfbf-4aad-878a-4e513c2f3ca1', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c962c696-cfbf-4aad-878a-4e513c2f3ca1' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c962c696-cfbf-4aad-878a-4e513c2f3ca1', 'store_kind', 'gift');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'b4a6852d-a84a-487b-9bde-de78a7f97252';
DELETE FROM overture_poi_type WHERE overture_id = 'b4a6852d-a84a-487b-9bde-de78a7f97252';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b4a6852d-a84a-487b-9bde-de78a7f97252', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b4a6852d-a84a-487b-9bde-de78a7f97252' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('b4a6852d-a84a-487b-9bde-de78a7f97252', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'bakery', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '5621517d-08fb-499d-9ff3-ddc831bee631';
DELETE FROM overture_poi_type WHERE overture_id = '5621517d-08fb-499d-9ff3-ddc831bee631';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5621517d-08fb-499d-9ff3-ddc831bee631', 'bakery', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5621517d-08fb-499d-9ff3-ddc831bee631' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f1cde010-ea32-41e3-8473-9a354a0cda26';
DELETE FROM overture_poi_type WHERE overture_id = 'f1cde010-ea32-41e3-8473-9a354a0cda26';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f1cde010-ea32-41e3-8473-9a354a0cda26', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f1cde010-ea32-41e3-8473-9a354a0cda26' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f1cde010-ea32-41e3-8473-9a354a0cda26', 'store_kind', 'electronics');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '51c9b89d-e475-48ff-b7e6-93270082b622';
DELETE FROM overture_poi_type WHERE overture_id = '51c9b89d-e475-48ff-b7e6-93270082b622';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('51c9b89d-e475-48ff-b7e6-93270082b622', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '51c9b89d-e475-48ff-b7e6-93270082b622' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('51c9b89d-e475-48ff-b7e6-93270082b622', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '19327d58-a6e2-4aaf-832b-49c316ceed78';
DELETE FROM overture_poi_type WHERE overture_id = '19327d58-a6e2-4aaf-832b-49c316ceed78';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('19327d58-a6e2-4aaf-832b-49c316ceed78', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '19327d58-a6e2-4aaf-832b-49c316ceed78' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('19327d58-a6e2-4aaf-832b-49c316ceed78', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'ice_cream', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'bab072c9-6fcb-4540-8e07-7c27858039ca';
DELETE FROM overture_poi_type WHERE overture_id = 'bab072c9-6fcb-4540-8e07-7c27858039ca';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bab072c9-6fcb-4540-8e07-7c27858039ca', 'ice_cream', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'bab072c9-6fcb-4540-8e07-7c27858039ca' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'ice_cream', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '5b1a5e00-20ff-446e-a51e-93b32568bdd7';
DELETE FROM overture_poi_type WHERE overture_id = '5b1a5e00-20ff-446e-a51e-93b32568bdd7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5b1a5e00-20ff-446e-a51e-93b32568bdd7', 'ice_cream', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5b1a5e00-20ff-446e-a51e-93b32568bdd7' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '2d0fbcde-50ba-40a7-9a33-8a6521b8da77';
DELETE FROM overture_poi_type WHERE overture_id = '2d0fbcde-50ba-40a7-9a33-8a6521b8da77';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2d0fbcde-50ba-40a7-9a33-8a6521b8da77', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '2d0fbcde-50ba-40a7-9a33-8a6521b8da77' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2d0fbcde-50ba-40a7-9a33-8a6521b8da77', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'tobacco', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'dc088da2-4081-4c8d-8f32-2580e3dd43dc';
DELETE FROM overture_poi_type WHERE overture_id = 'dc088da2-4081-4c8d-8f32-2580e3dd43dc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dc088da2-4081-4c8d-8f32-2580e3dd43dc', 'tobacco', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'dc088da2-4081-4c8d-8f32-2580e3dd43dc' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'c6e96c6b-12d3-4f10-b311-fbb0eefeaae6';
DELETE FROM overture_poi_type WHERE overture_id = 'c6e96c6b-12d3-4f10-b311-fbb0eefeaae6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c6e96c6b-12d3-4f10-b311-fbb0eefeaae6', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c6e96c6b-12d3-4f10-b311-fbb0eefeaae6' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c6e96c6b-12d3-4f10-b311-fbb0eefeaae6', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '8b4b7710-bfd9-4962-b37a-0f87cd3aae43';
DELETE FROM overture_poi_type WHERE overture_id = '8b4b7710-bfd9-4962-b37a-0f87cd3aae43';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8b4b7710-bfd9-4962-b37a-0f87cd3aae43', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8b4b7710-bfd9-4962-b37a-0f87cd3aae43' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'fafcb714-60a7-4b5a-bd99-1ffdc7682be2';
DELETE FROM overture_poi_type WHERE overture_id = 'fafcb714-60a7-4b5a-bd99-1ffdc7682be2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fafcb714-60a7-4b5a-bd99-1ffdc7682be2', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'fafcb714-60a7-4b5a-bd99-1ffdc7682be2' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '03bbc0e9-437b-48cb-96be-be576ea38de9';
DELETE FROM overture_poi_type WHERE overture_id = '03bbc0e9-437b-48cb-96be-be576ea38de9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('03bbc0e9-437b-48cb-96be-be576ea38de9', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '03bbc0e9-437b-48cb-96be-be576ea38de9' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('03bbc0e9-437b-48cb-96be-be576ea38de9', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd';
DELETE FROM overture_poi_type WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f46ebd95-0f56-421c-9cd1-5d73f72177fd', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f46ebd95-0f56-421c-9cd1-5d73f72177fd', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'd46da8cc-def2-4b3b-ac59-430395fe567d';
DELETE FROM overture_poi_type WHERE overture_id = 'd46da8cc-def2-4b3b-ac59-430395fe567d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d46da8cc-def2-4b3b-ac59-430395fe567d', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd46da8cc-def2-4b3b-ac59-430395fe567d' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d46da8cc-def2-4b3b-ac59-430395fe567d', 'store_kind', 'mens_clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '4d0b77c9-1f95-4cad-aa44-a8de7c1faa1c';
DELETE FROM overture_poi_type WHERE overture_id = '4d0b77c9-1f95-4cad-aa44-a8de7c1faa1c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4d0b77c9-1f95-4cad-aa44-a8de7c1faa1c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '4d0b77c9-1f95-4cad-aa44-a8de7c1faa1c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('4d0b77c9-1f95-4cad-aa44-a8de7c1faa1c', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'cbd833c2-bcbf-4bce-9612-d089559cf30f';
DELETE FROM overture_poi_type WHERE overture_id = 'cbd833c2-bcbf-4bce-9612-d089559cf30f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cbd833c2-bcbf-4bce-9612-d089559cf30f', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'cbd833c2-bcbf-4bce-9612-d089559cf30f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('cbd833c2-bcbf-4bce-9612-d089559cf30f', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'c231632a-1806-4b9f-a6cd-5c45d639366f';
DELETE FROM overture_poi_type WHERE overture_id = 'c231632a-1806-4b9f-a6cd-5c45d639366f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c231632a-1806-4b9f-a6cd-5c45d639366f', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c231632a-1806-4b9f-a6cd-5c45d639366f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c231632a-1806-4b9f-a6cd-5c45d639366f', 'store_kind', 'home');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '5223e3fe-be24-493d-895a-794bbcd2322a';
DELETE FROM overture_poi_type WHERE overture_id = '5223e3fe-be24-493d-895a-794bbcd2322a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5223e3fe-be24-493d-895a-794bbcd2322a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5223e3fe-be24-493d-895a-794bbcd2322a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('5223e3fe-be24-493d-895a-794bbcd2322a', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '1d82bc86-1270-42d8-81e1-b8b388ed13be';
DELETE FROM overture_poi_type WHERE overture_id = '1d82bc86-1270-42d8-81e1-b8b388ed13be';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1d82bc86-1270-42d8-81e1-b8b388ed13be', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '1d82bc86-1270-42d8-81e1-b8b388ed13be' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('1d82bc86-1270-42d8-81e1-b8b388ed13be', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'hairdresser', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f63ca2f6-07e6-4033-8d70-f4f76138ad14';
DELETE FROM overture_poi_type WHERE overture_id = 'f63ca2f6-07e6-4033-8d70-f4f76138ad14';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f63ca2f6-07e6-4033-8d70-f4f76138ad14', 'hairdresser', 0), ('f63ca2f6-07e6-4033-8d70-f4f76138ad14', 'salon', 1);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f63ca2f6-07e6-4033-8d70-f4f76138ad14' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '914d5cb0-c46a-4e28-998a-cd1fd326b677';
DELETE FROM overture_poi_type WHERE overture_id = '914d5cb0-c46a-4e28-998a-cd1fd326b677';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('914d5cb0-c46a-4e28-998a-cd1fd326b677', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '914d5cb0-c46a-4e28-998a-cd1fd326b677' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '76a70571-8e1c-496d-bb47-e731c32f1f1e';
DELETE FROM overture_poi_type WHERE overture_id = '76a70571-8e1c-496d-bb47-e731c32f1f1e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('76a70571-8e1c-496d-bb47-e731c32f1f1e', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '76a70571-8e1c-496d-bb47-e731c32f1f1e' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('76a70571-8e1c-496d-bb47-e731c32f1f1e', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'bakery', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'bb13151f-047c-4008-ad8f-caa89b6442db';
DELETE FROM overture_poi_type WHERE overture_id = 'bb13151f-047c-4008-ad8f-caa89b6442db';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bb13151f-047c-4008-ad8f-caa89b6442db', 'bakery', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'bb13151f-047c-4008-ad8f-caa89b6442db' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '52b13061-6290-486c-8558-4c9f70e9c683';
DELETE FROM overture_poi_type WHERE overture_id = '52b13061-6290-486c-8558-4c9f70e9c683';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('52b13061-6290-486c-8558-4c9f70e9c683', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '52b13061-6290-486c-8558-4c9f70e9c683' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('52b13061-6290-486c-8558-4c9f70e9c683', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'ff38f548-780d-49dc-9eb1-01717c175000';
DELETE FROM overture_poi_type WHERE overture_id = 'ff38f548-780d-49dc-9eb1-01717c175000';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ff38f548-780d-49dc-9eb1-01717c175000', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ff38f548-780d-49dc-9eb1-01717c175000' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a4e1cf63-3992-47a9-b351-5ee9fcb585d9';
DELETE FROM overture_poi_type WHERE overture_id = 'a4e1cf63-3992-47a9-b351-5ee9fcb585d9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a4e1cf63-3992-47a9-b351-5ee9fcb585d9', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a4e1cf63-3992-47a9-b351-5ee9fcb585d9' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a4e1cf63-3992-47a9-b351-5ee9fcb585d9', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'ba0ca10f-2713-42d4-8051-0b7ce2f0df64';
DELETE FROM overture_poi_type WHERE overture_id = 'ba0ca10f-2713-42d4-8051-0b7ce2f0df64';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ba0ca10f-2713-42d4-8051-0b7ce2f0df64', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ba0ca10f-2713-42d4-8051-0b7ce2f0df64' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('ba0ca10f-2713-42d4-8051-0b7ce2f0df64', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '435f8354-b025-425d-9aac-1e38841f92d0';
DELETE FROM overture_poi_type WHERE overture_id = '435f8354-b025-425d-9aac-1e38841f92d0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('435f8354-b025-425d-9aac-1e38841f92d0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '435f8354-b025-425d-9aac-1e38841f92d0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('435f8354-b025-425d-9aac-1e38841f92d0', 'store_kind', 'fashion_accessories');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '92d0bb47-71e3-4ff8-a958-6cd24a198a24';
DELETE FROM overture_poi_type WHERE overture_id = '92d0bb47-71e3-4ff8-a958-6cd24a198a24';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('92d0bb47-71e3-4ff8-a958-6cd24a198a24', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '92d0bb47-71e3-4ff8-a958-6cd24a198a24' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('92d0bb47-71e3-4ff8-a958-6cd24a198a24', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '0e3880eb-33e6-4e8f-9c1e-20d39181cbc8';
DELETE FROM overture_poi_type WHERE overture_id = '0e3880eb-33e6-4e8f-9c1e-20d39181cbc8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0e3880eb-33e6-4e8f-9c1e-20d39181cbc8', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '0e3880eb-33e6-4e8f-9c1e-20d39181cbc8' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('0e3880eb-33e6-4e8f-9c1e-20d39181cbc8', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'nail_salon', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '1bfba746-f1b4-4269-a308-a03a7a53f0e6';
DELETE FROM overture_poi_type WHERE overture_id = '1bfba746-f1b4-4269-a308-a03a7a53f0e6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1bfba746-f1b4-4269-a308-a03a7a53f0e6', 'nail_salon', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '1bfba746-f1b4-4269-a308-a03a7a53f0e6' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'cafe', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '30341c06-5db2-4d57-9ec7-46aa768fcec1';
DELETE FROM overture_poi_type WHERE overture_id = '30341c06-5db2-4d57-9ec7-46aa768fcec1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('30341c06-5db2-4d57-9ec7-46aa768fcec1', 'cafe', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '30341c06-5db2-4d57-9ec7-46aa768fcec1' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f9306476-aa71-41c3-8f7e-9e4def00f56d';
DELETE FROM overture_poi_type WHERE overture_id = 'f9306476-aa71-41c3-8f7e-9e4def00f56d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f9306476-aa71-41c3-8f7e-9e4def00f56d', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f9306476-aa71-41c3-8f7e-9e4def00f56d' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'b3b4309b-d23f-4d54-9bd8-d9e7a06ba921';
DELETE FROM overture_poi_type WHERE overture_id = 'b3b4309b-d23f-4d54-9bd8-d9e7a06ba921';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b3b4309b-d23f-4d54-9bd8-d9e7a06ba921', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b3b4309b-d23f-4d54-9bd8-d9e7a06ba921' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('b3b4309b-d23f-4d54-9bd8-d9e7a06ba921', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'b4110c03-6bbd-4ea2-9817-3b9a357d6c6c';
DELETE FROM overture_poi_type WHERE overture_id = 'b4110c03-6bbd-4ea2-9817-3b9a357d6c6c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b4110c03-6bbd-4ea2-9817-3b9a357d6c6c', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b4110c03-6bbd-4ea2-9817-3b9a357d6c6c' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'eba72b6d-340c-4e7f-9ef0-711044cc3e9e';
DELETE FROM overture_poi_type WHERE overture_id = 'eba72b6d-340c-4e7f-9ef0-711044cc3e9e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eba72b6d-340c-4e7f-9ef0-711044cc3e9e', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'eba72b6d-340c-4e7f-9ef0-711044cc3e9e' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('eba72b6d-340c-4e7f-9ef0-711044cc3e9e', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'a83be4b7-0b88-4eb5-801a-2ebfad723506';
DELETE FROM overture_poi_type WHERE overture_id = 'a83be4b7-0b88-4eb5-801a-2ebfad723506';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a83be4b7-0b88-4eb5-801a-2ebfad723506', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a83be4b7-0b88-4eb5-801a-2ebfad723506' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a83be4b7-0b88-4eb5-801a-2ebfad723506', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'f6798d89-d22f-4160-b5b7-c2ec498fe55c';
DELETE FROM overture_poi_type WHERE overture_id = 'f6798d89-d22f-4160-b5b7-c2ec498fe55c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f6798d89-d22f-4160-b5b7-c2ec498fe55c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f6798d89-d22f-4160-b5b7-c2ec498fe55c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f6798d89-d22f-4160-b5b7-c2ec498fe55c', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '255479b1-e070-4072-8405-92e33cc9da3c';
DELETE FROM overture_poi_type WHERE overture_id = '255479b1-e070-4072-8405-92e33cc9da3c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('255479b1-e070-4072-8405-92e33cc9da3c', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '255479b1-e070-4072-8405-92e33cc9da3c' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '4fb99cc4-ee71-474b-bb3e-926959efe3c0';
DELETE FROM overture_poi_type WHERE overture_id = '4fb99cc4-ee71-474b-bb3e-926959efe3c0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4fb99cc4-ee71-474b-bb3e-926959efe3c0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '4fb99cc4-ee71-474b-bb3e-926959efe3c0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('4fb99cc4-ee71-474b-bb3e-926959efe3c0', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a0249e3f-0afa-4d8c-81be-b9dd95d330d3';
DELETE FROM overture_poi_type WHERE overture_id = 'a0249e3f-0afa-4d8c-81be-b9dd95d330d3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a0249e3f-0afa-4d8c-81be-b9dd95d330d3', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a0249e3f-0afa-4d8c-81be-b9dd95d330d3' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '0ffe7d5f-c1b3-43f5-b356-58038ef7be9e';
DELETE FROM overture_poi_type WHERE overture_id = '0ffe7d5f-c1b3-43f5-b356-58038ef7be9e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0ffe7d5f-c1b3-43f5-b356-58038ef7be9e', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '0ffe7d5f-c1b3-43f5-b356-58038ef7be9e' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '0ecc4367-3ffc-4304-b151-2e1e863115a9';
DELETE FROM overture_poi_type WHERE overture_id = '0ecc4367-3ffc-4304-b151-2e1e863115a9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0ecc4367-3ffc-4304-b151-2e1e863115a9', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '0ecc4367-3ffc-4304-b151-2e1e863115a9' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '7aaa812a-40e7-43d7-b3a0-d94ba699ab11';
DELETE FROM overture_poi_type WHERE overture_id = '7aaa812a-40e7-43d7-b3a0-d94ba699ab11';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7aaa812a-40e7-43d7-b3a0-d94ba699ab11', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7aaa812a-40e7-43d7-b3a0-d94ba699ab11' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '9cf87e14-36d6-4e43-be52-fe721a29f4ad';
DELETE FROM overture_poi_type WHERE overture_id = '9cf87e14-36d6-4e43-be52-fe721a29f4ad';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9cf87e14-36d6-4e43-be52-fe721a29f4ad', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9cf87e14-36d6-4e43-be52-fe721a29f4ad' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('9cf87e14-36d6-4e43-be52-fe721a29f4ad', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '3b12181a-989e-463f-97e8-aa70facc2589';
DELETE FROM overture_poi_type WHERE overture_id = '3b12181a-989e-463f-97e8-aa70facc2589';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3b12181a-989e-463f-97e8-aa70facc2589', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3b12181a-989e-463f-97e8-aa70facc2589' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('3b12181a-989e-463f-97e8-aa70facc2589', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '0e1b0dc7-d00d-4f0b-b775-805c8bdf4f98';
DELETE FROM overture_poi_type WHERE overture_id = '0e1b0dc7-d00d-4f0b-b775-805c8bdf4f98';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0e1b0dc7-d00d-4f0b-b775-805c8bdf4f98', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '0e1b0dc7-d00d-4f0b-b775-805c8bdf4f98' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('0e1b0dc7-d00d-4f0b-b775-805c8bdf4f98', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '262fec97-0bd4-4450-8123-4e5a9380a1c5';
DELETE FROM overture_poi_type WHERE overture_id = '262fec97-0bd4-4450-8123-4e5a9380a1c5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('262fec97-0bd4-4450-8123-4e5a9380a1c5', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '262fec97-0bd4-4450-8123-4e5a9380a1c5' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('262fec97-0bd4-4450-8123-4e5a9380a1c5', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '6a1e6bc0-c0b8-479f-98c0-0143a2ea2bb2';
DELETE FROM overture_poi_type WHERE overture_id = '6a1e6bc0-c0b8-479f-98c0-0143a2ea2bb2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6a1e6bc0-c0b8-479f-98c0-0143a2ea2bb2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6a1e6bc0-c0b8-479f-98c0-0143a2ea2bb2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('6a1e6bc0-c0b8-479f-98c0-0143a2ea2bb2', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'd9cc37f3-8f1a-4506-ae83-91214e85e9ad';
DELETE FROM overture_poi_type WHERE overture_id = 'd9cc37f3-8f1a-4506-ae83-91214e85e9ad';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d9cc37f3-8f1a-4506-ae83-91214e85e9ad', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd9cc37f3-8f1a-4506-ae83-91214e85e9ad' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d9cc37f3-8f1a-4506-ae83-91214e85e9ad', 'store_kind', 'handbag');
UPDATE overture_poi SET primary_poi_type = 'hairdresser', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'f4a27ec5-9b72-43f3-974f-ae0c2c17ed2a';
DELETE FROM overture_poi_type WHERE overture_id = 'f4a27ec5-9b72-43f3-974f-ae0c2c17ed2a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f4a27ec5-9b72-43f3-974f-ae0c2c17ed2a', 'hairdresser', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f4a27ec5-9b72-43f3-974f-ae0c2c17ed2a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'a90c52ee-0f1f-4a0c-82a4-d2745809fe1c';
DELETE FROM overture_poi_type WHERE overture_id = 'a90c52ee-0f1f-4a0c-82a4-d2745809fe1c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a90c52ee-0f1f-4a0c-82a4-d2745809fe1c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a90c52ee-0f1f-4a0c-82a4-d2745809fe1c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a90c52ee-0f1f-4a0c-82a4-d2745809fe1c', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '9aaba46b-aa51-4d14-8e66-058f7a6d0b02';
DELETE FROM overture_poi_type WHERE overture_id = '9aaba46b-aa51-4d14-8e66-058f7a6d0b02';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9aaba46b-aa51-4d14-8e66-058f7a6d0b02', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9aaba46b-aa51-4d14-8e66-058f7a6d0b02' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('9aaba46b-aa51-4d14-8e66-058f7a6d0b02', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'cafe', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'faf8fb93-169b-47c4-9b08-f3d16d805013';
DELETE FROM overture_poi_type WHERE overture_id = 'faf8fb93-169b-47c4-9b08-f3d16d805013';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('faf8fb93-169b-47c4-9b08-f3d16d805013', 'cafe', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'faf8fb93-169b-47c4-9b08-f3d16d805013' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f291bce9-5cae-4c2d-9963-78e353d96acb';
DELETE FROM overture_poi_type WHERE overture_id = 'f291bce9-5cae-4c2d-9963-78e353d96acb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f291bce9-5cae-4c2d-9963-78e353d96acb', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f291bce9-5cae-4c2d-9963-78e353d96acb' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f291bce9-5cae-4c2d-9963-78e353d96acb', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'e7a9ace2-ae21-4e72-91ec-cf3b96a7a7d6';
DELETE FROM overture_poi_type WHERE overture_id = 'e7a9ace2-ae21-4e72-91ec-cf3b96a7a7d6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e7a9ace2-ae21-4e72-91ec-cf3b96a7a7d6', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e7a9ace2-ae21-4e72-91ec-cf3b96a7a7d6' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e7a9ace2-ae21-4e72-91ec-cf3b96a7a7d6', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '69e3c97e-1559-4249-94e9-9295ad3e5277';
DELETE FROM overture_poi_type WHERE overture_id = '69e3c97e-1559-4249-94e9-9295ad3e5277';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('69e3c97e-1559-4249-94e9-9295ad3e5277', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '69e3c97e-1559-4249-94e9-9295ad3e5277' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('69e3c97e-1559-4249-94e9-9295ad3e5277', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '482127bf-828e-4c45-b8df-1a45e7270179';
DELETE FROM overture_poi_type WHERE overture_id = '482127bf-828e-4c45-b8df-1a45e7270179';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('482127bf-828e-4c45-b8df-1a45e7270179', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '482127bf-828e-4c45-b8df-1a45e7270179' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'cafe', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'e581f858-ff98-4ee5-bffa-aacee91a3ea7';
DELETE FROM overture_poi_type WHERE overture_id = 'e581f858-ff98-4ee5-bffa-aacee91a3ea7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e581f858-ff98-4ee5-bffa-aacee91a3ea7', 'cafe', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e581f858-ff98-4ee5-bffa-aacee91a3ea7' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '73d2ad69-9115-4844-a70b-5ab28188c677';
DELETE FROM overture_poi_type WHERE overture_id = '73d2ad69-9115-4844-a70b-5ab28188c677';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('73d2ad69-9115-4844-a70b-5ab28188c677', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '73d2ad69-9115-4844-a70b-5ab28188c677' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('73d2ad69-9115-4844-a70b-5ab28188c677', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '8274474d-1e2c-47b5-a21d-7a4406552df0';
DELETE FROM overture_poi_type WHERE overture_id = '8274474d-1e2c-47b5-a21d-7a4406552df0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8274474d-1e2c-47b5-a21d-7a4406552df0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8274474d-1e2c-47b5-a21d-7a4406552df0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('8274474d-1e2c-47b5-a21d-7a4406552df0', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '23fcff14-f2e9-43c7-8e72-f48a01284aa2';
DELETE FROM overture_poi_type WHERE overture_id = '23fcff14-f2e9-43c7-8e72-f48a01284aa2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('23fcff14-f2e9-43c7-8e72-f48a01284aa2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '23fcff14-f2e9-43c7-8e72-f48a01284aa2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('23fcff14-f2e9-43c7-8e72-f48a01284aa2', 'store_kind', 'watch');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '09d8c79d-7857-480b-b377-490db32cab53';
DELETE FROM overture_poi_type WHERE overture_id = '09d8c79d-7857-480b-b377-490db32cab53';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('09d8c79d-7857-480b-b377-490db32cab53', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '09d8c79d-7857-480b-b377-490db32cab53' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('09d8c79d-7857-480b-b377-490db32cab53', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '879cdeb3-ef03-4cad-911a-a33d5c116414';
DELETE FROM overture_poi_type WHERE overture_id = '879cdeb3-ef03-4cad-911a-a33d5c116414';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('879cdeb3-ef03-4cad-911a-a33d5c116414', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '879cdeb3-ef03-4cad-911a-a33d5c116414' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('879cdeb3-ef03-4cad-911a-a33d5c116414', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'df56eede-4b0f-407a-8c40-120419fbd051';
DELETE FROM overture_poi_type WHERE overture_id = 'df56eede-4b0f-407a-8c40-120419fbd051';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('df56eede-4b0f-407a-8c40-120419fbd051', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'df56eede-4b0f-407a-8c40-120419fbd051' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('df56eede-4b0f-407a-8c40-120419fbd051', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '354850f3-1ed8-4028-9595-66d379e09ae1';
DELETE FROM overture_poi_type WHERE overture_id = '354850f3-1ed8-4028-9595-66d379e09ae1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('354850f3-1ed8-4028-9595-66d379e09ae1', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '354850f3-1ed8-4028-9595-66d379e09ae1' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('354850f3-1ed8-4028-9595-66d379e09ae1', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '2a2e29d8-06d0-4e80-a38e-2dee253f4a5c';
DELETE FROM overture_poi_type WHERE overture_id = '2a2e29d8-06d0-4e80-a38e-2dee253f4a5c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2a2e29d8-06d0-4e80-a38e-2dee253f4a5c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '2a2e29d8-06d0-4e80-a38e-2dee253f4a5c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2a2e29d8-06d0-4e80-a38e-2dee253f4a5c', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c5023905-9cb7-4aef-9e7b-2aafb27973d7';
DELETE FROM overture_poi_type WHERE overture_id = 'c5023905-9cb7-4aef-9e7b-2aafb27973d7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c5023905-9cb7-4aef-9e7b-2aafb27973d7', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c5023905-9cb7-4aef-9e7b-2aafb27973d7' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c5023905-9cb7-4aef-9e7b-2aafb27973d7', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '72568444-1854-40c1-b822-1220095a195d';
DELETE FROM overture_poi_type WHERE overture_id = '72568444-1854-40c1-b822-1220095a195d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('72568444-1854-40c1-b822-1220095a195d', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '72568444-1854-40c1-b822-1220095a195d' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '58325cc4-a52f-4be8-8785-0f955a81eace';
DELETE FROM overture_poi_type WHERE overture_id = '58325cc4-a52f-4be8-8785-0f955a81eace';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('58325cc4-a52f-4be8-8785-0f955a81eace', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '58325cc4-a52f-4be8-8785-0f955a81eace' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('58325cc4-a52f-4be8-8785-0f955a81eace', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'drugstore', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '1984ac2f-fba1-4101-a0a2-291ca316d368';
DELETE FROM overture_poi_type WHERE overture_id = '1984ac2f-fba1-4101-a0a2-291ca316d368';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1984ac2f-fba1-4101-a0a2-291ca316d368', 'drugstore', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '1984ac2f-fba1-4101-a0a2-291ca316d368' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'nail_salon', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '7a980444-ae18-4b51-9b55-a57fbf895b8b';
DELETE FROM overture_poi_type WHERE overture_id = '7a980444-ae18-4b51-9b55-a57fbf895b8b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7a980444-ae18-4b51-9b55-a57fbf895b8b', 'nail_salon', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7a980444-ae18-4b51-9b55-a57fbf895b8b' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'ebfb6672-a9cb-4fab-9428-fd7d62c5ccb2';
DELETE FROM overture_poi_type WHERE overture_id = 'ebfb6672-a9cb-4fab-9428-fd7d62c5ccb2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ebfb6672-a9cb-4fab-9428-fd7d62c5ccb2', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ebfb6672-a9cb-4fab-9428-fd7d62c5ccb2' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'phone_repair', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '2714b44e-d3b8-4a1b-a22a-259d08dd7b88';
DELETE FROM overture_poi_type WHERE overture_id = '2714b44e-d3b8-4a1b-a22a-259d08dd7b88';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2714b44e-d3b8-4a1b-a22a-259d08dd7b88', 'phone_repair', 0), ('2714b44e-d3b8-4a1b-a22a-259d08dd7b88', 'store', 1);
DELETE FROM overture_poi_attribute WHERE overture_id = '2714b44e-d3b8-4a1b-a22a-259d08dd7b88' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2714b44e-d3b8-4a1b-a22a-259d08dd7b88', 'store_kind', 'electronics');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '9712c32e-256e-419e-8916-510d8180e434';
DELETE FROM overture_poi_type WHERE overture_id = '9712c32e-256e-419e-8916-510d8180e434';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9712c32e-256e-419e-8916-510d8180e434', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9712c32e-256e-419e-8916-510d8180e434' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('9712c32e-256e-419e-8916-510d8180e434', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '50b72f40-024c-4943-9aed-e177e03b9925';
DELETE FROM overture_poi_type WHERE overture_id = '50b72f40-024c-4943-9aed-e177e03b9925';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('50b72f40-024c-4943-9aed-e177e03b9925', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '50b72f40-024c-4943-9aed-e177e03b9925' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('50b72f40-024c-4943-9aed-e177e03b9925', 'store_kind', 'clothing');
UPDATE curated_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:way/992545796';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:way/992545796' AND dimension IN ('store_kind', 'poi_type');
UPDATE curated_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/9170406281';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/9170406281' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('osm:node/9170406281', 'store_kind', 'pet');
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) VALUES
('mall:cascaishopping:inspiral', 'community', '@Inspiral', 'inspiral', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:inspiral', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:2-life', 'community', '2 Life', '2 life', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:2-life', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:a-100', 'community', 'A-100', 'a 100', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:a-100', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:acai-natura', 'community', 'Açaí Natura', 'acai natura', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:acai-natura', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:acium', 'community', 'ACIUM', 'acium', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:acium', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:activobank', 'community', 'ACTIVOBANK', 'activobank', 38.7383316, -9.3999696, 'eyck6h55h', 'bank', 'ActivoBank', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:activobank', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:agencia-abreu', 'community', 'AGÊNCIA ABREU', 'agencia abreu', 38.738281, -9.4001574, 'eyck6h54b', 'travel_agency', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:agencia-abreu', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:alhos-bugalhos', 'community', 'Alhos & Bugalhos', 'alhos bugalhos', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:alhos-bugalhos', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:allways', 'community', 'Allways', 'allways', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:allways', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:andre-opticas', 'community', 'ANDRÉ ÓPTICAS', 'andre opticas', 38.7385125, -9.398459, 'eyck6hhk0', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:andre-opticas', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:arcadia-casa-do-chocolate', 'community', 'Arcádia – Casa do Chocolate', 'arcadia casa do chocolate', 38.7383938, -9.3984519, 'eyck6hh78', 'bakery', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:arcadia-casa-do-chocolate', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:awa-massage', 'community', 'AWA MASSAGE', 'awa massage', 38.7383938, -9.3984519, 'eyck6hh78', 'spa', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:awa-massage', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:balcao-loja-cascais', 'community', 'BALCÃO LOJA CASCAIS', 'balcao loja cascais', 38.7383938, -9.3984519, 'eyck6hh78', 'local_government_office', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:balcao-loja-cascais', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:be-u', 'community', 'BE.U', 'be u', 38.7383938, -9.3984519, 'eyck6hh78', 'supermarket', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:be-u', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:beontime', 'community', 'BEONTIME', 'beontime', 38.7383477, -9.3984502, 'eyck6hh70', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:beontime', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:bifanas-de-vendas-novas', 'community', 'Bifanas de Vendas Novas', 'bifanas de vendas novas', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:bifanas-de-vendas-novas', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:bota-minuto', 'community', 'BOTA MINUTO', 'bota minuto', 38.7384098, -9.4001009, 'eyck6h559', 'shoe_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:bota-minuto', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:brownie', 'community', 'Brownie', 'brownie', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:brownie', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:bstrong', 'community', 'BSTRONG', 'bstrong', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:bstrong', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:by-velcheva', 'community', 'BY VELCHEVA', 'by velcheva', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:by-velcheva', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:cascais-kitchen', 'community', 'Cascais Kitchen', 'cascais kitchen', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:cascais-kitchen', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:cata-vassalo', 'community', 'CATA VASSALO', 'cata vassalo', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:cata-vassalo', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:chicco', 'community', 'CHICCO', 'chicco', 38.7381486, -9.3994698, 'eyck6h5d0', 'store', 'Chicco', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:chicco', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:clinica-fnac', 'community', 'CLÍNICA FNAC', 'clinica fnac', 38.737852, -9.4006525, 'eyck6h48k', 'phone_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:clinica-fnac', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:conforama', 'community', 'CONFORAMA', 'conforama', 38.7383695, -9.4010974, 'eyck6h476', 'store', 'Conforama', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:conforama', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:copimatica', 'community', 'Copimática', 'copimatica', 38.7384293, -9.4000455, 'eyck6h55e', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:copimatica', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:cortefiel', 'community', 'CORTEFIEL', 'cortefiel', 38.7383938, -9.3984519, 'eyck6hh78', 'store', 'Cortefiel', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:cortefiel', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:decenio', 'community', 'DECENIO', 'decenio', 38.7383938, -9.3984519, 'eyck6hh78', 'store', 'Decenio', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:decenio', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:druni', 'community', 'DRUNI', 'druni', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:druni', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:equivalenza', 'community', 'EQUIVALENZA', 'equivalenza', 38.7383035, -9.3984338, 'eyck6hh6b', 'store', 'Equivalenza', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:equivalenza', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:era-oriental', 'community', 'ERA ORIENTAL', 'era oriental', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:era-oriental', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:ericeira-surf-skate', 'community', 'ERICEIRA SURF & SKATE', 'ericeira surf skate', 38.7381939, -9.3993603, 'eyck6h5d7', 'store', 'Ericeira Surf & Skate', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:ericeira-surf-skate', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:fabric-store', 'community', 'Fabric Store', 'fabric store', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:fabric-store', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:farmacia-tanara', 'community', 'FARMÁCIA TANARA', 'farmacia tanara', 38.7383938, -9.3984519, 'eyck6hh78', 'pharmacy', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:farmacia-tanara', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:favorite-people', 'community', 'FAVORITE PEOPLE', 'favorite people', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:favorite-people', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:fotosport', 'community', 'FOTOSPORT', 'fotosport', 38.7382632, -9.3988258, 'eyck6h5fx', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:fotosport', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:galapito-gifts', 'community', 'Galapito Gifts', 'galapito gifts', 38.7383401, -9.3990502, 'eyck6h5g4', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:galapito-gifts', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:gant', 'community', 'GANT', 'gant', 38.7383938, -9.3984519, 'eyck6hh78', 'store', 'Gant', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:gant', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:giorno', 'community', 'GIORNO', 'giorno', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:giorno', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:giovanni-galli', 'community', 'GIOVANNI GALLI', 'giovanni galli', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:giovanni-galli', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:guess', 'community', 'GUESS', 'guess', 38.7389789, -9.3986472, 'eyck6hhng', 'store', 'Guess', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:guess', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:h3-new-hamburgology', 'community', 'H3 – NEW HAMBURGOLOGY', 'h3 new hamburgology', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', 'H3', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:h3-new-hamburgology', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:healthy-nails', 'community', 'Healthy Nails', 'healthy nails', 38.7383938, -9.3984519, 'eyck6hh78', 'nail_salon', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:healthy-nails', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:heydoc', 'community', 'HeyDoc', 'heydoc', 38.7383938, -9.3984519, 'eyck6hh78', 'clinic', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:heydoc', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:hoss-intropia', 'community', 'HOSS INTROPIA', 'hoss intropia', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:hoss-intropia', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:hummus-bar', 'community', 'HUMMUS BAR', 'hummus bar', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:hummus-bar', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:ikea-estudio-de-planificacao-e-encomenda', 'community', 'IKEA – ESTÚDIO DE PLANIFICAÇÃO E ENCOMENDA', 'ikea estudio de planificacao e encomenda', 38.7383938, -9.3984519, 'eyck6hh78', 'store', 'IKEA', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:ikea-estudio-de-planificacao-e-encomenda', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:iservices', 'community', 'ISERVICES', 'iservices', 38.7383938, -9.3984519, 'eyck6hh78', 'phone_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:iservices', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:iuman-intimissimi-uomo', 'community', 'IUMAN intimissimi uomo', 'iuman intimissimi uomo', 38.7388613, -9.3994926, 'eyck6h5qp', 'store', 'Intimissimi', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:iuman-intimissimi-uomo', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:joaquim-chaves-saude-clinica-de-cascais', 'community', 'JOAQUIM CHAVES SAÚDE CLÍNICA DE CASCAIS', 'joaquim chaves saude clinica de cascais', 38.7380787, -9.3976551, 'eyck6hhcd', 'clinic', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:joaquim-chaves-saude-clinica-de-cascais', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:jrn-docarias', 'community', 'JRN DOÇARIAS', 'jrn docarias', 38.7383938, -9.3984519, 'eyck6hh78', 'bakery', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:jrn-docarias', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:kids-r', 'community', 'Kids R', 'kids r', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:kids-r', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:laderach', 'community', 'LÄDERACH', 'laderach', 38.7383938, -9.3984519, 'eyck6hh78', 'bakery', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:laderach', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:leitaria-da-quinta-do-paco', 'community', 'LEITARIA DA QUINTA DO PAÇO', 'leitaria da quinta do paco', 38.7383938, -9.3984519, 'eyck6hh78', 'bakery', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:leitaria-da-quinta-do-paco', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:lion-of-porches', 'community', 'LION OF PORCHES', 'lion of porches', 38.7383938, -9.3984519, 'eyck6hh78', 'store', 'Lion of Porches', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:lion-of-porches', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:loja-verde-oficial-store', 'community', 'LOJA VERDE OFICIAL STORE', 'loja verde oficial store', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:loja-verde-oficial-store', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:loon', 'community', 'LOON', 'loon', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:loon', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:magnolia-silver-jewellery', 'community', 'MAGNOLIA SILVER JEWELLERY', 'magnolia silver jewellery', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:magnolia-silver-jewellery', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:mister-minit', 'community', 'MISTER MINIT', 'mister minit', 38.7381867, -9.3991641, 'eyck6h5dr', 'shoe_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:mister-minit', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:mo', 'community', 'MO', 'mo', 38.7377946, -9.3983549, 'eyck6hh24', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:mo', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:mr-parking', 'community', 'Mr. Parking', 'mr parking', 38.7383938, -9.3984519, 'eyck6hh78', 'car_wash', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:mr-parking', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:myforce', 'community', 'MyForce', 'myforce', 38.7383938, -9.3984519, 'eyck6hh78', 'car_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:myforce', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:nails4us', 'community', 'NAILS4US', 'nails4us', 38.7383938, -9.3984519, 'eyck6hh78', 'nail_salon', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:nails4us', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:natura', 'community', 'NATURA', 'natura', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:natura', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:naturapura', 'community', 'NATURAPURA', 'naturapura', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:naturapura', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:nood', 'community', 'NOOD', 'nood', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:nood', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:nova-cambios', 'community', 'NOVA CÂMBIOS', 'nova cambios', 38.7381318, -9.3993114, 'eyck6h59u', 'currency_exchange', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:nova-cambios', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:o-boticario', 'community', 'O BOTICÁRIO', 'o boticario', 38.7383536, -9.3997962, 'eyck6h572', 'store', 'O Boticário', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:o-boticario', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:o-lisboeta', 'community', 'O Lisboeta', 'o lisboeta', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:o-lisboeta', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:o-passe', 'community', 'O PASSE', 'o passe', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:o-passe', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:oakberry', 'community', 'OAKBERRY', 'oakberry', 38.7383938, -9.3984519, 'eyck6hh78', 'juice', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:oakberry', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:one', 'community', 'ONE', 'one', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:one', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:oro-vivo', 'community', 'ORO VIVO', 'oro vivo', 38.738138, -9.3998345, 'eyck6h54p', 'store', 'Oro Vivo', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:oro-vivo', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:paez', 'community', 'PAEZ', 'paez', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:paez', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:pedro-del-hierro', 'community', 'PEDRO DEL HIERRO', 'pedro del hierro', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:pedro-del-hierro', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:perfumes-companhia', 'community', 'PERFUMES & COMPANHIA', 'perfumes companhia', 38.7383661, -9.4005085, 'eyck6h4g2', 'store', 'Perfumes & Companhia', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:perfumes-companhia', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:pluricosmetica', 'community', 'PLURICOSMÉTICA', 'pluricosmetica', 38.7382646, -9.398472, 'eyck6hh4x', 'store', 'Pluricosmética', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:pluricosmetica', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:portugalia', 'community', 'PORTUGÁLIA', 'portugalia', 38.7384112, -9.3976287, 'eyck6hhge', 'restaurant', 'Portugália', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:portugalia', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:prisma', 'community', 'Prisma', 'prisma', 38.7382755, -9.3982404, 'eyck6hh6v', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:prisma', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:quatro-patas', 'community', 'QUATRO PATAS', 'quatro patas', 38.7384836, -9.3999651, 'eyck6h5hh', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:quatro-patas', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:sabor-gaucho', 'community', 'SABOR GAUCHO', 'sabor gaucho', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:sabor-gaucho', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:samsung', 'community', 'Samsung', 'samsung', 38.7383569, -9.3997242, 'eyck6h576', 'store', 'Samsung', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:samsung', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:santini', 'community', 'SANTINI', 'santini', 38.7383938, -9.3984519, 'eyck6hh78', 'ice_cream', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:santini', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:seaside', 'community', 'SEASIDE', 'seaside', 38.7383938, -9.3984519, 'eyck6hh78', 'store', 'Seaside', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:seaside', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:sical', 'community', 'SICAL', 'sical', 38.7382602, -9.3983011, 'eyck6hh6e', 'cafe', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:sical', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:smashville', 'community', 'SMASHVILLE', 'smashville', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:smashville', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:smoll-republic', 'community', 'SMOLL REPUBLIC', 'smoll republic', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:smoll-republic', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:sn-flowers-design', 'community', 'SN Flowers Design', 'sn flowers design', 38.7383938, -9.3984519, 'eyck6hh78', 'florist', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:sn-flowers-design', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:starwash', 'community', 'Starwash', 'starwash', 38.7383938, -9.3984519, 'eyck6hh78', 'car_wash', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:starwash', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:steve-madden', 'community', 'Steve Madden', 'steve madden', 38.7388562, -9.3988548, 'eyck6h5yn', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:steve-madden', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:stradivarius', 'community', 'STRADIVARIUS', 'stradivarius', 38.7387713, -9.4000591, 'eyck6h5jd', 'store', 'Stradivarius', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:stradivarius', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:swarovski', 'community', 'SWAROVSKI', 'swarovski', 38.7384072, -9.3993412, 'eyck6h5ee', 'store', 'Swarovski', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:swarovski', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:taco-bell', 'community', 'Taco Bell', 'taco bell', 38.7385897, -9.3978354, 'eyck6hhsw', 'restaurant', 'Taco Bell', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:taco-bell', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:tempur', 'community', 'Tempur', 'tempur', 38.7384278, -9.4002863, 'eyck6h4gt', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:tempur', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:tomatino', 'community', 'TOMATINO', 'tomatino', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:tomatino', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:top-atlantico', 'community', 'TOP ATLÂNTICO', 'top atlantico', 38.7383938, -9.3984519, 'eyck6hh78', 'travel_agency', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:top-atlantico', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:tous', 'community', 'TOUS', 'tous', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:tous', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:toys-r-us', 'community', 'TOYS “R” US', 'toys r us', 38.7383938, -9.3984519, 'eyck6hh78', 'store', 'Toys"R"Us', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:toys-r-us', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:track-field', 'community', 'TRACK&FIELD', 'track field', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:track-field', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:tre-bambu', 'community', 'Tre-Bambu', 'tre bambu', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:tre-bambu', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:vira-frangos', 'community', 'VIRA FRANGOS', 'vira frangos', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:vira-frangos', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:vista-alegre', 'community', 'VISTA ALEGRE', 'vista alegre', 38.7382563, -9.3989255, 'eyck6h5ft', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:vista-alegre', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:vodafone', 'community', 'VODAFONE', 'vodafone', 38.738263, -9.3986832, 'eyck6hh4d', 'store', 'Vodafone', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:vodafone', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:wang-shifu', 'community', 'WANG SHIFU', 'wang shifu', 38.7383938, -9.3984519, 'eyck6hh78', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:wang-shifu', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:weeel', 'community', 'Weeel', 'weeel', 38.7383938, -9.3984519, 'eyck6hh78', 'ice_cream', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:weeel', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:why-not', 'community', 'WHY NOT', 'why not', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:why-not', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:women-secret', 'community', 'WOMEN’SECRET', 'women secret', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:women-secret', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:woo', 'community', 'WOO', 'woo', 38.7383938, -9.3984519, 'eyck6hh78', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:woo', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:yellow-metric', 'community', 'YELLOW METRIC', 'yellow metric', 38.7383938, -9.3984519, 'eyck6hh78', 'laundry', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:yellow-metric', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:zara-home', 'community', 'ZARA HOME', 'zara home', 38.7387211, -9.3998467, 'eyck6h5jr', 'store', 'Zara Home', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:zara-home', 'ODbL', '2026-12-28', 'kan690-cascaishopping'),
('mall:cascaishopping:zippy', 'community', 'ZIPPY', 'zippy', 38.7388299, -9.3985764, 'eyck6hhnj', 'store', 'Zippy', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:cascaishopping:zippy', 'ODbL', '2026-12-28', 'kan690-cascaishopping')
ON CONFLICT (poi_id) DO NOTHING;
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('mall:cascaishopping:inspiral', 'store_kind', 'phone'),
('mall:cascaishopping:2-life', 'store_kind', 'pawn'),
('mall:cascaishopping:acium', 'store_kind', 'jewelry'),
('mall:cascaishopping:andre-opticas', 'store_kind', 'eyewear_and_optician'),
('mall:cascaishopping:arcadia-casa-do-chocolate', 'poi_type', 'cafe'),
('mall:cascaishopping:beontime', 'store_kind', 'watch'),
('mall:cascaishopping:bota-minuto', 'poi_type', 'locksmith'),
('mall:cascaishopping:brownie', 'store_kind', 'womens_clothing'),
('mall:cascaishopping:bstrong', 'store_kind', 'shoes'),
('mall:cascaishopping:by-velcheva', 'store_kind', 'home'),
('mall:cascaishopping:cata-vassalo', 'store_kind', 'jewelry'),
('mall:cascaishopping:chicco', 'store_kind', 'clothing'),
('mall:cascaishopping:conforama', 'store_kind', 'furniture'),
('mall:cascaishopping:copimatica', 'store_kind', 'copy_shop'),
('mall:cascaishopping:cortefiel', 'store_kind', 'clothing'),
('mall:cascaishopping:decenio', 'store_kind', 'clothing'),
('mall:cascaishopping:druni', 'store_kind', 'beauty'),
('mall:cascaishopping:equivalenza', 'store_kind', 'beauty'),
('mall:cascaishopping:ericeira-surf-skate', 'store_kind', 'sports'),
('mall:cascaishopping:fabric-store', 'store_kind', 'home'),
('mall:cascaishopping:favorite-people', 'store_kind', 'childrens_clothing'),
('mall:cascaishopping:fotosport', 'store_kind', 'photography_store_and_services'),
('mall:cascaishopping:galapito-gifts', 'store_kind', 'fashion_accessories'),
('mall:cascaishopping:gant', 'store_kind', 'clothing'),
('mall:cascaishopping:giovanni-galli', 'store_kind', 'mens_clothing'),
('mall:cascaishopping:guess', 'store_kind', 'clothing'),
('mall:cascaishopping:hoss-intropia', 'store_kind', 'womens_clothing'),
('mall:cascaishopping:ikea-estudio-de-planificacao-e-encomenda', 'store_kind', 'home'),
('mall:cascaishopping:iuman-intimissimi-uomo', 'store_kind', 'mens_clothing'),
('mall:cascaishopping:kids-r', 'store_kind', 'home'),
('mall:cascaishopping:leitaria-da-quinta-do-paco', 'poi_type', 'cafe'),
('mall:cascaishopping:lion-of-porches', 'store_kind', 'clothing'),
('mall:cascaishopping:loja-verde-oficial-store', 'store_kind', 'club_store'),
('mall:cascaishopping:loon', 'store_kind', 'gift'),
('mall:cascaishopping:magnolia-silver-jewellery', 'store_kind', 'jewelry'),
('mall:cascaishopping:mister-minit', 'poi_type', 'locksmith'),
('mall:cascaishopping:mo', 'store_kind', 'clothing'),
('mall:cascaishopping:natura', 'store_kind', 'clothing'),
('mall:cascaishopping:naturapura', 'store_kind', 'childrens_clothing'),
('mall:cascaishopping:o-boticario', 'store_kind', 'beauty'),
('mall:cascaishopping:one', 'store_kind', 'watch'),
('mall:cascaishopping:oro-vivo', 'store_kind', 'jewelry'),
('mall:cascaishopping:paez', 'store_kind', 'shoes'),
('mall:cascaishopping:pedro-del-hierro', 'store_kind', 'womens_clothing'),
('mall:cascaishopping:perfumes-companhia', 'store_kind', 'beauty'),
('mall:cascaishopping:pluricosmetica', 'store_kind', 'beauty'),
('mall:cascaishopping:prisma', 'store_kind', 'newspaper_and_magazines'),
('mall:cascaishopping:quatro-patas', 'store_kind', 'pet'),
('mall:cascaishopping:samsung', 'store_kind', 'electronics'),
('mall:cascaishopping:seaside', 'store_kind', 'shoes'),
('mall:cascaishopping:smoll-republic', 'store_kind', 'jewelry'),
('mall:cascaishopping:steve-madden', 'store_kind', 'shoes'),
('mall:cascaishopping:stradivarius', 'store_kind', 'clothing'),
('mall:cascaishopping:swarovski', 'store_kind', 'jewelry'),
('mall:cascaishopping:tempur', 'store_kind', 'mattress'),
('mall:cascaishopping:tous', 'store_kind', 'jewelry'),
('mall:cascaishopping:toys-r-us', 'store_kind', 'toys'),
('mall:cascaishopping:track-field', 'store_kind', 'sports'),
('mall:cascaishopping:vista-alegre', 'store_kind', 'home'),
('mall:cascaishopping:vodafone', 'store_kind', 'phone'),
('mall:cascaishopping:why-not', 'store_kind', 'clothing'),
('mall:cascaishopping:women-secret', 'store_kind', 'clothing'),
('mall:cascaishopping:woo', 'store_kind', 'phone'),
('mall:cascaishopping:zara-home', 'store_kind', 'home'),
('mall:cascaishopping:zippy', 'store_kind', 'clothing');
