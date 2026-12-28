-- KAN-690. Alegro Alfragide holds exactly the units its operator lists (read 2026-12-28).
-- Outline way/190982611, buffer 25 m. Written with reconcile_mall_list.py from alegro_alfragide.txt.
-- Nothing deleted.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', '5c6b2b3c-5b2f-4651-a57b-d65da087a2cb', 0, 'KAN-690: same shop as listed ''Flying Tiger Copenhagen'', held twice; the other row kept', '2026-12-28'),
  ('overture', '24bf988d-e50e-4597-aab7-90eccac99267', 0, 'KAN-690: Alegro Alfragide''s address but not on its tenant list, pinned 312 m outside', '2026-12-28'),
  ('overture', 'c30f3cf9-6b5e-47a3-928d-b680892e52e3', 0, 'KAN-690: listed ''JD Sports'' pinned 577 m outside Alegro Alfragide; the unit is served from a row inside', '2026-12-28'),
  ('overture', '166c1d2e-208d-409b-8658-4fc2da736d72', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '8ab1ac40-1fa2-4eb7-8c4f-bbbe3ad11101', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '9e1877e3-4f01-4dab-93d5-d73cb53b5092', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '3c764c5f-3fba-442f-8134-0c9ee687de7c', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '6167f3e8-5ae7-4ef7-8744-b9bea3f6fb84', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '7d662be3-f69c-4d04-8ee6-d1dcbcef82b2', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '7f302029-29db-443d-8f11-ec7aa1574ed3', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '8d6d931c-c95a-4923-b352-5d3a9182a95e', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', 'a3420734-0c41-47bf-9986-409801450004', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', 'd6682765-15e1-40ca-bde4-6ffa9ac4d0a0', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '13525c27-9f08-424a-a1b2-a373693faad0', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '353e61f5-16a9-4932-afad-c498da4ccd55', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '39b6811f-639c-4c13-aefe-e18ecafebf5a', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '452b9896-99d8-42a0-8a83-bd7383a903cb', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '4de2d7d1-7f2a-42cd-8a34-ec994cafd95b', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '6bbeea6d-2bad-4b01-813b-1d3dbd30cecf', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '863adeee-87ca-4899-a115-e3fde1f3be9e', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '91618ac2-3d27-48e0-8259-bbbb10e694e9', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', 'daf7dfdf-ed6c-433b-adb3-d35298186767', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', 'f45bb3c1-a7c1-4464-ad07-c39f6ed3ac28', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', 'fcf7498c-34d4-4a31-abc9-0c6c5a24ec59', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '0a2cdbb1-42a4-4bdd-87e1-546025928e6c', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28'),
  ('overture', '86e11ad9-e406-4667-a137-04780eb928c2', 0, 'KAN-690: not on the Alegro Alfragide tenant list', '2026-12-28')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
