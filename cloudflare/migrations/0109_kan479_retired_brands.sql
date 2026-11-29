-- KAN-479 — retired brands: Jumbo is now Auchan, AKI is now Leroy Merlin
-- (owner, 2026-10-05).
--
-- Read from production 2026-11-29. A retired-brand row beside its successor is the
-- same store held twice: hidden (29). A row with no successor nearby
-- is our only record of the store: kept and shown under the brand it trades
-- as now (17). Box Jumbo no longer exists (owner, 2026-11-29).
-- Colombo's AKI is the unit its operator lists as LEROY MERLIN.
-- Untouched: businesses that only share the word (bar, cinema, playground,
-- restaurants, shops inside Jumbo malls, Aki à Bixo, AKI Rent a Car...).
-- Hidden or renamed through poi_source_correction; nothing deleted.
-- Reviewed list: docs/kan-479/retired-brands-review.md. Safe to run twice.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', 'f09f8568-b5a4-4aac-b2e8-8afe95f0670c', 0, 'KAN-479: retired brand; same station as Gasolineira Auchan Alfragide 10 m away', '2026-11-29'),
  ('overture', '5e598382-c3b9-4c82-9eae-e3f2f0eaaa10', 0, 'KAN-479: retired brand; same store as LEROY MERLIN Projetos - Telheiras 12 m away', '2026-11-29'),
  ('overture', '80ac153c-7b43-4dcf-9fea-7d43c183079f', 0, 'KAN-479: retired brand; same store as Leroy Merlin 20 m away', '2026-11-29'),
  ('overture', 'f130e8f2-9aa3-4b61-8860-a03230964576', 0, 'KAN-479: retired brand; same store as Leroy Merlin Caldas da Rainha Compact 21 m away', '2026-11-29'),
  ('overture', '01db1cbc-cfc0-44e6-b04a-d9e088b2318d', 0, 'KAN-479: retired brand; same store as Leroy Merlin Montijo Compact 94 m away', '2026-11-29'),
  ('overture', '09bcc892-f40f-47f9-9b49-93d546e3ef90', 0, 'KAN-479: retired brand; same store as Auchan 101 m away', '2026-11-29'),
  ('overture', '0ba3f86f-8a21-4dfb-b586-7fe55a639bd6', 0, 'KAN-479: retired brand; same station as Gasolineira Auchan Faro 271 m away', '2026-11-29'),
  ('overture', '10183bae-3dae-4620-8073-281b944912fc', 0, 'KAN-479: retired brand; same store as Leroy Merlin Barreiro Compact 20 m away', '2026-11-29'),
  ('overture', '1379e80c-f22f-42a9-bb22-af497a0e9239', 0, 'KAN-479: retired brand; same store as Leroy Merlin 45 m away', '2026-11-29'),
  ('overture', '1ad7230f-a213-4b9d-b28a-ff3cb07a589f', 0, 'KAN-479: retired brand; same store as Leroy Merlin Ponta Delgada Compact 17 m away', '2026-11-29'),
  ('overture', '22c83326-0443-40a4-bb76-1123b4c75172', 0, 'KAN-479: retired brand; same store as Auchan 60 m away', '2026-11-29'),
  ('overture', '461116b5-f471-4287-8252-b8e81a9e48e1', 0, 'KAN-479: retired brand; the Jumbo hypermarket, typed store; an Auchan supermarket is 40-56 m away', '2026-11-29'),
  ('overture', '4b05a86d-491e-42fa-b2c7-31694c16c1ae', 0, 'KAN-479: retired brand; same station as Gasolineira Auchan Setúbal Vale do Cobro 5 m away', '2026-11-29'),
  ('overture', '4b686308-55b0-45dc-b7a4-5068c571f289', 0, 'KAN-479: retired brand; same store as Leroy Merlin Setúbal 20 m away', '2026-11-29'),
  ('overture', '584b4e42-255a-437c-b591-7a592d5c1bac', 0, 'KAN-479: retired brand; same store as Leroy Merlin Castelo Branco Essencial 72 m away', '2026-11-29'),
  ('overture', '7b952eaf-03af-4e79-be20-3e63909e668c', 0, 'KAN-479: retired brand; same store as Leroy Merlin Alverca 22 m away', '2026-11-29'),
  ('overture', '8795b637-961d-4ba5-a2f1-3f8f637afbd7', 0, 'KAN-479: retired brand; Box Jumbo no longer exists (owner 2026-11-29); an Auchan is at or beside the site', '2026-11-29'),
  ('overture', '898801ac-b53b-419b-baed-5aa0f04ef936', 0, 'KAN-479: retired brand; the Jumbo hypermarket, typed store; an Auchan supermarket is 40-56 m away', '2026-11-29'),
  ('overture', '920ac70e-32ed-452c-b73d-816b1c2c8ef4', 0, 'KAN-479: retired brand; same store as Auchan 16 m away', '2026-11-29'),
  ('overture', 'ac5595e0-73a9-4604-bf85-3ab561fb151b', 0, 'KAN-479: retired brand; same store as Leroy Merlin Cascais Compact 8 m away', '2026-11-29'),
  ('overture', 'afdb0fdf-b588-400b-a163-e3ba8585f2c7', 0, 'KAN-479: retired brand; same store as Auchan 138 m away', '2026-11-29'),
  ('overture', 'b0823956-ea4a-4da6-b857-b54e29630f7d', 0, 'KAN-479: retired brand; same store as Leroy Merlin Construção - Braga 40 m away', '2026-11-29'),
  ('overture', 'bbc5ee0d-2e1d-4b42-950d-a85f06ecbd0c', 0, 'KAN-479: retired brand; same store as Leroy Merlin Oeiras Compact 129 m away', '2026-11-29'),
  ('overture', 'c19a7025-7947-48b9-96ac-690b70a8c2e9', 0, 'KAN-479: retired brand; same store as Auchan 11 m away', '2026-11-29'),
  ('overture', 'c55f0e76-2e98-44da-9d9e-ccec6423eb7a', 0, 'KAN-479: retired brand; same store as Leroy Merlin Viseu Compact 16 m away', '2026-11-29'),
  ('overture', 'cbba7eaa-3ee9-4cb9-bb9c-46a8562a371b', 0, 'KAN-479: retired brand; same store as Auchan 19 m away', '2026-11-29'),
  ('overture', 'e0a37a27-5364-44b2-a578-4bba164f312a', 0, 'KAN-479: retired brand; Box Jumbo no longer exists (owner 2026-11-29); an Auchan is at or beside the site', '2026-11-29'),
  ('overture', 'e762e923-d3db-4730-a73d-fcb58707856c', 0, 'KAN-479: retired brand; Box Jumbo no longer exists (owner 2026-11-29); an Auchan is at or beside the site', '2026-11-29'),
  ('overture', 'e931c3e4-8bac-4b86-8fc6-5bbd2efa34ae', 0, 'KAN-479: retired brand; same store as Auchan 95 m away', '2026-11-29')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;

