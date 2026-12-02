-- KAN-523. UBBO: the rows that still carry a type the owner has since ruled on.
-- ubbo_types.tsv was written in October (KAN-439) and never refreshed; each row
-- below was read back through GET /venues/ubbo/units on 2026-12-02 and disagreed with
-- mall_lists/tenant_type_overrides.json. Rulings win. The tables are corrected in
-- the same commit (check_mall_types.py).
--
-- Not touched: Fnac and iServices. Their served types come from the chain's brand
-- type set (KAN-480), and a per-unit ruling would be overwritten by the next
-- promoter run; held for the owner. Amor aos Pedaços and Mister Minit were already
-- served as ruled. Nothing deleted. Idempotent.

-- Our own rows (curated_poi)
-- Beontime: store/watch
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-02', updated_by = 'kan-523-ubbo-rulings' WHERE poi_id = 'mall:ubbo:beontime';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:ubbo:beontime' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES ('mall:ubbo:beontime', 'store_kind', 'watch');
-- DIGI: store/phone
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-02', updated_by = 'kan-523-ubbo-rulings' WHERE poi_id = 'mall:ubbo:digi';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:ubbo:digi' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES ('mall:ubbo:digi', 'store_kind', 'phone');
-- Emma: store/mattress
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-02', updated_by = 'kan-523-ubbo-rulings' WHERE poi_id = 'mall:ubbo:emma';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:ubbo:emma' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES ('mall:ubbo:emma', 'store_kind', 'mattress');
-- Flying Tiger Copenhagen: store/gift
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-02', updated_by = 'kan-523-ubbo-rulings' WHERE poi_id = 'mall:ubbo:flying-tiger-copenhagen';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:ubbo:flying-tiger-copenhagen' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES ('mall:ubbo:flying-tiger-copenhagen', 'store_kind', 'gift');
-- IUMAN Intimissimi Uomo: store/mens_clothing
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-02', updated_by = 'kan-523-ubbo-rulings' WHERE poi_id = 'mall:ubbo:iuman-intimissimi-uomo';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:ubbo:iuman-intimissimi-uomo' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES ('mall:ubbo:iuman-intimissimi-uomo', 'store_kind', 'mens_clothing');
-- PACOMARTINEZ: store/handbag
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-02', updated_by = 'kan-523-ubbo-rulings' WHERE poi_id = 'mall:ubbo:pacomartinez';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:ubbo:pacomartinez' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES ('mall:ubbo:pacomartinez', 'store_kind', 'handbag');
-- WOO: store/phone
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-02', updated_by = 'kan-523-ubbo-rulings' WHERE poi_id = 'mall:ubbo:woo';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:ubbo:woo' AND dimension IN ('store_kind', 'poi_type');
INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES ('mall:ubbo:woo', 'store_kind', 'phone');

-- Overture rows (overture_poi)
-- IQOS: tobacco
UPDATE overture_poi SET primary_poi_type = 'tobacco', updated_at = '2026-12-02' WHERE overture_id = '5561d6a5-2ac7-4c29-9f4e-6d98967f2ee5';
DELETE FROM overture_poi_type WHERE overture_id = '5561d6a5-2ac7-4c29-9f4e-6d98967f2ee5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5561d6a5-2ac7-4c29-9f4e-6d98967f2ee5', 'tobacco', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '5561d6a5-2ac7-4c29-9f4e-6d98967f2ee5' AND dimension = 'store_kind';
-- Portugália Balcão: restaurant
UPDATE overture_poi SET primary_poi_type = 'restaurant', updated_at = '2026-12-02' WHERE overture_id = '92c7b881-3662-426d-a6a0-353b0ccf114e';
DELETE FROM overture_poi_type WHERE overture_id = '92c7b881-3662-426d-a6a0-353b0ccf114e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('92c7b881-3662-426d-a6a0-353b0ccf114e', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '92c7b881-3662-426d-a6a0-353b0ccf114e' AND dimension = 'store_kind';
-- Talho Burger UBBO: restaurant
UPDATE overture_poi SET primary_poi_type = 'restaurant', updated_at = '2026-12-02' WHERE overture_id = '9a2de348-dcd8-4716-a3ac-ef594a8688ec';
DELETE FROM overture_poi_type WHERE overture_id = '9a2de348-dcd8-4716-a3ac-ef594a8688ec';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9a2de348-dcd8-4716-a3ac-ef594a8688ec', 'restaurant', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '9a2de348-dcd8-4716-a3ac-ef594a8688ec' AND dimension = 'store_kind';
-- Tramas (listed as Tramas+): store/home
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-02' WHERE overture_id = 'a4aba150-c1eb-4d64-85fd-e316b12a7d9c';
DELETE FROM overture_poi_type WHERE overture_id = 'a4aba150-c1eb-4d64-85fd-e316b12a7d9c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a4aba150-c1eb-4d64-85fd-e316b12a7d9c', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'a4aba150-c1eb-4d64-85fd-e316b12a7d9c' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('a4aba150-c1eb-4d64-85fd-e316b12a7d9c', 'store_kind', 'home');
-- Espaço Casa: store/home
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-02' WHERE overture_id = '165aa860-fe0b-432c-b644-eb3661e95ebe';
DELETE FROM overture_poi_type WHERE overture_id = '165aa860-fe0b-432c-b644-eb3661e95ebe';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('165aa860-fe0b-432c-b644-eb3661e95ebe', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '165aa860-fe0b-432c-b644-eb3661e95ebe' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('165aa860-fe0b-432c-b644-eb3661e95ebe', 'store_kind', 'home');
-- Oriente-se Dolce Vita: store/gift
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-02' WHERE overture_id = '83334cfa-c1aa-447c-bc0b-8d3cf0f38aba';
DELETE FROM overture_poi_type WHERE overture_id = '83334cfa-c1aa-447c-bc0b-8d3cf0f38aba';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('83334cfa-c1aa-447c-bc0b-8d3cf0f38aba', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = '83334cfa-c1aa-447c-bc0b-8d3cf0f38aba' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('83334cfa-c1aa-447c-bc0b-8d3cf0f38aba', 'store_kind', 'gift');
-- Neoon Space (listed as NEOON): store/toys
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-02' WHERE overture_id = 'd37b6b47-4291-45e9-851b-bd7384f6afa1';
DELETE FROM overture_poi_type WHERE overture_id = 'd37b6b47-4291-45e9-851b-bd7384f6afa1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d37b6b47-4291-45e9-851b-bd7384f6afa1', 'store', 0);
DELETE FROM overture_poi_attribute WHERE overture_id = 'd37b6b47-4291-45e9-851b-bd7384f6afa1' AND dimension = 'store_kind';
INSERT INTO overture_poi_attribute (overture_id, dimension, value) VALUES ('d37b6b47-4291-45e9-851b-bd7384f6afa1', 'store_kind', 'toys');
