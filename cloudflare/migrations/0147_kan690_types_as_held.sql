-- KAN-690. Types as the same shops are already held in other centres (the types
-- tables, KAN-523); 0138-0143 typed these differently. Corrects those rows only.

-- LA CASA DE LAS CARCASAS
UPDATE curated_poi SET primary_poi_type = 'phone_repair', updated_at = '2026-12-28' WHERE poi_id = 'mall:alegro-alfragide:la-casa-de-las-carcasas';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:alegro-alfragide:la-casa-de-las-carcasas' AND dimension IN ('store_kind', 'poi_type');
INSERT INTO curated_poi_attribute (poi_id, dimension, value) SELECT poi_id, 'store_kind', 'phone' FROM curated_poi WHERE poi_id = 'mall:alegro-alfragide:la-casa-de-las-carcasas';
INSERT INTO curated_poi_attribute (poi_id, dimension, value) SELECT poi_id, 'poi_type', 'store' FROM curated_poi WHERE poi_id = 'mall:alegro-alfragide:la-casa-de-las-carcasas';
-- New Story
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-28' WHERE poi_id = 'mall:alegro-alfragide:new-story';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:alegro-alfragide:new-story' AND dimension IN ('store_kind', 'poi_type');
INSERT INTO curated_poi_attribute (poi_id, dimension, value) SELECT poi_id, 'store_kind', 'fashion_accessories' FROM curated_poi WHERE poi_id = 'mall:alegro-alfragide:new-story';
-- La Casa de las Carcasas
UPDATE curated_poi SET primary_poi_type = 'phone_repair', updated_at = '2026-12-28' WHERE poi_id = 'mall:estacao-viana:la-casa-de-las-carcasas';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:estacao-viana:la-casa-de-las-carcasas' AND dimension IN ('store_kind', 'poi_type');
INSERT INTO curated_poi_attribute (poi_id, dimension, value) SELECT poi_id, 'store_kind', 'phone' FROM curated_poi WHERE poi_id = 'mall:estacao-viana:la-casa-de-las-carcasas';
INSERT INTO curated_poi_attribute (poi_id, dimension, value) SELECT poi_id, 'poi_type', 'store' FROM curated_poi WHERE poi_id = 'mall:estacao-viana:la-casa-de-las-carcasas';
-- QUIOSQUE DOS SABORES
UPDATE curated_poi SET primary_poi_type = 'cafe', updated_at = '2026-12-28' WHERE poi_id = 'mall:estacao-viana:quiosque-dos-sabores';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:estacao-viana:quiosque-dos-sabores' AND dimension IN ('store_kind', 'poi_type');
-- UZO
UPDATE curated_poi SET primary_poi_type = 'store', updated_at = '2026-12-28' WHERE poi_id = 'mall:estacao-viana:uzo';
DELETE FROM curated_poi_attribute WHERE poi_id = 'mall:estacao-viana:uzo' AND dimension IN ('store_kind', 'poi_type');
INSERT INTO curated_poi_attribute (poi_id, dimension, value) SELECT poi_id, 'store_kind', 'electronics' FROM curated_poi WHERE poi_id = 'mall:estacao-viana:uzo';
-- Quiosque dos Sabores
UPDATE curated_poi SET primary_poi_type = 'cafe', updated_at = '2026-12-28' WHERE poi_id = 'osm:node/10213543175';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:node/10213543175' AND dimension IN ('store_kind', 'poi_type');
-- QUIOSQUE DOS SABORES
UPDATE curated_poi SET primary_poi_type = 'cafe', updated_at = '2026-12-28' WHERE poi_id = 'osm:way/992545796';
DELETE FROM curated_poi_attribute WHERE poi_id = 'osm:way/992545796' AND dimension IN ('store_kind', 'poi_type');
-- JD SPORTS
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-28' WHERE overture_id = '0f91b5f9-9e57-4605-af85-9b4c9dadaaa1';
DELETE FROM overture_poi_attribute WHERE overture_id = '0f91b5f9-9e57-4605-af85-9b4c9dadaaa1' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'shoes' FROM overture_poi WHERE overture_id = '0f91b5f9-9e57-4605-af85-9b4c9dadaaa1';
DELETE FROM overture_poi_type WHERE overture_id = '0f91b5f9-9e57-4605-af85-9b4c9dadaaa1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 0 FROM overture_poi WHERE overture_id = '0f91b5f9-9e57-4605-af85-9b4c9dadaaa1';
-- AREA
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-28' WHERE overture_id = '39a99344-0481-405d-b6d7-ea9dfa6a4ab4';
DELETE FROM overture_poi_attribute WHERE overture_id = '39a99344-0481-405d-b6d7-ea9dfa6a4ab4' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'furniture' FROM overture_poi WHERE overture_id = '39a99344-0481-405d-b6d7-ea9dfa6a4ab4';
DELETE FROM overture_poi_type WHERE overture_id = '39a99344-0481-405d-b6d7-ea9dfa6a4ab4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 0 FROM overture_poi WHERE overture_id = '39a99344-0481-405d-b6d7-ea9dfa6a4ab4';
-- BOUTIQUE NESPRESSO
UPDATE overture_poi SET primary_poi_type = 'supermarket', updated_at = '2026-12-28' WHERE overture_id = '60c2f110-f252-42d0-80d2-e89ffb90ff9c';
DELETE FROM overture_poi_attribute WHERE overture_id = '60c2f110-f252-42d0-80d2-e89ffb90ff9c' AND dimension IN ('store_kind');
DELETE FROM overture_poi_type WHERE overture_id = '60c2f110-f252-42d0-80d2-e89ffb90ff9c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'supermarket', 0 FROM overture_poi WHERE overture_id = '60c2f110-f252-42d0-80d2-e89ffb90ff9c';
-- La Casa de Las Carcasas
UPDATE overture_poi SET primary_poi_type = 'phone_repair', updated_at = '2026-12-28' WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b';
DELETE FROM overture_poi_attribute WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'phone' FROM overture_poi WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b';
DELETE FROM overture_poi_type WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'phone_repair', 0 FROM overture_poi WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 1 FROM overture_poi WHERE overture_id = '65d995ba-a7ef-4eef-a562-fa451de3dc3b';
-- JD Sports
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-28' WHERE overture_id = '8ea89936-06f2-4199-8dc3-16605333ebaa';
DELETE FROM overture_poi_attribute WHERE overture_id = '8ea89936-06f2-4199-8dc3-16605333ebaa' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'shoes' FROM overture_poi WHERE overture_id = '8ea89936-06f2-4199-8dc3-16605333ebaa';
DELETE FROM overture_poi_type WHERE overture_id = '8ea89936-06f2-4199-8dc3-16605333ebaa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 0 FROM overture_poi WHERE overture_id = '8ea89936-06f2-4199-8dc3-16605333ebaa';
-- La Casa de Las Carcasas
UPDATE overture_poi SET primary_poi_type = 'phone_repair', updated_at = '2026-12-28' WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d';
DELETE FROM overture_poi_attribute WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'phone' FROM overture_poi WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d';
DELETE FROM overture_poi_type WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'phone_repair', 0 FROM overture_poi WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 1 FROM overture_poi WHERE overture_id = 'c3a2e865-60c0-4a96-8e5e-82f5af234a3d';
-- JD SPORTS
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-28' WHERE overture_id = 'c6e96c6b-12d3-4f10-b311-fbb0eefeaae6';
DELETE FROM overture_poi_attribute WHERE overture_id = 'c6e96c6b-12d3-4f10-b311-fbb0eefeaae6' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'shoes' FROM overture_poi WHERE overture_id = 'c6e96c6b-12d3-4f10-b311-fbb0eefeaae6';
DELETE FROM overture_poi_type WHERE overture_id = 'c6e96c6b-12d3-4f10-b311-fbb0eefeaae6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 0 FROM overture_poi WHERE overture_id = 'c6e96c6b-12d3-4f10-b311-fbb0eefeaae6';
-- JD Sports
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-28' WHERE overture_id = 'c71ca5fb-6411-4b6b-8a44-518ac99f4be0';
DELETE FROM overture_poi_attribute WHERE overture_id = 'c71ca5fb-6411-4b6b-8a44-518ac99f4be0' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'shoes' FROM overture_poi WHERE overture_id = 'c71ca5fb-6411-4b6b-8a44-518ac99f4be0';
DELETE FROM overture_poi_type WHERE overture_id = 'c71ca5fb-6411-4b6b-8a44-518ac99f4be0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 0 FROM overture_poi WHERE overture_id = 'c71ca5fb-6411-4b6b-8a44-518ac99f4be0';
-- Labrador
UPDATE overture_poi SET primary_poi_type = 'store', updated_at = '2026-12-28' WHERE overture_id = 'd46da8cc-def2-4b3b-ac59-430395fe567d';
DELETE FROM overture_poi_attribute WHERE overture_id = 'd46da8cc-def2-4b3b-ac59-430395fe567d' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'clothing' FROM overture_poi WHERE overture_id = 'd46da8cc-def2-4b3b-ac59-430395fe567d';
DELETE FROM overture_poi_type WHERE overture_id = 'd46da8cc-def2-4b3b-ac59-430395fe567d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 0 FROM overture_poi WHERE overture_id = 'd46da8cc-def2-4b3b-ac59-430395fe567d';
-- LA CASA DE LAS CARCASAS
UPDATE overture_poi SET primary_poi_type = 'phone_repair', updated_at = '2026-12-28' WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd';
DELETE FROM overture_poi_attribute WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd' AND dimension IN ('store_kind');
INSERT INTO overture_poi_attribute (overture_id, dimension, value) SELECT overture_id, 'store_kind', 'phone' FROM overture_poi WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd';
DELETE FROM overture_poi_type WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'phone_repair', 0 FROM overture_poi WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'store', 1 FROM overture_poi WHERE overture_id = 'f46ebd95-0f56-421c-9cd1-5d73f72177fd';
