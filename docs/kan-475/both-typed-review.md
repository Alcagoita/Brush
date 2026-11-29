# KAN-475 — the 355 places typed both barber and hairdresser

Read from production D1 on 2026-11-29. Each row carries its `overture_id`. Sorted by `hair_types_from_name`, the rule the Overture promoter now applies. Migration `cloudflare/migrations/0106_kan475_hair_name_decides.sql` writes the two "becomes" sections; the "stays both" section is untouched.

| Outcome | Places |
|---|---|
| Becomes hairdresser only | 250 |
| Becomes barber only | 42 |
| Stays both (name says both) | 63 |
| Name says neither | 0 |
| **Total** | **355** |

The rule: *barbearia / barbeiro / barber(shop)* means barber; *cabeleireiro(a) / hairdresser / hair salon / hair studio* means hairdresser. A cabeleireiro or hair studio that says *homem / homens / masculino / men's*, and no *senhoras / feminino / women / unissexo*, is a barbershop. A name with both words keeps both.


## Becomes hairdresser only (250)

| overture_id | Name | Types before | Types after |
|---|---|---|---|
| `035217b8-0cc4-4ffe-a34c-f85861ca7fc1` | 2Ways Hair Studio | hairdresser, barber | hairdresser |
| `e076e287-bdee-41ef-bcd2-4bf543d4d568` | A T P Cabeleireiros | hairdresser, barber | hairdresser |
| `5f38e79c-3f4e-400e-a0a3-37d407b15c88` | Abel Cabeleireiros | hairdresser, barber | hairdresser |
| `dabb4718-5eda-426e-a445-508784891bf6` | Acf Cabeleireiro | hairdresser, barber | hairdresser |
| `f93134d4-cb7c-4bbb-9843-e686c8998adc` | Alberto & Roger - Cabeleireiros | hairdresser, barber | hairdresser |
| `71418594-38de-4f7b-8a3d-5d6991bdbfb6` | Alberto Ferreira Cabeleireiros | hairdresser, barber | hairdresser |
| `2b5267c2-b211-4432-bcbd-b3b54d507fec` | Alcina Cabeleireiros | hairdresser, barber | hairdresser |
| `fdf82697-5184-4862-a3c0-86c4ff4dfdfb` | Alice Cabeleireira | hairdresser, barber | hairdresser |
| `fdcff1e0-6cf0-44f3-ab51-b0638b2b0749` | Alice Cabeleireiro | hairdresser, barber | hairdresser |
| `e421cfca-9e9b-49bf-9486-61a3503fa473` | Ana Sofia Cabeleireiros / Almada | hairdresser, barber | hairdresser |
| `5fdebe40-3844-461c-92be-8a161d4f452c` | Anabarros cabeleireiros | hairdresser, barber | hairdresser |
| `b57275d3-a394-42c2-9838-4beaf0e817e1` | António Guedes Cabeleireiro | hairdresser, barber | hairdresser |
| `21ef461a-e503-4603-be70-623c0a538169` | Artur Cabeleireiro | hairdresser, barber | hairdresser |
| `848865a9-dec9-4aae-82cb-d8fc4920d3c5` | Avila Cabeleireiro | hairdresser, barber | hairdresser |
| `6b03c975-7494-437b-96c8-0dcd6a17db8a` | Axandre Cabeleireiros | hairdresser, barber | hairdresser |
| `a29afef6-ffc9-4ea2-80b4-fa84810b5439` | Beta cabeleireiro | hairdresser, barber | hairdresser |
| `4b1d01d0-d645-4059-84a0-e7cab6b75b2f` | Bruno Almeida Cabeleireiros | hairdresser, barber | hairdresser |
| `cb7394eb-02de-41cb-aba9-3a91c3c94b93` | Butterfly Cabeleireiro | hairdresser, barber | hairdresser |
| `0151eab1-c92a-4fdf-a6f1-8642e94bb352` | Cabeleireira Dani | hairdresser, barber | hairdresser |
| `9845a099-e57f-4e26-8ba0-4fc491657b4f` | Cabeleireira Esteticista de Maria da Conceicao Bras Lopes | hairdresser, barber | hairdresser |
| `4bcd516f-7b52-4f7f-b442-ab1533c26e18` | Cabeleireira Mila | hairdresser, barber | hairdresser |
| `c4a6007f-fc5d-4e98-b620-8c1348cffa81` | Cabeleireira Paula Dias | hairdresser, barber | hairdresser |
| `c9d41241-87da-4611-800c-1cf2197c0e1e` | Cabeleireira Rosy | hairdresser, barber | hairdresser |
| `b7db6ab0-a440-452f-9fb0-908c31c1830c` | Cabeleireiro 4 Estacoes | hairdresser, barber | hairdresser |
| `6fd35ac9-4000-4bdf-adc0-301184ead1d6` | Cabeleireiro Adonis | hairdresser, barber | hairdresser |
| `9f3f7d0f-3bec-4121-a35f-d0c869b4fd1c` | Cabeleireiro Albina Cardoso | hairdresser, barber | hairdresser |
| `982c565e-6ae2-433a-9b43-4800c036c678` | Cabeleireiro Alcino Lima | hairdresser, barber | hairdresser |
| `af98b287-29ca-43f1-b24a-d92697ade9fd` | Cabeleireiro Alice | hairdresser, barber | hairdresser |
| `9ba59b45-bd08-41c0-973c-0269d82005f7` | Cabeleireiro Alif | hairdresser, barber | hairdresser |
| `234a53f8-8a0c-4e91-a6fc-4ff65360b221` | Cabeleireiro Ana | hairdresser, barber | hairdresser |
| `d7540ce2-b6ed-48f4-9a08-d6a3758cf7c2` | Cabeleireiro Ana | hairdresser, barber | hairdresser |
| `b2887da2-31b5-4b45-b4ea-e5416e5da776` | Cabeleireiro Anocas | hairdresser, barber | hairdresser |
| `3e15f554-575b-46fb-8720-136d797396ed` | Cabeleireiro Assunção | hairdresser, barber | hairdresser |
| `b584f813-eca8-4993-bffd-344a4bf187f6` | Cabeleireiro Barbosa | hairdresser, barber | hairdresser |
| `aeb39440-8da5-4795-81cf-7f2d5d3a55d9` | Cabeleireiro Bela Vista | hairdresser, barber | hairdresser |
| `c96e20d7-9eaa-4088-aad3-cee82dffdbd3` | Cabeleireiro Bravos | hairdresser, barber | hairdresser |
| `a563580a-0171-4aea-85d9-52421dea89e0` | Cabeleireiro Caracol | hairdresser, barber | hairdresser |
| `c29b36ce-deb6-4716-9c8c-35885f656fe6` | Cabeleireiro Carla Neves | hairdresser, barber | hairdresser |
| `bd93b114-5787-459f-81ef-c44a12df3db5` | Cabeleireiro Carlos | hairdresser, barber | hairdresser |
| `3c8b0573-db07-43f6-8109-caf19b600606` | Cabeleireiro Charlot | hairdresser, barber | hairdresser |
| `cc26702f-62da-4b4b-a702-ee291a71e438` | Cabeleireiro Cidália | hairdresser, barber | hairdresser |
| `cdc0a4fa-5be8-4668-8b28-aff5a75254ce` | Cabeleireiro Clara | hairdresser, barber | hairdresser |
| `7379b95b-1ccb-40d4-8c9a-7426d3ba9a17` | Cabeleireiro Cláudia Barros | hairdresser, barber | hairdresser |
| `7becb467-8e33-46d8-a673-30cb8f775a4b` | Cabeleireiro Cláudia Tavares | hairdresser, barber | hairdresser |
| `7e01551c-4fdf-4f9a-ae70-0c4493f1e923` | Cabeleireiro CM | hairdresser, barber | hairdresser |
| `d52bcd01-754a-4171-9adc-7c1a218b2fbd` | Cabeleireiro Corte Perfeito | hairdresser, barber | hairdresser |
| `7bbcc101-4e66-4478-bcd7-595b62d3da23` | Cabeleireiro Cristina | hairdresser, barber | hairdresser |
| `bc5d764f-7245-4cce-a4de-50c0f5393e73` | Cabeleireiro Cristina | hairdresser, barber | hairdresser |
| `23ee6f35-b821-4262-8da6-7f3577428ef5` | Cabeleireiro da Rita | hairdresser, barber | hairdresser |
| `b96b5ebf-c67a-49dd-8b87-3e311aea7bcf` | Cabeleireiro Dalva | hairdresser, barber | hairdresser |
| `861a5a52-975a-46e6-aba5-5617df213875` | Cabeleireiro Deone | hairdresser, barber | hairdresser |
| `c86e299a-ea97-4a61-8106-98f1403779b3` | Cabeleireiro Diory | hairdresser, barber | hairdresser |
| `6e209f90-b168-47bb-9f90-923f51e411d0` | Cabeleireiro Dulce Caldeira | hairdresser, barber | hairdresser |
| `b4ce6c39-0c15-4af2-b743-aaff8660d8b4` | Cabeleireiro e Estetica Nanda | hairdresser, barber | hairdresser |
| `7984181b-96f2-4335-b38e-7043561deb02` | Cabeleireiro e Estética Rosa Soares | hairdresser, barber | hairdresser |
| `5435821e-fda8-40d7-bd45-b1b275ac29bc` | Cabeleireiro Estilo Proprio | hairdresser, barber | hairdresser |
| `5ec4bfd7-ba69-4be6-bda5-973a53054ef7` | Cabeleireiro Estética Lucita | hairdresser, barber | hairdresser |
| `f5948d59-f388-4b50-8cda-75dc53adddea` | Cabeleireiro Fidalgos | hairdresser, barber | hairdresser |
| `d01c5796-f051-4594-82ef-94cd6ffd1596` | Cabeleireiro Francelina | hairdresser, barber | hairdresser |
| `27f5bb26-7852-46ba-8819-a7b88ab33876` | Cabeleireiro Fátima Figueiredo | hairdresser, barber | hairdresser |
| `77109b07-72d5-4586-a8fe-96e200f47fcd` | Cabeleireiro Gídia | hairdresser, barber | hairdresser |
| `9e853ad0-4468-4f81-b38d-46cb1c4367da` | Cabeleireiro Horizonte | hairdresser, barber | hairdresser |
| `ab5ed8eb-848c-42a2-88e1-e2b14f0eaae5` | Cabeleireiro Instituto de Beleza Espanhol | hairdresser, barber | hairdresser |
| `b0cb709a-e7b6-4938-96c6-fdd7ee5efc75` | Cabeleireiro Isabel Martinho | hairdresser, barber | hairdresser |
| `d9fdaab7-ac95-4d4e-8bd1-b8b6472d65a4` | Cabeleireiro Isidro | hairdresser, barber | hairdresser |
| `daf52772-c286-4ade-81ef-1575b13dd0b1` | Cabeleireiro Karisma | hairdresser, barber | hairdresser |
| `43089ee4-e345-4197-8d7b-2ddfe750034f` | Cabeleireiro Lady Teo | hairdresser, barber | hairdresser |
| `f61e7391-6767-4202-887b-cbbf6203783f` | Cabeleireiro Laçarote Branco | hairdresser, barber | hairdresser |
| `82cd9e03-13c4-4e90-8ada-68666c7deb18` | Cabeleireiro Lena Conchinha | hairdresser, barber | hairdresser |
| `5c5b2b2e-b5c4-4824-a327-76dfff22eec3` | Cabeleireiro Libela | hairdresser, barber | hairdresser |
| `ba7f8e37-8921-4fea-854d-f6515f54b503` | Cabeleireiro Light | hairdresser, barber | hairdresser |
| `2e90d15f-79ee-4530-9bd4-47775d8ccbeb` | Cabeleireiro Lina | hairdresser, barber | hairdresser |
| `ac60f87a-4be4-4de5-8051-4f0fe5910f94` | Cabeleireiro Lisboa Europa | hairdresser, barber | hairdresser |
| `b35d3658-2220-4aab-8e6d-13e4b1dc3af6` | Cabeleireiro Lurdes | hairdresser, barber | hairdresser |
| `50b6e1be-ea3d-43b2-a1a3-7645b970493b` | Cabeleireiro M Y N | hairdresser, barber | hairdresser |
| `f78abae8-a4f2-423d-b757-fcebe1ee9a16` | Cabeleireiro Margarida | hairdresser, barber | hairdresser |
| `80e7e27f-b8e9-4903-994b-8dc9749c2404` | Cabeleireiro Margarida Campilho | hairdresser, barber | hairdresser |
| `66e47654-f659-423d-a037-b40a1f102da4` | Cabeleireiro Maria Raquel | hairdresser, barber | hairdresser |
| `42c8929a-b6dd-42eb-859d-ddb8f60a1283` | Cabeleireiro Maria Ângela Botelho | hairdresser, barber | hairdresser |
| `e21624de-4229-4950-bb68-fdf83245b66a` | Cabeleireiro Marijú | hairdresser, barber | hairdresser |
| `c072a89b-3345-46e8-a2be-04ea54fb1bd6` | Cabeleireiro Melro | hairdresser, barber | hairdresser |
| `c14dbe72-c550-4002-9158-e2092ecfffc7` | Cabeleireiro Micaela | hairdresser, barber | hairdresser |
| `7e5603a7-31a3-4177-a94e-9402b2227c39` | Cabeleireiro Mickael | hairdresser, barber | hairdresser |
| `2d1f1dcf-f78a-466e-aef1-8a14897acc14` | Cabeleireiro Miguel | hairdresser, barber | hairdresser |
| `368f64ab-e9f7-4e82-8c45-32093345f3f8` | Cabeleireiro Miguel Garcia | hairdresser, barber | hairdresser |
| `c07182dc-2d23-419c-b3dc-819b1e0fa4f6` | Cabeleireiro Minda | hairdresser, barber | hairdresser |
| `051eb1e6-9275-46f7-8f14-113d86c2c333` | Cabeleireiro Nandita | hairdresser, barber | hairdresser |
| `7a3d9537-6838-4357-8560-30fd4305ff9d` | Cabeleireiro Ni | hairdresser, barber | hairdresser |
| `e81ef1f2-c3ef-4c80-a0b7-9b379182b354` | Cabeleireiro Nicolau | hairdresser, barber | hairdresser |
| `7c65a96d-2b2e-4132-82d0-7ec7d3243ece` | Cabeleireiro Panita | hairdresser, barber | hairdresser |
| `d7960dc7-d1f6-479c-9b5b-658d5156bfc4` | Cabeleireiro Paula | hairdresser, barber | hairdresser |
| `b2e36b1e-563a-494a-bb0e-1a943aa5bae1` | Cabeleireiro Pedro Melo | hairdresser, barber | hairdresser |
| `ff4d9f88-495a-415f-a532-fc4d828b22c7` | Cabeleireiro Plix | hairdresser, barber | hairdresser |
| `48a346cd-a579-4c3c-b7ec-94bdff4919b4` | Cabeleireiro Pop Vague | hairdresser, barber | hairdresser |
| `c62fb43a-a899-47d4-8ddc-a8737379e2d3` | Cabeleireiro Pura Beleza | hairdresser, barber | hairdresser |
| `8890f6ec-d81b-40e7-a15e-9efe65d3b485` | Cabeleireiro Rodrigues | hairdresser, barber | hairdresser |
| `e626281e-8c49-4080-b4b4-28a1c6575ddf` | Cabeleireiro Rosinda | hairdresser, barber | hairdresser |
| `1023211d-8006-4ca8-a778-e1ad69aa0405` | Cabeleireiro Ryade | hairdresser, barber | hairdresser |
| `5d317c0e-9b22-41c9-9d01-416dfd7baf87` | Cabeleireiro Salão Verde | hairdresser, barber | hairdresser |
| `715d7ada-3d52-4801-9410-c240a786abd0` | Cabeleireiro San Vincent | hairdresser, barber | hairdresser |
| `e3badce8-6035-401d-88b9-0a6554e57d17` | Cabeleireiro Sanremo | hairdresser, barber | hairdresser |
| `7ce0b322-e847-4882-9257-0f81e3f66d13` | Cabeleireiro Sofia | hairdresser, barber | hairdresser |
| `631455c1-704b-4674-ba3a-67bb57538651` | Cabeleireiro stephane | hairdresser, barber | hairdresser |
| `2605e1e2-1fbb-4896-9d4b-bf33b4447a5f` | Cabeleireiro Suiça | hairdresser, barber | hairdresser |
| `be26d183-579e-4af1-87a7-dc49cc47be39` | Cabeleireiro Susana & Paulo | hairdresser, barber | hairdresser |
| `cab8d74e-9f5e-42bf-b205-569cf2fa17cf` | Cabeleireiro Suzibel | hairdresser, barber | hairdresser |
| `a9c663ab-ed0a-4a8a-9623-e435c03cb86c` | Cabeleireiro São Joao da Praca | hairdresser, barber | hairdresser |
| `a1e09083-4bef-45a5-abb4-6699671d1738` | Cabeleireiro Teresa Almeida | hairdresser, barber | hairdresser |
| `706359f1-0a72-41eb-86bd-7187b8f1d30f` | Cabeleireiro Toque Ideal | hairdresser, barber | hairdresser |
| `9c390c2a-ba5f-4bb8-8b71-3376b13e20f0` | Cabeleireiro Valdete Salgado | hairdresser, barber | hairdresser |
| `61c6c2f4-cc5d-4284-90c1-f5146f3c48f5` | Cabeleireiro Veronique | hairdresser, barber | hairdresser |
| `aab423b9-c37c-4e4a-bfea-107a420465bf` | Cabeleireiro Versalhes | hairdresser, barber | hairdresser |
| `44aee64e-aba6-4bfc-a042-14cb2f080457` | Cabeleireiro Vitorino | hairdresser, barber | hairdresser |
| `5e7e6985-82de-4e87-9252-3815f6c18fc8` | Cabeleireiro Vitorino | hairdresser, barber | hairdresser |
| `dd8484c2-6587-4dca-ae88-816901effb21` | Cabeleireiro Women | hairdresser, barber | hairdresser |
| `e009f0c6-58d2-467a-83b3-15d22d46a9c5` | Cabeleireiro Zirita e Debora | hairdresser, barber | hairdresser |
| `24da8c67-d422-40ea-9ea6-47db763bc708` | Cabeleireiros Catarina | hairdresser, barber | hairdresser |
| `f2aea2c1-8901-4c48-a8c1-9d0fa6d33330` | Cabeleireiros Célia & Paula | hairdresser, barber | hairdresser |
| `e0556db7-12ba-4ef0-a1e1-6249cf8470f9` | Cabeleireiros Elyse | hairdresser, barber | hairdresser |
| `eb6961a7-2765-4922-a869-37a19785d21c` | Cabeleireiros Fidalgo | hairdresser, barber | hairdresser |
| `80ae8d33-1fa8-4b8e-b780-7c1442852d02` | Cabeleireiros Helenos | hairdresser, barber | hairdresser |
| `904a43c8-aac6-46af-9740-bd82530f5eac` | Cabeleireiros Laura | hairdresser, barber | hairdresser |
| `4326e632-581d-4177-a0e8-9623033c8375` | Cabeleireiros Monteiro's | hairdresser, barber | hairdresser |
| `108404ad-0875-405a-8963-85c7b704e5f6` | Cabeleireiros Pragal | hairdresser, barber | hairdresser |
| `82d5694b-9586-4f15-8432-b0e8d3f032cf` | Cabeleireiros Sandra Pacheco | hairdresser, barber | hairdresser |
| `9ddbe36b-e883-4f9e-8bae-cb35befdd14c` | Cabeleireiros Sofisara | hairdresser, barber | hairdresser |
| `ffae869f-659f-405c-9441-6eb86bb8a6a9` | Carla Cabeleireiros | hairdresser, barber | hairdresser |
| `d53937a0-479a-4eac-96da-4677fdd64e0c` | Carla Coelho Cabeleireiros | hairdresser, barber | hairdresser |
| `42e5cde1-1ca1-455d-9a32-ebaa3478c79e` | Carolina Cabeleireira | hairdresser, barber | hairdresser |
| `a1dc3d28-111a-418d-a45b-ce5024acdf43` | Carvalho Cabeleireiro | hairdresser, barber | hairdresser |
| `790e3051-b57f-4b78-9233-58775a61dbbb` | Castanheira Cabeleireiros | hairdresser, barber | hairdresser |
| `9f014015-78e4-4141-9804-5bd2b3926524` | Centro de Estetica Cabeleireiro Baeta | hairdresser, barber | hairdresser |
| `e96a6666-cfa1-4f6e-98a4-d9660f883850` | Charme Afonsoeiro Cabeleireiro | hairdresser, barber | hairdresser |
| `72254bca-f15e-46a3-b958-148d71942b86` | Charme Cabeleireiro | hairdresser, barber | hairdresser |
| `11431610-cf8a-4966-8e21-c7adf36313ab` | Cheetah Hair Studio | hairdresser, barber | hairdresser |
| `aa1a93ea-8504-4bb1-8a5e-e3e5635328b4` | Cortibel Cabeleireiro | hairdresser, barber | hairdresser |
| `761d091a-bd86-4692-bae9-56d6b78f4e13` | Cristal Azul Cabeleireiros | hairdresser, barber | hairdresser |
| `fa48e372-0dc4-4e33-aa98-db79e579abe9` | Cátia Moço Cabeleireiro | hairdresser, barber | hairdresser |
| `f85c5dd7-b0c4-4200-8e46-9d13bb0ca40a` | Célia Cabeleireiros Unipessoal | hairdresser, barber | hairdresser |
| `16ce1b2b-5c72-4eb6-8bcf-b35ce92c3a8b` | Daniel & Olinda Cabeleireiros | hairdresser, barber | hairdresser |
| `271c2cbc-c69c-48c3-8c29-1f5f2d1c61a1` | Daniel Cabeleireiros | hairdresser, barber | hairdresser |
| `7e79bd43-044e-4daf-baa5-6a1f8ebcb6ca` | Domingos Macedo Cabeleireiros | hairdresser, barber | hairdresser |
| `ab884044-e6cb-4d1a-a00a-d6e99d85e5da` | Domus Hair Studio | hairdresser, barber | hairdresser |
| `82ce981a-6b26-40ba-9cc6-20cbe1bda9dd` | Duques Hairstudio | hairdresser, barber | hairdresser |
| `10349d4f-f339-410c-8647-f98f166bbe91` | Década hair studio | hairdresser, barber | hairdresser |
| `ca0ab5ab-2e61-44fd-b52f-f33aac748796` | Elephant Hair Studio | hairdresser, barber | hairdresser |
| `f9375ac8-8cc8-486c-a1d3-b4f739a33b29` | Elimena Cabeleireiros | hairdresser, barber | hairdresser |
| `b1baf087-15f8-46f1-b8c3-ba7041891b03` | Elisabete Cabeleireiros Unipessoal | hairdresser, barber | hairdresser |
| `a3bcafdb-0268-459d-8e5e-465856e24d97` | Emilia Gomes Cabeleireiros e Estetica | hairdresser, barber | hairdresser |
| `30491205-692d-4806-a8ad-0c4713732ed5` | Fernanda Cabeleireiros | hairdresser, barber | hairdresser |
| `b13c82f3-037b-4e9d-a9c1-68ffb1934e48` | Fernanda Cabeleireiros | hairdresser, barber | hairdresser |
| `914a831e-a5da-44b4-9b1a-81efcc8484b0` | Ferreira Cabeleireiros | hairdresser, barber | hairdresser |
| `e3fd5acc-12a9-42a7-a833-d6396c5ae8ce` | Franciele Cabeleireiro | hairdresser, barber | hairdresser |
| `b0e570c3-5bd4-46ff-b1b9-9110334280ce` | Grace cabeleireiro | hairdresser, barber | hairdresser |
| `85a36597-f22b-4f5d-bc30-b610d9166e80` | Graciete Cabeleireiros | hairdresser, barber | hairdresser |
| `3bc10e06-a1f0-4c0d-8398-981130237c85` | Granja Cabeleireiros | hairdresser, barber | hairdresser |
| `78ed5ad3-dc2a-4041-8a11-05b8c8160e75` | Graça Barreira Cabeleireiros | hairdresser, barber | hairdresser |
| `ba2525ac-71c2-49b2-97ff-64084478c142` | Graça Cabeleireira | hairdresser, barber | hairdresser |
| `0ce66b0f-5dd9-401a-8861-1ccb19ace5ac` | Guillotine Hair Studio | hairdresser, barber | hairdresser |
| `b3d5496e-7edf-4559-b9c2-884041333c39` | Helena Sousa Cabeleireiros e Estetica | hairdresser, barber | hairdresser |
| `d379807f-7d20-4534-99c4-d92defa21fbc` | Hermany Cabeleireiros | hairdresser, barber | hairdresser |
| `9ede3236-84c9-4348-8df7-f93c201d4c3a` | Hesadu-Cabeleireiros | hairdresser, barber | hairdresser |
| `43b43c9d-3d8d-4094-919a-1f3e78dcde93` | HR Cabeleireiro | hairdresser, barber | hairdresser |
| `353a9c48-4831-4397-af3f-71767b00eec0` | Idalina Cabeleireira | hairdresser, barber | hairdresser |
| `83b792e8-10ab-471d-9403-7eec9371a348` | IF Cabeleireiros | hairdresser, barber | hairdresser |
| `6562b52a-4aee-4e13-8083-d04926f13ee3` | Iluminados Hair Studio | hairdresser, barber | hairdresser |
| `9e051673-5a64-4981-a9f7-07d96b42f7c7` | Imagens de marca cabeleireiros | hairdresser, barber | hairdresser |
| `09fc271e-9014-46c9-aca9-b1dbfd8bb197` | In-Foco Cabeleireiro | hairdresser, barber | hairdresser |
| `49c2746e-323e-48b8-956e-dd6c954261da` | Incógnito Cabeleireiros | hairdresser, barber | hairdresser |
| `dc45d6db-508d-470d-9e64-eb5b2fd3b898` | Ines Pereira - Cabeleireiros | hairdresser, barber | hairdresser |
| `dbfaa957-bf09-46b6-a912-50efed6bd5b2` | Inez Santos Cabeleireiros | hairdresser, barber | hairdresser |
| `41be8270-1ec9-4759-b0cb-225e278bbec7` | Irene & Cristina - Cabeleireiros | hairdresser, barber | hairdresser |
| `be539b0b-cfb0-437f-933f-1bbe06f7e3e6` | Isabel Penteados Cabeleireiros | hairdresser, barber | hairdresser |
| `c71048de-d979-4f42-acdd-10995c38a417` | Isabel Reis Cabeleireiros | hairdresser, barber | hairdresser |
| `102d73bf-3776-455d-9616-0e5661bdce2f` | Ivone Silva Cabeleireiros | hairdresser, barber | hairdresser |
| `dfc015cd-1cb5-459a-bbe3-02a5fb1af23a` | Jessy&guga Cabeleireiros | hairdresser, barber | hairdresser |
| `0fa42d9e-26ba-48fe-8b18-459e534e61de` | Joao Cabeleireiro | hairdresser, barber | hairdresser |
| `cf882dee-ebe3-43fa-99d9-7e8be94e3c10` | JoelHair - Cabeleireiro | hairdresser, barber | hairdresser |
| `528a839a-3af2-4d3c-ad01-0526201686ea` | Jorge Machado Cabeleireiro | hairdresser, barber | hairdresser |
| `30995d6c-9639-40c6-8394-1584c08e8754` | José Carlos Cabeleireiro | hairdresser, barber | hairdresser |
| `9246ae62-d9c2-4174-a311-996aae9c4d9b` | Júlia Gomes da Cunha - Cabeleireiros | hairdresser, barber | hairdresser |
| `7ecc6507-2ea8-4e87-a48c-913db6a865f8` | Karla Cabeleireiro | hairdresser, barber | hairdresser |
| `75f42694-3a40-40fe-96a9-3a5d3f013603` | Kutz Hair Studio | hairdresser, barber | hairdresser |
| `7aff6ed0-08af-401c-8467-a56a0969e8a1` | Linda Cabeleireiros | hairdresser, barber | hairdresser |
| `055ba590-f23a-4207-89ad-b6c86d9ce4eb` | Lito's Cabeleireiros | hairdresser, barber | hairdresser |
| `3236df99-4008-458c-9c55-88feb846cd11` | Lúcia Cabeleireiros | hairdresser, barber | hairdresser |
| `cc068d9a-4faa-4792-9478-c5e3d06715d3` | Manel Cabeleireiro | hairdresser, barber | hairdresser |
| `280c860d-3ce4-41f7-b943-5b217d62d4d5` | Margarida Pereira Cabeleireiro | hairdresser, barber | hairdresser |
| `fa63cbdb-7664-4641-a32b-8772d1a58079` | Maria Jose Mourao Monteiro Cabeleireiros | hairdresser, barber | hairdresser |
| `1d477c8d-9237-44ba-a9c8-667400166c7d` | Maria José Cabeleireiros | hairdresser, barber | hairdresser |
| `0b43e9bb-ac42-43d7-86c4-ad6deda20d47` | Marita Cunha Cabeleireira | hairdresser, barber | hairdresser |
| `e597c5e0-48f5-4055-b7fb-ad58aba35d7c` | Marques Cabeleireiros | hairdresser, barber | hairdresser |
| `ee6b5908-9c4b-4ea2-879c-e11ad9c92db9` | Mena Cabeleireiros | hairdresser, barber | hairdresser |
| `15696f70-b8ab-48b1-94a8-4a064b717e6a` | Miguel Oliveira Cabeleireiros | hairdresser, barber | hairdresser |
| `788621df-562d-4fc8-9805-74d3081ee61c` | Mila Cabeleireiro | hairdresser, barber | hairdresser |
| `5019e463-20e5-4417-b1b1-8233848c7157` | Nanda Cabeleireiros | hairdresser, barber | hairdresser |
| `aecbeff5-fbf0-4c4d-ad7a-07ebf5ae9f07` | Nani Cabeleireiros | hairdresser, barber | hairdresser |
| `b3c252fb-b78a-4266-9581-59bf770a60a9` | Np Cabeleireiros | hairdresser, barber | hairdresser |
| `338f67f7-4d9b-4732-9078-b5cdcada9563` | Patricia Pierre Cabeleireiros | hairdresser, barber | hairdresser |
| `acdc27d4-6674-4863-89c3-a81c6c0ab98a` | Patrick Cabeleireiro | hairdresser, barber | hairdresser |
| `fe17f8ec-532d-429d-96de-871b7b4537a7` | Paula Bras Cabeleireiro | hairdresser, barber | hairdresser |
| `1d95c213-dea8-41cc-8b36-52737ac096af` | Paula Correia Cabeleireiros | hairdresser, barber | hairdresser |
| `f69e2813-7e4c-4c45-91f1-74ec90876d91` | Paula Teixeira Cabeleireiros | hairdresser, barber | hairdresser |
| `28e00e2e-4335-477e-b78b-d98961b0dc07` | Pedro Cabeleireiro | hairdresser, barber | hairdresser |
| `e128c919-8582-4068-8b8c-b6dbe3e51213` | Pedro Cabeleireiro | hairdresser, barber | hairdresser |
| `b7a29291-23f6-4176-94ec-785db3889a5b` | Pedro Pinto - Cabeleireiro | hairdresser, barber | hairdresser |
| `2aaef1d4-fd4e-41ed-b74a-82f3f459501c` | Pena Hair Studio | hairdresser, barber | hairdresser |
| `be85091a-c95c-440b-9f56-b51bcd6ad79f` | Pente & Corte Cabeleireiro | hairdresser, barber | hairdresser |
| `943fd7e1-85e2-4103-bede-0a39707bbb86` | Pentearte cabeleireiros | hairdresser, barber | hairdresser |
| `eeb1e9e4-1f41-4e5a-95ce-c329a38e3df2` | Presentelegante Cabeleireiros by Celeste Matos | hairdresser, barber | hairdresser |
| `00eca55f-eefb-4e70-a87a-6a8fac66b9c8` | QB Cabeleireiros | hairdresser, barber | hairdresser |
| `71844c40-7c14-43df-a6f6-45236553b4c0` | Raquel Cabeleireiro (Dorita) | hairdresser, barber | hairdresser |
| `b2e553e9-b336-4f4b-a025-2b64992fc972` | Regiane Cabeleireiros | hairdresser, barber | hairdresser |
| `441a22fc-c32c-49cd-92d5-bb3e86284359` | Restelo Sol Cabeleireiro | hairdresser, barber | hairdresser |
| `ad56d00c-bcb2-456b-a52b-720fce5ae073` | Rogério’s Cabeleireiro | hairdresser, barber | hairdresser |
| `0b7ca67f-eccd-4847-9058-2805fc4c36f9` | Rui Machado Hair Studio | hairdresser, barber | hairdresser |
| `a93ff640-8c07-4e86-91f0-abbfcc5f1f10` | Salao Fania Cabeleireiros | hairdresser, barber | hairdresser |
| `d327ab7c-1c38-4cbc-8573-10f9b8f9cfe8` | Salao perfil cabeleireiros | hairdresser, barber | hairdresser |
| `1211cd37-fed3-4816-b703-00461a695159` | Salão Cabeleireiro e Estética Helena Dias | hairdresser, barber | hairdresser |
| `d109d5ea-d52d-4436-af6e-37797d77bcd3` | Salão Cabeleireiro Salúquia | hairdresser, barber | hairdresser |
| `b9300292-2d4a-471e-9974-c13246781b42` | Salão Teixeira Cabeleireiro | hairdresser, barber | hairdresser |
| `187708f7-055d-4849-8609-9264aec8e1d3` | Samanta Cabeleireiros | hairdresser, barber | hairdresser |
| `932c19bc-b2e6-4321-a150-07bf42a8dda0` | Sandra Cabeleireiro | hairdresser, barber | hairdresser |
| `b9bfa5ac-eefd-4aa6-bf45-aa5715951f37` | Sandra e Cristina Cabeleireiras | hairdresser, barber | hairdresser |
| `ad8d0225-c17b-4355-aca7-78f3d2407791` | Sanjam Cabeleireiros | hairdresser, barber | hairdresser |
| `de145c7e-82f7-46b9-a40a-961f12e6930e` | Sara Cabeleireiros | hairdresser, barber | hairdresser |
| `749d96ec-c5e1-4a25-a7c1-881d3bcb8076` | Sargaceira Cabeleireiros | hairdresser, barber | hairdresser |
| `7e03106a-c72f-42da-b50a-c81f8ccfe467` | Satybeauty Cabeleireiro | hairdresser, barber | hairdresser |
| `c06f723c-cf4a-4ba4-95dd-366ed4f0a3e2` | Selene Cabeleireiros | hairdresser, barber | hairdresser |
| `a300f093-7cdf-401e-b989-2501cd3f93ed` | Sergio Filipe Cabeleireiros | hairdresser, barber | hairdresser |
| `abd1dfcc-9a55-4f51-ba87-dd5128da6446` | Simão Cabeleireiro | hairdresser, barber | hairdresser |
| `cf25c1fe-a014-459f-bae8-d25b4b73d2e4` | Siria Cabeleireira | hairdresser, barber | hairdresser |
| `cdcc60c1-1a5b-4d32-8e82-6705fd6680fa` | Sonia Magalhães Cabeleireiro | hairdresser, barber | hairdresser |
| `575f095f-752b-4896-b771-8cf059842c06` | SR Cabeleireiros | hairdresser, barber | hairdresser |
| `2ef8597c-a55b-4e0c-8ad6-a6cfe4824f07` | Studio 08 cabeleireiro unissexo | hairdresser, barber | hairdresser |
| `236d6e41-5574-4e9b-8700-cff4438d823f` | Sutil Cabeleireiros | hairdresser, barber | hairdresser |
| `d4aaddfd-2489-4fb7-b1f8-4b90c3763b53` | Sérgio Mendes hair studio | hairdresser, barber | hairdresser |
| `0493ca64-e244-4e27-a290-2ba07eced0f0` | Taveira Cabeleireiros | hairdresser, barber | hairdresser |
| `6fe06cd5-fb8c-4868-9ebf-a229d91f9087` | Teresa Afonso Cabeleireiro | hairdresser, barber | hairdresser |
| `e1a8abde-f2c0-4e8e-8718-257607ea3741` | Teresa Vieira Cabeleireiros | hairdresser, barber | hairdresser |
| `0c98d315-597c-4bd1-bc4d-a6c2e79e5768` | Thomluc -  Formação Profissional Cabeleireiro e Estética | hairdresser, barber | hairdresser |
| `55d95287-225f-4d6b-808d-1b6b696649d7` | Three brothers cabeleireiro | hairdresser, barber | hairdresser |
| `1443ca24-49f6-4b29-8c3d-f6b227adc416` | Tiago Prata Cabeleireiros | hairdresser, barber | hairdresser |
| `5be9218a-f026-4072-817f-2eaec46d9d83` | Topázio Cabeleireiros | hairdresser, barber | hairdresser |
| `bb363105-a4b2-4c1e-ad6e-f8529b62113e` | Vieira Cabeleireiros | hairdresser, barber | hairdresser |
| `2064317a-d464-43ae-add6-70f64e936dd1` | Visual Cabeleireiro | hairdresser, barber | hairdresser |
| `b7359cde-4f91-40d2-bcef-cbe8bce2f678` | Vortex Hair Studio | hairdresser, barber | hairdresser |
| `e24f4ad7-7d0a-49ba-90d1-cf9134deda1d` | Vítor Cabeleireiro | hairdresser, barber | hairdresser |
| `37351697-c57d-44e1-b1af-a6647add2c93` | Zenique Cabeleireiro | hairdresser, barber | hairdresser |
| `2fcdcc61-f4da-4e40-822a-15222636dabb` | Zira Cabeleireiro | hairdresser, barber | hairdresser |

