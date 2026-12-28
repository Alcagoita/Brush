-- KAN-690. Alegro Setúbal holds exactly the units its operator lists (read 2026-12-28).
-- Outline way/570795771, buffer 75 m. Written with reconcile_mall_list.py from alegro_setubal.txt.
-- Nothing deleted.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', '9aca0756-567a-488c-8029-4b9860c1945c', 0, 'KAN-690: same shop as listed ''Bershka'', held twice; the other row kept', '2026-12-28'),
  ('overture', '2cbf8ea7-6d27-45c2-a056-df085195b6d5', 0, 'KAN-690: listed ''Mr. Blue'' pinned 311 m outside Alegro Setúbal; the unit is served from a row inside', '2026-12-28'),
  ('overture', '9e3aecad-ee97-4d54-9a72-22fcb35fbe0c', 0, 'KAN-690: listed ''Fnac'' pinned 418 m outside Alegro Setúbal; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'd3c97907-6528-46e3-b00d-dd7e0a6f6d5e', 0, 'KAN-690: listed ''Perfumes & Companhia'' pinned 389 m outside Alegro Setúbal; the unit is served from a row inside', '2026-12-28'),
  ('overture', '1b3d7b70-dff0-478d-817a-e30aecc88d3d', 0, 'KAN-690: not on the Alegro Setúbal tenant list', '2026-12-28'),
  ('overture', '23caa280-0e5e-4753-bf2e-432820e795a0', 0, 'KAN-690: not on the Alegro Setúbal tenant list', '2026-12-28'),
  ('overture', '733eb77a-1dbf-4cc6-a28d-9871ee0d04c8', 0, 'KAN-690: not on the Alegro Setúbal tenant list', '2026-12-28'),
  ('overture', 'a5acfacb-3bce-4f72-802c-25058fcfd798', 0, 'KAN-690: not on the Alegro Setúbal tenant list', '2026-12-28'),
  ('overture', 'b39b3bcf-003d-422b-ad85-39ea8616e294', 0, 'KAN-690: not on the Alegro Setúbal tenant list', '2026-12-28'),
  ('overture', 'ca316975-4b8e-4407-83ce-4f40b8c44306', 0, 'KAN-690: not on the Alegro Setúbal tenant list', '2026-12-28'),
  ('overture', 'ee39c211-0ad7-48fc-92e2-f5a8b5f539bc', 0, 'KAN-690: not on the Alegro Setúbal tenant list', '2026-12-28'),
  ('overture', '14ce974b-09e6-4cf0-90c5-6c12fe3283a5', 0, 'KAN-690: not on the Alegro Setúbal tenant list', '2026-12-28')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Alegro Setúbal tenant list' WHERE status = 'active' AND poi_id = 'fsq:56c0ac67cd10f62ce00a4042';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Alegro Setúbal tenant list' WHERE status = 'active' AND poi_id = 'fsq:58b1fa4158c4d129f8fc8218';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Alegro Setúbal tenant list' WHERE status = 'active' AND poi_id = 'osm:node/13166937644';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Alegro Setúbal tenant list' WHERE status = 'active' AND poi_id = 'fsq:5d74260b996cbd00081332e4';
UPDATE overture_poi SET primary_poi_type = 'laundry', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '5b387cd8-1553-469f-9b5e-e007606701d9';
DELETE FROM overture_poi_type WHERE overture_id = '5b387cd8-1553-469f-9b5e-e007606701d9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5b387cd8-1553-469f-9b5e-e007606701d9', 'laundry', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5b387cd8-1553-469f-9b5e-e007606701d9' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'barber', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '3ed31409-89c5-4374-a542-35c20a7048ee';
DELETE FROM overture_poi_type WHERE overture_id = '3ed31409-89c5-4374-a542-35c20a7048ee';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3ed31409-89c5-4374-a542-35c20a7048ee', 'barber', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3ed31409-89c5-4374-a542-35c20a7048ee' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '25aad180-a212-48e4-8d56-de9f4b3cda19';
DELETE FROM overture_poi_type WHERE overture_id = '25aad180-a212-48e4-8d56-de9f4b3cda19';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('25aad180-a212-48e4-8d56-de9f4b3cda19', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '25aad180-a212-48e4-8d56-de9f4b3cda19' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('25aad180-a212-48e4-8d56-de9f4b3cda19', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'a8821c76-e279-4f9f-aa95-664cb6df1fa5';
DELETE FROM overture_poi_type WHERE overture_id = 'a8821c76-e279-4f9f-aa95-664cb6df1fa5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a8821c76-e279-4f9f-aa95-664cb6df1fa5', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a8821c76-e279-4f9f-aa95-664cb6df1fa5' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a8821c76-e279-4f9f-aa95-664cb6df1fa5', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '46cd5354-ad81-4c96-9d0d-3e2aa5c0ad4a';
DELETE FROM overture_poi_type WHERE overture_id = '46cd5354-ad81-4c96-9d0d-3e2aa5c0ad4a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('46cd5354-ad81-4c96-9d0d-3e2aa5c0ad4a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '46cd5354-ad81-4c96-9d0d-3e2aa5c0ad4a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('46cd5354-ad81-4c96-9d0d-3e2aa5c0ad4a', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'hairdresser', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'ef763b7f-e4cc-4e97-a0b9-8aedded9761d';
DELETE FROM overture_poi_type WHERE overture_id = 'ef763b7f-e4cc-4e97-a0b9-8aedded9761d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ef763b7f-e4cc-4e97-a0b9-8aedded9761d', 'hairdresser', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ef763b7f-e4cc-4e97-a0b9-8aedded9761d' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'movie_theater', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '99e4f62b-0fa4-4c0f-9524-c01779021c25';
DELETE FROM overture_poi_type WHERE overture_id = '99e4f62b-0fa4-4c0f-9524-c01779021c25';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('99e4f62b-0fa4-4c0f-9524-c01779021c25', 'movie_theater', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '99e4f62b-0fa4-4c0f-9524-c01779021c25' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '43531309-665a-4117-add3-8b0a58fdd935';
DELETE FROM overture_poi_type WHERE overture_id = '43531309-665a-4117-add3-8b0a58fdd935';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('43531309-665a-4117-add3-8b0a58fdd935', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '43531309-665a-4117-add3-8b0a58fdd935' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('43531309-665a-4117-add3-8b0a58fdd935', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'pharmacy', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'dbe20ff9-c830-4965-911d-c31251682845';
DELETE FROM overture_poi_type WHERE overture_id = 'dbe20ff9-c830-4965-911d-c31251682845';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dbe20ff9-c830-4965-911d-c31251682845', 'pharmacy', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'dbe20ff9-c830-4965-911d-c31251682845' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '2a573fba-d1ee-4dc2-8ae9-8ea211a4f3ca';
DELETE FROM overture_poi_type WHERE overture_id = '2a573fba-d1ee-4dc2-8ae9-8ea211a4f3ca';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2a573fba-d1ee-4dc2-8ae9-8ea211a4f3ca', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '2a573fba-d1ee-4dc2-8ae9-8ea211a4f3ca' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2a573fba-d1ee-4dc2-8ae9-8ea211a4f3ca', 'store_kind', 'gift');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '00bf2b9e-4309-42e3-8f60-f6cebb5468eb';
DELETE FROM overture_poi_type WHERE overture_id = '00bf2b9e-4309-42e3-8f60-f6cebb5468eb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('00bf2b9e-4309-42e3-8f60-f6cebb5468eb', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '00bf2b9e-4309-42e3-8f60-f6cebb5468eb' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('00bf2b9e-4309-42e3-8f60-f6cebb5468eb', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b';
DELETE FROM overture_poi_type WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('65d995ba-a7ef-4eef-a562-fa451de3dc3b', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('65d995ba-a7ef-4eef-a562-fa451de3dc3b', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c7d75787-86fe-48a7-bec6-424d377649bb';
DELETE FROM overture_poi_type WHERE overture_id = 'c7d75787-86fe-48a7-bec6-424d377649bb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c7d75787-86fe-48a7-bec6-424d377649bb', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c7d75787-86fe-48a7-bec6-424d377649bb' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c7d75787-86fe-48a7-bec6-424d377649bb', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '6ca7c41b-1040-4f65-b35a-33d04b5fdd48';
DELETE FROM overture_poi_type WHERE overture_id = '6ca7c41b-1040-4f65-b35a-33d04b5fdd48';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6ca7c41b-1040-4f65-b35a-33d04b5fdd48', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6ca7c41b-1040-4f65-b35a-33d04b5fdd48' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('6ca7c41b-1040-4f65-b35a-33d04b5fdd48', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '91b63118-7f8d-4795-ab93-e221fb7e8e5a';
DELETE FROM overture_poi_type WHERE overture_id = '91b63118-7f8d-4795-ab93-e221fb7e8e5a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('91b63118-7f8d-4795-ab93-e221fb7e8e5a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '91b63118-7f8d-4795-ab93-e221fb7e8e5a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('91b63118-7f8d-4795-ab93-e221fb7e8e5a', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'c622646f-37bc-4090-8767-71444daf9fdd';
DELETE FROM overture_poi_type WHERE overture_id = 'c622646f-37bc-4090-8767-71444daf9fdd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c622646f-37bc-4090-8767-71444daf9fdd', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c622646f-37bc-4090-8767-71444daf9fdd' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c622646f-37bc-4090-8767-71444daf9fdd', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '89a0d10c-2ead-4850-939c-269039297a2f';
DELETE FROM overture_poi_type WHERE overture_id = '89a0d10c-2ead-4850-939c-269039297a2f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('89a0d10c-2ead-4850-939c-269039297a2f', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '89a0d10c-2ead-4850-939c-269039297a2f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('89a0d10c-2ead-4850-939c-269039297a2f', 'store_kind', 'home');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '83652191-b291-40ec-b09a-ee2a53286a8c';
DELETE FROM overture_poi_type WHERE overture_id = '83652191-b291-40ec-b09a-ee2a53286a8c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('83652191-b291-40ec-b09a-ee2a53286a8c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '83652191-b291-40ec-b09a-ee2a53286a8c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('83652191-b291-40ec-b09a-ee2a53286a8c', 'store_kind', 'discount_store');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '5758d6bc-1819-4c6d-abbc-32f6304afcc9';
DELETE FROM overture_poi_type WHERE overture_id = '5758d6bc-1819-4c6d-abbc-32f6304afcc9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5758d6bc-1819-4c6d-abbc-32f6304afcc9', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5758d6bc-1819-4c6d-abbc-32f6304afcc9' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('5758d6bc-1819-4c6d-abbc-32f6304afcc9', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '057bdc42-548e-4e86-a04a-0978e84220c5';
DELETE FROM overture_poi_type WHERE overture_id = '057bdc42-548e-4e86-a04a-0978e84220c5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('057bdc42-548e-4e86-a04a-0978e84220c5', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '057bdc42-548e-4e86-a04a-0978e84220c5' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('057bdc42-548e-4e86-a04a-0978e84220c5', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'df7d5066-1e84-42ee-b97f-65556dd1aac3';
DELETE FROM overture_poi_type WHERE overture_id = 'df7d5066-1e84-42ee-b97f-65556dd1aac3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('df7d5066-1e84-42ee-b97f-65556dd1aac3', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'df7d5066-1e84-42ee-b97f-65556dd1aac3' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('df7d5066-1e84-42ee-b97f-65556dd1aac3', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '71453d56-81be-439e-9aaa-fb4e66b94005';
DELETE FROM overture_poi_type WHERE overture_id = '71453d56-81be-439e-9aaa-fb4e66b94005';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('71453d56-81be-439e-9aaa-fb4e66b94005', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '71453d56-81be-439e-9aaa-fb4e66b94005' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('71453d56-81be-439e-9aaa-fb4e66b94005', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'ad3ffc0a-587d-43a2-be3e-155c28e13ea2';
DELETE FROM overture_poi_type WHERE overture_id = 'ad3ffc0a-587d-43a2-be3e-155c28e13ea2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ad3ffc0a-587d-43a2-be3e-155c28e13ea2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ad3ffc0a-587d-43a2-be3e-155c28e13ea2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('ad3ffc0a-587d-43a2-be3e-155c28e13ea2', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '8f3a8339-349f-42f9-a80d-c9dcf7f11e65';
DELETE FROM overture_poi_type WHERE overture_id = '8f3a8339-349f-42f9-a80d-c9dcf7f11e65';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8f3a8339-349f-42f9-a80d-c9dcf7f11e65', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8f3a8339-349f-42f9-a80d-c9dcf7f11e65' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('8f3a8339-349f-42f9-a80d-c9dcf7f11e65', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '8c72a46b-06dd-4047-a56d-9df0d14d4531';
DELETE FROM overture_poi_type WHERE overture_id = '8c72a46b-06dd-4047-a56d-9df0d14d4531';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8c72a46b-06dd-4047-a56d-9df0d14d4531', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8c72a46b-06dd-4047-a56d-9df0d14d4531' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('8c72a46b-06dd-4047-a56d-9df0d14d4531', 'store_kind', 'womens_clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '2209b1d3-0ad0-458e-9aa2-e8496c16431a';
DELETE FROM overture_poi_type WHERE overture_id = '2209b1d3-0ad0-458e-9aa2-e8496c16431a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2209b1d3-0ad0-458e-9aa2-e8496c16431a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '2209b1d3-0ad0-458e-9aa2-e8496c16431a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2209b1d3-0ad0-458e-9aa2-e8496c16431a', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'a8fef394-600c-4d94-b3e7-132d53e2a483';
DELETE FROM overture_poi_type WHERE overture_id = 'a8fef394-600c-4d94-b3e7-132d53e2a483';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a8fef394-600c-4d94-b3e7-132d53e2a483', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a8fef394-600c-4d94-b3e7-132d53e2a483' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a8fef394-600c-4d94-b3e7-132d53e2a483', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '41f786f7-fc7e-430b-8cc9-7391215e8bd1';
DELETE FROM overture_poi_type WHERE overture_id = '41f786f7-fc7e-430b-8cc9-7391215e8bd1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('41f786f7-fc7e-430b-8cc9-7391215e8bd1', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '41f786f7-fc7e-430b-8cc9-7391215e8bd1' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('41f786f7-fc7e-430b-8cc9-7391215e8bd1', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c23d5206-0de3-4493-881c-050c69b43adc';
DELETE FROM overture_poi_type WHERE overture_id = 'c23d5206-0de3-4493-881c-050c69b43adc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c23d5206-0de3-4493-881c-050c69b43adc', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c23d5206-0de3-4493-881c-050c69b43adc' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c23d5206-0de3-4493-881c-050c69b43adc', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'd3bfe8f8-fb27-489d-bf4e-0b586b4444a2';
DELETE FROM overture_poi_type WHERE overture_id = 'd3bfe8f8-fb27-489d-bf4e-0b586b4444a2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d3bfe8f8-fb27-489d-bf4e-0b586b4444a2', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd3bfe8f8-fb27-489d-bf4e-0b586b4444a2' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d3bfe8f8-fb27-489d-bf4e-0b586b4444a2', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'b99d0596-1e86-4fe0-927f-d4dfac254e4f';
DELETE FROM overture_poi_type WHERE overture_id = 'b99d0596-1e86-4fe0-927f-d4dfac254e4f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b99d0596-1e86-4fe0-927f-d4dfac254e4f', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b99d0596-1e86-4fe0-927f-d4dfac254e4f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('b99d0596-1e86-4fe0-927f-d4dfac254e4f', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'tobacco', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '1376ee5d-1c2d-409b-90c3-0aaa2d9cbd3b';
DELETE FROM overture_poi_type WHERE overture_id = '1376ee5d-1c2d-409b-90c3-0aaa2d9cbd3b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1376ee5d-1c2d-409b-90c3-0aaa2d9cbd3b', 'tobacco', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '1376ee5d-1c2d-409b-90c3-0aaa2d9cbd3b' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'eebd166a-8200-4009-aa0d-4ea64c2911ff';
DELETE FROM overture_poi_type WHERE overture_id = 'eebd166a-8200-4009-aa0d-4ea64c2911ff';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eebd166a-8200-4009-aa0d-4ea64c2911ff', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'eebd166a-8200-4009-aa0d-4ea64c2911ff' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('eebd166a-8200-4009-aa0d-4ea64c2911ff', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f7275f18-d49b-43b0-b4c5-be733f36a219';
DELETE FROM overture_poi_type WHERE overture_id = 'f7275f18-d49b-43b0-b4c5-be733f36a219';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f7275f18-d49b-43b0-b4c5-be733f36a219', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f7275f18-d49b-43b0-b4c5-be733f36a219' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f7275f18-d49b-43b0-b4c5-be733f36a219', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'gym', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a94281a6-39ca-4e02-85df-f0743519156d';
DELETE FROM overture_poi_type WHERE overture_id = 'a94281a6-39ca-4e02-85df-f0743519156d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a94281a6-39ca-4e02-85df-f0743519156d', 'gym', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a94281a6-39ca-4e02-85df-f0743519156d' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'f810de03-040a-4a12-acac-b3b23f61f397';
DELETE FROM overture_poi_type WHERE overture_id = 'f810de03-040a-4a12-acac-b3b23f61f397';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f810de03-040a-4a12-acac-b3b23f61f397', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f810de03-040a-4a12-acac-b3b23f61f397' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f810de03-040a-4a12-acac-b3b23f61f397', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'ca164801-8d22-4aed-a942-df199aafbc6a';
DELETE FROM overture_poi_type WHERE overture_id = 'ca164801-8d22-4aed-a942-df199aafbc6a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ca164801-8d22-4aed-a942-df199aafbc6a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ca164801-8d22-4aed-a942-df199aafbc6a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('ca164801-8d22-4aed-a942-df199aafbc6a', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'cafe', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'b949554c-f2bd-48bb-b72e-4c30897a03b2';
DELETE FROM overture_poi_type WHERE overture_id = 'b949554c-f2bd-48bb-b72e-4c30897a03b2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b949554c-f2bd-48bb-b72e-4c30897a03b2', 'cafe', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b949554c-f2bd-48bb-b72e-4c30897a03b2' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'f1821b5e-d9b9-4b7d-8586-7c1d70315bc7';
DELETE FROM overture_poi_type WHERE overture_id = 'f1821b5e-d9b9-4b7d-8586-7c1d70315bc7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f1821b5e-d9b9-4b7d-8586-7c1d70315bc7', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f1821b5e-d9b9-4b7d-8586-7c1d70315bc7' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '8e10a016-3905-4fea-b6b2-07e3e4064137';
DELETE FROM overture_poi_type WHERE overture_id = '8e10a016-3905-4fea-b6b2-07e3e4064137';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8e10a016-3905-4fea-b6b2-07e3e4064137', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8e10a016-3905-4fea-b6b2-07e3e4064137' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '4b6adcda-a87e-484a-b211-f1b1fdb3f31a';
DELETE FROM overture_poi_type WHERE overture_id = '4b6adcda-a87e-484a-b211-f1b1fdb3f31a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4b6adcda-a87e-484a-b211-f1b1fdb3f31a', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '4b6adcda-a87e-484a-b211-f1b1fdb3f31a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'ba5c5938-f93b-49df-8465-ba5ee58c714c';
DELETE FROM overture_poi_type WHERE overture_id = 'ba5c5938-f93b-49df-8465-ba5ee58c714c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ba5c5938-f93b-49df-8465-ba5ee58c714c', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ba5c5938-f93b-49df-8465-ba5ee58c714c' AND dimension = 'store_kind';
UPDATE curated_poi SET primary_poi_type = 'cafe', floor = '2', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/13166957012';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/13166957012' AND dimension IN ('store_kind', 'poi_type');
UPDATE curated_poi SET primary_poi_type = 'cafe', floor = '2', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/13166912489';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/13166912489' AND dimension IN ('store_kind', 'poi_type');
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) VALUES
('mall:alegro-setubal:acium', 'community', 'Acium', 'acium', 38.537481, -8.8772801, 'eycejzxc0', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:acium', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:agencia-abreu', 'community', 'Agência Abreu', 'agencia abreu', 38.537614, -8.8783566, 'eycejzwcz', 'travel_agency', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:agencia-abreu', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:auchan', 'community', 'Auchan', 'auchan', 38.5380775, -8.8783726, 'eycejzwuw', 'supermarket', 'Auchan', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:auchan', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:bleem', 'community', 'Bleem', 'bleem', 38.5372907, -8.8760602, 'eycenp2xu', 'beauty_salon', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:bleem', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:car-wash-spa', 'community', 'Car Wash & SPA', 'car wash spa', 38.5371095, -8.877128, 'eycejzryg', 'car_wash', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:car-wash-spa', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:celeiro', 'community', 'Celeiro', 'celeiro', 38.5374943, -8.8782646, 'eycejzx11', 'mini_market', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:celeiro', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:clinica-affidea-alegro-setubal', 'community', 'Clínica Affidea Alegro Setúbal', 'clinica affidea alegro setubal', 38.5376033, -8.8786799, 'eycejzw9z', 'clinic', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:clinica-affidea-alegro-setubal', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:copimatica', 'community', 'Copimática', 'copimatica', 38.537405, -8.8765606, 'eycenp829', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:copimatica', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:cort-cose', 'community', 'Cort&Cose', 'cort cose', 38.5374943, -8.8782646, 'eycejzx11', 'clothing_repair', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:cort-cose', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:decenio', 'community', 'Decenio', 'decenio', 38.537529, -8.8774936, 'eycejzx97', 'store', 'Decenio', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:decenio', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:digi', 'community', 'Digi', 'digi', 38.5372448, -8.8758595, 'eycenp2z9', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:digi', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:equivalenza', 'community', 'Equivalenza', 'equivalenza', 38.5375009, -8.8780076, 'eycejzx1p', 'store', 'Equivalenza', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:equivalenza', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:fabrica-dos-oculos', 'community', 'Fábrica dos Óculos', 'fabrica dos oculos', 38.5374795, -8.8781525, 'eycejzx1h', 'store', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:fabrica-dos-oculos', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:fnac', 'community', 'Fnac', 'fnac', 38.5372983, -8.8771896, 'eycejzxb4', 'store', 'Fnac', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:fnac', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:fotosport', 'community', 'Fotosport', 'fotosport', 38.5374195, -8.876624, 'eycenp80x', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:fotosport', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:giovanni-galli', 'community', 'Giovanni Galli', 'giovanni galli', 38.5375308, -8.8777399, 'eycejzx3m', 'store', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:giovanni-galli', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:ikea-estudio-de-planificacao', 'community', 'IKEA – Estúdio de Planificação', 'ikea estudio de planificacao', 38.5374943, -8.8782646, 'eycejzx11', 'store', 'IKEA', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:ikea-estudio-de-planificacao', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:intimissimi', 'community', 'Intimissimi', 'intimissimi', 38.5374984, -8.8778551, 'eycejzx34', 'store', 'Intimissimi', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:intimissimi', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:iservices', 'community', 'iServices', 'iservices', 38.5374943, -8.8782646, 'eycejzx11', 'phone_repair', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:iservices', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:kiko-milano', 'community', 'Kiko Milano', 'kiko milano', 38.5373712, -8.8774304, 'eycejzx8k', 'store', 'Kiko', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:kiko-milano', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:lion-of-porches', 'community', 'Lion of Porches', 'lion of porches', 38.5374943, -8.8782646, 'eycejzx11', 'store', 'Lion of Porches', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:lion-of-porches', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:lpoint', 'community', 'LPoint', 'lpoint', 38.5374943, -8.8782646, 'eycejzx11', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:lpoint', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:millennium-bcp', 'community', 'Millennium BCP', 'millennium bcp', 38.5375215, -8.8779872, 'eycejzx1r', 'bank', 'Millennium bcp', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:millennium-bcp', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:mr-minit', 'community', 'Mr Minit', 'mr minit', 38.5374943, -8.8782646, 'eycejzx11', 'shoe_repair', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:mr-minit', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:mr-blue', 'community', 'Mr. Blue', 'mr blue', 38.5375804, -8.8780466, 'eycejzx1w', 'store', 'Mr. Blue', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:mr-blue', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:myforce', 'community', 'MyForce', 'myforce', 38.5374777, -8.8763479, 'eycenp83n', 'car_repair', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:myforce', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:natura-selection', 'community', 'Natura Selection', 'natura selection', 38.5375191, -8.8779412, 'eycejzx32', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:natura-selection', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:noori', 'community', 'Noori', 'noori', 38.5374187, -8.8790353, 'eycejzw2x', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:noori', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:o-boticario', 'community', 'O Boticário', 'o boticario', 38.5375214, -8.8777535, 'eycejzx3m', 'store', 'O Boticário', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:o-boticario', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:opticalia', 'community', 'Opticalia', 'opticalia', 38.5374943, -8.8782646, 'eycejzx11', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:opticalia', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:optivisao', 'community', 'Optivisão', 'optivisao', 38.5375661, -8.8781532, 'eycejzx1s', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:optivisao', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:ourivesarias-rodrigues', 'community', 'Ourivesarias Rodrigues', 'ourivesarias rodrigues', 38.5375893, -8.8782541, 'eycejzx19', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:ourivesarias-rodrigues', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:perfumes-companhia', 'community', 'Perfumes & Companhia', 'perfumes companhia', 38.5374943, -8.8782646, 'eycejzx11', 'store', 'Perfumes & Companhia', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:perfumes-companhia', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:primark', 'community', 'Primark', 'primark', 38.5375599, -8.8766818, 'eycenp81w', 'store', 'Primark', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:primark', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:quatro-patas', 'community', 'Quatro Patas', 'quatro patas', 38.5374943, -8.8782646, 'eycejzx11', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:quatro-patas', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:salsa', 'community', 'Salsa', 'salsa', 38.5374358, -8.8782732, 'eycejzx0c', 'store', 'Salsa', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:salsa', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:skechers', 'community', 'Skechers', 'skechers', 38.5376947, -8.8784641, 'eycejzwfk', 'store', 'Skechers', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:skechers', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:springfield', 'community', 'Springfield', 'springfield', 38.5374072, -8.8774604, 'eycejzx8s', 'store', 'Springfield', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:springfield', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:unicambio', 'community', 'Unicâmbio', 'unicambio', 38.5374943, -8.8782646, 'eycejzx11', 'currency_exchange', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:unicambio', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:vilanova', 'community', 'Vilanova', 'vilanova', 38.5373377, -8.8773238, 'eycejzx8r', 'store', 'Vilanova', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:vilanova', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:vodafone', 'community', 'Vodafone', 'vodafone', 38.5372586, -8.87592, 'eycenp2zb', 'store', 'Vodafone', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:vodafone', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:wink', 'community', 'Wiñk', 'wink', 38.5374791, -8.8778297, 'eycejzx35', 'nail_salon', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:wink', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:women-secret', 'community', 'Women’secret', 'women secret', 38.5373363, -8.8773081, 'eycejzx8r', 'store', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:women-secret', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:alentejo', 'community', 'Alentejo', 'alentejo', 38.537727, -8.8785909, 'eycejzwf9', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:alentejo', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:bifanas-de-vendas-novas', 'community', 'Bifanas de Vendas Novas', 'bifanas de vendas novas', 38.537404, -8.8789789, 'eycejzw88', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:bifanas-de-vendas-novas', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:delta-bio', 'community', 'Delta Bio', 'delta bio', 38.5374943, -8.8782646, 'eycejzx11', 'cafe', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:delta-bio', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:doner-kebab', 'community', 'Doner Kebab', 'doner kebab', 38.5377562, -8.8787106, 'eycejzwdx', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:doner-kebab', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:kfc', 'community', 'KFC', 'kfc', 38.537447, -8.8791438, 'eycejzw2u', 'restaurant', 'KFC', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:kfc', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:nood', 'community', 'Nood', 'nood', 38.5377422, -8.8786531, 'eycejzwf8', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:nood', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:pizza-hut', 'community', 'Pizza Hut', 'pizza hut', 38.5374315, -8.8790845, 'eycejzw2y', 'restaurant', 'Pizza Hut', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:pizza-hut', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:portugalia', 'community', 'Portugália', 'portugalia', 38.5373327, -8.8787057, 'eycejzw8p', 'restaurant', 'Portugália', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:portugalia', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:tomatino', 'community', 'Tomatino', 'tomatino', 38.5373758, -8.8788712, 'eycejzw87', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:tomatino', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:vitaminas', 'community', 'Vitaminas', 'vitaminas', 38.5373474, -8.8787623, 'eycejzw8m', 'restaurant', 'Vitaminas', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:vitaminas', 'ODbL', '2026-12-28', 'kan690-alegro-setubal'),
('mall:alegro-setubal:weeel', 'community', 'Weeel', 'weeel', 38.5374244, -8.8783132, 'eycejzx0b', 'ice_cream', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-setubal:weeel', 'ODbL', '2026-12-28', 'kan690-alegro-setubal')
ON CONFLICT (poi_id) DO NOTHING;
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('mall:alegro-setubal:acium', 'store_kind', 'jewelry'),
('mall:alegro-setubal:celeiro', 'store_kind', 'health_food'),
('mall:alegro-setubal:celeiro', 'poi_type', 'store'),
('mall:alegro-setubal:copimatica', 'store_kind', 'copy_shop'),
('mall:alegro-setubal:decenio', 'store_kind', 'clothing'),
('mall:alegro-setubal:digi', 'store_kind', 'phone'),
('mall:alegro-setubal:equivalenza', 'store_kind', 'beauty'),
('mall:alegro-setubal:fabrica-dos-oculos', 'store_kind', 'eyewear_and_optician'),
('mall:alegro-setubal:fnac', 'store_kind', 'books'),
('mall:alegro-setubal:fotosport', 'store_kind', 'photography_store_and_services'),
('mall:alegro-setubal:giovanni-galli', 'store_kind', 'mens_clothing'),
('mall:alegro-setubal:ikea-estudio-de-planificacao', 'store_kind', 'furniture'),
('mall:alegro-setubal:intimissimi', 'store_kind', 'clothing'),
('mall:alegro-setubal:kiko-milano', 'store_kind', 'beauty'),
('mall:alegro-setubal:lion-of-porches', 'store_kind', 'clothing'),
('mall:alegro-setubal:lpoint', 'store_kind', 'shoes'),
('mall:alegro-setubal:mr-minit', 'poi_type', 'locksmith'),
('mall:alegro-setubal:mr-blue', 'store_kind', 'clothing'),
('mall:alegro-setubal:natura-selection', 'store_kind', 'clothing'),
('mall:alegro-setubal:o-boticario', 'store_kind', 'beauty'),
('mall:alegro-setubal:opticalia', 'store_kind', 'eyewear_and_optician'),
('mall:alegro-setubal:optivisao', 'store_kind', 'eyewear_and_optician'),
('mall:alegro-setubal:ourivesarias-rodrigues', 'store_kind', 'jewelry'),
('mall:alegro-setubal:perfumes-companhia', 'store_kind', 'beauty'),
('mall:alegro-setubal:primark', 'store_kind', 'clothing'),
('mall:alegro-setubal:quatro-patas', 'store_kind', 'pet'),
('mall:alegro-setubal:salsa', 'store_kind', 'clothing'),
('mall:alegro-setubal:skechers', 'store_kind', 'shoes'),
('mall:alegro-setubal:springfield', 'store_kind', 'clothing'),
('mall:alegro-setubal:vilanova', 'store_kind', 'fashion_accessories'),
('mall:alegro-setubal:vodafone', 'store_kind', 'phone'),
('mall:alegro-setubal:women-secret', 'store_kind', 'clothing');
