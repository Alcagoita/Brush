-- KAN-510 — somewhere to leave a pet: `pet_sitting`.
--
-- Read from production 2026-11-30. No row anywhere was typed for it. The places
-- we hold sat unserved in `overture_candidate`, or served as a vet or a park.
-- Overture's `pet_boarding` and `pet_sitting` categories also hold banks,
-- hotels for people and home-visit sitters, so neither types a row: a NAME
-- that says daycare or pet hotel does (classify_and_load.NAME_TYPE_KEYWORDS).
--
--   43 pending Overture candidates promoted
--    6 served rows (vets, one park) given a second type
--    1 curated unit added: Woofland, MAR Shopping Algarve, Piso 0
--
-- Reviewed list, with ids: docs/kan-510/pet-sitting-review.md. Safe to run
-- twice; nothing removed.

-- Served rows: the type is added after what they already carry.
-- Pet Hotel Do Algarve
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'pet_sitting', (SELECT COALESCE(MAX(rank), -1) + 1 FROM overture_poi_type WHERE overture_id = 'eee472a0-62d8-4fcf-837c-3b517caabcc8') FROM overture_poi WHERE overture_id = 'eee472a0-62d8-4fcf-837c-3b517caabcc8' AND NOT EXISTS (SELECT 1 FROM overture_poi_type WHERE overture_id = 'eee472a0-62d8-4fcf-837c-3b517caabcc8' AND poi_type = 'pet_sitting');
UPDATE overture_poi SET updated_at = '2026-11-30' WHERE overture_id = 'eee472a0-62d8-4fcf-837c-3b517caabcc8';
-- Hotel Canino Monte Da Benviuda
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'pet_sitting', (SELECT COALESCE(MAX(rank), -1) + 1 FROM overture_poi_type WHERE overture_id = '8a30d136-6907-4b4f-8add-929a42350923') FROM overture_poi WHERE overture_id = '8a30d136-6907-4b4f-8add-929a42350923' AND NOT EXISTS (SELECT 1 FROM overture_poi_type WHERE overture_id = '8a30d136-6907-4b4f-8add-929a42350923' AND poi_type = 'pet_sitting');
UPDATE overture_poi SET updated_at = '2026-11-30' WHERE overture_id = '8a30d136-6907-4b4f-8add-929a42350923';
-- Hotel Canino Cantinho Dos Nossos Bichinhos
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'pet_sitting', (SELECT COALESCE(MAX(rank), -1) + 1 FROM overture_poi_type WHERE overture_id = '1eebe338-92c0-44d8-9eaf-877d689f45cd') FROM overture_poi WHERE overture_id = '1eebe338-92c0-44d8-9eaf-877d689f45cd' AND NOT EXISTS (SELECT 1 FROM overture_poi_type WHERE overture_id = '1eebe338-92c0-44d8-9eaf-877d689f45cd' AND poi_type = 'pet_sitting');
UPDATE overture_poi SET updated_at = '2026-11-30' WHERE overture_id = '1eebe338-92c0-44d8-9eaf-877d689f45cd';
-- Creche - Escola e Hotel para Cães
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'pet_sitting', (SELECT COALESCE(MAX(rank), -1) + 1 FROM overture_poi_type WHERE overture_id = 'b7bf7fdb-8b6c-400d-82a7-f442e29e5e95') FROM overture_poi WHERE overture_id = 'b7bf7fdb-8b6c-400d-82a7-f442e29e5e95' AND NOT EXISTS (SELECT 1 FROM overture_poi_type WHERE overture_id = 'b7bf7fdb-8b6c-400d-82a7-f442e29e5e95' AND poi_type = 'pet_sitting');
UPDATE overture_poi SET updated_at = '2026-11-30' WHERE overture_id = 'b7bf7fdb-8b6c-400d-82a7-f442e29e5e95';
-- Hotel Canino da Quinta de Santa Maria
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'pet_sitting', (SELECT COALESCE(MAX(rank), -1) + 1 FROM overture_poi_type WHERE overture_id = 'd8dca377-d26e-4956-a255-91cff5374310') FROM overture_poi WHERE overture_id = 'd8dca377-d26e-4956-a255-91cff5374310' AND NOT EXISTS (SELECT 1 FROM overture_poi_type WHERE overture_id = 'd8dca377-d26e-4956-a255-91cff5374310' AND poi_type = 'pet_sitting');
UPDATE overture_poi SET updated_at = '2026-11-30' WHERE overture_id = 'd8dca377-d26e-4956-a255-91cff5374310';
-- Ativa Pet - Creche Canina
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'pet_sitting', (SELECT COALESCE(MAX(rank), -1) + 1 FROM overture_poi_type WHERE overture_id = '59bfe494-7896-4276-998a-2f6fd292e27f') FROM overture_poi WHERE overture_id = '59bfe494-7896-4276-998a-2f6fd292e27f' AND NOT EXISTS (SELECT 1 FROM overture_poi_type WHERE overture_id = '59bfe494-7896-4276-998a-2f6fd292e27f' AND poi_type = 'pet_sitting');
UPDATE overture_poi SET updated_at = '2026-11-30' WHERE overture_id = '59bfe494-7896-4276-998a-2f6fd292e27f';

