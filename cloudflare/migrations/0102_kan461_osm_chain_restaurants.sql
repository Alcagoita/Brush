-- KAN-461. OSM chain restaurants (owner, 2026-11-28, after the Alcobaça test): 45 branches of
-- McDonald's, Burger King, Telepizza and KFC that Overture lacks — strict check (no name match, no served
-- restaurant, cafe or bar within 100 m). Brand and cuisine follow Overture's convention for each chain.
-- The 775 independent restaurants are left for a later ticket (old data risk: A Parreirinha in Alcobaça
-- is not on any map).
-- Withdraw with: UPDATE curated_poi SET status = 'removed' WHERE import_run_id = 'kan461-osm-chain-restaurants-20261128';
INSERT INTO curated_poi (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, address, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id) SELECT * FROM (VALUES
('osm:node/10170363125', 'community', 'Burger King', 'burger king', 39.7415574, -8.795311, 'ez1dpfe', 'restaurant', 'Rua de Santo André, 2410-196, Leiria', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/10170363125', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/10170408701', 'community', 'McDonald''s', 'mcdonald s', 39.9239086, -8.6284475, 'ez1g5eu', 'restaurant', 'EN 1, 3100-346, Pombal', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/10170408701', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/10788668072', 'community', 'McDonald''s', 'mcdonald s', 39.6251374, -8.85593, 'ez19qmx', 'restaurant', 'EN 1, 2480-060, Calvaria de Cima', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/10788668072', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/11042054174', 'community', 'Telepizza', 'telepizza', 38.5375622, -8.8577321, 'eycenrt', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/11042054174', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/11148984230', 'community', 'Burger King', 'burger king', 39.4724565, -8.1952774, 'ez40t98', 'restaurant', 'Avenida Dom João I, 2200-021, Abrantes', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/11148984230', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/11263445414', 'community', 'KFC', 'kfc', 37.1334273, -8.6668967, 'ey9g4zb', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/11263445414', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/11737980607', 'community', 'KFC', 'kfc', 39.4743874, -8.1919797, 'ez40td4', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/11737980607', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/12073625464', 'community', 'McDonald''s', 'mcdonald s', 40.5971889, -8.6649742, 'ez1yfy6', 'restaurant', 'Via do Mercado, 3830-243, Ílhavo', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/12073625464', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/12073625465', 'community', 'McDonald''s', 'mcdonald s', 37.1363339, -8.5208908, 'ey9gq07', 'restaurant', '8400-320, Parchal', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/12073625465', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/12228458084', 'community', 'McDonald''s', 'mcdonald s', 37.8193699, -25.5323417, 'eqtz4uz', 'restaurant', 'Avenida de São Pedro, 9600-170, Ribeira Grande', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/12228458084', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/12609751459', 'community', 'Telepizza', 'telepizza', 39.9684213, -8.7926826, 'ez1eruj', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/12609751459', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/12999438901', 'community', 'McDonald''s', 'mcdonald s', 39.1666303, -8.7804151, 'eycyb4n', 'restaurant', 'Rua da Paz, 2070-036, Santarém', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/12999438901', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/13020363457', 'community', 'McDonald''s', 'mcdonald s', 38.6474906, -8.9846197, 'eycege9', 'restaurant', 'Estrada dos Espanhóis, LT 4, 2860-402, Moita', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/13020363457', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/13128311243', 'community', 'Burger King', 'burger king', 41.085093, -8.6328708, 'ez3cex3', 'restaurant', 'Avenida dos Combatentes do Ultramar Português, 4405-707, Vila Nova de Gaia', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/13128311243', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/13370660754', 'community', 'McDonald''s', 'mcdonald s', 37.0671622, -8.0978599, 'eyd4zez', 'restaurant', 'Avenida Sá Carneiro, LT 24, 8125-616, Quarteira', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/13370660754', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/1996998301', 'community', 'Burger King', 'burger king', 42.0411489, -8.6605587, 'ez3z4vm', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/1996998301', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/4326312690', 'community', 'Telepizza - Alcobaça', 'telepizza alcobaca', 39.5532333, -8.9689537, 'ez195bm', 'restaurant', 'Rua Afonso de Albuquerque', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/4326312690', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/5614269440', 'community', 'Telepizza', 'telepizza', 38.7296619, -9.3356542, 'eyck7d9', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/5614269440', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/5618225509', 'community', 'Telepizza', 'telepizza', 38.8466188, -7.5818244, 'eyfsgrz', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/5618225509', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/8326332073', 'community', 'Telepizza', 'telepizza', 38.6277583, -9.1516559, 'eyc7xxz', 'restaurant', 'Rua Manuel Ferreira, 2855-597, SANTA MARTA DO PINHAL', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/8326332073', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:node/9062020129', 'community', 'Burger King', 'burger king', 41.1981644, -8.6100448, 'ez3fk5f', 'restaurant', 'Rua Laranjeiras, 891, 4465-185, São Mamede de Infesta', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'node/9062020129', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1005572298', 'community', 'McDonald''s', 'mcdonald s', 38.6558276, -27.2116351, 'equeuv1', 'restaurant', 'Avenida Infante Dom Henrique, 9700-098, Angra do Heroísmo', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1005572298', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1096667575', 'community', 'Burger King', 'burger king', 39.5457071, -8.9698875, 'ez18gzh', 'restaurant', 'Rua de Leiria, 2460-059, Alcobaça', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1096667575', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1125827507', 'community', 'Burger King', 'burger king', 38.7506295, -9.3049656, 'eyckkq2', 'restaurant', 'Estrada de São Marcos, 1, 2735-307, Agualva-Cacém', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1125827507', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1146824425', 'community', 'McDonald''s', 'mcdonald s', 38.7048238, -9.2947718, 'eyckhmz', 'restaurant', 'Estrada de Paço de Arcos, 48, 2770-129, Paço de Arcos', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1146824425', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1156472240', 'community', 'McDonald''s', 'mcdonald s', 41.3395655, -8.4803796, 'ez3gpj8', 'restaurant', 'Rua dos Trabalhadores do Arco, 4780-424, Santo Tirso', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1156472240', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1156829026', 'community', 'Burger King', 'burger king', 38.7455959, -8.931207, 'eycskv2', 'restaurant', '2890-155, Alcochete', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1156829026', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1206965860', 'community', 'Burger King', 'burger king', 41.1699065, -8.5717387, 'ez3fhyy', 'restaurant', 'Rua das Linhas de Torres, 56, 4350-214, Porto', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1206965860', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1221081633', 'community', 'Burger King', 'burger king', 41.4446864, -8.3390233, 'ez65f0z', 'restaurant', 'Rua Capitão Salgueiro Maia, 70A, 4835-400, Guimarães', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1221081633', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1224921284', 'community', 'Burger King', 'burger king', 41.1350153, -8.5342432, 'ez3fjb3', 'restaurant', 'Rua Padre Andrade e Silva, 4420-014, Gondomar', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1224921284', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1264913057', 'community', 'Burger King', 'burger king', 39.7540516, -8.8002977, 'ez1dptp', 'restaurant', '2415-646, Leiria', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1264913057', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1313032429', 'community', 'McDonald''s', 'mcdonald s', 41.56633, -8.4402932, 'ez3uryv', 'restaurant', 'Avenida Doutora Assunção Vasconcelos Chaves, 4700-010, Braga', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1313032429', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1315917616', 'community', 'KFC', 'kfc', 40.5519056, -7.2491803, 'ez4yen1', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1315917616', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1348715111', 'community', 'McDonald''s', 'mcdonald s', 38.8761246, -7.1549249, 'eyfvjjj', 'restaurant', 'Avenida do Dia de Portugal, 19, 7350-229, Elvas', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1348715111', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1359947252', 'community', 'Burger King', 'burger king', 39.0404456, -8.9862979, 'eycw5e0', 'restaurant', 'Rua Quinta da Provença, 37, 2580-347, Alenquer', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1359947252', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1363415107', 'community', 'KFC', 'kfc', 41.5386935, -8.6231614, 'ez3u7cb', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1363415107', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1409785621', 'community', 'Burger King', 'burger king', 41.7579848, -8.588861, 'ez3vs9c', 'restaurant', '4990-000, Ponte de Lima', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1409785621', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1421595084', 'community', 'McDonald''s', 'mcdonald s', 40.8657158, -8.6113235, 'ez3bkp3', 'restaurant', 'Estrada de São João, 3880-705, Ovar', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1421595084', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1422709465', 'community', 'Burger King', 'burger king', 40.1544765, -7.4964797, 'ez4smmv', 'restaurant', 'Rua Cidade da Covilhã, Fundão', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1422709465', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1435329298', 'community', 'Burger King', 'burger king', 41.0996488, -7.8188506, 'ez63y1f', 'restaurant', 'Rua das Amoreiras, 5100-185, Lamego', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1435329298', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1451106753', 'community', 'McDonald''s', 'mcdonald s', 39.3408239, -8.9308368, 'eycxucb', 'restaurant', 'Lugar do Espadanal, Av. Dr. Mário Soares, 2040-413, Rio Maior', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1451106753', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1514015566', 'community', 'KFC', 'kfc', 39.8106219, -7.513522, 'ez4dmp2', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1514015566', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/1541097111', 'community', 'McDonald''s', 'mcdonald s', 40.6737704, -7.9102345, 'ez4r7ur', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/1541097111', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/722966623', 'community', 'McDonald''s', 'mcdonald s', 37.2203651, -7.3978333, 'eydexxv', 'restaurant', NULL, 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/722966623', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128'),
('osm:way/984500408', 'community', 'Telepizza', 'telepizza', 37.0263332, -7.9441291, 'eyd6ehr', 'restaurant', 'Urbanização Horta das Figuras, 8005-328, Faro', 'active', '2026-11-28T13:09:50Z', 'kan-461', '2026-11-28T13:09:50Z', 'kan-461', 'openstreetmap', 'way/984500408', 'ODbL-1.0', '2026-11-28T13:09:50Z', 'kan461-osm-chain-restaurants-20261128')
) AS v WHERE NOT EXISTS (SELECT 1 FROM poi_source_correction c WHERE c.visible = 0 AND c.source = CASE v.column15 WHEN 'openstreetmap' THEN 'openstreetmap' WHEN 'osm' THEN 'openstreetmap' WHEN 'foursquare' THEN 'foursquare' WHEN 'foursquare_os_places' THEN 'foursquare' WHEN 'overture' THEN 'overture' END AND c.source_id = v.column16)
ON CONFLICT (origin_source, origin_id) WHERE origin_source IS NOT NULL AND origin_id IS NOT NULL DO NOTHING
ON CONFLICT (poi_id) DO NOTHING;

INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) SELECT * FROM (VALUES
('osm:node/10170363125', 'food_cuisine', 'burger'),
('osm:node/10170408701', 'food_cuisine', 'burger'),
('osm:node/10788668072', 'food_cuisine', 'burger'),
('osm:node/11042054174', 'food_cuisine', 'pizza'),
('osm:node/11148984230', 'food_cuisine', 'burger'),
('osm:node/11263445414', 'food_cuisine', 'chicken'),
('osm:node/11737980607', 'food_cuisine', 'chicken'),
('osm:node/12073625464', 'food_cuisine', 'burger'),
('osm:node/12073625465', 'food_cuisine', 'burger'),
('osm:node/12228458084', 'food_cuisine', 'burger'),
('osm:node/12609751459', 'food_cuisine', 'pizza'),
('osm:node/12999438901', 'food_cuisine', 'burger'),
('osm:node/13020363457', 'food_cuisine', 'burger'),
('osm:node/13128311243', 'food_cuisine', 'burger'),
('osm:node/13370660754', 'food_cuisine', 'burger'),
('osm:node/1996998301', 'food_cuisine', 'burger'),
('osm:node/4326312690', 'food_cuisine', 'pizza'),
('osm:node/5614269440', 'food_cuisine', 'pizza'),
('osm:node/5618225509', 'food_cuisine', 'pizza'),
('osm:node/8326332073', 'food_cuisine', 'pizza'),
('osm:node/9062020129', 'food_cuisine', 'burger'),
('osm:way/1005572298', 'food_cuisine', 'burger'),
('osm:way/1096667575', 'food_cuisine', 'burger'),
('osm:way/1125827507', 'food_cuisine', 'burger'),
('osm:way/1146824425', 'food_cuisine', 'burger'),
('osm:way/1156472240', 'food_cuisine', 'burger'),
('osm:way/1156829026', 'food_cuisine', 'burger'),
('osm:way/1206965860', 'food_cuisine', 'burger'),
('osm:way/1221081633', 'food_cuisine', 'burger'),
('osm:way/1224921284', 'food_cuisine', 'burger'),
('osm:way/1264913057', 'food_cuisine', 'burger'),
('osm:way/1313032429', 'food_cuisine', 'burger'),
('osm:way/1315917616', 'food_cuisine', 'chicken'),
('osm:way/1348715111', 'food_cuisine', 'burger'),
('osm:way/1359947252', 'food_cuisine', 'burger'),
('osm:way/1363415107', 'food_cuisine', 'chicken'),
('osm:way/1409785621', 'food_cuisine', 'burger'),
('osm:way/1421595084', 'food_cuisine', 'burger'),
('osm:way/1422709465', 'food_cuisine', 'burger'),
('osm:way/1435329298', 'food_cuisine', 'burger'),
('osm:way/1451106753', 'food_cuisine', 'burger'),
('osm:way/1514015566', 'food_cuisine', 'chicken'),
('osm:way/1541097111', 'food_cuisine', 'burger'),
('osm:way/722966623', 'food_cuisine', 'burger'),
('osm:way/984500408', 'food_cuisine', 'pizza')
) AS v WHERE EXISTS (SELECT 1 FROM curated_poi p WHERE p.poi_id = v.column1);

UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:node/10170363125' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:node/10170408701' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:node/10788668072' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Telepizza' WHERE poi_id = 'osm:node/11042054174' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:node/11148984230' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'KFC' WHERE poi_id = 'osm:node/11263445414' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'KFC' WHERE poi_id = 'osm:node/11737980607' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:node/12073625464' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:node/12073625465' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:node/12228458084' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Telepizza' WHERE poi_id = 'osm:node/12609751459' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:node/12999438901' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:node/13020363457' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:node/13128311243' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:node/13370660754' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:node/1996998301' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Telepizza' WHERE poi_id = 'osm:node/4326312690' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Telepizza' WHERE poi_id = 'osm:node/5614269440' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Telepizza' WHERE poi_id = 'osm:node/5618225509' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Telepizza' WHERE poi_id = 'osm:node/8326332073' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:node/9062020129' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/1005572298' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1096667575' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1125827507' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/1146824425' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/1156472240' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1156829026' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1206965860' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1221081633' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1224921284' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1264913057' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/1313032429' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'KFC' WHERE poi_id = 'osm:way/1315917616' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/1348715111' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1359947252' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'KFC' WHERE poi_id = 'osm:way/1363415107' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1409785621' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/1421595084' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1422709465' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Burger King' WHERE poi_id = 'osm:way/1435329298' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/1451106753' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'KFC' WHERE poi_id = 'osm:way/1514015566' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/1541097111' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'McDonald''s' WHERE poi_id = 'osm:way/722966623' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
UPDATE curated_poi SET brand = 'Telepizza' WHERE poi_id = 'osm:way/984500408' AND import_run_id = 'kan461-osm-chain-restaurants-20261128';
