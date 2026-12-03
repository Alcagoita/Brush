-- KAN-545. Owner, 2026-12-02, after the Branding Manager review (golden rule: no info beats wrong info).
-- 1. Withdraw 10 rows that duplicate a served place: same name within 1.5 km (docs/kan-545/same-name-check.md).
--    Reversible: SET status = 'active' on the same ids.
UPDATE curated_poi SET status = 'removed', updated_at = '2026-12-03T00:00:00Z', updated_by = 'kan-545'
WHERE import_run_id IN ('kan545-osm-restaurants-20261202', 'kan545-osm-fastfood-20261202') AND poi_id IN (
  'osm:node/11171813286', -- O Raul = Restaurante Casa De Pasto O Raul
  'osm:node/12237774428', -- O Troféu = Café-Restaurante Troféu
  'osm:node/13812244601', -- Sabores da Marquesa = Os sabores da Marquesa
  'osm:node/1811816465', -- Estalagem da Encumeada = Encumeada
  'osm:node/3283023690', -- O Adro = Café do Adro
  'osm:node/6022295321', -- Café Calhetense = Calhetense Bar II
  'osm:node/6429007040', -- Quinta dos Sabores = Quinta dos Sabores
  'osm:node/6709764007', -- Restaurante "Lombada" = Restaurante Lombada
  'osm:node/6709764065', -- Turismo-Estalagem Turismo = Restaurante Turismo
  'osm:node/12089647865'  -- CK Burger = CK BURGER
);

-- 2. A cuisine is never guessed: clear the 52 'portuguese' cuisines 0119 gave without evidence, and
--    Novo WOK's 'asian' (from the name, too weak). These stay plain restaurants and answer no cuisine task.
DELETE FROM curated_poi_attribute WHERE dimension = 'food_cuisine' AND poi_id IN (
  'osm:node/11429554947', -- O Nosso
  'osm:node/11697915754', -- Re-Canto Food Experiences
  'osm:node/12022624092', -- Radioclube Agramonte
  'osm:node/12264362104', -- Cabana do Zé
  'osm:node/12264362105', -- Barco do Amor
  'osm:node/12351215790', -- Mimos do Bosque
  'osm:node/12379386029', -- Restaurante SOL
  'osm:node/12379386030', -- Restaurante SOL
  'osm:node/13034432801', -- Resende dos Presuntos
  'osm:node/13056165236', -- Mesa Café
  'osm:node/13108936375', -- O Medalhão
  'osm:node/13387754301', -- Bar AAUALG
  'osm:node/13598913090', -- Tasquinha do Jardim
  'osm:node/13724364935', -- Café A Colmeia do Vicente
  'osm:node/13995090101', -- Sabores d'Aldeia
  'osm:node/14019680606', -- Casa Lino
  'osm:node/14058709411', -- Youth Development Association Bar
  'osm:node/2354604082', -- Klenk's Cafe
  'osm:node/2625787775', -- Casa Linda, Algarve Surf
  'osm:node/2808379915', -- Aldeia da Cuada
  'osm:node/3283023690', -- O Adro
  'osm:node/3354695417', -- Taberna "A Esquina"
  'osm:node/3808553991', -- O Rodízio (Hotel São Lázaro)
  'osm:node/4217644247', -- Lobo da Ria
  'osm:node/4411464624', -- Paisagem do Guadiana
  'osm:node/4769085271', -- O Nobre
  'osm:node/5223919911', -- Cafeteria Alcobaça
  'osm:node/5225653012', -- A Ponte do Degebe
  'osm:node/5844850085', -- Garfo e Coitelo
  'osm:node/6022295321', -- Café Calhetense
  'osm:node/6432570657', -- Quinta das Carrascosas
  'osm:node/6709764007', -- Restaurante "Lombada"
  'osm:node/6709764017', -- Take Away – Paladares
  'osm:node/6709764029', -- Restaurante Santa Catarina
  'osm:node/6709764062', -- Restaurante “Ascenção”
  'osm:node/6709764065', -- Turismo-Estalagem Turismo
  'osm:node/7657015186', -- Quarenta & Quatro
  'osm:node/7735822775', -- Dom Baco
  'osm:node/8932459416', -- Restaurante Ribeira d'Ilhas
  'osm:way/1149728993', -- Clube de Tiro Vale das Pedras
  'osm:way/1283223083', -- El Perro Verde
  'osm:way/1299047528', -- Taberna do Século XXI
  'osm:way/1350036715', -- Quinta de Cabriz - Restaurante e Loja de Vinhos (Global Wines)
  'osm:way/182974692', -- Taberna Modesto
  'osm:way/221268672', -- Rest Monte Redondo
  'osm:way/222568866', -- Pôr-do-Sol
  'osm:way/268954284', -- Restaurante Area Grande
  'osm:way/274463373', -- Campo da Fonte
  'osm:way/522292110', -- Lorosae Rising Sun Beach Club
  'osm:way/696949274', -- Retiro do Volante
  'osm:way/760251132', -- Pescador do Guadiana
  'osm:way/840332533', -- Dom Abade
  'osm:node/11042054172'  -- Novo WOK
);

-- 3. The Overture twin of a withdrawn duplicate keeps what OSM knew, when it had no cuisine and the match is beyond
--    doubt (same name within 500 m). Not for Encumeada (731 m, café) or Quinta dos Sabores (1.2 km).
INSERT OR IGNORE INTO overture_poi_attribute (overture_id, dimension, value) VALUES
  ('79b2a9cd-cfee-4601-96d2-fef9ca7f5120', 'food_cuisine', 'seafood'), -- Restaurante Casa De Pasto O Raul
  ('2e27d74c-d882-4578-b413-51e44c8389b8', 'food_cuisine', 'portuguese'), -- Café-Restaurante Troféu
  ('229c81eb-3b0f-45f8-9a19-2ac0c607a5be', 'food_cuisine', 'mediterranean'), -- Os sabores da Marquesa
  ('229c81eb-3b0f-45f8-9a19-2ac0c607a5be', 'food_cuisine', 'portuguese'); -- Os sabores da Marquesa
