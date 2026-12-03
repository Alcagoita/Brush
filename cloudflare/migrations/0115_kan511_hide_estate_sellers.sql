-- KAN-511 — estate sellers and related firms stop being served as shops,
-- beaches and bakeries.
--
-- Read from production 2026-11-30. 22 people who sell property and 7 firms of the
-- same trade (or a hockey club named after one) were served under whatever
-- Overture guessed: a beach, a bakery, a supermarket, a school. Owner,
-- 2026-11-30: hide all 29.
--
-- Hidden, never deleted: poi_source_correction, as KAN-478. The promoter now
-- rejects a seller named as one (is_estate_seller).
-- Reviewed list: docs/kan-511/estate-agency-review.md. Safe to run twice.

INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES
  ('overture', '9173c2c0-c7a7-4d4a-97fd-ce228236a1a8', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was salon: Agente imobiliária Laura sousa', '2026-11-30'),
  ('overture', '3cf7145f-0652-41b9-b2bc-37a24698ef3b', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was store: Alexandra Campos Re/max', '2026-11-30'),
  ('overture', 'b0de3ddf-220a-433a-bdeb-3fc9e892e6ec', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was beach: Arlete Fraga Remax Praia', '2026-11-30'),
  ('overture', 'f2967c54-4cae-4b4e-b095-db8dd07a1a2e', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was restaurant: Cathy & David Consultores Imobiliários', '2026-11-30'),
  ('overture', '22d2968e-41c8-46e3-ba94-b212ae51b8d3', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was music_venue: Claudia Faria - Licensed Real Estate Agent', '2026-11-30'),
  ('overture', 'e22f5a38-7b2f-47ad-b554-72ef21932da5', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was restaurant: Consultor Imobiliário KW', '2026-11-30'),
  ('overture', '742f5698-63c1-487b-b25a-c1357e76b8f5', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was restaurant: Consultora Imobiliária', '2026-11-30'),
  ('overture', 'f199a9ca-db31-4fa4-9eea-2ce5f72a286e', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was bar: Cristina Braga - Remax Lounge Alcochete', '2026-11-30'),
  ('overture', 'a208e016-f837-4eca-ba6f-087d379cb84e', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was store: Ildze Kretaine - Lisbon Real Estate', '2026-11-30'),
  ('overture', 'a3ed8e3c-4dab-43af-98b4-69f50ba9e439', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was store: Imobiliário sem filtros', '2026-11-30'),
  ('overture', 'd158f565-3da8-4f38-a7ab-eb4ed34bcdfa', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was beach: Isabel Benedito RE/MAX Grupo Praia', '2026-11-30'),
  ('overture', '2cf24d56-16a5-425f-b5f8-5fd477de0868', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was store: Johnny Real Estate', '2026-11-30'),
  ('overture', 'dbcbd2c6-8ec3-476e-b7a9-8fc05f2ccbfa', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was restaurant: José Gravito - Consultor Imobiliario', '2026-11-30'),
  ('overture', '0bec4cef-7647-4225-b4f4-0a9c83b586d5', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was store: João Domingues - Consultor Imobiliário', '2026-11-30'),
  ('overture', 'fe01e34b-ea4d-468b-ac99-6cb86bdf114d', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was ice_cream: Lucian Chiscop - Remax Vantagem', '2026-11-30'),
  ('overture', '223573b4-e473-485c-9810-baffa1fc86ac', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was bar: Miguel Almeida - Imobiliário', '2026-11-30'),
  ('overture', 'ad960eea-8973-4d70-ad2e-87a878c01076', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was cafe: Miguel Vieira - Consultor Imobiliário', '2026-11-30'),
  ('overture', '656bff9c-5437-41da-953f-c4dea1eb2741', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was store: Mónica Costa - Remax Family', '2026-11-30'),
  ('overture', '10ebb2eb-ea12-4d28-93ea-780ba22acc9e', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was store: Noel Estudante - Equipa Noel Estudante Remax', '2026-11-30'),
  ('overture', '063bfcb4-fd69-4f81-b738-ee149fe95d03', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was supermarket: Pedro Espada Consultor Imobiliário RE/MAX SIGA', '2026-11-30'),
  ('overture', 'ab9a4c33-6e0a-4189-afce-dcddb91a2f52', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was salon: Romba Real Estate', '2026-11-30'),
  ('overture', 'd854515d-f085-4dd8-b664-e4a474cf46be', 0, 'KAN-511: a person who sells property, not a place (owner 2026-11-30); was bakery: Sónia Marreiros - Consultora Imobiliária RE/MAX', '2026-11-30'),
  ('overture', '82202304-e299-4d52-bb74-9fd3ccdecc4e', 0, 'KAN-511: served under a wrong type and not an errand (owner 2026-11-30); was store: Credibilidade/Imobiliária/Créditos/Seguros', '2026-11-30'),
  ('overture', '2b7e7c8e-04ff-4ee5-a62b-9191356fdc1e', 0, 'KAN-511: served under a wrong type and not an errand (owner 2026-11-30); was store: Fazamar - Construções e Transacções Imobiliárias', '2026-11-30'),
  ('overture', 'b1958270-ec68-4e54-9ab2-3f6bc0fa2d0a', 0, 'KAN-511: served under a wrong type and not an errand (owner 2026-11-30); was store: URBAN - Investimento Imobiliário', '2026-11-30'),
  ('overture', '7e484b6d-b975-4f98-bc5f-76501840c3b3', 0, 'KAN-511: served under a wrong type and not an errand (owner 2026-11-30); was store: Solicitor Sara Thormann Magalhães – Legal Translator | Real Estate, Immigration, Wills & Corporate Law Solicitor Algarve', '2026-11-30'),
  ('overture', '907a1363-c50c-4a87-8abe-fd09a2c716b8', 0, 'KAN-511: served under a wrong type and not an errand (owner 2026-11-30); was historical_landmark: Galhote Imobiliária e Condomínios', '2026-11-30'),
  ('overture', 'ffe8d8fa-7dac-4561-b07c-6049243fbe62', 0, 'KAN-511: served under a wrong type and not an errand (owner 2026-11-30); was historical_landmark: Quadrar - Construção e Promoção Imobiliária', '2026-11-30'),
  ('overture', '7b4df378-0218-44ab-abce-2cce635565c0', 0, 'KAN-511: served under a wrong type and not an errand (owner 2026-11-30); was school: USC Paredes - ERA imobiliária Paredes - Hóquei em Patins', '2026-11-30')
ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;