-- Our only record of the store: kept, shown under the brand it trades as now.
INSERT INTO poi_source_correction (source, source_id, visible, name_override, dedupe_name_override, name_source, name_updated_at, review_note, created_at) VALUES
  ('overture', '58a63fe7-6883-4511-b973-bb5c1b05318d', 1, 'LEROY MERLIN', 'leroy merlin', 'operator', '2026-11-29', 'KAN-479: Colombo''s operator lists LEROY MERLIN for this unit (KAN-517 kept this row for it)', '2026-11-29'),
  ('overture', '6bbeea6d-2bad-4b01-813b-1d3dbd30cecf', 1, 'Auchan', 'auchan', 'owner', '2026-11-29', 'KAN-479: Jumbo is now Auchan (owner 2026-10-05); nearest Auchan supermarket 1600 m', '2026-11-29'),
  ('overture', '19a9d991-cff1-4fba-8305-1f471d6ed398', 1, 'Gasolineira Auchan', 'gasolineira auchan', 'owner', '2026-11-29', 'KAN-479: Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 70900 m', '2026-11-29'),
  ('overture', '1a087222-fb21-4ee8-82a0-9b21ee21b7e5', 1, 'Gasolineira Auchan', 'gasolineira auchan', 'owner', '2026-11-29', 'KAN-479: Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 13643 m', '2026-11-29'),
  ('overture', '2cf600e2-43f6-4c53-b154-d15df911db6b', 1, 'Auchan', 'auchan', 'owner', '2026-11-29', 'KAN-479: Jumbo is now Auchan (owner 2026-10-05); nearest Auchan supermarket 420 m', '2026-11-29'),
  ('overture', '3c8c0329-7c80-4ff8-b277-ca12131d3528', 1, 'Leroy Merlin', 'leroy merlin', 'owner', '2026-11-29', 'KAN-479: AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 9444 m', '2026-11-29'),
  ('overture', '49abd7e6-870d-43f4-b8a8-6dddaa3df44e', 1, 'Leroy Merlin', 'leroy merlin', 'owner', '2026-11-29', 'KAN-479: AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 2208 m', '2026-11-29'),
  ('overture', '819f92af-e31b-420d-a69f-28d116dcf880', 1, 'Gasolineira Auchan', 'gasolineira auchan', 'owner', '2026-11-29', 'KAN-479: Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 5298 m', '2026-11-29'),
  ('overture', '8541a4c4-770f-4707-b6c0-068b8a5ae3a9', 1, 'Leroy Merlin', 'leroy merlin', 'owner', '2026-11-29', 'KAN-479: AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 884 m', '2026-11-29'),
  ('overture', '86b03b40-7c26-4a62-8824-8bda171d865f', 1, 'Leroy Merlin', 'leroy merlin', 'owner', '2026-11-29', 'KAN-479: AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 489 m', '2026-11-29'),
  ('overture', '897826e2-cc4c-4e46-b2bb-7a0e43a43356', 1, 'Leroy Merlin', 'leroy merlin', 'owner', '2026-11-29', 'KAN-479: AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 1220 m', '2026-11-29'),
  ('overture', 'a288c20b-f624-4541-8704-ed00e1c920b5', 1, 'Gasolineira Auchan', 'gasolineira auchan', 'owner', '2026-11-29', 'KAN-479: Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 35457 m', '2026-11-29'),
  ('overture', 'ad3f833b-0694-4b5e-9ed5-bbbc6c974231', 1, 'Leroy Merlin', 'leroy merlin', 'owner', '2026-11-29', 'KAN-479: AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 2621 m', '2026-11-29'),
  ('overture', 'b07b500a-97e1-4fa1-a6ae-aa0acb8817a7', 1, 'Leroy Merlin', 'leroy merlin', 'owner', '2026-11-29', 'KAN-479: AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 1694 m', '2026-11-29'),
  ('overture', 'bc6c2c97-b071-45e3-b8da-42cff513e046', 1, 'Leroy Merlin', 'leroy merlin', 'owner', '2026-11-29', 'KAN-479: AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 2585 m', '2026-11-29'),
  ('overture', 'dfaf8d41-0c7a-493d-af7e-5132e2a28918', 1, 'Auchan', 'auchan', 'owner', '2026-11-29', 'KAN-479: Jumbo is now Auchan (owner 2026-10-05); nearest Auchan supermarket 1238 m', '2026-11-29'),
  ('overture', 'f439ad37-9b8d-4c84-bdba-a58e440d4a24', 1, 'Gasolineira Auchan', 'gasolineira auchan', 'owner', '2026-11-29', 'KAN-479: Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 37548 m', '2026-11-29')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 1, name_override = excluded.name_override,
  dedupe_name_override = excluded.dedupe_name_override, name_source = excluded.name_source,
  name_updated_at = excluded.name_updated_at, review_note = excluded.review_note;

-- Jumbo rows carried no brand, so a task for Auchan missed them. AKI rows
-- already carry Leroy Merlin (KAN-368 alias); Jumbo now has the same alias.
UPDATE overture_poi SET brand = 'Auchan', updated_at = '2026-11-29' WHERE overture_id IN ('6bbeea6d-2bad-4b01-813b-1d3dbd30cecf', '19a9d991-cff1-4fba-8305-1f471d6ed398', '1a087222-fb21-4ee8-82a0-9b21ee21b7e5', '2cf600e2-43f6-4c53-b154-d15df911db6b', '819f92af-e31b-420d-a69f-28d116dcf880', 'a288c20b-f624-4541-8704-ed00e1c920b5', 'dfaf8d41-0c7a-493d-af7e-5132e2a28918', 'f439ad37-9b8d-4c84-bdba-a58e440d4a24');
