-- KAN-511 — estate agencies have a type: `real_estate_agency`.
--
-- Read from production 2026-11-30. No row anywhere was typed for it. Our Overture
-- import excludes `real_estate_service` (KAN-431), so these are the agency
-- offices that reached us under another category or none. A NAME decides
-- (promote_overture_candidates.is_estate_agency_office).
--
--   38 pending Overture candidates promoted
--    6 served rows retyped (they were a supermarket, a casino, a school ...)
--    2 curated units added: Century 21 (AlgarveShopping, Piso 0) and
--      Remax Place (Strada, Piso 2)
--
-- Reviewed list, with ids: docs/kan-511/estate-agency-review.md. Safe to run
-- twice; no place removed.

-- Served rows: the wrong types and their subtypes are replaced.
-- Imonusi Unip Lda -Mediação Imobiliária e Agência de documentação
DELETE FROM overture_poi_type WHERE overture_id = '3aa0d950-af73-40b3-8b60-0502d380f90c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'real_estate_agency', 0 FROM overture_poi WHERE overture_id = '3aa0d950-af73-40b3-8b60-0502d380f90c';
DELETE FROM overture_poi_attribute WHERE overture_id = '3aa0d950-af73-40b3-8b60-0502d380f90c';
UPDATE overture_poi SET primary_poi_type = 'real_estate_agency', brand = NULL, updated_at = '2026-11-30' WHERE overture_id = '3aa0d950-af73-40b3-8b60-0502d380f90c';
UPDATE overture_candidate SET promotion_note = 'name: real_estate_agency' WHERE overture_id = '3aa0d950-af73-40b3-8b60-0502d380f90c';
-- Remax
DELETE FROM overture_poi_type WHERE overture_id = '1bfad54a-d882-44ab-8f7e-b4280576dd5c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'real_estate_agency', 0 FROM overture_poi WHERE overture_id = '1bfad54a-d882-44ab-8f7e-b4280576dd5c';
DELETE FROM overture_poi_attribute WHERE overture_id = '1bfad54a-d882-44ab-8f7e-b4280576dd5c';
UPDATE overture_poi SET primary_poi_type = 'real_estate_agency', brand = 'RE/MAX', updated_at = '2026-11-30' WHERE overture_id = '1bfad54a-d882-44ab-8f7e-b4280576dd5c';
UPDATE overture_candidate SET promotion_note = 'name: real_estate_agency' WHERE overture_id = '1bfad54a-d882-44ab-8f7e-b4280576dd5c';
-- Catarino Imobiliária
DELETE FROM overture_poi_type WHERE overture_id = '510744b4-081d-4b82-b270-ed9c8cbc4611';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'real_estate_agency', 0 FROM overture_poi WHERE overture_id = '510744b4-081d-4b82-b270-ed9c8cbc4611';
DELETE FROM overture_poi_attribute WHERE overture_id = '510744b4-081d-4b82-b270-ed9c8cbc4611';
UPDATE overture_poi SET primary_poi_type = 'real_estate_agency', brand = NULL, updated_at = '2026-11-30' WHERE overture_id = '510744b4-081d-4b82-b270-ed9c8cbc4611';
UPDATE overture_candidate SET promotion_note = 'name: real_estate_agency' WHERE overture_id = '510744b4-081d-4b82-b270-ed9c8cbc4611';
-- RIGOR imobiliária Matosinhos
DELETE FROM overture_poi_type WHERE overture_id = 'e11c2e3d-eb02-470e-89d0-53a13ad255f6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'real_estate_agency', 0 FROM overture_poi WHERE overture_id = 'e11c2e3d-eb02-470e-89d0-53a13ad255f6';
DELETE FROM overture_poi_attribute WHERE overture_id = 'e11c2e3d-eb02-470e-89d0-53a13ad255f6';
UPDATE overture_poi SET primary_poi_type = 'real_estate_agency', brand = NULL, updated_at = '2026-11-30' WHERE overture_id = 'e11c2e3d-eb02-470e-89d0-53a13ad255f6';
UPDATE overture_candidate SET promotion_note = 'name: real_estate_agency' WHERE overture_id = 'e11c2e3d-eb02-470e-89d0-53a13ad255f6';
-- Tabamanos Imobiliária
DELETE FROM overture_poi_type WHERE overture_id = 'a2765361-f421-475b-bce6-121669fe1268';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'real_estate_agency', 0 FROM overture_poi WHERE overture_id = 'a2765361-f421-475b-bce6-121669fe1268';
DELETE FROM overture_poi_attribute WHERE overture_id = 'a2765361-f421-475b-bce6-121669fe1268';
UPDATE overture_poi SET primary_poi_type = 'real_estate_agency', brand = NULL, updated_at = '2026-11-30' WHERE overture_id = 'a2765361-f421-475b-bce6-121669fe1268';
UPDATE overture_candidate SET promotion_note = 'name: real_estate_agency' WHERE overture_id = 'a2765361-f421-475b-bce6-121669fe1268';
-- Carlos-Costa-AS.imobiliaria
DELETE FROM overture_poi_type WHERE overture_id = '0bc35f53-7e20-4ab5-a60a-62508bddbd91';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) SELECT overture_id, 'real_estate_agency', 0 FROM overture_poi WHERE overture_id = '0bc35f53-7e20-4ab5-a60a-62508bddbd91';
DELETE FROM overture_poi_attribute WHERE overture_id = '0bc35f53-7e20-4ab5-a60a-62508bddbd91';
UPDATE overture_poi SET primary_poi_type = 'real_estate_agency', brand = NULL, updated_at = '2026-11-30' WHERE overture_id = '0bc35f53-7e20-4ab5-a60a-62508bddbd91';
UPDATE overture_candidate SET promotion_note = 'name: real_estate_agency' WHERE overture_id = '0bc35f53-7e20-4ab5-a60a-62508bddbd91';

