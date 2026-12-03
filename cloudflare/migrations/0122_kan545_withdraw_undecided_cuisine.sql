-- KAN-545. Owner, 2026-12-02: withdraw 9 rows of 0120/0121 that were written with a cuisine nobody
-- decided ("portuguese if nothing else" was the owner's choice for the 112 leftovers only, never a rule).
-- Bar de Engenharia II and Bar de Minas are not restaurants (a café/bar for a quick bite).
-- Reversible: SET status = 'active' on the same ids.
UPDATE curated_poi SET status = 'removed', updated_at = '2026-12-02T23:30:00Z', updated_by = 'kan-545'
WHERE poi_id IN (
  'osm:node/10577983382',   -- Flor da Charneca
  'osm:node/12962330984',   -- Messe Militar das Antas
  'osm:node/5773067742',    -- Bar de Engenharia II
  'osm:way/208553430',      -- Bar de Minas
  'osm:node/11278183508',   -- Restaurante Falesia
  'osm:relation/11842901',  -- Pousada do Crato
  'osm:node/3686195757',    -- A Casa do Cura
  'osm:node/5250314934',    -- Restaurante Corazón de Las Arribes
  'osm:node/8063469669'     -- Mesón da Lamprea
) AND import_run_id IN ('kan545-osm-fastfood-20261202', 'kan545-osm-tier-d-20261202');
