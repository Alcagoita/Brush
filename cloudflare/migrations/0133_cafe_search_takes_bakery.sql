-- A café search takes bakeries (owner, 2026-12-14). Directional: a bakery
-- search still returns bakeries only.
INSERT OR IGNORE INTO type_relation (search_type, include_type) VALUES
  ('cafe', 'bakery'),
  ('coffee_shop', 'bakery');
