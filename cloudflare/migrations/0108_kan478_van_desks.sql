-- KAN-478 — a bulky-goods store's van-hire desk is not a car rental.
--
-- Owner, 2026-10-04: "The car_rental are services that they have inside of
-- the main store to transport the things people bought there, we don't need
-- that in our app ... We just need to have the store, with the correct type."
--
-- Read from production 2026-11-29: 40 AllThePlaces rows typed car_rental and named
-- after their host (Leroy Merlin, AKI, IKEA, Brico Depôt, ALLMAT,
-- Intermarché). For 39 the store is already served under its own name, a
-- bare chain name, or its successor's (AKI is now Leroy Merlin, KAN-479);
-- Intermarché de Urgeses is the Pinheiro Manso store, and both Sintra desks
-- are Sintra's one store (owner, 2026-11-29). ALLMAT Coina is not held and
-- is added below at the operator's published position.
--
-- Hidden, never deleted: poi_source_correction, as 0051-0053. The promoter
-- now rejects this shape (is_van_desk), so a refresh does not bring them back.
-- Reviewed list: docs/kan-478/van-desks-review.md. Safe to run twice.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', 'b622e281-5841-4654-b21a-2bac7eb4ab3e', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin (425 m)', '2026-11-29'),
  ('overture', '5bf0585d-a290-45dd-87c3-4a2d8091f6bf', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Alverca (910 m)', '2026-11-29'),
  ('overture', 'fee8b8ac-a802-4b54-bad8-5605165a5ff5', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin (622 m)', '2026-11-29'),
  ('overture', '05825d64-d753-457f-a895-efabdd7df3e2', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Barcelos Compact (425 m)', '2026-11-29'),
  ('overture', '345a1216-f04f-4e77-93fe-f26aba072490', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store not held; added below from allmat.pt', '2026-11-29'),
  ('overture', '86b7229e-52ba-4621-b73b-ca2cf7206943', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Barreiro Compact (6804 m)', '2026-11-29'),
  ('overture', '5fed8c9d-f510-4eaa-8629-ba4dcd4c3655', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Braga (962 m)', '2026-11-29'),
  ('overture', '964bd355-deca-45cb-8327-8d3b6032087a', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: AKI (540 m)', '2026-11-29'),
  ('overture', 'c5f01800-d451-4445-a80c-538e3ea77d46', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Aki, Cascais (2161 m)', '2026-11-29'),
  ('overture', '8eabd835-db13-400d-9d32-55172033880a', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin, Rua Luís A. Duarte Santos, Coimbra (desk position 20 km off)', '2026-11-29'),
  ('overture', '1a3e6537-a474-4f66-83f8-05f531b197b4', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Évora (189 m)', '2026-11-29'),
  ('overture', 'e19eaeec-2eb8-4942-be7e-8ca0469c5527', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Figueira da Foz Essencial (73 m)', '2026-11-29'),
  ('overture', 'e078da6b-9b9e-438d-9857-bf190945dcfc', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Construção - Gondomar (4242 m)', '2026-11-29'),
  ('overture', '79f4172e-822c-4514-95b9-c21ea6c196f3', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Guarda Compact (99774 m)', '2026-11-29'),
  ('overture', '30782686-25ef-4a3b-8f84-566696309214', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Intermarché Guimarães - Rua Pinheiro Manso (1735 m)', '2026-11-29'),
  ('overture', 'bacc2951-adad-4133-9319-41d1cd7b3bdf', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Guimarães Compact (5264 m)', '2026-11-29'),
  ('overture', 'ff47cbcd-bf32-435a-8279-47621c8655e8', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Alta de Lisboa (179 m)', '2026-11-29'),
  ('overture', '2ce8e9b9-1bbc-4477-8dfc-da025fd6ec74', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: LEROY MERLIN Projetos - Telheiras (430 m)', '2026-11-29'),
  ('overture', 'e203830f-4be9-4a75-a1bf-58e8da9f95fb', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: IKEA Loulé - Loja Móveis e Decoração (541 m)', '2026-11-29'),
  ('overture', 'a22dc23e-7b39-4925-9b1f-391bc6a95a33', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Construção - Loulé (208940 m)', '2026-11-29'),
  ('overture', 'd6f08529-b507-4357-b6f4-f24a2fbc71eb', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Brico Depôt Loures (2411 m)', '2026-11-29'),
  ('overture', '2a328214-6146-4659-a7c9-56eb679b2758', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: IKEA (509 m)', '2026-11-29'),
  ('overture', '65017db8-76d7-40e8-a0d1-56b508c4aee7', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: AKI (1293 m)', '2026-11-29'),
  ('overture', 'a3a23768-05d4-4845-9bf8-88ad3160bfe6', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Construção - Funchal (1276 m)', '2026-11-29'),
  ('overture', 'b120aff0-9a50-4a5d-bef2-3b8993814376', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin, R. de Domingos Oliveira, Maia (desk position is in the Algarve)', '2026-11-29'),
  ('overture', '41cac320-8a3c-483d-bc43-4003169f9f37', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Matosinhos (243 m)', '2026-11-29'),
  ('overture', '72881db5-c355-4d8f-a134-ce3bfac85272', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Oeiras Compact (111 m)', '2026-11-29'),
  ('overture', '9d9a54cf-7f62-4a85-addb-d1d79048bd48', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: AKI (1424 m)', '2026-11-29'),
  ('overture', '28fc12a3-0394-4157-8c6d-4ea7c4e35ba9', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Penafiel (404 m)', '2026-11-29'),
  ('overture', 'e5850f62-8513-4a0c-b22b-f10e44e381e1', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Portimão (78 m)', '2026-11-29'),
  ('overture', 'd373875c-705b-4424-8f0c-f88e5a4a44b1', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Brico Depôt Sintra (339 m)', '2026-11-29'),
  ('overture', '2948b3e0-b958-4525-a2db-eebf9f79f83b', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Construção - Santarém (583 m)', '2026-11-29'),
  ('overture', 'c59bc4e3-2c69-4231-87bc-37e6b6021dc4', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Construção - Setúbal (29 m)', '2026-11-29'),
  ('overture', 'dd88b233-11b6-408f-872c-73ead3ddd7ab', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin, Estrada Nacional, Sintra (the one Sintra store, owner 2026-11-29)', '2026-11-29'),
  ('overture', '90a1faf4-141f-4c50-acc3-05e4da447302', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin, Estrada Nacional, Sintra (the one Sintra store, owner 2026-11-29)', '2026-11-29'),
  ('overture', 'c44c2926-a581-4bad-a49a-afd54acf58eb', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Torres Vedras Compact (85327 m)', '2026-11-29'),
  ('overture', 'ad7693af-3c76-40d9-8391-d27090312bcc', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: LEROY MERLIN Construção - Viana do Castelo (10973 m)', '2026-11-29'),
  ('overture', '0a148f15-065c-4fb8-b316-8839d4421a6f', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Brico Depôt Gaia (265 m)', '2026-11-29'),
  ('overture', 'c8183a9d-31fa-470f-b7a1-fd628e709448', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin (96 m)', '2026-11-29'),
  ('overture', '92594c98-deb6-4b3c-be33-ff0ce138be24', 0, 'KAN-478: van-hire desk inside a store, not an errand (owner 2026-10-04); store held: Leroy Merlin Viseu Compact (1071 m)', '2026-11-29')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;

-- ALLMAT Coina: no row of ours holds it. Position and address from the
-- operator's contacts page (GPS N 38º 35.365' W 9º 02.733').
INSERT OR IGNORE INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, address, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) VALUES
  ('manual:allmat-coina', 'manual', 'ALLMAT Coina', 'allmat coina', 38.5894, -9.0456, 'eyced0v', 'store', 'Estrada Nacional 10, Km 17, 2830-412 Coina, Barreiro', 'active', '2026-11-29', 'kan-478', '2026-11-29', 'kan-478', 'operator', 'https://allmat.pt/contactos/', NULL, '2026-11-29', 'kan478-van-desks');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value)
  SELECT 'manual:allmat-coina', 'store_kind', 'hardware' WHERE EXISTS (SELECT 1 FROM curated_poi WHERE poi_id = 'manual:allmat-coina');