## Becomes barber only (42)

| overture_id | Name | Types before | Types after |
|---|---|---|---|
| `d33304f0-076f-4193-a3d2-c45eb344cf9b` | 19 Men's Hair Studio | hairdresser, barber | barber |
| `26e45513-cb6d-477e-9e3b-01cc979d2cb0` | Alves Barbearia | barber, hairdresser | barber |
| `3ed31409-89c5-4374-a542-35c20a7048ee` | Armindo Barbearia | barber, hairdresser | barber |
| `d0002da3-384b-49a0-abdb-65147c7210ae` | art LY studio • Salão de Beleza • Barbearia / Vila Nova da Telha | barber, hairdresser | barber |
| `d727529d-7c7b-4f0c-9cd3-3257eb1cd136` | Barbearia Cascais | barber, hairdresser | barber |
| `0f9c646b-4775-41cc-8e0a-566976ba9c0a` | Barbearia Castelo | barber, hairdresser | barber |
| `e2a0a56b-816f-4c74-8520-daf7a0429665` | Barbearia da Olinda | barber, hairdresser | barber |
| `4abc9b98-5d1b-4c19-ba5f-a9e875fc94a3` | Barbearia do Mercado | barber, hairdresser | barber |
| `c60bc4d4-613d-441f-82a5-ecb0c7f2db82` | Barbearia do Nepal | barber, hairdresser | barber |
| `16b0b0ea-7531-4359-a240-9ace4cbbbafd` | Barbearia do Prata | barber, hairdresser | barber |
| `c415b638-2c84-486a-97e5-1d246a5abb06` | Barbearia do Sameiro | barber, hairdresser | barber |
| `99e84e2d-1bb7-4680-b76b-8ec08c2cfa72` | Barbearia Funcheira | barber, hairdresser | barber |
| `9ffd7d95-352f-49d6-98ef-da69675bddc5` | Barbearia Malveiro | barber, hairdresser | barber |
| `6bfaaca8-8ceb-47cc-8c3c-fb13a32b9713` | Barbearia Mineiros | barber, hairdresser | barber |
| `0cce0b94-4061-442b-969a-b82f582cdee0` | Barbearia Moustache | barber, hairdresser | barber |
| `787a6b28-c498-4069-80ed-e77df537eb31` | Barbearia Ortiz Haircuts | barber, hairdresser | barber |
| `cc34ac2f-1608-43b2-97db-b7c17a494b37` | Barbearia Perdigao | barber, hairdresser | barber |
| `1f7a9715-b739-4f32-ad4d-3a963734c766` | Barbearia Ritz | barber, hairdresser | barber |
| `6eb8d3b2-9b2d-4225-a05d-7cf6159bf288` | Barbearia S. José | barber, hairdresser | barber |
| `12433107-854d-4a92-ba42-05f85bbd2266` | Barbearia Silva | barber, hairdresser | barber |
| `6de8edaf-4755-4615-87ed-30173c5d2d52` | Barbearia Xiga | barber, hairdresser | barber |
| `1fc3cbfb-a120-41a1-8d5a-47d00763ec7b` | Barbearia Álvaro | barber, hairdresser | barber |
| `6f6e540b-5571-409a-807d-f5ca4506f952` | Cabeleireiro Caboz para Homens | hairdresser, barber | barber |
| `b8685d6a-c24d-4b44-945a-d7aea73afa63` | Cabeleireiro de Homem CasaBlanca | hairdresser, barber | barber |
| `a0a05287-74ce-4d70-9b4b-5482314f7381` | Cabeleireiro de Homens | hairdresser, barber | barber |
| `503b9718-2197-4eab-9b95-5e2297196b99` | Chocolate Mini Spa - Barbearia - Barbershop | barber, hairdresser | barber |
| `872a5e41-87c0-48b2-8a37-e0128d335a8b` | Corte Design-Cabeleireiro de homens | hairdresser, barber | barber |
| `b431b1bb-503b-4ffe-a911-5f71b02b67c3` | Espaço C - Cabeleireiros de Homens | hairdresser, barber | barber |
| `db70ed28-7e88-44f0-8f92-536c83b9f062` | Hugo Gilvaz Cabeleireiro De Homens | hairdresser, barber | barber |
| `98232694-8476-4f82-90d4-6cd956d0eb58` | Jorge Nogueira - Cabeleireiro de Homens | hairdresser, barber | barber |
| `50de3bec-52d6-4ccf-bb62-08c5af5a881f` | Just men - Cabeleireiro de Homens | hairdresser, barber | barber |
| `798f102f-baee-4911-bddb-c53abca0ae6c` | Kefi barbearia | barber, hairdresser | barber |
| `a4120293-adb7-4d21-af58-0c6f090ebbbb` | KIM Cabeleireiro de Homens - Hairstylist | hairdresser, barber | barber |
| `4074bf12-093f-473a-b095-3e0c552ab60a` | Marco silva cabeleireiro de homens areias s vicente | hairdresser, barber | barber |
| `6443a70e-37d1-48c5-9614-ec60fa6bcc30` | O Fernando Barbearia | barber, hairdresser | barber |
| `ef6dba93-fd10-46ca-b908-ef7a9ec71306` | Old School Barbearia | barber, hairdresser | barber |
| `9edcdf4a-16e9-425a-9f9c-0fa6f785733a` | ORLY Cabeleireiro Masculino | hairdresser, barber | barber |
| `c62dcef9-adf6-4d6e-85f9-d252e299c3f9` | Patrícia Cabeleireiro Homem | hairdresser, barber | barber |
| `094b11d6-e98f-472b-9df0-b50ad47cd0c9` | Paulo Rocha Cabeleireiro Masculino | hairdresser, barber | barber |
| `f8cce3a1-1457-4eea-9df1-a99041785c31` | TOP Cabeleireiro Masculino | hairdresser, barber | barber |
| `310192a3-d4e1-4269-89bd-896bb980163d` | V.Barbearia | barber, hairdresser | barber |
| `e86aafc3-fb68-4f27-9db4-d2e8e999c3fc` | Zeze Barbearia | barber, hairdresser | barber |

