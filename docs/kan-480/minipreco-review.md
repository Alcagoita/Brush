# KAN-480 — Minipreço is now Auchan / My Auchan

Owner, 2026-11-30: "Minipreço is also Auchan or My Auchan … if we have any Auchan near, that's because it's the same store with the new name." Read from production 2026-11-30; written by `cloudflare/migrations/0111_kan480_minipreco_auchan.sql`.

| | Rows |
|---|---|
| Auchan / My Auchan within 300 m — the same store, Minipreço row hidden | 386 |
| No Auchan within 300 m — our only record, shown as My Auchan, brand Auchan | 211 |
| Untouched | 5 |

300 m, not 150, because a supermarket's two rows often sit across its car park; 27 rows fell between the two. The rename swaps the old brand word only (`MiniPreço - Parking` → `My Auchan - Parking`). Nothing is deleted.

**Rebrands are import-side.** `cloudflare/src/brandRebrands.json` (Jumbo → Auchan, Minipreço → Auchan) is folded into the brand dictionary by the importer only; the app's `brandDictionary.json` is left as it was — a retired name has no use there (owner, 2026-11-30). KAN-479's Jumbo alias moved there from the app file.

## Untouched

| overture_id | Name | Type | Why |
|---|---|---|---|
| `ab591919-e65e-457e-8abb-7b66c2ffe215` | Wash.ME - Auchan Minipreço | laundry | a self-service laundry in a Minipreço car park |
| `62be74e3-65b3-4900-9dc3-1a6260c4472b` | Base Minipreco Zibreira | store | a base or depot, not a shop |
| `702855eb-299d-4764-ad1a-396f1627df82` | Wash.ME - Palhaça Minipreço | laundry | a self-service laundry in a Minipreço car park |
| `7d9b6084-91ef-4fa9-959f-652de57dfc6b` | Wash.ME - - Minipreço | laundry | a self-service laundry in a Minipreço car park |
| `c0694538-3db7-4de5-b1d2-9415fb2d94ae` | Wash.ME - Penacova - Minipreço | laundry | a self-service laundry in a Minipreço car park |

## Hidden

