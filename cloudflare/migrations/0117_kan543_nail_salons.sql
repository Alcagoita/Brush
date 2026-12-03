-- KAN-543. 1064 Overture rows typed `salon` whose name says nails become `nail_salon`.
-- Rule and exclusions: extraction/retype_nail_salons.py. Idempotent; nothing created or deleted.
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0007e5b4-b20f-4250-9091-dd8de8a9234b';  -- Karol Ramos Cachos & Unhas
DELETE FROM overture_poi_type WHERE overture_id = '0007e5b4-b20f-4250-9091-dd8de8a9234b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0007e5b4-b20f-4250-9091-dd8de8a9234b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '003b459b-6797-47ed-8a51-42da75e32607';  -- Elysia Profissional Nails Portugal & Espanha
DELETE FROM overture_poi_type WHERE overture_id = '003b459b-6797-47ed-8a51-42da75e32607';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('003b459b-6797-47ed-8a51-42da75e32607', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '009ad258-b45c-4fc8-a474-9c51c1a040f8';  -- LuNails e Estética
DELETE FROM overture_poi_type WHERE overture_id = '009ad258-b45c-4fc8-a474-9c51c1a040f8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('009ad258-b45c-4fc8-a474-9c51c1a040f8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '00d46896-a640-422a-b15d-5a024963a94a';  -- Rita Mestre- nail designer
DELETE FROM overture_poi_type WHERE overture_id = '00d46896-a640-422a-b15d-5a024963a94a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('00d46896-a640-422a-b15d-5a024963a94a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0107a6ff-64a2-4398-bf36-740e1ed94dff';  -- Studio Helena Veras - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '0107a6ff-64a2-4398-bf36-740e1ed94dff';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0107a6ff-64a2-4398-bf36-740e1ed94dff', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '013d8c98-29af-41b8-b02e-e100ed1e4e01';  -- Joana Castilho Nails
DELETE FROM overture_poi_type WHERE overture_id = '013d8c98-29af-41b8-b02e-e100ed1e4e01';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('013d8c98-29af-41b8-b02e-e100ed1e4e01', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '013e46e4-5f30-4d97-baa0-074e9ae2f2c1';  -- Irina Lashes and Nails Design
DELETE FROM overture_poi_type WHERE overture_id = '013e46e4-5f30-4d97-baa0-074e9ae2f2c1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('013e46e4-5f30-4d97-baa0-074e9ae2f2c1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '018ad772-a67d-49ba-87cc-2fa847d1448b';  -- Beauty Charm by Paty Nails
DELETE FROM overture_poi_type WHERE overture_id = '018ad772-a67d-49ba-87cc-2fa847d1448b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('018ad772-a67d-49ba-87cc-2fa847d1448b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '01afe2a7-22f5-48de-8758-34ef464e6793';  -- Marianna Nails & Estética
DELETE FROM overture_poi_type WHERE overture_id = '01afe2a7-22f5-48de-8758-34ef464e6793';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('01afe2a7-22f5-48de-8758-34ef464e6793', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '01eeb2a1-b73b-4dfe-8e7f-52c5026c0c54';  -- Olga Gomes Wild Nails
DELETE FROM overture_poi_type WHERE overture_id = '01eeb2a1-b73b-4dfe-8e7f-52c5026c0c54';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('01eeb2a1-b73b-4dfe-8e7f-52c5026c0c54', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '02528b5e-e563-4226-9ee8-de890cc24b04';  -- Núbia Nails
DELETE FROM overture_poi_type WHERE overture_id = '02528b5e-e563-4226-9ee8-de890cc24b04';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('02528b5e-e563-4226-9ee8-de890cc24b04', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '02605eb7-fa1a-4bef-89a8-7c2f23352ead';  -- Studio Mack Nails
DELETE FROM overture_poi_type WHERE overture_id = '02605eb7-fa1a-4bef-89a8-7c2f23352ead';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('02605eb7-fa1a-4bef-89a8-7c2f23352ead', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0268bca7-08a0-4fc6-8d41-ddb91d028c22';  -- Anny Nails Pf.
DELETE FROM overture_poi_type WHERE overture_id = '0268bca7-08a0-4fc6-8d41-ddb91d028c22';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0268bca7-08a0-4fc6-8d41-ddb91d028c22', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '031ee510-6a1c-4c55-ac86-b6602b366fea';  -- Joanareisnails
DELETE FROM overture_poi_type WHERE overture_id = '031ee510-6a1c-4c55-ac86-b6602b366fea';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('031ee510-6a1c-4c55-ac86-b6602b366fea', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '032169ab-ea5c-4d69-a9d2-e139b0b516c1';  -- Sweet Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '032169ab-ea5c-4d69-a9d2-e139b0b516c1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('032169ab-ea5c-4d69-a9d2-e139b0b516c1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '03a67e29-9c82-44c3-aaec-62637c550cd0';  -- Imsonia Music Nail Studio
DELETE FROM overture_poi_type WHERE overture_id = '03a67e29-9c82-44c3-aaec-62637c550cd0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('03a67e29-9c82-44c3-aaec-62637c550cd0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '048681e8-4a39-4920-94c5-8520addb71d3';  -- Indigo NailSalon by Cátia Jesus - Mealhada
DELETE FROM overture_poi_type WHERE overture_id = '048681e8-4a39-4920-94c5-8520addb71d3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('048681e8-4a39-4920-94c5-8520addb71d3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '04b2e508-2b1d-4abd-8de0-3c4f0ca0c19e';  -- Fashion nails
DELETE FROM overture_poi_type WHERE overture_id = '04b2e508-2b1d-4abd-8de0-3c4f0ca0c19e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('04b2e508-2b1d-4abd-8de0-3c4f0ca0c19e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '04c5cec4-c476-43c9-9a42-82da48913b4d';  -- Nail Salon
DELETE FROM overture_poi_type WHERE overture_id = '04c5cec4-c476-43c9-9a42-82da48913b4d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('04c5cec4-c476-43c9-9a42-82da48913b4d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '04e97e57-d522-4c61-9b31-ff74e54743d4';  -- Lorena Silva Nails Designer
DELETE FROM overture_poi_type WHERE overture_id = '04e97e57-d522-4c61-9b31-ff74e54743d4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('04e97e57-d522-4c61-9b31-ff74e54743d4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '058bdffa-743d-4a68-a6c2-5ebafd937d62';  -- SC Nails
DELETE FROM overture_poi_type WHERE overture_id = '058bdffa-743d-4a68-a6c2-5ebafd937d62';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('058bdffa-743d-4a68-a6c2-5ebafd937d62', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '05fff257-2c1f-41db-9513-9eefb66731e5';  -- Beauty Stetik and Nails
DELETE FROM overture_poi_type WHERE overture_id = '05fff257-2c1f-41db-9513-9eefb66731e5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('05fff257-2c1f-41db-9513-9eefb66731e5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0640444a-a3ea-407f-9a2f-e10b57b22279';  -- SK Nails Montijo
DELETE FROM overture_poi_type WHERE overture_id = '0640444a-a3ea-407f-9a2f-e10b57b22279';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0640444a-a3ea-407f-9a2f-e10b57b22279', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '068f51d3-ca65-4596-8bbc-eae187bf9b45';  -- Carpe Diem nails&beauty
DELETE FROM overture_poi_type WHERE overture_id = '068f51d3-ca65-4596-8bbc-eae187bf9b45';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('068f51d3-ca65-4596-8bbc-eae187bf9b45', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '069ddc91-95b9-4611-967f-401e4853bac2';  -- Mynailsbyliz
DELETE FROM overture_poi_type WHERE overture_id = '069ddc91-95b9-4611-967f-401e4853bac2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('069ddc91-95b9-4611-967f-401e4853bac2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0711f6b1-1c96-4c14-ad77-0d15ba268d88';  -- Mimy Nails Design
DELETE FROM overture_poi_type WHERE overture_id = '0711f6b1-1c96-4c14-ad77-0d15ba268d88';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0711f6b1-1c96-4c14-ad77-0d15ba268d88', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0734bca2-13e7-425b-924f-a3218c5c91ff';  -- Carla Rosinha - Unhas
DELETE FROM overture_poi_type WHERE overture_id = '0734bca2-13e7-425b-924f-a3218c5c91ff';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0734bca2-13e7-425b-924f-a3218c5c91ff', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '07482718-f529-42d0-b35f-7b05abc6ca69';  -- Paty Nails Estética Atelier
DELETE FROM overture_poi_type WHERE overture_id = '07482718-f529-42d0-b35f-7b05abc6ca69';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('07482718-f529-42d0-b35f-7b05abc6ca69', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '07641eaf-0ca2-44a1-8fb9-9e404d70d49c';  -- Anita Florczak Nails Academy & Beauty Care
DELETE FROM overture_poi_type WHERE overture_id = '07641eaf-0ca2-44a1-8fb9-9e404d70d49c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('07641eaf-0ca2-44a1-8fb9-9e404d70d49c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0796df03-e669-40bd-a790-ebf871412ab8';  -- Nail Art
DELETE FROM overture_poi_type WHERE overture_id = '0796df03-e669-40bd-a790-ebf871412ab8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0796df03-e669-40bd-a790-ebf871412ab8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '07c62a69-99a5-4438-8420-f7776885f30d';  -- Cátia Alves Atelier das Unhas
DELETE FROM overture_poi_type WHERE overture_id = '07c62a69-99a5-4438-8420-f7776885f30d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('07c62a69-99a5-4438-8420-f7776885f30d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '08822437-3bcd-4100-92e5-2c660828735c';  -- Kik Nails
DELETE FROM overture_poi_type WHERE overture_id = '08822437-3bcd-4100-92e5-2c660828735c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('08822437-3bcd-4100-92e5-2c660828735c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '08e87e03-624e-4820-bc2a-1267aa056809';  -- Ateliê SolNails
DELETE FROM overture_poi_type WHERE overture_id = '08e87e03-624e-4820-bc2a-1267aa056809';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('08e87e03-624e-4820-bc2a-1267aa056809', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '093630a9-e1a0-40cf-b6c5-d4415f0f226c';  -- Nails Beauty C&A
DELETE FROM overture_poi_type WHERE overture_id = '093630a9-e1a0-40cf-b6c5-d4415f0f226c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('093630a9-e1a0-40cf-b6c5-d4415f0f226c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0a0660d4-1534-435d-a002-35283011babe';  -- Sara Sousa - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '0a0660d4-1534-435d-a002-35283011babe';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0a0660d4-1534-435d-a002-35283011babe', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0a2cd6a5-1c70-4a34-b270-eddda490a73a';  -- Fashion Nails
DELETE FROM overture_poi_type WHERE overture_id = '0a2cd6a5-1c70-4a34-b270-eddda490a73a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0a2cd6a5-1c70-4a34-b270-eddda490a73a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0a52f37a-bc35-4ca3-bb5e-fbf773c64dfc';  -- Katita Nails Estúdio de unhas
DELETE FROM overture_poi_type WHERE overture_id = '0a52f37a-bc35-4ca3-bb5e-fbf773c64dfc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0a52f37a-bc35-4ca3-bb5e-fbf773c64dfc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0a6242d4-43f1-4991-8ebf-8beef239d453';  -- Gabriela Cravo & Canela Nail Art
DELETE FROM overture_poi_type WHERE overture_id = '0a6242d4-43f1-4991-8ebf-8beef239d453';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0a6242d4-43f1-4991-8ebf-8beef239d453', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0a93d9d3-dbab-4bc5-b6e1-659b2da34cc4';  -- Nails by Larysa
DELETE FROM overture_poi_type WHERE overture_id = '0a93d9d3-dbab-4bc5-b6e1-659b2da34cc4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0a93d9d3-dbab-4bc5-b6e1-659b2da34cc4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0ac9196c-9010-4ac0-b52e-a1e749e8a39f';  -- My New nails
DELETE FROM overture_poi_type WHERE overture_id = '0ac9196c-9010-4ac0-b52e-a1e749e8a39f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0ac9196c-9010-4ac0-b52e-a1e749e8a39f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0adf9666-5eb3-4b2b-b798-12a2e47575a2';  -- Bionails Studio
DELETE FROM overture_poi_type WHERE overture_id = '0adf9666-5eb3-4b2b-b798-12a2e47575a2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0adf9666-5eb3-4b2b-b798-12a2e47575a2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0b446d06-9145-44e0-90b9-6b3e454c0d6e';  -- Maria Zabulica Nails and Lashes Studio
DELETE FROM overture_poi_type WHERE overture_id = '0b446d06-9145-44e0-90b9-6b3e454c0d6e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0b446d06-9145-44e0-90b9-6b3e454c0d6e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0b85bceb-4185-479c-8e98-9485c235705f';  -- Nb Nails
DELETE FROM overture_poi_type WHERE overture_id = '0b85bceb-4185-479c-8e98-9485c235705f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0b85bceb-4185-479c-8e98-9485c235705f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0c349f62-4b21-41ba-8cd8-7bf32f4897e5';  -- Filipafarianaildesigner
DELETE FROM overture_poi_type WHERE overture_id = '0c349f62-4b21-41ba-8cd8-7bf32f4897e5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0c349f62-4b21-41ba-8cd8-7bf32f4897e5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0c7a1969-3da3-4ac9-ad09-720936d7d1bf';  -- Carina Sofia - Nail Stylist
DELETE FROM overture_poi_type WHERE overture_id = '0c7a1969-3da3-4ac9-ad09-720936d7d1bf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0c7a1969-3da3-4ac9-ad09-720936d7d1bf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0cc7da96-baa2-4cf6-9ae1-bf84364ff841';  -- Cbeauty nails
DELETE FROM overture_poi_type WHERE overture_id = '0cc7da96-baa2-4cf6-9ae1-bf84364ff841';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0cc7da96-baa2-4cf6-9ae1-bf84364ff841', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0d239437-1382-4d88-8bf4-4fac55ca5274';  -- Sara Figueiredo Nail Studio
DELETE FROM overture_poi_type WHERE overture_id = '0d239437-1382-4d88-8bf4-4fac55ca5274';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0d239437-1382-4d88-8bf4-4fac55ca5274', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0d3a6607-11c1-4612-9f4b-f65ec73b1bf3';  -- Nazaré Nails
DELETE FROM overture_poi_type WHERE overture_id = '0d3a6607-11c1-4612-9f4b-f65ec73b1bf3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0d3a6607-11c1-4612-9f4b-f65ec73b1bf3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0d3bef35-63dd-4ebc-a9cf-97a224a4a207';  -- MUSA Nail Design
DELETE FROM overture_poi_type WHERE overture_id = '0d3bef35-63dd-4ebc-a9cf-97a224a4a207';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0d3bef35-63dd-4ebc-a9cf-97a224a4a207', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0db6aa93-ba92-4241-b293-69d332324189';  -- Nails It
DELETE FROM overture_poi_type WHERE overture_id = '0db6aa93-ba92-4241-b293-69d332324189';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0db6aa93-ba92-4241-b293-69d332324189', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0dc360ab-cffa-4838-aa3f-d72b8b074432';  -- Nádia_Nails
DELETE FROM overture_poi_type WHERE overture_id = '0dc360ab-cffa-4838-aa3f-d72b8b074432';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0dc360ab-cffa-4838-aa3f-d72b8b074432', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0dfb3a45-6bf7-429e-aab5-ed5f8fdff3fd';  -- Nails e estética C&M
DELETE FROM overture_poi_type WHERE overture_id = '0dfb3a45-6bf7-429e-aab5-ed5f8fdff3fd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0dfb3a45-6bf7-429e-aab5-ed5f8fdff3fd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0e3e6a64-7464-4ca5-9d7c-0b29e38ce7b2';  -- Spirit nails
DELETE FROM overture_poi_type WHERE overture_id = '0e3e6a64-7464-4ca5-9d7c-0b29e38ce7b2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0e3e6a64-7464-4ca5-9d7c-0b29e38ce7b2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0e4520c1-3e5a-4207-bb72-b1d7be542387';  -- Retoque Mágico - Cabelo, Unhas & Makeup
DELETE FROM overture_poi_type WHERE overture_id = '0e4520c1-3e5a-4207-bb72-b1d7be542387';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0e4520c1-3e5a-4207-bb72-b1d7be542387', 'nail_salon', 0), ('0e4520c1-3e5a-4207-bb72-b1d7be542387', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0e591a1f-0777-4bcc-88a5-a583f8e57e6d';  -- Pink Nails Studio
DELETE FROM overture_poi_type WHERE overture_id = '0e591a1f-0777-4bcc-88a5-a583f8e57e6d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0e591a1f-0777-4bcc-88a5-a583f8e57e6d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0e5b832b-6f09-42aa-924a-3c34f50ddd01';  -- Sara Freitas Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '0e5b832b-6f09-42aa-924a-3c34f50ddd01';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0e5b832b-6f09-42aa-924a-3c34f50ddd01', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0e8fc8d5-eb31-4412-991c-cff7ded28daf';  -- Sílvia Nails
DELETE FROM overture_poi_type WHERE overture_id = '0e8fc8d5-eb31-4412-991c-cff7ded28daf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0e8fc8d5-eb31-4412-991c-cff7ded28daf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0f038312-194d-41ef-b31a-6ef91e7feaa7';  -- Patrícia Isabel Nails
DELETE FROM overture_poi_type WHERE overture_id = '0f038312-194d-41ef-b31a-6ef91e7feaa7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0f038312-194d-41ef-b31a-6ef91e7feaa7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0f43c396-7d60-4bc0-b13b-4e52e34c9126';  -- Charme Nails
DELETE FROM overture_poi_type WHERE overture_id = '0f43c396-7d60-4bc0-b13b-4e52e34c9126';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0f43c396-7d60-4bc0-b13b-4e52e34c9126', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0f5a83ee-89a7-47a2-8a96-7ae4b567d912';  -- Eliane Lima Nails Designer
DELETE FROM overture_poi_type WHERE overture_id = '0f5a83ee-89a7-47a2-8a96-7ae4b567d912';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0f5a83ee-89a7-47a2-8a96-7ae4b567d912', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '0fdab425-6e00-415c-98c2-99207620970a';  -- Lovely Nails by JoanaC
DELETE FROM overture_poi_type WHERE overture_id = '0fdab425-6e00-415c-98c2-99207620970a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('0fdab425-6e00-415c-98c2-99207620970a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '10154d4f-54f6-4182-a9f9-451c65dfbbb6';  -- Marta Pinheiro - Estilismo de Unhas
DELETE FROM overture_poi_type WHERE overture_id = '10154d4f-54f6-4182-a9f9-451c65dfbbb6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('10154d4f-54f6-4182-a9f9-451c65dfbbb6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '102c0032-fba8-41fa-9453-1f51c4e45363';  -- Andreia Sousa Nailstudio
DELETE FROM overture_poi_type WHERE overture_id = '102c0032-fba8-41fa-9453-1f51c4e45363';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('102c0032-fba8-41fa-9453-1f51c4e45363', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '10773259-89ea-4f0a-bc8e-004675211132';  -- ML Nails
DELETE FROM overture_poi_type WHERE overture_id = '10773259-89ea-4f0a-bc8e-004675211132';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('10773259-89ea-4f0a-bc8e-004675211132', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '10854597-f645-4cdb-8b2d-7e099784ee90';  -- Chica Nail & Makeup Artist
DELETE FROM overture_poi_type WHERE overture_id = '10854597-f645-4cdb-8b2d-7e099784ee90';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('10854597-f645-4cdb-8b2d-7e099784ee90', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '10cc3841-eafb-4f99-91ca-2eddab4c1684';  -- Nails4love
DELETE FROM overture_poi_type WHERE overture_id = '10cc3841-eafb-4f99-91ca-2eddab4c1684';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('10cc3841-eafb-4f99-91ca-2eddab4c1684', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '11308b2f-dc28-4f82-8b90-983c892afa24';  -- Nails & Beauty by Nádia P.
DELETE FROM overture_poi_type WHERE overture_id = '11308b2f-dc28-4f82-8b90-983c892afa24';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('11308b2f-dc28-4f82-8b90-983c892afa24', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '114537b3-826c-440f-bb24-ee69bb68ccab';  -- Liliana Carvalho Nails
DELETE FROM overture_poi_type WHERE overture_id = '114537b3-826c-440f-bb24-ee69bb68ccab';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('114537b3-826c-440f-bb24-ee69bb68ccab', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '116c06f3-9e32-4376-bf0d-ba51daed8a5e';  -- Clautan TaniaNail's
DELETE FROM overture_poi_type WHERE overture_id = '116c06f3-9e32-4376-bf0d-ba51daed8a5e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('116c06f3-9e32-4376-bf0d-ba51daed8a5e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1172aa2d-45b8-4d44-8fe1-2889eec45c04';  -- Nails Design
DELETE FROM overture_poi_type WHERE overture_id = '1172aa2d-45b8-4d44-8fe1-2889eec45c04';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1172aa2d-45b8-4d44-8fe1-2889eec45c04', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '11b70800-0eca-4516-b7bd-1e6b39cfe55c';  -- Dream nails & beauty
DELETE FROM overture_poi_type WHERE overture_id = '11b70800-0eca-4516-b7bd-1e6b39cfe55c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('11b70800-0eca-4516-b7bd-1e6b39cfe55c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '12fcbcba-a194-4933-a2e2-5e51393e5e49';  -- Nails by M
DELETE FROM overture_poi_type WHERE overture_id = '12fcbcba-a194-4933-a2e2-5e51393e5e49';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('12fcbcba-a194-4933-a2e2-5e51393e5e49', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '13018a8e-5172-4273-977b-7f9e44b66c61';  -- Nails by Tânia Sardo
DELETE FROM overture_poi_type WHERE overture_id = '13018a8e-5172-4273-977b-7f9e44b66c61';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('13018a8e-5172-4273-977b-7f9e44b66c61', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '133e5c4c-62c5-4527-94a4-d8353f5b4fcf';  -- Arks nailss
DELETE FROM overture_poi_type WHERE overture_id = '133e5c4c-62c5-4527-94a4-d8353f5b4fcf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('133e5c4c-62c5-4527-94a4-d8353f5b4fcf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '136653e8-65e7-4717-a312-fe17a5a43387';  -- Terezinha Nails
DELETE FROM overture_poi_type WHERE overture_id = '136653e8-65e7-4717-a312-fe17a5a43387';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('136653e8-65e7-4717-a312-fe17a5a43387', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '138134d2-6c36-4018-8181-99840a58ef60';  -- Studio NAILS & Body
DELETE FROM overture_poi_type WHERE overture_id = '138134d2-6c36-4018-8181-99840a58ef60';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('138134d2-6c36-4018-8181-99840a58ef60', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '138c6703-55d9-48c5-9e62-e0ecb62f08e2';  -- Beth & Nails by Elizabeth Dias
DELETE FROM overture_poi_type WHERE overture_id = '138c6703-55d9-48c5-9e62-e0ecb62f08e2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('138c6703-55d9-48c5-9e62-e0ecb62f08e2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '13a3a271-af3b-42a6-ace0-85c5105fe6bd';  -- Sofia Franco Nails Stylist - Viana do Castelo
DELETE FROM overture_poi_type WHERE overture_id = '13a3a271-af3b-42a6-ace0-85c5105fe6bd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('13a3a271-af3b-42a6-ace0-85c5105fe6bd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '13ac4c45-fda6-4d6d-8d0d-3198c7f7d933';  -- Dinails Estetica e Unhas - Sobreda
DELETE FROM overture_poi_type WHERE overture_id = '13ac4c45-fda6-4d6d-8d0d-3198c7f7d933';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('13ac4c45-fda6-4d6d-8d0d-3198c7f7d933', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '13cc7c81-a18b-4d7d-998e-0f815c5c5960';  -- Jazzy Nails
DELETE FROM overture_poi_type WHERE overture_id = '13cc7c81-a18b-4d7d-998e-0f815c5c5960';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('13cc7c81-a18b-4d7d-998e-0f815c5c5960', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '13eb0da8-bf93-4e7b-8f4b-3bde87308f7c';  -- Nail's Talk
DELETE FROM overture_poi_type WHERE overture_id = '13eb0da8-bf93-4e7b-8f4b-3bde87308f7c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('13eb0da8-bf93-4e7b-8f4b-3bde87308f7c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '14255d6f-10d8-4af4-ab97-86cf46066bc7';  -- Daniela Andrade NailsDesigner
DELETE FROM overture_poi_type WHERE overture_id = '14255d6f-10d8-4af4-ab97-86cf46066bc7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('14255d6f-10d8-4af4-ab97-86cf46066bc7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1433adba-a5ef-4a87-b655-9a412e0ccb70';  -- Prive Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '1433adba-a5ef-4a87-b655-9a412e0ccb70';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1433adba-a5ef-4a87-b655-9a412e0ccb70', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '143b8086-b74e-4398-b2b8-f47974c65006';  -- Essência Pura - Unhas de Gel & Art Nail
DELETE FROM overture_poi_type WHERE overture_id = '143b8086-b74e-4398-b2b8-f47974c65006';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('143b8086-b74e-4398-b2b8-f47974c65006', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '146a3076-10af-4a19-ad19-f5656fcec33f';  -- Nádia Nails
DELETE FROM overture_poi_type WHERE overture_id = '146a3076-10af-4a19-ad19-f5656fcec33f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('146a3076-10af-4a19-ad19-f5656fcec33f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '14b45f27-9c26-4d70-9392-f7d6321e1737';  -- RitaMatos Nail's&Beauty
DELETE FROM overture_poi_type WHERE overture_id = '14b45f27-9c26-4d70-9392-f7d6321e1737';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('14b45f27-9c26-4d70-9392-f7d6321e1737', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '14c2302c-a551-4a0c-a714-e53061bcece9';  -- Fashion Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '14c2302c-a551-4a0c-a714-e53061bcece9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('14c2302c-a551-4a0c-a714-e53061bcece9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '15507049-22e4-4fbb-a541-4f18d5c843ac';  -- Mercado Das Unhas
DELETE FROM overture_poi_type WHERE overture_id = '15507049-22e4-4fbb-a541-4f18d5c843ac';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('15507049-22e4-4fbb-a541-4f18d5c843ac', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1566e91b-99a5-4b1e-97e0-3b1d70df60b9';  -- Claudia Rodrigues Nails
DELETE FROM overture_poi_type WHERE overture_id = '1566e91b-99a5-4b1e-97e0-3b1d70df60b9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1566e91b-99a5-4b1e-97e0-3b1d70df60b9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '15e74233-0a2b-499f-b30d-b43e2d1a4ac1';  -- LoveNails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '15e74233-0a2b-499f-b30d-b43e2d1a4ac1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('15e74233-0a2b-499f-b30d-b43e2d1a4ac1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '15eebb44-4ba8-4ab4-8d11-06d81334ea7d';  -- Thalynails
DELETE FROM overture_poi_type WHERE overture_id = '15eebb44-4ba8-4ab4-8d11-06d81334ea7d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('15eebb44-4ba8-4ab4-8d11-06d81334ea7d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1604f96d-5baf-4ee0-8b3d-70a31fe5e02b';  -- Silvia Favita Stylish Nail and Spa
DELETE FROM overture_poi_type WHERE overture_id = '1604f96d-5baf-4ee0-8b3d-70a31fe5e02b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1604f96d-5baf-4ee0-8b3d-70a31fe5e02b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '16f44035-d8ac-4e63-8683-2c0dc410525f';  -- Gi Nails & Aesthetics
DELETE FROM overture_poi_type WHERE overture_id = '16f44035-d8ac-4e63-8683-2c0dc410525f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('16f44035-d8ac-4e63-8683-2c0dc410525f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '17bfbe0f-0567-4d84-909c-97922a5c287c';  -- Studio nails & body by Gi
DELETE FROM overture_poi_type WHERE overture_id = '17bfbe0f-0567-4d84-909c-97922a5c287c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('17bfbe0f-0567-4d84-909c-97922a5c287c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '18435590-a6a8-4f2f-8750-864bf317daa2';  -- Cátia Santos Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '18435590-a6a8-4f2f-8750-864bf317daa2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('18435590-a6a8-4f2f-8750-864bf317daa2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '184a2fdb-b813-4963-9c79-f3eb2bbdacd0';  -- Dúnia Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '184a2fdb-b813-4963-9c79-f3eb2bbdacd0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('184a2fdb-b813-4963-9c79-f3eb2bbdacd0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '184b2c3a-7438-49c5-9cec-15a769c17f5a';  -- GaneshaNails CarinaCosta
DELETE FROM overture_poi_type WHERE overture_id = '184b2c3a-7438-49c5-9cec-15a769c17f5a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('184b2c3a-7438-49c5-9cec-15a769c17f5a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '18758d8f-0f8f-461e-98b7-90b612345cfe';  -- Liliana Dourado - NailStylist
DELETE FROM overture_poi_type WHERE overture_id = '18758d8f-0f8f-461e-98b7-90b612345cfe';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('18758d8f-0f8f-461e-98b7-90b612345cfe', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '18876356-ad77-489c-a2ca-24194f4a26e9';  -- Princesse Nails
DELETE FROM overture_poi_type WHERE overture_id = '18876356-ad77-489c-a2ca-24194f4a26e9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('18876356-ad77-489c-a2ca-24194f4a26e9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '18bb80af-4268-4b7c-8588-dd0ce0235f0b';  -- C.G Art Nails
DELETE FROM overture_poi_type WHERE overture_id = '18bb80af-4268-4b7c-8588-dd0ce0235f0b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('18bb80af-4268-4b7c-8588-dd0ce0235f0b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '193606b6-6e42-48e1-bcac-1c6b718fbc93';  -- Daniela Vieira Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '193606b6-6e42-48e1-bcac-1c6b718fbc93';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('193606b6-6e42-48e1-bcac-1c6b718fbc93', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1a4ed342-6f83-4f4e-9a10-4fde1934b665';  -- Estrela Nails
DELETE FROM overture_poi_type WHERE overture_id = '1a4ed342-6f83-4f4e-9a10-4fde1934b665';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1a4ed342-6f83-4f4e-9a10-4fde1934b665', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '1a6f7a00-fc20-45cb-b4b3-d67d6d42ef04';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1a6f7a00-fc20-45cb-b4b3-d67d6d42ef04', 'hairdresser', 0), ('1a6f7a00-fc20-45cb-b4b3-d67d6d42ef04', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1aa42ae3-9110-497c-8751-85345a68b346';  -- Spa do Pé & Spa da Unha
DELETE FROM overture_poi_type WHERE overture_id = '1aa42ae3-9110-497c-8751-85345a68b346';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1aa42ae3-9110-497c-8751-85345a68b346', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1ae53340-2dfc-4a0b-bb00-64d64da93b9c';  -- Estética da Villa Nails and Beauty - Feijó
DELETE FROM overture_poi_type WHERE overture_id = '1ae53340-2dfc-4a0b-bb00-64d64da93b9c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1ae53340-2dfc-4a0b-bb00-64d64da93b9c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1b02c308-8510-4af3-9910-3235a073e456';  -- TC Nails
DELETE FROM overture_poi_type WHERE overture_id = '1b02c308-8510-4af3-9910-3235a073e456';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1b02c308-8510-4af3-9910-3235a073e456', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1b60a2de-1d50-4621-b4fb-9743f34e7938';  -- Ylda Nails
DELETE FROM overture_poi_type WHERE overture_id = '1b60a2de-1d50-4621-b4fb-9743f34e7938';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1b60a2de-1d50-4621-b4fb-9743f34e7938', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1b91f4dd-daf3-4148-b614-f82b30e13077';  -- HN NAILS
DELETE FROM overture_poi_type WHERE overture_id = '1b91f4dd-daf3-4148-b614-f82b30e13077';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1b91f4dd-daf3-4148-b614-f82b30e13077', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1bde9563-95ea-4197-b69b-549055968cd1';  -- AnaNails - Ateliê de Beleza
DELETE FROM overture_poi_type WHERE overture_id = '1bde9563-95ea-4197-b69b-549055968cd1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1bde9563-95ea-4197-b69b-549055968cd1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1bfba746-f1b4-4269-a308-a03a7a53f0e6';  -- Nails 4 Us
DELETE FROM overture_poi_type WHERE overture_id = '1bfba746-f1b4-4269-a308-a03a7a53f0e6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1bfba746-f1b4-4269-a308-a03a7a53f0e6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1c71e487-713d-4edc-9a6c-e44a0008ae54';  -- Isa Nails Art
DELETE FROM overture_poi_type WHERE overture_id = '1c71e487-713d-4edc-9a6c-e44a0008ae54';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1c71e487-713d-4edc-9a6c-e44a0008ae54', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1c7f8b91-7ed2-4dc1-879d-9c004176a0d3';  -- Vilanails
DELETE FROM overture_poi_type WHERE overture_id = '1c7f8b91-7ed2-4dc1-879d-9c004176a0d3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1c7f8b91-7ed2-4dc1-879d-9c004176a0d3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1d5564c8-8a32-4eeb-b14a-14eb9eaef4f1';  -- RapidNails By Carina Fernandes
DELETE FROM overture_poi_type WHERE overture_id = '1d5564c8-8a32-4eeb-b14a-14eb9eaef4f1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1d5564c8-8a32-4eeb-b14a-14eb9eaef4f1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1d563765-0d3b-40c7-891f-9ef0dcf9edd9';  -- Unhas de Gel - Alfena
DELETE FROM overture_poi_type WHERE overture_id = '1d563765-0d3b-40c7-891f-9ef0dcf9edd9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1d563765-0d3b-40c7-891f-9ef0dcf9edd9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1d5a7477-bc82-43a8-a1d7-20ea3c65edd3';  -- Akyad Nails
DELETE FROM overture_poi_type WHERE overture_id = '1d5a7477-bc82-43a8-a1d7-20ea3c65edd3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1d5a7477-bc82-43a8-a1d7-20ea3c65edd3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1db9b6db-62bf-4b75-b4d5-53c74fc697ab';  -- Carolnails
DELETE FROM overture_poi_type WHERE overture_id = '1db9b6db-62bf-4b75-b4d5-53c74fc697ab';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1db9b6db-62bf-4b75-b4d5-53c74fc697ab', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '1e3c5608-8ef5-477f-9128-68928ff8470b';  -- D'Nails
DELETE FROM overture_poi_type WHERE overture_id = '1e3c5608-8ef5-477f-9128-68928ff8470b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('1e3c5608-8ef5-477f-9128-68928ff8470b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '20406609-0c97-43f8-b93b-03c445ab1a6f';  -- Tamara's Liberty Nails
DELETE FROM overture_poi_type WHERE overture_id = '20406609-0c97-43f8-b93b-03c445ab1a6f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('20406609-0c97-43f8-b93b-03c445ab1a6f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '20897658-cac9-46d1-94df-7300e7d0a176';  -- Patrícia Esteves - Studio Nails
DELETE FROM overture_poi_type WHERE overture_id = '20897658-cac9-46d1-94df-7300e7d0a176';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('20897658-cac9-46d1-94df-7300e7d0a176', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '20d20c31-deaa-40d8-b279-2b4b7295aefa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('20d20c31-deaa-40d8-b279-2b4b7295aefa', 'hairdresser', 0), ('20d20c31-deaa-40d8-b279-2b4b7295aefa', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '20e359a9-7612-44b2-ad19-5f37e6f0cc2d';  -- João Santos_Artist Nail's
DELETE FROM overture_poi_type WHERE overture_id = '20e359a9-7612-44b2-ad19-5f37e6f0cc2d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('20e359a9-7612-44b2-ad19-5f37e6f0cc2d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2124c1d8-54e3-42e0-9361-721e5920a8ee';  -- Regina Ferreira- Nail Stylist
DELETE FROM overture_poi_type WHERE overture_id = '2124c1d8-54e3-42e0-9361-721e5920a8ee';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2124c1d8-54e3-42e0-9361-721e5920a8ee', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '212c9437-0b72-4444-abe7-9ce2ad07113c';  -- Unhas Gatinho
DELETE FROM overture_poi_type WHERE overture_id = '212c9437-0b72-4444-abe7-9ce2ad07113c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('212c9437-0b72-4444-abe7-9ce2ad07113c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2188a50e-79c2-4814-999f-e5c739aec9b7';  -- Silk Centro de Estetica e Unhas de Gel
DELETE FROM overture_poi_type WHERE overture_id = '2188a50e-79c2-4814-999f-e5c739aec9b7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2188a50e-79c2-4814-999f-e5c739aec9b7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '21bc9468-b049-4827-8365-c7f5e2a77833';  -- Nail & Art Ana
DELETE FROM overture_poi_type WHERE overture_id = '21bc9468-b049-4827-8365-c7f5e2a77833';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('21bc9468-b049-4827-8365-c7f5e2a77833', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '21ca599f-793b-47dd-9c72-d44aa75b0f31';  -- Sara nails de luxo
DELETE FROM overture_poi_type WHERE overture_id = '21ca599f-793b-47dd-9c72-d44aa75b0f31';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('21ca599f-793b-47dd-9c72-d44aa75b0f31', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '21ee2a2e-95eb-4930-8923-d2fd28a36f4e';  -- Susana Reis Nail designer
DELETE FROM overture_poi_type WHERE overture_id = '21ee2a2e-95eb-4930-8923-d2fd28a36f4e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('21ee2a2e-95eb-4930-8923-d2fd28a36f4e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '225b9da5-0126-4d42-8e75-622bd521aacd';  -- Diva Nails by Cindy
DELETE FROM overture_poi_type WHERE overture_id = '225b9da5-0126-4d42-8e75-622bd521aacd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('225b9da5-0126-4d42-8e75-622bd521aacd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '22a2dc1e-3e48-4b3d-bf9d-f3d8b7c076db';  -- Tatiana Nails
DELETE FROM overture_poi_type WHERE overture_id = '22a2dc1e-3e48-4b3d-bf9d-f3d8b7c076db';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('22a2dc1e-3e48-4b3d-bf9d-f3d8b7c076db', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '22c16fba-663c-40db-87b0-476e70c397f2';  -- MTS Nails
DELETE FROM overture_poi_type WHERE overture_id = '22c16fba-663c-40db-87b0-476e70c397f2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('22c16fba-663c-40db-87b0-476e70c397f2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '23863d3f-e793-4f39-9d50-5ea8916e7771';  -- Glamour Nails- Patrícia Neves
DELETE FROM overture_poi_type WHERE overture_id = '23863d3f-e793-4f39-9d50-5ea8916e7771';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('23863d3f-e793-4f39-9d50-5ea8916e7771', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '23886d36-d25b-4c2b-b45a-28af6fb7cd75';  -- Unhas de Gel centro comercial D'Amora
DELETE FROM overture_poi_type WHERE overture_id = '23886d36-d25b-4c2b-b45a-28af6fb7cd75';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('23886d36-d25b-4c2b-b45a-28af6fb7cd75', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '23a71b62-f862-4a7f-9bfb-c6e877535df4';  -- Star Nails & Hair
DELETE FROM overture_poi_type WHERE overture_id = '23a71b62-f862-4a7f-9bfb-c6e877535df4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('23a71b62-f862-4a7f-9bfb-c6e877535df4', 'nail_salon', 0), ('23a71b62-f862-4a7f-9bfb-c6e877535df4', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '23cf55bc-0db9-45c6-aeb0-9acd654777ea';  -- LiliNails
DELETE FROM overture_poi_type WHERE overture_id = '23cf55bc-0db9-45c6-aeb0-9acd654777ea';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('23cf55bc-0db9-45c6-aeb0-9acd654777ea', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '23e03414-dae3-4da1-af45-02b869499448';  -- Cheias de charme lianails
DELETE FROM overture_poi_type WHERE overture_id = '23e03414-dae3-4da1-af45-02b869499448';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('23e03414-dae3-4da1-af45-02b869499448', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2449e0dc-cfdc-43b6-afaf-24d06f6300f7';  -- Ritual Nails
DELETE FROM overture_poi_type WHERE overture_id = '2449e0dc-cfdc-43b6-afaf-24d06f6300f7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2449e0dc-cfdc-43b6-afaf-24d06f6300f7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2459ca4d-c05c-4f2a-97aa-e91db4c2f375';  -- Unhas de Gel Marisa Fernandes
DELETE FROM overture_poi_type WHERE overture_id = '2459ca4d-c05c-4f2a-97aa-e91db4c2f375';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2459ca4d-c05c-4f2a-97aa-e91db4c2f375', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2464f059-faee-4797-bc20-96a2e232a1be';  -- Moon's NailBar
DELETE FROM overture_poi_type WHERE overture_id = '2464f059-faee-4797-bc20-96a2e232a1be';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2464f059-faee-4797-bc20-96a2e232a1be', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2466966c-585f-4445-a226-a5b27cddf5ee';  -- Vera Vitorino unhas e estética
DELETE FROM overture_poi_type WHERE overture_id = '2466966c-585f-4445-a226-a5b27cddf5ee';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2466966c-585f-4445-a226-a5b27cddf5ee', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '251bbc14-ba5a-4a98-933a-ca396e569b96';  -- Miss Nails
DELETE FROM overture_poi_type WHERE overture_id = '251bbc14-ba5a-4a98-933a-ca396e569b96';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('251bbc14-ba5a-4a98-933a-ca396e569b96', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '252b4d98-ac3a-422e-aabf-ef2253a1627f';  -- Anne Nails
DELETE FROM overture_poi_type WHERE overture_id = '252b4d98-ac3a-422e-aabf-ef2253a1627f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('252b4d98-ac3a-422e-aabf-ef2253a1627f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '25542684-39b7-4b4d-8efa-74765790cea0';  -- Adrinails
DELETE FROM overture_poi_type WHERE overture_id = '25542684-39b7-4b4d-8efa-74765790cea0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('25542684-39b7-4b4d-8efa-74765790cea0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2559a7b9-6895-4d41-bfee-52ae7b4474c2';  -- Nail It - Lisboa
DELETE FROM overture_poi_type WHERE overture_id = '2559a7b9-6895-4d41-bfee-52ae7b4474c2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2559a7b9-6895-4d41-bfee-52ae7b4474c2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2566907f-f036-4f8c-bf1b-6968b5cb2940';  -- MilNails Studio de Beleza
DELETE FROM overture_poi_type WHERE overture_id = '2566907f-f036-4f8c-bf1b-6968b5cb2940';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2566907f-f036-4f8c-bf1b-6968b5cb2940', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '25720bf7-0d83-49df-b6e4-5335fb91437d';  -- Thais Nails
DELETE FROM overture_poi_type WHERE overture_id = '25720bf7-0d83-49df-b6e4-5335fb91437d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('25720bf7-0d83-49df-b6e4-5335fb91437d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '25cdf41d-8e51-43c3-9c74-1bdccd75a429';  -- Filipa Cartem Unhas e Estética
DELETE FROM overture_poi_type WHERE overture_id = '25cdf41d-8e51-43c3-9c74-1bdccd75a429';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('25cdf41d-8e51-43c3-9c74-1bdccd75a429', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '25d4d270-83ca-4de3-8e7d-d63297e459ee';  -- Nails Office - by Rosana
DELETE FROM overture_poi_type WHERE overture_id = '25d4d270-83ca-4de3-8e7d-d63297e459ee';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('25d4d270-83ca-4de3-8e7d-d63297e459ee', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2669c98b-fa28-4231-a224-21fccfe6c98a';  -- Belezaville sobrancelha e unhas
DELETE FROM overture_poi_type WHERE overture_id = '2669c98b-fa28-4231-a224-21fccfe6c98a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2669c98b-fa28-4231-a224-21fccfe6c98a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '269b313a-269e-4f75-a92d-fc6ceada19aa';  -- Catia Nails
DELETE FROM overture_poi_type WHERE overture_id = '269b313a-269e-4f75-a92d-fc6ceada19aa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('269b313a-269e-4f75-a92d-fc6ceada19aa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '26d4ed5f-208d-4870-a31d-aacb4473d7ec';  -- Wiggle Nails
DELETE FROM overture_poi_type WHERE overture_id = '26d4ed5f-208d-4870-a31d-aacb4473d7ec';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('26d4ed5f-208d-4870-a31d-aacb4473d7ec', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '277f8653-ad7d-4abc-aee0-bd737a8635fa';  -- Filipa Salgado - Nails & Beauty Studio
DELETE FROM overture_poi_type WHERE overture_id = '277f8653-ad7d-4abc-aee0-bd737a8635fa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('277f8653-ad7d-4abc-aee0-bd737a8635fa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '27aa8e0c-94df-46f9-bf6e-58491a6ad705';  -- C&M nails
DELETE FROM overture_poi_type WHERE overture_id = '27aa8e0c-94df-46f9-bf6e-58491a6ad705';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('27aa8e0c-94df-46f9-bf6e-58491a6ad705', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '27f54cf6-625d-4e30-aa09-08967c78cb4b';  -- Sweet Nails by SN
DELETE FROM overture_poi_type WHERE overture_id = '27f54cf6-625d-4e30-aa09-08967c78cb4b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('27f54cf6-625d-4e30-aa09-08967c78cb4b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2878ec75-9720-48bf-bf8c-87bc11105f54';  -- Marina Antunes Unhas de Gel e Verniz de gel
DELETE FROM overture_poi_type WHERE overture_id = '2878ec75-9720-48bf-bf8c-87bc11105f54';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2878ec75-9720-48bf-bf8c-87bc11105f54', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '28a5a809-4a84-4a17-8d36-ee2d88b94b42';  -- S.Nails
DELETE FROM overture_poi_type WHERE overture_id = '28a5a809-4a84-4a17-8d36-ee2d88b94b42';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('28a5a809-4a84-4a17-8d36-ee2d88b94b42', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '291a1eed-f98c-400a-88b8-c05941a4c1da';  -- Gi Nails
DELETE FROM overture_poi_type WHERE overture_id = '291a1eed-f98c-400a-88b8-c05941a4c1da';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('291a1eed-f98c-400a-88b8-c05941a4c1da', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2938c4ea-c2fd-4beb-9f1c-ca42ab095693';  -- Vannails
DELETE FROM overture_poi_type WHERE overture_id = '2938c4ea-c2fd-4beb-9f1c-ca42ab095693';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2938c4ea-c2fd-4beb-9f1c-ca42ab095693', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '293c8ac5-6eae-48ee-8bb4-eb2c428c0376';  -- CrisNails
DELETE FROM overture_poi_type WHERE overture_id = '293c8ac5-6eae-48ee-8bb4-eb2c428c0376';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('293c8ac5-6eae-48ee-8bb4-eb2c428c0376', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '29d2a1fe-7e7e-4b44-90d3-f9be631b4530';  -- AB Nails de Andreia Baião
DELETE FROM overture_poi_type WHERE overture_id = '29d2a1fe-7e7e-4b44-90d3-f9be631b4530';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('29d2a1fe-7e7e-4b44-90d3-f9be631b4530', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2b456893-3829-4aaa-a974-0272473133e7';  -- Jessica Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '2b456893-3829-4aaa-a974-0272473133e7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2b456893-3829-4aaa-a974-0272473133e7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2b7429e6-593c-42e0-96d8-bb7e072f454f';  -- Wendys Esteticista Body And Nails
DELETE FROM overture_poi_type WHERE overture_id = '2b7429e6-593c-42e0-96d8-bb7e072f454f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2b7429e6-593c-42e0-96d8-bb7e072f454f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2b85d7eb-9448-4307-8024-aa303fe396ea';  -- NAILS by Joana Camacho
DELETE FROM overture_poi_type WHERE overture_id = '2b85d7eb-9448-4307-8024-aa303fe396ea';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2b85d7eb-9448-4307-8024-aa303fe396ea', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2bce2005-6dbc-41a3-8bf3-a3bf18dac060';  -- Nailcore
DELETE FROM overture_poi_type WHERE overture_id = '2bce2005-6dbc-41a3-8bf3-a3bf18dac060';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2bce2005-6dbc-41a3-8bf3-a3bf18dac060', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2c0a0e8b-054b-4165-a5b5-f4f96af4bdf6';  -- Mafalda Machado - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '2c0a0e8b-054b-4165-a5b5-f4f96af4bdf6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2c0a0e8b-054b-4165-a5b5-f4f96af4bdf6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2c44c855-698f-4260-829d-3f9f987649e8';  -- SoulNails Estetica
DELETE FROM overture_poi_type WHERE overture_id = '2c44c855-698f-4260-829d-3f9f987649e8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2c44c855-698f-4260-829d-3f9f987649e8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2c71f294-4717-4dd9-a15a-17cbe6055c28';  -- Indifferent Nails
DELETE FROM overture_poi_type WHERE overture_id = '2c71f294-4717-4dd9-a15a-17cbe6055c28';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2c71f294-4717-4dd9-a15a-17cbe6055c28', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '2ce2a107-ef56-4258-a305-d690915c5d66';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2ce2a107-ef56-4258-a305-d690915c5d66', 'hairdresser', 0), ('2ce2a107-ef56-4258-a305-d690915c5d66', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2ced9119-1b05-4dea-bea1-9d0e93c03cf3';  -- Marta Nails
DELETE FROM overture_poi_type WHERE overture_id = '2ced9119-1b05-4dea-bea1-9d0e93c03cf3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2ced9119-1b05-4dea-bea1-9d0e93c03cf3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2d4e19ff-f555-4e4d-963e-71620fc45ed0';  -- Cátia Sabine Beauty & Nail Art Studio
DELETE FROM overture_poi_type WHERE overture_id = '2d4e19ff-f555-4e4d-963e-71620fc45ed0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2d4e19ff-f555-4e4d-963e-71620fc45ed0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2dd475a4-dd4c-430a-8cfb-2facb89f83aa';  -- Bárbara Branco Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '2dd475a4-dd4c-430a-8cfb-2facb89f83aa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2dd475a4-dd4c-430a-8cfb-2facb89f83aa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2de1273e-77f7-4dcb-9231-b5d14ff4332c';  -- Steffi Hair Beauty & Nails
DELETE FROM overture_poi_type WHERE overture_id = '2de1273e-77f7-4dcb-9231-b5d14ff4332c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2de1273e-77f7-4dcb-9231-b5d14ff4332c', 'nail_salon', 0), ('2de1273e-77f7-4dcb-9231-b5d14ff4332c', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2e0220c7-ff91-46c5-aac0-8c5cd41c198f';  -- Unhas de gel Gaia
DELETE FROM overture_poi_type WHERE overture_id = '2e0220c7-ff91-46c5-aac0-8c5cd41c198f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2e0220c7-ff91-46c5-aac0-8c5cd41c198f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2e4e5922-a3df-42a8-a999-024f0a6b74d2';  -- Favelli Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '2e4e5922-a3df-42a8-a999-024f0a6b74d2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2e4e5922-a3df-42a8-a999-024f0a6b74d2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2e6e828f-9a19-47ef-89d8-3c7e70659550';  -- Espaço Gleice Milhoretto nails
DELETE FROM overture_poi_type WHERE overture_id = '2e6e828f-9a19-47ef-89d8-3c7e70659550';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2e6e828f-9a19-47ef-89d8-3c7e70659550', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2eb9fead-774c-4985-92cc-260434bb4a03';  -- Nail's by Sofia Ferreira
DELETE FROM overture_poi_type WHERE overture_id = '2eb9fead-774c-4985-92cc-260434bb4a03';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2eb9fead-774c-4985-92cc-260434bb4a03', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2ee7be4e-0806-4fa4-b3f3-178183752f67';  -- Kenia nails
DELETE FROM overture_poi_type WHERE overture_id = '2ee7be4e-0806-4fa4-b3f3-178183752f67';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2ee7be4e-0806-4fa4-b3f3-178183752f67', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2f0cab01-0aa9-4c8e-aebd-d63ed35bf6ff';  -- Cláudia Nails
DELETE FROM overture_poi_type WHERE overture_id = '2f0cab01-0aa9-4c8e-aebd-d63ed35bf6ff';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2f0cab01-0aa9-4c8e-aebd-d63ed35bf6ff', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2f3dcfc0-e729-48f6-b0cc-9518bd4d4463';  -- Tânia Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '2f3dcfc0-e729-48f6-b0cc-9518bd4d4463';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2f3dcfc0-e729-48f6-b0cc-9518bd4d4463', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2f8c10a8-3f7c-4aa2-90fa-c64ec10d1e63';  -- Nails - Joana Gamboa
DELETE FROM overture_poi_type WHERE overture_id = '2f8c10a8-3f7c-4aa2-90fa-c64ec10d1e63';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2f8c10a8-3f7c-4aa2-90fa-c64ec10d1e63', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2fc209f9-b424-4854-85b0-557e79121602';  -- Gisela Nails
DELETE FROM overture_poi_type WHERE overture_id = '2fc209f9-b424-4854-85b0-557e79121602';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2fc209f9-b424-4854-85b0-557e79121602', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2fdf1b85-390f-4081-a67d-d467b5d58c21';  -- Oana Claudia Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '2fdf1b85-390f-4081-a67d-d467b5d58c21';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2fdf1b85-390f-4081-a67d-d467b5d58c21', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '2fe59411-290a-49c0-82e2-42c354e19a8d';  -- Toca da Unha
DELETE FROM overture_poi_type WHERE overture_id = '2fe59411-290a-49c0-82e2-42c354e19a8d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('2fe59411-290a-49c0-82e2-42c354e19a8d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '301940a5-9595-4b8b-816b-8a4f7bd02360';  -- Pinknails - Olhão
DELETE FROM overture_poi_type WHERE overture_id = '301940a5-9595-4b8b-816b-8a4f7bd02360';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('301940a5-9595-4b8b-816b-8a4f7bd02360', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '30315eff-172f-4a64-8ef7-6a2130fbb0d3';  -- Nailstetic Atelier de Estética
DELETE FROM overture_poi_type WHERE overture_id = '30315eff-172f-4a64-8ef7-6a2130fbb0d3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('30315eff-172f-4a64-8ef7-6a2130fbb0d3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '30692b80-dbe9-4fc0-9d99-36cd152fc321';  -- Juliana Martins Esthetic & Nails
DELETE FROM overture_poi_type WHERE overture_id = '30692b80-dbe9-4fc0-9d99-36cd152fc321';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('30692b80-dbe9-4fc0-9d99-36cd152fc321', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '30a33ca1-45de-4c26-a61d-19754128f071';  -- Ju Nails
DELETE FROM overture_poi_type WHERE overture_id = '30a33ca1-45de-4c26-a61d-19754128f071';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('30a33ca1-45de-4c26-a61d-19754128f071', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3184609b-3fa5-4ace-a7c6-8df4b75964de';  -- Sónia Sousa Unhas de Gel and Estética
DELETE FROM overture_poi_type WHERE overture_id = '3184609b-3fa5-4ace-a7c6-8df4b75964de';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3184609b-3fa5-4ace-a7c6-8df4b75964de', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3197aaa2-f540-4fcd-855d-d48b60b76442';  -- Jessica Porto Nail Designer e extensão de pestanas
DELETE FROM overture_poi_type WHERE overture_id = '3197aaa2-f540-4fcd-855d-d48b60b76442';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3197aaa2-f540-4fcd-855d-d48b60b76442', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '31f39924-4980-4154-b93d-4abdfdfb8e4d';  -- Nails 21
DELETE FROM overture_poi_type WHERE overture_id = '31f39924-4980-4154-b93d-4abdfdfb8e4d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('31f39924-4980-4154-b93d-4abdfdfb8e4d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '32366dc7-70a6-4f84-84fe-23de08b0c516';  -- LaurindaCampos Nails
DELETE FROM overture_poi_type WHERE overture_id = '32366dc7-70a6-4f84-84fe-23de08b0c516';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('32366dc7-70a6-4f84-84fe-23de08b0c516', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '32a6bdf7-cf43-4709-a272-00f52dca586c';  -- Imperatriz Unhas Com Arte & Estética
DELETE FROM overture_poi_type WHERE overture_id = '32a6bdf7-cf43-4709-a272-00f52dca586c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('32a6bdf7-cf43-4709-a272-00f52dca586c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3339d0d7-aae8-4aaa-aa57-345346b079d4';  -- Erica Ruela Nail Artist Studio
DELETE FROM overture_poi_type WHERE overture_id = '3339d0d7-aae8-4aaa-aa57-345346b079d4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3339d0d7-aae8-4aaa-aa57-345346b079d4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '33a2fd15-a9a1-4844-a609-2ea4556def97';  -- Vera Santos Nails and Beauty
DELETE FROM overture_poi_type WHERE overture_id = '33a2fd15-a9a1-4844-a609-2ea4556def97';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('33a2fd15-a9a1-4844-a609-2ea4556def97', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '33d97407-d360-45d8-8279-f0300cafa77e';  -- DeiaNails
DELETE FROM overture_poi_type WHERE overture_id = '33d97407-d360-45d8-8279-f0300cafa77e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('33d97407-d360-45d8-8279-f0300cafa77e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '33f4516d-afdf-495a-a8af-4f92bf903273';  -- Sónia Beauty Nails
DELETE FROM overture_poi_type WHERE overture_id = '33f4516d-afdf-495a-a8af-4f92bf903273';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('33f4516d-afdf-495a-a8af-4f92bf903273', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '34e54ae5-cb9e-491a-b0d8-e08ab094a923';  -- Brilho Nails
DELETE FROM overture_poi_type WHERE overture_id = '34e54ae5-cb9e-491a-b0d8-e08ab094a923';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('34e54ae5-cb9e-491a-b0d8-e08ab094a923', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3573ee92-f402-4ea0-befd-30ee76f1edbb';  -- Mm Beauty Nails
DELETE FROM overture_poi_type WHERE overture_id = '3573ee92-f402-4ea0-befd-30ee76f1edbb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3573ee92-f402-4ea0-befd-30ee76f1edbb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '35b50983-cb04-4a53-a317-d585bbf92776';  -- A'Nails
DELETE FROM overture_poi_type WHERE overture_id = '35b50983-cb04-4a53-a317-d585bbf92776';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('35b50983-cb04-4a53-a317-d585bbf92776', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3680fb6a-c874-430d-a6ef-0a18d6be5dcc';  -- JR Nails (Jayne dos Reis)
DELETE FROM overture_poi_type WHERE overture_id = '3680fb6a-c874-430d-a6ef-0a18d6be5dcc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3680fb6a-c874-430d-a6ef-0a18d6be5dcc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '36a35bf8-e082-4246-b823-48d6f8a206be';  -- Karla Nails & Fashion
DELETE FROM overture_poi_type WHERE overture_id = '36a35bf8-e082-4246-b823-48d6f8a206be';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('36a35bf8-e082-4246-b823-48d6f8a206be', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '36a93c8a-f849-4d10-9b04-5948619aeb26';  -- Gabriella Nails
DELETE FROM overture_poi_type WHERE overture_id = '36a93c8a-f849-4d10-9b04-5948619aeb26';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('36a93c8a-f849-4d10-9b04-5948619aeb26', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3700def4-3fcf-4187-91b8-365ba82e82b4';  -- IriNails
DELETE FROM overture_poi_type WHERE overture_id = '3700def4-3fcf-4187-91b8-365ba82e82b4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3700def4-3fcf-4187-91b8-365ba82e82b4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '37089431-42ac-4cdd-883d-bf16db1eab73';  -- Na Lena das Unhas
DELETE FROM overture_poi_type WHERE overture_id = '37089431-42ac-4cdd-883d-bf16db1eab73';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('37089431-42ac-4cdd-883d-bf16db1eab73', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '370a4a23-75bf-4910-bfd7-c354611b1dd2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('370a4a23-75bf-4910-bfd7-c354611b1dd2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '371df18b-b043-4d6a-8a71-75785f54ae24';  -- Lovely Hair and Nail
DELETE FROM overture_poi_type WHERE overture_id = '371df18b-b043-4d6a-8a71-75785f54ae24';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('371df18b-b043-4d6a-8a71-75785f54ae24', 'nail_salon', 0), ('371df18b-b043-4d6a-8a71-75785f54ae24', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3780ef0a-6f0b-4a9d-bc0d-867f16cce7cd';  -- Imagi Nails Beleza e Bem-Estar
DELETE FROM overture_poi_type WHERE overture_id = '3780ef0a-6f0b-4a9d-bc0d-867f16cce7cd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3780ef0a-6f0b-4a9d-bc0d-867f16cce7cd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '37a654aa-cff6-447d-86aa-852a86615645';  -- Paradise Nails
DELETE FROM overture_poi_type WHERE overture_id = '37a654aa-cff6-447d-86aa-852a86615645';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('37a654aa-cff6-447d-86aa-852a86615645', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '37b95bab-ddfd-4374-9b8f-a194cdecbd78';  -- Léa Santos Nails
DELETE FROM overture_poi_type WHERE overture_id = '37b95bab-ddfd-4374-9b8f-a194cdecbd78';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('37b95bab-ddfd-4374-9b8f-a194cdecbd78', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '37eeb53a-e1b3-4537-bbd5-0f3697f868da';  -- I Love Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '37eeb53a-e1b3-4537-bbd5-0f3697f868da';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('37eeb53a-e1b3-4537-bbd5-0f3697f868da', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '383313b3-3760-4b5a-a34d-a813fbce0a1a';  -- Beauty Nails 4us
DELETE FROM overture_poi_type WHERE overture_id = '383313b3-3760-4b5a-a34d-a813fbce0a1a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('383313b3-3760-4b5a-a34d-a813fbce0a1a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '38b5e587-dbe1-4407-9f67-a8d92fe4eceb';  -- Liznails12
DELETE FROM overture_poi_type WHERE overture_id = '38b5e587-dbe1-4407-9f67-a8d92fe4eceb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('38b5e587-dbe1-4407-9f67-a8d92fe4eceb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '38c54b4b-dc41-43db-b881-3bc4da66ad35';  -- Nail Shop 5 Outubro
DELETE FROM overture_poi_type WHERE overture_id = '38c54b4b-dc41-43db-b881-3bc4da66ad35';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('38c54b4b-dc41-43db-b881-3bc4da66ad35', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '396d29bd-e372-462b-a5bf-7e180f0a23e9';  -- BoutiqueNails by Ju
DELETE FROM overture_poi_type WHERE overture_id = '396d29bd-e372-462b-a5bf-7e180f0a23e9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('396d29bd-e372-462b-a5bf-7e180f0a23e9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '397e2732-ca0b-42e0-bb42-c25e3b200320';  -- Stetika Nails
DELETE FROM overture_poi_type WHERE overture_id = '397e2732-ca0b-42e0-bb42-c25e3b200320';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('397e2732-ca0b-42e0-bb42-c25e3b200320', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3986c222-f82b-415b-8910-3e08d9fbfb9a';  -- Cátia Nascimento nails designer
DELETE FROM overture_poi_type WHERE overture_id = '3986c222-f82b-415b-8910-3e08d9fbfb9a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3986c222-f82b-415b-8910-3e08d9fbfb9a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '39acd31d-5b27-465a-b2c9-3a6371448c1b';  -- NailSpot - Estetica de Unhas
DELETE FROM overture_poi_type WHERE overture_id = '39acd31d-5b27-465a-b2c9-3a6371448c1b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('39acd31d-5b27-465a-b2c9-3a6371448c1b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3a48ca35-ee41-4020-a7a7-c7be7d38b171';  -- CarolinaMoreno.Nails
DELETE FROM overture_poi_type WHERE overture_id = '3a48ca35-ee41-4020-a7a7-c7be7d38b171';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3a48ca35-ee41-4020-a7a7-c7be7d38b171', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3aef4ae8-e890-413f-a630-9c910edc47d3';  -- DC Nail's and Beauty
DELETE FROM overture_poi_type WHERE overture_id = '3aef4ae8-e890-413f-a630-9c910edc47d3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3aef4ae8-e890-413f-a630-9c910edc47d3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3b19b42f-243a-473e-b98e-775b96f2d37e';  -- Fabiana Oliveira - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '3b19b42f-243a-473e-b98e-775b96f2d37e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3b19b42f-243a-473e-b98e-775b96f2d37e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3b459d62-585b-4443-bfa1-1a34064bef00';  -- Soraia Silva Nails
DELETE FROM overture_poi_type WHERE overture_id = '3b459d62-585b-4443-bfa1-1a34064bef00';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3b459d62-585b-4443-bfa1-1a34064bef00', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3b6ecba3-d852-4990-b04c-e0298e600c05';  -- Crystal Nails Braga
DELETE FROM overture_poi_type WHERE overture_id = '3b6ecba3-d852-4990-b04c-e0298e600c05';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3b6ecba3-d852-4990-b04c-e0298e600c05', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3b86b669-4ac2-4fd6-a339-d4e7f075f3eb';  -- Lucy Nails
DELETE FROM overture_poi_type WHERE overture_id = '3b86b669-4ac2-4fd6-a339-d4e7f075f3eb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3b86b669-4ac2-4fd6-a339-d4e7f075f3eb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3bb64a51-8252-42a0-9154-fcee74f66a05';  -- Nei Nails
DELETE FROM overture_poi_type WHERE overture_id = '3bb64a51-8252-42a0-9154-fcee74f66a05';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3bb64a51-8252-42a0-9154-fcee74f66a05', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3bca5b69-5d5c-4f67-a1c5-bada476313c0';  -- Teresa Gomes - NailDesigner
DELETE FROM overture_poi_type WHERE overture_id = '3bca5b69-5d5c-4f67-a1c5-bada476313c0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3bca5b69-5d5c-4f67-a1c5-bada476313c0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3cad7dae-7537-4011-ac50-439a52d1b1e1';  -- Princess Nails & SPA
DELETE FROM overture_poi_type WHERE overture_id = '3cad7dae-7537-4011-ac50-439a52d1b1e1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3cad7dae-7537-4011-ac50-439a52d1b1e1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3cd6c846-523d-47cf-940a-301b9c3f57f9';  -- Minda Nails and Body
DELETE FROM overture_poi_type WHERE overture_id = '3cd6c846-523d-47cf-940a-301b9c3f57f9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3cd6c846-523d-47cf-940a-301b9c3f57f9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3d1c8a74-0569-48c3-93af-6ef75d13eb48';  -- NailTech
DELETE FROM overture_poi_type WHERE overture_id = '3d1c8a74-0569-48c3-93af-6ef75d13eb48';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3d1c8a74-0569-48c3-93af-6ef75d13eb48', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3d290116-4570-4464-8da3-d8bc8fe24596';  -- Top Nails & Company
DELETE FROM overture_poi_type WHERE overture_id = '3d290116-4570-4464-8da3-d8bc8fe24596';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3d290116-4570-4464-8da3-d8bc8fe24596', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3d3df803-9c19-4f32-a0d3-9280ef66cced';  -- Chaise Domingues - Unhas e Bem-Estar
DELETE FROM overture_poi_type WHERE overture_id = '3d3df803-9c19-4f32-a0d3-9280ef66cced';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3d3df803-9c19-4f32-a0d3-9280ef66cced', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3d42b509-1025-43b7-b9bd-a2a8b10dd50f';  -- Ana Longley Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '3d42b509-1025-43b7-b9bd-a2a8b10dd50f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3d42b509-1025-43b7-b9bd-a2a8b10dd50f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3dcba7e7-b9c4-4bf5-a895-5724132cfcab';  -- ClaudiaNails
DELETE FROM overture_poi_type WHERE overture_id = '3dcba7e7-b9c4-4bf5-a895-5724132cfcab';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3dcba7e7-b9c4-4bf5-a895-5724132cfcab', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3dfc7fed-4ceb-44cc-bdc1-b142301372af';  -- Estúdio Rafaela Beja Nails
DELETE FROM overture_poi_type WHERE overture_id = '3dfc7fed-4ceb-44cc-bdc1-b142301372af';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3dfc7fed-4ceb-44cc-bdc1-b142301372af', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3e17745e-fbc5-418f-a49b-075181bd2e90';  -- Deluxe Nails Estética
DELETE FROM overture_poi_type WHERE overture_id = '3e17745e-fbc5-418f-a49b-075181bd2e90';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3e17745e-fbc5-418f-a49b-075181bd2e90', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3ee2f5e4-94eb-4150-92ff-24d9a0ec1ba7';  -- Vera Nails
DELETE FROM overture_poi_type WHERE overture_id = '3ee2f5e4-94eb-4150-92ff-24d9a0ec1ba7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3ee2f5e4-94eb-4150-92ff-24d9a0ec1ba7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3f004fd8-80c7-44c2-8868-9ff00596eb66';  -- Beatriz Costa - Nails & Care
DELETE FROM overture_poi_type WHERE overture_id = '3f004fd8-80c7-44c2-8868-9ff00596eb66';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3f004fd8-80c7-44c2-8868-9ff00596eb66', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3f51df6a-681d-4a9c-a712-58ed74ff3348';  -- Margarida Santos Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '3f51df6a-681d-4a9c-a712-58ed74ff3348';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3f51df6a-681d-4a9c-a712-58ed74ff3348', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3f724f1b-57a1-4574-9d38-bf4f6ef1423d';  -- Mudei as unhas MS
DELETE FROM overture_poi_type WHERE overture_id = '3f724f1b-57a1-4574-9d38-bf4f6ef1423d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3f724f1b-57a1-4574-9d38-bf4f6ef1423d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '3fbe0177-9128-4c1a-bb88-76f5418ae464';  -- Splendour Nail Bar
DELETE FROM overture_poi_type WHERE overture_id = '3fbe0177-9128-4c1a-bb88-76f5418ae464';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('3fbe0177-9128-4c1a-bb88-76f5418ae464', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '40363b9d-1324-46c1-a9a8-fcc7070d28fb';  -- Nice Style Nails
DELETE FROM overture_poi_type WHERE overture_id = '40363b9d-1324-46c1-a9a8-fcc7070d28fb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('40363b9d-1324-46c1-a9a8-fcc7070d28fb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '40461f59-b717-4de0-ada8-9dd1ebfaaaa5';  -- SQ - Nails & Estética
DELETE FROM overture_poi_type WHERE overture_id = '40461f59-b717-4de0-ada8-9dd1ebfaaaa5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('40461f59-b717-4de0-ada8-9dd1ebfaaaa5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '40623339-aa36-4a40-b629-eff0600a8de4';  -- I Love MY NAILS - Products Nails & Cosmetics
DELETE FROM overture_poi_type WHERE overture_id = '40623339-aa36-4a40-b629-eff0600a8de4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('40623339-aa36-4a40-b629-eff0600a8de4', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '407a4ebc-baac-442c-898e-5ad158808238';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('407a4ebc-baac-442c-898e-5ad158808238', 'tattoo', 0), ('407a4ebc-baac-442c-898e-5ad158808238', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '409b7824-b0f5-4276-b4ef-f328615022c5';  -- YourNailsEstudio
DELETE FROM overture_poi_type WHERE overture_id = '409b7824-b0f5-4276-b4ef-f328615022c5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('409b7824-b0f5-4276-b4ef-f328615022c5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '40d0cf5e-6916-48ce-b889-2792af68741b';  -- AidaNails
DELETE FROM overture_poi_type WHERE overture_id = '40d0cf5e-6916-48ce-b889-2792af68741b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('40d0cf5e-6916-48ce-b889-2792af68741b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '41552b8a-6d4a-465c-af6c-b404d95c6a11';  -- Natacha Nails
DELETE FROM overture_poi_type WHERE overture_id = '41552b8a-6d4a-465c-af6c-b404d95c6a11';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('41552b8a-6d4a-465c-af6c-b404d95c6a11', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '41a4aca9-817c-4fb5-988f-a1f2ddb28634';  -- Cláudia Bernardino Nails
DELETE FROM overture_poi_type WHERE overture_id = '41a4aca9-817c-4fb5-988f-a1f2ddb28634';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('41a4aca9-817c-4fb5-988f-a1f2ddb28634', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '41c83220-b20a-493b-8d37-9c98e2bfb81c';  -- My Nails
DELETE FROM overture_poi_type WHERE overture_id = '41c83220-b20a-493b-8d37-9c98e2bfb81c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('41c83220-b20a-493b-8d37-9c98e2bfb81c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4247d64a-aaef-4751-bf4d-55e3687567c6';  -- Sónia Barbosa Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '4247d64a-aaef-4751-bf4d-55e3687567c6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4247d64a-aaef-4751-bf4d-55e3687567c6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4314fb56-05e4-4864-8b13-4107697cb933';  -- Forever Nails
DELETE FROM overture_poi_type WHERE overture_id = '4314fb56-05e4-4864-8b13-4107697cb933';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4314fb56-05e4-4864-8b13-4107697cb933', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4328afcd-ef26-4edc-950a-3668ce1171eb';  -- Caramelo Nails
DELETE FROM overture_poi_type WHERE overture_id = '4328afcd-ef26-4edc-950a-3668ce1171eb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4328afcd-ef26-4edc-950a-3668ce1171eb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4356457a-51ac-4e65-8264-adcd01fae941';  -- Unique Nail Design & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '4356457a-51ac-4e65-8264-adcd01fae941';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4356457a-51ac-4e65-8264-adcd01fae941', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '437369e4-ac2f-432e-8da5-4b1f83e70dc4';  -- NailsPro
DELETE FROM overture_poi_type WHERE overture_id = '437369e4-ac2f-432e-8da5-4b1f83e70dc4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('437369e4-ac2f-432e-8da5-4b1f83e70dc4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4385bf09-9c53-4455-acca-597fcb806d5d';  -- Liliana Ferreira - Unhas e Estética
DELETE FROM overture_poi_type WHERE overture_id = '4385bf09-9c53-4455-acca-597fcb806d5d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4385bf09-9c53-4455-acca-597fcb806d5d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '445f6cf4-4649-4c59-9f78-7a72c940c0c4';  -- Studio AR art in nails
DELETE FROM overture_poi_type WHERE overture_id = '445f6cf4-4649-4c59-9f78-7a72c940c0c4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('445f6cf4-4649-4c59-9f78-7a72c940c0c4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '44f6a8c4-bd46-4d4b-ab60-9ac4e05784e0';  -- Unhas e Depilação
DELETE FROM overture_poi_type WHERE overture_id = '44f6a8c4-bd46-4d4b-ab60-9ac4e05784e0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('44f6a8c4-bd46-4d4b-ab60-9ac4e05784e0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '44f82262-59c8-429d-bf30-8886c047427d';  -- Vanessa Lopes Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '44f82262-59c8-429d-bf30-8886c047427d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('44f82262-59c8-429d-bf30-8886c047427d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '451f088c-16c8-43dd-b0f3-c510ee1e7e89';  -- Dv Nails
DELETE FROM overture_poi_type WHERE overture_id = '451f088c-16c8-43dd-b0f3-c510ee1e7e89';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('451f088c-16c8-43dd-b0f3-c510ee1e7e89', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '453dedb1-4816-4680-8f34-2e1d556d77f5';  -- Cris nails
DELETE FROM overture_poi_type WHERE overture_id = '453dedb1-4816-4680-8f34-2e1d556d77f5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('453dedb1-4816-4680-8f34-2e1d556d77f5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '455344e5-bc19-4d39-9ae6-4796f811b276';  -- RB Nails Beja
DELETE FROM overture_poi_type WHERE overture_id = '455344e5-bc19-4d39-9ae6-4796f811b276';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('455344e5-bc19-4d39-9ae6-4796f811b276', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4572c328-1b7b-4079-9aac-a027e9f8475c';  -- JuhNails
DELETE FROM overture_poi_type WHERE overture_id = '4572c328-1b7b-4079-9aac-a027e9f8475c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4572c328-1b7b-4079-9aac-a027e9f8475c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '45bd3faa-65e4-48b1-8da1-a92d1f07d561';  -- Edilaine Breda Nails
DELETE FROM overture_poi_type WHERE overture_id = '45bd3faa-65e4-48b1-8da1-a92d1f07d561';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('45bd3faa-65e4-48b1-8da1-a92d1f07d561', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '45cabf54-68c6-4e7e-93c5-50ad7859cf01';  -- V Nails e Estética
DELETE FROM overture_poi_type WHERE overture_id = '45cabf54-68c6-4e7e-93c5-50ad7859cf01';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('45cabf54-68c6-4e7e-93c5-50ad7859cf01', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '46745e88-e99c-4d3a-9ddc-146135f9a03d';  -- Paty Nails
DELETE FROM overture_poi_type WHERE overture_id = '46745e88-e99c-4d3a-9ddc-146135f9a03d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('46745e88-e99c-4d3a-9ddc-146135f9a03d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '46d65468-0f53-4d74-b87b-f47084545570';  -- Nailsunique
DELETE FROM overture_poi_type WHERE overture_id = '46d65468-0f53-4d74-b87b-f47084545570';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('46d65468-0f53-4d74-b87b-f47084545570', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '46dd75f0-75e9-410a-bfc2-5c6e59a05c0e';  -- Marisa Giorni - Unhas & Estética
DELETE FROM overture_poi_type WHERE overture_id = '46dd75f0-75e9-410a-bfc2-5c6e59a05c0e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('46dd75f0-75e9-410a-bfc2-5c6e59a05c0e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4706a675-e938-4fc2-9a5c-13a67faeda46';  -- VC Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '4706a675-e938-4fc2-9a5c-13a67faeda46';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4706a675-e938-4fc2-9a5c-13a67faeda46', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4712ef42-ede4-4a09-b256-b9caad62ff0b';  -- Vany Guedes Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '4712ef42-ede4-4a09-b256-b9caad62ff0b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4712ef42-ede4-4a09-b256-b9caad62ff0b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '47188be2-e95e-45a8-a1f8-882a97b00c2e';  -- Cláudia Nails Portimão
DELETE FROM overture_poi_type WHERE overture_id = '47188be2-e95e-45a8-a1f8-882a97b00c2e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('47188be2-e95e-45a8-a1f8-882a97b00c2e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '474fa7e6-ce5f-495b-bf4b-cb1c9cf28248';  -- CarlAreias Nail Bar
DELETE FROM overture_poi_type WHERE overture_id = '474fa7e6-ce5f-495b-bf4b-cb1c9cf28248';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('474fa7e6-ce5f-495b-bf4b-cb1c9cf28248', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '47a17f9c-7681-4ddf-9c93-9e7d045e2b98';  -- iDiva.nails
DELETE FROM overture_poi_type WHERE overture_id = '47a17f9c-7681-4ddf-9c93-9e7d045e2b98';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('47a17f9c-7681-4ddf-9c93-9e7d045e2b98', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '47a854a1-2416-4dfb-bbfd-c4eb19fbde76';  -- CB Nails/ Estetica Cristiana Batista
DELETE FROM overture_poi_type WHERE overture_id = '47a854a1-2416-4dfb-bbfd-c4eb19fbde76';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('47a854a1-2416-4dfb-bbfd-c4eb19fbde76', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '47ef344a-7e55-4d87-8edf-f603ba17ef3a';  -- Nailstetik Rio Tinto
DELETE FROM overture_poi_type WHERE overture_id = '47ef344a-7e55-4d87-8edf-f603ba17ef3a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('47ef344a-7e55-4d87-8edf-f603ba17ef3a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '480166a5-49c7-46e8-8a83-a6d24bb3c7c0';  -- Gsnails & beauty
DELETE FROM overture_poi_type WHERE overture_id = '480166a5-49c7-46e8-8a83-a6d24bb3c7c0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('480166a5-49c7-46e8-8a83-a6d24bb3c7c0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4857f065-3981-4970-ae3a-408857982799';  -- Nails & Lashes Studio
DELETE FROM overture_poi_type WHERE overture_id = '4857f065-3981-4970-ae3a-408857982799';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4857f065-3981-4970-ae3a-408857982799', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '48af8e92-cd67-4caa-bf9c-ff32d5fc0e9b';  -- Rute Castro Nails
DELETE FROM overture_poi_type WHERE overture_id = '48af8e92-cd67-4caa-bf9c-ff32d5fc0e9b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('48af8e92-cd67-4caa-bf9c-ff32d5fc0e9b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '48e67277-a69b-4b7c-bf12-fc947660e13a';  -- Paola Nails
DELETE FROM overture_poi_type WHERE overture_id = '48e67277-a69b-4b7c-bf12-fc947660e13a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('48e67277-a69b-4b7c-bf12-fc947660e13a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '49060a01-543c-45b1-bf96-d71fdf7e26aa';  -- SWAG Hair and Nails by Nicole Durães
DELETE FROM overture_poi_type WHERE overture_id = '49060a01-543c-45b1-bf96-d71fdf7e26aa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('49060a01-543c-45b1-bf96-d71fdf7e26aa', 'nail_salon', 0), ('49060a01-543c-45b1-bf96-d71fdf7e26aa', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '49996dce-9958-4463-988b-7d3643d150d0';  -- Ana teixeira_nail artist
DELETE FROM overture_poi_type WHERE overture_id = '49996dce-9958-4463-988b-7d3643d150d0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('49996dce-9958-4463-988b-7d3643d150d0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '49b44dd9-30f7-4ecd-b9bd-3bf2c84f311b';  -- Nails by Vânia
DELETE FROM overture_poi_type WHERE overture_id = '49b44dd9-30f7-4ecd-b9bd-3bf2c84f311b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('49b44dd9-30f7-4ecd-b9bd-3bf2c84f311b', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '49ea314e-141f-4972-a30d-b9273c67ea32';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('49ea314e-141f-4972-a30d-b9273c67ea32', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '49f617bd-d0aa-4ef0-8d58-1e8998a1ea70';  -- Top nails e Estética
DELETE FROM overture_poi_type WHERE overture_id = '49f617bd-d0aa-4ef0-8d58-1e8998a1ea70';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('49f617bd-d0aa-4ef0-8d58-1e8998a1ea70', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4a336c1e-7467-4c78-84e3-fd500847fac8';  -- Lígia Benute Nails
DELETE FROM overture_poi_type WHERE overture_id = '4a336c1e-7467-4c78-84e3-fd500847fac8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4a336c1e-7467-4c78-84e3-fd500847fac8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4a4f4102-45f8-4192-a4fc-c5f3757b76e8';  -- Nails Art By Sandra
DELETE FROM overture_poi_type WHERE overture_id = '4a4f4102-45f8-4192-a4fc-c5f3757b76e8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4a4f4102-45f8-4192-a4fc-c5f3757b76e8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4bc107a3-eb40-48cf-ab41-fea2f605776d';  -- Nails_anasousa
DELETE FROM overture_poi_type WHERE overture_id = '4bc107a3-eb40-48cf-ab41-fea2f605776d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4bc107a3-eb40-48cf-ab41-fea2f605776d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4be61790-bcce-43ec-82f0-23356b1a261e';  -- Unhas by Vanessa Lourenco
DELETE FROM overture_poi_type WHERE overture_id = '4be61790-bcce-43ec-82f0-23356b1a261e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4be61790-bcce-43ec-82f0-23356b1a261e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4c0b6551-bcbf-497e-9220-3d9eb797eb0b';  -- Patrícia Nascimento | Studio & Academy | Lashes • Nails • Dep. Laser • Extensões Cabelo • Limpeza Pele
DELETE FROM overture_poi_type WHERE overture_id = '4c0b6551-bcbf-497e-9220-3d9eb797eb0b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4c0b6551-bcbf-497e-9220-3d9eb797eb0b', 'nail_salon', 0), ('4c0b6551-bcbf-497e-9220-3d9eb797eb0b', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4c1d6dac-fafe-4939-affe-aff7d2402a37';  -- Glamour Nails by Tânia
DELETE FROM overture_poi_type WHERE overture_id = '4c1d6dac-fafe-4939-affe-aff7d2402a37';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4c1d6dac-fafe-4939-affe-aff7d2402a37', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4c8f2317-c99c-4204-8183-0db1baa48e09';  -- Andreia Moreira - Unhas de Gel e Verniz de Gel
DELETE FROM overture_poi_type WHERE overture_id = '4c8f2317-c99c-4204-8183-0db1baa48e09';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4c8f2317-c99c-4204-8183-0db1baa48e09', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4cb9b854-e4ff-4e88-a6ea-65ea16e05438';  -- Bright Nails-Joana Gomes
DELETE FROM overture_poi_type WHERE overture_id = '4cb9b854-e4ff-4e88-a6ea-65ea16e05438';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4cb9b854-e4ff-4e88-a6ea-65ea16e05438', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '4d6d1087-b184-4044-943c-5b943c65e560';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4d6d1087-b184-4044-943c-5b943c65e560', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4d7c5f20-aaa4-4196-9c63-5b7cec0d5562';  -- BF Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '4d7c5f20-aaa4-4196-9c63-5b7cec0d5562';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4d7c5f20-aaa4-4196-9c63-5b7cec0d5562', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4da77d0a-9b57-4b53-82ce-b503fe39dc1a';  -- Cristal Nails
DELETE FROM overture_poi_type WHERE overture_id = '4da77d0a-9b57-4b53-82ce-b503fe39dc1a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4da77d0a-9b57-4b53-82ce-b503fe39dc1a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4dedb590-9665-4cb9-8806-4ae51c669197';  -- Veronicag.nails.beauty
DELETE FROM overture_poi_type WHERE overture_id = '4dedb590-9665-4cb9-8806-4ae51c669197';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4dedb590-9665-4cb9-8806-4ae51c669197', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4e14960c-57e9-4e0f-85ac-efc38f568d17';  -- Studio Izabela Cristina Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '4e14960c-57e9-4e0f-85ac-efc38f568d17';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4e14960c-57e9-4e0f-85ac-efc38f568d17', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '4e8484d9-bd12-41c4-b552-4384ab156e33';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4e8484d9-bd12-41c4-b552-4384ab156e33', 'hairdresser', 0), ('4e8484d9-bd12-41c4-b552-4384ab156e33', 'nail_salon', 1);
DELETE FROM overture_poi_type WHERE overture_id = '4eb19cfd-0055-40cf-a66c-5c24e66dc01a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4eb19cfd-0055-40cf-a66c-5c24e66dc01a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4f19f46c-fc09-4796-9980-6a26334d22be';  -- Dora Gil Nails
DELETE FROM overture_poi_type WHERE overture_id = '4f19f46c-fc09-4796-9980-6a26334d22be';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4f19f46c-fc09-4796-9980-6a26334d22be', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4f73d869-bf54-48b8-96c4-215fa634e48f';  -- HN Hit Nails - Almada
DELETE FROM overture_poi_type WHERE overture_id = '4f73d869-bf54-48b8-96c4-215fa634e48f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4f73d869-bf54-48b8-96c4-215fa634e48f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4f777881-dc5f-4611-9229-259cf76df77c';  -- AlexandraFolha.nails&estética
DELETE FROM overture_poi_type WHERE overture_id = '4f777881-dc5f-4611-9229-259cf76df77c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4f777881-dc5f-4611-9229-259cf76df77c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4fe5f494-20e9-41ad-bf9d-bbd10fc40449';  -- Ballerina Nails - Instituto de Beleza
DELETE FROM overture_poi_type WHERE overture_id = '4fe5f494-20e9-41ad-bf9d-bbd10fc40449';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4fe5f494-20e9-41ad-bf9d-bbd10fc40449', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '4fff7755-4eae-444e-9d97-3c67bd2ed71c';  -- Bella body & nail
DELETE FROM overture_poi_type WHERE overture_id = '4fff7755-4eae-444e-9d97-3c67bd2ed71c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('4fff7755-4eae-444e-9d97-3c67bd2ed71c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5012a8bf-0569-43db-8c61-cfdecd2bf82c';  -- Sónia Almeida Hair Nails
DELETE FROM overture_poi_type WHERE overture_id = '5012a8bf-0569-43db-8c61-cfdecd2bf82c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5012a8bf-0569-43db-8c61-cfdecd2bf82c', 'nail_salon', 0), ('5012a8bf-0569-43db-8c61-cfdecd2bf82c', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '504fff8b-4892-4cb8-b476-8189eb695ffd';  -- Nailstudio by Joana Pinto
DELETE FROM overture_poi_type WHERE overture_id = '504fff8b-4892-4cb8-b476-8189eb695ffd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('504fff8b-4892-4cb8-b476-8189eb695ffd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '507716b2-6627-4444-92e1-83ccd22909a1';  -- Studio 20 Nails Beauty Barber
DELETE FROM overture_poi_type WHERE overture_id = '507716b2-6627-4444-92e1-83ccd22909a1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('507716b2-6627-4444-92e1-83ccd22909a1', 'nail_salon', 0), ('507716b2-6627-4444-92e1-83ccd22909a1', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '50d6c440-612a-42a2-b334-e9b82201fcbe';  -- Nail'it by Chris
DELETE FROM overture_poi_type WHERE overture_id = '50d6c440-612a-42a2-b334-e9b82201fcbe';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('50d6c440-612a-42a2-b334-e9b82201fcbe', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5112a13d-f21a-42ba-91f3-267ee8ecade5';  -- Joana Pato Lounge- unhas de gel
DELETE FROM overture_poi_type WHERE overture_id = '5112a13d-f21a-42ba-91f3-267ee8ecade5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5112a13d-f21a-42ba-91f3-267ee8ecade5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '514b8c4c-f149-4acc-a663-0cf152e72d78';  -- Beauty & Nails
DELETE FROM overture_poi_type WHERE overture_id = '514b8c4c-f149-4acc-a663-0cf152e72d78';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('514b8c4c-f149-4acc-a663-0cf152e72d78', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '51d20815-7718-4c99-92b6-2a9219a68ac6';  -- A. Nails
DELETE FROM overture_poi_type WHERE overture_id = '51d20815-7718-4c99-92b6-2a9219a68ac6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('51d20815-7718-4c99-92b6-2a9219a68ac6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '52df667d-2ab8-483b-8cdb-cb6c02e897a2';  -- Vih Mota' Nails
DELETE FROM overture_poi_type WHERE overture_id = '52df667d-2ab8-483b-8cdb-cb6c02e897a2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('52df667d-2ab8-483b-8cdb-cb6c02e897a2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '53390c9d-e583-4d8e-88dd-a729e51231a4';  -- Luxury Nails by Filipa Anjos
DELETE FROM overture_poi_type WHERE overture_id = '53390c9d-e583-4d8e-88dd-a729e51231a4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('53390c9d-e583-4d8e-88dd-a729e51231a4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '534ef62d-f999-4aff-bcdb-b1b05330a642';  -- Atelier das Unhas
DELETE FROM overture_poi_type WHERE overture_id = '534ef62d-f999-4aff-bcdb-b1b05330a642';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('534ef62d-f999-4aff-bcdb-b1b05330a642', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '53747828-2e7f-4232-8df4-eec99ebaaa54';  -- Anita Nails
DELETE FROM overture_poi_type WHERE overture_id = '53747828-2e7f-4232-8df4-eec99ebaaa54';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('53747828-2e7f-4232-8df4-eec99ebaaa54', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '537880ea-b22d-4d7c-8876-2686ae4b8843';  -- MR Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '537880ea-b22d-4d7c-8876-2686ae4b8843';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('537880ea-b22d-4d7c-8876-2686ae4b8843', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '53ee259f-4979-4d60-8e60-063713578c42';  -- Sara Nails
DELETE FROM overture_poi_type WHERE overture_id = '53ee259f-4979-4d60-8e60-063713578c42';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('53ee259f-4979-4d60-8e60-063713578c42', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '54361bd3-6b72-46f4-b2a5-a4c7100f3f0c';  -- ART NAILS by Rita Costa
DELETE FROM overture_poi_type WHERE overture_id = '54361bd3-6b72-46f4-b2a5-a4c7100f3f0c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('54361bd3-6b72-46f4-b2a5-a4c7100f3f0c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '546a7b80-cf9e-4aa3-b3e4-d61b8fc7b4e6';  -- Isabel Amorim Nails.
DELETE FROM overture_poi_type WHERE overture_id = '546a7b80-cf9e-4aa3-b3e4-d61b8fc7b4e6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('546a7b80-cf9e-4aa3-b3e4-d61b8fc7b4e6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '54bd8156-a2ea-4e5a-a06d-dbeaf7b3b2d2';  -- As Unhas da Maria
DELETE FROM overture_poi_type WHERE overture_id = '54bd8156-a2ea-4e5a-a06d-dbeaf7b3b2d2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('54bd8156-a2ea-4e5a-a06d-dbeaf7b3b2d2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '552f46b4-1d82-49da-93e5-b79d679201aa';  -- Ana Nails
DELETE FROM overture_poi_type WHERE overture_id = '552f46b4-1d82-49da-93e5-b79d679201aa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('552f46b4-1d82-49da-93e5-b79d679201aa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '55416816-8bd4-422e-857d-0191d87e6975';  -- Patrícia Castro Nails Designer
DELETE FROM overture_poi_type WHERE overture_id = '55416816-8bd4-422e-857d-0191d87e6975';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('55416816-8bd4-422e-857d-0191d87e6975', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '55815ff8-0758-417d-8e55-78208cf9b55b';  -- Academia Unique Style Nails
DELETE FROM overture_poi_type WHERE overture_id = '55815ff8-0758-417d-8e55-78208cf9b55b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('55815ff8-0758-417d-8e55-78208cf9b55b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '558641f1-eb00-42b6-bd12-b00326fc411d';  -- Ely Nails - Aveiro
DELETE FROM overture_poi_type WHERE overture_id = '558641f1-eb00-42b6-bd12-b00326fc411d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('558641f1-eb00-42b6-bd12-b00326fc411d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '55d2c709-65ba-45b7-bac2-b72d7b39a580';  -- Giovanna Santos - Unhas de gel porto/Alongamentos e design de sobrancelhas
DELETE FROM overture_poi_type WHERE overture_id = '55d2c709-65ba-45b7-bac2-b72d7b39a580';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('55d2c709-65ba-45b7-bac2-b72d7b39a580', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '560f7f12-7c51-48fe-b68e-71d42d1ddad0';  -- Arion Nails & Estetica
DELETE FROM overture_poi_type WHERE overture_id = '560f7f12-7c51-48fe-b68e-71d42d1ddad0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('560f7f12-7c51-48fe-b68e-71d42d1ddad0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '567bc33e-0fce-458e-8224-7e362e33fde3';  -- La beautè unhas de gel e estética
DELETE FROM overture_poi_type WHERE overture_id = '567bc33e-0fce-458e-8224-7e362e33fde3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('567bc33e-0fce-458e-8224-7e362e33fde3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '569a9177-ff3d-4b41-9043-3adcaf3f58af';  -- Barbara Delgado Nails designer
DELETE FROM overture_poi_type WHERE overture_id = '569a9177-ff3d-4b41-9043-3adcaf3f58af';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('569a9177-ff3d-4b41-9043-3adcaf3f58af', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '56ec0bd6-7269-4590-be07-0ba2b156fbef';  -- Unhas de gel - Bruna Eusébio
DELETE FROM overture_poi_type WHERE overture_id = '56ec0bd6-7269-4590-be07-0ba2b156fbef';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('56ec0bd6-7269-4590-be07-0ba2b156fbef', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '57525d3a-60a2-4b25-8e6d-75f9d97e6f9f';  -- Nês Nails
DELETE FROM overture_poi_type WHERE overture_id = '57525d3a-60a2-4b25-8e6d-75f9d97e6f9f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('57525d3a-60a2-4b25-8e6d-75f9d97e6f9f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '575ab914-9a08-42ef-8649-da9cc132f3f4';  -- Queen Nails
DELETE FROM overture_poi_type WHERE overture_id = '575ab914-9a08-42ef-8649-da9cc132f3f4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('575ab914-9a08-42ef-8649-da9cc132f3f4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '581a7d08-7e44-4b6c-bf46-df1d4ac0ae53';  -- Lenitanails
DELETE FROM overture_poi_type WHERE overture_id = '581a7d08-7e44-4b6c-bf46-df1d4ac0ae53';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('581a7d08-7e44-4b6c-bf46-df1d4ac0ae53', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '583a44f4-20e2-49a8-93f2-4435e9e11a57';  -- Exclusive Nails by Camila Queiroz
DELETE FROM overture_poi_type WHERE overture_id = '583a44f4-20e2-49a8-93f2-4435e9e11a57';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('583a44f4-20e2-49a8-93f2-4435e9e11a57', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '583b831b-d46e-49b6-9af4-1e583c8c414d';  -- The Nail Makers
DELETE FROM overture_poi_type WHERE overture_id = '583b831b-d46e-49b6-9af4-1e583c8c414d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('583b831b-d46e-49b6-9af4-1e583c8c414d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '59206788-de82-470e-9085-8e7e0bc1c4f2';  -- Sandy Ferreira - Unhas de Gel
DELETE FROM overture_poi_type WHERE overture_id = '59206788-de82-470e-9085-8e7e0bc1c4f2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('59206788-de82-470e-9085-8e7e0bc1c4f2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '592a8b87-21b6-4775-a0a8-e4417f74ff6f';  -- Beauty Hair and Nail's
DELETE FROM overture_poi_type WHERE overture_id = '592a8b87-21b6-4775-a0a8-e4417f74ff6f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('592a8b87-21b6-4775-a0a8-e4417f74ff6f', 'nail_salon', 0), ('592a8b87-21b6-4775-a0a8-e4417f74ff6f', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '59d9503b-f9c8-44fe-b770-f66430b2119d';  -- Dream Nails Setúbal
DELETE FROM overture_poi_type WHERE overture_id = '59d9503b-f9c8-44fe-b770-f66430b2119d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('59d9503b-f9c8-44fe-b770-f66430b2119d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5a1deaeb-c62a-4f58-90e7-291303af09c0';  -- Unhas de Gel Samewomen
DELETE FROM overture_poi_type WHERE overture_id = '5a1deaeb-c62a-4f58-90e7-291303af09c0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5a1deaeb-c62a-4f58-90e7-291303af09c0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5a5baecd-739e-412f-a3a3-23f7d7d4de29';  -- Sara Ribeiro - Estilismo de Unhas e Estética
DELETE FROM overture_poi_type WHERE overture_id = '5a5baecd-739e-412f-a3a3-23f7d7d4de29';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5a5baecd-739e-412f-a3a3-23f7d7d4de29', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '5a63aa3b-ddcd-4620-ba5f-526bb6481450';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5a63aa3b-ddcd-4620-ba5f-526bb6481450', 'hairdresser', 0), ('5a63aa3b-ddcd-4620-ba5f-526bb6481450', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5b4483d9-72c1-4203-89ae-b81a8e952556';  -- Nanda Nails
DELETE FROM overture_poi_type WHERE overture_id = '5b4483d9-72c1-4203-89ae-b81a8e952556';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5b4483d9-72c1-4203-89ae-b81a8e952556', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5c2ba24e-9fb8-4103-94b8-e76c77980b22';  -- Pink Nails By Daniela Silva
DELETE FROM overture_poi_type WHERE overture_id = '5c2ba24e-9fb8-4103-94b8-e76c77980b22';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5c2ba24e-9fb8-4103-94b8-e76c77980b22', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5cb34b43-87fa-4fd2-8765-cf0b49c47b8d';  -- Diana Nails / Estética
DELETE FROM overture_poi_type WHERE overture_id = '5cb34b43-87fa-4fd2-8765-cf0b49c47b8d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5cb34b43-87fa-4fd2-8765-cf0b49c47b8d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5d541cba-ae5f-4db2-987c-9faa3025c8a3';  -- anny.nailart2016
DELETE FROM overture_poi_type WHERE overture_id = '5d541cba-ae5f-4db2-987c-9faa3025c8a3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5d541cba-ae5f-4db2-987c-9faa3025c8a3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5e4783cd-68d9-423e-a1db-b4d345a284d7';  -- Caty Nails
DELETE FROM overture_poi_type WHERE overture_id = '5e4783cd-68d9-423e-a1db-b4d345a284d7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5e4783cd-68d9-423e-a1db-b4d345a284d7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5e7925b0-3f8d-4ec7-a1ae-6d8048d93b62';  -- Carla Nail's
DELETE FROM overture_poi_type WHERE overture_id = '5e7925b0-3f8d-4ec7-a1ae-6d8048d93b62';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5e7925b0-3f8d-4ec7-a1ae-6d8048d93b62', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5edfd9d8-45c7-4e31-944e-a200f9019ddf';  -- Pocket Nails
DELETE FROM overture_poi_type WHERE overture_id = '5edfd9d8-45c7-4e31-944e-a200f9019ddf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5edfd9d8-45c7-4e31-944e-a200f9019ddf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5ef7e580-e9c2-409d-b076-a6f4adb14e86';  -- Rosa Ribeirete - Nail Stylist
DELETE FROM overture_poi_type WHERE overture_id = '5ef7e580-e9c2-409d-b076-a6f4adb14e86';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5ef7e580-e9c2-409d-b076-a6f4adb14e86', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5f368ebc-c14d-42b1-a193-a0444eaf892d';  -- Belas Unhas By Ana
DELETE FROM overture_poi_type WHERE overture_id = '5f368ebc-c14d-42b1-a193-a0444eaf892d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5f368ebc-c14d-42b1-a193-a0444eaf892d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5f537f80-0ed2-4a67-aebd-ce23d50acd5a';  -- Rute nails
DELETE FROM overture_poi_type WHERE overture_id = '5f537f80-0ed2-4a67-aebd-ce23d50acd5a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5f537f80-0ed2-4a67-aebd-ce23d50acd5a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5f660837-921d-4c88-ae2c-81e112686cb0';  -- Marco Barber Shop and Nails
DELETE FROM overture_poi_type WHERE overture_id = '5f660837-921d-4c88-ae2c-81e112686cb0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5f660837-921d-4c88-ae2c-81e112686cb0', 'nail_salon', 0), ('5f660837-921d-4c88-ae2c-81e112686cb0', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5f6f5b47-43c3-48ec-b1d5-94d0df090611';  -- Mica&Nails
DELETE FROM overture_poi_type WHERE overture_id = '5f6f5b47-43c3-48ec-b1d5-94d0df090611';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5f6f5b47-43c3-48ec-b1d5-94d0df090611', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '5fb3706c-c60d-4ba7-bb8e-c2d027c4be94';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5fb3706c-c60d-4ba7-bb8e-c2d027c4be94', 'hairdresser', 0), ('5fb3706c-c60d-4ba7-bb8e-c2d027c4be94', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '5ffc34fb-9173-498b-9ddd-4bef68fd509d';  -- Nailsbyvanessapina
DELETE FROM overture_poi_type WHERE overture_id = '5ffc34fb-9173-498b-9ddd-4bef68fd509d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('5ffc34fb-9173-498b-9ddd-4bef68fd509d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '602e4999-741a-4c67-8fd0-a407c93ae60f';  -- Esbelt Centro de Estética e Unhas
DELETE FROM overture_poi_type WHERE overture_id = '602e4999-741a-4c67-8fd0-a407c93ae60f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('602e4999-741a-4c67-8fd0-a407c93ae60f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '604a92a7-18a7-40ab-9b76-f202033bcb89';  -- Hit Nails Academy Moscavide
DELETE FROM overture_poi_type WHERE overture_id = '604a92a7-18a7-40ab-9b76-f202033bcb89';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('604a92a7-18a7-40ab-9b76-f202033bcb89', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '60620919-25b6-4a61-92c2-31d92a08ef70';  -- Mania das unhas
DELETE FROM overture_poi_type WHERE overture_id = '60620919-25b6-4a61-92c2-31d92a08ef70';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('60620919-25b6-4a61-92c2-31d92a08ef70', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '60be28a1-7756-40ad-bb60-3898a125a4b0';  -- Patríciavidalnaildesigner
DELETE FROM overture_poi_type WHERE overture_id = '60be28a1-7756-40ad-bb60-3898a125a4b0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('60be28a1-7756-40ad-bb60-3898a125a4b0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '60e8991d-d76e-48e6-a4db-89a269adb4f4';  -- Boutique das Unhas
DELETE FROM overture_poi_type WHERE overture_id = '60e8991d-d76e-48e6-a4db-89a269adb4f4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('60e8991d-d76e-48e6-a4db-89a269adb4f4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '60fbfc5f-ef84-439d-a66e-8dbb31a60203';  -- Dam Nails Beauty
DELETE FROM overture_poi_type WHERE overture_id = '60fbfc5f-ef84-439d-a66e-8dbb31a60203';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('60fbfc5f-ef84-439d-a66e-8dbb31a60203', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '615ac6c5-2cdf-41b7-98fb-58831f35ea25';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('615ac6c5-2cdf-41b7-98fb-58831f35ea25', 'hairdresser', 0), ('615ac6c5-2cdf-41b7-98fb-58831f35ea25', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '621e9511-9c3c-439f-9500-4c84a11dbb1d';  -- Joana Rita Nails and Beauty
DELETE FROM overture_poi_type WHERE overture_id = '621e9511-9c3c-439f-9500-4c84a11dbb1d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('621e9511-9c3c-439f-9500-4c84a11dbb1d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6244f88a-0f10-40b5-8c79-20d1464f2790';  -- Vera PazNail's, Beauty and Hair
DELETE FROM overture_poi_type WHERE overture_id = '6244f88a-0f10-40b5-8c79-20d1464f2790';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6244f88a-0f10-40b5-8c79-20d1464f2790', 'nail_salon', 0), ('6244f88a-0f10-40b5-8c79-20d1464f2790', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '628ae653-0485-4b87-bfbe-67df78e6220f';  -- Filipa Nails
DELETE FROM overture_poi_type WHERE overture_id = '628ae653-0485-4b87-bfbe-67df78e6220f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('628ae653-0485-4b87-bfbe-67df78e6220f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '62966619-f711-4f25-bb38-a9eba866494f';  -- Cristina Nails
DELETE FROM overture_poi_type WHERE overture_id = '62966619-f711-4f25-bb38-a9eba866494f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('62966619-f711-4f25-bb38-a9eba866494f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '62980c03-8c58-4d31-b8c7-2a3395d9ec24';  -- Rose Nails
DELETE FROM overture_poi_type WHERE overture_id = '62980c03-8c58-4d31-b8c7-2a3395d9ec24';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('62980c03-8c58-4d31-b8c7-2a3395d9ec24', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '62fd5110-b675-4d3e-89dc-5c02f05e4d7a';  -- R'Beauty Nails
DELETE FROM overture_poi_type WHERE overture_id = '62fd5110-b675-4d3e-89dc-5c02f05e4d7a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('62fd5110-b675-4d3e-89dc-5c02f05e4d7a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6399646f-3871-4f9f-ab9b-1a74d5cf10ed';  -- O Mundo De Rita - Extensão De Pestanas E Unhas De Gel
DELETE FROM overture_poi_type WHERE overture_id = '6399646f-3871-4f9f-ab9b-1a74d5cf10ed';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6399646f-3871-4f9f-ab9b-1a74d5cf10ed', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '63e5444d-8418-4148-9aca-af4b58bef13e';  -- Marisa Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '63e5444d-8418-4148-9aca-af4b58bef13e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('63e5444d-8418-4148-9aca-af4b58bef13e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '63ffffff-343e-4f7a-80d6-a354624f3347';  -- Sara nails 21
DELETE FROM overture_poi_type WHERE overture_id = '63ffffff-343e-4f7a-80d6-a354624f3347';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('63ffffff-343e-4f7a-80d6-a354624f3347', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6415fddf-687d-467c-b1de-cbabc33ab976';  -- Marta Braga Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '6415fddf-687d-467c-b1de-cbabc33ab976';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6415fddf-687d-467c-b1de-cbabc33ab976', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '64a5c348-9c6e-43f4-8104-cf22a5f727f5';  -- Unhas Larissa
DELETE FROM overture_poi_type WHERE overture_id = '64a5c348-9c6e-43f4-8104-cf22a5f727f5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('64a5c348-9c6e-43f4-8104-cf22a5f727f5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '64b4ef1c-0ce2-4b62-87fd-8fcf5c995edf';  -- BS Nails
DELETE FROM overture_poi_type WHERE overture_id = '64b4ef1c-0ce2-4b62-87fd-8fcf5c995edf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('64b4ef1c-0ce2-4b62-87fd-8fcf5c995edf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '64f90ec5-21cc-458e-9f70-4bc83d9ffcdb';  -- Nails_Nadia
DELETE FROM overture_poi_type WHERE overture_id = '64f90ec5-21cc-458e-9f70-4bc83d9ffcdb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('64f90ec5-21cc-458e-9f70-4bc83d9ffcdb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '656f6d46-597e-44cf-9225-cb2e58687e7d';  -- Bright Nails
DELETE FROM overture_poi_type WHERE overture_id = '656f6d46-597e-44cf-9225-cb2e58687e7d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('656f6d46-597e-44cf-9225-cb2e58687e7d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '65a2ca12-bef0-4a52-ae70-5eb09995dcea';  -- Diana Nails Art
DELETE FROM overture_poi_type WHERE overture_id = '65a2ca12-bef0-4a52-ae70-5eb09995dcea';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('65a2ca12-bef0-4a52-ae70-5eb09995dcea', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '65d243dc-99a4-4928-8674-70334b9f62ed';  -- Nails by João
DELETE FROM overture_poi_type WHERE overture_id = '65d243dc-99a4-4928-8674-70334b9f62ed';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('65d243dc-99a4-4928-8674-70334b9f62ed', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '66b0a12b-f1d7-4b8f-8c7e-6d4dc95e9fad';  -- Jéssica Santos - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '66b0a12b-f1d7-4b8f-8c7e-6d4dc95e9fad';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('66b0a12b-f1d7-4b8f-8c7e-6d4dc95e9fad', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '66ddc562-a529-4e18-9144-ad78afbbed83';  -- Adélia Silva Nails Spa - São João da Madeira
DELETE FROM overture_poi_type WHERE overture_id = '66ddc562-a529-4e18-9144-ad78afbbed83';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('66ddc562-a529-4e18-9144-ad78afbbed83', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '675c6722-28a5-4061-8c0c-24d66e06fc19';  -- Angel's Nails
DELETE FROM overture_poi_type WHERE overture_id = '675c6722-28a5-4061-8c0c-24d66e06fc19';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('675c6722-28a5-4061-8c0c-24d66e06fc19', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '67962969-748d-48a6-9dd1-cf8f9ab31c13';  -- Cátia Nails
DELETE FROM overture_poi_type WHERE overture_id = '67962969-748d-48a6-9dd1-cf8f9ab31c13';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('67962969-748d-48a6-9dd1-cf8f9ab31c13', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '67a99c75-e6a8-4712-89a3-6456f6832342';  -- PureSenses Studio Nails
DELETE FROM overture_poi_type WHERE overture_id = '67a99c75-e6a8-4712-89a3-6456f6832342';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('67a99c75-e6a8-4712-89a3-6456f6832342', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '680d756f-587e-43cf-ad5e-189741c3163f';  -- Cristiana Santos Nails & Estética
DELETE FROM overture_poi_type WHERE overture_id = '680d756f-587e-43cf-ad5e-189741c3163f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('680d756f-587e-43cf-ad5e-189741c3163f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6813e55f-1986-48ee-a3e6-2a75b5c68421';  -- Patrícia Sequeira- Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '6813e55f-1986-48ee-a3e6-2a75b5c68421';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6813e55f-1986-48ee-a3e6-2a75b5c68421', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '68411bba-1492-4c46-9acf-ef60ea134e03';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('68411bba-1492-4c46-9acf-ef60ea134e03', 'hairdresser', 0), ('68411bba-1492-4c46-9acf-ef60ea134e03', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '691e06fc-78a0-4b49-8bf0-936d97946fed';  -- Nails Design by Fatyma Calado
DELETE FROM overture_poi_type WHERE overture_id = '691e06fc-78a0-4b49-8bf0-936d97946fed';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('691e06fc-78a0-4b49-8bf0-936d97946fed', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '692fcabc-5adc-4ba2-bd9c-d14cc4319595';  -- ROSA - NailArt Studio
DELETE FROM overture_poi_type WHERE overture_id = '692fcabc-5adc-4ba2-bd9c-d14cc4319595';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('692fcabc-5adc-4ba2-bd9c-d14cc4319595', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '69cdaa04-c817-444a-a078-424193934ff2';  -- Beauty Nails
DELETE FROM overture_poi_type WHERE overture_id = '69cdaa04-c817-444a-a078-424193934ff2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('69cdaa04-c817-444a-a078-424193934ff2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '69fbf9ec-1b00-4e7f-ae3e-d1f3c27c0930';  -- Beauty & Nails Studio
DELETE FROM overture_poi_type WHERE overture_id = '69fbf9ec-1b00-4e7f-ae3e-d1f3c27c0930';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('69fbf9ec-1b00-4e7f-ae3e-d1f3c27c0930', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6a3fa0bc-8985-42f9-9ed6-941c979a5855';  -- ÉS GAIA - Unhas Pestanas Sobrancelhas Depilação Limpeza de Pele
DELETE FROM overture_poi_type WHERE overture_id = '6a3fa0bc-8985-42f9-9ed6-941c979a5855';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6a3fa0bc-8985-42f9-9ed6-941c979a5855', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6ab5d949-e4c3-4222-a52f-32f9875d0fd2';  -- SofiaGuardao NailArtist
DELETE FROM overture_poi_type WHERE overture_id = '6ab5d949-e4c3-4222-a52f-32f9875d0fd2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6ab5d949-e4c3-4222-a52f-32f9875d0fd2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6ab77ea0-ea96-4a38-9644-daa9a3a3edcc';  -- D&R nails
DELETE FROM overture_poi_type WHERE overture_id = '6ab77ea0-ea96-4a38-9644-daa9a3a3edcc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6ab77ea0-ea96-4a38-9644-daa9a3a3edcc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6af48918-2b6c-4fc7-b8a9-9f13a8837e37';  -- Catarina Azevedo - Nail's Artist
DELETE FROM overture_poi_type WHERE overture_id = '6af48918-2b6c-4fc7-b8a9-9f13a8837e37';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6af48918-2b6c-4fc7-b8a9-9f13a8837e37', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6b1f351e-2ff9-45a2-9b4e-48d10c833ec5';  -- CS _ Nails Moments
DELETE FROM overture_poi_type WHERE overture_id = '6b1f351e-2ff9-45a2-9b4e-48d10c833ec5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6b1f351e-2ff9-45a2-9b4e-48d10c833ec5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6b34fe76-ba61-411e-936f-09f7b638d170';  -- Verolaine Neves | Nail Designer & Cutilagem Brasileira
DELETE FROM overture_poi_type WHERE overture_id = '6b34fe76-ba61-411e-936f-09f7b638d170';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6b34fe76-ba61-411e-936f-09f7b638d170', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6b888805-4adf-4cdb-bae3-30545f368f14';  -- Paula F. - Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '6b888805-4adf-4cdb-bae3-30545f368f14';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6b888805-4adf-4cdb-bae3-30545f368f14', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6bd58c8c-07d2-4031-8911-5e934d7cb044';  -- Nails for Us
DELETE FROM overture_poi_type WHERE overture_id = '6bd58c8c-07d2-4031-8911-5e934d7cb044';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6bd58c8c-07d2-4031-8911-5e934d7cb044', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6c276e1f-5ce6-4316-a28a-8c99cf786cca';  -- Belle Destin - Nail & Beauty House
DELETE FROM overture_poi_type WHERE overture_id = '6c276e1f-5ce6-4316-a28a-8c99cf786cca';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6c276e1f-5ce6-4316-a28a-8c99cf786cca', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6c8e588b-45d5-44c1-807e-fb84b41e866d';  -- Carla Ferreira Nails Design
DELETE FROM overture_poi_type WHERE overture_id = '6c8e588b-45d5-44c1-807e-fb84b41e866d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6c8e588b-45d5-44c1-807e-fb84b41e866d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6cae14f3-8e0e-41b0-ad7d-f3ea1fa04a36';  -- Mar & Nails
DELETE FROM overture_poi_type WHERE overture_id = '6cae14f3-8e0e-41b0-ad7d-f3ea1fa04a36';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6cae14f3-8e0e-41b0-ad7d-f3ea1fa04a36', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6ce88c75-a291-4900-b21f-97bbfb3d5b7f';  -- AS52 Salão de Beleza/ Estilismo de Unhas
DELETE FROM overture_poi_type WHERE overture_id = '6ce88c75-a291-4900-b21f-97bbfb3d5b7f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6ce88c75-a291-4900-b21f-97bbfb3d5b7f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6d1f2c5a-7466-4445-8ba7-0107fdcb9359';  -- Sunails2018
DELETE FROM overture_poi_type WHERE overture_id = '6d1f2c5a-7466-4445-8ba7-0107fdcb9359';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6d1f2c5a-7466-4445-8ba7-0107fdcb9359', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6d6245aa-63b5-48b8-af3e-4dfef458a6f8';  -- MM Nails & Estética
DELETE FROM overture_poi_type WHERE overture_id = '6d6245aa-63b5-48b8-af3e-4dfef458a6f8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6d6245aa-63b5-48b8-af3e-4dfef458a6f8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6dfd4728-fca3-46d6-ac13-f8b75d12fc95';  -- Charm Nails & Estética
DELETE FROM overture_poi_type WHERE overture_id = '6dfd4728-fca3-46d6-ac13-f8b75d12fc95';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6dfd4728-fca3-46d6-ac13-f8b75d12fc95', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6e510046-6d82-45fb-87c2-00e1a32e173a';  -- Pause4Nails by Maurilia Faria
DELETE FROM overture_poi_type WHERE overture_id = '6e510046-6d82-45fb-87c2-00e1a32e173a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6e510046-6d82-45fb-87c2-00e1a32e173a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6e555806-530b-4b5f-bb95-f234307b2597';  -- Raquel - nails design
DELETE FROM overture_poi_type WHERE overture_id = '6e555806-530b-4b5f-bb95-f234307b2597';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6e555806-530b-4b5f-bb95-f234307b2597', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6e667e16-79ba-4ae7-9e03-f1010bed7225';  -- Babinails
DELETE FROM overture_poi_type WHERE overture_id = '6e667e16-79ba-4ae7-9e03-f1010bed7225';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6e667e16-79ba-4ae7-9e03-f1010bed7225', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6eb2e668-941d-4c84-8895-dd369621e656';  -- Estúdio Lucina Faria - Unhas&Estética
DELETE FROM overture_poi_type WHERE overture_id = '6eb2e668-941d-4c84-8895-dd369621e656';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6eb2e668-941d-4c84-8895-dd369621e656', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6f26318a-c205-41f3-af6b-0005c82434ae';  -- Depil.Nails MASSAMÁ - Queluz
DELETE FROM overture_poi_type WHERE overture_id = '6f26318a-c205-41f3-af6b-0005c82434ae';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6f26318a-c205-41f3-af6b-0005c82434ae', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '6f8ed48e-c96c-40dd-8a32-0697ed71f86f';  -- Solo Unhas
DELETE FROM overture_poi_type WHERE overture_id = '6f8ed48e-c96c-40dd-8a32-0697ed71f86f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('6f8ed48e-c96c-40dd-8a32-0697ed71f86f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '70309abd-ffce-4088-9f6e-458e04e916c1';  -- ENVY Nail Art Design
DELETE FROM overture_poi_type WHERE overture_id = '70309abd-ffce-4088-9f6e-458e04e916c1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('70309abd-ffce-4088-9f6e-458e04e916c1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7044c649-fdb7-44cf-b28e-b7e81f6a0040';  -- NiceNails
DELETE FROM overture_poi_type WHERE overture_id = '7044c649-fdb7-44cf-b28e-b7e81f6a0040';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7044c649-fdb7-44cf-b28e-b7e81f6a0040', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '70492950-ed5c-477c-8b44-581f78213d3f';  -- Jewelry Nails by Andy M
DELETE FROM overture_poi_type WHERE overture_id = '70492950-ed5c-477c-8b44-581f78213d3f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('70492950-ed5c-477c-8b44-581f78213d3f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '70666c38-c176-48ec-a12e-3aa9ec662345';  -- Beautynail
DELETE FROM overture_poi_type WHERE overture_id = '70666c38-c176-48ec-a12e-3aa9ec662345';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('70666c38-c176-48ec-a12e-3aa9ec662345', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '713a9de8-9a47-4d3d-8c10-58a80144fc6d';  -- HN Hit Nails - Braga
DELETE FROM overture_poi_type WHERE overture_id = '713a9de8-9a47-4d3d-8c10-58a80144fc6d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('713a9de8-9a47-4d3d-8c10-58a80144fc6d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '71c2aae3-191a-4db6-869d-cce6b4f5d4f5';  -- Nails Atelier - Ana Vinhas
DELETE FROM overture_poi_type WHERE overture_id = '71c2aae3-191a-4db6-869d-cce6b4f5d4f5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('71c2aae3-191a-4db6-869d-cce6b4f5d4f5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '71d7b926-7436-49df-88b6-5fb130606004';  -- Libra Nails
DELETE FROM overture_poi_type WHERE overture_id = '71d7b926-7436-49df-88b6-5fb130606004';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('71d7b926-7436-49df-88b6-5fb130606004', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7207ae37-6cf4-44b0-842b-a7f7136b5178';  -- Cila Nails
DELETE FROM overture_poi_type WHERE overture_id = '7207ae37-6cf4-44b0-842b-a7f7136b5178';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7207ae37-6cf4-44b0-842b-a7f7136b5178', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7243095d-27ba-42ff-94ad-66f4b1129ba2';  -- S. V. Nails
DELETE FROM overture_poi_type WHERE overture_id = '7243095d-27ba-42ff-94ad-66f4b1129ba2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7243095d-27ba-42ff-94ad-66f4b1129ba2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '72ac2c9b-c6ef-46db-9c55-cadc0b68df08';  -- Susy Nails
DELETE FROM overture_poi_type WHERE overture_id = '72ac2c9b-c6ef-46db-9c55-cadc0b68df08';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('72ac2c9b-c6ef-46db-9c55-cadc0b68df08', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '72aea033-9fb5-4741-aafb-7278abc1c5c8';  -- Samara Jovita | Unha de gel
DELETE FROM overture_poi_type WHERE overture_id = '72aea033-9fb5-4741-aafb-7278abc1c5c8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('72aea033-9fb5-4741-aafb-7278abc1c5c8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '72cb06cf-2b31-477a-946d-8b1211aac5f5';  -- Estética Unhas Gel
DELETE FROM overture_poi_type WHERE overture_id = '72cb06cf-2b31-477a-946d-8b1211aac5f5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('72cb06cf-2b31-477a-946d-8b1211aac5f5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '72faf772-441e-4b48-85e0-5a4b8afd4385';  -- Nail'Susana
DELETE FROM overture_poi_type WHERE overture_id = '72faf772-441e-4b48-85e0-5a4b8afd4385';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('72faf772-441e-4b48-85e0-5a4b8afd4385', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '72ffe94e-5336-4fac-be95-7d9fae4d14df';  -- Mariclar Nails
DELETE FROM overture_poi_type WHERE overture_id = '72ffe94e-5336-4fac-be95-7d9fae4d14df';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('72ffe94e-5336-4fac-be95-7d9fae4d14df', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7336da0a-3fef-4689-a29f-c66f5397ba0a';  -- Petra's Nail Studio
DELETE FROM overture_poi_type WHERE overture_id = '7336da0a-3fef-4689-a29f-c66f5397ba0a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7336da0a-3fef-4689-a29f-c66f5397ba0a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7356eec2-9a1f-4e2c-93ad-a72f68c5954f';  -- MF Nails
DELETE FROM overture_poi_type WHERE overture_id = '7356eec2-9a1f-4e2c-93ad-a72f68c5954f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7356eec2-9a1f-4e2c-93ad-a72f68c5954f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '73926100-5a1f-4b50-8ade-842df11c95d8';  -- Boutique das nails
DELETE FROM overture_poi_type WHERE overture_id = '73926100-5a1f-4b50-8ade-842df11c95d8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('73926100-5a1f-4b50-8ade-842df11c95d8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '73bff4cb-5100-4e6e-adfe-825a27eba7c5';  -- Love Nails
DELETE FROM overture_poi_type WHERE overture_id = '73bff4cb-5100-4e6e-adfe-825a27eba7c5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('73bff4cb-5100-4e6e-adfe-825a27eba7c5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '73e7b60e-01ce-4d88-95cd-26a0cdc049c9';  -- Miriam nails estetica
DELETE FROM overture_poi_type WHERE overture_id = '73e7b60e-01ce-4d88-95cd-26a0cdc049c9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('73e7b60e-01ce-4d88-95cd-26a0cdc049c9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7421f83e-b3a0-4092-b039-64f75d3ca553';  -- Jessy Nails
DELETE FROM overture_poi_type WHERE overture_id = '7421f83e-b3a0-4092-b039-64f75d3ca553';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7421f83e-b3a0-4092-b039-64f75d3ca553', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7428713f-5749-4e9c-ba67-6dec2383690b';  -- Inês Carrelha - Nails & Beauty Studio
DELETE FROM overture_poi_type WHERE overture_id = '7428713f-5749-4e9c-ba67-6dec2383690b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7428713f-5749-4e9c-ba67-6dec2383690b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '744140b3-217a-48f3-afe6-06fc84941efb';  -- Marly Nails
DELETE FROM overture_poi_type WHERE overture_id = '744140b3-217a-48f3-afe6-06fc84941efb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('744140b3-217a-48f3-afe6-06fc84941efb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '746d9e72-6f0a-40f0-b1e2-460d9efea3c5';  -- Catarina's_unhas & estética
DELETE FROM overture_poi_type WHERE overture_id = '746d9e72-6f0a-40f0-b1e2-460d9efea3c5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('746d9e72-6f0a-40f0-b1e2-460d9efea3c5', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '748a8942-3047-4871-9384-f40fb7d71f11';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('748a8942-3047-4871-9384-f40fb7d71f11', 'hairdresser', 0), ('748a8942-3047-4871-9384-f40fb7d71f11', 'nail_salon', 1);
DELETE FROM overture_poi_type WHERE overture_id = '7553adb9-c8b6-4638-9a95-8f7312af47aa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7553adb9-c8b6-4638-9a95-8f7312af47aa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '755aa58e-fe61-4894-aea7-061188d0a9fb';  -- Nails 25
DELETE FROM overture_poi_type WHERE overture_id = '755aa58e-fe61-4894-aea7-061188d0a9fb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('755aa58e-fe61-4894-aea7-061188d0a9fb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '756eff93-19b1-41b1-880a-dec41ae781ec';  -- Companhia das Unhas & Spa
DELETE FROM overture_poi_type WHERE overture_id = '756eff93-19b1-41b1-880a-dec41ae781ec';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('756eff93-19b1-41b1-880a-dec41ae781ec', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '758ec1f4-0d5c-4049-8b52-1727bc062330';  -- Nails And Hair Andreia
DELETE FROM overture_poi_type WHERE overture_id = '758ec1f4-0d5c-4049-8b52-1727bc062330';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('758ec1f4-0d5c-4049-8b52-1727bc062330', 'nail_salon', 0), ('758ec1f4-0d5c-4049-8b52-1727bc062330', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '75d1ad04-6c78-4a95-89da-01c59b6331d3';  -- Elena Vozian Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '75d1ad04-6c78-4a95-89da-01c59b6331d3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('75d1ad04-6c78-4a95-89da-01c59b6331d3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '75d41c26-75ea-4270-b463-f7d6cda52e9c';  -- Isarte-Nails
DELETE FROM overture_poi_type WHERE overture_id = '75d41c26-75ea-4270-b463-f7d6cda52e9c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('75d41c26-75ea-4270-b463-f7d6cda52e9c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '769477d0-9b7a-4f9b-8d26-99567095c5a1';  -- TOP Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '769477d0-9b7a-4f9b-8d26-99567095c5a1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('769477d0-9b7a-4f9b-8d26-99567095c5a1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '76ead9e6-394f-4e31-bdf2-1eee23672e58';  -- Marta Gomes Nail Beauty
DELETE FROM overture_poi_type WHERE overture_id = '76ead9e6-394f-4e31-bdf2-1eee23672e58';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('76ead9e6-394f-4e31-bdf2-1eee23672e58', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7730f9ca-6faa-4217-a264-328a4c162ab1';  -- Ana Nails
DELETE FROM overture_poi_type WHERE overture_id = '7730f9ca-6faa-4217-a264-328a4c162ab1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7730f9ca-6faa-4217-a264-328a4c162ab1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '77518398-6166-4e67-abcf-583d928fa23b';  -- Alilover.Nailspa
DELETE FROM overture_poi_type WHERE overture_id = '77518398-6166-4e67-abcf-583d928fa23b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('77518398-6166-4e67-abcf-583d928fa23b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7777660d-ae4b-4687-8c93-16e7e25a8367';  -- Queenn Nails
DELETE FROM overture_poi_type WHERE overture_id = '7777660d-ae4b-4687-8c93-16e7e25a8367';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7777660d-ae4b-4687-8c93-16e7e25a8367', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '777f28b4-b364-4054-b495-c3d021f38186';  -- Glamour - Esteticista & NailArt
DELETE FROM overture_poi_type WHERE overture_id = '777f28b4-b364-4054-b495-c3d021f38186';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('777f28b4-b364-4054-b495-c3d021f38186', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '77963401-3774-4896-adc7-0896bc5d45e8';  -- Soraia Alfaia - Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '77963401-3774-4896-adc7-0896bc5d45e8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('77963401-3774-4896-adc7-0896bc5d45e8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '77deabc1-d667-4956-8680-acbc168d7d24';  -- S & L Nails
DELETE FROM overture_poi_type WHERE overture_id = '77deabc1-d667-4956-8680-acbc168d7d24';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('77deabc1-d667-4956-8680-acbc168d7d24', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7816a1af-99cf-44fd-844e-ced802eab9bb';  -- Paty Nails Studio
DELETE FROM overture_poi_type WHERE overture_id = '7816a1af-99cf-44fd-844e-ced802eab9bb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7816a1af-99cf-44fd-844e-ced802eab9bb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '787f9bc9-288b-4ef3-9b1b-bc8a5ad8a418';  -- My Nail's
DELETE FROM overture_poi_type WHERE overture_id = '787f9bc9-288b-4ef3-9b1b-bc8a5ad8a418';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('787f9bc9-288b-4ef3-9b1b-bc8a5ad8a418', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '78d4d521-c562-4b85-a25e-3446c28f0102';  -- Lotus Nails
DELETE FROM overture_poi_type WHERE overture_id = '78d4d521-c562-4b85-a25e-3446c28f0102';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('78d4d521-c562-4b85-a25e-3446c28f0102', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '790d14a7-9235-4665-82c6-cbfc13fcf57b';  -- Nailstudiobyflaviatavares
DELETE FROM overture_poi_type WHERE overture_id = '790d14a7-9235-4665-82c6-cbfc13fcf57b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('790d14a7-9235-4665-82c6-cbfc13fcf57b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '79547ce0-6a2b-4b8b-9060-64a566608b7d';  -- Nails Inn
DELETE FROM overture_poi_type WHERE overture_id = '79547ce0-6a2b-4b8b-9060-64a566608b7d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('79547ce0-6a2b-4b8b-9060-64a566608b7d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '79572da7-2044-485a-b00b-1b822c40a5cc';  -- Filipa Coelho- Técnica Unhas gel
DELETE FROM overture_poi_type WHERE overture_id = '79572da7-2044-485a-b00b-1b822c40a5cc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('79572da7-2044-485a-b00b-1b822c40a5cc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '79af696b-4fa7-46c0-a150-e6c6c7b83706';  -- Studio Bellas Unhas
DELETE FROM overture_poi_type WHERE overture_id = '79af696b-4fa7-46c0-a150-e6c6c7b83706';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('79af696b-4fa7-46c0-a150-e6c6c7b83706', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7a2eb1e9-28ef-4dbd-bce9-d7f842cf35a9';  -- AngelArt Nail Studio
DELETE FROM overture_poi_type WHERE overture_id = '7a2eb1e9-28ef-4dbd-bce9-d7f842cf35a9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7a2eb1e9-28ef-4dbd-bce9-d7f842cf35a9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7a367c17-c79d-4a82-8268-f23e91bf6cb0';  -- Joanail's gabinete de estética
DELETE FROM overture_poi_type WHERE overture_id = '7a367c17-c79d-4a82-8268-f23e91bf6cb0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7a367c17-c79d-4a82-8268-f23e91bf6cb0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7a4dff91-a8e5-4147-94df-cf6dab8e1fd8';  -- Cris Nails
DELETE FROM overture_poi_type WHERE overture_id = '7a4dff91-a8e5-4147-94df-cf6dab8e1fd8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7a4dff91-a8e5-4147-94df-cf6dab8e1fd8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7a6bf3e7-eaef-434e-8822-bf15d7390699';  -- Be Original Nails
DELETE FROM overture_poi_type WHERE overture_id = '7a6bf3e7-eaef-434e-8822-bf15d7390699';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7a6bf3e7-eaef-434e-8822-bf15d7390699', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7ab8ce58-4b72-4866-8310-a296f5cd6433';  -- Carmen Marques - Unhas e Estética
DELETE FROM overture_poi_type WHERE overture_id = '7ab8ce58-4b72-4866-8310-a296f5cd6433';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7ab8ce58-4b72-4866-8310-a296f5cd6433', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7acdd1b0-db05-4f42-ae7e-6ab215d14127';  -- Tatiana Sebastião Estética&Nails Design
DELETE FROM overture_poi_type WHERE overture_id = '7acdd1b0-db05-4f42-ae7e-6ab215d14127';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7acdd1b0-db05-4f42-ae7e-6ab215d14127', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7adad6af-0c66-4295-8e56-8c34346815d5';  -- Mara Divanails
DELETE FROM overture_poi_type WHERE overture_id = '7adad6af-0c66-4295-8e56-8c34346815d5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7adad6af-0c66-4295-8e56-8c34346815d5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7b661623-415d-491d-8e3c-4fe42ba23c5e';  -- NailsInVogue
DELETE FROM overture_poi_type WHERE overture_id = '7b661623-415d-491d-8e3c-4fe42ba23c5e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7b661623-415d-491d-8e3c-4fe42ba23c5e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7b6bf25e-b537-4700-a104-c0ade355a6c0';  -- Liliana Oliveira - Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '7b6bf25e-b537-4700-a104-c0ade355a6c0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7b6bf25e-b537-4700-a104-c0ade355a6c0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7b80cfc6-8cad-4d32-978f-373c74314411';  -- Denise Correia Nails
DELETE FROM overture_poi_type WHERE overture_id = '7b80cfc6-8cad-4d32-978f-373c74314411';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7b80cfc6-8cad-4d32-978f-373c74314411', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '7b85bfd8-9f05-45db-b009-a2c0bb00e350';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7b85bfd8-9f05-45db-b009-a2c0bb00e350', 'hairdresser', 0), ('7b85bfd8-9f05-45db-b009-a2c0bb00e350', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7bf17fea-a788-416e-bd6d-51de10a575aa';  -- Teresa Leite - The Nail Room
DELETE FROM overture_poi_type WHERE overture_id = '7bf17fea-a788-416e-bd6d-51de10a575aa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7bf17fea-a788-416e-bd6d-51de10a575aa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7c6c76f6-fbcd-4a17-9c06-a2647fa6b7c2';  -- FashNails Sintra
DELETE FROM overture_poi_type WHERE overture_id = '7c6c76f6-fbcd-4a17-9c06-a2647fa6b7c2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7c6c76f6-fbcd-4a17-9c06-a2647fa6b7c2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7c9e4801-a154-41c4-9c1c-716bf5586ff8';  -- Melissa Anica - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '7c9e4801-a154-41c4-9c1c-716bf5586ff8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7c9e4801-a154-41c4-9c1c-716bf5586ff8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7cb16a0e-092e-4ac4-a89f-c03500304adc';  -- Perfect Nails - Unhas de Gel em Lamego
DELETE FROM overture_poi_type WHERE overture_id = '7cb16a0e-092e-4ac4-a89f-c03500304adc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7cb16a0e-092e-4ac4-a89f-c03500304adc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7d40e80b-4026-4adb-bf21-61ea414e5e61';  -- Savage Nails
DELETE FROM overture_poi_type WHERE overture_id = '7d40e80b-4026-4adb-bf21-61ea414e5e61';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7d40e80b-4026-4adb-bf21-61ea414e5e61', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7d62f8a4-f015-4627-ba73-1b435d4a951b';  -- Sil Camillo Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '7d62f8a4-f015-4627-ba73-1b435d4a951b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7d62f8a4-f015-4627-ba73-1b435d4a951b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7d643011-7f8f-4303-8204-10daf6a01d71';  -- Beauty Lounge and Nails
DELETE FROM overture_poi_type WHERE overture_id = '7d643011-7f8f-4303-8204-10daf6a01d71';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7d643011-7f8f-4303-8204-10daf6a01d71', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7d972eca-7df2-460b-8655-5b65802ce427';  -- Angel Nails
DELETE FROM overture_poi_type WHERE overture_id = '7d972eca-7df2-460b-8655-5b65802ce427';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7d972eca-7df2-460b-8655-5b65802ce427', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7dac6ae4-3fd9-478d-b155-e9410e31ab5b';  -- TD NAILS
DELETE FROM overture_poi_type WHERE overture_id = '7dac6ae4-3fd9-478d-b155-e9410e31ab5b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7dac6ae4-3fd9-478d-b155-e9410e31ab5b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7dc314cf-dd57-4bf7-9213-64d47f200216';  -- ML Nails & Body
DELETE FROM overture_poi_type WHERE overture_id = '7dc314cf-dd57-4bf7-9213-64d47f200216';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7dc314cf-dd57-4bf7-9213-64d47f200216', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7dd95ca8-ad73-43c4-b3d5-264f207462eb';  -- Store 19 Nails
DELETE FROM overture_poi_type WHERE overture_id = '7dd95ca8-ad73-43c4-b3d5-264f207462eb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7dd95ca8-ad73-43c4-b3d5-264f207462eb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7dfc51ed-cd15-4bc5-920a-fa5da998a33c';  -- Priscilaoliveira.nails
DELETE FROM overture_poi_type WHERE overture_id = '7dfc51ed-cd15-4bc5-920a-fa5da998a33c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7dfc51ed-cd15-4bc5-920a-fa5da998a33c', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '7e0654f7-6a55-43c2-a8bd-a17f85083813';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7e0654f7-6a55-43c2-a8bd-a17f85083813', 'hairdresser', 0), ('7e0654f7-6a55-43c2-a8bd-a17f85083813', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7e0cc4b8-f9cc-4234-b50b-500e9b4a81d9';  -- Nail Gift
DELETE FROM overture_poi_type WHERE overture_id = '7e0cc4b8-f9cc-4234-b50b-500e9b4a81d9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7e0cc4b8-f9cc-4234-b50b-500e9b4a81d9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7e18c2fc-d58d-411e-9928-a4615f01068f';  -- Nails Beauty By Paula
DELETE FROM overture_poi_type WHERE overture_id = '7e18c2fc-d58d-411e-9928-a4615f01068f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7e18c2fc-d58d-411e-9928-a4615f01068f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7e8676f2-ad2c-4591-a032-e8202241bc74';  -- Estetica Anails
DELETE FROM overture_poi_type WHERE overture_id = '7e8676f2-ad2c-4591-a032-e8202241bc74';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7e8676f2-ad2c-4591-a032-e8202241bc74', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7ecc71e9-4323-48a0-b2de-e3d4543da6e2';  -- Mayara Costa Nails
DELETE FROM overture_poi_type WHERE overture_id = '7ecc71e9-4323-48a0-b2de-e3d4543da6e2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7ecc71e9-4323-48a0-b2de-e3d4543da6e2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7f4777dc-c66f-4d17-9fb5-2cabd3608b99';  -- Nails 21 - Aveiro
DELETE FROM overture_poi_type WHERE overture_id = '7f4777dc-c66f-4d17-9fb5-2cabd3608b99';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7f4777dc-c66f-4d17-9fb5-2cabd3608b99', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7f5b2adf-8009-4cb9-9c69-51d531a92e46';  -- Diamond Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '7f5b2adf-8009-4cb9-9c69-51d531a92e46';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7f5b2adf-8009-4cb9-9c69-51d531a92e46', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7f74f89b-4cdd-46a5-9945-a25bbbb50880';  -- Reflexo - Estética e Unhas
DELETE FROM overture_poi_type WHERE overture_id = '7f74f89b-4cdd-46a5-9945-a25bbbb50880';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7f74f89b-4cdd-46a5-9945-a25bbbb50880', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7f7e7d23-a43c-421d-a72e-e8c57c24b3f4';  -- Cleo Vieira Art Nails
DELETE FROM overture_poi_type WHERE overture_id = '7f7e7d23-a43c-421d-a72e-e8c57c24b3f4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7f7e7d23-a43c-421d-a72e-e8c57c24b3f4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7f863c73-d65b-482a-b8b8-693c4b26c09e';  -- Beauty Nail’s Batalha
DELETE FROM overture_poi_type WHERE overture_id = '7f863c73-d65b-482a-b8b8-693c4b26c09e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7f863c73-d65b-482a-b8b8-693c4b26c09e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7fd2c08d-3f2e-48dc-97ee-7c5c832a5e0a';  -- Sara Rôlo - Beauty & Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '7fd2c08d-3f2e-48dc-97ee-7c5c832a5e0a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7fd2c08d-3f2e-48dc-97ee-7c5c832a5e0a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '7fe978a2-b7fd-40ce-891a-1dc0865270c9';  -- Cleo Nails
DELETE FROM overture_poi_type WHERE overture_id = '7fe978a2-b7fd-40ce-891a-1dc0865270c9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('7fe978a2-b7fd-40ce-891a-1dc0865270c9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '80250670-da46-4e86-ad52-ff4a8f7c7d64';  -- Nails Susan. Unhas de gel Matosinhos.
DELETE FROM overture_poi_type WHERE overture_id = '80250670-da46-4e86-ad52-ff4a8f7c7d64';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('80250670-da46-4e86-ad52-ff4a8f7c7d64', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8032b9b8-f9ba-444f-8255-086f0925aba8';  -- Sea Nails
DELETE FROM overture_poi_type WHERE overture_id = '8032b9b8-f9ba-444f-8255-086f0925aba8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8032b9b8-f9ba-444f-8255-086f0925aba8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8060ddbb-f352-4ad6-9638-377849b0f511';  -- Ritanails&estetica
DELETE FROM overture_poi_type WHERE overture_id = '8060ddbb-f352-4ad6-9638-377849b0f511';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8060ddbb-f352-4ad6-9638-377849b0f511', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '806cc23e-794d-43f6-847d-c0587c0d133c';  -- Estética De Unhas Sweet Nails
DELETE FROM overture_poi_type WHERE overture_id = '806cc23e-794d-43f6-847d-c0587c0d133c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('806cc23e-794d-43f6-847d-c0587c0d133c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '80fedf36-afb1-48db-b595-596f5d085094';  -- Art's Nails de Tânia
DELETE FROM overture_poi_type WHERE overture_id = '80fedf36-afb1-48db-b595-596f5d085094';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('80fedf36-afb1-48db-b595-596f5d085094', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '814355ff-c7cd-46af-ad4d-3ca0690fe510';  -- Your Choice Beauty & Nails
DELETE FROM overture_poi_type WHERE overture_id = '814355ff-c7cd-46af-ad4d-3ca0690fe510';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('814355ff-c7cd-46af-ad4d-3ca0690fe510', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '81a36164-08b6-4475-ab4b-474b1726fcd6';  -- Nails Nature by Liliana
DELETE FROM overture_poi_type WHERE overture_id = '81a36164-08b6-4475-ab4b-474b1726fcd6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('81a36164-08b6-4475-ab4b-474b1726fcd6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '81c2040a-b66d-4ca5-a4d0-b94eeadc4cef';  -- Nazmin Beauty and Nails
DELETE FROM overture_poi_type WHERE overture_id = '81c2040a-b66d-4ca5-a4d0-b94eeadc4cef';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('81c2040a-b66d-4ca5-a4d0-b94eeadc4cef', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '81d98e0e-4ae3-4253-ac28-e1730489614d';  -- Nails 4 you by Sofia Rocha
DELETE FROM overture_poi_type WHERE overture_id = '81d98e0e-4ae3-4253-ac28-e1730489614d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('81d98e0e-4ae3-4253-ac28-e1730489614d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '826f6150-197b-40ba-b09d-25909ef5f507';  -- Nails Magazine
DELETE FROM overture_poi_type WHERE overture_id = '826f6150-197b-40ba-b09d-25909ef5f507';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('826f6150-197b-40ba-b09d-25909ef5f507', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '82975966-b48c-4799-a9d1-aba3f024775b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('82975966-b48c-4799-a9d1-aba3f024775b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '829a029c-9f4b-4563-9f95-6da40869cf99';  -- Just Love it Nails by Vanessa
DELETE FROM overture_poi_type WHERE overture_id = '829a029c-9f4b-4563-9f95-6da40869cf99';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('829a029c-9f4b-4563-9f95-6da40869cf99', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '82ff86a2-7499-40f0-91a3-cd5a33a3adbd';  -- Di nails Diana Mendes
DELETE FROM overture_poi_type WHERE overture_id = '82ff86a2-7499-40f0-91a3-cd5a33a3adbd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('82ff86a2-7499-40f0-91a3-cd5a33a3adbd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '832d422b-fcd7-4b57-88bd-071ad821d347';  -- Elisabete Marques - Cabelos, Barbas & Unhas
DELETE FROM overture_poi_type WHERE overture_id = '832d422b-fcd7-4b57-88bd-071ad821d347';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('832d422b-fcd7-4b57-88bd-071ad821d347', 'nail_salon', 0), ('832d422b-fcd7-4b57-88bd-071ad821d347', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '833a255f-712e-47e5-8050-ef33673bb759';  -- Nails For You
DELETE FROM overture_poi_type WHERE overture_id = '833a255f-712e-47e5-8050-ef33673bb759';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('833a255f-712e-47e5-8050-ef33673bb759', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8366e1c6-b501-426e-9ffe-a94f6ef979ee';  -- Bella Lady Estética & Nails
DELETE FROM overture_poi_type WHERE overture_id = '8366e1c6-b501-426e-9ffe-a94f6ef979ee';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8366e1c6-b501-426e-9ffe-a94f6ef979ee', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '837d663b-d03c-4c8c-bbdb-bc1fb0d8cf8e';  -- Andybeautynails
DELETE FROM overture_poi_type WHERE overture_id = '837d663b-d03c-4c8c-bbdb-bc1fb0d8cf8e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('837d663b-d03c-4c8c-bbdb-bc1fb0d8cf8e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '83a30fa4-725e-418e-98b1-de2426eb1ec3';  -- Unhas - Cristina - Evora
DELETE FROM overture_poi_type WHERE overture_id = '83a30fa4-725e-418e-98b1-de2426eb1ec3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('83a30fa4-725e-418e-98b1-de2426eb1ec3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '842b3a4b-426f-433e-8b1f-b63b05e21577';  -- Mary's Fashion Nails
DELETE FROM overture_poi_type WHERE overture_id = '842b3a4b-426f-433e-8b1f-b63b05e21577';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('842b3a4b-426f-433e-8b1f-b63b05e21577', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '842b6384-6e87-4610-964d-9c97cc68fc94';  -- Studio Nailuxe
DELETE FROM overture_poi_type WHERE overture_id = '842b6384-6e87-4610-964d-9c97cc68fc94';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('842b6384-6e87-4610-964d-9c97cc68fc94', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8440a6ee-c04e-4e50-870c-93bb6bc190a8';  -- Vânia Costa Nail designer
DELETE FROM overture_poi_type WHERE overture_id = '8440a6ee-c04e-4e50-870c-93bb6bc190a8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8440a6ee-c04e-4e50-870c-93bb6bc190a8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '84587907-1561-4756-8ed2-1781b60e8ca4';  -- Lirio Dourado - Studio Nails
DELETE FROM overture_poi_type WHERE overture_id = '84587907-1561-4756-8ed2-1781b60e8ca4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('84587907-1561-4756-8ed2-1781b60e8ca4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '84710313-3701-40db-8d0b-a880e42007dc';  -- MarNails
DELETE FROM overture_poi_type WHERE overture_id = '84710313-3701-40db-8d0b-a880e42007dc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('84710313-3701-40db-8d0b-a880e42007dc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '84a4231a-098b-41be-816f-86810be85371';  -- Quelly22 Nails
DELETE FROM overture_poi_type WHERE overture_id = '84a4231a-098b-41be-816f-86810be85371';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('84a4231a-098b-41be-816f-86810be85371', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8547e817-58b6-4128-9700-73aec580d288';  -- Lara Lopes Nails Designer
DELETE FROM overture_poi_type WHERE overture_id = '8547e817-58b6-4128-9700-73aec580d288';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8547e817-58b6-4128-9700-73aec580d288', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '85db1c25-b2c5-4c59-a276-beeee701f7da';  -- Telma Branco Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '85db1c25-b2c5-4c59-a276-beeee701f7da';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('85db1c25-b2c5-4c59-a276-beeee701f7da', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '85ea9dca-f124-477c-a0ab-8415f849840a';  -- G'nails
DELETE FROM overture_poi_type WHERE overture_id = '85ea9dca-f124-477c-a0ab-8415f849840a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('85ea9dca-f124-477c-a0ab-8415f849840a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8617e9f5-301b-4023-8f99-27627ba18a6e';  -- Nails Adry Bittencourt
DELETE FROM overture_poi_type WHERE overture_id = '8617e9f5-301b-4023-8f99-27627ba18a6e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8617e9f5-301b-4023-8f99-27627ba18a6e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8657183c-dde4-4134-854e-89abb8ad40db';  -- Mystic nails & body
DELETE FROM overture_poi_type WHERE overture_id = '8657183c-dde4-4134-854e-89abb8ad40db';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8657183c-dde4-4134-854e-89abb8ad40db', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '866ce651-fbc4-4e0a-b2a5-3d8e0fcb2817';  -- Cláudia Correia Unhas de gel
DELETE FROM overture_poi_type WHERE overture_id = '866ce651-fbc4-4e0a-b2a5-3d8e0fcb2817';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('866ce651-fbc4-4e0a-b2a5-3d8e0fcb2817', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '867f56d0-b582-4d39-9ea7-ea7e846402c0';  -- Estéticnails vera branco
DELETE FROM overture_poi_type WHERE overture_id = '867f56d0-b582-4d39-9ea7-ea7e846402c0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('867f56d0-b582-4d39-9ea7-ea7e846402c0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '868f4102-9da7-48d9-a23b-f7b9df798ce0';  -- Nails Studio
DELETE FROM overture_poi_type WHERE overture_id = '868f4102-9da7-48d9-a23b-f7b9df798ce0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('868f4102-9da7-48d9-a23b-f7b9df798ce0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '875509ab-afd2-4e91-93c6-1fbca822ec6b';  -- Susanasantos.Nails
DELETE FROM overture_poi_type WHERE overture_id = '875509ab-afd2-4e91-93c6-1fbca822ec6b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('875509ab-afd2-4e91-93c6-1fbca822ec6b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8760ba7e-cebc-4b4d-84bf-a7332a947630';  -- PipinhaNails
DELETE FROM overture_poi_type WHERE overture_id = '8760ba7e-cebc-4b4d-84bf-a7332a947630';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8760ba7e-cebc-4b4d-84bf-a7332a947630', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '876c1f9e-16f6-4294-9d9a-e6d33102ea98';  -- Maggy nail's
DELETE FROM overture_poi_type WHERE overture_id = '876c1f9e-16f6-4294-9d9a-e6d33102ea98';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('876c1f9e-16f6-4294-9d9a-e6d33102ea98', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '87794b4d-aca0-48be-8de7-a9a3ef24c0c3';  -- Mil’Unhas estética - Studio 2615
DELETE FROM overture_poi_type WHERE overture_id = '87794b4d-aca0-48be-8de7-a9a3ef24c0c3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('87794b4d-aca0-48be-8de7-a9a3ef24c0c3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '87a5ec01-0951-4bc8-b3ba-34817ca5abbc';  -- Nanda Nail & Lash Designer
DELETE FROM overture_poi_type WHERE overture_id = '87a5ec01-0951-4bc8-b3ba-34817ca5abbc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('87a5ec01-0951-4bc8-b3ba-34817ca5abbc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '885aaf43-09af-4e8b-a47e-9414bc70c466';  -- NAILS by Rany
DELETE FROM overture_poi_type WHERE overture_id = '885aaf43-09af-4e8b-a47e-9414bc70c466';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('885aaf43-09af-4e8b-a47e-9414bc70c466', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '88cc0bef-d5ad-4aa3-9093-315bb4b61a2d';  -- Unha Chique
DELETE FROM overture_poi_type WHERE overture_id = '88cc0bef-d5ad-4aa3-9093-315bb4b61a2d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('88cc0bef-d5ad-4aa3-9093-315bb4b61a2d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '88f40551-41a2-4c11-8958-ab66c78195f4';  -- Sandra Lopes - Makeup. Nails
DELETE FROM overture_poi_type WHERE overture_id = '88f40551-41a2-4c11-8958-ab66c78195f4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('88f40551-41a2-4c11-8958-ab66c78195f4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8934c8fb-ded3-4831-89df-a7abb56eacdf';  -- Ira Nails
DELETE FROM overture_poi_type WHERE overture_id = '8934c8fb-ded3-4831-89df-a7abb56eacdf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8934c8fb-ded3-4831-89df-a7abb56eacdf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '897223ef-f25d-4d30-a75b-71190019f54a';  -- NailStylist Joana Madeira
DELETE FROM overture_poi_type WHERE overture_id = '897223ef-f25d-4d30-a75b-71190019f54a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('897223ef-f25d-4d30-a75b-71190019f54a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '89ca5e0c-e716-441c-91e1-592f4758c6cf';  -- Gabriela Nails Braga
DELETE FROM overture_poi_type WHERE overture_id = '89ca5e0c-e716-441c-91e1-592f4758c6cf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('89ca5e0c-e716-441c-91e1-592f4758c6cf', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '89e7ce5d-c91a-4ad0-a00c-d8c06ca23ccd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('89e7ce5d-c91a-4ad0-a00c-d8c06ca23ccd', 'hairdresser', 0), ('89e7ce5d-c91a-4ad0-a00c-d8c06ca23ccd', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '89eff539-6659-4f97-949f-0ddcfcb32fd6';  -- Mariana Ferreira - Nails Salon
DELETE FROM overture_poi_type WHERE overture_id = '89eff539-6659-4f97-949f-0ddcfcb32fd6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('89eff539-6659-4f97-949f-0ddcfcb32fd6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8a234901-6577-4816-a9dd-996ca0c276fa';  -- Susanail's Body Look
DELETE FROM overture_poi_type WHERE overture_id = '8a234901-6577-4816-a9dd-996ca0c276fa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8a234901-6577-4816-a9dd-996ca0c276fa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8a30e7ba-e66d-4069-8316-58346c8ffe7c';  -- NailSpot by Maria José Máximo
DELETE FROM overture_poi_type WHERE overture_id = '8a30e7ba-e66d-4069-8316-58346c8ffe7c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8a30e7ba-e66d-4069-8316-58346c8ffe7c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8a3bac29-2051-4da9-b49e-749f7774285e';  -- Nails2You by ShannaNunes
DELETE FROM overture_poi_type WHERE overture_id = '8a3bac29-2051-4da9-b49e-749f7774285e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8a3bac29-2051-4da9-b49e-749f7774285e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8a54e3f7-972c-4459-b742-9544e1317ce1';  -- Sandra Pinto Nails
DELETE FROM overture_poi_type WHERE overture_id = '8a54e3f7-972c-4459-b742-9544e1317ce1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8a54e3f7-972c-4459-b742-9544e1317ce1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8a623fd3-9ab3-4bdc-8449-25a2ee216f66';  -- Bliss Esthetic & Nails
DELETE FROM overture_poi_type WHERE overture_id = '8a623fd3-9ab3-4bdc-8449-25a2ee216f66';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8a623fd3-9ab3-4bdc-8449-25a2ee216f66', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '8a6436a2-7514-4d36-8672-6bea25cfbcd8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8a6436a2-7514-4d36-8672-6bea25cfbcd8', 'hairdresser', 0), ('8a6436a2-7514-4d36-8672-6bea25cfbcd8', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8adbfd54-eb5e-491d-b136-47466875fbfa';  -- Jójó Nails
DELETE FROM overture_poi_type WHERE overture_id = '8adbfd54-eb5e-491d-b136-47466875fbfa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8adbfd54-eb5e-491d-b136-47466875fbfa', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '8af6787b-019e-4146-a668-5a806d994b9d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8af6787b-019e-4146-a668-5a806d994b9d', 'hairdresser', 0), ('8af6787b-019e-4146-a668-5a806d994b9d', 'nail_salon', 1);
DELETE FROM overture_poi_type WHERE overture_id = '8b4f7761-b889-441d-affc-a1003f58c3fa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8b4f7761-b889-441d-affc-a1003f58c3fa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8b5d469d-7028-44c8-a0f8-97c7f89dd879';  -- Nice Nails colina do sol
DELETE FROM overture_poi_type WHERE overture_id = '8b5d469d-7028-44c8-a0f8-97c7f89dd879';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8b5d469d-7028-44c8-a0f8-97c7f89dd879', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8bb72f90-cd70-410b-bccf-dae9ee80f1a8';  -- Prestige Nails
DELETE FROM overture_poi_type WHERE overture_id = '8bb72f90-cd70-410b-bccf-dae9ee80f1a8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8bb72f90-cd70-410b-bccf-dae9ee80f1a8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8bcf0a8e-c19f-41f3-a25a-65abab60b99e';  -- Teresa Barros Nails
DELETE FROM overture_poi_type WHERE overture_id = '8bcf0a8e-c19f-41f3-a25a-65abab60b99e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8bcf0a8e-c19f-41f3-a25a-65abab60b99e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8bd33a2a-ae9a-45fa-b822-a6168c1784e0';  -- Nails And Beauty
DELETE FROM overture_poi_type WHERE overture_id = '8bd33a2a-ae9a-45fa-b822-a6168c1784e0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8bd33a2a-ae9a-45fa-b822-a6168c1784e0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8bdc7d8f-03ef-423c-82d7-ffb549d64b8d';  -- Spaesthetic Nails
DELETE FROM overture_poi_type WHERE overture_id = '8bdc7d8f-03ef-423c-82d7-ffb549d64b8d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8bdc7d8f-03ef-423c-82d7-ffb549d64b8d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8be1be6a-76ec-49a3-b599-c9aff72a51bc';  -- Espaço M. Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '8be1be6a-76ec-49a3-b599-c9aff72a51bc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8be1be6a-76ec-49a3-b599-c9aff72a51bc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8c4bc98a-d822-48be-90a9-8eaa8a58a75f';  -- Raquel Abel - Makeup Artist & Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '8c4bc98a-d822-48be-90a9-8eaa8a58a75f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8c4bc98a-d822-48be-90a9-8eaa8a58a75f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8c65e9a7-6eae-4842-aa0e-66bf33a9b76f';  -- Catarina Sousa Nails e Estética 17
DELETE FROM overture_poi_type WHERE overture_id = '8c65e9a7-6eae-4842-aa0e-66bf33a9b76f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8c65e9a7-6eae-4842-aa0e-66bf33a9b76f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8cada7ba-4cd8-4003-80c1-18a7f627f63a';  -- CS Nails and Beauty
DELETE FROM overture_poi_type WHERE overture_id = '8cada7ba-4cd8-4003-80c1-18a7f627f63a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8cada7ba-4cd8-4003-80c1-18a7f627f63a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8d3efc8a-4bb4-4679-b1e2-4faa5da7e9f6';  -- Ana Nails House
DELETE FROM overture_poi_type WHERE overture_id = '8d3efc8a-4bb4-4679-b1e2-4faa5da7e9f6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8d3efc8a-4bb4-4679-b1e2-4faa5da7e9f6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8d55dc71-1740-40b3-8d4e-429eeea9b519';  -- Lk'snails
DELETE FROM overture_poi_type WHERE overture_id = '8d55dc71-1740-40b3-8d4e-429eeea9b519';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8d55dc71-1740-40b3-8d4e-429eeea9b519', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8d6960bc-f6c3-46fb-a87c-d3e0ecdb377c';  -- AC Nails Divine by Anabela
DELETE FROM overture_poi_type WHERE overture_id = '8d6960bc-f6c3-46fb-a87c-d3e0ecdb377c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8d6960bc-f6c3-46fb-a87c-d3e0ecdb377c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8d6aaf1f-e065-4fc8-adb2-ccf3421fe5c9';  -- Mara Ribeiro Nails&Esthetic
DELETE FROM overture_poi_type WHERE overture_id = '8d6aaf1f-e065-4fc8-adb2-ccf3421fe5c9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8d6aaf1f-e065-4fc8-adb2-ccf3421fe5c9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8db91e2a-a693-4a14-86ad-4376efc43742';  -- Patricia Correia Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '8db91e2a-a693-4a14-86ad-4376efc43742';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8db91e2a-a693-4a14-86ad-4376efc43742', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8de3dd7a-e260-4ba1-a200-d371933c7319';  -- Adriana Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '8de3dd7a-e260-4ba1-a200-d371933c7319';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8de3dd7a-e260-4ba1-a200-d371933c7319', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8de7bee8-ad94-437c-adc1-9dc2a4ef3a11';  -- Chic Nails
DELETE FROM overture_poi_type WHERE overture_id = '8de7bee8-ad94-437c-adc1-9dc2a4ef3a11';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8de7bee8-ad94-437c-adc1-9dc2a4ef3a11', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8e1b0fd1-ae99-48f9-9faf-07f5860b83ae';  -- Nails by Sónia Oliveira
DELETE FROM overture_poi_type WHERE overture_id = '8e1b0fd1-ae99-48f9-9faf-07f5860b83ae';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8e1b0fd1-ae99-48f9-9faf-07f5860b83ae', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8e2af6ec-d956-4f6e-96d9-caf7071b7f2a';  -- Lalia Nails
DELETE FROM overture_poi_type WHERE overture_id = '8e2af6ec-d956-4f6e-96d9-caf7071b7f2a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8e2af6ec-d956-4f6e-96d9-caf7071b7f2a', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '8e353245-fcd0-4e78-adb6-406a3bb2b21e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8e353245-fcd0-4e78-adb6-406a3bb2b21e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8e775f50-7b7c-490c-8745-498bc95b16e8';  -- Exotic Nails de Tânia Martins
DELETE FROM overture_poi_type WHERE overture_id = '8e775f50-7b7c-490c-8745-498bc95b16e8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8e775f50-7b7c-490c-8745-498bc95b16e8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8f2c2de1-f987-4ee5-bfcc-e45a2675b7e7';  -- Clau Nails
DELETE FROM overture_poi_type WHERE overture_id = '8f2c2de1-f987-4ee5-bfcc-e45a2675b7e7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8f2c2de1-f987-4ee5-bfcc-e45a2675b7e7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8f472889-cd05-45af-b837-cf3788b174a9';  -- Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '8f472889-cd05-45af-b837-cf3788b174a9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8f472889-cd05-45af-b837-cf3788b174a9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8f5bf29d-4c8e-452c-8cc0-2fea69d15ad2';  -- Dc Nails
DELETE FROM overture_poi_type WHERE overture_id = '8f5bf29d-4c8e-452c-8cc0-2fea69d15ad2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8f5bf29d-4c8e-452c-8cc0-2fea69d15ad2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8fa2a90f-dd5f-4d75-93a4-0b26a8551673';  -- Espaço Cubanails
DELETE FROM overture_poi_type WHERE overture_id = '8fa2a90f-dd5f-4d75-93a4-0b26a8551673';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8fa2a90f-dd5f-4d75-93a4-0b26a8551673', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '8fa68d16-1b44-4bd3-9875-6fc1cc3ea66a';  -- Rose Nails
DELETE FROM overture_poi_type WHERE overture_id = '8fa68d16-1b44-4bd3-9875-6fc1cc3ea66a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('8fa68d16-1b44-4bd3-9875-6fc1cc3ea66a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '90600120-d8d0-4d04-8d83-949d15a13cd8';  -- O Atelier - Nail Art
DELETE FROM overture_poi_type WHERE overture_id = '90600120-d8d0-4d04-8d83-949d15a13cd8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('90600120-d8d0-4d04-8d83-949d15a13cd8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '907a54d9-2f55-4127-86d7-c717f8517a06';  -- Unhas de gel Cláudia Brás
DELETE FROM overture_poi_type WHERE overture_id = '907a54d9-2f55-4127-86d7-c717f8517a06';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('907a54d9-2f55-4127-86d7-c717f8517a06', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '908f6afc-a0a9-4bae-9c6c-626773cf8825';  -- Happy NaiLs
DELETE FROM overture_poi_type WHERE overture_id = '908f6afc-a0a9-4bae-9c6c-626773cf8825';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('908f6afc-a0a9-4bae-9c6c-626773cf8825', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '90ca03f8-0fa3-47e7-9f20-166355cd63d3';  -- Castle Nails
DELETE FROM overture_poi_type WHERE overture_id = '90ca03f8-0fa3-47e7-9f20-166355cd63d3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('90ca03f8-0fa3-47e7-9f20-166355cd63d3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '90ecbf7d-0128-4cef-9490-d330a02b50a8';  -- Serena Nail Pro
DELETE FROM overture_poi_type WHERE overture_id = '90ecbf7d-0128-4cef-9490-d330a02b50a8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('90ecbf7d-0128-4cef-9490-d330a02b50a8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '910417e2-6470-4bff-aaf0-253d836df1c3';  -- Your Choice Beauty & Nails
DELETE FROM overture_poi_type WHERE overture_id = '910417e2-6470-4bff-aaf0-253d836df1c3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('910417e2-6470-4bff-aaf0-253d836df1c3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '91cb4329-4c1f-454a-9ab2-303a0fc0aedb';  -- Cristalnails
DELETE FROM overture_poi_type WHERE overture_id = '91cb4329-4c1f-454a-9ab2-303a0fc0aedb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('91cb4329-4c1f-454a-9ab2-303a0fc0aedb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '91efb6f4-bdd8-47bd-a929-c49b39565226';  -- Marta Vieira Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = '91efb6f4-bdd8-47bd-a929-c49b39565226';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('91efb6f4-bdd8-47bd-a929-c49b39565226', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '926108f4-06bf-4444-8fb1-0ce9acc2c860';  -- Nails By Isabel Correia
DELETE FROM overture_poi_type WHERE overture_id = '926108f4-06bf-4444-8fb1-0ce9acc2c860';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('926108f4-06bf-4444-8fb1-0ce9acc2c860', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '92a7e15c-2686-4298-a9c1-463cdc278c02';  -- LTX Nails
DELETE FROM overture_poi_type WHERE overture_id = '92a7e15c-2686-4298-a9c1-463cdc278c02';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('92a7e15c-2686-4298-a9c1-463cdc278c02', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9320ad82-0a46-4b07-bfff-cdd5bb678b4a';  -- Ana Fernandes Nail Design
DELETE FROM overture_poi_type WHERE overture_id = '9320ad82-0a46-4b07-bfff-cdd5bb678b4a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9320ad82-0a46-4b07-bfff-cdd5bb678b4a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '93590c4a-5f8d-4a9c-9f17-ba7ce89eaaa9';  -- Nails NN - Unhas de Gel e Verniz Gel Figueira da Foz
DELETE FROM overture_poi_type WHERE overture_id = '93590c4a-5f8d-4a9c-9f17-ba7ce89eaaa9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('93590c4a-5f8d-4a9c-9f17-ba7ce89eaaa9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '937dc73d-bf8c-4749-90f0-e0325a079cc5';  -- Martha.Studio Nails Estetic
DELETE FROM overture_poi_type WHERE overture_id = '937dc73d-bf8c-4749-90f0-e0325a079cc5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('937dc73d-bf8c-4749-90f0-e0325a079cc5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '93e260f9-754b-4f32-960d-3e434356fa66';  -- Lúcia Nails & Estética
DELETE FROM overture_poi_type WHERE overture_id = '93e260f9-754b-4f32-960d-3e434356fa66';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('93e260f9-754b-4f32-960d-3e434356fa66', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '93eb95d1-88d5-47cf-a620-5032e0be0ff1';  -- Elegant Nails & Beleza Zen
DELETE FROM overture_poi_type WHERE overture_id = '93eb95d1-88d5-47cf-a620-5032e0be0ff1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('93eb95d1-88d5-47cf-a620-5032e0be0ff1', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '93f275a6-ba4f-4968-9b21-1934b7517a55';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('93f275a6-ba4f-4968-9b21-1934b7517a55', 'hairdresser', 0), ('93f275a6-ba4f-4968-9b21-1934b7517a55', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '93f72006-a4d0-4798-afe0-448eca6d5570';  -- CatiaNails
DELETE FROM overture_poi_type WHERE overture_id = '93f72006-a4d0-4798-afe0-448eca6d5570';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('93f72006-a4d0-4798-afe0-448eca6d5570', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '940ca55e-5589-4a3b-82eb-7169e1618309';  -- goldnails - Amadora
DELETE FROM overture_poi_type WHERE overture_id = '940ca55e-5589-4a3b-82eb-7169e1618309';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('940ca55e-5589-4a3b-82eb-7169e1618309', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '942a440c-9ede-4ce4-bfce-07ac398239ab';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('942a440c-9ede-4ce4-bfce-07ac398239ab', 'hairdresser', 0), ('942a440c-9ede-4ce4-bfce-07ac398239ab', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '946b3556-4a20-4bd4-b2c5-59017f14f608';  -- Sweet Nails For You
DELETE FROM overture_poi_type WHERE overture_id = '946b3556-4a20-4bd4-b2c5-59017f14f608';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('946b3556-4a20-4bd4-b2c5-59017f14f608', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9485f14f-0ec5-41f4-b80c-99270e3b9470';  -- Artist Liliana R Nails and Makeup
DELETE FROM overture_poi_type WHERE overture_id = '9485f14f-0ec5-41f4-b80c-99270e3b9470';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9485f14f-0ec5-41f4-b80c-99270e3b9470', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '956559f7-004c-4529-bcb9-163cbb437bb6';  -- Oceano Estética e nails
DELETE FROM overture_poi_type WHERE overture_id = '956559f7-004c-4529-bcb9-163cbb437bb6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('956559f7-004c-4529-bcb9-163cbb437bb6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '96742663-ac0f-4ccf-99d3-d7af6fe01852';  -- "Kristine Lux" Nail & Eyelash Extension Salon - Academy
DELETE FROM overture_poi_type WHERE overture_id = '96742663-ac0f-4ccf-99d3-d7af6fe01852';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('96742663-ac0f-4ccf-99d3-d7af6fe01852', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '96b633de-ca2e-4343-9f9c-99bfdcad863f';  -- Nails CarinaOliveira
DELETE FROM overture_poi_type WHERE overture_id = '96b633de-ca2e-4343-9f9c-99bfdcad863f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('96b633de-ca2e-4343-9f9c-99bfdcad863f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '96be592a-7c25-4caa-ac64-7cfb57f4992f';  -- Nails Celiaboo
DELETE FROM overture_poi_type WHERE overture_id = '96be592a-7c25-4caa-ac64-7cfb57f4992f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('96be592a-7c25-4caa-ac64-7cfb57f4992f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '96cf3e3f-5c2b-439a-bcd0-355f12446707';  -- Mica Nails for you
DELETE FROM overture_poi_type WHERE overture_id = '96cf3e3f-5c2b-439a-bcd0-355f12446707';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('96cf3e3f-5c2b-439a-bcd0-355f12446707', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '96d6d905-2335-4887-9150-f3446bb0deb8';  -- Cassia Pires Estética & Nails
DELETE FROM overture_poi_type WHERE overture_id = '96d6d905-2335-4887-9150-f3446bb0deb8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('96d6d905-2335-4887-9150-f3446bb0deb8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '971d8a05-81fd-4143-8219-1b58effebbc5';  -- Nilza Nails
DELETE FROM overture_poi_type WHERE overture_id = '971d8a05-81fd-4143-8219-1b58effebbc5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('971d8a05-81fd-4143-8219-1b58effebbc5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9743d80b-ac6e-4ffd-bc2e-98c19b3f5c66';  -- SM Nails
DELETE FROM overture_poi_type WHERE overture_id = '9743d80b-ac6e-4ffd-bc2e-98c19b3f5c66';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9743d80b-ac6e-4ffd-bc2e-98c19b3f5c66', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '979be186-6ef6-453c-a727-aa625852ea45';  -- GL Nails
DELETE FROM overture_poi_type WHERE overture_id = '979be186-6ef6-453c-a727-aa625852ea45';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('979be186-6ef6-453c-a727-aa625852ea45', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '982ebc1c-d9b3-4279-ac9d-3fdf69745f31';  -- Ge Nails
DELETE FROM overture_poi_type WHERE overture_id = '982ebc1c-d9b3-4279-ac9d-3fdf69745f31';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('982ebc1c-d9b3-4279-ac9d-3fdf69745f31', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '984657f7-91e2-4b6e-9004-4afbe7c5383b';  -- pikifeiteiranails
DELETE FROM overture_poi_type WHERE overture_id = '984657f7-91e2-4b6e-9004-4afbe7c5383b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('984657f7-91e2-4b6e-9004-4afbe7c5383b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '98e01d58-b806-4ae7-aec7-9fe664b3356e';  -- Susana Passos • Nail Studio
DELETE FROM overture_poi_type WHERE overture_id = '98e01d58-b806-4ae7-aec7-9fe664b3356e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('98e01d58-b806-4ae7-aec7-9fe664b3356e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '98ec4e4f-5273-4b77-aae1-b9417ea0b76a';  -- Rute Dias Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '98ec4e4f-5273-4b77-aae1-b9417ea0b76a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('98ec4e4f-5273-4b77-aae1-b9417ea0b76a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9987dc3c-eecf-4f05-a0e8-db81eb3a0714';  -- Vip Nails Portimão
DELETE FROM overture_poi_type WHERE overture_id = '9987dc3c-eecf-4f05-a0e8-db81eb3a0714';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9987dc3c-eecf-4f05-a0e8-db81eb3a0714', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9993fb69-3510-48f9-beae-f47df8c7ff2f';  -- RS Nails
DELETE FROM overture_poi_type WHERE overture_id = '9993fb69-3510-48f9-beae-f47df8c7ff2f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9993fb69-3510-48f9-beae-f47df8c7ff2f', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '9a2b3330-61ea-46cf-bfce-1dc2accbb5d6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9a2b3330-61ea-46cf-bfce-1dc2accbb5d6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9a4025c1-d12e-467d-9ce6-1abf8f1c0e31';  -- Núria Isabel - Nail & Lash Designer
DELETE FROM overture_poi_type WHERE overture_id = '9a4025c1-d12e-467d-9ce6-1abf8f1c0e31';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9a4025c1-d12e-467d-9ce6-1abf8f1c0e31', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9a8de839-b82f-4781-ba9d-e1538d3be1c8';  -- Dream Nails
DELETE FROM overture_poi_type WHERE overture_id = '9a8de839-b82f-4781-ba9d-e1538d3be1c8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9a8de839-b82f-4781-ba9d-e1538d3be1c8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9a8f14cc-b76d-499d-b723-82104e3aa233';  -- Nail's By Caty Almeida
DELETE FROM overture_poi_type WHERE overture_id = '9a8f14cc-b76d-499d-b723-82104e3aa233';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9a8f14cc-b76d-499d-b723-82104e3aa233', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9a9fc46a-c73b-4d45-a4cd-7dfbb7101fd6';  -- Chocolate Nail
DELETE FROM overture_poi_type WHERE overture_id = '9a9fc46a-c73b-4d45-a4cd-7dfbb7101fd6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9a9fc46a-c73b-4d45-a4cd-7dfbb7101fd6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9afe7fe3-361f-4a07-8d77-99c6127770ad';  -- Estética&Nails Liliana Cardoso
DELETE FROM overture_poi_type WHERE overture_id = '9afe7fe3-361f-4a07-8d77-99c6127770ad';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9afe7fe3-361f-4a07-8d77-99c6127770ad', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = '9b0cdc0b-7985-47d1-8d98-d60db051239c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9b0cdc0b-7985-47d1-8d98-d60db051239c', 'hairdresser', 0), ('9b0cdc0b-7985-47d1-8d98-d60db051239c', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9b7ae700-504d-467e-9d70-9fb02e19c7e3';  -- Indigo Nailsalon by Natasha Krasnova
DELETE FROM overture_poi_type WHERE overture_id = '9b7ae700-504d-467e-9d70-9fb02e19c7e3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9b7ae700-504d-467e-9d70-9fb02e19c7e3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9b8734d3-f60f-4bd6-ab0c-e0506b0cfa50';  -- Goddess Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = '9b8734d3-f60f-4bd6-ab0c-e0506b0cfa50';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9b8734d3-f60f-4bd6-ab0c-e0506b0cfa50', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9bb2804a-8a3c-4733-8144-62b39e080c18';  -- Saralascas Nails
DELETE FROM overture_poi_type WHERE overture_id = '9bb2804a-8a3c-4733-8144-62b39e080c18';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9bb2804a-8a3c-4733-8144-62b39e080c18', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9bf109f5-2cf4-45af-9a58-b1c5c5234fa9';  -- Mayara Pitombeira Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '9bf109f5-2cf4-45af-9a58-b1c5c5234fa9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9bf109f5-2cf4-45af-9a58-b1c5c5234fa9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9bffb439-8095-4cc4-b2cc-bae794835596';  -- Cátia filipa Nails
DELETE FROM overture_poi_type WHERE overture_id = '9bffb439-8095-4cc4-b2cc-bae794835596';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9bffb439-8095-4cc4-b2cc-bae794835596', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9c258fb6-1a32-4543-8cfd-3f7043afc35b';  -- StravaganZZa ,nail art
DELETE FROM overture_poi_type WHERE overture_id = '9c258fb6-1a32-4543-8cfd-3f7043afc35b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9c258fb6-1a32-4543-8cfd-3f7043afc35b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9c3100d3-dbdb-4742-8c54-d22f68476eb5';  -- Só Unhas
DELETE FROM overture_poi_type WHERE overture_id = '9c3100d3-dbdb-4742-8c54-d22f68476eb5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9c3100d3-dbdb-4742-8c54-d22f68476eb5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9c547553-2df1-4a39-bf2e-6fb66bb152db';  -- Tânia Chic Nails
DELETE FROM overture_poi_type WHERE overture_id = '9c547553-2df1-4a39-bf2e-6fb66bb152db';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9c547553-2df1-4a39-bf2e-6fb66bb152db', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9c61904a-c6ec-4db9-8d2f-0cf7510289c8';  -- LLR Beauty Nails
DELETE FROM overture_poi_type WHERE overture_id = '9c61904a-c6ec-4db9-8d2f-0cf7510289c8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9c61904a-c6ec-4db9-8d2f-0cf7510289c8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9ce1021b-f5a7-4643-8a3b-9d55157cf6ce';  -- Joana Madureira Nails e spa
DELETE FROM overture_poi_type WHERE overture_id = '9ce1021b-f5a7-4643-8a3b-9d55157cf6ce';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9ce1021b-f5a7-4643-8a3b-9d55157cf6ce', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9d138f87-797f-40d7-961d-953290fb43e3';  -- Ariely Unhas Amadora
DELETE FROM overture_poi_type WHERE overture_id = '9d138f87-797f-40d7-961d-953290fb43e3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9d138f87-797f-40d7-961d-953290fb43e3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9d75da86-5e91-439c-8776-fd535270eace';  -- Micaela Nail's
DELETE FROM overture_poi_type WHERE overture_id = '9d75da86-5e91-439c-8776-fd535270eace';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9d75da86-5e91-439c-8776-fd535270eace', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9d77444f-9aa8-490f-a6e3-b928a2d63fd8';  -- Débora Rodrigues Nail Saloon Monchique
DELETE FROM overture_poi_type WHERE overture_id = '9d77444f-9aa8-490f-a6e3-b928a2d63fd8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9d77444f-9aa8-490f-a6e3-b928a2d63fd8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9dc054d2-f5c3-45b1-9fc2-a0f6028b1398';  -- Golden Beauty Estetica Unhas e Massagem
DELETE FROM overture_poi_type WHERE overture_id = '9dc054d2-f5c3-45b1-9fc2-a0f6028b1398';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9dc054d2-f5c3-45b1-9fc2-a0f6028b1398', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9dc0d9c5-d6f3-493f-aa2b-aaaff11c508a';  -- Studio Nails
DELETE FROM overture_poi_type WHERE overture_id = '9dc0d9c5-d6f3-493f-aa2b-aaaff11c508a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9dc0d9c5-d6f3-493f-aa2b-aaaff11c508a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9e757021-75ec-468c-b53e-9fced9df73f4';  -- Carolina Nunes • Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '9e757021-75ec-468c-b53e-9fced9df73f4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9e757021-75ec-468c-b53e-9fced9df73f4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9e855fbe-f1fb-4715-81c4-58085907f746';  -- Nails Beauty
DELETE FROM overture_poi_type WHERE overture_id = '9e855fbe-f1fb-4715-81c4-58085907f746';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9e855fbe-f1fb-4715-81c4-58085907f746', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9ea45a77-247a-43c3-bc77-9e9b1b35b68a';  -- Claudy Nails - Unhas de Gel
DELETE FROM overture_poi_type WHERE overture_id = '9ea45a77-247a-43c3-bc77-9e9b1b35b68a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9ea45a77-247a-43c3-bc77-9e9b1b35b68a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9ec9f6f7-f386-48e0-8120-63e5230fd9e6';  -- B'nails
DELETE FROM overture_poi_type WHERE overture_id = '9ec9f6f7-f386-48e0-8120-63e5230fd9e6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9ec9f6f7-f386-48e0-8120-63e5230fd9e6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9ecfd827-d7ae-418b-8868-accbc1a59a5c';  -- Star Nails
DELETE FROM overture_poi_type WHERE overture_id = '9ecfd827-d7ae-418b-8868-accbc1a59a5c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9ecfd827-d7ae-418b-8868-accbc1a59a5c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9ee84a2a-7cc8-4f07-a557-938ce0f6a163';  -- Marta Body & Nails
DELETE FROM overture_poi_type WHERE overture_id = '9ee84a2a-7cc8-4f07-a557-938ce0f6a163';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9ee84a2a-7cc8-4f07-a557-938ce0f6a163', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = '9fbc7082-39e9-4ca0-b723-fe2ad2e2d298';  -- Femi - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = '9fbc7082-39e9-4ca0-b723-fe2ad2e2d298';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('9fbc7082-39e9-4ca0-b723-fe2ad2e2d298', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a00f6258-6b7d-439b-83ff-18c5b6f414df';  -- Daniela dos Santos Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a00f6258-6b7d-439b-83ff-18c5b6f414df';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a00f6258-6b7d-439b-83ff-18c5b6f414df', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a012cc73-c935-4e06-967b-aef9f12afa04';  -- Maine Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'a012cc73-c935-4e06-967b-aef9f12afa04';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a012cc73-c935-4e06-967b-aef9f12afa04', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = 'a0d0db77-fd16-4773-8b72-941b2af015fc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a0d0db77-fd16-4773-8b72-941b2af015fc', 'hairdresser', 0), ('a0d0db77-fd16-4773-8b72-941b2af015fc', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a14cddf0-f747-4244-8591-bfa0c41be30a';  -- MNC Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a14cddf0-f747-4244-8591-bfa0c41be30a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a14cddf0-f747-4244-8591-bfa0c41be30a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a15e137a-5c8a-43ac-93e4-02883ee07309';  -- Mariana Nails&Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'a15e137a-5c8a-43ac-93e4-02883ee07309';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a15e137a-5c8a-43ac-93e4-02883ee07309', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a17bd05d-da3f-438d-82f1-a66e6aa98651';  -- Rasta.nails
DELETE FROM overture_poi_type WHERE overture_id = 'a17bd05d-da3f-438d-82f1-a66e6aa98651';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a17bd05d-da3f-438d-82f1-a66e6aa98651', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a1b778c5-e26b-4c2f-a85b-8663c2c03528';  -- Natural Nails Centro Estético
DELETE FROM overture_poi_type WHERE overture_id = 'a1b778c5-e26b-4c2f-a85b-8663c2c03528';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a1b778c5-e26b-4c2f-a85b-8663c2c03528', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a1d484bb-1eb6-4cb9-83f8-ee89e4494d31';  -- Elisagraziinails
DELETE FROM overture_poi_type WHERE overture_id = 'a1d484bb-1eb6-4cb9-83f8-ee89e4494d31';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a1d484bb-1eb6-4cb9-83f8-ee89e4494d31', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a1e13091-17a5-46d3-befb-d5d130e49530';  -- Glamour Art Nails - Porto
DELETE FROM overture_poi_type WHERE overture_id = 'a1e13091-17a5-46d3-befb-d5d130e49530';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a1e13091-17a5-46d3-befb-d5d130e49530', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a2931a9b-002c-41da-bdba-3d3940fac8f8';  -- Tania Kurilova / Nails Designer
DELETE FROM overture_poi_type WHERE overture_id = 'a2931a9b-002c-41da-bdba-3d3940fac8f8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a2931a9b-002c-41da-bdba-3d3940fac8f8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a2d1bcb2-7096-499f-a9eb-7b4c0bd4a304';  -- Clara Verónica Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = 'a2d1bcb2-7096-499f-a9eb-7b4c0bd4a304';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a2d1bcb2-7096-499f-a9eb-7b4c0bd4a304', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a3629cb5-113b-4196-8908-c556ba9a64e7';  -- Natur Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a3629cb5-113b-4196-8908-c556ba9a64e7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a3629cb5-113b-4196-8908-c556ba9a64e7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a3d2a4ca-2808-4f37-a495-270180a42f98';  -- Unhas & Co.
DELETE FROM overture_poi_type WHERE overture_id = 'a3d2a4ca-2808-4f37-a495-270180a42f98';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a3d2a4ca-2808-4f37-a495-270180a42f98', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a3e40557-78db-42f7-8a7d-3e9a39152f8e';  -- Beauty&Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a3e40557-78db-42f7-8a7d-3e9a39152f8e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a3e40557-78db-42f7-8a7d-3e9a39152f8e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a403227a-fbaf-4f96-b46b-33cf209e0bcc';  -- Duquesa Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a403227a-fbaf-4f96-b46b-33cf209e0bcc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a403227a-fbaf-4f96-b46b-33cf209e0bcc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a40b6e8d-f076-47e3-a710-33565cf7161f';  -- Nail Atelier
DELETE FROM overture_poi_type WHERE overture_id = 'a40b6e8d-f076-47e3-a710-33565cf7161f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a40b6e8d-f076-47e3-a710-33565cf7161f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a40fae27-1279-437e-ad6e-a3442c1e3bc3';  -- Bella Nails By Gessica Madeira
DELETE FROM overture_poi_type WHERE overture_id = 'a40fae27-1279-437e-ad6e-a3442c1e3bc3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a40fae27-1279-437e-ad6e-a3442c1e3bc3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a456bbb6-34eb-487c-92c6-97f33419e818';  -- Alexia Coelho Unhas | Fafe
DELETE FROM overture_poi_type WHERE overture_id = 'a456bbb6-34eb-487c-92c6-97f33419e818';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a456bbb6-34eb-487c-92c6-97f33419e818', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a49b1727-1cd5-405c-aa78-232f04f9c681';  -- Sitio das Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'a49b1727-1cd5-405c-aa78-232f04f9c681';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a49b1727-1cd5-405c-aa78-232f04f9c681', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a49b8bd7-0b73-4543-8859-66263d3fda6f';  -- Laura Nails Almada
DELETE FROM overture_poi_type WHERE overture_id = 'a49b8bd7-0b73-4543-8859-66263d3fda6f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a49b8bd7-0b73-4543-8859-66263d3fda6f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a4e2f13d-b8da-48b3-bbc8-4d2bbee85bc4';  -- AR Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a4e2f13d-b8da-48b3-bbc8-4d2bbee85bc4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a4e2f13d-b8da-48b3-bbc8-4d2bbee85bc4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a51ba6f5-5345-4918-b4ef-ca03941a8ba3';  -- Tânia Mota - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'a51ba6f5-5345-4918-b4ef-ca03941a8ba3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a51ba6f5-5345-4918-b4ef-ca03941a8ba3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a5da3cdb-eb02-4bc7-87d8-21642ad3cc2c';  -- Evidence Nail´s Beauty & Care
DELETE FROM overture_poi_type WHERE overture_id = 'a5da3cdb-eb02-4bc7-87d8-21642ad3cc2c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a5da3cdb-eb02-4bc7-87d8-21642ad3cc2c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a5dce8a3-58e5-4ec1-b07e-537ac2090790';  -- My Look By Ama Nails and Spa
DELETE FROM overture_poi_type WHERE overture_id = 'a5dce8a3-58e5-4ec1-b07e-537ac2090790';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a5dce8a3-58e5-4ec1-b07e-537ac2090790', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a60f244b-c31d-4a7e-a0cb-195e81f30a22';  -- Filipa Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'a60f244b-c31d-4a7e-a0cb-195e81f30a22';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a60f244b-c31d-4a7e-a0cb-195e81f30a22', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a6520b49-e765-4a09-9009-b18ca170c722';  -- Different Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a6520b49-e765-4a09-9009-b18ca170c722';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a6520b49-e765-4a09-9009-b18ca170c722', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a674b168-29b5-44ad-97fc-adbcf05e62c6';  -- Nails Lab - Adriana Gomes Nails Pro
DELETE FROM overture_poi_type WHERE overture_id = 'a674b168-29b5-44ad-97fc-adbcf05e62c6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a674b168-29b5-44ad-97fc-adbcf05e62c6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a68dfa89-aba1-4d2f-aa0d-a544f001956f';  -- Nails By Suraya Costa
DELETE FROM overture_poi_type WHERE overture_id = 'a68dfa89-aba1-4d2f-aa0d-a544f001956f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a68dfa89-aba1-4d2f-aa0d-a544f001956f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a6e0d345-5ebe-49a3-bf49-dc9c4e9c9ddf';  -- Cheila Pais Nail's & Estetica
DELETE FROM overture_poi_type WHERE overture_id = 'a6e0d345-5ebe-49a3-bf49-dc9c4e9c9ddf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a6e0d345-5ebe-49a3-bf49-dc9c4e9c9ddf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a70c868c-c90a-48d3-b164-d62c3f70802c';  -- Ruby Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a70c868c-c90a-48d3-b164-d62c3f70802c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a70c868c-c90a-48d3-b164-d62c3f70802c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a7270a53-fdb1-4583-b68a-cbb653736129';  -- 2Beauty - Unhas, Pestanas, Sobracelhas
DELETE FROM overture_poi_type WHERE overture_id = 'a7270a53-fdb1-4583-b68a-cbb653736129';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a7270a53-fdb1-4583-b68a-cbb653736129', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a7865365-3340-491c-b86b-e8831737e2b5';  -- Kool Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a7865365-3340-491c-b86b-e8831737e2b5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a7865365-3340-491c-b86b-e8831737e2b5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a8292b07-b21e-4b87-835a-1a73564f64e2';  -- Fabinails.
DELETE FROM overture_poi_type WHERE overture_id = 'a8292b07-b21e-4b87-835a-1a73564f64e2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a8292b07-b21e-4b87-835a-1a73564f64e2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a82e6639-9377-4a71-8529-533941ceb529';  -- Carol nails
DELETE FROM overture_poi_type WHERE overture_id = 'a82e6639-9377-4a71-8529-533941ceb529';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a82e6639-9377-4a71-8529-533941ceb529', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a84e9d89-ceb6-4fac-bcf2-622313aeaddd';  -- Ame Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a84e9d89-ceb6-4fac-bcf2-622313aeaddd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a84e9d89-ceb6-4fac-bcf2-622313aeaddd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a8750814-27af-49c2-85e7-6650ed0a9517';  -- Perfect Nails Bruna Jesus
DELETE FROM overture_poi_type WHERE overture_id = 'a8750814-27af-49c2-85e7-6650ed0a9517';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a8750814-27af-49c2-85e7-6650ed0a9517', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a8b7582f-466e-4f07-93e2-0b90db6ba7ef';  -- SilvyNails By Pestanas
DELETE FROM overture_poi_type WHERE overture_id = 'a8b7582f-466e-4f07-93e2-0b90db6ba7ef';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a8b7582f-466e-4f07-93e2-0b90db6ba7ef', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a8da517b-e883-4c62-97eb-dfc42bdf691f';  -- Patrícia Vitoriano Make up /Nails Design/ Estética
DELETE FROM overture_poi_type WHERE overture_id = 'a8da517b-e883-4c62-97eb-dfc42bdf691f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a8da517b-e883-4c62-97eb-dfc42bdf691f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a8e9a0da-512d-441c-9360-aad9597ec12d';  -- Cilinha Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a8e9a0da-512d-441c-9360-aad9597ec12d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a8e9a0da-512d-441c-9360-aad9597ec12d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a905a9dd-03c6-4a6f-bc9e-c808d5779265';  -- Luxus Nails Styling - Beauty Boutique
DELETE FROM overture_poi_type WHERE overture_id = 'a905a9dd-03c6-4a6f-bc9e-c808d5779265';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a905a9dd-03c6-4a6f-bc9e-c808d5779265', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = 'a930a045-f672-44bc-a3bb-f0968949367c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a930a045-f672-44bc-a3bb-f0968949367c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a94cc328-11eb-4c66-838a-91691b994649';  -- Beauty & Nails Space
DELETE FROM overture_poi_type WHERE overture_id = 'a94cc328-11eb-4c66-838a-91691b994649';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a94cc328-11eb-4c66-838a-91691b994649', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a9512d59-e9b8-42e9-9213-eea3726da5a7';  -- Beauty Nail's By Ana
DELETE FROM overture_poi_type WHERE overture_id = 'a9512d59-e9b8-42e9-9213-eea3726da5a7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a9512d59-e9b8-42e9-9213-eea3726da5a7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a9554fc1-9104-40c5-a36a-38e0b8561c53';  -- Marlène Rodrigues Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a9554fc1-9104-40c5-a36a-38e0b8561c53';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a9554fc1-9104-40c5-a36a-38e0b8561c53', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a9a6bae9-a33b-43e3-bfd0-14ccbc1aa99e';  -- Cin Chica Nails
DELETE FROM overture_poi_type WHERE overture_id = 'a9a6bae9-a33b-43e3-bfd0-14ccbc1aa99e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a9a6bae9-a33b-43e3-bfd0-14ccbc1aa99e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a9a9d2c0-5025-4f5d-82da-3c36cb6fe36c';  -- NewFace Nailstylist
DELETE FROM overture_poi_type WHERE overture_id = 'a9a9d2c0-5025-4f5d-82da-3c36cb6fe36c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a9a9d2c0-5025-4f5d-82da-3c36cb6fe36c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'a9df280b-e8d8-4d75-aa61-165a2a51caf2';  -- LiNails (Liliana Machado)
DELETE FROM overture_poi_type WHERE overture_id = 'a9df280b-e8d8-4d75-aa61-165a2a51caf2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('a9df280b-e8d8-4d75-aa61-165a2a51caf2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aa032ba7-b8ca-40dc-bb4f-180ec4cfc60c';  -- Catarina Marques- Body and Nails Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'aa032ba7-b8ca-40dc-bb4f-180ec4cfc60c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aa032ba7-b8ca-40dc-bb4f-180ec4cfc60c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aa73ad0c-4f04-4193-af6c-ccc1e3214db7';  -- Raquel Faria Nails
DELETE FROM overture_poi_type WHERE overture_id = 'aa73ad0c-4f04-4193-af6c-ccc1e3214db7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aa73ad0c-4f04-4193-af6c-ccc1e3214db7', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = 'aa854e49-44a6-4f47-b1e0-bfeff8cc0825';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aa854e49-44a6-4f47-b1e0-bfeff8cc0825', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aa94daac-8c12-4aae-8db2-a5c65c365202';  -- Patrícia Cunha - Nails & Hair
DELETE FROM overture_poi_type WHERE overture_id = 'aa94daac-8c12-4aae-8db2-a5c65c365202';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aa94daac-8c12-4aae-8db2-a5c65c365202', 'nail_salon', 0), ('aa94daac-8c12-4aae-8db2-a5c65c365202', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aa966dfa-1e84-4b0a-8f21-3c6158a19227';  -- Express Nails Agualva Shopping
DELETE FROM overture_poi_type WHERE overture_id = 'aa966dfa-1e84-4b0a-8f21-3c6158a19227';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aa966dfa-1e84-4b0a-8f21-3c6158a19227', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aa9994d0-2191-44f3-9fc1-e98669d1e9a4';  -- Pretty Nails by Lia Ferreira
DELETE FROM overture_poi_type WHERE overture_id = 'aa9994d0-2191-44f3-9fc1-e98669d1e9a4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aa9994d0-2191-44f3-9fc1-e98669d1e9a4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aaa16720-676f-49ad-b71f-6619c6fe4299';  -- Salomé Amaral Nails
DELETE FROM overture_poi_type WHERE overture_id = 'aaa16720-676f-49ad-b71f-6619c6fe4299';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aaa16720-676f-49ad-b71f-6619c6fe4299', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aabd0161-e175-4c84-abba-5c7346dc2388';  -- As nails da Marisol
DELETE FROM overture_poi_type WHERE overture_id = 'aabd0161-e175-4c84-abba-5c7346dc2388';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aabd0161-e175-4c84-abba-5c7346dc2388', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ab9a23df-26e1-42d5-a8a9-ef1563af75a7';  -- Sofianails
DELETE FROM overture_poi_type WHERE overture_id = 'ab9a23df-26e1-42d5-a8a9-ef1563af75a7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ab9a23df-26e1-42d5-a8a9-ef1563af75a7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'acd3180b-7588-4384-af05-3ed94608fa47';  -- HN Hit Nails
DELETE FROM overture_poi_type WHERE overture_id = 'acd3180b-7588-4384-af05-3ed94608fa47';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('acd3180b-7588-4384-af05-3ed94608fa47', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ad052f70-97f5-4c30-b307-a55e4480a784';  -- Nails by IC
DELETE FROM overture_poi_type WHERE overture_id = 'ad052f70-97f5-4c30-b307-a55e4480a784';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ad052f70-97f5-4c30-b307-a55e4480a784', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ad13e578-79bf-4b19-a65c-cd1d279750c3';  -- Catarina Villaça Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ad13e578-79bf-4b19-a65c-cd1d279750c3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ad13e578-79bf-4b19-a65c-cd1d279750c3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ad265782-acf2-4ef5-a9bb-e9d7bab82dcf';  -- Filipa Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ad265782-acf2-4ef5-a9bb-e9d7bab82dcf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ad265782-acf2-4ef5-a9bb-e9d7bab82dcf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ad8e605e-fefb-45ca-baac-6d1080e84fec';  -- Roberta Moreira - Eyebows and Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'ad8e605e-fefb-45ca-baac-6d1080e84fec';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ad8e605e-fefb-45ca-baac-6d1080e84fec', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ad9110bb-4a85-416b-9421-5e9ce052f78d';  -- ISNails
DELETE FROM overture_poi_type WHERE overture_id = 'ad9110bb-4a85-416b-9421-5e9ce052f78d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ad9110bb-4a85-416b-9421-5e9ce052f78d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ad97c380-2225-4238-b7b9-8636f706d4a4';  -- MSNails
DELETE FROM overture_poi_type WHERE overture_id = 'ad97c380-2225-4238-b7b9-8636f706d4a4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ad97c380-2225-4238-b7b9-8636f706d4a4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'adc1ea0e-b34e-46db-b850-d7aeeb96d39b';  -- Patrícia Nails
DELETE FROM overture_poi_type WHERE overture_id = 'adc1ea0e-b34e-46db-b850-d7aeeb96d39b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('adc1ea0e-b34e-46db-b850-d7aeeb96d39b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ae532cf9-c2a2-4b9f-b253-862aa3e120b9';  -- Ny Fashion Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ae532cf9-c2a2-4b9f-b253-862aa3e120b9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ae532cf9-c2a2-4b9f-b253-862aa3e120b9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ae7eb172-e9ec-41d0-bc01-e3b50b22cf45';  -- Lesley Beauty and Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ae7eb172-e9ec-41d0-bc01-e3b50b22cf45';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ae7eb172-e9ec-41d0-bc01-e3b50b22cf45', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aefecd35-28d5-443d-9300-b7f5042c9ca5';  -- NG Nails
DELETE FROM overture_poi_type WHERE overture_id = 'aefecd35-28d5-443d-9300-b7f5042c9ca5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aefecd35-28d5-443d-9300-b7f5042c9ca5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aeffc8bf-6989-4171-ba56-daa90d13335d';  -- Glam Nails By Carla Nascimento
DELETE FROM overture_poi_type WHERE overture_id = 'aeffc8bf-6989-4171-ba56-daa90d13335d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aeffc8bf-6989-4171-ba56-daa90d13335d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'af33d996-ccaf-4562-895a-c997d1d70796';  -- Spirit4Nails
DELETE FROM overture_poi_type WHERE overture_id = 'af33d996-ccaf-4562-895a-c997d1d70796';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('af33d996-ccaf-4562-895a-c997d1d70796', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'af5f89a5-cf56-4ae2-b629-ddefffa7b77f';  -- ViiNails
DELETE FROM overture_poi_type WHERE overture_id = 'af5f89a5-cf56-4ae2-b629-ddefffa7b77f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('af5f89a5-cf56-4ae2-b629-ddefffa7b77f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'af71cc9c-dad4-4004-b8a6-090c9df7011c';  -- B13 - Estética e Unhas de Gel
DELETE FROM overture_poi_type WHERE overture_id = 'af71cc9c-dad4-4004-b8a6-090c9df7011c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('af71cc9c-dad4-4004-b8a6-090c9df7011c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'af7c28cc-e6d1-49c1-98d7-f5eace2872b1';  -- Mónica Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'af7c28cc-e6d1-49c1-98d7-f5eace2872b1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('af7c28cc-e6d1-49c1-98d7-f5eace2872b1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'af81befc-729f-4b75-a92e-73bf362fdb32';  -- Body Nails
DELETE FROM overture_poi_type WHERE overture_id = 'af81befc-729f-4b75-a92e-73bf362fdb32';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('af81befc-729f-4b75-a92e-73bf362fdb32', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'afd913d8-f15b-413b-80dc-e2e2b2ad6633';  -- Sweet Dreams - Atelier de unhas
DELETE FROM overture_poi_type WHERE overture_id = 'afd913d8-f15b-413b-80dc-e2e2b2ad6633';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('afd913d8-f15b-413b-80dc-e2e2b2ad6633', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'aff086cf-23ef-40ab-b8f6-69a87546709e';  -- Patricia Brito nail artist
DELETE FROM overture_poi_type WHERE overture_id = 'aff086cf-23ef-40ab-b8f6-69a87546709e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('aff086cf-23ef-40ab-b8f6-69a87546709e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b035da87-5efd-42b6-acc1-d75b402955a7';  -- Sara Gomes Estilismo de unhas
DELETE FROM overture_poi_type WHERE overture_id = 'b035da87-5efd-42b6-acc1-d75b402955a7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b035da87-5efd-42b6-acc1-d75b402955a7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b0876fae-609d-4fe8-93df-f53df9f4414e';  -- Body Design Estética e unhas
DELETE FROM overture_poi_type WHERE overture_id = 'b0876fae-609d-4fe8-93df-f53df9f4414e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b0876fae-609d-4fe8-93df-f53df9f4414e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b0a482c1-7788-4a4b-abc1-bd3aadc722cb';  -- Susi Nails - Estética e Unhas de Gel
DELETE FROM overture_poi_type WHERE overture_id = 'b0a482c1-7788-4a4b-abc1-bd3aadc722cb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b0a482c1-7788-4a4b-abc1-bd3aadc722cb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b135f3d8-356c-4d0c-869d-072ef20b4f83';  -- NGA - Nails&Glamour
DELETE FROM overture_poi_type WHERE overture_id = 'b135f3d8-356c-4d0c-869d-072ef20b4f83';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b135f3d8-356c-4d0c-869d-072ef20b4f83', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b16dc31f-cd94-475f-9c27-74161012f24f';  -- Ewe nails
DELETE FROM overture_poi_type WHERE overture_id = 'b16dc31f-cd94-475f-9c27-74161012f24f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b16dc31f-cd94-475f-9c27-74161012f24f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b18f61e9-1dc6-43b8-93aa-ccd45d0e939e';  -- Legs And Nails
DELETE FROM overture_poi_type WHERE overture_id = 'b18f61e9-1dc6-43b8-93aa-ccd45d0e939e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b18f61e9-1dc6-43b8-93aa-ccd45d0e939e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b1c07b2b-37d8-4f4c-84b3-893201bb9b41';  -- Dani Nails Design
DELETE FROM overture_poi_type WHERE overture_id = 'b1c07b2b-37d8-4f4c-84b3-893201bb9b41';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b1c07b2b-37d8-4f4c-84b3-893201bb9b41', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b1f171c1-c6ae-4f81-bfaf-8d35ab945741';  -- Adriana Estética & Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'b1f171c1-c6ae-4f81-bfaf-8d35ab945741';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b1f171c1-c6ae-4f81-bfaf-8d35ab945741', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b232416b-f8dd-45f3-8a67-aff4dcf99673';  -- Gold Nails - BrunaVieira
DELETE FROM overture_poi_type WHERE overture_id = 'b232416b-f8dd-45f3-8a67-aff4dcf99673';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b232416b-f8dd-45f3-8a67-aff4dcf99673', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b2398309-1cb7-492a-8e99-418a97c4c044';  -- Camila Oliveira Beauty Academy | Extensão de Pestanas, unhas e sobrancelhas em Fatima
DELETE FROM overture_poi_type WHERE overture_id = 'b2398309-1cb7-492a-8e99-418a97c4c044';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b2398309-1cb7-492a-8e99-418a97c4c044', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b2d38c66-c5be-4fc5-9e3d-ddf53ab5fac0';  -- Nail & Body Spa
DELETE FROM overture_poi_type WHERE overture_id = 'b2d38c66-c5be-4fc5-9e3d-ddf53ab5fac0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b2d38c66-c5be-4fc5-9e3d-ddf53ab5fac0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b31c8c10-193f-4e36-a0cf-680867dedb97';  -- Chérie Nails Beauty & Spa
DELETE FROM overture_poi_type WHERE overture_id = 'b31c8c10-193f-4e36-a0cf-680867dedb97';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b31c8c10-193f-4e36-a0cf-680867dedb97', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b329c69e-c9d0-4e76-b4bb-edcbc42eec70';  -- Bety Nails e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'b329c69e-c9d0-4e76-b4bb-edcbc42eec70';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b329c69e-c9d0-4e76-b4bb-edcbc42eec70', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b390b469-006c-43a1-95af-a6807f8c36a3';  -- Marlene Pereira Unhas de Gel
DELETE FROM overture_poi_type WHERE overture_id = 'b390b469-006c-43a1-95af-a6807f8c36a3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b390b469-006c-43a1-95af-a6807f8c36a3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b40ac4be-0faa-4377-8417-a10dd5bd89e5';  -- Isabel Freitas Nails
DELETE FROM overture_poi_type WHERE overture_id = 'b40ac4be-0faa-4377-8417-a10dd5bd89e5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b40ac4be-0faa-4377-8417-a10dd5bd89e5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b47ba40b-9ff4-441d-9da5-6ee611e03af0';  -- Cristina Brito Massagista de Estética- Manicura e Pedicura
DELETE FROM overture_poi_type WHERE overture_id = 'b47ba40b-9ff4-441d-9da5-6ee611e03af0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b47ba40b-9ff4-441d-9da5-6ee611e03af0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b4884e0b-5abf-426b-a91f-a3fe288b22b5';  -- Nails Clinic & Spa
DELETE FROM overture_poi_type WHERE overture_id = 'b4884e0b-5abf-426b-a91f-a3fe288b22b5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b4884e0b-5abf-426b-a91f-a3fe288b22b5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b48c6b7e-77e5-415d-878b-8df29d7e40cd';  -- Mara Pires Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'b48c6b7e-77e5-415d-878b-8df29d7e40cd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b48c6b7e-77e5-415d-878b-8df29d7e40cd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b4d146eb-30ee-4b08-b408-62ba3fd6c583';  -- Anita Marques Nails e Marisa Rosendo Makeup
DELETE FROM overture_poi_type WHERE overture_id = 'b4d146eb-30ee-4b08-b408-62ba3fd6c583';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b4d146eb-30ee-4b08-b408-62ba3fd6c583', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b552cbef-d8fb-44db-a143-aafeb8ebcd6a';  -- M Studio Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'b552cbef-d8fb-44db-a143-aafeb8ebcd6a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b552cbef-d8fb-44db-a143-aafeb8ebcd6a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b56d6ac4-879d-4545-818a-b151d3fb2ab8';  -- Cat - nailtech & aesthetics
DELETE FROM overture_poi_type WHERE overture_id = 'b56d6ac4-879d-4545-818a-b151d3fb2ab8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b56d6ac4-879d-4545-818a-b151d3fb2ab8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b5726bdc-a12e-488c-af7a-36d8a3fde9fa';  -- RakeNails
DELETE FROM overture_poi_type WHERE overture_id = 'b5726bdc-a12e-488c-af7a-36d8a3fde9fa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b5726bdc-a12e-488c-af7a-36d8a3fde9fa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b5f9e6e8-2115-4288-9d1b-8536fc6762cf';  -- Nails Zulmira
DELETE FROM overture_poi_type WHERE overture_id = 'b5f9e6e8-2115-4288-9d1b-8536fc6762cf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b5f9e6e8-2115-4288-9d1b-8536fc6762cf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b6007402-3879-4763-9ea1-5ad1765b2066';  -- Cristina Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'b6007402-3879-4763-9ea1-5ad1765b2066';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b6007402-3879-4763-9ea1-5ad1765b2066', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b67e064a-b1c7-44ae-807c-6058d2d404be';  -- Unhas de Gel Carcavelos
DELETE FROM overture_poi_type WHERE overture_id = 'b67e064a-b1c7-44ae-807c-6058d2d404be';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b67e064a-b1c7-44ae-807c-6058d2d404be', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b69c7037-a836-4b35-8b00-209dabbf7b05';  -- ASB Nails
DELETE FROM overture_poi_type WHERE overture_id = 'b69c7037-a836-4b35-8b00-209dabbf7b05';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b69c7037-a836-4b35-8b00-209dabbf7b05', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b6b53e10-1e1e-4af8-a061-aa31883cd775';  -- Aline Santana Nail
DELETE FROM overture_poi_type WHERE overture_id = 'b6b53e10-1e1e-4af8-a061-aa31883cd775';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b6b53e10-1e1e-4af8-a061-aa31883cd775', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b6d3ffc5-e819-4561-a7e2-974aa8b67be6';  -- Ju Nails Spa
DELETE FROM overture_poi_type WHERE overture_id = 'b6d3ffc5-e819-4561-a7e2-974aa8b67be6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b6d3ffc5-e819-4561-a7e2-974aa8b67be6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b709f810-c4fd-4a3f-9ef3-abc60cd78448';  -- AR Nails&Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'b709f810-c4fd-4a3f-9ef3-abc60cd78448';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b709f810-c4fd-4a3f-9ef3-abc60cd78448', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b739db52-247e-4da7-9dc2-d371e22c763e';  -- DC Nails&Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'b739db52-247e-4da7-9dc2-d371e22c763e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b739db52-247e-4da7-9dc2-d371e22c763e', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = 'b7d46932-6cdb-4fb6-9562-01909a1357b0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b7d46932-6cdb-4fb6-9562-01909a1357b0', 'tattoo', 0), ('b7d46932-6cdb-4fb6-9562-01909a1357b0', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b89b0285-f829-46b0-9de0-cdddfff185e3';  -- SS Nails - Soraia Sousa
DELETE FROM overture_poi_type WHERE overture_id = 'b89b0285-f829-46b0-9de0-cdddfff185e3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b89b0285-f829-46b0-9de0-cdddfff185e3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b8acf690-24e1-4cb7-b0e1-5662f0b20096';  -- Vnails sahra
DELETE FROM overture_poi_type WHERE overture_id = 'b8acf690-24e1-4cb7-b0e1-5662f0b20096';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b8acf690-24e1-4cb7-b0e1-5662f0b20096', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b91f7593-7aec-48d6-a6a2-2bbadc40ce6b';  -- Nails by Rosmarie
DELETE FROM overture_poi_type WHERE overture_id = 'b91f7593-7aec-48d6-a6a2-2bbadc40ce6b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b91f7593-7aec-48d6-a6a2-2bbadc40ce6b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b96d0d20-5c15-470f-ae8b-081e7eaa4af8';  -- Love to Nails by Raquel Rocha
DELETE FROM overture_poi_type WHERE overture_id = 'b96d0d20-5c15-470f-ae8b-081e7eaa4af8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b96d0d20-5c15-470f-ae8b-081e7eaa4af8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b98a9dca-c43d-4d45-a684-c2c3f4e13f8f';  -- Unhas & Gadunhas
DELETE FROM overture_poi_type WHERE overture_id = 'b98a9dca-c43d-4d45-a684-c2c3f4e13f8f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b98a9dca-c43d-4d45-a684-c2c3f4e13f8f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'b9a3c3f8-f1ec-434b-a2a2-697eb2a7322c';  -- Tatiana Unhas, Estética e Microblading
DELETE FROM overture_poi_type WHERE overture_id = 'b9a3c3f8-f1ec-434b-a2a2-697eb2a7322c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('b9a3c3f8-f1ec-434b-a2a2-697eb2a7322c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ba405389-f325-440e-b1f2-a75d76babeb6';  -- CrisNails - Unhas de Gel, extensão de pestanas, estética e formação
DELETE FROM overture_poi_type WHERE overture_id = 'ba405389-f325-440e-b1f2-a75d76babeb6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ba405389-f325-440e-b1f2-a75d76babeb6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ba7a1ada-0d09-45ab-afa2-8a7a6a323b3e';  -- Susana Lúcio Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'ba7a1ada-0d09-45ab-afa2-8a7a6a323b3e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ba7a1ada-0d09-45ab-afa2-8a7a6a323b3e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'baa72ab7-8583-4f67-8e3f-4214149fd209';  -- Thehouseofnails Casa das Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'baa72ab7-8583-4f67-8e3f-4214149fd209';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('baa72ab7-8583-4f67-8e3f-4214149fd209', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bab3de32-f443-4611-96f3-8e087a81d366';  -- Nails by Lily
DELETE FROM overture_poi_type WHERE overture_id = 'bab3de32-f443-4611-96f3-8e087a81d366';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bab3de32-f443-4611-96f3-8e087a81d366', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bb0f1207-f6f1-41aa-bb83-0621d7097c5b';  -- Nails Studio
DELETE FROM overture_poi_type WHERE overture_id = 'bb0f1207-f6f1-41aa-bb83-0621d7097c5b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bb0f1207-f6f1-41aa-bb83-0621d7097c5b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bba6a936-dccb-4258-b565-d5cff15f95fd';  -- Oficina das Unhas Cabelo e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'bba6a936-dccb-4258-b565-d5cff15f95fd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bba6a936-dccb-4258-b565-d5cff15f95fd', 'nail_salon', 0), ('bba6a936-dccb-4258-b565-d5cff15f95fd', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bbe52e89-9338-458a-8b32-749daefa55d9';  -- SS Nails
DELETE FROM overture_poi_type WHERE overture_id = 'bbe52e89-9338-458a-8b32-749daefa55d9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bbe52e89-9338-458a-8b32-749daefa55d9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bbe8cb5d-8fc8-4268-86c8-4467d33f71ac';  -- Nails Carol - 2A4D
DELETE FROM overture_poi_type WHERE overture_id = 'bbe8cb5d-8fc8-4268-86c8-4467d33f71ac';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bbe8cb5d-8fc8-4268-86c8-4467d33f71ac', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bbff0e18-7f5d-4d18-8d59-e943908dd9a8';  -- Sandra Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'bbff0e18-7f5d-4d18-8d59-e943908dd9a8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bbff0e18-7f5d-4d18-8d59-e943908dd9a8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bc48cca2-8526-4d98-9744-15dcdbb072ad';  -- Flor de Lotus Unhas&Estética
DELETE FROM overture_poi_type WHERE overture_id = 'bc48cca2-8526-4d98-9744-15dcdbb072ad';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bc48cca2-8526-4d98-9744-15dcdbb072ad', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bc4c1342-65ec-4472-bc35-4364ab377662';  -- Borges Bruna Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'bc4c1342-65ec-4472-bc35-4364ab377662';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bc4c1342-65ec-4472-bc35-4364ab377662', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bc798476-653d-448e-af38-e59a4aae0791';  -- MarinaSilva Nails
DELETE FROM overture_poi_type WHERE overture_id = 'bc798476-653d-448e-af38-e59a4aae0791';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bc798476-653d-448e-af38-e59a4aae0791', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bcabd233-3bcd-4586-8f4b-67a2841faf15';  -- Boutique das Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'bcabd233-3bcd-4586-8f4b-67a2841faf15';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bcabd233-3bcd-4586-8f4b-67a2841faf15', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bce4c6a2-6a8e-4149-b0c4-b96d91f4e210';  -- Luciana Nails
DELETE FROM overture_poi_type WHERE overture_id = 'bce4c6a2-6a8e-4149-b0c4-b96d91f4e210';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bce4c6a2-6a8e-4149-b0c4-b96d91f4e210', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bd7c94bb-a037-4e23-b0ec-c22ed621482e';  -- Andrea Nails
DELETE FROM overture_poi_type WHERE overture_id = 'bd7c94bb-a037-4e23-b0ec-c22ed621482e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bd7c94bb-a037-4e23-b0ec-c22ed621482e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bdef8d4a-75a8-47a8-bfcd-2f6d1c603f21';  -- Bloom Nails By Sofia Macedo
DELETE FROM overture_poi_type WHERE overture_id = 'bdef8d4a-75a8-47a8-bfcd-2f6d1c603f21';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bdef8d4a-75a8-47a8-bfcd-2f6d1c603f21', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'be34b700-e33a-4288-a9fb-1f8f8113be59';  -- Sónia Machado Nails
DELETE FROM overture_poi_type WHERE overture_id = 'be34b700-e33a-4288-a9fb-1f8f8113be59';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('be34b700-e33a-4288-a9fb-1f8f8113be59', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'be750fb8-66db-4c32-9ec6-cb0c99110dc1';  -- Juliana Nails
DELETE FROM overture_poi_type WHERE overture_id = 'be750fb8-66db-4c32-9ec6-cb0c99110dc1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('be750fb8-66db-4c32-9ec6-cb0c99110dc1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'be7788a7-1b7f-4df1-904b-e2901ebcd401';  -- Gabinete Estética - House Nails
DELETE FROM overture_poi_type WHERE overture_id = 'be7788a7-1b7f-4df1-904b-e2901ebcd401';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('be7788a7-1b7f-4df1-904b-e2901ebcd401', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bea71896-0a40-4e89-905d-e4ffdd983c5c';  -- Mariza Souza Makeup & Nails
DELETE FROM overture_poi_type WHERE overture_id = 'bea71896-0a40-4e89-905d-e4ffdd983c5c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bea71896-0a40-4e89-905d-e4ffdd983c5c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'beb9af9c-7300-48cf-9002-bca9e8522e98';  -- BRUNA Silveira - UNHAS
DELETE FROM overture_poi_type WHERE overture_id = 'beb9af9c-7300-48cf-9002-bca9e8522e98';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('beb9af9c-7300-48cf-9002-bca9e8522e98', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bf6da10e-0629-4222-89b8-1252c8337387';  -- M & M Nails E Hair
DELETE FROM overture_poi_type WHERE overture_id = 'bf6da10e-0629-4222-89b8-1252c8337387';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bf6da10e-0629-4222-89b8-1252c8337387', 'nail_salon', 0), ('bf6da10e-0629-4222-89b8-1252c8337387', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bfa5cbf2-4e98-4af9-a092-a4c0c29e5b09';  -- Vera Pereira Nail Designer & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'bfa5cbf2-4e98-4af9-a092-a4c0c29e5b09';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bfa5cbf2-4e98-4af9-a092-a4c0c29e5b09', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'bfbfdc9a-79fc-4349-860c-dfe9545df96c';  -- Rosana Nails
DELETE FROM overture_poi_type WHERE overture_id = 'bfbfdc9a-79fc-4349-860c-dfe9545df96c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('bfbfdc9a-79fc-4349-860c-dfe9545df96c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c025eebb-f998-4c58-87be-fe38d571990b';  -- Unhas A Brasileira
DELETE FROM overture_poi_type WHERE overture_id = 'c025eebb-f998-4c58-87be-fe38d571990b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c025eebb-f998-4c58-87be-fe38d571990b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c0377e35-1823-4b72-9533-4fc87fde1dc3';  -- Ana Barreira Nails studio
DELETE FROM overture_poi_type WHERE overture_id = 'c0377e35-1823-4b72-9533-4fc87fde1dc3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c0377e35-1823-4b72-9533-4fc87fde1dc3', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = 'c03b9fcf-7400-40e9-aac4-b3f2940aaf40';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c03b9fcf-7400-40e9-aac4-b3f2940aaf40', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c05d679c-1cff-4d99-b4d0-b8180c1cffb0';  -- Nails First
DELETE FROM overture_poi_type WHERE overture_id = 'c05d679c-1cff-4d99-b4d0-b8180c1cffb0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c05d679c-1cff-4d99-b4d0-b8180c1cffb0', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = 'c0907500-0f02-4fcb-bb90-ea69a5b01d72';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c0907500-0f02-4fcb-bb90-ea69a5b01d72', 'hairdresser', 0), ('c0907500-0f02-4fcb-bb90-ea69a5b01d72', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c0da0c83-a0b6-4b28-a7e1-3678712b2680';  -- Charme Studio - NailStylist & Design de Cláudia Oliveira
DELETE FROM overture_poi_type WHERE overture_id = 'c0da0c83-a0b6-4b28-a7e1-3678712b2680';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c0da0c83-a0b6-4b28-a7e1-3678712b2680', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c0e69226-5ceb-4b30-baa7-0c22605a068a';  -- Danielly Gonçalves unhas de Gel e estética
DELETE FROM overture_poi_type WHERE overture_id = 'c0e69226-5ceb-4b30-baa7-0c22605a068a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c0e69226-5ceb-4b30-baa7-0c22605a068a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c0ff7e23-45ea-4da3-8ef2-ac3760fb5ef1';  -- Atelier Gigel Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c0ff7e23-45ea-4da3-8ef2-ac3760fb5ef1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c0ff7e23-45ea-4da3-8ef2-ac3760fb5ef1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c12da1a0-b25b-4a38-a848-39d5269c41a0';  -- Ângela Pinto - Estética e Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'c12da1a0-b25b-4a38-a848-39d5269c41a0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c12da1a0-b25b-4a38-a848-39d5269c41a0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c16f10fe-1c50-4b20-9c4b-4187408d8f76';  -- Sparkling Nails Portimão
DELETE FROM overture_poi_type WHERE overture_id = 'c16f10fe-1c50-4b20-9c4b-4187408d8f76';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c16f10fe-1c50-4b20-9c4b-4187408d8f76', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c184ea0e-5b32-4521-9e05-5b889b398158';  -- Bellas Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'c184ea0e-5b32-4521-9e05-5b889b398158';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c184ea0e-5b32-4521-9e05-5b889b398158', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c1a86bfa-f88c-4962-87db-d1c961110cf8';  -- MJ Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c1a86bfa-f88c-4962-87db-d1c961110cf8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c1a86bfa-f88c-4962-87db-d1c961110cf8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c1c8d280-f721-4ee2-a194-6309167dbdb2';  -- Studio Morena Nail's by Cleide Pires
DELETE FROM overture_poi_type WHERE overture_id = 'c1c8d280-f721-4ee2-a194-6309167dbdb2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c1c8d280-f721-4ee2-a194-6309167dbdb2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c1cd433c-2954-4052-a8c3-0a41a09a2d96';  -- Body & Nails by design
DELETE FROM overture_poi_type WHERE overture_id = 'c1cd433c-2954-4052-a8c3-0a41a09a2d96';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c1cd433c-2954-4052-a8c3-0a41a09a2d96', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c1ea9b26-9b5a-4726-8dcd-1ee60c9d39c2';  -- Star Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c1ea9b26-9b5a-4726-8dcd-1ee60c9d39c2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c1ea9b26-9b5a-4726-8dcd-1ee60c9d39c2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c21efc1d-0d53-4a1e-a85a-90d66e9e4271';  -- 4Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c21efc1d-0d53-4a1e-a85a-90d66e9e4271';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c21efc1d-0d53-4a1e-a85a-90d66e9e4271', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c2207255-ad3a-405f-a704-794c33952d94';  -- Nails and Company
DELETE FROM overture_poi_type WHERE overture_id = 'c2207255-ad3a-405f-a704-794c33952d94';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c2207255-ad3a-405f-a704-794c33952d94', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c22f5a3b-665d-4a33-ac70-1b6e24958d95';  -- Nails21Amora - Telma Maciel
DELETE FROM overture_poi_type WHERE overture_id = 'c22f5a3b-665d-4a33-ac70-1b6e24958d95';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c22f5a3b-665d-4a33-ac70-1b6e24958d95', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c26efedc-27b8-4361-a8b1-ac4792e7fa2f';  -- Apnails
DELETE FROM overture_poi_type WHERE overture_id = 'c26efedc-27b8-4361-a8b1-ac4792e7fa2f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c26efedc-27b8-4361-a8b1-ac4792e7fa2f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c28f597d-7637-40fa-8046-464c8a3e5fa9';  -- Yuli Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c28f597d-7637-40fa-8046-464c8a3e5fa9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c28f597d-7637-40fa-8046-464c8a3e5fa9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c2c4848f-ac28-4d68-88f6-765ca082c328';  -- Joana Silva Nail
DELETE FROM overture_poi_type WHERE overture_id = 'c2c4848f-ac28-4d68-88f6-765ca082c328';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c2c4848f-ac28-4d68-88f6-765ca082c328', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c307556a-d216-4412-a36c-2a15f14791fa';  -- CarlaNails
DELETE FROM overture_poi_type WHERE overture_id = 'c307556a-d216-4412-a36c-2a15f14791fa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c307556a-d216-4412-a36c-2a15f14791fa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c36c1309-a2d3-40f6-b1ad-680ff50b2fd5';  -- Beauty Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c36c1309-a2d3-40f6-b1ad-680ff50b2fd5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c36c1309-a2d3-40f6-b1ad-680ff50b2fd5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c3a48604-2d91-4969-81cc-e8f4e6163433';  -- Unhas & C&A
DELETE FROM overture_poi_type WHERE overture_id = 'c3a48604-2d91-4969-81cc-e8f4e6163433';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c3a48604-2d91-4969-81cc-e8f4e6163433', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c3adddc5-8dac-4c68-8763-1076ae3c04b5';  -- Nails by Vânia
DELETE FROM overture_poi_type WHERE overture_id = 'c3adddc5-8dac-4c68-8763-1076ae3c04b5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c3adddc5-8dac-4c68-8763-1076ae3c04b5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c3b43aad-3400-4049-95f0-d61c31718e85';  -- Inês Quaresma - Cabelo,Unha e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'c3b43aad-3400-4049-95f0-d61c31718e85';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c3b43aad-3400-4049-95f0-d61c31718e85', 'nail_salon', 0), ('c3b43aad-3400-4049-95f0-d61c31718e85', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c3d6c1b0-badd-41d8-ae95-491643de8c7a';  -- Carol Amaral - Nail Design
DELETE FROM overture_poi_type WHERE overture_id = 'c3d6c1b0-badd-41d8-ae95-491643de8c7a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c3d6c1b0-badd-41d8-ae95-491643de8c7a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c3ee9541-7965-4f4c-926e-06762623cb0a';  -- Yasmin body nails spa
DELETE FROM overture_poi_type WHERE overture_id = 'c3ee9541-7965-4f4c-926e-06762623cb0a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c3ee9541-7965-4f4c-926e-06762623cb0a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c412c7e5-1347-42a8-a88b-8a7428397903';  -- Mary - Secret Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c412c7e5-1347-42a8-a88b-8a7428397903';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c412c7e5-1347-42a8-a88b-8a7428397903', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c420f517-2177-4dd2-9fde-6b5a3ef8cffc';  -- P4ty by nails salon beauty
DELETE FROM overture_poi_type WHERE overture_id = 'c420f517-2177-4dd2-9fde-6b5a3ef8cffc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c420f517-2177-4dd2-9fde-6b5a3ef8cffc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c4a20dcf-b1a7-4836-802c-5e863f02e50e';  -- DepilNails Centro de Estetica
DELETE FROM overture_poi_type WHERE overture_id = 'c4a20dcf-b1a7-4836-802c-5e863f02e50e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c4a20dcf-b1a7-4836-802c-5e863f02e50e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c4ca6381-f281-4e88-b911-5558a6ee1d96';  -- Elegance Perfect Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c4ca6381-f281-4e88-b911-5558a6ee1d96';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c4ca6381-f281-4e88-b911-5558a6ee1d96', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c5432480-a0eb-47b3-a14e-64d2ecae11a7';  -- Natural Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c5432480-a0eb-47b3-a14e-64d2ecae11a7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c5432480-a0eb-47b3-a14e-64d2ecae11a7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c553e9cd-e02f-4794-836d-6060cd8faa72';  -- Raquel Moura Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c553e9cd-e02f-4794-836d-6060cd8faa72';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c553e9cd-e02f-4794-836d-6060cd8faa72', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c5705f93-d6e9-4063-8f2e-595d6e723e3e';  -- POSH - Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'c5705f93-d6e9-4063-8f2e-595d6e723e3e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c5705f93-d6e9-4063-8f2e-595d6e723e3e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c600409e-c3f9-402c-9fdd-01f340f1f674';  -- Fantastic Nails V&C
DELETE FROM overture_poi_type WHERE overture_id = 'c600409e-c3f9-402c-9fdd-01f340f1f674';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c600409e-c3f9-402c-9fdd-01f340f1f674', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c60e3578-9331-4f52-964e-5986fac32245';  -- Studio Inês C. Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'c60e3578-9331-4f52-964e-5986fac32245';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c60e3578-9331-4f52-964e-5986fac32245', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c61bb7d5-2a36-489d-bbe2-9bd4a5f3e25d';  -- As Unhas da Maxinha
DELETE FROM overture_poi_type WHERE overture_id = 'c61bb7d5-2a36-489d-bbe2-9bd4a5f3e25d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c61bb7d5-2a36-489d-bbe2-9bd4a5f3e25d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c629e61d-ef3e-4b6e-b55d-3391de3cf835';  -- Marcela Paiva Designer de Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'c629e61d-ef3e-4b6e-b55d-3391de3cf835';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c629e61d-ef3e-4b6e-b55d-3391de3cf835', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c6a39704-9811-4d8a-8f0f-abf4867a090d';  -- Nails By Francia
DELETE FROM overture_poi_type WHERE overture_id = 'c6a39704-9811-4d8a-8f0f-abf4867a090d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c6a39704-9811-4d8a-8f0f-abf4867a090d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c6a61d0e-54c7-4900-9077-eeed75ea422e';  -- Cris Nail's and Body & Hair
DELETE FROM overture_poi_type WHERE overture_id = 'c6a61d0e-54c7-4900-9077-eeed75ea422e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c6a61d0e-54c7-4900-9077-eeed75ea422e', 'nail_salon', 0), ('c6a61d0e-54c7-4900-9077-eeed75ea422e', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c6e1ca08-9006-405c-8ba8-08300d4f5800';  -- Douro Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c6e1ca08-9006-405c-8ba8-08300d4f5800';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c6e1ca08-9006-405c-8ba8-08300d4f5800', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c75ed6cd-5f51-467e-bb08-7c27a7c87a7a';  -- Kalina Santos Nail Desing
DELETE FROM overture_poi_type WHERE overture_id = 'c75ed6cd-5f51-467e-bb08-7c27a7c87a7a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c75ed6cd-5f51-467e-bb08-7c27a7c87a7a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c792c1ba-97ba-4929-8fa8-7cb5f8b47148';  -- FB HUB Unhas e Pestanas - Rosi Cangueiro
DELETE FROM overture_poi_type WHERE overture_id = 'c792c1ba-97ba-4929-8fa8-7cb5f8b47148';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c792c1ba-97ba-4929-8fa8-7cb5f8b47148', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c85552f7-3a26-408c-95cf-44729c682e41';  -- Glaucia Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'c85552f7-3a26-408c-95cf-44729c682e41';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c85552f7-3a26-408c-95cf-44729c682e41', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c857da51-33a2-474c-9cca-5bb18b530c24';  -- Rita Vieira nails artist
DELETE FROM overture_poi_type WHERE overture_id = 'c857da51-33a2-474c-9cca-5bb18b530c24';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c857da51-33a2-474c-9cca-5bb18b530c24', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c85afb13-a565-4ccf-b692-a8302e7f626a';  -- Lê Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c85afb13-a565-4ccf-b692-a8302e7f626a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c85afb13-a565-4ccf-b692-a8302e7f626a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c8d14df6-b4cb-4966-85c1-f19f45ce5a1f';  -- Claudia Vida Estética e Cabelereiro & 131nails
DELETE FROM overture_poi_type WHERE overture_id = 'c8d14df6-b4cb-4966-85c1-f19f45ce5a1f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c8d14df6-b4cb-4966-85c1-f19f45ce5a1f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c8e277cd-9134-45de-94f2-a29515ff9315';  -- Elane Azevedo Estética e Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'c8e277cd-9134-45de-94f2-a29515ff9315';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c8e277cd-9134-45de-94f2-a29515ff9315', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c90433ef-86b2-4bed-95dd-53008ef15627';  -- Nails & Body care by Nô
DELETE FROM overture_poi_type WHERE overture_id = 'c90433ef-86b2-4bed-95dd-53008ef15627';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c90433ef-86b2-4bed-95dd-53008ef15627', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c942df8e-c689-41cb-86a6-8282a2892356';  -- Angélica Maria Nail’s
DELETE FROM overture_poi_type WHERE overture_id = 'c942df8e-c689-41cb-86a6-8282a2892356';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c942df8e-c689-41cb-86a6-8282a2892356', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c9490c47-3cff-4d2b-b1a2-f090edd060d1';  -- Mizé Esteves_nails
DELETE FROM overture_poi_type WHERE overture_id = 'c9490c47-3cff-4d2b-b1a2-f090edd060d1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c9490c47-3cff-4d2b-b1a2-f090edd060d1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c95d60a5-bcb9-4f9b-afc0-177c4ea59aa2';  -- Lia Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c95d60a5-bcb9-4f9b-afc0-177c4ea59aa2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c95d60a5-bcb9-4f9b-afc0-177c4ea59aa2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c95e2035-b057-4344-b861-2ec6ba1d56e4';  -- La Femme Nails and Lashes
DELETE FROM overture_poi_type WHERE overture_id = 'c95e2035-b057-4344-b861-2ec6ba1d56e4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c95e2035-b057-4344-b861-2ec6ba1d56e4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c966595c-b0e1-438f-97fb-98c1f9e7ee8d';  -- NAILS for THEM
DELETE FROM overture_poi_type WHERE overture_id = 'c966595c-b0e1-438f-97fb-98c1f9e7ee8d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c966595c-b0e1-438f-97fb-98c1f9e7ee8d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c96a4a9a-bb2a-4d0f-89bc-31ca48a81530';  -- Jo Gel Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c96a4a9a-bb2a-4d0f-89bc-31ca48a81530';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c96a4a9a-bb2a-4d0f-89bc-31ca48a81530', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c9758720-11cd-4dbf-a12f-89e06c431e05';  -- SiNails
DELETE FROM overture_poi_type WHERE overture_id = 'c9758720-11cd-4dbf-a12f-89e06c431e05';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c9758720-11cd-4dbf-a12f-89e06c431e05', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c9ce6e5b-c287-4b55-93b9-66b5d2dcb46f';  -- Marina Brás - Estilista de unhas
DELETE FROM overture_poi_type WHERE overture_id = 'c9ce6e5b-c287-4b55-93b9-66b5d2dcb46f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c9ce6e5b-c287-4b55-93b9-66b5d2dcb46f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c9e01f5c-6b00-44b2-8579-35780cad4944';  -- Beauty Center by Glow Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c9e01f5c-6b00-44b2-8579-35780cad4944';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c9e01f5c-6b00-44b2-8579-35780cad4944', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'c9fdc842-3672-4626-b524-4e55deb42df9';  -- Andy Nails
DELETE FROM overture_poi_type WHERE overture_id = 'c9fdc842-3672-4626-b524-4e55deb42df9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('c9fdc842-3672-4626-b524-4e55deb42df9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ca2e7daf-d83e-44fe-a5ec-4b021a76ca29';  -- Nanda Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ca2e7daf-d83e-44fe-a5ec-4b021a76ca29';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ca2e7daf-d83e-44fe-a5ec-4b021a76ca29', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cab16448-d8cb-4431-a77b-9c47967e0317';  -- Ana Unhas de Gel
DELETE FROM overture_poi_type WHERE overture_id = 'cab16448-d8cb-4431-a77b-9c47967e0317';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cab16448-d8cb-4431-a77b-9c47967e0317', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cac90c16-d0e0-4b96-a1df-db944abe1d66';  -- Atelier Nails
DELETE FROM overture_poi_type WHERE overture_id = 'cac90c16-d0e0-4b96-a1df-db944abe1d66';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cac90c16-d0e0-4b96-a1df-db944abe1d66', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cb3a67ee-20c5-4ad8-b87c-0eeb1006382e';  -- Beauty Nails by Silvia Raquel Marques
DELETE FROM overture_poi_type WHERE overture_id = 'cb3a67ee-20c5-4ad8-b87c-0eeb1006382e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cb3a67ee-20c5-4ad8-b87c-0eeb1006382e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cb565eb9-ba1a-4d62-b8cf-bd83654d7c7d';  -- Bemmequernails Nails
DELETE FROM overture_poi_type WHERE overture_id = 'cb565eb9-ba1a-4d62-b8cf-bd83654d7c7d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cb565eb9-ba1a-4d62-b8cf-bd83654d7c7d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cb5af56e-92fd-40e3-86bf-fe9e7db1035d';  -- Luisa Nails
DELETE FROM overture_poi_type WHERE overture_id = 'cb5af56e-92fd-40e3-86bf-fe9e7db1035d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cb5af56e-92fd-40e3-86bf-fe9e7db1035d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cb75100f-9ddb-40b0-8df2-000607c2e2a8';  -- Império das unhas - Charneca de Caparica
DELETE FROM overture_poi_type WHERE overture_id = 'cb75100f-9ddb-40b0-8df2-000607c2e2a8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cb75100f-9ddb-40b0-8df2-000607c2e2a8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cb79dc5e-0023-4958-b5cd-60066e8af25a';  -- Céline Nails
DELETE FROM overture_poi_type WHERE overture_id = 'cb79dc5e-0023-4958-b5cd-60066e8af25a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cb79dc5e-0023-4958-b5cd-60066e8af25a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cc740460-8406-466d-b224-6b74e02db943';  -- Eternity Nails & SPA
DELETE FROM overture_poi_type WHERE overture_id = 'cc740460-8406-466d-b224-6b74e02db943';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cc740460-8406-466d-b224-6b74e02db943', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cd0649f0-3363-4de9-b750-5962af29d1e2';  -- Doce Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'cd0649f0-3363-4de9-b750-5962af29d1e2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cd0649f0-3363-4de9-b750-5962af29d1e2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cd0add1d-d35a-464b-b9fe-089b34dfebb9';  -- Dya Nails
DELETE FROM overture_poi_type WHERE overture_id = 'cd0add1d-d35a-464b-b9fe-089b34dfebb9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cd0add1d-d35a-464b-b9fe-089b34dfebb9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cd1a1312-bdc5-4a1b-a0ab-9a77ba1a20b2';  -- Nails by Yaydelin Mora
DELETE FROM overture_poi_type WHERE overture_id = 'cd1a1312-bdc5-4a1b-a0ab-9a77ba1a20b2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cd1a1312-bdc5-4a1b-a0ab-9a77ba1a20b2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cd21c730-4106-4652-b037-0bacb9d348e2';  -- Nail' spot
DELETE FROM overture_poi_type WHERE overture_id = 'cd21c730-4106-4652-b037-0bacb9d348e2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cd21c730-4106-4652-b037-0bacb9d348e2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cd7f01f3-8046-46f5-8db0-5d5d72a12f82';  -- Nailz by Inêz
DELETE FROM overture_poi_type WHERE overture_id = 'cd7f01f3-8046-46f5-8db0-5d5d72a12f82';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cd7f01f3-8046-46f5-8db0-5d5d72a12f82', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cddd8a49-2144-471f-a160-bbc0aa6999aa';  -- Meraki Nails&Body
DELETE FROM overture_poi_type WHERE overture_id = 'cddd8a49-2144-471f-a160-bbc0aa6999aa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cddd8a49-2144-471f-a160-bbc0aa6999aa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ce03e629-a82d-47b9-aeb6-fec32e0ffeee';  -- Joana Alves Nailart
DELETE FROM overture_poi_type WHERE overture_id = 'ce03e629-a82d-47b9-aeb6-fec32e0ffeee';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ce03e629-a82d-47b9-aeb6-fec32e0ffeee', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ce70358c-8e9a-48ac-b3ee-56d5fc4fdc51';  -- Nádia unhas de gel
DELETE FROM overture_poi_type WHERE overture_id = 'ce70358c-8e9a-48ac-b3ee-56d5fc4fdc51';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ce70358c-8e9a-48ac-b3ee-56d5fc4fdc51', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cf46f6c0-b72f-45c3-93ef-18c78422f73b';  -- Estetinails Porto
DELETE FROM overture_poi_type WHERE overture_id = 'cf46f6c0-b72f-45c3-93ef-18c78422f73b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cf46f6c0-b72f-45c3-93ef-18c78422f73b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cf5af474-6e5c-494b-9b17-b0f5ea2d4451';  -- Patrícia Costa - Unhas e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'cf5af474-6e5c-494b-9b17-b0f5ea2d4451';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cf5af474-6e5c-494b-9b17-b0f5ea2d4451', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cf6bd0cd-fb7c-4bf2-89d6-6ae47e9597c9';  -- Sofia Cardoso NailsBeauty
DELETE FROM overture_poi_type WHERE overture_id = 'cf6bd0cd-fb7c-4bf2-89d6-6ae47e9597c9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cf6bd0cd-fb7c-4bf2-89d6-6ae47e9597c9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'cf6fa98f-83c5-4288-8f63-a9b4d6039acc';  -- Nails Center Barrocas Aveiro
DELETE FROM overture_poi_type WHERE overture_id = 'cf6fa98f-83c5-4288-8f63-a9b4d6039acc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('cf6fa98f-83c5-4288-8f63-a9b4d6039acc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd0329879-c5b5-4bc9-8c11-f4a1b81c1fc7';  -- Body Nails & lashes
DELETE FROM overture_poi_type WHERE overture_id = 'd0329879-c5b5-4bc9-8c11-f4a1b81c1fc7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d0329879-c5b5-4bc9-8c11-f4a1b81c1fc7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd034bd44-c0ff-4f0b-92ee-7cb7b0f6373b';  -- Sara Nails e Depilação a Laser
DELETE FROM overture_poi_type WHERE overture_id = 'd034bd44-c0ff-4f0b-92ee-7cb7b0f6373b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d034bd44-c0ff-4f0b-92ee-7cb7b0f6373b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd0366534-4ad2-4f6b-8d3e-bd0de5dd37ce';  -- Art nail's and beauty velez
DELETE FROM overture_poi_type WHERE overture_id = 'd0366534-4ad2-4f6b-8d3e-bd0de5dd37ce';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d0366534-4ad2-4f6b-8d3e-bd0de5dd37ce', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd03c4201-429b-445b-b1b8-ea86d55a9182';  -- Mónica Couto Makeup / Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd03c4201-429b-445b-b1b8-ea86d55a9182';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d03c4201-429b-445b-b1b8-ea86d55a9182', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd0680991-c4f1-43c2-b5b3-6d2ad5824072';  -- Xave das Arts by nails
DELETE FROM overture_poi_type WHERE overture_id = 'd0680991-c4f1-43c2-b5b3-6d2ad5824072';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d0680991-c4f1-43c2-b5b3-6d2ad5824072', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd0c1b16d-efbf-4ac3-ac50-0a9d9c89c80d';  -- Classic Nails Cascais
DELETE FROM overture_poi_type WHERE overture_id = 'd0c1b16d-efbf-4ac3-ac50-0a9d9c89c80d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d0c1b16d-efbf-4ac3-ac50-0a9d9c89c80d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd192036a-4b66-4b8b-8179-de606fec2b92';  -- Sofia Paixão Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd192036a-4b66-4b8b-8179-de606fec2b92';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d192036a-4b66-4b8b-8179-de606fec2b92', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd194abf5-90e2-4ee3-9ba8-68a0753362f3';  -- Maori - nails
DELETE FROM overture_poi_type WHERE overture_id = 'd194abf5-90e2-4ee3-9ba8-68a0753362f3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d194abf5-90e2-4ee3-9ba8-68a0753362f3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd1dec5a6-52dc-4209-b88d-eb20136d0eb5';  -- Daniela Andreia nail design
DELETE FROM overture_poi_type WHERE overture_id = 'd1dec5a6-52dc-4209-b88d-eb20136d0eb5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d1dec5a6-52dc-4209-b88d-eb20136d0eb5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd20133ca-ec67-452d-9f90-f1cecf70031c';  -- Dream Lashes & Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd20133ca-ec67-452d-9f90-f1cecf70031c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d20133ca-ec67-452d-9f90-f1cecf70031c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd217573f-6412-48e2-aa17-30e70aac879d';  -- Débora Nair Lashes & Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd217573f-6412-48e2-aa17-30e70aac879d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d217573f-6412-48e2-aa17-30e70aac879d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd235a9c8-b893-464d-9a9d-ebda8dd1c2c3';  -- Indigo Nailsalon by Nélia Silva - Entroncamento
DELETE FROM overture_poi_type WHERE overture_id = 'd235a9c8-b893-464d-9a9d-ebda8dd1c2c3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d235a9c8-b893-464d-9a9d-ebda8dd1c2c3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd244170e-5f3e-40fc-bd5f-37095b28af3c';  -- Purple Nails instituto de beleza
DELETE FROM overture_poi_type WHERE overture_id = 'd244170e-5f3e-40fc-bd5f-37095b28af3c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d244170e-5f3e-40fc-bd5f-37095b28af3c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd2ac6513-cbdd-4e5f-bdec-7f1cc7966c17';  -- FR Nails Stylist
DELETE FROM overture_poi_type WHERE overture_id = 'd2ac6513-cbdd-4e5f-bdec-7f1cc7966c17';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d2ac6513-cbdd-4e5f-bdec-7f1cc7966c17', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd2c15488-682d-4a2a-afee-4aa06dc23fb0';  -- Cristina Nails-designer
DELETE FROM overture_poi_type WHERE overture_id = 'd2c15488-682d-4a2a-afee-4aa06dc23fb0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d2c15488-682d-4a2a-afee-4aa06dc23fb0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd357d38d-26b6-4a8d-971c-249df356bfbb';  -- Andreia Mendes Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd357d38d-26b6-4a8d-971c-249df356bfbb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d357d38d-26b6-4a8d-971c-249df356bfbb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd3a5ac1c-6ea6-4bde-aa87-cea1763d7d2f';  -- Visart Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd3a5ac1c-6ea6-4bde-aa87-cea1763d7d2f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d3a5ac1c-6ea6-4bde-aa87-cea1763d7d2f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd3ae53b6-22b0-48ee-b663-0ba1cc411114';  -- Cristiana Dias - Nails �
DELETE FROM overture_poi_type WHERE overture_id = 'd3ae53b6-22b0-48ee-b663-0ba1cc411114';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d3ae53b6-22b0-48ee-b663-0ba1cc411114', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd455df26-a54d-40f4-9350-6b2ee3c6d7ea';  -- Designer IC Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd455df26-a54d-40f4-9350-6b2ee3c6d7ea';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d455df26-a54d-40f4-9350-6b2ee3c6d7ea', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd476d18d-b18b-4ebe-a867-3de2f4cf93b7';  -- Hi Nails beauty studio
DELETE FROM overture_poi_type WHERE overture_id = 'd476d18d-b18b-4ebe-a867-3de2f4cf93b7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d476d18d-b18b-4ebe-a867-3de2f4cf93b7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd4a5b871-7180-46ba-9d4b-e7ed952eaa9f';  -- Andreia Alves Cabelo & Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'd4a5b871-7180-46ba-9d4b-e7ed952eaa9f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d4a5b871-7180-46ba-9d4b-e7ed952eaa9f', 'nail_salon', 0), ('d4a5b871-7180-46ba-9d4b-e7ed952eaa9f', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd4a8b462-e865-4660-8a85-c9a2c2a3dbae';  -- Ana Fragoso Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = 'd4a8b462-e865-4660-8a85-c9a2c2a3dbae';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d4a8b462-e865-4660-8a85-c9a2c2a3dbae', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd50cd92b-8f19-4ee0-9b8f-6ca678a844cb';  -- Nina Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'd50cd92b-8f19-4ee0-9b8f-6ca678a844cb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d50cd92b-8f19-4ee0-9b8f-6ca678a844cb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd54ae0d1-846c-4e25-9ddb-7847fc478d5d';  -- ELENAILS
DELETE FROM overture_poi_type WHERE overture_id = 'd54ae0d1-846c-4e25-9ddb-7847fc478d5d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d54ae0d1-846c-4e25-9ddb-7847fc478d5d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd57d10df-d721-4e3d-9a89-29833ee34857';  -- Filipa Ferreira Nails Designer
DELETE FROM overture_poi_type WHERE overture_id = 'd57d10df-d721-4e3d-9a89-29833ee34857';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d57d10df-d721-4e3d-9a89-29833ee34857', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd587d995-3d88-4546-a59a-c837aca556d1';  -- Nails On Point
DELETE FROM overture_poi_type WHERE overture_id = 'd587d995-3d88-4546-a59a-c837aca556d1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d587d995-3d88-4546-a59a-c837aca556d1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd5a8daaa-b69a-4533-afdf-36a120f28c32';  -- Marlene Pinho Nails - Unhas de gel
DELETE FROM overture_poi_type WHERE overture_id = 'd5a8daaa-b69a-4533-afdf-36a120f28c32';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d5a8daaa-b69a-4533-afdf-36a120f28c32', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd641b366-8f3e-4c1a-9c14-ec6a2e9aef31';  -- Studio Nails & Beauty by Liliana Cruz
DELETE FROM overture_poi_type WHERE overture_id = 'd641b366-8f3e-4c1a-9c14-ec6a2e9aef31';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d641b366-8f3e-4c1a-9c14-ec6a2e9aef31', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd6fa5351-1b72-424d-aa68-04337fa858fe';  -- Raquel &Nails Glamour
DELETE FROM overture_poi_type WHERE overture_id = 'd6fa5351-1b72-424d-aa68-04337fa858fe';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d6fa5351-1b72-424d-aa68-04337fa858fe', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd7ade845-fead-4fcc-848d-5d2764f5d4f3';  -- Nini Cunha Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = 'd7ade845-fead-4fcc-848d-5d2764f5d4f3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d7ade845-fead-4fcc-848d-5d2764f5d4f3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd7bf519c-f981-475d-9dab-c0039946f814';  -- Secret Nails by Vanessa Ramos Pina
DELETE FROM overture_poi_type WHERE overture_id = 'd7bf519c-f981-475d-9dab-c0039946f814';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d7bf519c-f981-475d-9dab-c0039946f814', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd7f7d8bc-0988-48bd-b683-eb6335cc280e';  -- Susana Nail's e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'd7f7d8bc-0988-48bd-b683-eb6335cc280e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d7f7d8bc-0988-48bd-b683-eb6335cc280e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd805067b-c049-4ca4-accb-54314ce9b66d';  -- Nail Designer Tiaué
DELETE FROM overture_poi_type WHERE overture_id = 'd805067b-c049-4ca4-accb-54314ce9b66d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d805067b-c049-4ca4-accb-54314ce9b66d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd81f256d-e5ce-4d2e-8eb3-e85411aa3aa4';  -- Marcelly's Nails e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'd81f256d-e5ce-4d2e-8eb3-e85411aa3aa4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d81f256d-e5ce-4d2e-8eb3-e85411aa3aa4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd8869714-7158-426f-bff3-aa329301e33f';  -- Chic Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd8869714-7158-426f-bff3-aa329301e33f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d8869714-7158-426f-bff3-aa329301e33f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd8877fe1-cd12-4e72-98a9-defcabdce6a9';  -- Carina Ventura - Nails Designer
DELETE FROM overture_poi_type WHERE overture_id = 'd8877fe1-cd12-4e72-98a9-defcabdce6a9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d8877fe1-cd12-4e72-98a9-defcabdce6a9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd8a2bc61-d908-44ef-a5b1-5169c4776de2';  -- Mi'Art Nails
DELETE FROM overture_poi_type WHERE overture_id = 'd8a2bc61-d908-44ef-a5b1-5169c4776de2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d8a2bc61-d908-44ef-a5b1-5169c4776de2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd8ce6800-bda5-45c1-88ba-0ae53cba9bc6';  -- Patinails e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'd8ce6800-bda5-45c1-88ba-0ae53cba9bc6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d8ce6800-bda5-45c1-88ba-0ae53cba9bc6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd91a1014-939a-411d-b615-13d63229ea22';  -- Unike Beauty - unhas em gel e estética
DELETE FROM overture_poi_type WHERE overture_id = 'd91a1014-939a-411d-b615-13d63229ea22';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d91a1014-939a-411d-b615-13d63229ea22', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd94001c4-2015-4fa1-8637-c017602c90a2';  -- Catarina Coutinho NailStudio
DELETE FROM overture_poi_type WHERE overture_id = 'd94001c4-2015-4fa1-8637-c017602c90a2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d94001c4-2015-4fa1-8637-c017602c90a2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd9554c8e-e136-4ca3-bb43-a01674283813';  -- Catherine Nail Collection Portugal
DELETE FROM overture_poi_type WHERE overture_id = 'd9554c8e-e136-4ca3-bb43-a01674283813';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d9554c8e-e136-4ca3-bb43-a01674283813', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'd98cb55a-6952-46bb-8670-c82b476e99db';  -- Divas Nails and more
DELETE FROM overture_poi_type WHERE overture_id = 'd98cb55a-6952-46bb-8670-c82b476e99db';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('d98cb55a-6952-46bb-8670-c82b476e99db', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'da3ca52c-6ad0-48bd-9a99-c31036b537eb';  -- Sara Bastos Nails
DELETE FROM overture_poi_type WHERE overture_id = 'da3ca52c-6ad0-48bd-9a99-c31036b537eb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('da3ca52c-6ad0-48bd-9a99-c31036b537eb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dabd4788-f723-428b-be2d-92beb8b109ac';  -- MDNail's
DELETE FROM overture_poi_type WHERE overture_id = 'dabd4788-f723-428b-be2d-92beb8b109ac';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dabd4788-f723-428b-be2d-92beb8b109ac', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'daeebf1a-f8bf-41bd-8ae6-1f99aa041eca';  -- Shownails Amora
DELETE FROM overture_poi_type WHERE overture_id = 'daeebf1a-f8bf-41bd-8ae6-1f99aa041eca';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('daeebf1a-f8bf-41bd-8ae6-1f99aa041eca', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dafdd460-982a-4463-9bcb-6a9215c888da';  -- Nail Club Lisboa
DELETE FROM overture_poi_type WHERE overture_id = 'dafdd460-982a-4463-9bcb-6a9215c888da';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dafdd460-982a-4463-9bcb-6a9215c888da', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'db105376-b1c8-49df-9b6b-22964ce4ab59';  -- Fernanda Araujo Nails
DELETE FROM overture_poi_type WHERE overture_id = 'db105376-b1c8-49df-9b6b-22964ce4ab59';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('db105376-b1c8-49df-9b6b-22964ce4ab59', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'db2990b6-e9f3-49ae-b42e-7faf1cbad3ea';  -- Nadiya Nails
DELETE FROM overture_poi_type WHERE overture_id = 'db2990b6-e9f3-49ae-b42e-7faf1cbad3ea';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('db2990b6-e9f3-49ae-b42e-7faf1cbad3ea', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'db8254f6-88e2-4b4d-b864-7c8a4ba4f266';  -- Nail Studio Lisboa by Oksana Dametska
DELETE FROM overture_poi_type WHERE overture_id = 'db8254f6-88e2-4b4d-b864-7c8a4ba4f266';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('db8254f6-88e2-4b4d-b864-7c8a4ba4f266', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'db95b041-cb56-483f-93fa-7c2239b1a294';  -- Ac Nail e Lashe Designer
DELETE FROM overture_poi_type WHERE overture_id = 'db95b041-cb56-483f-93fa-7c2239b1a294';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('db95b041-cb56-483f-93fa-7c2239b1a294', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dbba5a21-7d67-451c-bd51-b0d9914ed2e9';  -- Minha Flor Nails Salon & Spa
DELETE FROM overture_poi_type WHERE overture_id = 'dbba5a21-7d67-451c-bd51-b0d9914ed2e9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dbba5a21-7d67-451c-bd51-b0d9914ed2e9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dbd06c62-98e9-4aa6-809d-04bd154f560f';  -- Nails Art by Irina Bocancea
DELETE FROM overture_poi_type WHERE overture_id = 'dbd06c62-98e9-4aa6-809d-04bd154f560f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dbd06c62-98e9-4aa6-809d-04bd154f560f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dbd872b9-6e68-40e8-9d2f-0c0a172c5f33';  -- Joyce Kauati Cabelos e Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'dbd872b9-6e68-40e8-9d2f-0c0a172c5f33';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dbd872b9-6e68-40e8-9d2f-0c0a172c5f33', 'nail_salon', 0), ('dbd872b9-6e68-40e8-9d2f-0c0a172c5f33', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dbe95aa9-c532-48e8-bbe4-1e126be93b8f';  -- Vera Silva-Gabinete De Estética & Nails
DELETE FROM overture_poi_type WHERE overture_id = 'dbe95aa9-c532-48e8-bbe4-1e126be93b8f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dbe95aa9-c532-48e8-bbe4-1e126be93b8f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dc7e1f44-c6a6-4034-8726-464917c8e4d8';  -- FlaviaNails
DELETE FROM overture_poi_type WHERE overture_id = 'dc7e1f44-c6a6-4034-8726-464917c8e4d8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dc7e1f44-c6a6-4034-8726-464917c8e4d8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dc9a259c-c6d5-4d67-af0f-a9ce8016c37f';  -- Calasans Nails Braga
DELETE FROM overture_poi_type WHERE overture_id = 'dc9a259c-c6d5-4d67-af0f-a9ce8016c37f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dc9a259c-c6d5-4d67-af0f-a9ce8016c37f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dcb6f53e-2431-46f3-85e6-74cf860afe41';  -- Soraia Fernandes - Unhas De Gel e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'dcb6f53e-2431-46f3-85e6-74cf860afe41';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dcb6f53e-2431-46f3-85e6-74cf860afe41', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dceefc90-55cd-4b06-abfa-ded88ffb8a03';  -- Absoluta.Nails.Almada
DELETE FROM overture_poi_type WHERE overture_id = 'dceefc90-55cd-4b06-abfa-ded88ffb8a03';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dceefc90-55cd-4b06-abfa-ded88ffb8a03', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dd01c54e-e6b7-48f4-b327-5d045cae250c';  -- Xanart Nails
DELETE FROM overture_poi_type WHERE overture_id = 'dd01c54e-e6b7-48f4-b327-5d045cae250c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dd01c54e-e6b7-48f4-b327-5d045cae250c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dd1fb251-58d8-4178-b9df-46ab54e85a80';  -- Talento das Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'dd1fb251-58d8-4178-b9df-46ab54e85a80';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dd1fb251-58d8-4178-b9df-46ab54e85a80', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dd37e0a5-d2af-46f2-beb8-e1c89918aeac';  -- 2Beauty - Hair Style & Nail Art
DELETE FROM overture_poi_type WHERE overture_id = 'dd37e0a5-d2af-46f2-beb8-e1c89918aeac';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dd37e0a5-d2af-46f2-beb8-e1c89918aeac', 'nail_salon', 0), ('dd37e0a5-d2af-46f2-beb8-e1c89918aeac', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dd444ace-2217-4d73-83e3-90a63bebd844';  -- Fantasy Nails
DELETE FROM overture_poi_type WHERE overture_id = 'dd444ace-2217-4d73-83e3-90a63bebd844';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dd444ace-2217-4d73-83e3-90a63bebd844', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dd561dc2-003d-4723-8127-5edacf9bec36';  -- Gabinete de Estética Nellnails
DELETE FROM overture_poi_type WHERE overture_id = 'dd561dc2-003d-4723-8127-5edacf9bec36';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dd561dc2-003d-4723-8127-5edacf9bec36', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dd5bd5f5-bb77-4b2c-8473-bea15526004b';  -- Solange Dantas Nails
DELETE FROM overture_poi_type WHERE overture_id = 'dd5bd5f5-bb77-4b2c-8473-bea15526004b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dd5bd5f5-bb77-4b2c-8473-bea15526004b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ddcff311-b692-4e6e-94f8-598cd16b3209';  -- Studio Rosimeire Gonçalves ( Salão de Beleza , Especialista em Nails )
DELETE FROM overture_poi_type WHERE overture_id = 'ddcff311-b692-4e6e-94f8-598cd16b3209';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ddcff311-b692-4e6e-94f8-598cd16b3209', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'de8dc2c2-72ff-4a30-bc15-42073aa3ae36';  -- Jlnails
DELETE FROM overture_poi_type WHERE overture_id = 'de8dc2c2-72ff-4a30-bc15-42073aa3ae36';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('de8dc2c2-72ff-4a30-bc15-42073aa3ae36', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dec4567c-64c1-4533-91e9-06442445c120';  -- Diana Nails Arte
DELETE FROM overture_poi_type WHERE overture_id = 'dec4567c-64c1-4533-91e9-06442445c120';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dec4567c-64c1-4533-91e9-06442445c120', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dec67e26-4b98-4874-8072-4afbb772c31c';  -- Pure Nail
DELETE FROM overture_poi_type WHERE overture_id = 'dec67e26-4b98-4874-8072-4afbb772c31c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dec67e26-4b98-4874-8072-4afbb772c31c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'deda66a8-84b5-41a2-b12d-4c2c15742bd3';  -- Bety'nails
DELETE FROM overture_poi_type WHERE overture_id = 'deda66a8-84b5-41a2-b12d-4c2c15742bd3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('deda66a8-84b5-41a2-b12d-4c2c15742bd3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'deda7af7-c4ad-4f14-b389-f85b5ffcfcd5';  -- Nails Beleza natural
DELETE FROM overture_poi_type WHERE overture_id = 'deda7af7-c4ad-4f14-b389-f85b5ffcfcd5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('deda7af7-c4ad-4f14-b389-f85b5ffcfcd5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'deedc801-c2b9-48d3-bc18-6e5480eeca88';  -- Anonimo Nails
DELETE FROM overture_poi_type WHERE overture_id = 'deedc801-c2b9-48d3-bc18-6e5480eeca88';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('deedc801-c2b9-48d3-bc18-6e5480eeca88', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'def52c2a-2a31-4de8-ba05-d28496fb9adf';  -- Yolanda Reais nails & beauty
DELETE FROM overture_poi_type WHERE overture_id = 'def52c2a-2a31-4de8-ba05-d28496fb9adf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('def52c2a-2a31-4de8-ba05-d28496fb9adf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'df029d0c-2eda-4dcf-afcb-50ee6facd18e';  -- Ana Gonçalves Nails
DELETE FROM overture_poi_type WHERE overture_id = 'df029d0c-2eda-4dcf-afcb-50ee6facd18e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('df029d0c-2eda-4dcf-afcb-50ee6facd18e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'df94b99a-44c9-430d-95b5-235a651e8300';  -- Cuca Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'df94b99a-44c9-430d-95b5-235a651e8300';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('df94b99a-44c9-430d-95b5-235a651e8300', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dfa0492a-702a-4a1e-8d3b-4a32eb000c21';  -- Make Nails
DELETE FROM overture_poi_type WHERE overture_id = 'dfa0492a-702a-4a1e-8d3b-4a32eb000c21';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dfa0492a-702a-4a1e-8d3b-4a32eb000c21', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dfa61100-4962-4cd2-9298-1765b39aad9a';  -- Thauanne's Nail & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'dfa61100-4962-4cd2-9298-1765b39aad9a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dfa61100-4962-4cd2-9298-1765b39aad9a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'dfad0ec0-54e9-4abc-aca2-525a1e017d66';  -- Ana Rita Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'dfad0ec0-54e9-4abc-aca2-525a1e017d66';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('dfad0ec0-54e9-4abc-aca2-525a1e017d66', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e0060499-17e0-422b-98bc-59454945b19f';  -- Carla Amaro Beauty & Nails Academy
DELETE FROM overture_poi_type WHERE overture_id = 'e0060499-17e0-422b-98bc-59454945b19f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e0060499-17e0-422b-98bc-59454945b19f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e016c606-2386-49a1-b44d-2fc7ae453bca';  -- Nails Nanda
DELETE FROM overture_poi_type WHERE overture_id = 'e016c606-2386-49a1-b44d-2fc7ae453bca';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e016c606-2386-49a1-b44d-2fc7ae453bca', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e0286b0e-5574-4a0f-8986-bc3d7898de18';  -- Andreia S Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e0286b0e-5574-4a0f-8986-bc3d7898de18';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e0286b0e-5574-4a0f-8986-bc3d7898de18', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e05ecd19-ab89-464c-837c-4bd111fa1027';  -- Lili Art Nails"
DELETE FROM overture_poi_type WHERE overture_id = 'e05ecd19-ab89-464c-837c-4bd111fa1027';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e05ecd19-ab89-464c-837c-4bd111fa1027', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e10630b5-e2df-481d-ba3b-c962e9a84831';  -- Giovanna Gapesi Nails Studio
DELETE FROM overture_poi_type WHERE overture_id = 'e10630b5-e2df-481d-ba3b-c962e9a84831';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e10630b5-e2df-481d-ba3b-c962e9a84831', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e138b492-24c5-4ffb-9858-05b3999b37ad';  -- Tatiana Nail's Art
DELETE FROM overture_poi_type WHERE overture_id = 'e138b492-24c5-4ffb-9858-05b3999b37ad';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e138b492-24c5-4ffb-9858-05b3999b37ad', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e1c8ab92-e752-450d-b46a-01fe6253efd5';  -- Cláudia Almeida- Estética Nails & Makeup
DELETE FROM overture_poi_type WHERE overture_id = 'e1c8ab92-e752-450d-b46a-01fe6253efd5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e1c8ab92-e752-450d-b46a-01fe6253efd5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e1e0ee60-c2bc-4fd8-a58d-6c035e1d3671';  -- Greice Nails Aesthetics
DELETE FROM overture_poi_type WHERE overture_id = 'e1e0ee60-c2bc-4fd8-a58d-6c035e1d3671';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e1e0ee60-c2bc-4fd8-a58d-6c035e1d3671', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e1f2b59b-628b-4c63-b128-a7d9409607dd';  -- Unhas de gel boavista
DELETE FROM overture_poi_type WHERE overture_id = 'e1f2b59b-628b-4c63-b128-a7d9409607dd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e1f2b59b-628b-4c63-b128-a7d9409607dd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e1fb1472-fae6-4a5c-bedb-63033a222a49';  -- Diana Nails & Threading
DELETE FROM overture_poi_type WHERE overture_id = 'e1fb1472-fae6-4a5c-bedb-63033a222a49';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e1fb1472-fae6-4a5c-bedb-63033a222a49', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e1fb807e-a5d6-4e01-8f5b-20a675540d5d';  -- Jéssica Barradas Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e1fb807e-a5d6-4e01-8f5b-20a675540d5d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e1fb807e-a5d6-4e01-8f5b-20a675540d5d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e22a929d-67b9-4d7d-ae65-a81150861638';  -- Raquel Oliveira Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'e22a929d-67b9-4d7d-ae65-a81150861638';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e22a929d-67b9-4d7d-ae65-a81150861638', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e26a9985-5fa3-4b61-a4db-eaa3e1e2aa09';  -- JMG Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e26a9985-5fa3-4b61-a4db-eaa3e1e2aa09';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e26a9985-5fa3-4b61-a4db-eaa3e1e2aa09', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e26ed399-8634-49e4-a2b3-6bfd64016f7f';  -- Helis Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e26ed399-8634-49e4-a2b3-6bfd64016f7f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e26ed399-8634-49e4-a2b3-6bfd64016f7f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e39f5706-3ef1-4d39-8c05-ed7b5540c7b4';  -- Mónica Sequeira Nails Designer
DELETE FROM overture_poi_type WHERE overture_id = 'e39f5706-3ef1-4d39-8c05-ed7b5540c7b4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e39f5706-3ef1-4d39-8c05-ed7b5540c7b4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e3d38142-d057-4743-9aed-4d7a7ab21bd0';  -- Rita Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e3d38142-d057-4743-9aed-4d7a7ab21bd0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e3d38142-d057-4743-9aed-4d7a7ab21bd0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e4609349-8433-4e50-b471-60c6a7b3c4be';  -- Vip Nails Cosméticos
DELETE FROM overture_poi_type WHERE overture_id = 'e4609349-8433-4e50-b471-60c6a7b3c4be';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e4609349-8433-4e50-b471-60c6a7b3c4be', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e46e9e23-818c-44c0-a31c-dbec0df98ef6';  -- Queen nails
DELETE FROM overture_poi_type WHERE overture_id = 'e46e9e23-818c-44c0-a31c-dbec0df98ef6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e46e9e23-818c-44c0-a31c-dbec0df98ef6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e49f8248-c6d8-4bc1-adbf-6b049abc8e6f';  -- Mary Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e49f8248-c6d8-4bc1-adbf-6b049abc8e6f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e49f8248-c6d8-4bc1-adbf-6b049abc8e6f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e4c90db6-a2b7-41a7-91f7-0e18f5b792dc';  -- Sofia Ramos Beauty Nails & Lashes
DELETE FROM overture_poi_type WHERE overture_id = 'e4c90db6-a2b7-41a7-91f7-0e18f5b792dc';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e4c90db6-a2b7-41a7-91f7-0e18f5b792dc', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e4e9486f-e5af-4802-964f-7d329f3458cd';  -- Patricia Baiao Nails and Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'e4e9486f-e5af-4802-964f-7d329f3458cd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e4e9486f-e5af-4802-964f-7d329f3458cd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e5321942-b6da-41c2-8698-dd86af85c2f3';  -- Makeup-nails-MAria
DELETE FROM overture_poi_type WHERE overture_id = 'e5321942-b6da-41c2-8698-dd86af85c2f3';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e5321942-b6da-41c2-8698-dd86af85c2f3', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e5462b95-f624-40f7-8186-c87ada87e24a';  -- Perfect Nails & Spa Sara Pacheco
DELETE FROM overture_poi_type WHERE overture_id = 'e5462b95-f624-40f7-8186-c87ada87e24a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e5462b95-f624-40f7-8186-c87ada87e24a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e55a2d25-0cc8-4acf-80e7-076b5fb810d6';  -- Glamournailsvania
DELETE FROM overture_poi_type WHERE overture_id = 'e55a2d25-0cc8-4acf-80e7-076b5fb810d6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e55a2d25-0cc8-4acf-80e7-076b5fb810d6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e57a9695-e9cb-434e-a74f-8e160e43c9cf';  -- MikasNails
DELETE FROM overture_poi_type WHERE overture_id = 'e57a9695-e9cb-434e-a74f-8e160e43c9cf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e57a9695-e9cb-434e-a74f-8e160e43c9cf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e5cb703c-30fe-4334-ac4d-d79b6f0fd961';  -- Top Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e5cb703c-30fe-4334-ac4d-d79b6f0fd961';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e5cb703c-30fe-4334-ac4d-d79b6f0fd961', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e5d4d3da-80c7-444d-b9c3-b0f61925efc8';  -- Unhas Xiks
DELETE FROM overture_poi_type WHERE overture_id = 'e5d4d3da-80c7-444d-b9c3-b0f61925efc8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e5d4d3da-80c7-444d-b9c3-b0f61925efc8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e61cb6a8-0c05-480c-9012-f4e0dbf5dbca';  -- Zita Lage/nail designer
DELETE FROM overture_poi_type WHERE overture_id = 'e61cb6a8-0c05-480c-9012-f4e0dbf5dbca';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e61cb6a8-0c05-480c-9012-f4e0dbf5dbca', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e6890e09-a1cd-423b-bd28-dfc6dcd48d4c';  -- Inga Goiman Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e6890e09-a1cd-423b-bd28-dfc6dcd48d4c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e6890e09-a1cd-423b-bd28-dfc6dcd48d4c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e6e142de-c636-4641-a183-b7c58c4282fa';  -- S'nails o teu brilho
DELETE FROM overture_poi_type WHERE overture_id = 'e6e142de-c636-4641-a183-b7c58c4282fa';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e6e142de-c636-4641-a183-b7c58c4282fa', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e6ff3b52-77f1-44e4-a354-ffffa6416d27';  -- BL Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e6ff3b52-77f1-44e4-a354-ffffa6416d27';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e6ff3b52-77f1-44e4-a354-ffffa6416d27', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e7226217-030f-4dfd-ba6d-aebcc13eaf3a';  -- LandaNails
DELETE FROM overture_poi_type WHERE overture_id = 'e7226217-030f-4dfd-ba6d-aebcc13eaf3a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e7226217-030f-4dfd-ba6d-aebcc13eaf3a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e7a2b255-3bc1-49df-b6c6-f234a493a739';  -- Sandra21 Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e7a2b255-3bc1-49df-b6c6-f234a493a739';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e7a2b255-3bc1-49df-b6c6-f234a493a739', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e8095711-02a1-4e85-99ba-60f2aecb950c';  -- Tixa Azores Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e8095711-02a1-4e85-99ba-60f2aecb950c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e8095711-02a1-4e85-99ba-60f2aecb950c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e813dcf6-952c-4a08-b115-9d1bea6201f4';  -- Vera Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e813dcf6-952c-4a08-b115-9d1bea6201f4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e813dcf6-952c-4a08-b115-9d1bea6201f4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e84e2309-2817-4e6b-9cf3-955cccc33ce6';  -- Sweet Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e84e2309-2817-4e6b-9cf3-955cccc33ce6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e84e2309-2817-4e6b-9cf3-955cccc33ce6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e8a4c85b-dabd-4f28-a80c-f4d381bbd896';  -- Diamond Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e8a4c85b-dabd-4f28-a80c-f4d381bbd896';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e8a4c85b-dabd-4f28-a80c-f4d381bbd896', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e8a7dfbf-68d2-439f-b5d7-54abb723913e';  -- Studio Fashion Nails and Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'e8a7dfbf-68d2-439f-b5d7-54abb723913e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e8a7dfbf-68d2-439f-b5d7-54abb723913e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e90b2d3a-5698-4c05-b62d-bf47d7660637';  -- DanielaAreias Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'e90b2d3a-5698-4c05-b62d-bf47d7660637';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e90b2d3a-5698-4c05-b62d-bf47d7660637', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e95e41a6-f5aa-4067-9f5c-331b26fca3bf';  -- Margarida Magina Nail Art
DELETE FROM overture_poi_type WHERE overture_id = 'e95e41a6-f5aa-4067-9f5c-331b26fca3bf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e95e41a6-f5aa-4067-9f5c-331b26fca3bf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e976f431-d7ca-48c8-957a-b34b9d3a8513';  -- Joana Homem estetica, nail&lash designer
DELETE FROM overture_poi_type WHERE overture_id = 'e976f431-d7ca-48c8-957a-b34b9d3a8513';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e976f431-d7ca-48c8-957a-b34b9d3a8513', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e97a73b3-d203-4498-b6db-496b495751ec';  -- Gabinete de Estética Brazilian Care / Anna Nails
DELETE FROM overture_poi_type WHERE overture_id = 'e97a73b3-d203-4498-b6db-496b495751ec';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e97a73b3-d203-4498-b6db-496b495751ec', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'e97ac685-1474-48a8-a046-c5f9721321cf';  -- Glow Unhas e Estética
DELETE FROM overture_poi_type WHERE overture_id = 'e97ac685-1474-48a8-a046-c5f9721321cf';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('e97ac685-1474-48a8-a046-c5f9721321cf', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ea2905f3-1a90-4cbf-8747-f70acf30c36b';  -- CG Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ea2905f3-1a90-4cbf-8747-f70acf30c36b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ea2905f3-1a90-4cbf-8747-f70acf30c36b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ea511e3c-cc16-452c-96dd-08122b9fd889';  -- Diamond Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ea511e3c-cc16-452c-96dd-08122b9fd889';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ea511e3c-cc16-452c-96dd-08122b9fd889', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ea55e1fb-e4f9-4ab8-8898-4dc488e60387';  -- Jessica Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'ea55e1fb-e4f9-4ab8-8898-4dc488e60387';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ea55e1fb-e4f9-4ab8-8898-4dc488e60387', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'eb28307f-b980-45cd-8531-75dff1609a7f';  -- B-nail's Art"
DELETE FROM overture_poi_type WHERE overture_id = 'eb28307f-b980-45cd-8531-75dff1609a7f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eb28307f-b980-45cd-8531-75dff1609a7f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'eb7bfd47-1e46-41fa-95b6-3a2bb4c466d1';  -- Filipa Couto Nails
DELETE FROM overture_poi_type WHERE overture_id = 'eb7bfd47-1e46-41fa-95b6-3a2bb4c466d1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eb7bfd47-1e46-41fa-95b6-3a2bb4c466d1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'eba5bfb5-5064-4a0d-9fb7-902d4ab71b4f';  -- In'perfect - Body Nails Hair
DELETE FROM overture_poi_type WHERE overture_id = 'eba5bfb5-5064-4a0d-9fb7-902d4ab71b4f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eba5bfb5-5064-4a0d-9fb7-902d4ab71b4f', 'nail_salon', 0), ('eba5bfb5-5064-4a0d-9fb7-902d4ab71b4f', 'salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ebd27ec3-d7e1-4132-9f8e-026611e8f54f';  -- Su Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'ebd27ec3-d7e1-4132-9f8e-026611e8f54f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ebd27ec3-d7e1-4132-9f8e-026611e8f54f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ebe0f6d5-154f-4c42-adda-449bdb2ff20a';  -- Nails by Lina Martins
DELETE FROM overture_poi_type WHERE overture_id = 'ebe0f6d5-154f-4c42-adda-449bdb2ff20a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ebe0f6d5-154f-4c42-adda-449bdb2ff20a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ec0302ec-54a1-4577-b38b-3f7f124b6d4a';  -- Lena Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'ec0302ec-54a1-4577-b38b-3f7f124b6d4a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ec0302ec-54a1-4577-b38b-3f7f124b6d4a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ec1819db-912e-4867-8240-d48c0994aef4';  -- Tanica Gomez Makeup&Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ec1819db-912e-4867-8240-d48c0994aef4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ec1819db-912e-4867-8240-d48c0994aef4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'eca351f5-a0cc-4c5a-b801-f14463005c45';  -- Filó Nails
DELETE FROM overture_poi_type WHERE overture_id = 'eca351f5-a0cc-4c5a-b801-f14463005c45';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eca351f5-a0cc-4c5a-b801-f14463005c45', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'eccbab9a-4abe-4017-adda-45c8f0d51123';  -- L'Nails
DELETE FROM overture_poi_type WHERE overture_id = 'eccbab9a-4abe-4017-adda-45c8f0d51123';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eccbab9a-4abe-4017-adda-45c8f0d51123', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ece19680-964b-4c34-b194-1a207b5b1262';  -- Nail'Studio Juliana Guimarães
DELETE FROM overture_poi_type WHERE overture_id = 'ece19680-964b-4c34-b194-1a207b5b1262';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ece19680-964b-4c34-b194-1a207b5b1262', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ecf3ce14-4e6f-440e-9bc8-bed2c7f8ebfb';  -- Andreia Mireira Nails and Estética
DELETE FROM overture_poi_type WHERE overture_id = 'ecf3ce14-4e6f-440e-9bc8-bed2c7f8ebfb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ecf3ce14-4e6f-440e-9bc8-bed2c7f8ebfb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ed054ff6-9b4d-4c9d-850e-3ac9e4541670';  -- Pink Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ed054ff6-9b4d-4c9d-850e-3ac9e4541670';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ed054ff6-9b4d-4c9d-850e-3ac9e4541670', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ed0c0124-45cc-47f0-8daa-70f60be0cd1f';  -- Estétik & Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ed0c0124-45cc-47f0-8daa-70f60be0cd1f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ed0c0124-45cc-47f0-8daa-70f60be0cd1f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ed1e5ae7-b4e8-4c77-ab3b-92fe8353e382';  -- Carla Gomes Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'ed1e5ae7-b4e8-4c77-ab3b-92fe8353e382';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ed1e5ae7-b4e8-4c77-ab3b-92fe8353e382', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ed27ff68-3752-4995-ab92-27f62803b67c';  -- Vânia Aguiar Estetica E Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'ed27ff68-3752-4995-ab92-27f62803b67c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ed27ff68-3752-4995-ab92-27f62803b67c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ed2a7436-d377-4176-ba6c-8c5b49cd279b';  -- AS nails
DELETE FROM overture_poi_type WHERE overture_id = 'ed2a7436-d377-4176-ba6c-8c5b49cd279b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ed2a7436-d377-4176-ba6c-8c5b49cd279b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ed8b7944-beb7-436c-81e0-5e61dd564931';  -- Nailsmonicapassos
DELETE FROM overture_poi_type WHERE overture_id = 'ed8b7944-beb7-436c-81e0-5e61dd564931';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ed8b7944-beb7-436c-81e0-5e61dd564931', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'eda43d1c-abe6-4ed2-8541-de548dc34be7';  -- Patrícia Fernandes - Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'eda43d1c-abe6-4ed2-8541-de548dc34be7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eda43d1c-abe6-4ed2-8541-de548dc34be7', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = 'eda9cc95-94d6-498e-a404-a92b18addc4f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eda9cc95-94d6-498e-a404-a92b18addc4f', 'hairdresser', 0), ('eda9cc95-94d6-498e-a404-a92b18addc4f', 'nail_salon', 1);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'edc7faf4-469e-4b13-a448-8c604aafbf3a';  -- Unic-orn Nails
DELETE FROM overture_poi_type WHERE overture_id = 'edc7faf4-469e-4b13-a448-8c604aafbf3a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('edc7faf4-469e-4b13-a448-8c604aafbf3a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ede7b0a8-78ea-4361-b18d-02d8e61bd775';  -- Mafalda Mareco estética&nails
DELETE FROM overture_poi_type WHERE overture_id = 'ede7b0a8-78ea-4361-b18d-02d8e61bd775';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ede7b0a8-78ea-4361-b18d-02d8e61bd775', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ee85a636-7408-474f-a4cf-51de8a38cbf9';  -- Inesventura.nailartist
DELETE FROM overture_poi_type WHERE overture_id = 'ee85a636-7408-474f-a4cf-51de8a38cbf9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ee85a636-7408-474f-a4cf-51de8a38cbf9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'eea0e00b-f96f-411c-bf77-2bb93ae93a36';  -- Romeide Silva Nails Design
DELETE FROM overture_poi_type WHERE overture_id = 'eea0e00b-f96f-411c-bf77-2bb93ae93a36';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eea0e00b-f96f-411c-bf77-2bb93ae93a36', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ef3a1f5a-732f-4979-99f4-7643c21df679';  -- J'nails
DELETE FROM overture_poi_type WHERE overture_id = 'ef3a1f5a-732f-4979-99f4-7643c21df679';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ef3a1f5a-732f-4979-99f4-7643c21df679', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ef41600b-1f01-44f6-8448-4c6ce5d775f5';  -- Mon Amour Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ef41600b-1f01-44f6-8448-4c6ce5d775f5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ef41600b-1f01-44f6-8448-4c6ce5d775f5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ef82485d-3f3e-406e-93c2-7515073c3430';  -- Pipoca Nails Gabinete de Estética
DELETE FROM overture_poi_type WHERE overture_id = 'ef82485d-3f3e-406e-93c2-7515073c3430';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ef82485d-3f3e-406e-93c2-7515073c3430', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'eff42a10-96a3-459d-8755-41d1cf1bfdce';  -- Oficina Das Unhas
DELETE FROM overture_poi_type WHERE overture_id = 'eff42a10-96a3-459d-8755-41d1cf1bfdce';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('eff42a10-96a3-459d-8755-41d1cf1bfdce', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f0179c6d-d541-425e-82bb-5275d556b138';  -- Lisandra Matos nail's & beauty
DELETE FROM overture_poi_type WHERE overture_id = 'f0179c6d-d541-425e-82bb-5275d556b138';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f0179c6d-d541-425e-82bb-5275d556b138', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f039b239-09aa-4fd9-a62d-250247f0f54f';  -- Gloss Beauty Studio - Estela Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f039b239-09aa-4fd9-a62d-250247f0f54f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f039b239-09aa-4fd9-a62d-250247f0f54f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f04c570d-9998-434d-af21-5ebe17195975';  -- Unhas de ferro
DELETE FROM overture_poi_type WHERE overture_id = 'f04c570d-9998-434d-af21-5ebe17195975';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f04c570d-9998-434d-af21-5ebe17195975', 'nail_salon', 0);
DELETE FROM overture_poi_type WHERE overture_id = 'f0ad4873-4f7d-4073-a6b5-8e5c360f6f41';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f0ad4873-4f7d-4073-a6b5-8e5c360f6f41', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f0cd140d-c5a4-41ba-9a5a-2279efd0b8a1';  -- BestNails Studio
DELETE FROM overture_poi_type WHERE overture_id = 'f0cd140d-c5a4-41ba-9a5a-2279efd0b8a1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f0cd140d-c5a4-41ba-9a5a-2279efd0b8a1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f10e54ce-5fa6-4c7c-8ec4-b158915c27ec';  -- Aloha Nails and Lashes
DELETE FROM overture_poi_type WHERE overture_id = 'f10e54ce-5fa6-4c7c-8ec4-b158915c27ec';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f10e54ce-5fa6-4c7c-8ec4-b158915c27ec', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f11128a8-2f64-4fbe-93b0-1830b9599aa2';  -- Maguia Nails Estetica
DELETE FROM overture_poi_type WHERE overture_id = 'f11128a8-2f64-4fbe-93b0-1830b9599aa2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f11128a8-2f64-4fbe-93b0-1830b9599aa2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f111f743-0240-420d-a66e-47920f4fd36c';  -- BeNails
DELETE FROM overture_poi_type WHERE overture_id = 'f111f743-0240-420d-a66e-47920f4fd36c';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f111f743-0240-420d-a66e-47920f4fd36c', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f1b59714-5333-4e36-a836-4bb1b76c4915';  -- Unhas d Encanto - Ana Miranda
DELETE FROM overture_poi_type WHERE overture_id = 'f1b59714-5333-4e36-a836-4bb1b76c4915';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f1b59714-5333-4e36-a836-4bb1b76c4915', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f24c8707-19e0-499c-81b4-ae99207daf6d';  -- Atelier das Unhas-Sónia Rodrigo
DELETE FROM overture_poi_type WHERE overture_id = 'f24c8707-19e0-499c-81b4-ae99207daf6d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f24c8707-19e0-499c-81b4-ae99207daf6d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f25768a1-bffb-4044-b86b-3ba76931fe6b';  -- Soraia Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f25768a1-bffb-4044-b86b-3ba76931fe6b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f25768a1-bffb-4044-b86b-3ba76931fe6b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f2b28a38-5cb0-40ed-9ee3-d2308608b1db';  -- We Are Nails - Unhas Viseu
DELETE FROM overture_poi_type WHERE overture_id = 'f2b28a38-5cb0-40ed-9ee3-d2308608b1db';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f2b28a38-5cb0-40ed-9ee3-d2308608b1db', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f321c730-0852-4486-806e-fecba5a6a692';  -- Catarina Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'f321c730-0852-4486-806e-fecba5a6a692';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f321c730-0852-4486-806e-fecba5a6a692', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f38da690-5ffc-4af0-bb96-00137f340750';  -- LM. Nails & Estetica
DELETE FROM overture_poi_type WHERE overture_id = 'f38da690-5ffc-4af0-bb96-00137f340750';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f38da690-5ffc-4af0-bb96-00137f340750', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f42176f5-bbff-4bd9-a0f6-ea8492c65c77';  -- Nails And Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'f42176f5-bbff-4bd9-a0f6-ea8492c65c77';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f42176f5-bbff-4bd9-a0f6-ea8492c65c77', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f42d321b-7800-45bc-898e-f3b125c77655';  -- Nailashes
DELETE FROM overture_poi_type WHERE overture_id = 'f42d321b-7800-45bc-898e-f3b125c77655';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f42d321b-7800-45bc-898e-f3b125c77655', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f4a476e0-1cc3-47ea-94b6-591b2ab0bcf7';  -- Tânia Gomes nails
DELETE FROM overture_poi_type WHERE overture_id = 'f4a476e0-1cc3-47ea-94b6-591b2ab0bcf7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f4a476e0-1cc3-47ea-94b6-591b2ab0bcf7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f4c51977-2d0b-41d5-96f8-8b5c28e202e5';  -- Tutti Frutti Art Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f4c51977-2d0b-41d5-96f8-8b5c28e202e5';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f4c51977-2d0b-41d5-96f8-8b5c28e202e5', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f5810d9e-4ad0-478d-bfad-f3f4f1cfa4a6';  -- Ro Nails & Depil
DELETE FROM overture_poi_type WHERE overture_id = 'f5810d9e-4ad0-478d-bfad-f3f4f1cfa4a6';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f5810d9e-4ad0-478d-bfad-f3f4f1cfa4a6', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f5a95536-2397-42df-af22-aa22f6c018b7';  -- Nails Rosinha
DELETE FROM overture_poi_type WHERE overture_id = 'f5a95536-2397-42df-af22-aa22f6c018b7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f5a95536-2397-42df-af22-aa22f6c018b7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f5d7eecd-92ee-477f-895f-b7f71b675932';  -- Sunails
DELETE FROM overture_poi_type WHERE overture_id = 'f5d7eecd-92ee-477f-895f-b7f71b675932';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f5d7eecd-92ee-477f-895f-b7f71b675932', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f5e1b061-b90f-469d-b220-50a3167029df';  -- Dryka Divas Nails Portugal
DELETE FROM overture_poi_type WHERE overture_id = 'f5e1b061-b90f-469d-b220-50a3167029df';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f5e1b061-b90f-469d-b220-50a3167029df', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f5fef05e-15c3-452f-8302-20d298fa1c52';  -- D'Iva Nails Portugal
DELETE FROM overture_poi_type WHERE overture_id = 'f5fef05e-15c3-452f-8302-20d298fa1c52';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f5fef05e-15c3-452f-8302-20d298fa1c52', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f605f41c-90f0-45e3-a8c4-4854b2af849e';  -- Sofia Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f605f41c-90f0-45e3-a8c4-4854b2af849e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f605f41c-90f0-45e3-a8c4-4854b2af849e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f6612884-9837-4c3e-9d86-46a1da00d347';  -- Nailspazio
DELETE FROM overture_poi_type WHERE overture_id = 'f6612884-9837-4c3e-9d86-46a1da00d347';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f6612884-9837-4c3e-9d86-46a1da00d347', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f693371c-367b-47fd-b604-81a9efb4a152';  -- Vip Nails_Pontinha
DELETE FROM overture_poi_type WHERE overture_id = 'f693371c-367b-47fd-b604-81a9efb4a152';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f693371c-367b-47fd-b604-81a9efb4a152', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f6f2e2af-bead-4526-bf2a-b0a0a2c4dcda';  -- Tanya Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f6f2e2af-bead-4526-bf2a-b0a0a2c4dcda';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f6f2e2af-bead-4526-bf2a-b0a0a2c4dcda', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f7025ee4-f0b4-41aa-a9ca-61d065b1f56f';  -- Pretty Nails Vanessa Santos
DELETE FROM overture_poi_type WHERE overture_id = 'f7025ee4-f0b4-41aa-a9ca-61d065b1f56f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f7025ee4-f0b4-41aa-a9ca-61d065b1f56f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f73c84f6-f8e5-4694-bcfb-faf3297ae53e';  -- Sandra nails
DELETE FROM overture_poi_type WHERE overture_id = 'f73c84f6-f8e5-4694-bcfb-faf3297ae53e';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f73c84f6-f8e5-4694-bcfb-faf3297ae53e', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f75f6111-5b2a-4879-ad24-a54711ef456d';  -- Vanessa Dantas Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'f75f6111-5b2a-4879-ad24-a54711ef456d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f75f6111-5b2a-4879-ad24-a54711ef456d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f78cb704-718e-4b2d-b652-8e2f7e10932b';  -- Marcela Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'f78cb704-718e-4b2d-b652-8e2f7e10932b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f78cb704-718e-4b2d-b652-8e2f7e10932b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f7d80f33-57cd-41c6-8898-98c67718bddd';  -- Paty Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f7d80f33-57cd-41c6-8898-98c67718bddd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f7d80f33-57cd-41c6-8898-98c67718bddd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f838c0e6-41db-4aa1-9952-cc3dd821ac6a';  -- Filipa Botelho - Nail Design
DELETE FROM overture_poi_type WHERE overture_id = 'f838c0e6-41db-4aa1-9952-cc3dd821ac6a';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f838c0e6-41db-4aa1-9952-cc3dd821ac6a', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f846dc9a-e19d-48a3-adf5-4c0418e36489';  -- Shanty Nails Lashes and Aesthetics
DELETE FROM overture_poi_type WHERE overture_id = 'f846dc9a-e19d-48a3-adf5-4c0418e36489';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f846dc9a-e19d-48a3-adf5-4c0418e36489', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f84f2fd4-3557-408c-ac64-e6313dbd965d';  -- Nanda Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f84f2fd4-3557-408c-ac64-e6313dbd965d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f84f2fd4-3557-408c-ac64-e6313dbd965d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f887d786-e064-4711-8b70-2207321029b8';  -- Bruna Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f887d786-e064-4711-8b70-2207321029b8';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f887d786-e064-4711-8b70-2207321029b8', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f8c34e88-d82a-48ff-a632-50255c9c36c4';  -- Ana.Beauty.Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f8c34e88-d82a-48ff-a632-50255c9c36c4';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f8c34e88-d82a-48ff-a632-50255c9c36c4', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f91507bc-9954-4c27-9f6f-785a20f71799';  -- AS Nail Design
DELETE FROM overture_poi_type WHERE overture_id = 'f91507bc-9954-4c27-9f6f-785a20f71799';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f91507bc-9954-4c27-9f6f-785a20f71799', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f91c9cc3-48e0-4738-b455-92a480ef2085';  -- JR Nails Poceirão
DELETE FROM overture_poi_type WHERE overture_id = 'f91c9cc3-48e0-4738-b455-92a480ef2085';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f91c9cc3-48e0-4738-b455-92a480ef2085', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'f982093d-ecdc-42d7-867e-293d00c8c49b';  -- Patrícia Fashion Nails
DELETE FROM overture_poi_type WHERE overture_id = 'f982093d-ecdc-42d7-867e-293d00c8c49b';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('f982093d-ecdc-42d7-867e-293d00c8c49b', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fa031f51-2628-4b95-8401-8229d16f4a1d';  -- DC Studio - Nails and Body Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'fa031f51-2628-4b95-8401-8229d16f4a1d';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fa031f51-2628-4b95-8401-8229d16f4a1d', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fa88ac14-d73c-4f18-81a1-211103035d57';  -- Cláudia Santos Nails
DELETE FROM overture_poi_type WHERE overture_id = 'fa88ac14-d73c-4f18-81a1-211103035d57';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fa88ac14-d73c-4f18-81a1-211103035d57', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fac55bf1-58ee-412a-beee-f602245998b9';  -- Tentação de unhas Porto
DELETE FROM overture_poi_type WHERE overture_id = 'fac55bf1-58ee-412a-beee-f602245998b9';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fac55bf1-58ee-412a-beee-f602245998b9', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fb9f2645-95a1-44da-820f-5447060b9465';  -- Sweet Nails
DELETE FROM overture_poi_type WHERE overture_id = 'fb9f2645-95a1-44da-820f-5447060b9465';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fb9f2645-95a1-44da-820f-5447060b9465', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fc0de260-8c63-46fe-bf04-e7366f9cd265';  -- Unhas Coimbra - Joice Andrade nails
DELETE FROM overture_poi_type WHERE overture_id = 'fc0de260-8c63-46fe-bf04-e7366f9cd265';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fc0de260-8c63-46fe-bf04-e7366f9cd265', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fc27c46c-7c37-45be-82b2-fcc4fc12d5f2';  -- Vivi Nails by Verónica Rocha
DELETE FROM overture_poi_type WHERE overture_id = 'fc27c46c-7c37-45be-82b2-fcc4fc12d5f2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fc27c46c-7c37-45be-82b2-fcc4fc12d5f2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fc2b4dd2-743b-4b9a-9b48-d1b484362bfd';  -- Bianails
DELETE FROM overture_poi_type WHERE overture_id = 'fc2b4dd2-743b-4b9a-9b48-d1b484362bfd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fc2b4dd2-743b-4b9a-9b48-d1b484362bfd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fca39871-306d-4080-a2dc-91036ddfc9b1';  -- Bella nails&beauty
DELETE FROM overture_poi_type WHERE overture_id = 'fca39871-306d-4080-a2dc-91036ddfc9b1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fca39871-306d-4080-a2dc-91036ddfc9b1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fcc24376-e986-4908-81e9-f7b123f8cd49';  -- Adriana Esteves - Nail Artist
DELETE FROM overture_poi_type WHERE overture_id = 'fcc24376-e986-4908-81e9-f7b123f8cd49';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fcc24376-e986-4908-81e9-f7b123f8cd49', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fcdce980-8e29-431b-adf8-b8dcedfa31e0';  -- Aline Teles Nail Designer
DELETE FROM overture_poi_type WHERE overture_id = 'fcdce980-8e29-431b-adf8-b8dcedfa31e0';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fcdce980-8e29-431b-adf8-b8dcedfa31e0', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fd21e21f-8362-488b-9d98-cac6ba779ccd';  -- Diana Lopes Nails & Lashes - Pombal
DELETE FROM overture_poi_type WHERE overture_id = 'fd21e21f-8362-488b-9d98-cac6ba779ccd';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fd21e21f-8362-488b-9d98-cac6ba779ccd', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fd413fd0-c7df-4b8d-bef7-b56faf00b0ef';  -- Sandra Oliveira Estilismo de unhas
DELETE FROM overture_poi_type WHERE overture_id = 'fd413fd0-c7df-4b8d-bef7-b56faf00b0ef';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fd413fd0-c7df-4b8d-bef7-b56faf00b0ef', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fd69068b-1589-4d93-8eb9-3eec8e3b93b7';  -- Linda Styles Nails
DELETE FROM overture_poi_type WHERE overture_id = 'fd69068b-1589-4d93-8eb9-3eec8e3b93b7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fd69068b-1589-4d93-8eb9-3eec8e3b93b7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fdf712e6-348d-4d12-b72d-924fabe1e608';  -- Your.ID Nails and Beauty Clinic
DELETE FROM overture_poi_type WHERE overture_id = 'fdf712e6-348d-4d12-b72d-924fabe1e608';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fdf712e6-348d-4d12-b72d-924fabe1e608', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fe440b50-eec4-43d4-a40e-d4affac033ba';  -- myla_art_nails_
DELETE FROM overture_poi_type WHERE overture_id = 'fe440b50-eec4-43d4-a40e-d4affac033ba';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fe440b50-eec4-43d4-a40e-d4affac033ba', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fe5c9afc-3b4f-4cd9-8c62-6e14853ba29f';  -- Tina Nail's
DELETE FROM overture_poi_type WHERE overture_id = 'fe5c9afc-3b4f-4cd9-8c62-6e14853ba29f';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fe5c9afc-3b4f-4cd9-8c62-6e14853ba29f', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fe5f1108-66ca-4d26-94b2-cf60e18ea082';  -- Filó Nails & Beauty
DELETE FROM overture_poi_type WHERE overture_id = 'fe5f1108-66ca-4d26-94b2-cf60e18ea082';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fe5f1108-66ca-4d26-94b2-cf60e18ea082', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fee0ca52-db69-4a77-831d-8cf415086ce2';  -- Raquel Nails
DELETE FROM overture_poi_type WHERE overture_id = 'fee0ca52-db69-4a77-831d-8cf415086ce2';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fee0ca52-db69-4a77-831d-8cf415086ce2', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fee41eff-451f-4981-8ce7-9ef4cb96d0e1';  -- Divine Nails
DELETE FROM overture_poi_type WHERE overture_id = 'fee41eff-451f-4981-8ce7-9ef4cb96d0e1';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fee41eff-451f-4981-8ce7-9ef4cb96d0e1', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'fef7835d-237e-48e8-b54a-161e2d83b438';  -- Nana'nails
DELETE FROM overture_poi_type WHERE overture_id = 'fef7835d-237e-48e8-b54a-161e2d83b438';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('fef7835d-237e-48e8-b54a-161e2d83b438', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ff2516f7-5c46-4f63-9b91-8a9c6102c1e7';  -- Different Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ff2516f7-5c46-4f63-9b91-8a9c6102c1e7';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ff2516f7-5c46-4f63-9b91-8a9c6102c1e7', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ff5a3dee-b773-4127-ace9-6fd94e97a787';  -- PaattNails
DELETE FROM overture_poi_type WHERE overture_id = 'ff5a3dee-b773-4127-ace9-6fd94e97a787';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ff5a3dee-b773-4127-ace9-6fd94e97a787', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ff917c8b-3e58-46d8-8b59-25b841ce46fb';  -- Lucineia Nails e Estetica
DELETE FROM overture_poi_type WHERE overture_id = 'ff917c8b-3e58-46d8-8b59-25b841ce46fb';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ff917c8b-3e58-46d8-8b59-25b841ce46fb', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ffb3400c-5468-4574-bfb1-64f04e736453';  -- Candy Nails
DELETE FROM overture_poi_type WHERE overture_id = 'ffb3400c-5468-4574-bfb1-64f04e736453';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ffb3400c-5468-4574-bfb1-64f04e736453', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ffd67e1d-fd5f-48fe-b610-c57704c84241';  -- Unhas & Companhia
DELETE FROM overture_poi_type WHERE overture_id = 'ffd67e1d-fd5f-48fe-b610-c57704c84241';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ffd67e1d-fd5f-48fe-b610-c57704c84241', 'nail_salon', 0);
UPDATE overture_poi SET primary_poi_type = 'nail_salon', updated_at = '2026-12-02' WHERE overture_id = 'ffd68e83-ef4d-471d-92e3-7d76a802b746';  -- Nails Linda Martins Perfumaria
DELETE FROM overture_poi_type WHERE overture_id = 'ffd68e83-ef4d-471d-92e3-7d76a802b746';
INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES ('ffd68e83-ef4d-471d-92e3-7d76a802b746', 'nail_salon', 0);