UPDATE overture_poi SET primary_poi_type = 'supermarket', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '6ef5961e-3d99-4627-b24d-57596e116b0a';
DELETE FROM overture_poi_type WHERE overture_id = '6ef5961e-3d99-4627-b24d-57596e116b0a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6ef5961e-3d99-4627-b24d-57596e116b0a', 'supermarket', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6ef5961e-3d99-4627-b24d-57596e116b0a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '6f26f42a-4a45-4a81-a2ed-3bdd187b2448';
DELETE FROM overture_poi_type WHERE overture_id = '6f26f42a-4a45-4a81-a2ed-3bdd187b2448';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6f26f42a-4a45-4a81-a2ed-3bdd187b2448', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6f26f42a-4a45-4a81-a2ed-3bdd187b2448' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('6f26f42a-4a45-4a81-a2ed-3bdd187b2448', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '7c49368e-6f02-4a7b-8b78-168848235e4c';
DELETE FROM overture_poi_type WHERE overture_id = '7c49368e-6f02-4a7b-8b78-168848235e4c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7c49368e-6f02-4a7b-8b78-168848235e4c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7c49368e-6f02-4a7b-8b78-168848235e4c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7c49368e-6f02-4a7b-8b78-168848235e4c', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'mini_market', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'e5aace31-c8a4-4985-b54e-7b0341a848ed';
DELETE FROM overture_poi_type WHERE overture_id = 'e5aace31-c8a4-4985-b54e-7b0341a848ed';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e5aace31-c8a4-4985-b54e-7b0341a848ed', 'mini_market', 0), ('e5aace31-c8a4-4985-b54e-7b0341a848ed', 'store', 1);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e5aace31-c8a4-4985-b54e-7b0341a848ed' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e5aace31-c8a4-4985-b54e-7b0341a848ed', 'store_kind', 'health_food');
UPDATE overture_poi SET primary_poi_type = 'movie_theater', floor = '2', updated_at = '2026-12-28' WHERE overture_id = 'bc4d8ee1-d465-4948-b7aa-4ae85ea46d08';
DELETE FROM overture_poi_type WHERE overture_id = 'bc4d8ee1-d465-4948-b7aa-4ae85ea46d08';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bc4d8ee1-d465-4948-b7aa-4ae85ea46d08', 'movie_theater', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'bc4d8ee1-d465-4948-b7aa-4ae85ea46d08' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'e0bba301-a363-4b22-9957-74a39f647dd0';
DELETE FROM overture_poi_type WHERE overture_id = 'e0bba301-a363-4b22-9957-74a39f647dd0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e0bba301-a363-4b22-9957-74a39f647dd0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e0bba301-a363-4b22-9957-74a39f647dd0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e0bba301-a363-4b22-9957-74a39f647dd0', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'post', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'bfbaa429-4519-4a92-8e98-f178a710485c';
DELETE FROM overture_poi_type WHERE overture_id = 'bfbaa429-4519-4a92-8e98-f178a710485c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bfbaa429-4519-4a92-8e98-f178a710485c', 'post', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'bfbaa429-4519-4a92-8e98-f178a710485c' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '06720928-732d-44ff-b98a-e98baf7d0be3';
DELETE FROM overture_poi_type WHERE overture_id = '06720928-732d-44ff-b98a-e98baf7d0be3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('06720928-732d-44ff-b98a-e98baf7d0be3', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '06720928-732d-44ff-b98a-e98baf7d0be3' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('06720928-732d-44ff-b98a-e98baf7d0be3', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'pharmacy', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'dfce091c-6e30-4b7e-9939-9e0539476613';
DELETE FROM overture_poi_type WHERE overture_id = 'dfce091c-6e30-4b7e-9939-9e0539476613';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dfce091c-6e30-4b7e-9939-9e0539476613', 'pharmacy', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'dfce091c-6e30-4b7e-9939-9e0539476613' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '3a3d0049-e314-4c3b-8e83-9bb999bf41ba';
DELETE FROM overture_poi_type WHERE overture_id = '3a3d0049-e314-4c3b-8e83-9bb999bf41ba';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3a3d0049-e314-4c3b-8e83-9bb999bf41ba', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3a3d0049-e314-4c3b-8e83-9bb999bf41ba' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('3a3d0049-e314-4c3b-8e83-9bb999bf41ba', 'store_kind', 'gift');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '7cf367f6-f4ff-4aaf-b447-2bd849938ce9';
DELETE FROM overture_poi_type WHERE overture_id = '7cf367f6-f4ff-4aaf-b447-2bd849938ce9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7cf367f6-f4ff-4aaf-b447-2bd849938ce9', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '7cf367f6-f4ff-4aaf-b447-2bd849938ce9' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('7cf367f6-f4ff-4aaf-b447-2bd849938ce9', 'store_kind', 'books');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '99e905a5-afc2-4fbe-80f8-9d469493177c';
DELETE FROM overture_poi_type WHERE overture_id = '99e905a5-afc2-4fbe-80f8-9d469493177c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('99e905a5-afc2-4fbe-80f8-9d469493177c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '99e905a5-afc2-4fbe-80f8-9d469493177c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('99e905a5-afc2-4fbe-80f8-9d469493177c', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'phone_repair', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'e69420cb-5f6b-4f7e-8197-e4d01a3b37e6';
DELETE FROM overture_poi_type WHERE overture_id = 'e69420cb-5f6b-4f7e-8197-e4d01a3b37e6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e69420cb-5f6b-4f7e-8197-e4d01a3b37e6', 'phone_repair', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e69420cb-5f6b-4f7e-8197-e4d01a3b37e6' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'c71ca5fb-6411-4b6b-8a44-518ac99f4be0';
DELETE FROM overture_poi_type WHERE overture_id = 'c71ca5fb-6411-4b6b-8a44-518ac99f4be0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c71ca5fb-6411-4b6b-8a44-518ac99f4be0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c71ca5fb-6411-4b6b-8a44-518ac99f4be0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('c71ca5fb-6411-4b6b-8a44-518ac99f4be0', 'store_kind', 'sports');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '6c182566-08a7-4fc4-8ee0-d4f2d01daea9';
DELETE FROM overture_poi_type WHERE overture_id = '6c182566-08a7-4fc4-8ee0-d4f2d01daea9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6c182566-08a7-4fc4-8ee0-d4f2d01daea9', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6c182566-08a7-4fc4-8ee0-d4f2d01daea9' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('6c182566-08a7-4fc4-8ee0-d4f2d01daea9', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '02f5202f-7c62-4d42-8d67-e591d8f5a4f1';
DELETE FROM overture_poi_type WHERE overture_id = '02f5202f-7c62-4d42-8d67-e591d8f5a4f1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('02f5202f-7c62-4d42-8d67-e591d8f5a4f1', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '02f5202f-7c62-4d42-8d67-e591d8f5a4f1' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('02f5202f-7c62-4d42-8d67-e591d8f5a4f1', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '36b5668c-6529-4a4e-b1a4-48349e9101e4';
DELETE FROM overture_poi_type WHERE overture_id = '36b5668c-6529-4a4e-b1a4-48349e9101e4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('36b5668c-6529-4a4e-b1a4-48349e9101e4', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '36b5668c-6529-4a4e-b1a4-48349e9101e4' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('36b5668c-6529-4a4e-b1a4-48349e9101e4', 'store_kind', 'shoes');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '84a7d10d-c78b-465d-adbd-fa169dc8cc06';
DELETE FROM overture_poi_type WHERE overture_id = '84a7d10d-c78b-465d-adbd-fa169dc8cc06';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('84a7d10d-c78b-465d-adbd-fa169dc8cc06', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '84a7d10d-c78b-465d-adbd-fa169dc8cc06' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('84a7d10d-c78b-465d-adbd-fa169dc8cc06', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'fa08521a-3571-48c2-bdf1-4f76eeac45b0';
DELETE FROM overture_poi_type WHERE overture_id = 'fa08521a-3571-48c2-bdf1-4f76eeac45b0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fa08521a-3571-48c2-bdf1-4f76eeac45b0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'fa08521a-3571-48c2-bdf1-4f76eeac45b0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('fa08521a-3571-48c2-bdf1-4f76eeac45b0', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '852cfbd4-1c96-4057-b00a-d7b3656d8031';
DELETE FROM overture_poi_type WHERE overture_id = '852cfbd4-1c96-4057-b00a-d7b3656d8031';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('852cfbd4-1c96-4057-b00a-d7b3656d8031', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '852cfbd4-1c96-4057-b00a-d7b3656d8031' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('852cfbd4-1c96-4057-b00a-d7b3656d8031', 'store_kind', 'eyewear_and_optician');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'e18d0981-7985-47ee-acac-b9be8b74bab0';
DELETE FROM overture_poi_type WHERE overture_id = 'e18d0981-7985-47ee-acac-b9be8b74bab0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e18d0981-7985-47ee-acac-b9be8b74bab0', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e18d0981-7985-47ee-acac-b9be8b74bab0' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('e18d0981-7985-47ee-acac-b9be8b74bab0', 'store_kind', 'phone');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '2dfc7bd2-93f0-45da-a0e6-e61e9034de79';
DELETE FROM overture_poi_type WHERE overture_id = '2dfc7bd2-93f0-45da-a0e6-e61e9034de79';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2dfc7bd2-93f0-45da-a0e6-e61e9034de79', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '2dfc7bd2-93f0-45da-a0e6-e61e9034de79' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('2dfc7bd2-93f0-45da-a0e6-e61e9034de79', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '99704cb3-43a8-4e37-a0e5-cba9bf6e808f';
DELETE FROM overture_poi_type WHERE overture_id = '99704cb3-43a8-4e37-a0e5-cba9bf6e808f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('99704cb3-43a8-4e37-a0e5-cba9bf6e808f', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '99704cb3-43a8-4e37-a0e5-cba9bf6e808f' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('99704cb3-43a8-4e37-a0e5-cba9bf6e808f', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '1f88bc21-021a-46b2-9b1e-5ddfdd534dcb';
DELETE FROM overture_poi_type WHERE overture_id = '1f88bc21-021a-46b2-9b1e-5ddfdd534dcb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1f88bc21-021a-46b2-9b1e-5ddfdd534dcb', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '1f88bc21-021a-46b2-9b1e-5ddfdd534dcb' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('1f88bc21-021a-46b2-9b1e-5ddfdd534dcb', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '77f12b10-db74-46cf-943b-0f65ca4c4749';
DELETE FROM overture_poi_type WHERE overture_id = '77f12b10-db74-46cf-943b-0f65ca4c4749';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('77f12b10-db74-46cf-943b-0f65ca4c4749', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '77f12b10-db74-46cf-943b-0f65ca4c4749' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('77f12b10-db74-46cf-943b-0f65ca4c4749', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'facb4d31-a75f-4ffe-82a0-28e86ef5908a';
DELETE FROM overture_poi_type WHERE overture_id = 'facb4d31-a75f-4ffe-82a0-28e86ef5908a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('facb4d31-a75f-4ffe-82a0-28e86ef5908a', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'facb4d31-a75f-4ffe-82a0-28e86ef5908a' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('facb4d31-a75f-4ffe-82a0-28e86ef5908a', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '464b2de4-6aaf-4a93-91b4-8330703951af';
DELETE FROM overture_poi_type WHERE overture_id = '464b2de4-6aaf-4a93-91b4-8330703951af';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('464b2de4-6aaf-4a93-91b4-8330703951af', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '464b2de4-6aaf-4a93-91b4-8330703951af' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('464b2de4-6aaf-4a93-91b4-8330703951af', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '648794fc-2b9f-45e1-88ed-7a4e3a611842';
DELETE FROM overture_poi_type WHERE overture_id = '648794fc-2b9f-45e1-88ed-7a4e3a611842';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('648794fc-2b9f-45e1-88ed-7a4e3a611842', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '648794fc-2b9f-45e1-88ed-7a4e3a611842' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('648794fc-2b9f-45e1-88ed-7a4e3a611842', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'hairdresser', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'bf8c7bd9-800c-41e0-b482-a960a9dad113';
DELETE FROM overture_poi_type WHERE overture_id = 'bf8c7bd9-800c-41e0-b482-a960a9dad113';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bf8c7bd9-800c-41e0-b482-a960a9dad113', 'hairdresser', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'bf8c7bd9-800c-41e0-b482-a960a9dad113' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '86a3e9ef-5893-456a-9554-ab24d47e0cc3';
DELETE FROM overture_poi_type WHERE overture_id = '86a3e9ef-5893-456a-9554-ab24d47e0cc3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('86a3e9ef-5893-456a-9554-ab24d47e0cc3', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '86a3e9ef-5893-456a-9554-ab24d47e0cc3' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('86a3e9ef-5893-456a-9554-ab24d47e0cc3', 'store_kind', 'beauty');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '9527131f-3c17-40a5-8cd8-953b588bf4ca';
DELETE FROM overture_poi_type WHERE overture_id = '9527131f-3c17-40a5-8cd8-953b588bf4ca';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9527131f-3c17-40a5-8cd8-953b588bf4ca', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9527131f-3c17-40a5-8cd8-953b588bf4ca' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('9527131f-3c17-40a5-8cd8-953b588bf4ca', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'car_wash', floor = '-2', updated_at = '2026-12-28' WHERE overture_id = '6eb668f1-5dc3-4f6f-b094-7e7548583bdc';
DELETE FROM overture_poi_type WHERE overture_id = '6eb668f1-5dc3-4f6f-b094-7e7548583bdc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6eb668f1-5dc3-4f6f-b094-7e7548583bdc', 'car_wash', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '6eb668f1-5dc3-4f6f-b094-7e7548583bdc' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '3867410c-5d92-4a78-9cba-af4bfa5b32bc';
DELETE FROM overture_poi_type WHERE overture_id = '3867410c-5d92-4a78-9cba-af4bfa5b32bc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3867410c-5d92-4a78-9cba-af4bfa5b32bc', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3867410c-5d92-4a78-9cba-af4bfa5b32bc' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('3867410c-5d92-4a78-9cba-af4bfa5b32bc', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '358b87d2-c323-484e-bc2d-35308309bf84';
DELETE FROM overture_poi_type WHERE overture_id = '358b87d2-c323-484e-bc2d-35308309bf84';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('358b87d2-c323-484e-bc2d-35308309bf84', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '358b87d2-c323-484e-bc2d-35308309bf84' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('358b87d2-c323-484e-bc2d-35308309bf84', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '08f2d176-843a-4754-85d8-d5c78680840e';
DELETE FROM overture_poi_type WHERE overture_id = '08f2d176-843a-4754-85d8-d5c78680840e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('08f2d176-843a-4754-85d8-d5c78680840e', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '08f2d176-843a-4754-85d8-d5c78680840e' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('08f2d176-843a-4754-85d8-d5c78680840e', 'store_kind', 'jewelry');
UPDATE overture_poi SET primary_poi_type = 'currency_exchange', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '3888ea1d-c403-4a5d-9cd2-2bb883fe8ced';
DELETE FROM overture_poi_type WHERE overture_id = '3888ea1d-c403-4a5d-9cd2-2bb883fe8ced';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3888ea1d-c403-4a5d-9cd2-2bb883fe8ced', 'currency_exchange', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '3888ea1d-c403-4a5d-9cd2-2bb883fe8ced' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '60a5cf1e-cd60-4c60-828b-00cd7eb1f6cc';
DELETE FROM overture_poi_type WHERE overture_id = '60a5cf1e-cd60-4c60-828b-00cd7eb1f6cc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('60a5cf1e-cd60-4c60-828b-00cd7eb1f6cc', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '60a5cf1e-cd60-4c60-828b-00cd7eb1f6cc' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('60a5cf1e-cd60-4c60-828b-00cd7eb1f6cc', 'store_kind', 'clothing');
UPDATE overture_poi SET primary_poi_type = 'bakery', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '99f939f3-bf9f-4c4d-827a-72a56c405587';
DELETE FROM overture_poi_type WHERE overture_id = '99f939f3-bf9f-4c4d-827a-72a56c405587';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('99f939f3-bf9f-4c4d-827a-72a56c405587', 'bakery', 0), ('99f939f3-bf9f-4c4d-827a-72a56c405587', 'cafe', 1);
DELETE FROM overture_poi_attribute WHERE overture_id = '99f939f3-bf9f-4c4d-827a-72a56c405587' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'bakery', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'c6682923-af6a-4e0a-8057-bc55e15ddfc7';
DELETE FROM overture_poi_type WHERE overture_id = 'c6682923-af6a-4e0a-8057-bc55e15ddfc7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c6682923-af6a-4e0a-8057-bc55e15ddfc7', 'bakery', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c6682923-af6a-4e0a-8057-bc55e15ddfc7' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'da02f85e-d7c6-4dd0-9ba5-62f0b7770e4a';
DELETE FROM overture_poi_type WHERE overture_id = 'da02f85e-d7c6-4dd0-9ba5-62f0b7770e4a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('da02f85e-d7c6-4dd0-9ba5-62f0b7770e4a', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'da02f85e-d7c6-4dd0-9ba5-62f0b7770e4a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'e4cb8700-58d0-43d9-8fb6-3496a78aa59b';
DELETE FROM overture_poi_type WHERE overture_id = 'e4cb8700-58d0-43d9-8fb6-3496a78aa59b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e4cb8700-58d0-43d9-8fb6-3496a78aa59b', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'e4cb8700-58d0-43d9-8fb6-3496a78aa59b' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '374948b3-cd47-4bd3-ba09-e767dad47136';
DELETE FROM overture_poi_type WHERE overture_id = '374948b3-cd47-4bd3-ba09-e767dad47136';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('374948b3-cd47-4bd3-ba09-e767dad47136', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '374948b3-cd47-4bd3-ba09-e767dad47136' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '408892a2-b0b7-405c-9522-11d3d14e9f37';
DELETE FROM overture_poi_type WHERE overture_id = '408892a2-b0b7-405c-9522-11d3d14e9f37';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('408892a2-b0b7-405c-9522-11d3d14e9f37', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '408892a2-b0b7-405c-9522-11d3d14e9f37' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'store', floor = '0', updated_at = '2026-12-28' WHERE overture_id = '969723a7-f610-4d1d-b6ed-293fcdec163d';
DELETE FROM overture_poi_type WHERE overture_id = '969723a7-f610-4d1d-b6ed-293fcdec163d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('969723a7-f610-4d1d-b6ed-293fcdec163d', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '969723a7-f610-4d1d-b6ed-293fcdec163d' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('969723a7-f610-4d1d-b6ed-293fcdec163d', 'store_kind', 'coffee_supplies');
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '838d8d3c-df2c-4691-a866-d9e55a63ea4a';
DELETE FROM overture_poi_type WHERE overture_id = '838d8d3c-df2c-4691-a866-d9e55a63ea4a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('838d8d3c-df2c-4691-a866-d9e55a63ea4a', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '838d8d3c-df2c-4691-a866-d9e55a63ea4a' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'c4a96689-8a28-44ed-97fb-e6c7275f34ab';
DELETE FROM overture_poi_type WHERE overture_id = 'c4a96689-8a28-44ed-97fb-e6c7275f34ab';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c4a96689-8a28-44ed-97fb-e6c7275f34ab', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'c4a96689-8a28-44ed-97fb-e6c7275f34ab' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'b9c2c78e-8c64-4165-b6cb-ea3f9884a513';
DELETE FROM overture_poi_type WHERE overture_id = 'b9c2c78e-8c64-4165-b6cb-ea3f9884a513';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b9c2c78e-8c64-4165-b6cb-ea3f9884a513', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'b9c2c78e-8c64-4165-b6cb-ea3f9884a513' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'de9d5391-4bf3-4159-a9ad-2ced948baa91';
DELETE FROM overture_poi_type WHERE overture_id = 'de9d5391-4bf3-4159-a9ad-2ced948baa91';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('de9d5391-4bf3-4159-a9ad-2ced948baa91', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'de9d5391-4bf3-4159-a9ad-2ced948baa91' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '732cfc28-71e6-4469-82bf-06f6a3de2440';
DELETE FROM overture_poi_type WHERE overture_id = '732cfc28-71e6-4469-82bf-06f6a3de2440';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('732cfc28-71e6-4469-82bf-06f6a3de2440', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '732cfc28-71e6-4469-82bf-06f6a3de2440' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'cafe', floor = '0', updated_at = '2026-12-28' WHERE overture_id = 'a497f12c-c1fe-4fa1-b8f0-bf9a4604810f';
DELETE FROM overture_poi_type WHERE overture_id = 'a497f12c-c1fe-4fa1-b8f0-bf9a4604810f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a497f12c-c1fe-4fa1-b8f0-bf9a4604810f', 'cafe', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a497f12c-c1fe-4fa1-b8f0-bf9a4604810f' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = '391758ff-68c5-483b-8eda-6b956aba14b6';
DELETE FROM overture_poi_type WHERE overture_id = '391758ff-68c5-483b-8eda-6b956aba14b6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('391758ff-68c5-483b-8eda-6b956aba14b6', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '391758ff-68c5-483b-8eda-6b956aba14b6' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'a4bd58c4-b721-458c-a04f-054cf8849847';
DELETE FROM overture_poi_type WHERE overture_id = 'a4bd58c4-b721-458c-a04f-054cf8849847';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a4bd58c4-b721-458c-a04f-054cf8849847', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a4bd58c4-b721-458c-a04f-054cf8849847' AND dimension = 'store_kind';
UPDATE overture_poi SET primary_poi_type = 'restaurant', floor = '1', updated_at = '2026-12-28' WHERE overture_id = 'f646c714-4b77-4d33-8558-1b31082c4f90';
DELETE FROM overture_poi_type WHERE overture_id = 'f646c714-4b77-4d33-8558-1b31082c4f90';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f646c714-4b77-4d33-8558-1b31082c4f90', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'f646c714-4b77-4d33-8558-1b31082c4f90' AND dimension = 'store_kind';
UPDATE curated_poi SET primary_poi_type = 'restaurant', floor = '0', updated_at = '2026-12-28', updated_by = 'kan-439-mall-tenants' WHERE poi_id = 'osm:node/10213543175';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10213543175' AND dimension IN ('store_kind', 'poi_type');
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) VALUES
('mall:alegro-alfragide:5asec', 'community', '5àSec', '5asec', 38.7273766, -9.2185637, 'eyckq4p5r', 'laundry', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:5asec', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:ale-hop', 'community', 'Ale-Hop', 'ale hop', 38.7274259, -9.218634, 'eyckq4p5w', 'store', 'Ale-Hop', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:ale-hop', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:beontime', 'community', 'Beontime', 'beontime', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:beontime', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:botaminuto', 'community', 'BotaMinuto', 'botaminuto', 38.7274622, -9.2188894, 'eyckq4p5b', 'shoe_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:botaminuto', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:catarino-joias-e-relogios', 'community', 'Catarino – Jóias e Relógios', 'catarino joias e relogios', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:catarino-joias-e-relogios', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:copimatica', 'community', 'Copimática', 'copimatica', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:copimatica', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:cort-cose', 'community', 'Cort&Cose', 'cort cose', 38.7274622, -9.2188894, 'eyckq4p5b', 'clothing_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:cort-cose', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:didatic', 'community', 'Didatic', 'didatic', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:didatic', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:equivalenza', 'community', 'Equivalenza', 'equivalenza', 38.7277314, -9.2190166, 'eyckq4nvm', 'store', 'Equivalenza', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:equivalenza', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:ericeira-surf-shop', 'community', 'Ericeira Surf Shop', 'ericeira surf shop', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Ericeira Surf & Skate', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:ericeira-surf-shop', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:estilo-visao', 'community', 'Estilo Visão', 'estilo visao', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:estilo-visao', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:fotosport', 'community', 'Fotosport', 'fotosport', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:fotosport', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:giovanni-galli', 'community', 'Giovanni Galli', 'giovanni galli', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:giovanni-galli', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:gms-store', 'community', 'GMS – Store', 'gms store', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:gms-store', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:horto-do-campo-grande', 'community', 'Horto do Campo Grande', 'horto do campo grande', 38.7274622, -9.2188894, 'eyckq4p5b', 'florist', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:horto-do-campo-grande', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:ink-go', 'community', 'Ink&Go', 'ink go', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:ink-go', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:intimissimi-uomo', 'community', 'Intimissimi Uomo', 'intimissimi uomo', 38.72792, -9.2192692, 'eyckq4nwr', 'store', 'Intimissimi', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:intimissimi-uomo', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:jean-louis-david', 'community', 'Jean Louis David', 'jean louis david', 38.7274622, -9.2188894, 'eyckq4p5b', 'hairdresser', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:jean-louis-david', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:la-casa-de-las-carcasas', 'community', 'LA CASA DE LAS CARCASAS', 'la casa de las carcasas', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:la-casa-de-las-carcasas', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:lion-of-porches', 'community', 'Lion of Porches', 'lion of porches', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Lion of Porches', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:lion-of-porches', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:maria-croissant', 'community', 'Maria Croissant', 'maria croissant', 38.7274622, -9.2188894, 'eyckq4p5b', 'bakery', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:maria-croissant', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:mayoral', 'community', 'Mayoral', 'mayoral', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:mayoral', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:meritus', 'community', 'MÉRITUS', 'meritus', 38.7274622, -9.2188894, 'eyckq4p5b', 'barber', NULL, NULL, '-1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:meritus', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:misako', 'community', 'Misako', 'misako', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:misako', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:mo', 'community', 'MO', 'mo', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:mo', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:nails-4-us', 'community', 'Nails 4’Us', 'nails 4 us', 38.7274622, -9.2188894, 'eyckq4p5b', 'nail_salon', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:nails-4-us', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:natura', 'community', 'Natura', 'natura', 38.7276824, -9.2184836, 'eyckq4pm1', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:natura', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:new-story', 'community', 'New Story', 'new story', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:new-story', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:normal', 'community', 'NORMAL', 'normal', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Normal', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:normal', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:oro-vivo', 'community', 'Oro Vivo', 'oro vivo', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Oro Vivo', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:oro-vivo', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:pandora', 'community', 'Pandora', 'pandora', 38.7282536, -9.219704, 'eyckq4q2m', 'store', 'Pandora', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:pandora', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:phonesinn', 'community', 'PhonesInn', 'phonesinn', 38.7274622, -9.2188894, 'eyckq4p5b', 'phone_repair', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:phonesinn', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:quatro-patas', 'community', 'Quatro Patas', 'quatro patas', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:quatro-patas', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:quebramar', 'community', 'Quebramar', 'quebramar', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Quebramar', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:quebramar', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:rima', 'community', 'Rima', 'rima', 38.7274622, -9.2188894, 'eyckq4p5b', 'salon', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:rima', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:scalpers', 'community', 'Scalpers', 'scalpers', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Scalpers', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:scalpers', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:smile-up', 'community', 'Smile up', 'smile up', 38.7274622, -9.2188894, 'eyckq4p5b', 'clinic', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:smile-up', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:stradivarius', 'community', 'Stradivarius', 'stradivarius', 38.7285393, -9.2200685, 'eyckq4q4h', 'store', 'Stradivarius', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:stradivarius', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:suits-inc', 'community', 'SUITS INC', 'suits inc', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:suits-inc', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:swarovski', 'community', 'Swarovski', 'swarovski', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Swarovski', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:swarovski', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:tiffosi', 'community', 'Tiffosi', 'tiffosi', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Tiffosi', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:tiffosi', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:viagens-abreu', 'community', 'Viagens Abreu', 'viagens abreu', 38.7287804, -9.2202016, 'eyckq4q53', 'travel_agency', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:viagens-abreu', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:vilanova', 'community', 'Vilanova', 'vilanova', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Vilanova', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:vilanova', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:vip-malas', 'community', 'Vip Malas', 'vip malas', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:vip-malas', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:vodafone', 'community', 'Vodafone', 'vodafone', 38.7287123, -9.2201137, 'eyckq4q55', 'store', 'Vodafone', NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:vodafone', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:widex', 'community', 'Widex', 'widex', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:widex', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:wink', 'community', 'Wink', 'wink', 38.7274622, -9.2188894, 'eyckq4p5b', 'nail_salon', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:wink', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:women-secret', 'community', 'Women’secret', 'women secret', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:women-secret', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:zippy', 'community', 'Zippy', 'zippy', 38.7274622, -9.2188894, 'eyckq4p5b', 'store', 'Zippy', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:zippy', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:alentejo', 'community', 'Alentejo', 'alentejo', 38.7279026, -9.2186217, 'eyckq4pnq', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:alentejo', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:bifanas-vendas-novas', 'community', 'Bifanas Vendas Novas', 'bifanas vendas novas', 38.7279713, -9.2185563, 'eyckq4pqb', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:bifanas-vendas-novas', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:italian-republic', 'community', 'Italian Republic', 'italian republic', 38.7276427, -9.2184303, 'eyckq4pkg', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:italian-republic', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:joshua-s-shoarma', 'community', 'Joshua´s Shoarma', 'joshua s shoarma', 38.7279337, -9.2185058, 'eyckq4pq9', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:joshua-s-shoarma', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:la-parrilla', 'community', 'La Parrilla', 'la parrilla', 38.7274622, -9.2188894, 'eyckq4p5b', 'restaurant', NULL, NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:la-parrilla', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide'),
('mall:alegro-alfragide:weeel', 'community', 'Weeel', 'weeel', 38.7278687, -9.2185763, 'eyckq4pnp', 'ice_cream', NULL, NULL, '0', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:alegro-alfragide:weeel', 'ODbL', '2026-12-28', 'kan690-alegro-alfragide')
ON CONFLICT (poi_id) DO NOTHING;
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('mall:alegro-alfragide:ale-hop', 'store_kind', 'discount_store'),
('mall:alegro-alfragide:beontime', 'store_kind', 'watch'),
('mall:alegro-alfragide:botaminuto', 'poi_type', 'locksmith'),
('mall:alegro-alfragide:catarino-joias-e-relogios', 'store_kind', 'jewelry'),
('mall:alegro-alfragide:copimatica', 'store_kind', 'copy_shop'),
('mall:alegro-alfragide:didatic', 'store_kind', 'toys'),
('mall:alegro-alfragide:equivalenza', 'store_kind', 'beauty'),
('mall:alegro-alfragide:ericeira-surf-shop', 'store_kind', 'sports'),
('mall:alegro-alfragide:estilo-visao', 'store_kind', 'eyewear_and_optician'),
('mall:alegro-alfragide:fotosport', 'store_kind', 'photography_store_and_services'),
('mall:alegro-alfragide:giovanni-galli', 'store_kind', 'mens_clothing'),
('mall:alegro-alfragide:gms-store', 'store_kind', 'electronics'),
('mall:alegro-alfragide:ink-go', 'store_kind', 'office_equipment'),
('mall:alegro-alfragide:intimissimi-uomo', 'store_kind', 'mens_clothing'),
('mall:alegro-alfragide:la-casa-de-las-carcasas', 'store_kind', 'phone'),
('mall:alegro-alfragide:lion-of-porches', 'store_kind', 'clothing'),
('mall:alegro-alfragide:maria-croissant', 'poi_type', 'cafe'),
('mall:alegro-alfragide:mayoral', 'store_kind', 'clothing'),
('mall:alegro-alfragide:misako', 'store_kind', 'jewelry'),
('mall:alegro-alfragide:mo', 'store_kind', 'clothing'),
('mall:alegro-alfragide:natura', 'store_kind', 'clothing'),
('mall:alegro-alfragide:new-story', 'store_kind', 'handbag'),
('mall:alegro-alfragide:normal', 'store_kind', 'discount_store'),
('mall:alegro-alfragide:oro-vivo', 'store_kind', 'jewelry'),
('mall:alegro-alfragide:pandora', 'store_kind', 'jewelry'),
('mall:alegro-alfragide:phonesinn', 'store_kind', 'phone'),
('mall:alegro-alfragide:phonesinn', 'poi_type', 'store'),
('mall:alegro-alfragide:quatro-patas', 'store_kind', 'pet'),
('mall:alegro-alfragide:quebramar', 'store_kind', 'clothing'),
('mall:alegro-alfragide:scalpers', 'store_kind', 'clothing'),
('mall:alegro-alfragide:stradivarius', 'store_kind', 'clothing'),
('mall:alegro-alfragide:suits-inc', 'store_kind', 'clothing'),
('mall:alegro-alfragide:swarovski', 'store_kind', 'jewelry'),
('mall:alegro-alfragide:tiffosi', 'store_kind', 'clothing'),
('mall:alegro-alfragide:vilanova', 'store_kind', 'fashion_accessories'),
('mall:alegro-alfragide:vip-malas', 'store_kind', 'luggage'),
('mall:alegro-alfragide:vodafone', 'store_kind', 'phone'),
('mall:alegro-alfragide:widex', 'store_kind', 'hearing_aid_provider'),
('mall:alegro-alfragide:women-secret', 'store_kind', 'clothing'),
('mall:alegro-alfragide:zippy', 'store_kind', 'clothing');