| overture_id | Name | Same store as | Distance |
|---|---|---|---|
| `e60739bd-c09a-4c87-b896-4bdb0044b8f8` | Minipreço | My Auchan | 0 m |
| `3b1007dc-48a4-4f6b-a10e-a018f0db44ce` | Minipreço | Auchan Supermercado | 1 m |
| `5638c83e-9776-487c-9f0d-64df627df43a` | Minipreço | Auchan Supermercado | 1 m |
| `800a6942-139a-4d1d-8da0-f21f3a9031be` | Minipreço | My Auchan | 2 m |
| `c3150a37-325e-4677-bc84-47b8d5a607b3` | Minipreço | My Auchan | 2 m |
| `195122fb-c058-4714-b70e-7f482fa158e8` | Minipreço | My Auchan | 2 m |
| `1dea0e7c-96a6-4e13-98da-c34e5334a7ad` | Minipreço | My Auchan | 2 m |
| `21051f61-1674-4985-9322-c545cd1022bf` | Minipreço | My Auchan | 2 m |
| `4f164011-c9e7-467d-afaa-2cec21f1a302` | Minipreço | My Auchan | 2 m |
| `70927ade-e641-4283-8ad2-449d28489227` | Minipreço | My Auchan | 2 m |
| `774b6fd8-08b9-4efc-b565-45cbc6553d02` | Minipreço | My Auchan | 2 m |
| `9b9f727b-7aad-47f1-b691-3537eb09036d` | Minipreço | My Auchan | 2 m |
| `c57de30b-20c6-4964-adf3-29c558488661` | Minipreço | Auchan Supermercado | 2 m |
| `cd557e40-7d28-4bd3-80d5-b26ddc39b1c0` | Minipreço | My Auchan | 2 m |
| `d305dafe-1a27-4af6-b382-34b65189a062` | Minipreço | My Auchan | 2 m |
| `6d72a9cd-8878-4164-8350-e9213ecefab7` | Minipreço | My Auchan | 3 m |
| `062ae7ae-5f76-450c-8d18-cc4d047e83c7` | Minipreço | My Auchan | 3 m |
| `2b79729f-3404-4b73-8356-9055445ab9ad` | Minipreço | My Auchan | 3 m |
| `6cbb0392-ffd9-497e-b962-ac531c8833f2` | Minipreço | Auchan | 3 m |
| `9bc866c8-a5cc-4b43-90a1-c32ec5c2d676` | Minipreço | My Auchan | 3 m |
| `dadbbe4c-0b25-40be-995d-619a3bef4656` | Minipreço | My Auchan | 3 m |
| `3f22e252-2374-499a-8076-bbbdfa54f50b` | Minipreço | My Auchan | 4 m |
| `291abcb6-7bee-45ca-894f-779b2d21739c` | Minipreço | My Auchan | 4 m |
| `521e3d00-463e-437a-bd2f-c7b0489578af` | Minipreço | My Auchan | 4 m |
| `68de7223-c495-4d9a-8c83-a4e9858a9a97` | Minipreço | My Auchan | 4 m |
| `6c044fdd-f72a-4c47-b42b-e7814dbcd243` | Minipreço | Auchan Supermercado | 4 m |
| `8f8fff6a-d7a8-4097-af3b-e86c4da07b4a` | Minipreço | My Auchan | 4 m |
| `99290f01-b4bd-453c-b1f6-7424215099d1` | Minipreço | My Auchan | 4 m |
| `9df41527-ad3b-4bd6-8373-3e5a60d28d81` | Minipreço | My Auchan | 4 m |
| `4ecc0ec3-6d97-40c5-be22-62597a1797b3` | Minipreço | My Auchan | 4 m |
| `5b7f6ece-69dd-4595-bb5a-a037aabfe4df` | Minipreço | My Auchan | 4 m |
| `b13186b3-3d92-4969-a48d-aa5f12ff2f03` | Minipreço | My Auchan | 5 m |
| `f726c2bc-e7f9-4f66-a9d1-f04b63b34d10` | Minipreço | My Auchan | 5 m |
| `4f3e5f8c-247e-4043-a56a-15423ad017a1` | Minipreço | My Auchan | 5 m |
| `7045f75d-1f97-4490-a191-aa5c1ef0cf55` | Minipreço | My Auchan | 5 m |
| `738a6810-7343-4918-b9df-1b12cda572c6` | Minipreço | My Auchan | 5 m |
| `8dcea699-a630-4256-be33-6f97c329e78d` | Minipreço | My Auchan | 5 m |
| `b5724b9a-3ba6-4617-8248-7dcb0eed8837` | Minipreço | Auchan Semide | 5 m |
| `fa9fa82d-2795-4f6b-9753-7d4f8d009700` | Minipreço | Auchan Supermercado | 5 m |
| `e5a6cfff-2226-4ea0-aad5-32785754b49e` | Minipreço | My Auchan | 6 m |
| `26b37b7c-3b08-473e-bba3-0041d0b3e853` | Minipreço | My Auchan | 6 m |
| `2c1a43dc-e74b-4242-9cb1-00927ba54cf4` | minipreco | My Auchan | 6 m |
| `43edb91b-dce7-42dc-b9bd-f38c4f22ebd8` | Minipreço | My Auchan | 6 m |
| `573ab2ad-beaa-4caf-9bf8-2f8e22ce104d` | Minipreço | My Auchan | 6 m |
| `5adaf88a-ba8f-484e-9e6f-75461346708a` | Minipreço | My Auchan | 6 m |
| `7f89b50e-1f6b-44ff-a001-180e67e0786a` | Minipreço | My Auchan | 6 m |
| `a4285ec7-4c63-4230-ac9e-ad9ede0c811e` | Minipreço | My Auchan | 6 m |
| `b5696e6d-99c6-4b6d-ac3d-919867b5b17d` | Minipreço | My Auchan | 6 m |
| `e4fdab7c-f0e0-46f0-8d07-070216e12e59` | Minipreço | Auchan Supermercado | 6 m |
| `ea908bc3-4952-4764-8802-e06f630621aa` | Minipreço | My Auchan | 6 m |
| `37ef63cd-1967-41aa-9068-0b89e81cc16d` | Minipreço | My Auchan | 7 m |
| `7e200cf2-4d91-4384-976b-5d7af014ceef` | Minipreço | My Auchan | 7 m |
| `05f689a7-a5f7-44c2-a547-75e141a793ee` | Minipreço | My Auchan | 7 m |
| `1e237490-1d8f-42b2-bc25-c15b1ddf6e3b` | Minipreço | My Auchan | 7 m |
| `1f6fa42e-0c4f-4b6f-9076-a79799139919` | Minipreço | My Auchan | 7 m |
| `599fe4a6-e774-44b2-b3a4-713808334cef` | Minipreço | My Auchan | 7 m |
| `5a5a3b04-e353-4922-b0d0-60989536dbc8` | Minipreço | MyAuchan | 7 m |
| `7406c499-9ae3-48d3-ab82-056e10e3f23c` | Minipreço | Auchan Supermercado | 7 m |
| `88d487d0-d4ce-41b2-9273-68f2be2c1f52` | Minipreço | Auchan Supermercado | 7 m |
| `9591fb4e-122a-4332-8388-d8f2a8051e8d` | Minipreço | My Auchan Sernancelhe | 7 m |
| `9e6f090d-4d9e-444e-80f9-dde360842c92` | Minipreço Bragança | My Auchan | 7 m |
| `a6688789-e44c-4cc9-a48a-79cc30325efc` | Minipreço | My Auchan | 7 m |
| `58cccd34-9bf3-4e01-abd8-bf007baff9c8` | Minipreço | My Auchan | 8 m |
| `abeeae3a-147b-4969-aaf9-8e6bb6c8d7a2` | Minipreço | My Auchan | 8 m |
| `1256deee-874f-4bc5-b8ef-8594ffff5294` | Minipreço | My Auchan | 8 m |
| `1575b2f9-41e8-4164-a70a-ad1d728b276b` | Minipreço | Auchan Supermercado | 8 m |
| `1e46f960-7f74-470c-b435-8f65dd24447e` | Minipreço | My Auchan | 8 m |
| `3fa8278a-bd43-4f79-9a73-35d6a1603ff5` | Minipreço | My Auchan | 8 m |
| `7009137a-2a83-4328-87e0-46846f63bfad` | Minipreço | My Auchan | 8 m |
| `821fbc35-2919-4e29-8c20-7937c320406b` | Minipreço | My Auchan | 8 m |
| `f8895fd5-92da-4b72-b7cf-5d6959fde55b` | Minipreço | Auchan Supermercado | 8 m |
| `8c69b318-afd2-46e8-b38b-87e9bb9eeb59` | Minipreço | My Auchan | 9 m |
| `10f3a679-4acb-4a77-961f-dfd382c6e00f` | Minipreço | My Auchan | 9 m |
| `1c59a72a-428d-40d3-a9c7-0abc44938171` | Minipreço | Auchan Supermercado | 9 m |
| `571b58d2-0955-4cb5-b12b-e88bd81d8b1a` | Minipreço | My Auchan | 9 m |
| `709def54-bc41-4bb0-8694-64bb162622f2` | Minipreço | My Auchan | 9 m |
| `c9e28045-9e35-42eb-acf9-2c7eb70e1350` | Minipreço | Auchan Supermercado | 9 m |
| `b6f21bbf-9395-4d52-a0a5-7122d6e69e4c` | Minipreço Paredes | My Auchan | 9 m |
| `0ff48357-ae44-482a-98ae-99a418e4db67` | Minipreço | My Auchan | 10 m |
| `5ec72711-fe67-4a45-9d03-b84fea154632` | Minipreço | My Auchan | 10 m |
| `7590b3d1-bbc7-4c4d-81af-f5b4e2708ce2` | Minipreço | My Auchan | 10 m |
| `b2be8292-7d84-4f1f-a159-af2d122ab2a8` | Minipreço | My Auchan | 10 m |
| `2118ad1e-c797-4abe-a452-fc002e16d603` | Minipreço | Auchan Supermercado | 10 m |
| `61d59447-a5a2-4b8f-a50f-14736dc0b99a` | Minipreço | My Auchan | 10 m |
| `70be3b68-6dee-4f55-9fe5-165db3a4da27` | Minipreço | My Auchan | 10 m |
| `89dd0a22-7cda-46c2-9272-6fc673b18e29` | Minipreço | My Auchan | 10 m |
| `b4c44786-e021-4cae-8e8f-187c3ee72d9c` | Minipreço | My Auchan | 10 m |
| `c39cc07e-793e-4863-9792-18139e5770d9` | Minipreço | My Auchan | 10 m |
| `cc2b3e7a-46c2-4099-be4c-36a771d50f52` | Minipreço | My Auchan | 10 m |
| `d2479d1d-e0d4-4a70-8081-1de15e08e867` | Minipreço | My Auchan | 10 m |
| `e969cc43-1f9f-4835-8c77-445838ddc778` | Minipreço | My Auchan | 10 m |
| `eb1d2a31-9867-4c7a-824b-874fb9c8c37e` | Minipreço | My Auchan | 10 m |
| `fb6308fa-78d8-43b9-8014-ba5d64658165` | Minipreço | My Auchan | 10 m |
| `20fe9c8b-1eda-4de8-a1e0-100976412aa9` | Minipreço | Auchan Supermercado | 10 m |
| `cbaf5ff4-548e-455a-90f8-26b5505e67dd` | Minipreço | My Auchan | 11 m |
| `d8937ee1-b187-413e-8e9b-bcdd9ad0d384` | Minipreço | My Auchan | 11 m |
| `e5841913-4f58-4313-9081-c2b71b78e83d` | Minipreço | My Auchan | 11 m |
| `fd74fe01-017e-4c9e-a100-9422054e2d7e` | Minipreço | My Auchan | 11 m |
| `1609a6a9-692b-46dc-9d38-bd43b6d3cca0` | Minipreço | My Auchan | 11 m |
| `53ed0e0f-4d61-4f39-833f-043836ed2749` | Minipreço | My Auchan | 11 m |
| `95059638-2c9e-4eaf-9929-90d66941a9f0` | Minipreço | My Auchan | 11 m |
| `9b0c22be-46af-4e88-97a6-4103ecdccb9a` | Minipreço | My Auchan | 11 m |
| `c4e70f47-c393-4f40-a788-a7ed24900507` | Minipreço | My Auchan | 12 m |
| `ed8a346e-bce6-413c-b9d4-e11449c14a0f` | Minipreço | My Auchan | 12 m |
| `1536258e-9450-41cb-bc5a-829b29f36045` | Minipreço | Auchan Supermercado | 12 m |
| `6772454c-67c9-454a-87f8-b5fc42d9fa3b` | Minipreço | Auchan Supermercado | 12 m |
| `93f376fa-ea8f-431f-bcc2-9ed894a5d0d1` | Minipreço | My Auchan | 12 m |
| `a78c6419-b2f7-4e6b-a147-8a729ca7a5dc` | minipreço monte gordo | My Auchan | 12 m |
| `ac09015d-b45f-4b35-8fed-b58f5519ae0b` | Minipreço | My Auchan | 12 m |
| `aeb59765-c27b-4d1b-9bc0-169b9cdb2360` | Minipreço | My Auchan | 12 m |
| `b2de3bcd-2b05-4f47-b0e6-a5f3155b8bc4` | Minipreço | Auchan Supermercado | 12 m |
| `b50bb298-5f33-47e2-859e-ff1881ff658f` | Minipreço | My Auchan | 12 m |
| `e0ea7923-8aa0-4707-87a3-23461f956305` | Minipreço | Auchan Supermercado | 12 m |
| `e4da18a9-daae-43e4-8abd-c52df23d7e2c` | Minipreço | My Auchan | 12 m |
| `f1baac2f-366e-4ce0-9c04-d7a2df62189b` | Minipreço | My Auchan | 12 m |
| `f2d262f8-5d60-45ba-b93f-bb37c3573c5f` | Minipreço | My Auchan | 12 m |
| `f34933b6-0830-4b4d-928a-6ec9cbc93a0e` | Minipreço | My Auchan | 12 m |
| `e55f2de9-9f46-4548-af0e-682f8ad15c17` | Minipreço | My Auchan | 13 m |
| `29b38a71-b4a9-4bce-b2f5-d3060096f36d` | Minipreço | Auchan Supermercado | 13 m |
| `2beb7577-8209-401d-a212-b6c2603d6e2d` | Minipreço | Auchan Supermercado | 13 m |
| `38f7de86-f606-4a2f-9cd6-1254b01e784e` | Minipreço | MyAuchan | 13 m |
| `3930466f-0290-4e8c-9512-317ca8a6ef3f` | Minipreço | My Auchan | 13 m |
| `416df577-1457-4b13-b2e8-0c67137db615` | Minipreço | My Auchan | 13 m |
| `59b2bfc2-05a5-404f-b08f-7d8d06d4c627` | Minipreço | Auchan Supermercado | 13 m |
| `6c9e6e31-1ee9-42f5-bf11-c2c7a9e6428d` | Minipreço | My Auchan | 13 m |
| `95bc2ed2-9331-4cc4-abfa-fc068cf59504` | Minipreço | My Auchan | 13 m |
| `af786aa7-f0fb-43ef-afe7-5c99a2eaa3ad` | Minipreço | My Auchan | 13 m |
| `cc229503-5a69-4c7a-9cf3-224b9b93795f` | Minipreço | My Auchan | 13 m |
| `ce9488c2-010d-4835-9287-1ebdc376ce16` | Minipreço | My Auchan | 13 m |
| `effb2eb9-9f72-4bd0-9650-2c2bbe1838db` | Minipreço | Auchan Supermercado | 13 m |
| `3f09d6e3-f582-48e9-a051-f962779b067d` | Minipreço | My Auchan | 14 m |
| `68cbd00f-ed51-47be-955a-a07b939ccb18` | Minipreço | My Auchan | 14 m |
| `882d4b79-c584-4586-8468-cdf674c28610` | Minipreço | My Auchan | 14 m |
| `0cdbc5fa-105c-4fbe-8ad9-ebcb1ec5342c` | Minipreço | My Auchan | 14 m |
| `0dd9c8df-4b2d-42eb-9d69-437705e8bfc2` | Minipreço | My Auchan | 14 m |
| `1538eedd-9f19-4367-98c4-5e0dab93f8ec` | Minipreço | My Auchan | 14 m |
| `2e7185a6-de0e-4f7c-8895-870e66568d87` | minipreco | My Auchan | 14 m |
| `31ea4529-601e-45fd-8080-b85b0dbe95b2` | Minipreço | My Auchan | 14 m |
| `49d748f9-057d-40d3-a2f7-b5d5c7f7c05c` | Minipreço | Auchan Supermercado | 14 m |
| `979f3ae3-774b-4c60-99bc-39eb34fee028` | Minipreço | My Auchan | 14 m |
| `bc084614-6227-4295-a39f-98c556481c15` | Minipreço | My Auchan | 14 m |
| `c9b3e39a-1250-4b18-b5d5-9a8009155986` | Minipreço | My Auchan | 14 m |
| `ca03b8d4-9133-4c73-be0e-01f6ab5e713c` | Minipreço | Auchan Supermercado | 14 m |
| `ce5a4e9a-81ee-4516-a9a1-e0156fdb130c` | Minipreço | My Auchan | 14 m |
| `194d16fc-ab03-432e-926b-7dd3089b3422` | Minipreço | My Auchan | 14 m |
| `5cd5c758-3bc1-4c6f-ad06-8e072cd19358` | Minipreço | Auchan Supermercado | 14 m |
| `8302e7b3-ecf4-47df-94ca-5df1a4482e75` | Minipreço | My Auchan | 14 m |
| `6da0fb6f-e89d-4127-8953-2b4d22992385` | Minipreço | My Auchan | 15 m |
| `f8bd67f4-ca72-4cbe-b536-6c601d8a0bb5` | Minipreço | My Auchan | 15 m |
| `2363fd7c-50a5-48d5-b857-48d06f7bced7` | MiniPreço Family | Auchan Supermercado | 15 m |
| `6ca01b2e-4a89-4971-bc87-79250b462922` | Minipreço | Auchan | 15 m |
| `7ba24481-c3f5-4609-8248-878f51390995` | Minipreço | Auchan Supermercado | 15 m |
| `8ddb19b2-565a-4188-a479-83085b107384` | Minipreço | My Auchan | 15 m |
| `9acd8533-05f8-4aff-894a-ee08627064b4` | Minipreço | My Auchan | 15 m |
| `c99cb86d-9a39-47e7-8459-f93568f308a3` | Minipreço | My Auchan | 15 m |
| `f4e49221-d500-4dac-89fb-0f9a1adccb52` | Minipreço | My Auchan | 15 m |
| `fc7a0bc8-434e-4e86-ac22-f4619ab92a9a` | Minipreço | My Auchan | 15 m |
| `01a76b06-3312-4768-8147-0f5e45f24427` | Minipreço | My Auchan | 16 m |
| `19b6b8c2-de58-43fb-8ae3-4e501637ae67` | Minipreço | My Auchan | 16 m |
| `4528d62d-cccf-407b-b70e-5ad58bb5c331` | Minipreço | My Auchan | 16 m |
| `6c2e06fb-fb34-4813-8e11-524137af5178` | Minipreço | My Auchan | 16 m |
| `c2fb1cee-aec5-418e-8d52-1987e739636e` | Minipreço | My Auchan | 16 m |
| `2d2d5d1d-8c5c-438d-b538-65be22da33a3` | Minipreço | My Auchan | 16 m |
| `3fbd7de8-4cd2-4d35-8e93-2db75a3e8b8d` | Minipreço | My Auchan | 16 m |
| `45a61af9-5a4f-412d-b508-dd8eb6cac0d2` | Minipreço | My Auchan | 16 m |
| `81a67f52-defa-4aab-9f89-e4c884f54eb8` | Minipreço | My Auchan | 16 m |
| `916f17da-5468-4f7d-b3a5-9342eadc272a` | Minipreço | My Auchan | 16 m |
| `94d4ec5e-60ef-478d-a6e7-c059c718ada4` | Minipreço | My Auchan | 16 m |
| `b3c14d87-dd36-4ff1-beb0-a7b9ec259bd9` | Minipreço | My Auchan | 16 m |
| `c5daa57d-e10e-4fbd-9115-0b90e5af7409` | Minipreço | My Auchan | 16 m |
| `c9dd65bd-fb47-4ca5-89bf-b7eb82e5c474` | Minipreço | My Auchan | 16 m |
| `e53e6adb-8923-4d8e-a4b0-ea149a91e6ce` | Minipreço | My Auchan | 16 m |
| `ed2723bd-c89a-4029-9fd3-30c7dce2b881` | Minipreço | My Auchan | 16 m |
| `f52fb37d-d612-420f-975f-368b4b6822c6` | Minipreço | My Auchan | 16 m |
| `0a4b2f39-a8d2-48c4-8075-1f9ad4a0e97b` | Minipreço | My Auchan | 17 m |
| `168b5002-7d11-4967-950b-b3060c8df493` | Minipreço | My Auchan | 17 m |
| `544f1969-2e8d-4e42-bbf0-32cddc2d9926` | Minipreço | Auchan Supermercado | 17 m |
| `8bbf5747-623b-4990-8b32-b0d0fe781dd0` | Minipreço | Auchan Supermercado | 17 m |
| `a172ae33-d278-43c0-919b-d3b614f42eb8` | Minipreço | Auchan Supermercado | 17 m |
| `e92f766f-36d3-4caa-b0db-093570f4c65a` | Minipreço | My Auchan | 17 m |
| `200d7268-a9b3-4c0a-a2ef-788d44f6368d` | Minipreço | My Auchan | 18 m |
| `352f5419-bad1-4836-9a06-0e906036437c` | Minipreço | My Auchan | 18 m |
| `326f9428-7cf9-4362-9bc8-2b980637bf2e` | Minipreço | My Auchan | 18 m |
| `3c998d8a-3a3c-40e0-89e2-bce245ea4c2c` | Minipreço | Auchan Supermercado | 18 m |
| `7621e61f-b1eb-43eb-a7d6-86f549bbceb7` | Minipreço | Auchan supermercado | 18 m |
| `c191aa31-e227-4eb9-9dbc-5017061e0bdb` | Minipreço | My Auchan | 18 m |
| `cb047f7c-018a-482e-8dd7-bb8047a58b0d` | Minipreço Armamar | My Auchan | 18 m |
| `e41ef20c-78aa-41e9-b256-b017c9a9133c` | MiniPreço Moimenta Da Beira | Auchan Supermercado | 18 m |
| `ebab0935-4883-4c1c-90f9-c66764960205` | Minipreço | Auchan Supermercado | 18 m |
| `524221e2-f356-4cff-ab48-b73870da360d` | Minipreço | My Auchan | 18 m |
| `69c2a364-679f-431d-a23f-1c441574f6c4` | Minipreço | My Auchan | 19 m |
| `12f42c1d-b47a-4925-9a51-35e2c739c6a8` | Minipreço | My Auchan | 19 m |
| `3982e948-5429-4d82-aa1a-5170bc88ba53` | Minipreço | My Auchan | 19 m |
| `a346bf42-568e-4b6e-8f50-bee6e41e22ec` | Minipreço | Auchan Supermercado | 19 m |
| `c381c913-04f6-4407-8613-a49036d374a4` | Minipreço | My Auchan | 19 m |
| `dbd7a14b-c64e-49ae-acdb-9124c9408b2b` | Minipreço | Auchan Supermercado | 19 m |
| `e3d352d1-6ca3-42b6-b919-cec1a3d7fa79` | Minipreço | Auchan Supermercado | 19 m |
| `595a5f18-bdfc-443b-8c62-78dc4ed9463c` | Minipreço | My Auchan | 20 m |
| `a9926562-4986-41ee-b273-70472672e903` | minipreco | My Auchan | 20 m |
| `c94a146a-def6-4ba9-bf39-b99e680b6e7d` | Minipreço | My Auchan | 20 m |
| `364f6e02-f592-42a1-a0d2-a9e7bf641be1` | Minipreço | Auchan Supermercado | 20 m |
| `37adbde2-a3b6-455d-a0ae-4164f4d8ff0c` | Minipreço | Auchan Supermercado | 20 m |
| `4e1967f8-d91e-4620-b653-afd00ecc8b08` | Minipreço | Auchan Cinfães | 20 m |
| `51295eaa-ecb2-4a15-b9ca-e34a4c9fbaec` | Minipreço | Auchan Supermercado | 20 m |
| `9d38929d-9a12-421f-b718-c8962502e6a9` | Minipreço | My Auchan | 20 m |
| `b835e67c-9538-4c22-a97e-fd1765744317` | Minipreço Viseu Capitão Silva Pereira | My Auchan | 20 m |
| `d3c3a064-8cb2-40ca-ba0a-f0bbc490e0b9` | Minipreço | My Auchan | 20 m |
| `7d0a9aaf-aea8-414f-86c6-b79f9ed1b14b` | Minipreço | My Auchan | 20 m |
| `619e8c67-c381-40eb-8305-7c03a2cdf849` | Minipreço Alfena | Auchan Supermercado | 21 m |
| `7e2027d5-2143-420b-8109-a3e567e768bc` | Minipreço | My Auchan | 21 m |
| `7e76973c-b931-4cee-acbd-12526776dc66` | Minipreço | My Auchan | 21 m |
| `a0e333f1-f2c4-44a6-9842-dd6445983a06` | Minipreço | My Auchan | 22 m |
| `b06af3ba-e3b2-4850-b439-0c77e1c967dc` | Minipreço | My Auchan | 22 m |
| `b8d0a155-2800-40ce-b37b-bbf485d6b1a1` | Minipreço | My Auchan | 22 m |
| `37f2e802-0686-47a5-9867-5600ca728f0d` | Minipreço | My Auchan | 22 m |
| `4e07e827-e89d-4de4-9105-b8745889733b` | Minipreço | My Auchan | 22 m |
| `7a9160a2-73bf-4d55-9013-04a2022fa8dc` | Minipreço | My Auchan | 22 m |
| `93052fcf-6663-41cb-ac87-03a81234f00c` | Minipreço | Auchan Supermercado | 22 m |
| `d5a161ce-e48b-4769-b4b1-67e0963d3584` | Minipreco | My Auchan | 22 m |
| `bac3bdeb-84f6-4cfc-8369-5a5f830579fe` | Minipreço | My Auchan | 23 m |
| `2277c970-ed65-43eb-84aa-d33a74a40c1a` | Minipreço | My Auchan | 23 m |
| `2a61ae93-67cb-40ae-9b01-695831700032` | Minipreço | My Auchan | 23 m |
| `3ababed7-c9d4-4fdf-ad95-d33d9aabccc5` | Minipreço | Auchan Supermercado | 23 m |
| `40b14233-e44b-4e62-9021-9150fb99c6b4` | Minipreço | My Auchan | 23 m |
| `77b96cb9-9895-4e14-807f-4963ddfd210f` | Minipreço | Auchan Supermercado | 23 m |
| `9f591aaa-2a82-47a3-b8fc-210bbc194eed` | Minipreço | Auchan Supermercado | 23 m |
| `ac2f09e7-79b1-47d5-ad7b-d3e3a9d7f1d2` | Minipreço Charneca da Caparica | Auchan Supermercado | 23 m |
| `d96e1985-1a9e-4944-b7a3-fa17db6e1b20` | Minipreço | My Auchan | 23 m |
| `fcb9e74d-bda6-4acd-9882-7ec8d669a0f9` | Minipreço | Auchan Supermercado | 23 m |
| `74dae360-1451-40ee-888c-9bd2861a027b` | Minipreço Silva | Auchan Supermercado | 24 m |
| `9f6f6309-88cf-4b3e-b9ae-a3f04c5e4cbd` | Minipreço | My Auchan | 24 m |
| `117ca02d-a8f5-462f-8ef7-7a0dcb2653ac` | minipreco | My Auchan | 25 m |
| `4b0efd4c-ff48-4e82-9fa9-d9f8f3b7e198` | Minipreço | My Auchan | 25 m |
| `0ca37f80-63ba-4e92-98d3-2fb05e174beb` | Minipreço | Auchan Supermercado | 25 m |
| `0e05988c-0ec6-4e6d-8e88-b11cc4c24ea7` | Minipreço | Auchan Supermercado | 25 m |
| `9a667487-cc74-4e16-bb19-8f0130f4c61f` | Minipreço | My Auchan | 25 m |
| `e6d383a2-de44-4cb7-8f39-e23f61ab9478` | Minipreço | Auchan Supermercado | 25 m |
| `3e93bef2-a38c-429e-8f2c-5dfd1d4b6a44` | Minipreço | My Auchan | 26 m |
| `d7ac4519-fb0d-4890-9776-fa283063f19d` | Minipreço | My Auchan | 26 m |
| `f9c10676-103c-4f88-ad3e-1cf6df816bcb` | Minipreço | My Auchan | 26 m |
| `11cc4651-6ab8-4b3c-abed-7ccdfbf179cb` | Minipreço | Auchan Supermercado | 26 m |
| `26797e8e-48d0-4f5c-8dc9-8ad20131a87a` | Minipreço | My Auchan | 26 m |
| `3e7ea306-215a-45bc-bcae-6ab81a7acb01` | Minipreço | Auchan Supermercado | 26 m |
| `87ab5ba3-ca83-4660-a8e1-cbded3d3e789` | Minipreço | Auchan Supermercado | 26 m |
| `aa6d9c6f-3380-44b8-9ebe-7cf5b2ffc087` | Minipreço | My Auchan | 26 m |
| `b00cfb3e-5ee0-468a-971c-08299649a1a4` | Minipreço | My Auchan | 26 m |
| `c0c145b9-04bd-4a9d-911d-e2c7d98443d0` | Minipreço | My Auchan | 26 m |
| `6bca3922-4300-494a-80b2-16706b6953fd` | Minipreço | My Auchan | 26 m |
| `5e92dacf-21c9-48b4-a103-8d5c27bc7e15` | Minipreço | My Auchan | 27 m |
| `282ec751-928c-4b6a-be61-97974a53b2b4` | Minipreço | My Auchan | 27 m |
| `be0a8c51-a5b7-4ef3-a599-b1bd74ab430c` | Minipreço | My Auchan | 27 m |
| `f7eb43ae-5211-440a-aaba-c042fed89e8d` | Minipreço | My Auchan | 27 m |
| `54e9e8e5-1747-45f4-b380-a08407334bde` | Minipreço | My Auchan | 28 m |
| `065d4063-0f95-4777-9cd4-f37446510ab3` | Minipreço | My Auchan | 29 m |
| `66f6cadb-4e56-4212-8ccd-287b67304b0a` | Minipreço | My Auchan | 29 m |
| `852dbeb1-db11-431c-b16e-589c656b6b20` | Minipreço | My Auchan | 29 m |
| `96b61bab-3bc5-4593-a734-754853851f73` | Minipreço | My Auchan | 29 m |
| `a38bc426-4cfe-4cce-a444-5d494c1dda23` | Minipreço | My Auchan | 29 m |
| `cb22c4a2-55c1-49a0-bfcc-5a493df24d63` | Minipreço | My Auchan | 29 m |
| `e937bd38-e609-4599-8af0-5b9cacdfa4fd` | Minipreço Sensações Viseu - Central Camionagem | My Auchan | 29 m |
| `285a9434-15e9-425a-90a1-c75328450f71` | Minipreço | My Auchan | 30 m |
| `61c95f44-cf37-4dec-bae0-1c5df7d83777` | Minipreço | My Auchan Exército Libertadores | 30 m |
| `aa3b976c-fbde-4cbf-8131-d810957e1238` | Minipreço | Auchan Supermercado | 30 m |
| `fa973026-098a-4dd2-a96d-b5dbfb266f6f` | Minipreço | Auchan Supermercado | 30 m |
| `8e99dc82-f398-4173-a1dd-a97e6fb8e82d` | Minipreço | My Auchan | 31 m |
| `9a74dd8b-dd82-4a65-8581-2509798763a1` | MiniPreço | My Auchan | 31 m |
| `120babc3-dcc7-4b31-9f26-96281c70239a` | Minipreço | Auchan Supermercado | 32 m |
| `0c8a7366-6ff9-408e-9553-9e625ddf05fe` | Minipreço | Auchan Supermercado | 32 m |
| `60349382-e7fa-4ea8-a8d0-5983b28f6d3f` | Minipreço | My Auchan | 32 m |
| `bc7690a1-b472-4372-a0b7-66384d602b48` | Minipreço | My Auchan | 32 m |
| `50ee3c70-098f-45bd-944c-a7d3e009040d` | Minipreço | My Auchan | 33 m |
| `8c3e0e49-ceb4-4a9c-ac55-3def4f734539` | Minipreço | Auchan Supermercado | 34 m |
| `f37da23e-14b5-429e-b160-7e3039ede99d` | Minipreço | My Auchan | 34 m |
| `42082098-c423-493b-a5e2-360a1c0ceac4` | Minipreço | Auchan Supermercado | 35 m |
| `343c2892-38a6-4312-8d5c-bde48e0c4f0d` | Minipreço | My Auchan | 35 m |
| `78630fae-0fa3-4a1a-a6bd-d0df126c9aff` | Minipreço | My Auchan | 35 m |
| `d77dd95f-6666-4952-9a1a-d08aac12b209` | Minipreço | Auchan Supermercado | 35 m |
| `40cd6c12-f83a-44cb-8622-6861b5f1a63d` | Minipreço | My Auchan | 36 m |
| `b4fa4b68-7051-4ac0-abda-0725591fa1a5` | Minipreço | My Auchan | 36 m |
| `d06075c2-400a-4029-9297-2f579bd0b188` | Minipreço | Auchan Supermercado | 37 m |
| `2cf97391-9696-42e7-91e9-f145573e2cd8` | Minipreço | My Auchan | 38 m |
| `aa5c4954-89c1-4cf9-9ae0-17b45d913ed9` | Minipreço | My Auchan | 38 m |
| `d5dd39d2-afc3-4d4b-a586-4602dcf16b67` | Minipreço Azeitão | Auchan Supermercado | 38 m |
| `134d3c7a-9a7e-4a65-bcda-e6605d2067d2` | Minipreço | My Auchan | 39 m |
| `3c3484e0-4e15-4f50-bf86-90512d61217b` | Minipreço | My Auchan | 40 m |
| `4f258993-0e7d-472f-a588-8e207e68113f` | Minipreço | My Auchan | 41 m |
| `bff9d728-b5b6-4c17-a151-4bdb742cbd2f` | Minipreço | My Auchan | 42 m |
| `36e72cd9-b18d-42ea-aaa2-0d85ff409a96` | Minipreço | My Auchan | 42 m |
| `4e434214-f80c-4592-93e3-3d3057da39da` | Minipreço | My Auchan | 42 m |
| `63adf6f8-80ee-481e-99d6-3ecc11f76fe8` | minipreco | Auchan Supermercado Torres Vedras | 42 m |
| `c2fe47dc-d046-42f4-a981-4644b0b625be` | Minipreço | My Auchan | 43 m |
| `5c14e62f-bb31-49c1-ae9a-e233145c89a9` | Minipreço | My Auchan | 44 m |
| `40c9971f-251a-4ea0-8547-c1ae40e97ac9` | Minipreço | My Auchan | 44 m |
| `4299d32c-16d8-4ad7-8d0d-b1d6637a8e4b` | Minipreço | My Auchan | 46 m |
| `d439da47-ee3c-42ca-b3b8-5664d83ae2f6` | Minipreço | My Auchan | 46 m |
| `ba53828b-4760-4006-be4e-f3540292709a` | Minipreço | My Auchan | 46 m |
| `f985cba8-88d6-4005-86b9-8f87f5dd8206` | Minipreço | My Auchan | 49 m |
| `d033ddf8-20ee-45e2-9eb7-22dde168b8ba` | Minipreço | Auchan Supermercado | 49 m |
| `9082702c-c88c-4731-9c35-1ccb298b90b3` | Minipreço | My Auchan | 50 m |
| `855cbf89-d4f8-4ee1-88a5-ae41445972db` | Minipreço | My Auchan | 50 m |
| `8cc74d2c-77da-4bec-8b97-2748c46498ce` | Minipreço | Auchan Supermercado | 50 m |
| `779f15da-9364-40ff-8aa6-c9ccc9c7c9e9` | Minipreço | Auchan Supermercado | 51 m |
| `f2a2e015-446f-4e50-94f7-bdd0854bf1cf` | Minipreço | Auchan Supermercado | 52 m |
| `aacf06c0-828d-4cc0-b200-453cd43901e3` | Minipreço | Auchan Supermercado | 57 m |
| `36005667-7afa-4558-aaa8-3309097a75af` | Minipreço | My Auchan | 58 m |
| `42263de7-bde1-4c2a-9fa4-1ed2f6e5b652` | Minipreço | My Auchan | 59 m |
| `efa0b4a0-abf3-479f-bcce-f7e0ee9758e3` | Minipreço | My Auchan | 60 m |
| `94d1f1a5-9d06-4aa9-9103-e626870097e8` | minipreco | Auchan Supermercado | 62 m |
| `23cbeab7-aade-4023-8ade-dc4ee3f7ba42` | Minipreço | Auchan Supermercado | 64 m |
| `406e97d0-2a62-4c34-8592-2e09a10ae180` | Minipreço | Auchan Supermercado | 66 m |
| `f24ee1b5-5db7-49b4-9a70-5a836c78b467` | Minipreço | My Auchan | 66 m |
| `ee3bd5f8-3e50-4926-bf53-e600ddffc730` | Minipreço | My Auchan | 69 m |
| `57efb9a3-63da-497d-abb8-d7915cf97f8a` | Minipreço | Auchan Supermercado | 71 m |
| `962f57ed-b7e6-43b5-bdb0-2c7e2ef4fd05` | Minipreço | My Auchan | 72 m |
| `a76e751c-12bb-4bbc-be67-4967e4ca9bc3` | Minipreço | My Auchan | 72 m |
| `efc72e59-0f2a-43e9-95a0-4309596a3903` | Minipreço | My Auchan | 75 m |
| `324b2c56-5e08-427d-bebc-355cfefec806` | Minipreço | My Auchan | 77 m |
| `ab8e4ea8-d80d-4789-87cd-df7a3c7586b1` | Minipreço | My Auchan | 77 m |
| `bde55b2c-1fe8-4938-98c2-a298af1030a7` | Minipreço | My Auchan | 78 m |
| `69e0ae27-32c7-4e64-9431-640ac6956123` | Minipreço | My Auchan | 78 m |
| `1b7f7b79-585c-42a8-954b-794f90b5d3fd` | Minipreço | My Auchan | 79 m |
| `fba9a00e-c642-47ea-bbad-3b45323b22e3` | Minipreço | My Auchan | 80 m |
| `31111917-6569-4102-a9ac-76ae16aaaec5` | Minipreço | My Auchan | 82 m |
| `607a97cd-49ab-44f7-ad90-714f7dfdc532` | Minipreço | My Auchan | 82 m |
| `879ac9e7-67ac-49a0-8953-1bcc19dbedb9` | Minipreço | Auchan Supermercado | 82 m |
| `ca03c7af-eb26-415d-9a2d-7a0d3a01f2e2` | Minipreço | My Auchan | 82 m |
| `cce56bc0-d5b0-4138-ac41-6ab1c28f67cc` | Minipreço | My Auchan | 83 m |
| `1b728595-e38b-42d1-a2e2-a11c4b16d52f` | Minipreço | Auchan Supermercado | 83 m |
| `b72490d1-7fbb-4af9-8af4-1586a7167b5f` | Minipreço | My Auchan | 84 m |
| `c7412af0-9799-479a-9783-35822fc08e7a` | Minipreço | My Auchan | 85 m |
| `ec21962a-0d4e-4484-a668-f3cc6315894a` | Minipreço | My Auchan | 90 m |
| `3e5e30a8-f27b-40c3-950f-f3b7db33ce06` | Minipreço | Auchan Supermercado | 92 m |
| `1555867b-d0e3-4931-8454-48b20cc99aa6` | Minipreço Castanheira do Ribatejo | My Auchan | 96 m |
| `8dca2d9e-2c37-498a-9056-a9c4b0f5cf63` | Minipreço | Auchan Supermercado | 97 m |
| `c287da94-e6d1-4cdf-b897-49cfbc813f7b` | Minipreço | Auchan Supermercado | 98 m |
| `2c965af3-c735-4a79-9560-7c9363c122dc` | Minipreço | Auchan Supermercado Santarém | 103 m |
| `8d4191d4-07b4-4ce2-bf5e-9a6ea36dca5c` | Minipreço | My Auchan | 103 m |
| `3274288a-3630-4fd5-b060-a5f416ace85d` | Minipreço | My Auchan | 104 m |
| `420e11e2-ec2d-43ee-b5f9-561d226aa620` | Minipreço | Auchan Supermercado | 107 m |
| `4c3dcbba-a878-4329-93da-858d5a3e6352` | Minipreço | My Auchan | 109 m |
| `e41dc55f-59c2-4ee6-8182-1899ac8127a5` | Minipreço | MyAuchan | 112 m |
| `1fbb3c7e-db92-4c6f-a86e-9d9dd8d32b3b` | Minipreco | My Auchan | 117 m |
| `f43f0860-fbdf-4173-bd77-45ce4c6181d4` | Minipreço | My Auchan | 117 m |
| `5c763aa6-ae33-47db-ab26-195fa54250f1` | Minipreço | My Auchan | 118 m |
| `de8a6f44-7f6f-4c9d-9b43-257c9df50a91` | Minipreço | My Auchan Vila Franca de Xira | 118 m |
| `378d67ca-d439-4e56-a712-056881d2d8ea` | Minipreço | Auchan Supermercado | 119 m |
| `296d5df0-b20e-4294-b440-a9e2ccabab95` | Minipreço | My Auchan | 120 m |
| `6c97fdf9-ce69-4dbe-aace-e84fea1dd4a7` | Minipreço | Auchan Supermercado | 122 m |
| `d0ed77bc-ca43-4fe1-8257-3062dd402bc2` | Minipreço | My Auchan Bobadela | 124 m |
| `2c62f80a-c853-4f99-84b4-3cb795911dfe` | Minipreço | My Auchan Luis Pastor Macedo | 125 m |
| `23dc82b9-f8b6-414e-b575-e7d2bcc6605e` | Minipreço | My Auchan | 126 m |
| `b6f7d4da-a93b-4755-b3df-85752a541684` | Minipreço | Auchan Supermercado | 128 m |
| `a7413786-aef8-4e8c-beff-116fd1d9fbfa` | Minipreço | My Auchan | 131 m |
| `88435162-ebc8-4fad-a9e6-cff2f35eee4c` | Minipreço | Auchan Supermercado | 132 m |
| `b8282dd4-0403-44ee-82de-4bbb91c9bb92` | minipreco | My Auchan | 139 m |
| `e1e83195-4ff0-4248-a02b-f57d5902e1e8` | Minipreço | My Auchan | 143 m |
| `2cb6d464-0baa-4cac-90a6-3f245e6e27a7` | Minipreço | My Auchan | 144 m |
| `573a9ddf-d7d7-4d47-b18a-534d285c45a5` | Minipreço | My Auchan Óscar Monteiro Torres | 145 m |
| `31787a94-2184-4d43-adc0-42ba2277bd05` | Minipreço | Auchan Supermercado | 146 m |
| `c0b80f05-3094-4d3e-98a6-da559b56153d` | Minipreço | My Auchan | 153 m |
| `0dc8506d-13ce-496c-bc54-1ad9e5795af6` | Minipreço | Auchan Supermercado | 158 m |
| `e152b6fa-104a-4ce3-ae47-359661f38e1d` | Minipreço | My Auchan | 159 m |
| `084a2c5b-378f-4d46-aa4a-53acdf07a7d2` | Minipreço | Auchan Supermercado | 171 m |
| `df66a889-ae43-45b5-8b04-950b9d095019` | Minipreço | My Auchan | 175 m |
| `2fc33dec-974f-4798-a9f3-6c7132194bd7` | Minipreço | Auchan Supermercado | 194 m |
| `653fea7e-01fc-4963-ba48-9f63cc3edde0` | Minipreço | Auchan Supermercado | 195 m |
| `e625392e-0d69-434f-a044-f968f190c509` | Minipreço | My Auchan | 195 m |
| `a2472ab9-bae8-4e80-851b-f1ce97a3cc87` | Minipreço | My Auchan | 207 m |
| `33d7dc69-9ec2-45a7-960e-35bffdbb0919` | Minipreço | My Auchan | 214 m |
| `0acbb049-21cb-49be-bf22-bd65b1a38ac5` | Minipreço | Auchan Supermercado | 217 m |
| `d11b3ddf-ef98-46e5-a9f9-7ceab98e0680` | Minipreço | My Auchan | 221 m |
| `5b8cbc46-a107-477b-8a57-84ea90a0542e` | Minipreço | Auchan Supermercado | 223 m |
| `001a5825-445a-4018-94a7-73f3f1ca72ff` | Minipreço | My Auchan Combatentes da Grande Guerra | 231 m |
| `87cbc151-e6eb-4e7b-920d-29bca710d3cc` | Minipreço | My Auchan | 237 m |
| `235dd17b-5e4b-4a89-a6c2-aa610f4f96fb` | Minipreço | My Auchan | 237 m |
| `f5e3f94e-ac7c-4208-a6e0-711f431642a2` | Minipreço | My Auchan | 237 m |
| `6c847ace-b231-4b85-87f9-1bca344df280` | Minipreço | My Auchan Vila Franca de Xira | 251 m |
| `89f39b17-d07a-407d-badc-325faa13ed7d` | Minipreço | Auchan Supermercado | 253 m |
| `4270c202-20d8-401a-9e80-ea8aa2c09b3e` | minipreco | My Auchan | 257 m |
| `7bb120ca-4581-4815-a0b8-651a92a0bb78` | Minipreço | My Auchan | 265 m |
| `1d8d505e-7dc5-4274-b32a-072b7e36b331` | Minipreço | My Auchan | 269 m |
| `3556af47-0315-4af5-88c9-1f089b8a9680` | Minipreço | My Auchan | 270 m |
| `cc2570a6-0955-4faf-8d20-1ebfb44dd16c` | Minipreço | Auchan Supermercado | 270 m |
| `6b73fd80-3c50-4526-8cff-20d245b78940` | Minipreço | My Auchan | 285 m |
| `f2395e58-895d-4896-88a9-f1cca0ebf90f` | Minipreço | My Auchan | 287 m |
| `c3a4dcd6-76c8-42df-b5ff-ae5eef1998e8` | Minipreço | Auchan Supermercado | 289 m |

