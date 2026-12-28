-- KAN-690. Colombo's operator lists FNAC (Piso 1). The KAN-517 reconcile (0084)
-- gave that unit to the `Fnac Café` row. Write FNAC at the centre's coordinate
-- with the brand's type set, and withdraw the café, which the list does not have.
-- Nothing deleted.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', '4a07a92e-9f06-48b0-a7fe-97e02b151851', 0, 'KAN-690: not on the Centro Comercial Colombo tenant list; it answered listed FNAC', '2026-12-28')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) VALUES
('mall:colombo:fnac', 'community', 'FNAC', 'fnac', 38.7546307, -9.1882655, 'eyckqzj61', 'store', 'Fnac', NULL, '1', 'PT', 'active', '2026-12-28', 'kan-439-mall-tenants', '2026-12-28', 'kan-439-mall-tenants', 'mall_directory', 'mall:colombo:fnac', 'ODbL', '2026-12-28', 'kan690-colombo-fnac')
ON CONFLICT (poi_id) DO NOTHING;
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('mall:colombo:fnac', 'store_kind', 'books'),
('mall:colombo:fnac', 'poi_type', 'phone_repair');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES
('mall:colombo:fnac', 'store_kind', 'electronics'),
('mall:colombo:fnac', 'store_kind', 'phone');