-- Pending candidates the rule now promotes, written by the promoter's own row builder.
INSERT OR IGNORE INTO overture_poi (overture_id, name, name_local, name_local_lang, names_json, country_code, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, category, confidence, source_datasets, open_min, close_min, imported_at, updated_at) VALUES ('bf02cd0b-cb21-4a0c-8495-abe67ce99505','Remax Place Original',NULL,NULL,NULL,'PT','remax place original',38.76345345,-9.19891929,'eyckw8t','real_estate_agency','RE/MAX','Av. 25 de Abril 17A','shopping',0.9548456072807312,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('c1b4bf8a-4682-451a-8c88-d9ca6d42c898','Best Place Mediação Imobiliária',NULL,NULL,NULL,'PT','best place mediacao imobiliaria',38.80177,-9.16072,'eyckxx9','real_estate_agency',NULL,'Rua Antero de Quental 38',NULL,0.5778256058692932,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('f30d8fab-4c23-4281-b1db-bc4a4e00a951','Casain Mediação Imobiliária',NULL,NULL,NULL,'PT','casain mediacao imobiliaria',38.71860863,-9.16788255,'eyckr2s','real_estate_agency',NULL,'Rua Azedo Gneco 25','appraisal_services',0.4280712902545929,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('e471d4ee-5584-410c-9868-e7d6a808a5e5','More Space Mediação Imobiliária',NULL,NULL,NULL,'PT','more space mediacao imobiliaria',38.72303008,-9.15200095,'eyckr9r','real_estate_agency',NULL,'Rua Castilho 39','appraisal_services',0.30327337980270386,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('0ab53e98-35cb-4a4a-8d92-2771133b5f0e','ERA Expo Sul',NULL,NULL,NULL,'PT','era expo sul',38.7605,-9.09446,'eycs901','real_estate_agency','ERA','Rua Pedro e Inês, 13A','mediator',0.9514672785997391,'Overture|Microsoft',NULL,NULL,'2026-11-30','2026-11-30'),
('812b271c-9856-4fc7-9b5c-cef09379916e','Dream Maker Imobiliária',NULL,NULL,NULL,'PT','dream maker imobiliaria',39.40948,-9.14431,'ez12pym','real_estate_agency',NULL,'Rua Dom João II 1',NULL,0.3716846704483032,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('8224113f-49ed-4d15-9b88-096cca606dba','Linha Funcional - Mediação Imobiliária',NULL,NULL,NULL,'PT','linha funcional mediacao imobiliaria',33.05911,-16.35799,'etuk5f0','real_estate_agency',NULL,'Estrada Doutor Francisco Rodrigues Jardim 48','housing_authorities',0.34852686524391174,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('392ffdb8-a7d2-485f-a1b1-4447ceb8aa0f','MS Mediação Imobiliária',NULL,NULL,NULL,'PT','ms mediacao imobiliaria',37.12378354,-8.55719484,'ey9gjq0','real_estate_agency',NULL,'edifício Mar Azul, Praceta Alves Redol lote 14 loja 2 R/C','appraisal_services',0.29933708906173706,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('66d6338c-9f39-43d1-a5b1-8e34e006d8be','ERA TERCEIRA',NULL,NULL,NULL,'PT','era terceira',38.6563163,-27.2204917,'equeut4','real_estate_agency','ERA','Rua Esperança 2',NULL,0.9652320265769958,'Overture|Microsoft',NULL,NULL,'2026-11-30','2026-11-30'),
('f4b1c8a5-01b9-4805-bc1e-92985094513d','Remax Golden Line',NULL,NULL,NULL,'PT','remax golden line',38.69921882,-9.30584241,'eyckhhz','real_estate_agency','RE/MAX','Rua Jose Malhoa nº35 A','appraisal_services',0.9540563225746155,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('df136e2b-7b1c-4e92-abbc-27496f6dd01d','Svhouse MediaÇÃO ImobiliÁRia Unipessoal Lda Ami 22361',NULL,NULL,NULL,'PT','svhouse mediacao imobiliaria unipessoal lda ami 22361',38.67637,-9.16185,'eyckp8b','real_estate_agency',NULL,'Rua Liberdade 22',NULL,0.5361350774765015,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('2defabe4-2e30-4896-8b28-07ba539ae081','Like House, Imobiliaria, Lda',NULL,NULL,NULL,'PT','like house imobiliaria lda',38.71441,-9.24282,'eyckjxt','real_estate_agency',NULL,NULL,NULL,0.3130200207233429,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('4729e54b-8c34-4d35-906b-f5279fb2e109','Century21 Munduskasa',NULL,NULL,NULL,'PT','century21 munduskasa',38.46766231,-9.10051683,'eycdbfv','real_estate_agency','Century 21','Avenida João Paulo II nº 32','parking',0.4103054404258728,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('63187386-8c98-475b-8934-c8ca49068ff8','Imobiliária Passarinho',NULL,NULL,NULL,'PT','imobiliaria passarinho',38.62694369,-9.1210215,'eyce8ry','real_estate_agency',NULL,'R. Mário Sacramento nº31 Loja','appraisal_services',0.9195600152015686,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('b8916f4e-4c77-4ce4-bd65-783b270dbef2','Remax Azeitão Cristina Cardoso',NULL,NULL,NULL,'PT','remax azeitao cristina cardoso',38.52022163,-9.01495693,'eyce4u7','real_estate_agency','RE/MAX','R. de Lisboa 23','appraisal_services',0.81651371717453,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('8e06f54e-4aca-4f8e-8a88-821db98a4629','ERA Baixa da Banheira',NULL,NULL,NULL,'PT','era baixa da banheira',38.66040335,-9.04759985,'eycefjg','real_estate_agency','ERA','N11-1 102, 1',NULL,0.8845505177974701,'Overture|Microsoft',NULL,NULL,'2026-11-30','2026-11-30'),
('8bd2aa4e-88a6-42ed-8de1-fd46ce1f70cf','Spacio Real Estate Agency',NULL,NULL,NULL,'PT','spacio real estate agency',38.52273491,-8.8969321,'eycejsc','real_estate_agency',NULL,'Av. Luísa Todi 277 RC-E8','appraisal_services',0.758630096912384,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('4abc52c9-c9a3-410d-a223-6a1fa85e88ad','Munira Oliveira Imobiliária',NULL,NULL,NULL,'PT','munira oliveira imobiliaria',37.021888865377136,-7.934926787915219,'eyd6e7t','real_estate_agency',NULL,'Rua Quinta do Repouso','service_apartments',0.7389053702354431,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('57cdb8ec-35f0-4dd4-a9c8-f2d3d958af82','Imoreg Mediação Imobiliária',NULL,NULL,NULL,'PT','imoreg mediacao imobiliaria',38.4256,-7.53749,'eyfds7p','real_estate_agency',NULL,'Rua 1 de Maio 12',NULL,0.893619179725647,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('3f575778-b600-4acd-b431-718b279184ed','Kidália Mediação Imobiliária, Unipessoal, Lda.',NULL,NULL,NULL,'PT','kidalia mediacao imobiliaria unipessoal lda',38.959013558171,-9.3533670902252,'eycmehm','real_estate_agency',NULL,'R Dr Carlos Galrão - Sobreiro',NULL,0.5589641332626343,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('06dcc2b9-c9bb-4629-88ee-e0bffe8a83a0','Útil Casa Imobiliária',NULL,NULL,NULL,'PT','util casa imobiliaria',41.533795,-8.78011585,'ez3u20y','real_estate_agency',NULL,'Rua Engenheiro Losa Faria 161','real_estate_investment',0.8205945491790771,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('b3599059-9f1d-42fb-9b5d-75eefbb6a0e8','FBI Imobiliária',NULL,NULL,NULL,'PT','fbi imobiliaria',41.194886278329,-8.6914386754506,'ez3f65r','real_estate_agency',NULL,'Rua de Gonçalves Zarco 1129b','real_estate_investment',0.5955236554145813,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('cb0ccc7e-0b2a-4914-8c18-e4db63774648','Ccasa Imobiliária Covilhã',NULL,NULL,NULL,'PT','ccasa imobiliaria covilha',40.2760657,-7.5062968,'ez4tjhn','real_estate_agency',NULL,'av. da universidade, bloco b, r/c dto','real_estate_investment',0.5604387521743774,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('892dbfb1-72fe-43c7-9e1c-219f090ae802','Remax White III Cantanhede- António Neto',NULL,NULL,NULL,'PT','remax white iii cantanhede antonio neto',40.34606338,-8.59488112,'ez1vs2v','real_estate_agency','RE/MAX','R. Dom Afonso Henriques 22','appraisal_services',0.7951593995094299,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('a4ab3873-4461-443d-9cd1-08484cfbc654','Medicértima Imobiliária',NULL,NULL,NULL,'PT','medicertima imobiliaria',40.51311111,-8.49362027,'ez1yqxp','real_estate_agency',NULL,'R. Cândido dos Reis 45','legal_services',0.8214938640594482,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('f758e099-1028-4369-9fbc-b0e89993c870','Cidades Lusas - Mediação Imobiliária',NULL,NULL,NULL,'PT','cidades lusas mediacao imobiliaria',40.5309667,-7.85299747,'ez4qt63','real_estate_agency',NULL,'Rua Luís de Camões 17',NULL,0.30672338604927063,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('60984e06-6701-463a-a9d3-192c12e78471','IMOFACIL Sociedade Imobiliaria',NULL,NULL,NULL,'PT','imofacil sociedade imobiliaria',40.64180251,-8.64284714,'ez1z5qd','real_estate_agency',NULL,'Rua Senhor dos Aflitos nº65','appraisal_services',0.7886855602264404,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('d57ced04-3779-4f30-ae77-bb53b196386c','Imobiliaria Sas',NULL,NULL,NULL,'PT','imobiliaria sas',41.12606768,-8.60235551,'ez3cunz','real_estate_agency',NULL,'Pctª. 25 de Abri Nr. 109 1º.Esqº.','appraisal_services',0.6933761835098267,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('3cf85462-6c93-42aa-bc64-cfce759b192b','REMAX Collection Vantagem Oporto',NULL,NULL,NULL,'PT','remax collection vantagem oporto',41.15832695,-8.68262201,'ez3f4kt','real_estate_agency','RE/MAX','Av. do Brasil 726','appraisal_services',0.9555079936981201,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('2ebe155a-71ed-4199-9cac-3d7530224f0c','Invicta Stone – Agencia Imobiliaria',NULL,NULL,NULL,'PT','invicta stone agencia imobiliaria',41.1853871,-8.60092762,'ez3fk38','real_estate_agency',NULL,'Rua aurora teixeira de castro nr 59','taxi_service',0.85,'Overture|Microsoft',NULL,NULL,'2026-11-30','2026-11-30'),
('aed0cb5f-701a-49d3-8a48-7f7be0090390','Imobiliária Porto ATJF Mediacao Imobiliaria',NULL,NULL,NULL,'PT','imobiliaria porto atjf mediacao imobiliaria',41.0399782,-8.5601198,'ez3cmpn','real_estate_agency',NULL,'R. das Mestras nº 818 J','architect',0.85,'Overture|Microsoft',NULL,NULL,'2026-11-30','2026-11-30'),
('aa8fe160-4fbe-4104-adad-36648583aedc','Pulso Imobiliária',NULL,NULL,NULL,'PT','pulso imobiliaria',41.21257,-8.42921,'ez642nw','real_estate_agency',NULL,'Rua da Zona Industrial 416','real_estate_investment',0.5493956804275513,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('d37d61c4-81ba-43c7-b2b2-63ed7ef1b208','ERA Imobiliaria-Pacos de Ferreira',NULL,NULL,NULL,'PT','era imobiliaria pacos de ferreira',41.27696659,-8.38052933,'ez64c61','real_estate_agency','ERA','Rua Doutor Leão Meireles 124','appraisal_services',0.8003984689712524,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('e94faaf6-0009-43bc-b004-6de68d45a8dc','ADÉLIA CALAIS - MEDIAÇÃO IMOBILIÁRIA, UNIPESSOAL, LDA',NULL,NULL,NULL,'PT','adelia calais mediacao imobiliaria unipessoal lda',41.55196,-8.42788,'ez6h2hr','real_estate_agency',NULL,'Praça Conde de Agrolongo, 95-97 R/C','mediator',0.85,'Overture|Microsoft',NULL,NULL,'2026-11-30','2026-11-30'),
('c0450572-6304-4b16-831b-17016af96c97','Sara Ferreira Mediação Imobiliária',NULL,NULL,NULL,'PT','sara ferreira mediacao imobiliaria',41.54871256,-8.41145332,'ez6h2ed','real_estate_agency',NULL,'R. Prof. Machado Vilela 110','appraisal_services',0.31938913464546204,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('7fbe7ba7-983a-4ac9-bbfb-032bde87488f','ERA Vila Verde',NULL,NULL,NULL,'PT','era vila verde',41.65415775,-8.43259723,'ez6hbng','real_estate_agency','ERA','Avenida Doutor Bernardo Brito Ferreira 258, Rc Esquerdo',NULL,0.8715684227645397,'Overture|Microsoft',NULL,NULL,'2026-11-30','2026-11-30'),
('817472ca-78da-4512-bf21-282b04da31b4','IFMF - Imobiliária Macedo',NULL,NULL,NULL,'PT','ifmf imobiliaria macedo',41.5776899,-8.27289,'ez6he8z','real_estate_agency',NULL,'Av. da Republica, n. 8, Campos',NULL,0.6004684567451477,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30'),
('ec6dcb66-01ca-4d2d-8975-b665961b7ef8','Domus Imobiliária Vila Real',NULL,NULL,NULL,'PT','domus imobiliaria vila real',41.3049469927764,-7.727026331750901,'ez6dbpm','real_estate_agency',NULL,'Av. de Osnabruck, Bloco F, Loja G',NULL,0.6593422293663025,'Overture|meta',NULL,NULL,'2026-11-30','2026-11-30');
INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bf02cd0b-cb21-4a0c-8495-abe67ce99505','real_estate_agency',0),
('c1b4bf8a-4682-451a-8c88-d9ca6d42c898','real_estate_agency',0),
('f30d8fab-4c23-4281-b1db-bc4a4e00a951','real_estate_agency',0),
('e471d4ee-5584-410c-9868-e7d6a808a5e5','real_estate_agency',0),
('0ab53e98-35cb-4a4a-8d92-2771133b5f0e','real_estate_agency',0),
('812b271c-9856-4fc7-9b5c-cef09379916e','real_estate_agency',0),
('8224113f-49ed-4d15-9b88-096cca606dba','real_estate_agency',0),
('392ffdb8-a7d2-485f-a1b1-4447ceb8aa0f','real_estate_agency',0),
('66d6338c-9f39-43d1-a5b1-8e34e006d8be','real_estate_agency',0),
('f4b1c8a5-01b9-4805-bc1e-92985094513d','real_estate_agency',0),
('df136e2b-7b1c-4e92-abbc-27496f6dd01d','real_estate_agency',0),
('2defabe4-2e30-4896-8b28-07ba539ae081','real_estate_agency',0),
('4729e54b-8c34-4d35-906b-f5279fb2e109','real_estate_agency',0),
('63187386-8c98-475b-8934-c8ca49068ff8','real_estate_agency',0),
('b8916f4e-4c77-4ce4-bd65-783b270dbef2','real_estate_agency',0),
('8e06f54e-4aca-4f8e-8a88-821db98a4629','real_estate_agency',0),
('8bd2aa4e-88a6-42ed-8de1-fd46ce1f70cf','real_estate_agency',0),
('4abc52c9-c9a3-410d-a223-6a1fa85e88ad','real_estate_agency',0),
('57cdb8ec-35f0-4dd4-a9c8-f2d3d958af82','real_estate_agency',0),
('3f575778-b600-4acd-b431-718b279184ed','real_estate_agency',0),
('06dcc2b9-c9bb-4629-88ee-e0bffe8a83a0','real_estate_agency',0),
('b3599059-9f1d-42fb-9b5d-75eefbb6a0e8','real_estate_agency',0),
('cb0ccc7e-0b2a-4914-8c18-e4db63774648','real_estate_agency',0),
('892dbfb1-72fe-43c7-9e1c-219f090ae802','real_estate_agency',0),
('a4ab3873-4461-443d-9cd1-08484cfbc654','real_estate_agency',0),
('f758e099-1028-4369-9fbc-b0e89993c870','real_estate_agency',0),
('60984e06-6701-463a-a9d3-192c12e78471','real_estate_agency',0),
('d57ced04-3779-4f30-ae77-bb53b196386c','real_estate_agency',0),
('3cf85462-6c93-42aa-bc64-cfce759b192b','real_estate_agency',0),
('2ebe155a-71ed-4199-9cac-3d7530224f0c','real_estate_agency',0),
('aed0cb5f-701a-49d3-8a48-7f7be0090390','real_estate_agency',0),
('aa8fe160-4fbe-4104-adad-36648583aedc','real_estate_agency',0),
('d37d61c4-81ba-43c7-b2b2-63ed7ef1b208','real_estate_agency',0),
('e94faaf6-0009-43bc-b004-6de68d45a8dc','real_estate_agency',0),
('c0450572-6304-4b16-831b-17016af96c97','real_estate_agency',0),
('7fbe7ba7-983a-4ac9-bbfb-032bde87488f','real_estate_agency',0),
('817472ca-78da-4512-bf21-282b04da31b4','real_estate_agency',0),
('ec6dcb66-01ca-4d2d-8975-b665961b7ef8','real_estate_agency',0);
UPDATE overture_candidate SET promotion_status = 'promoted', promotion_note = CASE overture_id WHEN 'bf02cd0b-cb21-4a0c-8495-abe67ce99505' THEN 'name: real_estate_agency' WHEN 'c1b4bf8a-4682-451a-8c88-d9ca6d42c898' THEN 'name: real_estate_agency' WHEN 'f30d8fab-4c23-4281-b1db-bc4a4e00a951' THEN 'name: real_estate_agency' WHEN 'e471d4ee-5584-410c-9868-e7d6a808a5e5' THEN 'name: real_estate_agency' WHEN '0ab53e98-35cb-4a4a-8d92-2771133b5f0e' THEN 'name: real_estate_agency' WHEN '812b271c-9856-4fc7-9b5c-cef09379916e' THEN 'name: real_estate_agency' WHEN '8224113f-49ed-4d15-9b88-096cca606dba' THEN 'name: real_estate_agency' WHEN '392ffdb8-a7d2-485f-a1b1-4447ceb8aa0f' THEN 'name: real_estate_agency' WHEN '66d6338c-9f39-43d1-a5b1-8e34e006d8be' THEN 'name: real_estate_agency' WHEN 'f4b1c8a5-01b9-4805-bc1e-92985094513d' THEN 'name: real_estate_agency' WHEN 'df136e2b-7b1c-4e92-abbc-27496f6dd01d' THEN 'name: real_estate_agency' WHEN '2defabe4-2e30-4896-8b28-07ba539ae081' THEN 'name: real_estate_agency' WHEN '4729e54b-8c34-4d35-906b-f5279fb2e109' THEN 'name: real_estate_agency' WHEN '63187386-8c98-475b-8934-c8ca49068ff8' THEN 'name: real_estate_agency' WHEN 'b8916f4e-4c77-4ce4-bd65-783b270dbef2' THEN 'name: real_estate_agency' WHEN '8e06f54e-4aca-4f8e-8a88-821db98a4629' THEN 'name: real_estate_agency' WHEN '8bd2aa4e-88a6-42ed-8de1-fd46ce1f70cf' THEN 'name: real_estate_agency' WHEN '4abc52c9-c9a3-410d-a223-6a1fa85e88ad' THEN 'name: real_estate_agency' WHEN '57cdb8ec-35f0-4dd4-a9c8-f2d3d958af82' THEN 'name: real_estate_agency' WHEN '3f575778-b600-4acd-b431-718b279184ed' THEN 'name: real_estate_agency' WHEN '06dcc2b9-c9bb-4629-88ee-e0bffe8a83a0' THEN 'name: real_estate_agency' WHEN 'b3599059-9f1d-42fb-9b5d-75eefbb6a0e8' THEN 'name: real_estate_agency' WHEN 'cb0ccc7e-0b2a-4914-8c18-e4db63774648' THEN 'name: real_estate_agency' WHEN '892dbfb1-72fe-43c7-9e1c-219f090ae802' THEN 'name: real_estate_agency' WHEN 'a4ab3873-4461-443d-9cd1-08484cfbc654' THEN 'name: real_estate_agency' WHEN 'f758e099-1028-4369-9fbc-b0e89993c870' THEN 'name: real_estate_agency' WHEN '60984e06-6701-463a-a9d3-192c12e78471' THEN 'name: real_estate_agency' WHEN 'd57ced04-3779-4f30-ae77-bb53b196386c' THEN 'name: real_estate_agency' WHEN '3cf85462-6c93-42aa-bc64-cfce759b192b' THEN 'name: real_estate_agency' WHEN '2ebe155a-71ed-4199-9cac-3d7530224f0c' THEN 'name: real_estate_agency' WHEN 'aed0cb5f-701a-49d3-8a48-7f7be0090390' THEN 'name: real_estate_agency' WHEN 'aa8fe160-4fbe-4104-adad-36648583aedc' THEN 'name: real_estate_agency' WHEN 'd37d61c4-81ba-43c7-b2b2-63ed7ef1b208' THEN 'name: real_estate_agency' WHEN 'e94faaf6-0009-43bc-b004-6de68d45a8dc' THEN 'name: real_estate_agency' WHEN 'c0450572-6304-4b16-831b-17016af96c97' THEN 'name: real_estate_agency' WHEN '7fbe7ba7-983a-4ac9-bbfb-032bde87488f' THEN 'name: real_estate_agency' WHEN '817472ca-78da-4512-bf21-282b04da31b4' THEN 'name: real_estate_agency' WHEN 'ec6dcb66-01ca-4d2d-8975-b665961b7ef8' THEN 'name: real_estate_agency' ELSE promotion_note END WHERE promotion_status = 'pending' AND overture_id IN ('bf02cd0b-cb21-4a0c-8495-abe67ce99505','c1b4bf8a-4682-451a-8c88-d9ca6d42c898','f30d8fab-4c23-4281-b1db-bc4a4e00a951','e471d4ee-5584-410c-9868-e7d6a808a5e5','0ab53e98-35cb-4a4a-8d92-2771133b5f0e','812b271c-9856-4fc7-9b5c-cef09379916e','8224113f-49ed-4d15-9b88-096cca606dba','392ffdb8-a7d2-485f-a1b1-4447ceb8aa0f','66d6338c-9f39-43d1-a5b1-8e34e006d8be','f4b1c8a5-01b9-4805-bc1e-92985094513d','df136e2b-7b1c-4e92-abbc-27496f6dd01d','2defabe4-2e30-4896-8b28-07ba539ae081','4729e54b-8c34-4d35-906b-f5279fb2e109','63187386-8c98-475b-8934-c8ca49068ff8','b8916f4e-4c77-4ce4-bd65-783b270dbef2','8e06f54e-4aca-4f8e-8a88-821db98a4629','8bd2aa4e-88a6-42ed-8de1-fd46ce1f70cf','4abc52c9-c9a3-410d-a223-6a1fa85e88ad','57cdb8ec-35f0-4dd4-a9c8-f2d3d958af82','3f575778-b600-4acd-b431-718b279184ed','06dcc2b9-c9bb-4629-88ee-e0bffe8a83a0','b3599059-9f1d-42fb-9b5d-75eefbb6a0e8','cb0ccc7e-0b2a-4914-8c18-e4db63774648','892dbfb1-72fe-43c7-9e1c-219f090ae802','a4ab3873-4461-443d-9cd1-08484cfbc654','f758e099-1028-4369-9fbc-b0e89993c870','60984e06-6701-463a-a9d3-192c12e78471','d57ced04-3779-4f30-ae77-bb53b196386c','3cf85462-6c93-42aa-bc64-cfce759b192b','2ebe155a-71ed-4199-9cac-3d7530224f0c','aed0cb5f-701a-49d3-8a48-7f7be0090390','aa8fe160-4fbe-4104-adad-36648583aedc','d37d61c4-81ba-43c7-b2b2-63ed7ef1b208','e94faaf6-0009-43bc-b004-6de68d45a8dc','c0450572-6304-4b16-831b-17016af96c97','7fbe7ba7-983a-4ac9-bbfb-032bde87488f','817472ca-78da-4512-bf21-282b04da31b4','ec6dcb66-01ca-4d2d-8975-b665961b7ef8');

-- Mall units held out of KAN-466 and KAN-517 until this type existed, at each
-- centre's centroid.
INSERT INTO curated_poi
  (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id)
VALUES ('mall:algarveshopping:century-21', 'community', 'CENTURY 21', 'century 21', 37.1277517, -8.280208, 'eyd55wf', 'real_estate_agency', 'Century 21', NULL, '0', 'PT', 'active', '2026-11-30', 'kan-511', '2026-11-30', 'kan-511', 'mall_directory', 'mall:algarveshopping:century-21', 'ODbL', '2026-11-30', 'kan511-20261130')
ON CONFLICT (poi_id) DO NOTHING;
INSERT INTO curated_poi
  (poi_id, source, name, dedupe_name, lat, lng, geohash, primary_poi_type, brand, address, floor, country_code, status, created_at, created_by, updated_at, updated_by, origin_source, origin_id, origin_licence, imported_at, import_run_id)
VALUES ('mall:strada:remax-place', 'community', 'Remax Place', 'remax place', 38.7822619, -9.1924735, 'eyckwu4', 'real_estate_agency', 'RE/MAX', NULL, '2', 'PT', 'active', '2026-11-30', 'kan-511', '2026-11-30', 'kan-511', 'mall_directory', 'mall:strada:remax-place', 'ODbL', '2026-11-30', 'kan511-20261130')
ON CONFLICT (poi_id) DO NOTHING;
