-- KAN-690. Alegro Sintra holds exactly the units its operator lists (read 2026-12-28).
-- Outline way/176065665, buffer 40 m. Written with reconcile_mall_list.py from alegro_sintra.txt.
-- Nothing deleted.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', '0fc6f753-5431-465b-8c68-28c4a4e0eef4', 0, 'KAN-690: same shop as listed ''Triumph'', held twice; the other row kept', '2026-12-28'),
  ('overture', 'd0b8bdf1-0b59-4d90-90fe-155d1b820408', 0, 'KAN-690: same shop as listed ''Talho Burger'', held twice; the other row kept', '2026-12-28'),
  ('overture', 'f3ee923d-d07f-411e-ad76-eeeeb048070b', 0, 'KAN-690: same shop as listed ''Natura'', held twice; the other row kept', '2026-12-28'),
  ('overture', '0bb37eba-f99e-429b-a89e-8fa9fd023bd3', 0, 'KAN-690: listed ''Chez Croissant'' pinned 143 m outside Alegro Sintra; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'ea9e6a57-8fb9-486e-9bbb-ff180c185db7', 0, 'KAN-690: listed ''Primark'' pinned 1386 m outside Alegro Sintra; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'ecbd7a0d-c852-45b8-99d5-b3b0b06446f9', 0, 'KAN-690: listed ''Primark'' pinned 1007 m outside Alegro Sintra; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'f3d5762b-9f4f-48f0-87f1-b024082cbd3f', 0, 'KAN-690: listed ''CeX'' pinned 1019 m outside Alegro Sintra; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'ff33aa3b-2439-40f4-9c3c-c9ca708069f5', 0, 'KAN-690: listed ''CeX'' pinned 235 m outside Alegro Sintra; the unit is served from a row inside', '2026-12-28'),
  ('overture', 'e56040ad-ac4d-4962-9fd6-056fe45466c8', 0, 'KAN-690: Alegro Sintra''s address but not on its tenant list, pinned 235 m outside', '2026-12-28'),
  ('overture', '1398d6b2-5310-4cf5-bfbd-c76afc91ae31', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', '1c2aa22d-b749-4ad8-8014-0d109b3713db', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', '4374b187-b4ad-4de0-8bde-2150d0b18798', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', '450688e8-fff0-49a8-998e-888c622f2552', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', '4a406c77-5ea6-4ef0-979f-a5788ba8d8cf', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', '5332f042-a072-4080-889f-f489815c69df', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', '5c78aa34-48dd-4a7b-a578-08f66318c5e1', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', '9fc087ab-2e78-46cd-be80-1fb25c3c4c52', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', 'a58e6e05-9772-4306-a40b-efbd1b1894a4', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', 'afb835c5-cca8-4522-a9b7-541ab6b30978', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', 'b148d805-82be-4525-98b2-d9846d2ac4bf', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', 'db8ac0d4-b8c1-4dde-84f8-ffd175f70cfe', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', 'df4231f3-bc15-4dad-b28d-18f20a7ff52f', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', 'f2fb4727-a663-4d86-9637-13fc7c624239', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28'),
  ('overture', '6d94f4d9-9f29-4f61-843d-aa61bfc2cd95', 0, 'KAN-690: not on the Alegro Sintra tenant list', '2026-12-28')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Alegro Sintra tenant list' WHERE status = 'active' AND poi_id = 'fsq:4edd33167ee5e8e3ea2c9d6d';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Alegro Sintra tenant list' WHERE status = 'active' AND poi_id = 'osm:node/10213605658';