## Stays both (63)

| overture_id | Name | Types |
|---|---|---|
| `e2765542-48a5-4beb-afce-105b8feddef4` | Adri Cruz - Cabeleireira/Barbeiro | barber, hairdresser |
| `f57092b2-383b-4d05-9e1a-384e07c71771` | Amadeu's Cabeleireiro e Barbearia | hairdresser, barber |
| `b032c02f-5126-4663-99b9-89bd9808ec6d` | Amigos Cabeleireiros Barber Shop Montijo | hairdresser, barber |
| `99b7b1b9-2628-4f34-8e5a-c3906d93d1b2` | Andy Rey Barbeiro Cabeleireiro | barber, hairdresser, salon |
| `1b20a943-8da5-4736-83f8-aa0184c11d8e` | Barbearia & Cabeleireiro unissexo do FINO | hairdresser, barber |
| `5aa6627d-a5d9-491b-b773-147b72eb6506` | Barbearia e Cabeleireira Bessas | hairdresser, barber |
| `c2c315fe-8263-4d34-83c4-564570bef407` | BARbearia e Cabeleireiro by Henrique Ribeiro | barber, hairdresser, salon |
| `98f1c6ce-cefb-4ab7-aca5-1b97bc2c8a55` | Barbearia e Cabeleireiro Garibaldi | barber, hairdresser, salon |
| `cd6f9ca1-bd16-44e2-a714-f773721dca23` | Barbearia Ibel Cabeleireiros | barber, hairdresser |
| `0594f296-092d-4ce9-ad77-15846958f9a4` | Barbearia/Cabeleireiro | barber, hairdresser, salon |
| `84bed9b4-2b12-4724-9534-f6f7698ae736` | Barbeleiro - Barbeiro & Cabeleireiro | barber, hairdresser, spa |
| `f7df5f64-b2b8-4c92-8b46-4f93b68739b2` | Cabeleireira E Barbearia | barber, hairdresser |
| `1516f887-098b-4d54-9639-4c124b965be0` | Cabeleireiro barbeiro renascer de novo | barber, hairdresser, salon |
| `c02559cc-cd81-45bb-81c4-bdc08cdce4e7` | Cabeleireiro de Homens&Barbearia "Quintino" | barber, hairdresser, salon |
| `fb2ddcb8-25a2-4da0-9a79-1870a150ec90` | cabeleireiro de homens(barbearia) | hairdresser, barber |
| `16bfa26e-5dae-4b7a-8c16-26733c95b537` | Cabeleireiro e Barbearia | hairdresser, barber |
| `d7364326-e945-48ae-b248-1bfc935bdd0d` | Cabeleireiro/Barbeiro da Zoya | barber, hairdresser, salon |
| `53584143-3295-4add-95c8-a4a27ecb6e8b` | Cabeleireiros & Barbearia - Patrícia Rodrigues | hairdresser, barber |
| `962c9d0e-0279-4ef9-9029-299705030c75` | Cabeleireiros Barber Shop Estética | hairdresser, barber |
| `76e94d24-534f-4a12-8c7a-17159e48dd83` | Cana Caiana Cabeleireiro Barbeiro | barber, hairdresser, spa |
| `b7ded134-462c-4e49-9672-e9846c58fea1` | Carlos Mota Cabeleireiro e Barbeiro de Homem | hairdresser, barber |
| `dee4e00e-ce6c-4651-86dc-edad0d53ff3a` | Carluz Cuba Hair Studio Barbearia | hairdresser, barber |
| `aa8a7ad6-45bc-466b-92d7-5ff1292c1940` | Cecília Antunes - Cabeleireiro, Estética e Barbearia | barber, hairdresser |
| `4fc71b5a-6384-4c47-8a7f-f162f4c88a66` | D&N Cabeleireiro Barbearia Estética | barber, hairdresser, spa |
| `29360b4c-fbd1-495a-abef-627656f6e331` | Daniela Dias Cabeleireiro, Estética e Barbearia | barber, hairdresser |
| `947defc6-a074-4339-8951-fedb79570d0e` | Double F Barbearia & Cabeleireiro | hairdresser, barber |
| `f1a0bd1f-bcbe-495a-96b2-ad5dd9008398` | Filipa Silva Cabeleireiro e Barbearia | barber, hairdresser, spa |
| `3d53e169-f801-4f8f-90a3-b454a224be7e` | Fusion / Barbearia, salão de cabeleireira e estética | hairdresser, barber |
| `fb273642-c86a-42b0-a86b-7b695571d048` | Fusionglamour Cabeleireiro & Barbearia | barber, hairdresser, spa |
| `a2d6e21f-257e-4def-aef9-79fb6a9461cc` | Fátima Cabeleireiro e Barbearia | barber, hairdresser |
| `8c625cb6-1581-4e15-ae91-e4bbd39284c6` | GCR Cabeleireiro & Barbearia | barber, hairdresser, spa |
| `59e6c3a3-2e01-4c9a-af69-2b19312c481b` | Gi Viana Cabeleireiros e Barbearia | barber, hairdresser, spa |
| `c4281f37-89c8-42d9-84d4-1de5e7e73848` | Glam Studio- cabeleireiro/barbearia/ estética | hairdresser, barber |
| `2f985db9-d9df-4714-b53b-160e4d091b3f` | Gusbarber Cabeleireiro de Homens Barbearia | hairdresser, barber |
| `ba4d3e85-a728-450d-8ca0-0ce637ede449` | Hugo Pontes Cabeleireiro/Barbeiro | barber, hairdresser, salon |
| `8943e813-41c9-49bb-904d-12d9b69d26d6` | Kontrast – Cabeleireiro, Barbeiro & Estética | barber, hairdresser, spa |
| `fd895903-2cc6-40b8-ae2b-d0b58970b4d7` | LS Cabeleireiros & barbearia | hairdresser, barber |
| `198764ab-1467-46a0-bef9-c443f61bda62` | Maria Rodrigues Cabeleireiros Estetica and Barbearia | barber, hairdresser, spa |
| `2d480d77-3d7c-4bbd-92a4-72abc66ddfba` | MB Cabeleireiro / BarberShop | hairdresser, barber |
| `1e077f1d-1d8a-4d51-83f6-b31373792f94` | MC Cabeleireiro & Barbeiro | barber, hairdresser |
| `cf1f8f2f-9584-405f-835f-8d470aefe4d0` | MLSG Barbearia Cabeleireiro de Homens | barber, hairdresser, spa |
| `a68e4384-d9df-4373-9c73-828b0b607fa9` | MZ Barbearia, Cabeleireiro e Estética | barber, hairdresser, salon |
| `32fd6e8f-44a4-4d33-ac19-660ca953c976` | Márcio de Oliveira Cabeleireiro/barbeiro | hairdresser, barber |
| `b67567ec-d448-4abd-8a80-5ad59a93ec57` | N&H- Cabeleireiro, Barbeiro e Estética | barber, hairdresser, salon |
| `d694d795-2d47-4f46-932c-7e24b23ba487` | Nexus Barbearia e Cabeleireiro | hairdresser, barber |
| `cd879b18-3c53-41e9-bac2-84a0b5330f6b` | Novo Visual Cabeleireiros e Barbearia | barber, hairdresser, spa |
| `4bdceb7a-16f4-42bf-aa70-fcedcd26d3da` | Nuno Cabeleireiro e Barbearia | hairdresser, barber |
| `5f63835e-74e4-4af4-8eb8-2a67079927dc` | Oficina do Barbeiro - Barbearia, Cabeleireira, Piercing & Tattoo | tattoo, hairdresser, barber |
| `72b2054e-f8c7-4c5e-93cd-91aa7e3cde13` | Patriciana cabeleireiro barbearia e estética | barber, hairdresser, salon |
| `14ec3995-a136-45ac-9104-e3410e4b0405` | Regina Nazareth Salão de cabeleireiro / Barbearia | barber, hairdresser, salon |
| `bde0defd-a612-4a2f-88ea-f59e07fee711` | Royal Cabeleireiro Barbearia e Estética | barber, hairdresser, salon |
| `95d62d29-130b-4ed5-ad58-8ba7a1ddc353` | Rute Almeida - Cabeleireiro e Estetica de Senhoras & Barbearia | barber, hairdresser, salon |
| `36fae3f3-9f54-4b32-b9b9-28f69d1e686c` | Salão Filipe cabeleireiros barbearia | barber, hairdresser, spa |
| `97064243-5c27-4f65-8340-45cc41727fa1` | Sandra Alves - Cabeleireiro, Barbearia & Estética unissexo | hairdresser, barber |
| `a1d25214-f085-49fc-bb10-03461332fb3f` | Sandrinho cabeleireiro barbeiro | barber, hairdresser |
| `596010a6-8eed-408b-aef9-9f5c6258b42d` | SF Cabeleireiro E Barbearia | barber, hairdresser, spa |
| `5f46dc58-56ed-47da-9f5b-dfc96d4e2093` | Sofia Teles Cabeleireiro&Barbearia | barber, hairdresser, spa |
| `69ccaa0d-39a3-4cb8-bb1f-3cf1b7185d20` | SP Cabeleireiro, Barbearia & Estética | barber, hairdresser, salon |
| `5242c696-9cce-4ce0-a794-245d85aa36d9` | Studio Minucelli Cabeleireiro e barbearia | barber, hairdresser |
| `e7a7ea91-950e-40a5-992b-917094bd041a` | Sãozita Cabeleireiro & Barbearia | barber, hairdresser, spa |
| `2ea9a1f1-5033-4c67-8eaf-57652e62b8e9` | Tiago Lopes barbershop\ cabeleireiro | hairdresser, barber |
| `6653086d-d87b-4187-ba31-34d79f54c094` | Tó Pereira Cabeleireiro & Barbearia | hairdresser, barber |
| `84b122c4-1d6f-4649-ad17-ac04aed791b9` | Vip2 Estetica Cabeleireiro Barber Shop | hairdresser, barber |