## Renamed

| overture_id | Name | Shown as | Nearest Auchan |
|---|---|---|---|
| `0d1e0dde-5a1d-409d-b16e-6a9c3ce797e8` | MiniPreço - Parking | My Auchan - Parking | 317 m |
| `b44e5914-48a4-4521-ab3a-9fe0afbc819a` | Minipreço | My Auchan | 317 m |
| `0b76c430-9b04-4867-8d44-d8d2fd2f66f3` | Minipreço | My Auchan | 322 m |
| `8b64cea7-7145-4655-99df-c05a18000b3a` | Minipreço | My Auchan | 324 m |
| `81348a49-b6f8-4c29-87d5-039745db1a76` | Minipreço | My Auchan | 324 m |
| `9121a2c0-d806-423f-9fda-407046a950e5` | Minipreço | My Auchan | 327 m |
| `93d6374d-2212-440f-aa79-8e958f1c1841` | Minipreço | My Auchan | 331 m |
| `628de0f4-a6b7-4434-9891-6cee69b43703` | Minipreço | My Auchan | 344 m |
| `0b96e3ad-4134-4381-9017-a136c0dc0a83` | Minipreço | My Auchan | 345 m |
| `ab78bedb-384c-46e0-b0be-dc61c2599162` | Minipreço Parking | My Auchan Parking | 346 m |
| `b416d8b6-b5f4-4995-83ec-d491d691f6fc` | Minipreço | My Auchan | 356 m |
| `f1f3d23e-9da1-449a-a46c-398e502ee041` | Minipreço | My Auchan | 364 m |
| `97e4e7cb-36fa-49b8-bf38-f3ea926e35f0` | Minipreço | My Auchan | 373 m |
| `98d79b54-9e19-487f-9c4a-48cc3d46b316` | Minipreço | My Auchan | 404 m |
| `177e082a-29da-42c7-a394-77bb23e860e6` | Minipreço | My Auchan | 405 m |
| `bb06f7fe-3991-4f40-95d6-681ecce881e9` | Minipreço | My Auchan | 407 m |
| `277874f5-79a4-4aaa-99e3-139a4d9266d4` | Minipreço | My Auchan | 411 m |
| `ff0f92fb-420e-4ef6-8ead-9dda7fe76f56` | Minipreço | My Auchan | 419 m |
| `991657d3-2c19-40bd-aad6-330ede4a7e3f` | Minipreço | My Auchan | 422 m |
| `355d254c-c4ca-43fe-8b02-1a58005ed7aa` | Minipreço | My Auchan | 430 m |
| `fc1ad438-ba7e-4a0b-84ce-079884fc69e1` | Minipreço | My Auchan | 432 m |
| `4358990d-5c14-4ec5-9f5d-28883c04a454` | Minipreço | My Auchan | 457 m |
| `6df5f334-d559-48bf-8a71-7a022b0132c7` | Minipreço | My Auchan | 498 m |
| `d6d6938a-092a-4b01-8474-20ce64aea961` | Minipreço | My Auchan | 499 m |
| `fdf6b5e5-9b28-4a37-b7d2-f642839c3b70` | Minipreço | My Auchan | 501 m |
| `02f74f92-e3bf-4232-b093-1cd4e460c3e8` | Minipreço | My Auchan | 506 m |
| `d077c841-cc74-494c-8a9d-f89db1a1ed30` | Minipreço | My Auchan | 511 m |
| `ffd6ebf8-8dae-42e1-9d1e-afd108789c45` | Minipreço | My Auchan | 511 m |
| `b8fc72d0-aebe-4057-9dcc-e6ff3d30b196` | Supermercados Minipreço | Supermercados My Auchan | 518 m |
| `e5cdce7d-1598-489b-b5d0-e6e0fe5c58a0` | Minipreço | My Auchan | 532 m |
| `7ec3e299-a3d9-48fb-8671-fbac5f80706e` | Minipreço | My Auchan | 533 m |
| `8d17a3bb-8226-41ab-9e4d-6f51b17f59b6` | Minipreço | My Auchan | 533 m |
| `9ba9d1a8-76b0-4fd6-9c4b-fdc26dfbefd9` | Minipreço | My Auchan | 535 m |
| `4b3fa66c-3cb8-4134-8613-057b5bb46e7d` | Minipreço | My Auchan | 538 m |
| `93a0d63b-fcb6-4f50-9b03-638c9433bcd6` | Minipreço | My Auchan | 543 m |
| `7fe1f9d7-fc4a-401f-ae41-2a2d7fe49a46` | Minipreço | My Auchan | 546 m |
| `6b64424e-8919-4703-8e78-ddcc1c72dfb6` | Minipreço | My Auchan | 564 m |
| `8769a6da-a1b3-4532-a83a-2181af539950` | Minipreço | My Auchan | 613 m |
| `e459cc4e-5026-40ab-a7c1-8045491e643d` | Minipreço | My Auchan | 617 m |
| `46bfc692-bcf9-485e-b713-69ea66d34682` | Minipreço | My Auchan | 620 m |
| `e5e15c85-2ae0-4368-a312-41e540f05890` | Minipreço | My Auchan | 623 m |
| `d67b6ce2-85fe-49ef-82a9-34fcc52faec9` | Minipreço | My Auchan | 626 m |
| `e0c74827-1ad8-49d6-841a-8f45e1c16aa6` | Minipreço | My Auchan | 639 m |
| `8a9b074d-dd17-46b2-9e54-c0df16559dbb` | Minipreço | My Auchan | 647 m |
| `8406755c-9481-4b6d-a01d-951e7ceb78a8` | Minipreço | My Auchan | 657 m |
| `f7e02005-98d7-4a6b-93d9-972b6055c610` | Minipreço | My Auchan | 669 m |
| `7e8c5352-5bad-44e2-bbee-22a0db5494c6` | Minipreço | My Auchan | 701 m |
| `2e094131-db9a-4fa2-86ae-a0b1abc373a5` | Minipreço | My Auchan | 716 m |
| `40a5ce7e-666f-47c5-a668-0359f405f648` | Minipreço | My Auchan | 723 m |
| `daae93b9-15f2-4b23-8430-ba2cd9d4dabf` | Minipreço | My Auchan | 728 m |
| `a42fcabc-90d0-4ad1-bc65-f6613ffbe9bf` | Minipreço | My Auchan | 736 m |
| `4b9e7906-7dd8-4c02-9eaf-95ffa74b8799` | Minipreço | My Auchan | 743 m |
| `1e4dd5ce-faa8-493f-ae08-ca5a94c48e9e` | Minipreço | My Auchan | 760 m |
| `6a18fe5c-9663-46da-8fc7-11f1430e8d06` | Minipreço | My Auchan | 760 m |
| `9d2275a2-d4d7-478a-b393-fced77dc2a22` | Muro d'Ofertas supermercados - Minipreço | Muro d'Ofertas supermercados - My Auchan | 789 m |
| `fe309a93-f4af-4378-aca0-ec4dbe93ac0b` | Minipreço | My Auchan | 792 m |
| `119e9a65-a08e-4bab-b49a-661a62929b0b` | Minipreco | My Auchan | 797 m |
| `79645d38-e264-426e-a29a-2700f4319c9b` | Minipreço | My Auchan | 798 m |
| `c3deaccd-e89f-463d-ac14-c469f5d4b91d` | Minipreço | My Auchan | 813 m |
| `03b4ec40-8757-49d4-8008-715235ddb5e2` | Minipreço | My Auchan | 829 m |
| `f3b1c3e5-ad79-4079-9c01-7125131b1ba5` | Minipreço | My Auchan | 847 m |
| `9d92db22-9884-40f2-bd89-7a04600315ba` | Minipreço | My Auchan | 850 m |
| `46c3227b-ed7c-4287-bf0f-3d4130a91e34` | Minipreço | My Auchan | 852 m |
| `02192848-d7f7-4def-9867-4e425875ea61` | Minipreço | My Auchan | 872 m |
| `35119657-04f1-43f4-9f76-b56d5cb9ce5d` | Minipreço | My Auchan | 891 m |
| `08c60194-3a0a-4b3c-bbf5-5b218c23411d` | Minipreço | My Auchan | 895 m |
| `8b569fa7-64d1-4d53-947b-aa40f2cf8662` | Minipreço | My Auchan | 930 m |
| `fcbf0c46-c12b-4a7c-b6f8-a4399320a8ba` | Minipreço | My Auchan | 944 m |
| `1037e9c2-c381-4c1c-8d94-c1fe0a2e2f57` | Minipreço | My Auchan | 946 m |
| `d5ed6c0a-650e-45c0-b4a6-d5b1bdfea6b9` | Minipreço | My Auchan | 954 m |
| `045e4ce2-c644-4868-8d7d-b4feb774d675` | Minipreço | My Auchan | 968 m |
| `e15a409b-25af-4298-9375-3a77a5dd147f` | Minipreço | My Auchan | 983 m |
| `5d995aca-5a0b-4fd0-8766-f24b49b7f0f8` | Minipreço Condeixa | My Auchan Condeixa | 1010 m |
| `108df67f-9722-4b6d-9c91-690bfd3b2863` | Minipreço | My Auchan | 1015 m |
| `98616c03-d6a7-48df-8cc4-ae3fb2e97bbf` | Minipreço Meirinhas | My Auchan Meirinhas | 1070 m |
| `34aa7ae7-46f1-4c9f-950c-f6d003b196f7` | Minipreço | My Auchan | 1103 m |
| `cc06376a-2c40-4644-8063-34d820cdc527` | Minipreço | My Auchan | 1124 m |
| `3ea68f79-6eee-4378-84b2-97ef2d0c5199` | Minipreço | My Auchan | 1138 m |
| `211aedc1-8bfb-4ec7-af3c-499d5bd08b3f` | Minipreço | My Auchan | 1198 m |
| `fed1399e-44ae-4a36-afa2-2952be8ae4d9` | Minipreço | My Auchan | 1238 m |
| `81fb179d-9497-4a05-b05e-82e75a7b4902` | Minipreço Terrugem | My Auchan Terrugem | 1249 m |
| `7f3ee24e-5f65-4fa8-beb4-0f4969b43ba1` | Minipreço | My Auchan | 1302 m |
| `d0643ea0-a106-4d3b-9701-89697a1a9ef2` | Minipreço | My Auchan | 1312 m |
| `30013bcd-95bd-4092-953f-9f12ff52a4e9` | Minipreço | My Auchan | 1313 m |
| `a075d662-0c93-4320-a72a-f6231e653b6a` | Minipreço | My Auchan | 1377 m |
| `09afce96-e288-4878-b2db-33281a709d83` | Minipreço | My Auchan | 1423 m |
| `96b4dff1-198f-49b0-83ea-09bfde8d1e24` | Minipreço Campinas | My Auchan Campinas | 1453 m |
| `a718692d-962c-4536-bb1b-129228592f9f` | Minipreço | My Auchan | 1526 m |
| `518f06f4-dd50-43f0-a211-0e0d5c1240f6` | Minipreço | My Auchan | 1539 m |
| `1f284ae3-eaf5-4853-8db5-d243abfd6671` | Minipreço | My Auchan | 1580 m |
| `20b36b24-6608-4925-a0b9-1d839a536fcb` | Minipreço Monte de Fralaes | My Auchan Monte de Fralaes | 1580 m |
| `5fafd1dc-4acb-4cdb-871b-c7ba13228acf` | Minipreço | My Auchan | 1596 m |
| `a8c3fbcc-c927-4df0-929f-a7c262a2099e` | Minipreço | My Auchan | 1611 m |
| `bca88719-27c8-446c-9fb1-671697fd70d0` | Minipreço | My Auchan | 1649 m |
| `098b34dd-9d5d-454b-a9fb-162c94f5dab6` | Minipreço | My Auchan | 1706 m |
| `0e56ece3-314e-4fcd-96ba-524548cfba6a` | Minipreco -Boavista | My Auchan -Boavista | 1724 m |
| `0ecfabe3-1684-4d58-a573-8d6791923088` | Minipreco | My Auchan | 1727 m |
| `b4b7a094-4df3-4f48-abd3-5ff66f5b1d8d` | Minipreço | My Auchan | 1727 m |
| `592ce207-bea7-4f47-8f08-b3e72df5dd32` | Minipreço | My Auchan | 1778 m |
| `6f60bf07-36b1-424b-a80a-ea36bdcf5759` | Minipreço | My Auchan | 1810 m |
| `7f617bf9-6ea3-4226-8932-0f2c0648650e` | Minipreço | My Auchan | 1844 m |
| `bb648226-9957-4406-818d-c1431b826c1f` | Peixaria Minipreço Caxarias | Peixaria My Auchan Caxarias | 1848 m |
| `55dcd243-9536-4cc3-8e14-776c1bd23392` | Minipreço | My Auchan | 1884 m |
| `5e11e930-60a9-4023-8dbd-308a0a26240d` | Minipreço | My Auchan | 1929 m |
| `c586f3f7-2c35-4c91-b280-58e02b638836` | Minipreço | My Auchan | 1984 m |
| `a3833e10-be57-4959-b0e3-263ed5308f5d` | Minipreço | My Auchan | 2055 m |
| `f3343d53-b5dd-4c8d-9f6d-cd6d50dbe0a4` | Minipreço | My Auchan | 2089 m |
| `4bb687a6-fed1-4dd9-ba98-330adb515cef` | Minipreço | My Auchan | 2097 m |
| `42961ccc-73b5-42c6-9cbc-22e4585a6c53` | Minipreço | My Auchan | 2136 m |
| `0236b61c-662c-4dee-8ed2-2a34128cf060` | Minipreço | My Auchan | 2241 m |
| `4594da41-bfef-40ff-a17a-74b3c698bed5` | Minipreço | My Auchan | 2309 m |
| `efd941b7-1a46-4fbf-97d0-010364615bbd` | Minipreço | My Auchan | 2386 m |
| `9de20fb8-c7d5-45ed-bbbf-be0006bd73a9` | Minipreço | My Auchan | 2395 m |
| `8dbc7182-c766-4905-a5e9-9957a919425c` | Minipreço | My Auchan | 2421 m |
| `6b60025b-a0eb-47ac-9fff-a2c3b5e347a8` | Minipreço | My Auchan | 2516 m |
| `d39d5a61-5f94-4335-9c9e-62ad789702e0` | Minipreço | My Auchan | 2553 m |
| `ea7b0033-b4db-4805-800b-1d3757f44166` | Minipreço | My Auchan | 2940 m |
| `017718df-6889-45e8-8d05-0ce23eeec542` | Minipreço | My Auchan | 2996 m |
| `5e23ad4e-c3dc-461f-950e-ac5dc9344119` | Minipreço | My Auchan | 3038 m |
| `b525fe3d-a294-4738-8d89-37782f425ec2` | Minipreço | My Auchan | 3101 m |
| `bfe2eab7-97c0-4b2c-9c9f-50ce89d04841` | Minipreço | My Auchan | 3357 m |
| `6956f7f5-ef12-4782-aa29-1d4a88625ac3` | Minipreço Carriço | My Auchan Carriço | 3429 m |
| `e6939b8d-3a63-4eed-82bc-fb80edf60f92` | Minipreço | My Auchan | 3847 m |
| `1a92aa5c-a603-46ad-8c4e-76fda44c7eaf` | Minipreço | My Auchan | 3915 m |
| `8c108c3b-f010-43d0-b31c-3f8b002a2c26` | Minipreço | My Auchan | 4204 m |
| `32476194-9bb3-4655-b4a6-7a97fdde285c` | Minipreço | My Auchan | 4229 m |
| `4f17baef-342d-40ca-bf4b-1e1c14da8caa` | Minipreço | My Auchan | 4259 m |
| `f7656d86-46f6-475c-b1f4-8a45b27e919c` | Minipreço | My Auchan | 4274 m |
| `736391bb-5e47-40d5-aa39-2c5653b881e8` | Minipreço | My Auchan | 4399 m |
| `02b28b95-32bf-48a0-9ad7-c45da86d1f76` | Minipreço | My Auchan | 4421 m |
| `f9e2c8f1-bb7f-4a1b-9923-5506cefb38d7` | Minipreço | My Auchan | 4642 m |
| `75141c3f-3773-4f2c-ab52-06d97fbfa898` | Minipreço | My Auchan | 4763 m |
| `aee754e3-bb7b-4f6d-be49-c543033a571e` | Minipreço Castelo de Paiva | My Auchan Castelo de Paiva | 4803 m |
| `a4586296-b128-4e47-a220-41e8627b278f` | Minipreço | My Auchan | 4921 m |
| `32911644-be83-4e14-b589-dda142299a5c` | Minipreço | My Auchan | 4975 m |
| `4e9b102f-398a-45a2-968a-cf839e352596` | Minipreço | My Auchan | 4985 m |
| `6d57b418-f6df-4698-8c27-d45e964cd2c5` | Minipreço | My Auchan | 4992 m |
| `597dc643-7df1-436c-b30b-18063f1697db` | Minipreço | My Auchan | 5114 m |
| `75157191-4d57-46f5-b84c-bb5fc25e0562` | Minipreço | My Auchan | 5470 m |
| `2d1121ce-bd1e-4ccc-97a7-21b3314b310d` | minipreco | My Auchan | 5772 m |
| `17479715-da66-4190-bb29-18ff10a8f561` | Minipreço | My Auchan | 6031 m |
| `9fab3bbb-1537-4b22-9f41-b0800aa90aa2` | Minipreço | My Auchan | 6092 m |
| `a35dfe03-60de-464a-af04-f9377ef92705` | Minipreço | My Auchan | 6457 m |
| `33383eb7-8fdf-4b5b-ad00-6d85b3932fcf` | Minipreço | My Auchan | 6573 m |
| `2a0e116d-8ba4-470d-be81-42b8a0a8d175` | Minipreço de Ourém | My Auchan de Ourém | 6681 m |
| `e871de1e-adc6-41f0-a914-fe8b02bc71f9` | Minipreço | My Auchan | 6734 m |
| `e19a8fea-f244-4da0-8939-58d3d0abc4c7` | Minipreço | My Auchan | 6770 m |
| `55593874-1da2-4099-8612-5baa902c3c11` | Minipreço | My Auchan | 6875 m |
| `6ac7bab7-619b-44d7-af3d-671cf68aebe0` | Minipreço | My Auchan | 6933 m |
| `20195c9c-dc4a-404a-869a-3d835c5a5a9c` | Minipreço | My Auchan | 7361 m |
| `483322df-ba48-4a14-b311-f91c8b83c31f` | Minipreço | My Auchan | 7366 m |
| `04a474fa-3d98-4949-aa65-26843aa4c3c9` | Minipreço | My Auchan | 7570 m |
| `462d14e5-15c3-4134-85c7-b08113695719` | Minipreço | My Auchan | 8113 m |
| `8d04d083-ede3-4432-b5c9-3e962aba0c14` | Minipreço | My Auchan | 8137 m |
| `fe21ecb0-28a0-4364-9c32-5667839a5f54` | Minipreço | My Auchan | 8408 m |
| `eeb11d5e-a7b3-42ef-969b-fa06bfb0871c` | Minipreço | My Auchan | 8709 m |
| `906a0dd7-f062-4e74-84e9-8e32e4081842` | Minipreço | My Auchan | 9031 m |
| `c74f6135-cb0a-425a-8e85-f6f4a5409ca1` | Minipreço | My Auchan | 9242 m |
| `f325afc8-039b-4f81-925d-9d21f760e041` | Minipreço | My Auchan | 9265 m |
| `b887bbe9-56a5-4030-919b-89f2fb54f692` | Minipreço | My Auchan | 9414 m |
| `fe261089-01bc-404a-8643-858ccdce1ebf` | Minipreço | My Auchan | 9436 m |
| `9381d81a-6939-466b-8889-457ac9a7ff32` | Minipreço | My Auchan | 9452 m |
| `b7dd2979-501a-4634-bb22-a570dc6944e2` | Minipreço Tabuaço | My Auchan Tabuaço | 10299 m |
| `e10104ec-222f-4af5-87e7-9d9b9a8a319d` | Minipreço | My Auchan | 10598 m |
| `85572f04-c939-4e03-a8f0-416e66ca149c` | Minipreço | My Auchan | 11457 m |
| `8e24c02c-ea69-48de-8792-4724fc797f62` | Minipreço | My Auchan | 11509 m |
| `69c1c20e-0505-4305-93b4-c0890e0f44a7` | Minipreço | My Auchan | 11581 m |
| `d11898c1-9f0c-43fe-847e-a870d4e8b59f` | Minipreço | My Auchan | 11684 m |
| `ff902b75-96a2-40ff-a3b8-5ecd87d2fd59` | Minipreço | My Auchan | 11706 m |
| `50c63df0-1a94-4a89-b2cc-d19eb1a31db4` | Minipreço | My Auchan | 11809 m |
| `ed682355-cd51-4df3-9eb6-a9250cd01ae3` | Minipreço | My Auchan | 11820 m |
| `27e26367-b3a5-42e6-9124-3683ac3828d3` | Minipreço | My Auchan | 12377 m |
| `06e6a2f0-c249-4024-b476-df47ed8a7925` | Minipreço | My Auchan | 12632 m |
| `78505faf-d199-4352-8023-885a5280c96e` | Minipreço | My Auchan | 12715 m |
| `45f99316-0361-4556-bfc9-e5b6ca25a855` | Minipreço | My Auchan | 13012 m |
| `67739696-bf82-4a37-9960-c3aa792eeaee` | Minipreço | My Auchan | 13364 m |
| `35fab53c-e6b4-45fb-9d26-b5f7e56dfb20` | Minipreço | My Auchan | 13371 m |
| `7854d2ba-c116-4e18-b982-5cd02be9b817` | Minipreço | My Auchan | 13511 m |
| `dcc5f144-f61e-4ee8-a16c-9fc1ab71cff7` | Minipreço | My Auchan | 13585 m |
| `a463034a-0b2c-40ec-9da9-4a38349a665d` | Minipreço | My Auchan | 13655 m |
| `6c8161fe-0ecb-40a6-a05d-84d52de6b7d1` | Minipreço | My Auchan | 13808 m |
| `de15de32-6999-442a-9675-d4bcab45ad7e` | Minipreço | My Auchan | 13861 m |
| `f8587661-6e36-4c98-9974-7d8fe67da9d2` | Minipreço | My Auchan | 13866 m |
| `1c2aa699-ae98-4394-8cf2-976c7555a1d6` | Minipreço | My Auchan | 14033 m |
| `b141b08b-2878-4d57-8afb-21c3c69a0ec2` | Minipreço | My Auchan | 14905 m |
| `a8c26099-e515-42db-b0ba-363ec2c67242` | Minipreço | My Auchan | 15218 m |
| `60d190b8-a35c-4fb5-be21-1ceb9e00865a` | Minipreço | My Auchan | 15724 m |
| `c089f481-4423-415a-b869-55b29dd5f3b8` | Minipreço | My Auchan | 16070 m |
| `626cf971-ee10-451e-86d3-508afa103d87` | Minipreço | My Auchan | 16416 m |
| `4fb1b9c7-8381-4982-99c4-5f788dd1d255` | Minipreço | My Auchan | 16646 m |
| `7091ee47-63c0-474d-aaca-36e6348c2081` | Minipreço | My Auchan | 16937 m |
| `ce1818be-6561-4daa-b91f-f7f672f0b1f1` | Minipreço Castro Daire | My Auchan Castro Daire | 17420 m |
| `a33f2c13-4535-4f7a-84a0-180486ac425f` | Minipreço | My Auchan | 17578 m |
| `9e4c3d2b-75e3-4509-a689-31c7e44e1043` | Minipreço | My Auchan | 17971 m |
| `f7b90459-4a65-45d4-9d74-56efef65fc00` | Minipreço | My Auchan | 19580 m |
| `44a02563-a51e-4eb9-b665-21edb6890e8b` | Minipreço | My Auchan | 19846 m |
| `b0268880-e4eb-40df-a072-5e326bcea64a` | Minipreço | My Auchan | 20372 m |
| `5462cd92-a3ac-4e0d-8ed7-934cdc2c2356` | Minipreço | My Auchan | 20493 m |
| `64a6eacf-72b1-43e1-8329-912794254af3` | Minipreço | My Auchan | 20658 m |
| `fd846d21-9ee7-474b-9999-4268c19e221f` | Minipreço | My Auchan | 20928 m |
| `ec5382c5-f4e5-4a50-9e68-7f2d17e92687` | Minipreco | My Auchan | 21238 m |
| `172f0c0e-36ca-45e1-a048-e9fb4f5cdfd1` | Minipreço | My Auchan | 21447 m |
| `47746f39-a5f0-485d-8e93-301400f03800` | Minipreço | My Auchan | 21639 m |
| `62ed290e-0539-4869-8489-d1dbd1656d3a` | Minipreço | My Auchan | 23953 m |
| `56a16294-72e7-4e0b-9a27-66b13d214bb0` | Mais Perto Borba / Minipreço | Mais Perto Borba | My Auchan | 25291 m |
| `aec80164-3c18-4570-8f95-f407ead81f35` | Minipreço | My Auchan | 26424 m |
| `220a7efa-d0da-449c-8b60-0ee1199fc185` | Minipreço | My Auchan | 26646 m |
| `55eaa47f-8ea9-4ad3-bd95-d84aca7f71cd` | Minipreço | My Auchan | 27011 m |
| `bf22302d-bfff-498d-a844-1e1ca10947cc` | Minipreço | My Auchan | 28263 m |
| `7e70fa37-363e-4bf0-8599-7a4e1e56755a` | Minipreço | My Auchan | 30164 m |
| `64d187c5-420c-4343-abb4-23ae18e44a3e` | Minipreço | My Auchan | 51368 m |