UPDATE curated_poi SET status = 'removed', removed_at = '2026-12-28', removed_by = 'kan-439-mall-tenants', removal_reason = 'KAN-690: not on the Alegro Sintra tenant list' WHERE status = 'active' AND poi_id = 'osm:node/11687188537';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '76acaa34-1be1-4a6b-a900-0605786724da';
DELETE FROM overture_poi_type WHERE overture_id = '76acaa34-1be1-4a6b-a900-0605786724da';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('76acaa34-1be1-4a6b-a900-0605786724da', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '76acaa34-1be1-4a6b-a900-0605786724da' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('76acaa34-1be1-4a6b-a900-0605786724da', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'c8706d58-154b-4a0b-8f09-e4ec3e8163da';
DELETE FROM overture_poi_type WHERE overture_id = 'c8706d58-154b-4a0b-8f09-e4ec3e8163da';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c8706d58-154b-4a0b-8f09-e4ec3e8163da', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c8706d58-154b-4a0b-8f09-e4ec3e8163da' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c8706d58-154b-4a0b-8f09-e4ec3e8163da', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '88485d44-9faf-4ca7-9ffc-ee5e3edfa913';
DELETE FROM overture_poi_type WHERE overture_id = '88485d44-9faf-4ca7-9ffc-ee5e3edfa913';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('88485d44-9faf-4ca7-9ffc-ee5e3edfa913', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '88485d44-9faf-4ca7-9ffc-ee5e3edfa913' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('88485d44-9faf-4ca7-9ffc-ee5e3edfa913', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'b4789c1e-0e3c-4f96-a64d-5175b2a2d270';
DELETE FROM overture_poi_type WHERE overture_id = 'b4789c1e-0e3c-4f96-a64d-5175b2a2d270';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b4789c1e-0e3c-4f96-a64d-5175b2a2d270', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b4789c1e-0e3c-4f96-a64d-5175b2a2d270' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'movie_theater', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '67100ce7-b302-4212-970f-d6cda2d05065';
DELETE FROM overture_poi_type WHERE overture_id = '67100ce7-b302-4212-970f-d6cda2d05065';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('67100ce7-b302-4212-970f-d6cda2d05065', 'movie_theater', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '67100ce7-b302-4212-970f-d6cda2d05065' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'mini_market', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '38922d1c-4bbc-4160-b6d8-514e27ec337f';
DELETE FROM overture_poi_type WHERE overture_id = '38922d1c-4bbc-4160-b6d8-514e27ec337f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('38922d1c-4bbc-4160-b6d8-514e27ec337f', 'mini_market', 0), ('38922d1c-4bbc-4160-b6d8-514e27ec337f', 'store', 1);
DELETE FROM overture_poi_attribute WHERE overture_id = '38922d1c-4bbc-4160-b6d8-514e27ec337f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('38922d1c-4bbc-4160-b6d8-514e27ec337f', 'store_kind', 'health_food');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'cf1389fb-e255-441a-a3bc-fa36a29d6fdd';
DELETE FROM overture_poi_type WHERE overture_id = 'cf1389fb-e255-441a-a3bc-fa36a29d6fdd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cf1389fb-e255-441a-a3bc-fa36a29d6fdd', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'cf1389fb-e255-441a-a3bc-fa36a29d6fdd' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('cf1389fb-e255-441a-a3bc-fa36a29d6fdd', 'store_kind', 'toys');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'd3fb6929-6da0-45f3-9e85-b8e72bfd21d4';
DELETE FROM overture_poi_type WHERE overture_id = 'd3fb6929-6da0-45f3-9e85-b8e72bfd21d4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d3fb6929-6da0-45f3-9e85-b8e72bfd21d4', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd3fb6929-6da0-45f3-9e85-b8e72bfd21d4' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d3fb6929-6da0-45f3-9e85-b8e72bfd21d4', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'hairdresser', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'aef75271-1760-4602-9253-6f66fb1f6170';
DELETE FROM overture_poi_type WHERE overture_id = 'aef75271-1760-4602-9253-6f66fb1f6170';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aef75271-1760-4602-9253-6f66fb1f6170', 'hairdresser', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'aef75271-1760-4602-9253-6f66fb1f6170' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'd9a08c21-0f8f-4dc1-b6d6-e643a9b41148';
DELETE FROM overture_poi_type WHERE overture_id = 'd9a08c21-0f8f-4dc1-b6d6-e643a9b41148';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d9a08c21-0f8f-4dc1-b6d6-e643a9b41148', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd9a08c21-0f8f-4dc1-b6d6-e643a9b41148' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d9a08c21-0f8f-4dc1-b6d6-e643a9b41148', 'store_kind', 'fashion_accessories');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '62e6e2ac-5a60-4e27-948d-ce97e1d1fd4c';
DELETE FROM overture_poi_type WHERE overture_id = '62e6e2ac-5a60-4e27-948d-ce97e1d1fd4c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('62e6e2ac-5a60-4e27-948d-ce97e1d1fd4c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '62e6e2ac-5a60-4e27-948d-ce97e1d1fd4c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('62e6e2ac-5a60-4e27-948d-ce97e1d1fd4c', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c35ae3d2-c996-4835-a0cd-7e91d9ac8960';
DELETE FROM overture_poi_type WHERE overture_id = 'c35ae3d2-c996-4835-a0cd-7e91d9ac8960';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c35ae3d2-c996-4835-a0cd-7e91d9ac8960', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c35ae3d2-c996-4835-a0cd-7e91d9ac8960' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c35ae3d2-c996-4835-a0cd-7e91d9ac8960', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'hairdresser', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '4079f635-1d25-4416-a8d0-555d5c09b66f';
DELETE FROM overture_poi_type WHERE overture_id = '4079f635-1d25-4416-a8d0-555d5c09b66f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4079f635-1d25-4416-a8d0-555d5c09b66f', 'hairdresser', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '4079f635-1d25-4416-a8d0-555d5c09b66f' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'pharmacy', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '0335d620-87fd-4b26-b86d-58263d6aa97c';
DELETE FROM overture_poi_type WHERE overture_id = '0335d620-87fd-4b26-b86d-58263d6aa97c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0335d620-87fd-4b26-b86d-58263d6aa97c', 'pharmacy', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '0335d620-87fd-4b26-b86d-58263d6aa97c' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '52565756-be8a-43ad-81ff-9c1d6a950c2f';
DELETE FROM overture_poi_type WHERE overture_id = '52565756-be8a-43ad-81ff-9c1d6a950c2f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('52565756-be8a-43ad-81ff-9c1d6a950c2f', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '52565756-be8a-43ad-81ff-9c1d6a950c2f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('52565756-be8a-43ad-81ff-9c1d6a950c2f', 'store_kind', 'gift');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '23b880a3-b4ad-4798-9b4b-d6d9a26c1807';
DELETE FROM overture_poi_type WHERE overture_id = '23b880a3-b4ad-4798-9b4b-d6d9a26c1807';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('23b880a3-b4ad-4798-9b4b-d6d9a26c1807', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '23b880a3-b4ad-4798-9b4b-d6d9a26c1807' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('23b880a3-b4ad-4798-9b4b-d6d9a26c1807', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '7b54b451-b446-4991-a9a8-86ba38819a6e';
DELETE FROM overture_poi_type WHERE overture_id = '7b54b451-b446-4991-a9a8-86ba38819a6e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7b54b451-b446-4991-a9a8-86ba38819a6e', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7b54b451-b446-4991-a9a8-86ba38819a6e' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7b54b451-b446-4991-a9a8-86ba38819a6e', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '94528a65-931f-4874-a6f6-b22fd1992aae';
DELETE FROM overture_poi_type WHERE overture_id = '94528a65-931f-4874-a6f6-b22fd1992aae';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('94528a65-931f-4874-a6f6-b22fd1992aae', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '94528a65-931f-4874-a6f6-b22fd1992aae' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('94528a65-931f-4874-a6f6-b22fd1992aae', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '16961acd-d769-47d2-bf36-7af6787e9f5d';
DELETE FROM overture_poi_type WHERE overture_id = '16961acd-d769-47d2-bf36-7af6787e9f5d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('16961acd-d769-47d2-bf36-7af6787e9f5d', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '16961acd-d769-47d2-bf36-7af6787e9f5d' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('16961acd-d769-47d2-bf36-7af6787e9f5d', 'store_kind', 'furniture');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'c243fc74-2e57-4219-b24c-a315d40283ea';
DELETE FROM overture_poi_type WHERE overture_id = 'c243fc74-2e57-4219-b24c-a315d40283ea';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c243fc74-2e57-4219-b24c-a315d40283ea', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c243fc74-2e57-4219-b24c-a315d40283ea' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c243fc74-2e57-4219-b24c-a315d40283ea', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '8ea89936-06f2-4199-8dc3-16605333ebaa';
DELETE FROM overture_poi_type WHERE overture_id = '8ea89936-06f2-4199-8dc3-16605333ebaa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8ea89936-06f2-4199-8dc3-16605333ebaa', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8ea89936-06f2-4199-8dc3-16605333ebaa' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('8ea89936-06f2-4199-8dc3-16605333ebaa', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'hairdresser', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'b8a74ef3-13d9-43ba-b367-6367b7a873de';
DELETE FROM overture_poi_type WHERE overture_id = 'b8a74ef3-13d9-43ba-b367-6367b7a873de';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b8a74ef3-13d9-43ba-b367-6367b7a873de', 'hairdresser', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b8a74ef3-13d9-43ba-b367-6367b7a873de' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '7add759c-b3f0-4f01-a6b1-0e1b2e7dc949';
DELETE FROM overture_poi_type WHERE overture_id = '7add759c-b3f0-4f01-a6b1-0e1b2e7dc949';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7add759c-b3f0-4f01-a6b1-0e1b2e7dc949', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7add759c-b3f0-4f01-a6b1-0e1b2e7dc949' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7add759c-b3f0-4f01-a6b1-0e1b2e7dc949', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '89f08e7e-e559-49a3-9fcc-47aefa050775';
DELETE FROM overture_poi_type WHERE overture_id = '89f08e7e-e559-49a3-9fcc-47aefa050775';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('89f08e7e-e559-49a3-9fcc-47aefa050775', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '89f08e7e-e559-49a3-9fcc-47aefa050775' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('89f08e7e-e559-49a3-9fcc-47aefa050775', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d';
DELETE FROM overture_poi_type WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c3a2e865-60c0-4a96-8e5e-82f5af234a3d', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c3a2e865-60c0-4a96-8e5e-82f5af234a3d', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'f151bb6b-7293-4b05-b2fd-e926a1689d10';
DELETE FROM overture_poi_type WHERE overture_id = 'f151bb6b-7293-4b05-b2fd-e926a1689d10';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f151bb6b-7293-4b05-b2fd-e926a1689d10', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f151bb6b-7293-4b05-b2fd-e926a1689d10' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f151bb6b-7293-4b05-b2fd-e926a1689d10', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '5b1f0290-21a2-4281-bb72-971cf678d84e';
DELETE FROM overture_poi_type WHERE overture_id = '5b1f0290-21a2-4281-bb72-971cf678d84e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5b1f0290-21a2-4281-bb72-971cf678d84e', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5b1f0290-21a2-4281-bb72-971cf678d84e' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('5b1f0290-21a2-4281-bb72-971cf678d84e', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '7a35cf15-123b-416a-aaa7-83b27992b9e4';
DELETE FROM overture_poi_type WHERE overture_id = '7a35cf15-123b-416a-aaa7-83b27992b9e4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7a35cf15-123b-416a-aaa7-83b27992b9e4', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7a35cf15-123b-416a-aaa7-83b27992b9e4' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7a35cf15-123b-416a-aaa7-83b27992b9e4', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '2353370b-fe94-46c2-95bb-175570d4b243';
DELETE FROM overture_poi_type WHERE overture_id = '2353370b-fe94-46c2-95bb-175570d4b243';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2353370b-fe94-46c2-95bb-175570d4b243', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '2353370b-fe94-46c2-95bb-175570d4b243' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2353370b-fe94-46c2-95bb-175570d4b243', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'bank', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'b6f585f4-0fb7-4f3c-ac4f-38b327da7bb0';
DELETE FROM overture_poi_type WHERE overture_id = 'b6f585f4-0fb7-4f3c-ac4f-38b327da7bb0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b6f585f4-0fb7-4f3c-ac4f-38b327da7bb0', 'bank', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b6f585f4-0fb7-4f3c-ac4f-38b327da7bb0' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '3363076e-1fd0-4b7f-b277-88c0c97052ff';
DELETE FROM overture_poi_type WHERE overture_id = '3363076e-1fd0-4b7f-b277-88c0c97052ff';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3363076e-1fd0-4b7f-b277-88c0c97052ff', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3363076e-1fd0-4b7f-b277-88c0c97052ff' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('3363076e-1fd0-4b7f-b277-88c0c97052ff', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'fa65f742-19d5-41c0-b3cf-fd2614129e0a';
DELETE FROM overture_poi_type WHERE overture_id = 'fa65f742-19d5-41c0-b3cf-fd2614129e0a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fa65f742-19d5-41c0-b3cf-fd2614129e0a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'fa65f742-19d5-41c0-b3cf-fd2614129e0a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('fa65f742-19d5-41c0-b3cf-fd2614129e0a', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'supermarket', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '9f082db4-38c8-492d-8e9d-d0d56f63992a';
DELETE FROM overture_poi_type WHERE overture_id = '9f082db4-38c8-492d-8e9d-d0d56f63992a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9f082db4-38c8-492d-8e9d-d0d56f63992a', 'supermarket', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9f082db4-38c8-492d-8e9d-d0d56f63992a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '9afcbdcc-43e4-448e-8206-724d162dee67';
DELETE FROM overture_poi_type WHERE overture_id = '9afcbdcc-43e4-448e-8206-724d162dee67';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9afcbdcc-43e4-448e-8206-724d162dee67', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9afcbdcc-43e4-448e-8206-724d162dee67' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('9afcbdcc-43e4-448e-8206-724d162dee67', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '098ec482-0fc2-43ec-ab2b-c4b5ed9f443b';
DELETE FROM overture_poi_type WHERE overture_id = '098ec482-0fc2-43ec-ab2b-c4b5ed9f443b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('098ec482-0fc2-43ec-ab2b-c4b5ed9f443b', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '098ec482-0fc2-43ec-ab2b-c4b5ed9f443b' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('098ec482-0fc2-43ec-ab2b-c4b5ed9f443b', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'aa22b8be-8ca1-462c-99aa-55a0eca8d6e7';
DELETE FROM overture_poi_type WHERE overture_id = 'aa22b8be-8ca1-462c-99aa-55a0eca8d6e7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aa22b8be-8ca1-462c-99aa-55a0eca8d6e7', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'aa22b8be-8ca1-462c-99aa-55a0eca8d6e7' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('aa22b8be-8ca1-462c-99aa-55a0eca8d6e7', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '4c8deb61-5a60-498b-b1d7-0b6e1dfee753';
DELETE FROM overture_poi_type WHERE overture_id = '4c8deb61-5a60-498b-b1d7-0b6e1dfee753';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4c8deb61-5a60-498b-b1d7-0b6e1dfee753', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '4c8deb61-5a60-498b-b1d7-0b6e1dfee753' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('4c8deb61-5a60-498b-b1d7-0b6e1dfee753', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'e60e6cc7-92c1-4bbf-b5e2-e10bcf256a90';
DELETE FROM overture_poi_type WHERE overture_id = 'e60e6cc7-92c1-4bbf-b5e2-e10bcf256a90';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e60e6cc7-92c1-4bbf-b5e2-e10bcf256a90', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e60e6cc7-92c1-4bbf-b5e2-e10bcf256a90' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e60e6cc7-92c1-4bbf-b5e2-e10bcf256a90', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '2cc9180f-054b-47ed-86ab-96c61bf880fc';
DELETE FROM overture_poi_type WHERE overture_id = '2cc9180f-054b-47ed-86ab-96c61bf880fc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2cc9180f-054b-47ed-86ab-96c61bf880fc', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '2cc9180f-054b-47ed-86ab-96c61bf880fc' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2cc9180f-054b-47ed-86ab-96c61bf880fc', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '7895e59d-bda4-4123-a04a-e06cb04e5c8c';
DELETE FROM overture_poi_type WHERE overture_id = '7895e59d-bda4-4123-a04a-e06cb04e5c8c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7895e59d-bda4-4123-a04a-e06cb04e5c8c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7895e59d-bda4-4123-a04a-e06cb04e5c8c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7895e59d-bda4-4123-a04a-e06cb04e5c8c', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a442e710-23fc-4176-b058-7d7151b0ed39';
DELETE FROM overture_poi_type WHERE overture_id = 'a442e710-23fc-4176-b058-7d7151b0ed39';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a442e710-23fc-4176-b058-7d7151b0ed39', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a442e710-23fc-4176-b058-7d7151b0ed39' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a442e710-23fc-4176-b058-7d7151b0ed39', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'supermarket', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a80cee23-2226-4ad9-9df2-3e8957a1d949';
DELETE FROM overture_poi_type WHERE overture_id = 'a80cee23-2226-4ad9-9df2-3e8957a1d949';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a80cee23-2226-4ad9-9df2-3e8957a1d949', 'supermarket', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a80cee23-2226-4ad9-9df2-3e8957a1d949' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '7e6c420d-ad81-498c-bb52-dc4d0abd1648';
DELETE FROM overture_poi_type WHERE overture_id = '7e6c420d-ad81-498c-bb52-dc4d0abd1648';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7e6c420d-ad81-498c-bb52-dc4d0abd1648', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7e6c420d-ad81-498c-bb52-dc4d0abd1648' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7e6c420d-ad81-498c-bb52-dc4d0abd1648', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'b08fa286-7e82-44d8-bf8f-8b26c0c543e9';
DELETE FROM overture_poi_type WHERE overture_id = 'b08fa286-7e82-44d8-bf8f-8b26c0c543e9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b08fa286-7e82-44d8-bf8f-8b26c0c543e9', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b08fa286-7e82-44d8-bf8f-8b26c0c543e9' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('b08fa286-7e82-44d8-bf8f-8b26c0c543e9', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '3d2e0ab5-17b2-4c44-a78d-cfc0b24451af';
DELETE FROM overture_poi_type WHERE overture_id = '3d2e0ab5-17b2-4c44-a78d-cfc0b24451af';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3d2e0ab5-17b2-4c44-a78d-cfc0b24451af', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3d2e0ab5-17b2-4c44-a78d-cfc0b24451af' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('3d2e0ab5-17b2-4c44-a78d-cfc0b24451af', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '894b0749-e0b5-4372-b5d4-44e00e7703fc';
DELETE FROM overture_poi_type WHERE overture_id = '894b0749-e0b5-4372-b5d4-44e00e7703fc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('894b0749-e0b5-4372-b5d4-44e00e7703fc', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '894b0749-e0b5-4372-b5d4-44e00e7703fc' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('894b0749-e0b5-4372-b5d4-44e00e7703fc', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'e8ffa421-aefc-43c2-b009-d10e5f654578';
DELETE FROM overture_poi_type WHERE overture_id = 'e8ffa421-aefc-43c2-b009-d10e5f654578';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e8ffa421-aefc-43c2-b009-d10e5f654578', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e8ffa421-aefc-43c2-b009-d10e5f654578' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e8ffa421-aefc-43c2-b009-d10e5f654578', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'e87b88da-58a0-409b-a342-a0cb8bbf8365';
DELETE FROM overture_poi_type WHERE overture_id = 'e87b88da-58a0-409b-a342-a0cb8bbf8365';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e87b88da-58a0-409b-a342-a0cb8bbf8365', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e87b88da-58a0-409b-a342-a0cb8bbf8365' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e87b88da-58a0-409b-a342-a0cb8bbf8365', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'b999ed6d-0336-4d52-ac20-ef7bb99ea2e0';
DELETE FROM overture_poi_type WHERE overture_id = 'b999ed6d-0336-4d52-ac20-ef7bb99ea2e0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b999ed6d-0336-4d52-ac20-ef7bb99ea2e0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b999ed6d-0336-4d52-ac20-ef7bb99ea2e0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('b999ed6d-0336-4d52-ac20-ef7bb99ea2e0', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c0efac73-dc54-47c6-8597-b43505d9dc2e';
DELETE FROM overture_poi_type WHERE overture_id = 'c0efac73-dc54-47c6-8597-b43505d9dc2e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c0efac73-dc54-47c6-8597-b43505d9dc2e', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c0efac73-dc54-47c6-8597-b43505d9dc2e' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c0efac73-dc54-47c6-8597-b43505d9dc2e', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'spa', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '78940ff5-19e5-4a11-8943-9a4242476f18';
DELETE FROM overture_poi_type WHERE overture_id = '78940ff5-19e5-4a11-8943-9a4242476f18';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('78940ff5-19e5-4a11-8943-9a4242476f18', 'spa', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '78940ff5-19e5-4a11-8943-9a4242476f18' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'd50afdc8-9054-4a33-ad43-5675490089cf';
DELETE FROM overture_poi_type WHERE overture_id = 'd50afdc8-9054-4a33-ad43-5675490089cf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d50afdc8-9054-4a33-ad43-5675490089cf', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd50afdc8-9054-4a33-ad43-5675490089cf' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d50afdc8-9054-4a33-ad43-5675490089cf', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'b4791be5-b319-4ec3-bc95-cace9dcbc3ac';
DELETE FROM overture_poi_type WHERE overture_id = 'b4791be5-b319-4ec3-bc95-cace9dcbc3ac';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b4791be5-b319-4ec3-bc95-cace9dcbc3ac', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b4791be5-b319-4ec3-bc95-cace9dcbc3ac' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('b4791be5-b319-4ec3-bc95-cace9dcbc3ac', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f12b573d-eecd-4b09-9947-9416f1b16bf4';
DELETE FROM overture_poi_type WHERE overture_id = 'f12b573d-eecd-4b09-9947-9416f1b16bf4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f12b573d-eecd-4b09-9947-9416f1b16bf4', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f12b573d-eecd-4b09-9947-9416f1b16bf4' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f12b573d-eecd-4b09-9947-9416f1b16bf4', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '02b71c3d-a748-4ed3-92b6-1d60a0d00690';
DELETE FROM overture_poi_type WHERE overture_id = '02b71c3d-a748-4ed3-92b6-1d60a0d00690';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('02b71c3d-a748-4ed3-92b6-1d60a0d00690', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '02b71c3d-a748-4ed3-92b6-1d60a0d00690' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('02b71c3d-a748-4ed3-92b6-1d60a0d00690', 'store_kind', 'luggage');
UPDATE overture_poi SET primary_poi_type = 'phone_repair', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'f1c38a21-6810-49b3-b5a1-9a21119d20a9';
DELETE FROM overture_poi_type WHERE overture_id = 'f1c38a21-6810-49b3-b5a1-9a21119d20a9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f1c38a21-6810-49b3-b5a1-9a21119d20a9', 'phone_repair', 0), ('f1c38a21-6810-49b3-b5a1-9a21119d20a9', 'store', 1);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f1c38a21-6810-49b3-b5a1-9a21119d20a9' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('f1c38a21-6810-49b3-b5a1-9a21119d20a9', 'store_kind', 'electronics');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'ca8abbd2-2aea-4432-a365-3bc0352f2818';
DELETE FROM overture_poi_type WHERE overture_id = 'ca8abbd2-2aea-4432-a365-3bc0352f2818';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ca8abbd2-2aea-4432-a365-3bc0352f2818', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ca8abbd2-2aea-4432-a365-3bc0352f2818' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('ca8abbd2-2aea-4432-a365-3bc0352f2818', 'store_kind', 'electronics');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '86100c48-88cf-49f9-9d9a-883c8b4d0fcd';
DELETE FROM overture_poi_type WHERE overture_id = '86100c48-88cf-49f9-9d9a-883c8b4d0fcd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('86100c48-88cf-49f9-9d9a-883c8b4d0fcd', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '86100c48-88cf-49f9-9d9a-883c8b4d0fcd' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('86100c48-88cf-49f9-9d9a-883c8b4d0fcd', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'e0f4e423-e821-48f2-99c9-33d59c193307';
DELETE FROM overture_poi_type WHERE overture_id = 'e0f4e423-e821-48f2-99c9-33d59c193307';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e0f4e423-e821-48f2-99c9-33d59c193307', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e0f4e423-e821-48f2-99c9-33d59c193307' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e0f4e423-e821-48f2-99c9-33d59c193307', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'bakery', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '6bcc2f26-1cef-44e4-a673-5ba35a53dc6f';
DELETE FROM overture_poi_type WHERE overture_id = '6bcc2f26-1cef-44e4-a673-5ba35a53dc6f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6bcc2f26-1cef-44e4-a673-5ba35a53dc6f', 'bakery', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6bcc2f26-1cef-44e4-a673-5ba35a53dc6f' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '9037e941-4b8a-4422-b548-aa3415ab251c';
DELETE FROM overture_poi_type WHERE overture_id = '9037e941-4b8a-4422-b548-aa3415ab251c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9037e941-4b8a-4422-b548-aa3415ab251c', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9037e941-4b8a-4422-b548-aa3415ab251c' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '528f744a-c59c-40e4-ae1b-707a89672123';
DELETE FROM overture_poi_type WHERE overture_id = '528f744a-c59c-40e4-ae1b-707a89672123';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('528f744a-c59c-40e4-ae1b-707a89672123', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '528f744a-c59c-40e4-ae1b-707a89672123' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'ccfcf671-415a-4fdf-8c75-3441cf77847a';
DELETE FROM overture_poi_type WHERE overture_id = 'ccfcf671-415a-4fdf-8c75-3441cf77847a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ccfcf671-415a-4fdf-8c75-3441cf77847a', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'ccfcf671-415a-4fdf-8c75-3441cf77847a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a8475fd2-8227-4e81-87bc-e6c9e8fcd456';
DELETE FROM overture_poi_type WHERE overture_id = 'a8475fd2-8227-4e81-87bc-e6c9e8fcd456';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a8475fd2-8227-4e81-87bc-e6c9e8fcd456', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a8475fd2-8227-4e81-87bc-e6c9e8fcd456' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a8475fd2-8227-4e81-87bc-e6c9e8fcd456', 'store_kind', 'coffee_supplies');
UPDATE overture_poi SET primary_poi_type = 'ice_cream', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '5108863d-d21e-4dfd-9bb9-6d337d377222';
DELETE FROM overture_poi_type WHERE overture_id = '5108863d-d21e-4dfd-9bb9-6d337d377222';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5108863d-d21e-4dfd-9bb9-6d337d377222', 'ice_cream', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5108863d-d21e-4dfd-9bb9-6d337d377222' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '8678f61a-dc74-4a12-8312-fbd80e396665';
DELETE FROM overture_poi_type WHERE overture_id = '8678f61a-dc74-4a12-8312-fbd80e396665';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8678f61a-dc74-4a12-8312-fbd80e396665', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '8678f61a-dc74-4a12-8312-fbd80e396665' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '04f7c59c-e701-4ce5-a6cc-e465332948aa';
DELETE FROM overture_poi_type WHERE overture_id = '04f7c59c-e701-4ce5-a6cc-e465332948aa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('04f7c59c-e701-4ce5-a6cc-e465332948aa', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '04f7c59c-e701-4ce5-a6cc-e465332948aa' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '9bc27611-a50d-44db-b70e-68b4ab729838';
DELETE FROM overture_poi_type WHERE overture_id = '9bc27611-a50d-44db-b70e-68b4ab729838';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9bc27611-a50d-44db-b70e-68b4ab729838', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9bc27611-a50d-44db-b70e-68b4ab729838' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'f074dd43-4eda-40ac-b161-ef1d55346154';
DELETE FROM overture_poi_type WHERE overture_id = 'f074dd43-4eda-40ac-b161-ef1d55346154';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f074dd43-4eda-40ac-b161-ef1d55346154', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f074dd43-4eda-40ac-b161-ef1d55346154' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'd411f24b-d70a-488a-b10f-c7600b4459d7';
DELETE FROM overture_poi_type WHERE overture_id = 'd411f24b-d70a-488a-b10f-c7600b4459d7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d411f24b-d70a-488a-b10f-c7600b4459d7', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd411f24b-d70a-488a-b10f-c7600b4459d7' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '48a8f1aa-2405-48a6-9349-5b0dffd2c856';
DELETE FROM overture_poi_type WHERE overture_id = '48a8f1aa-2405-48a6-9349-5b0dffd2c856';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('48a8f1aa-2405-48a6-9349-5b0dffd2c856', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '48a8f1aa-2405-48a6-9349-5b0dffd2c856' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '3283316a-08fc-4b12-adf3-b11944ea28f9';
DELETE FROM overture_poi_type WHERE overture_id = '3283316a-08fc-4b12-adf3-b11944ea28f9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3283316a-08fc-4b12-adf3-b11944ea28f9', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3283316a-08fc-4b12-adf3-b11944ea28f9' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = '6d9291ee-a629-418a-a179-19936e9c025f';
DELETE FROM overture_poi_type WHERE overture_id = '6d9291ee-a629-418a-a179-19936e9c025f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6d9291ee-a629-418a-a179-19936e9c025f', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6d9291ee-a629-418a-a179-19936e9c025f' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'a41336a8-d4dd-4dea-b870-a6a86f45220b';
DELETE FROM overture_poi_type WHERE overture_id = 'a41336a8-d4dd-4dea-b870-a6a86f45220b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a41336a8-d4dd-4dea-b870-a6a86f45220b', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a41336a8-d4dd-4dea-b870-a6a86f45220b' AND dimension = 'store_kind';
UPDATE curated_poi SET primary_poi_type = 'laundry', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/10213605666';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10213605666' AND dimension IN ('store_kind', 'poi_type');
UPDATE curated_poi SET primary_poi_type = 'amusement_park', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:way/1253109392';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:way/1253109392' AND dimension IN ('store_kind', 'poi_type');
UPDATE curated_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/10213605715';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10213605715' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('osm:node/10213605715', 'store_kind', 'phone');
UPDATE curated_poi SET primary_poi_type = 'cafe', floor = '1', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/10213605659';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10213605659' AND dimension IN ('store_kind', 'poi_type');
UPDATE curated_poi SET primary_poi_type = 'cafe', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/10213605652';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10213605652' AND dimension IN ('store_kind', 'poi_type');
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) VALUES
('mall:alegro-sintra:acp', 'community', 'ACP', 'acp', 38.775125, -9.3401717, 'eycke6y9q', 'motoring_services', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:acp', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:aldo', 'community', 'Aldo', 'aldo', 38.7753845, -9.340287, 'eycke6ydg', 'store', 'Aldo', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:aldo', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:ale-hop', 'community', 'Ale-Hop', 'ale hop', 38.7753986, -9.3403519, 'eycke6ye4', 'store', 'Ale-Hop', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:ale-hop', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:bags-co', 'community', 'Bags & Co', 'bags co', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:bags-co', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:bijou-brigitte', 'community', 'Bijou Brigitte', 'bijou brigitte', 38.7754605, -9.3406163, 'eycke6y77', 'store', 'Bijou Brigitte', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:bijou-brigitte', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:bleem', 'community', 'Bleem', 'bleem', 38.775125, -9.3401717, 'eycke6y9q', 'beauty_salon', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:bleem', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:blue-kids', 'community', 'Blue Kids', 'blue kids', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:blue-kids', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:calzedonia', 'community', 'Calzedonia', 'calzedonia', 38.7754745, -9.3406821, 'eycke6y7d', 'store', 'Calzedonia', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:calzedonia', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:car-wash-spa', 'community', 'Car Wash&Spa', 'car wash spa', 38.775125, -9.3401717, 'eycke6y9q', 'car_wash', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:car-wash-spa', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:carpet-store', 'community', 'Carpet Store', 'carpet store', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:carpet-store', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:catarino-joias-e-relogios', 'community', 'Catarino Joias e Relógios', 'catarino joias e relogios', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:catarino-joias-e-relogios', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:cb-weed', 'community', 'CB WEED', 'cb weed', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:cb-weed', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:cex', 'community', 'CeX', 'cex', 38.7756592, -9.3406807, 'eycke6ykd', 'store', 'CeX', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:cex', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:clinica-joaquim-chaves-saude', 'community', 'Clínica Joaquim Chaves Saúde', 'clinica joaquim chaves saude', 38.775125, -9.3401717, 'eycke6y9q', 'clinic', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:clinica-joaquim-chaves-saude', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:code', 'community', 'Code', 'code', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:code', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:copimatica', 'community', 'Copimática', 'copimatica', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:copimatica', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:cort-cose', 'community', 'Cort&Cose', 'cort cose', 38.775125, -9.3401717, 'eycke6y9q', 'clothing_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:cort-cose', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:cortefiel', 'community', 'Cortefiel', 'cortefiel', 38.775125, -9.3401717, 'eycke6y9q', 'store', 'Cortefiel', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:cortefiel', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:ericeira', 'community', 'Ericeira', 'ericeira', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:ericeira', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:eureka', 'community', 'EUREKA', 'eureka', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:eureka', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:fabrica-dos-oculos', 'community', 'Fábrica dos Óculos', 'fabrica dos oculos', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:fabrica-dos-oculos', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:fotosport', 'community', 'Fotosport', 'fotosport', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:fotosport', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:fun-padel', 'community', 'FUN PADEL', 'fun padel', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:fun-padel', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:giovanni-galli', 'community', 'Giovanni Galli', 'giovanni galli', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:giovanni-galli', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:gms-store', 'community', 'GMS-Store', 'gms store', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:gms-store', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:grace-and-beauty', 'community', 'Grace and Beauty', 'grace and beauty', 38.775125, -9.3401717, 'eycke6y9q', 'beauty_salon', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:grace-and-beauty', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:guaruja-esoterico', 'community', 'Guarujá Esotérico', 'guaruja esoterico', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:guaruja-esoterico', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:hawkers', 'community', 'Hawkers', 'hawkers', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:hawkers', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:iservices', 'community', 'iServices', 'iservices', 38.775125, -9.3401717, 'eycke6y9q', 'phone_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:iservices', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:jack-jones', 'community', 'JACK & JONES', 'jack jones', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:jack-jones', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:lifephone-games', 'community', 'Lifephone Games', 'lifephone games', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:lifephone-games', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:lugar-da-joia', 'community', 'Lugar da Jóia', 'lugar da joia', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:lugar-da-joia', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:mais-optica', 'community', 'Mais Optica', 'mais optica', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:mais-optica', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:mayoral', 'community', 'Mayoral', 'mayoral', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:mayoral', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:meritus', 'community', 'Méritus', 'meritus', 38.775125, -9.3401717, 'eycke6y9q', 'barber', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:meritus', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:miniso', 'community', 'Miniso', 'miniso', 38.7750536, -9.3402539, 'eycke6y9h', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:miniso', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:mister-minit', 'community', 'Mister Minit', 'mister minit', 38.7749938, -9.3402759, 'eycke6y8e', 'shoe_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:mister-minit', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:mo', 'community', 'MO', 'mo', 38.7749106, -9.3403055, 'eycke6y85', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:mo', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:molaflex', 'community', 'MolaFlex', 'molaflex', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:molaflex', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:movida', 'community', 'Movida', 'movida', 38.775125, -9.3401717, 'eycke6y9q', 'gym', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:movida', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:myforce', 'community', 'MyForce', 'myforce', 38.775125, -9.3401717, 'eycke6y9q', 'car_repair', NULL, NULL, '-2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:myforce', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:normal', 'community', 'Normal', 'normal', 38.7756364, -9.3405784, 'eycke6ykk', 'store', 'Normal', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:normal', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:nos', 'community', 'NOS', 'nos', 38.7749009, -9.3400589, 'eycke6yb0', 'store', 'NOS', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:nos', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:oro-vivo', 'community', 'Oro Vivo', 'oro vivo', 38.775125, -9.3401717, 'eycke6y9q', 'store', 'Oro Vivo', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:oro-vivo', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:ortoger', 'community', 'Ortoger', 'ortoger', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:ortoger', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:ourivesaria-atlantis', 'community', 'Ourivesaria Atlantis', 'ourivesaria atlantis', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:ourivesaria-atlantis', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:perfumes-companhia', 'community', 'Perfumes & Companhia', 'perfumes companhia', 38.775125, -9.3401717, 'eycke6y9q', 'store', 'Perfumes & Companhia', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:perfumes-companhia', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:primebody', 'community', 'PRIMEBODY', 'primebody', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:primebody', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:punt-roma', 'community', 'Punt Roma', 'punt roma', 38.7748834, -9.3395971, 'eycke6z05', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:punt-roma', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:quatro-patas', 'community', 'Quatro Patas', 'quatro patas', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:quatro-patas', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:rima', 'community', 'Rima', 'rima', 38.775125, -9.3401717, 'eycke6y9q', 'salon', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:rima', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:rituals', 'community', 'Rituals', 'rituals', 38.775125, -9.3401717, 'eycke6y9q', 'store', 'Rituals', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:rituals', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:seaside', 'community', 'Seaside', 'seaside', 38.775125, -9.3401717, 'eycke6y9q', 'store', 'Seaside', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:seaside', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:smile-up', 'community', 'Smile.Up', 'smile up', 38.775125, -9.3401717, 'eycke6y9q', 'clinic', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:smile-up', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:stone-by-stone', 'community', 'Stone by Stone', 'stone by stone', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:stone-by-stone', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:stradivarius', 'community', 'Stradivarius', 'stradivarius', 38.7748714, -9.3392662, 'eycke6xrg', 'store', 'Stradivarius', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:stradivarius', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:suits-inc', 'community', 'Suits Inc', 'suits inc', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:suits-inc', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:tezenis', 'community', 'Tezenis', 'tezenis', 38.7748629, -9.3390834, 'eycke6xrz', 'store', 'Tezenis', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:tezenis', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:the-hair-shop', 'community', 'The Hair Shop', 'the hair shop', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:the-hair-shop', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:tramas', 'community', 'Tramas', 'tramas', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:tramas', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:unicambio', 'community', 'Unicâmbio', 'unicambio', 38.775125, -9.3401717, 'eycke6y9q', 'currency_exchange', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:unicambio', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:viagens-abreu', 'community', 'Viagens Abreu', 'viagens abreu', 38.7748495, -9.3387551, 'eycke6xxz', 'travel_agency', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:viagens-abreu', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:vilanova', 'community', 'Vilanova', 'vilanova', 38.775125, -9.3401717, 'eycke6y9q', 'store', 'Vilanova', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:vilanova', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:widex', 'community', 'Widex', 'widex', 38.775125, -9.3401717, 'eycke6y9q', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:widex', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:wink', 'community', 'Wiñk', 'wink', 38.775125, -9.3401717, 'eycke6y9q', 'nail_salon', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:wink', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:women-secret', 'community', 'Women’secret', 'women secret', 38.7748461, -9.3386044, 'eycke6xzf', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:women-secret', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:basilico', 'community', 'Basilico', 'basilico', 38.7750202, -9.3394727, 'eycke6z0y', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:basilico', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:bifanas-vendas-novas', 'community', 'Bifanas Vendas Novas', 'bifanas vendas novas', 38.7752492, -9.3391592, 'eycke6z6j', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:bifanas-vendas-novas', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:chez-croissant', 'community', 'Chez Croissant', 'chez croissant', 38.775125, -9.3401717, 'eycke6y9q', 'bakery', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:chez-croissant', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:hanami-sushi', 'community', 'Hanami Sushi', 'hanami sushi', 38.7752503, -9.3389953, 'eycke6zd1', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:hanami-sushi', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:mcdonalds', 'community', 'McDonalds', 'mcdonalds', 38.7750318, -9.3387027, 'eycke6zbb', 'restaurant', 'McDonald''s', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:mcdonalds', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:oakberry', 'community', 'OAKBERRY', 'oakberry', 38.775125, -9.3401717, 'eycke6y9q', 'juice', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:oakberry', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:quasi-pronti', 'community', 'Quasi Pronti', 'quasi pronti', 38.775314, -9.3392318, 'eycke6z6s', 'restaurant', NULL, NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:quasi-pronti', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:the-coffee-time', 'community', 'THE COFFEE TIME', 'the coffee time', 38.775125, -9.3401717, 'eycke6y9q', 'cafe', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:the-coffee-time', 'ODbL', '2026-12-28', 'kan690-alegro-sintra'),
('mall:alegro-sintra:wok-to-walk', 'community', 'Wok to Walk', 'wok to walk', 38.7747867, -9.3391258, 'eycke6xrw', 'restaurant', 'Wok to Walk', NULL, '2', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-sintra:wok-to-walk', 'ODbL', '2026-12-28', 'kan690-alegro-sintra')
ON CONFLICT (poi_id) DO NOTHING;
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('mall:alegro-sintra:acp', 'poi_type', 'financial_service'),
('mall:alegro-sintra:aldo', 'store_kind', 'shoes'),
('mall:alegro-sintra:ale-hop', 'store_kind', 'discount_store'),
('mall:alegro-sintra:bags-co', 'store_kind', 'handbag'),
('mall:alegro-sintra:bijou-brigitte', 'store_kind', 'jewelry'),
('mall:alegro-sintra:blue-kids', 'store_kind', 'clothing'),
('mall:alegro-sintra:calzedonia', 'store_kind', 'clothing'),
('mall:alegro-sintra:carpet-store', 'store_kind', 'carpet'),
('mall:alegro-sintra:catarino-joias-e-relogios', 'store_kind', 'jewelry'),
('mall:alegro-sintra:cb-weed', 'store_kind', 'beauty'),
('mall:alegro-sintra:cex', 'store_kind', 'electronics'),
('mall:alegro-sintra:code', 'store_kind', 'clothing'),
('mall:alegro-sintra:copimatica', 'store_kind', 'copy_shop'),
('mall:alegro-sintra:cortefiel', 'store_kind', 'clothing'),
('mall:alegro-sintra:ericeira', 'store_kind', 'sports'),
('mall:alegro-sintra:eureka', 'store_kind', 'newspaper_and_magazines'),
('mall:alegro-sintra:fabrica-dos-oculos', 'store_kind', 'eyewear_and_optician'),
('mall:alegro-sintra:fotosport', 'store_kind', 'photography_store_and_services'),
('mall:alegro-sintra:fun-padel', 'store_kind', 'sports'),
('mall:alegro-sintra:giovanni-galli', 'store_kind', 'mens_clothing'),
('mall:alegro-sintra:gms-store', 'store_kind', 'electronics'),
('mall:alegro-sintra:guaruja-esoterico', 'store_kind', 'gift'),
('mall:alegro-sintra:hawkers', 'store_kind', 'sunglasses'),
('mall:alegro-sintra:jack-jones', 'store_kind', 'clothing'),
('mall:alegro-sintra:lifephone-games', 'store_kind', 'phone'),
('mall:alegro-sintra:lugar-da-joia', 'store_kind', 'jewelry'),
('mall:alegro-sintra:mais-optica', 'store_kind', 'eyewear_and_optician'),
('mall:alegro-sintra:mayoral', 'store_kind', 'clothing'),
('mall:alegro-sintra:miniso', 'store_kind', 'gift'),
('mall:alegro-sintra:mister-minit', 'poi_type', 'locksmith'),
('mall:alegro-sintra:mo', 'store_kind', 'clothing'),
('mall:alegro-sintra:molaflex', 'store_kind', 'mattress'),
('mall:alegro-sintra:normal', 'store_kind', 'discount_store'),
('mall:alegro-sintra:nos', 'store_kind', 'phone'),
('mall:alegro-sintra:oro-vivo', 'store_kind', 'jewelry'),
('mall:alegro-sintra:ortoger', 'store_kind', 'medical_supply'),
('mall:alegro-sintra:ourivesaria-atlantis', 'store_kind', 'jewelry'),
('mall:alegro-sintra:perfumes-companhia', 'store_kind', 'beauty'),
('mall:alegro-sintra:primebody', 'store_kind', 'vitamins_and_supplements'),
('mall:alegro-sintra:punt-roma', 'store_kind', 'womens_clothing'),
('mall:alegro-sintra:quatro-patas', 'store_kind', 'pet'),
('mall:alegro-sintra:rituals', 'store_kind', 'beauty'),
('mall:alegro-sintra:seaside', 'store_kind', 'shoes'),
('mall:alegro-sintra:stone-by-stone', 'store_kind', 'jewelry'),
('mall:alegro-sintra:stradivarius', 'store_kind', 'clothing'),
('mall:alegro-sintra:suits-inc', 'store_kind', 'clothing'),
('mall:alegro-sintra:tezenis', 'store_kind', 'clothing'),
('mall:alegro-sintra:the-hair-shop', 'store_kind', 'beauty'),
('mall:alegro-sintra:tramas', 'store_kind', 'home'),
('mall:alegro-sintra:vilanova', 'store_kind', 'fashion_accessories'),
('mall:alegro-sintra:widex', 'store_kind', 'hearing_aid_provider'),
('mall:alegro-sintra:women-secret', 'store_kind', 'clothing'),
('mall:alegro-sintra:chez-croissant', 'poi_type', 'cafe');