-- Pending candidates the rule now promotes, written by the promoter's own row builder.
INSERT OR IGNORE INTO overture_poi (overture_id, name, name_local, name_local_lang, names_json, country_code, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, category, confidence, source_datasets, open_min, close_min, imported_at, updated_at) VALUES ('36e872e7-0d64-47a6-9666-e950daa17485','TAILS Super Pets Creche canina',NULL,NULL,NULL,'PT','tails super pets creche canina',38.72030529,-9.16904377,'eyckr2g','pet_sitting',NULL,'R. Maria Pia 510A','pet_boarding',0.8196591138839722,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('a1b4125b-46ba-4d0c-ad56-ab8e8808de14','Pet Hotel do Jardim Zoológico',NULL,NULL,NULL,'PT','pet hotel do jardim zoologico',38.75192,-9.17344,'eyckrq8','pet_sitting',NULL,'Rua das Laranjeiras 1A','pet_services',0.9249088764190674,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('79ed44a1-4d1f-496f-b819-b8eb0945ee6f','Dog Day Care',NULL,NULL,NULL,'PT','dog day care',38.74191075,-9.15750616,'eyckrse','pet_sitting',NULL,'R. Portugal Durão 7B','pet_boarding',0.6740626096725464,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('79974a3c-893e-418d-8877-0d3f3ced5e62','Chatuska Pet Hotel',NULL,NULL,NULL,'PT','chatuska pet hotel',38.65325243,-9.20179482,'eyc7yse','pet_sitting',NULL,'Praceta Fernando Namora S/N','pet_services',0.9382674098014832,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('af7f0cde-fcd1-4c9e-889c-676abf113072','Day Care da Linha/Creche Canina',NULL,NULL,NULL,'PT','day care da linha creche canina',38.73565589,-9.37106381,'eyck6g8','pet_sitting',NULL,'Estrada de Manique','pet_services',0.5845522880554199,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('70324514-bc37-4450-9d81-9014f33515be','Dog Zone - Creche Canina',NULL,NULL,NULL,'PT','dog zone creche canina',38.71290553,-9.34596234,'eyck5r6','pet_sitting',NULL,'R. Realista 1','pet_boarding',0.8593744039535522,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('46b8539d-4458-4eb9-8ade-64a7184035b2','Hotel Canino Fortes do Tejo',NULL,NULL,NULL,'PT','hotel canino fortes do tejo',38.64602122,-8.94908127,'eyceu77','pet_sitting',NULL,'Caminho Municipal 1023','pet_services',0.9312371015548706,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('6dea2fa8-a4f8-46f9-b726-963efec5c01f','Hotel para cães e gatos da Quinta Andorinha - Setúbal',NULL,NULL,NULL,'PT','hotel para caes e gatos da quinta andorinha setubal',38.54666,-8.8793,'eycemcn','pet_sitting',NULL,'Rua do Campo','pet_services',0.8319201469421387,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('d7ca3963-f463-4493-964d-3e1f5afb4382','Castanheiro Cat Lodges - Hotel para Gatos',NULL,NULL,NULL,'PT','castanheiro cat lodges hotel para gatos',38.63700926,-8.69264059,'eycgf1w','pet_sitting',NULL,'R. José Francisco Bento 8','pet_services',0.9187664985656738,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('39c8b8e1-2205-49c4-a895-82a55b014ccb','Herdade Bonanza Dog Resort',NULL,NULL,NULL,'PT','herdade bonanza dog resort',37.15952195,-8.67233338,'ey9g6ss','pet_sitting',NULL,'Estrada da Barragem, Sitio da Moira 491 F','farm',0.9878349900245667,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('6dc1347d-a8d4-466f-a813-e1f5570ba4f5','Merrylegs PET HOTEL',NULL,NULL,NULL,'PT','merrylegs pet hotel',37.10501157,-8.05880519,'eyd70dg','pet_sitting',NULL,'Sitio Estação Loulé 4 Estrada','pet_services',0.9572699069976807,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('0c42eab5-6cce-4153-81c0-6e9bf3f0727b','Pethotel Vet+',NULL,NULL,NULL,'PT','pethotel vet',38.6466191,-8.2238191,'eyf5ug7','pet_sitting',NULL,'Srª da Conceição, quinta, R. da Cruz Velha da','pet_services',0.6563197374343872,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('61e5905f-ee43-44ca-bdf3-839067b12f2b','Purrfection Plaza Cat Hotel',NULL,NULL,NULL,'PT','purrfection plaza cat hotel',38.77096446,-9.35522299,'eycke45','pet_sitting',NULL,'Ruas das Maçarocas. Abrunheira Center, Arm. 06','pet_services',0.9359727501869202,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('4a6b2043-95bb-4444-9cd4-9dde360e4fd9','Hotel Aldeia dos cães',NULL,NULL,NULL,'PT','hotel aldeia dos caes',39.33149448,-9.22674487,'eycry01','pet_sitting',NULL,'R. da Azenha','pet_services',0.7445794939994812,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('b55bf1d4-b266-4ddf-a8c0-6bc20770915f','Dog''s care Hotel',NULL,NULL,NULL,'PT','dog s care hotel',39.3305778,-9.3254307,'eycrezc','pet_sitting',NULL,'Rua da Alameda 70','pet_services',0.8345813751220703,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('8cd7c4f9-d57c-48f9-9feb-480be8642852','WestCoast Dog Hotel',NULL,NULL,NULL,'PT','westcoast dog hotel',39.19910125,-9.30485819,'eycqurb','pet_sitting',NULL,'R. dos Moinhos 11','pet_services',0.48842933773994446,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('0acb4600-4495-4a5b-bc75-cf5ac9a0ac2a','Elite K9 - Dog Hotel e Centro de Treino',NULL,NULL,NULL,'PT','elite k9 dog hotel e centro de treino',39.17819,-9.31394,'eycquh1','pet_sitting',NULL,NULL,'pet_services',0.664954662322998,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('b89998a1-e77b-4af5-9f9d-f975cab358fa','Nutricatdog - Hotel Canino e Felino',NULL,NULL,NULL,'PT','nutricatdog hotel canino e felino',38.92436,-9.31376,'eycmkjc','pet_sitting',NULL,'Estrada Principal 19','resort',0.580060601234436,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('8161f56f-0319-43a2-b51b-bb0c03bb8ba5','Talisma Dog Hotel',NULL,NULL,NULL,'PT','talisma dog hotel',38.83294736,-9.36983848,'eyckfv3','pet_sitting',NULL,'Av. Gen. Humberto Delgado n52','pet_services',0.9290458559989929,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('aaa00b30-7fa1-4a3e-8872-7c88e531f04c','Caniroa Hotel para Cães e Treino de Cães - Lisboa, Oeiras, Cartaxo, Santarém',NULL,NULL,NULL,'PT','caniroa hotel para caes e treino de caes lisboa oeiras cartaxo santarem',39.18166566,-8.80802417,'eycwzsf','pet_sitting',NULL,'Quinta da Lagoa, R. do Viegas S/N','pet_services',0.9947729200124741,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('2d5c7b5e-be38-45eb-b0db-e579a5d5a6fe','EstelaPet Hotel Canino and Others',NULL,NULL,NULL,'PT','estelapet hotel canino and others',41.4490891,-8.75526399,'ez3gbc8','pet_sitting',NULL,'R. Sra. da Conceição 83','pet_services',0.3757830560207367,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('f0d770a0-94b8-4ad3-82de-52e2ba5ba6b0','Miss Debbie Dog Hotel',NULL,NULL,NULL,'PT','miss debbie dog hotel',39.21080781,-8.62506395,'eycz5dp','pet_sitting',NULL,'R. dos Aliados 28','pet_services',0.8670431971549988,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('f16305e7-6db1-49f5-82c2-4aff7e96b830','Ãutel - Hotel canino',NULL,NULL,NULL,'PT','autel hotel canino',39.41137,-8.61529,'ez1b5yw','pet_sitting',NULL,'Santarém','pet_sitting',0.2207908183336258,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('d978569c-4a2c-4086-8db8-5682737c00eb','Hotel Canino "Nobel Cannis" - Golegã',NULL,NULL,NULL,'PT','hotel canino nobel cannis golega',39.42072003333334,-8.488969166666843,'ez1bqb6','pet_sitting',NULL,'Estrada do Areeiro, Vale Pintos','pet_services',0.9369827508926392,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('9780ca68-1748-464e-ad32-f0ffa6a6654f','Pet Hotel Forte d'' Elvas',NULL,NULL,NULL,'PT','pet hotel forte d elvas',38.88312641,-7.19081542,'eyfvhq7','pet_sitting',NULL,'Fonte Santa de Baixo CP 219','pet_services',0.7386674880981445,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('16c402fc-031c-4b07-a847-d304ebf38cce','Dog Hotel Elvas',NULL,NULL,NULL,'PT','dog hotel elvas',38.9152104,-7.3199837,'eyfv3km','pet_sitting',NULL,'Estrada Vila Fernando, Km 6,5','pet_services',0.7442766427993774,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('ddb65e58-a562-41c0-a330-352dd926a5c3','Zuma Resort Canino e Casa do Tico',NULL,NULL,NULL,'PT','zuma resort canino e casa do tico',39.4846756,-8.2998135,'ez40e5u','pet_sitting',NULL,'Rua Nossa Senhora da Assunção 6','pet_services',0.9376815557479858,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('994d50e0-4c2a-4dec-b8ff-946860dc4297','Hotel Canino e Felino Vale de Besteiros',NULL,NULL,NULL,'PT','hotel canino e felino vale de besteiros',40.55342228,-8.12775973,'ez4nxn9','pet_sitting',NULL,'R. Mourão','pet_services',0.9977351022064685,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('0698ff14-9ca8-4c87-8ab1-02f6fd9ed08c','Cães da Praia - Pet Grooming & Creche Canina',NULL,NULL,NULL,'PT','caes da praia pet grooming creche canina',40.95613024,-8.65463874,'ez3bgpc','pet_sitting',NULL,'Av. Dr. Fernando Raimundo Rodrigues 1523','pet_groomer',0.4107395112514496,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('adc96f9b-ebfe-4838-81e8-77dde220b946','VillaDog - Hotel Canino',NULL,NULL,NULL,'PT','villadog hotel canino',41.125239197275,-8.599419593811,'ez3cuqd','pet_sitting',NULL,'Rua Vieira Pinto, 433','pet_services',0.8862518668174744,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('b885124b-3903-45f6-98be-5d3ebbc99a71','C’ PET CARE | Creche Canina, Grooming & Treino no Porto Matosinhos',NULL,NULL,NULL,'PT','c pet care creche canina grooming treino no porto matosinhos',41.20772748,-8.61385067,'ez3f7vx','pet_sitting',NULL,'R. Santana 249','pet_boarding',0.7750704288482666,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('f59fa637-40b6-4e49-9147-5b590545b8e0','Hotel canino Oolum´s Newfoundlands',NULL,NULL,NULL,'PT','hotel canino oolum s newfoundlands',40.83161014,-8.58335193,'ez3bk9j','pet_sitting',NULL,'Largo professora Maria Branca 300','pet_services',0.16438525915145874,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('7b46a737-3e65-4008-8a7d-6144101423aa','Pet Hotel Zala e Companhia',NULL,NULL,NULL,'PT','pet hotel zala e companhia',40.9659579,-8.4988831,'ez3cn9e','pet_sitting',NULL,NULL,'pet_services',0.554969847202301,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('e9cbb7d0-2c45-4218-a54f-c908444d441e','Pet Hotel Gaia',NULL,NULL,NULL,'PT','pet hotel gaia',41.10713875,-8.57066447,'ez3cugr','pet_sitting',NULL,'R. Mata 798','pet_services',0.9967748403549195,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('917f260c-891f-4fbb-b347-2c0ac750d11d','Pet Hotel Gondomar - Quinta Diamante',NULL,NULL,NULL,'PT','pet hotel gondomar quinta diamante',41.12861109,-8.5343117,'ez3cvz1','pet_sitting',NULL,'Tv. Cavada','pet_services',0.9882456064224243,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('ef32bc72-0c7b-47b1-a1b6-2b2bc3046826','Hotel Canino CasaMalana',NULL,NULL,NULL,'PT','hotel canino casamalana',41.17162,-8.50475,'ez3fnrp','pet_sitting',NULL,'Trav. Da Ervedosa 271','pet_services',0.7491773366928101,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('c90ac7d3-deca-442f-bf1a-3d8dc37cc5f1','Mimais Pet-Hotel',NULL,NULL,NULL,'PT','mimais pet hotel',41.25305,-8.58638,'ez3fstg','pet_sitting',NULL,'Via Diagonal','pet_services',0.5698285698890686,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('11a80796-6725-472c-a8f1-b066aa43a475','Marta Cosme Grooming e Hotel para Animais',NULL,NULL,NULL,'PT','marta cosme grooming e hotel para animais',41.18334,-8.42232,'ez64235','pet_sitting',NULL,'Avenida Dom Faustino Moreira Santos 215','pet_services',0.6570214629173279,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('24a17222-21ee-4290-903d-14932db67c6e','Quinta do Plátano - Hotel e Creche Canina',NULL,NULL,NULL,'PT','quinta do platano hotel e creche canina',41.285628444282,-8.68275,'ez3ff7v','pet_sitting',NULL,'Rua Alberto Moreira 419',NULL,0.8996267318725586,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('02eca5e0-235d-44c3-946c-20ffc7af1d30','Hotel Animais Quinta Mosteiro',NULL,NULL,NULL,'PT','hotel animais quinta mosteiro',41.279357941083,-8.1990762300229,'ez64v6t','pet_sitting',NULL,'Quinta Mosteiro','pet_services',0.7145413756370544,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('aae71383-135e-4761-8cca-70be5cc54044','Creche Canina - PET CARE',NULL,NULL,NULL,'PT','creche canina pet care',41.43986568,-8.38278061,'ez659pz','pet_sitting',NULL,'Rua São Tiago, Ronfe','pet_sitting',0.8304598927497864,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('395fae6a-0dd0-4d92-b1df-727ef92ecf0a','Hotel Canino Dacasa de Pepetaal',NULL,NULL,NULL,'PT','hotel canino dacasa de pepetaal',41.64801474,-8.38793295,'ez6hcju','pet_sitting',NULL,'R. do Sobrado 25','pet_services',0.7164316773414612,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('d4de2fea-3700-44d7-be6b-143d344369d7','Hotel do Meu Gato',NULL,NULL,NULL,'PT','hotel do meu gato',41.09860774,-7.81584093,'ez63y1u','pet_sitting',NULL,NULL,'pet_services',0.8025721907615662,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30');
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('36e872e7-0d64-47a6-9666-e950daa17485','pet_sitting',0),
('a1b4125b-46ba-4d0c-ad56-ab8e8808de14','pet_sitting',0),
('79ed44a1-4d1f-496f-b819-b8eb0945ee6f','pet_sitting',0),
('79974a3c-893e-418d-8877-0d3f3ced5e62','pet_sitting',0),
('af7f0cde-fcd1-4c9e-889c-676abf113072','pet_sitting',0),
('70324514-bc37-4450-9d81-9014f33515be','pet_sitting',0),
('46b8539d-4458-4eb9-8ade-64a7184035b2','pet_sitting',0),
('6dea2fa8-a4f8-46f9-b726-963efec5c01f','pet_sitting',0),
('d7ca3963-f463-4493-964d-3e1f5afb4382','pet_sitting',0),
('39c8b8e1-2205-49c4-a895-82a55b014ccb','pet_sitting',0),
('6dc1347d-a8d4-466f-a813-e1f5570ba4f5','pet_sitting',0),
('0c42eab5-6cce-4153-81c0-6e9bf3f0727b','pet_sitting',0),
('61e5905f-ee43-44ca-bdf3-839067b12f2b','pet_sitting',0),
('4a6b2043-95bb-4444-9cd4-9dde360e4fd9','pet_sitting',0),
('b55bf1d4-b266-4ddf-a8c0-6bc20770915f','pet_sitting',0),
('8cd7c4f9-d57c-48f9-9feb-480be8642852','pet_sitting',0),
('0acb4600-4495-4a5b-bc75-cf5ac9a0ac2a','pet_sitting',0),
('b89998a1-e77b-4af5-9f9d-f975cab358fa','pet_sitting',0),
('8161f56f-0319-43a2-b51b-bb0c03bb8ba5','pet_sitting',0),
('aaa00b30-7fa1-4a3e-8872-7c88e531f04c','pet_sitting',0),
('2d5c7b5e-be38-45eb-b0db-e579a5d5a6fe','pet_sitting',0),
('f0d770a0-94b8-4ad3-82de-52e2ba5ba6b0','pet_sitting',0),
('f16305e7-6db1-49f5-82c2-4aff7e96b830','pet_sitting',0),
('d978569c-4a2c-4086-8db8-5682737c00eb','pet_sitting',0),
('9780ca68-1748-464e-ad32-f0ffa6a6654f','pet_sitting',0),
('16c402fc-031c-4b07-a847-d304ebf38cce','pet_sitting',0),
('ddb65e58-a562-41c0-a330-352dd926a5c3','pet_sitting',0),
('994d50e0-4c2a-4dec-b8ff-946860dc4297','pet_sitting',0),
('0698ff14-9ca8-4c87-8ab1-02f6fd9ed08c','pet_sitting',0),
('adc96f9b-ebfe-4838-81e8-77dde220b946','pet_sitting',0),
('b885124b-3903-45f6-98be-5d3ebbc99a71','pet_sitting',0),
('f59fa637-40b6-4e49-9147-5b590545b8e0','pet_sitting',0),
('7b46a737-3e65-4008-8a7d-6144101423aa','pet_sitting',0),
('e9cbb7d0-2c45-4218-a54f-c908444d441e','pet_sitting',0),
('917f260c-891f-4fbb-b347-2c0ac750d11d','pet_sitting',0),
('ef32bc72-0c7b-47b1-a1b6-2b2bc3046826','pet_sitting',0),
('c90ac7d3-deca-442f-bf1a-3d8dc37cc5f1','pet_sitting',0),
('11a80796-6725-472c-a8f1-b066aa43a475','pet_sitting',0),
('24a17222-21ee-4290-903d-14932db67c6e','pet_sitting',0),
('02eca5e0-235d-44c3-946c-20ffc7af1d30','pet_sitting',0),
('aae71383-135e-4761-8cca-70be5cc54044','pet_sitting',0),
('395fae6a-0dd0-4d92-b1df-727ef92ecf0a','pet_sitting',0),
('d4de2fea-3700-44d7-be6b-143d344369d7','pet_sitting',0);
UPDATE overture_candidate SET promotion_status = 'promoted', promotion_note = CASE overture_id WHEN '36e872e7-0d64-47a6-9666-e950daa17485' THEN 'name: pet_sitting' WHEN 'a1b4125b-46ba-4d0c-ad56-ab8e8808de14' THEN 'name: pet_sitting' WHEN '79ed44a1-4d1f-496f-b819-b8eb0945ee6f' THEN 'name: pet_sitting' WHEN '79974a3c-893e-418d-8877-0d3f3ced5e62' THEN 'name: pet_sitting' WHEN 'af7f0cde-fcd1-4c9e-889c-676abf113072' THEN 'name: pet_sitting' WHEN '70324514-bc37-4450-9d81-9014f33515be' THEN 'name: pet_sitting' WHEN '46b8539d-4458-4eb9-8ade-64a7184035b2' THEN 'name: pet_sitting' WHEN '6dea2fa8-a4f8-46f9-b726-963efec5c01f' THEN 'name: pet_sitting' WHEN 'd7ca3963-f463-4493-964d-3e1f5afb4382' THEN 'name: pet_sitting' WHEN '39c8b8e1-2205-49c4-a895-82a55b014ccb' THEN 'name: pet_sitting' WHEN '6dc1347d-a8d4-466f-a813-e1f5570ba4f5' THEN 'name: pet_sitting' WHEN '0c42eab5-6cce-4153-81c0-6e9bf3f0727b' THEN 'name: pet_sitting' WHEN '61e5905f-ee43-44ca-bdf3-839067b12f2b' THEN 'name: pet_sitting' WHEN '4a6b2043-95bb-4444-9cd4-9dde360e4fd9' THEN 'name: pet_sitting' WHEN 'b55bf1d4-b266-4ddf-a8c0-6bc20770915f' THEN 'name: pet_sitting' WHEN '8cd7c4f9-d57c-48f9-9feb-480be8642852' THEN 'name: pet_sitting' WHEN '0acb4600-4495-4a5b-bc75-cf5ac9a0ac2a' THEN 'name: pet_sitting' WHEN 'b89998a1-e77b-4af5-9f9d-f975cab358fa' THEN 'name: pet_sitting' WHEN '8161f56f-0319-43a2-b51b-bb0c03bb8ba5' THEN 'name: pet_sitting' WHEN 'aaa00b30-7fa1-4a3e-8872-7c88e531f04c' THEN 'name: pet_sitting' WHEN '2d5c7b5e-be38-45eb-b0db-e579a5d5a6fe' THEN 'name: pet_sitting' WHEN 'f0d770a0-94b8-4ad3-82de-52e2ba5ba6b0' THEN 'name: pet_sitting' WHEN 'f16305e7-6db1-49f5-82c2-4aff7e96b830' THEN 'name: pet_sitting' WHEN 'd978569c-4a2c-4086-8db8-5682737c00eb' THEN 'name: pet_sitting' WHEN '9780ca68-1748-464e-ad32-f0ffa6a6654f' THEN 'name: pet_sitting' WHEN '16c402fc-031c-4b07-a847-d304ebf38cce' THEN 'name: pet_sitting' WHEN 'ddb65e58-a562-41c0-a330-352dd926a5c3' THEN 'name: pet_sitting' WHEN '994d50e0-4c2a-4dec-b8ff-946860dc4297' THEN 'name: pet_sitting' WHEN '0698ff14-9ca8-4c87-8ab1-02f6fd9ed08c' THEN 'name: pet_sitting' WHEN 'adc96f9b-ebfe-4838-81e8-77dde220b946' THEN 'name: pet_sitting' WHEN 'b885124b-3903-45f6-98be-5d3ebbc99a71' THEN 'name: pet_sitting' WHEN 'f59fa637-40b6-4e49-9147-5b590545b8e0' THEN 'name: pet_sitting' WHEN '7b46a737-3e65-4008-8a7d-6144101423aa' THEN 'name: pet_sitting' WHEN 'e9cbb7d0-2c45-4218-a54f-c908444d441e' THEN 'name: pet_sitting' WHEN '917f260c-891f-4fbb-b347-2c0ac750d11d' THEN 'name: pet_sitting' WHEN 'ef32bc72-0c7b-47b1-a1b6-2b2bc3046826' THEN 'name: pet_sitting' WHEN 'c90ac7d3-deca-442f-bf1a-3d8dc37cc5f1' THEN 'name: pet_sitting' WHEN '11a80796-6725-472c-a8f1-b066aa43a475' THEN 'name: pet_sitting' WHEN '24a17222-21ee-4290-903d-14932db67c6e' THEN 'name: pet_sitting' WHEN '02eca5e0-235d-44c3-946c-20ffc7af1d30' THEN 'name: pet_sitting' WHEN 'aae71383-135e-4761-8cca-70be5cc54044' THEN 'name: pet_sitting' WHEN '395fae6a-0dd0-4d92-b1df-727ef92ecf0a' THEN 'name: pet_sitting' WHEN 'd4de2fea-3700-44d7-be6b-143d344369d7' THEN 'name: pet_sitting' ELSE promotion_note END WHERE promotion_status = 'pending' AND overture_id IN ('36e872e7-0d64-47a6-9666-e950daa17485','a1b4125b-46ba-4d0c-ad56-ab8e8808de14','79ed44a1-4d1f-496f-b819-b8eb0945ee6f','79974a3c-893e-418d-8877-0d3f3ced5e62','af7f0cde-fcd1-4c9e-889c-676abf113072','70324514-bc37-4450-9d81-9014f33515be','46b8539d-4458-4eb9-8ade-64a7184035b2','6dea2fa8-a4f8-46f9-b726-963efec5c01f','d7ca3963-f463-4493-964d-3e1f5afb4382','39c8b8e1-2205-49c4-a895-82a55b014ccb','6dc1347d-a8d4-466f-a813-e1f5570ba4f5','0c42eab5-6cce-4153-81c0-6e9bf3f0727b','61e5905f-ee43-44ca-bdf3-839067b12f2b','4a6b2043-95bb-4444-9cd4-9dde360e4fd9','b55bf1d4-b266-4ddf-a8c0-6bc20770915f','8cd7c4f9-d57c-48f9-9feb-480be8642852','0acb4600-4495-4a5b-bc75-cf5ac9a0ac2a','b89998a1-e77b-4af5-9f9d-f975cab358fa','8161f56f-0319-43a2-b51b-bb0c03bb8ba5','aaa00b30-7fa1-4a3e-8872-7c88e531f04c','2d5c7b5e-be38-45eb-b0db-e579a5d5a6fe','f0d770a0-94b8-4ad3-82de-52e2ba5ba6b0','f16305e7-6db1-49f5-82c2-4aff7e96b830','d978569c-4a2c-4086-8db8-5682737c00eb','9780ca68-1748-464e-ad32-f0ffa6a6654f','16c402fc-031c-4b07-a847-d304ebf38cce','ddb65e58-a562-41c0-a330-352dd926a5c3','994d50e0-4c2a-4dec-b8ff-946860dc4297','0698ff14-9ca8-4c87-8ab1-02f6fd9ed08c','adc96f9b-ebfe-4838-81e8-77dde220b946','b885124b-3903-45f6-98be-5d3ebbc99a71','f59fa637-40b6-4e49-9147-5b590545b8e0','7b46a737-3e65-4008-8a7d-6144101423aa','e9cbb7d0-2c45-4218-a54f-c908444d441e','917f260c-891f-4fbb-b347-2c0ac750d11d','ef32bc72-0c7b-47b1-a1b6-2b2bc3046826','c90ac7d3-deca-442f-bf1a-3d8dc37cc5f1','11a80796-6725-472c-a8f1-b066aa43a475','24a17222-21ee-4290-903d-14932db67c6e','02eca5e0-235d-44c3-946c-20ffc7af1d30','aae71383-135e-4761-8cca-70be5cc54044','395fae6a-0dd0-4d92-b1df-727ef92ecf0a','d4de2fea-3700-44d7-be6b-143d344369d7');

-- Woofland, held out of KAN-466 until this type existed. At the centre's
-- centroid: OSM does not map the unit.
INSERT INTO curated_poi
  (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id)
VALUES ('mall:mar_shopping_algarve:woofland', 'community', 'Woofland', 'woofland', 37.0988231, -7.9977811, 'eyd7418', 'pet_sitting', NULL, NULL, '0', 'PT', 'active', '2026-11-30', 'kan-510', '2026-11-30', 'kan-510', 'mall_directory', 'mall:mar_shopping_algarve:woofland', 'ODbL', '2026-11-30', 'kan510-20261130')
ON CONFLICT (poi_id) DO NOTHING;
