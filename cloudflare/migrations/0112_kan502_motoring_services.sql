-- KAN-502 — motoring-club errands have a type of their own: `motoring_services`.
--
-- ACP answers licence renewal, international permits, travel documents,
-- roadside assistance and car insurance (owner, 2026-11-12). KAN-500 gave it
-- `financial_service` + `financial_service_kind = insurance`, the only part a
-- task could reach. Every branch now carries both types, motoring first, and
-- keeps the insurance kind. One type set per brand (KAN-480):
-- src/brandTypeSets.json holds it for the promoter, and
-- extraction/mall_lists/tenant_type_overrides.json for mall imports.
--
-- Read from production 2026-11-30. Five branches, two of them wrong:
--
--   d6ab2e2d-181c-4d7d-a43a-03b617ab6be7         Leiria (Overture)   financial_service + insurance
--   mall:way-1466236772                          Colombo             financial_service + insurance
--   mall:norteshopping:acp                       NorteShopping       financial_service + insurance
--   mall:amoreiras:automovel-club-de-portugal    Amoreiras           store + auto_parts_and_supply (+ insurance)
--   mall:forum_algarve:acp                       Forum Algarve       store + auto_parts_and_supply
--
-- Amoreiras was set back to `store` after KAN-500 and Forum Algarve arrived
-- with it (KAN-466): both came from the stale ACP rulings in
-- tenant_type_overrides.json, fixed in the same change. ACP sells no car parts.
--
-- Not carried by anything else for now. The two IMT offices we hold are typed
-- `school` (Overture's college_university) and are a retyping question of
-- their own. `Acp Barbearia` in Gaia is a barber and is left alone.
--
-- Retypes only; no row added or removed. Idempotent. Every child row is
-- written through a SELECT on its parent, so a replay where the parent is
-- absent writes nothing.

-- Leiria (Overture).
UPDATE overture_poi SET primary_poi_type = 'motoring_services', updated_at = '2026-11-30'
 WHERE overture_id = 'd6ab2e2d-181c-4d7d-a43a-03b617ab6be7';
DELETE FROM overture_poi_type WHERE overture_id = 'd6ab2e2d-181c-4d7d-a43a-03b617ab6be7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank)
SELECT overture_id, 'motoring_services', 0 FROM overture_poi WHERE overture_id = 'd6ab2e2d-181c-4d7d-a43a-03b617ab6be7'
UNION ALL
SELECT overture_id, 'financial_service', 1 FROM overture_poi WHERE overture_id = 'd6ab2e2d-181c-4d7d-a43a-03b617ab6be7';
DELETE FROM overture_poi_attribute
 WHERE overture_id = 'd6ab2e2d-181c-4d7d-a43a-03b617ab6be7'
   AND dimension IN ('store_kind', 'financial_service_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value)
SELECT overture_id, 'financial_service_kind', 'insurance' FROM overture_poi WHERE overture_id = 'd6ab2e2d-181c-4d7d-a43a-03b617ab6be7';

-- The four mall units (curated).
UPDATE curated_poi
   SET primary_poi_type = 'motoring_services', updated_at = '2026-11-30', updated_by = 'kan-502'
 WHERE poi_id IN ('mall:way-1466236772', 'mall:norteshopping:acp',
                  'mall:amoreiras:automovel-club-de-portugal', 'mall:forum_algarve:acp');
DELETE FROM curated_poi_attribute
 WHERE poi_id IN ('mall:way-1466236772', 'mall:norteshopping:acp',
                  'mall:amoreiras:automovel-club-de-portugal', 'mall:forum_algarve:acp')
   AND dimension IN ('store_kind', 'poi_type', 'financial_service_kind');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value)
SELECT poi_id, 'poi_type', 'financial_service' FROM curated_poi
 WHERE poi_id IN ('mall:way-1466236772', 'mall:norteshopping:acp',
                  'mall:amoreiras:automovel-club-de-portugal', 'mall:forum_algarve:acp');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value)
SELECT poi_id, 'financial_service_kind', 'insurance' FROM curated_poi
 WHERE poi_id IN ('mall:way-1466236772', 'mall:norteshopping:acp',
                  'mall:amoreiras:automovel-club-de-portugal', 'mall:forum_algarve:acp');
