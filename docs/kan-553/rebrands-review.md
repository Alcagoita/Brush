# KAN-553 — Portuguese rebrands

Portugal only. Read from production 2026-12-29; candidates from the held Portugal
pull `overture-country-sources/PT/7ac6dab3-15fe-4992-aba9-a227daaed380.csv`.
Written by `cloudflare/migrations/0148_kan553_portuguese_rebrands.sql`, **not applied yet**.

## Rules

- A row under an old name with its successor (same type) beside it is hidden:
  within 300 m for fuel and supermarkets, 150 m otherwise.
- Two old-name rows within 50 m become one.
- Any other old-name row is kept, with only the brand word changed.
- Nothing is deleted.

## Counts

| Current brand | Hidden | Renamed |
| --- | --- | --- |
| Moeve | 136 | 246 |
| Novo Banco | 1 | 5 |
| Santander | 0 | 2 |
| Bankinter | 0 | 2 |
| Montepio | 1 | 0 |
| ABANCA | 10 | 137 |
| MEO | 0 | 17 |
| Darty | 6 | 3 |
| Auchan | 5 | 0 |
| **Total** | **159** | **412** |

Chain rows that had no brand and get one: Moeve 132, Portugália 6, Celeiro 2, Wells 1, Claire's 1.
Looked at: rows named after a brand in the dictionary, not every row in the country.

## Where each pair comes from

- Cepsa → Moeve: owner, 2026-12-29: in Portugal all Cepsa are Moeve.
- BES → Novo Banco, Banif → Santander, Barclays (retail) → Bankinter,
  Finibanco → Montepio, BPN / BIC → EuroBic → ABANCA, TMN → MEO,
  Pão de Açúcar → Auchan, Mini Preço → My Auchan: the ticket and KAN-480.
- EuroBic → ABANCA: branches carry only ABANCA since 22–23 November 2025
  ([ABANCA's release](https://news.cision.com/pt/abanca-portugal/r/abanca-conclui-a-integracao-do-eurobic-com-sucesso-e-reforca-a-sua-posicao-em-portugal,c638995955340000000)).
- MediaMarkt → Darty: since 1 October 2025
  ([ECO](https://eco.sapo.pt/2025/09/23/fnac-transforma-media-markt-em-darty-investimento-e-de-30-milhoes-e-cria-500-empregos/)).
- `Plus → Lidl` is left out: the only served supermarkets with "Plus" are Coviran Plus.

## Worth knowing before it is applied

- A kept row may be a branch that closed instead of changing its sign (old
  Banif, BES and EuroBic branches most of all). It would now show the new name.
- A favourite saved as "Cepsa" or "Minipreço" no longer matches any place.

## Untouched on purpose

| Name | Type | Why |
| --- | --- | --- |
| Centro Comercial Pao de Acucar de Canidelo | supermarket | a shopping centre that keeps the old name |
| Supermercado Tradicional(antigo Mini-Preço) | supermarket | says it is no longer a Mini-Preço |
| T'aki T'arranjado | store | shares the word "aki"; its Leroy Merlin brand is taken off |
| Aki à Bixo | store | shares the word "aki"; its Leroy Merlin brand is taken off |
| Coviran Plus | supermarket | Coviran Plus is another chain |
| Coviran Plus - Vilarinho do Bairro | supermarket | Coviran Plus is another chain |

## Hidden

| id | Name | Type | Why |
| --- | --- | --- | --- |
| `ce41042b-c068-44a5-b71a-1af813a58f41` | Banco BIC | bank | now ABANCA: ABANCA 72 m away |
| `e233478b-3952-484d-b023-a5fb6c26d21c` | EuroBic | bank | now ABANCA: ABANCA 34 m away |
| `f4d94e3c-d5df-4639-9947-f6a33ffc1e88` | EuroBic ABANCA - Aveiro | bank | now ABANCA: ABANCA 70 m away |
| `1e65ee1a-3295-4ade-a008-d44f6d838c8b` | EuroBic ABANCA - Cascais | bank | now ABANCA: ABANCA 111 m away |
| `7068f2a5-1aae-4dbf-9452-03b0545daf9b` | EuroBic ABANCA - Faro | bank | now ABANCA: ABANCA 122 m away |
| `e33bce28-91e4-44ed-86bb-10df3d50a119` | EuroBic ABANCA Gabinete de Empresas Santarém | bank | now ABANCA: ABANCA 30 m away |
| `58505571-61ca-44fb-ad2f-7a8e735c132a` | EuroBic Gabinete de Empresas Aveiro | bank | now ABANCA: ABANCA 75 m away |
| `1d600f9b-7083-4809-8596-7f3a58a3f926` | EuroBic Gabinete de Empresas Braga | bank | now ABANCA: the same site as another old-name row 0 m away |
| `3bfca265-6501-4a4c-bccd-218c00cb3922` | EuroBic Gabinete de Empresas Coimbra | bank | now ABANCA: the same site as another old-name row 11 m away |
| `b915085a-4022-4713-b762-ba643e151590` | EuroBic Gabinete de Empresas Madeira | bank | now ABANCA: the same site as another old-name row 50 m away |
| `091bc4c5-1e3a-424c-bc9f-bd62959888b3` | Mini Preço | supermarket | now Auchan: Auchan Supermercado 41 m away |
| `48cc5eb8-1374-4e53-9e84-3f80b0df2fbf` | Mini Preço Cuba | supermarket | now Auchan: Auchan Supermercado 27 m away |
| `0f15f0e9-efa8-49ec-9a49-25261c2bf705` | Mini Preço Recarei | supermarket | now Auchan: My Auchan 37 m away |
| `78d4498f-ec8c-438c-adef-49c79295cc8b` | Pão de Açúcar de Eiras | supermarket | now Auchan: Auchan 11 m away |
| `1f4bd28c-73b1-4892-8279-f7683db9e9cc` | Pão de açúcar | supermarket | now Auchan: Auchan Supermercado 176 m away |
| `b3f890ae-584e-450e-a7e7-b40e58513285` | MediaMarkt | store | now Darty: Darty 20 m away |
| `0beab627-ed73-451e-86af-d84f02ca4ef8` | MediaMarkt Portugal | store | now Darty: Darty 3 m away |
| `20f4e5b2-c189-4467-b41c-948c0164428f` | MediaMarkt Portugal | store | now Darty: Darty 54 m away |
| `27789299-c799-4163-a918-5a1ade001d0e` | MediaMarkt Portugal | store | now Darty: Darty 11 m away |
| `9a43ad2f-9d5d-401b-abac-ddb8de8a253f` | MediaMarkt Portugal | store | now Darty: Darty 11 m away |
| `c4b22012-f5e2-455f-a069-40d6d9e57aa1` | MediaMarkt Portugal | store | now Darty: Darty 2 m away |
| `dc5cdc78-5975-40ad-a53d-c0c803c55519` | Bomba Cepsa | gas | now Moeve: the same site as another old-name row 37 m away |
| `785852c1-f3e6-49eb-a2b9-c7aaa6eca2b1` | CEPSA | gas | now Moeve: Moeve 7 m away |
| `46e85e58-b3ac-460d-a4e1-f7273684c6a0` | CEPSA Charging Station | gas | now Moeve: Moeve 206 m away |
| `2dfbb545-947d-43f7-8405-f6ac13df7537` | CEPSA TOTAL Santa Clara - Coimbra | gas | now Moeve: Moeve 231 m away |
| `008cd3a7-d32f-450a-93a5-a98724a2dc79` | Cepsa | gas | now Moeve: Moeve 2 m away |
| `0314e303-f0f4-40c0-a0dc-a15f2834b3fd` | Cepsa | gas | now Moeve: Moeve 11 m away |
| `1104a0fc-7684-48db-978d-ccffdb254528` | Cepsa | gas | now Moeve: Moeve 5 m away |
| `1a5276f9-8557-4e12-b411-8373465bcebf` | Cepsa | gas | now Moeve: Moeve 6 m away |
| `2b0e6d0d-c29d-4daa-9777-e655e42070ea` | Cepsa | gas | now Moeve: Moeve 4 m away |
| `2d94bdbc-cffd-40d2-bb00-ca467e6c27bb` | Cepsa | gas | now Moeve: Moeve 7 m away |
| `2e455ebb-01f8-44b3-8781-6b422466a9a2` | Cepsa | gas | now Moeve: Moeve 37 m away |
| `48f74c7f-7989-4368-a4c3-e128ea29bc14` | Cepsa | gas | now Moeve: Moeve 7 m away |
| `4ddac3e7-7b05-4a6e-82c0-fbfa168f45f0` | Cepsa | gas | now Moeve: Moeve 8 m away |
| `514fbf38-4c65-4286-94c1-c2268f81b472` | Cepsa | gas | now Moeve: Moeve 95 m away |
| `51cce47d-360b-4f96-8827-82a56619b7d6` | Cepsa | gas | now Moeve: Moeve 6 m away |
| `5645f19e-53a5-4b7f-a3c2-f8f9a741f68e` | Cepsa | gas | now Moeve: Moeve 6 m away |
| `5ce49772-6a9e-4486-bd6b-38c709b4e59e` | Cepsa | gas | now Moeve: Moeve 41 m away |
| `5e5fe5f4-79cb-4e58-ba7b-f01e9b42f2e6` | Cepsa | gas | now Moeve: Moeve 10 m away |
| `62254597-8e3a-4ecd-8d01-ceab25335a7e` | Cepsa | gas | now Moeve: Moeve 6 m away |
| `63c95132-205c-42ef-954d-a8acea0b0d08` | Cepsa | gas | now Moeve: Moeve 4 m away |
| `653e3b5e-8426-44cc-a077-c56a6a642882` | Cepsa | gas | now Moeve: Moeve 18 m away |
| `6850424a-c35e-4508-bdf3-a3d56f3bd31d` | Cepsa | gas | now Moeve: the same site as another old-name row 10 m away |
| `6a145116-dd70-48ee-8af8-03b819a71a4a` | Cepsa | gas | now Moeve: Moeve 33 m away |
| `6d7fd66a-a5e6-4fd8-9990-607bfa1d92eb` | Cepsa | gas | now Moeve: Moeve 10 m away |
| `738a8df3-7f40-4b93-a05a-7bf00d61f1c7` | Cepsa | gas | now Moeve: Moeve 81 m away |
| `74fa77e5-4f66-4f00-a8f1-106b391d288f` | Cepsa | gas | now Moeve: Moeve 24 m away |
| `7a8453dd-263f-4ffd-83de-9e1b75dddc09` | Cepsa | gas | now Moeve: Moeve 14 m away |
| `7e6be639-d362-4873-b812-6ac511192a8b` | Cepsa | gas | now Moeve: Moeve 13 m away |
| `7f57f73f-6e6e-47af-9073-5cd289f49330` | Cepsa | gas | now Moeve: Moeve 44 m away |
| `812d03fa-8fb3-4e23-91cd-550fdae21771` | Cepsa | gas | now Moeve: Moeve 27 m away |
| `844c69eb-c5e2-40e0-b87d-e02d473a20c7` | Cepsa | gas | now Moeve: the same site as another old-name row 11 m away |
| `8603e188-e95f-45e2-a1fe-d357617ca2a5` | Cepsa | gas | now Moeve: Moeve 5 m away |
| `9105c7f7-6603-46c6-960e-30c7241fa5f6` | Cepsa | gas | now Moeve: Moeve 15 m away |
| `9308d0e5-8323-44ff-9c94-22ad600be0db` | Cepsa | gas | now Moeve: Moeve 4 m away |
| `98f1f526-fdfd-499d-af89-0c36ebbf3876` | Cepsa | gas | now Moeve: Moeve 85 m away |
| `a21fbf58-f0cf-40a5-9693-43da11443e32` | Cepsa | gas | now Moeve: Moeve 14 m away |
| `a8ce451c-b653-4b6c-8d89-8d1fb85c01c6` | Cepsa | gas | now Moeve: Moeve 8 m away |
| `b2f60dcc-1101-478e-9795-c08560de9621` | Cepsa | gas | now Moeve: Moeve 13 m away |
| `bae4dcb5-895a-4833-9644-888c4a8c4d3c` | Cepsa | gas | now Moeve: Moeve 10 m away |
| `bdc79515-dc26-4d3f-a4f7-9c73da666dba` | Cepsa | gas | now Moeve: Moeve 8 m away |
| `be1d4d29-f9f8-4900-a4b7-50734b030840` | Cepsa | gas | now Moeve: Moeve 8 m away |
| `c0182b69-7c15-490c-8978-6df1623d0a85` | Cepsa | gas | now Moeve: Moeve 111 m away |
| `c2bfde84-fd6b-42b8-a559-2492b8172c22` | Cepsa | gas | now Moeve: Moeve 237 m away |
| `c4a6887c-c7e4-439c-a5bd-7f142a9689fb` | Cepsa | gas | now Moeve: the same site as another old-name row 8 m away |
| `c69a6725-dcd3-490e-b558-1fea008fa55b` | Cepsa | gas | now Moeve: Moeve 21 m away |
| `d00f5214-ee6e-4b44-8542-bad489c5f1ed` | Cepsa | gas | now Moeve: Moeve 8 m away |
| `d068ebb2-6e5e-48c1-aeea-3430e368887b` | Cepsa | gas | now Moeve: Moeve 13 m away |
| `d4b9714f-0e83-4815-8acd-021ff27219ad` | Cepsa | gas | now Moeve: Moeve 1 m away |
| `d8a39c62-395a-4b47-9288-54753b0cb116` | Cepsa | gas | now Moeve: Moeve 17 m away |
| `d9666a5d-c983-42c7-bd6b-c7e5b3e4c45c` | Cepsa | gas | now Moeve: Moeve 5 m away |
| `dc556c93-97da-489b-b31a-e2ed588974e3` | Cepsa | gas | now Moeve: Moeve 8 m away |
| `df7687e6-f0de-4d52-837b-9cd049bf9733` | Cepsa | gas | now Moeve: Moeve 16 m away |
| `e359c41a-e8cf-4c51-bad8-3601efaea1ea` | Cepsa | gas | now Moeve: Moeve 11 m away |
| `e532318c-d798-4743-a0e7-4b5a40cc0e71` | Cepsa | gas | now Moeve: Moeve 16 m away |
| `e5b8930a-03f8-4c5b-ba64-233d9b1c7e0d` | Cepsa | gas | now Moeve: the same site as another old-name row 20 m away |
| `eb3121f4-c349-44ab-a284-192131cb3832` | Cepsa | gas | now Moeve: Moeve 15 m away |
| `eda630a6-3046-4b42-b362-d5653cfa3149` | Cepsa | gas | now Moeve: Moeve 189 m away |
| `edcbc65a-823a-4eaf-9bec-546adec5af27` | Cepsa | gas | now Moeve: Moeve 31 m away |
| `edcd6dfe-70ad-48f4-b3cc-9a588e0c2258` | Cepsa | gas | now Moeve: Moeve 6 m away |
| `f28b3ca2-e332-407a-856d-9b7276e34aea` | Cepsa | gas | now Moeve: Moeve 221 m away |
| `f8b49351-3a07-46dd-be6b-6cb5f9c5b109` | Cepsa | gas | now Moeve: Moeve 14 m away |
| `fa5a07bb-316c-42a8-ac43-66422123e9d2` | Cepsa | gas | now Moeve: Moeve 17 m away |
| `faf56941-c837-48da-9e62-bc57fd8d4eb0` | Cepsa | gas | now Moeve: Moeve 273 m away |
| `fb000536-a9e3-4b50-a085-e3234eb49700` | Cepsa | gas | now Moeve: Moeve 45 m away |
| `fdd82fad-2a45-4de9-94ad-910ba3051d04` | Cepsa | gas | now Moeve: Moeve 12 m away |
| `d478d054-510f-4bc7-8ee2-f225e9ccba1c` | Cepsa - Chelas | gas | now Moeve: Moeve 9 m away |
| `a15f146b-30c7-4b76-96f4-06cf59758923` | Cepsa Burgães | gas | now Moeve: Moeve 22 m away |
| `67ad0f58-904b-408a-bbdc-8ca1a117c653` | Cepsa em Matosinhos | gas | now Moeve: the same site as another old-name row 4 m away |
| `5af7c1b2-55a9-499f-8fec-46e6c1c37bf0` | Cepsa em Ovar | gas | now Moeve: Moeve 31 m away |
| `7044115e-f1c3-414e-b072-2eb728d8676c` | Cepsa no Marco de Canaveses | gas | now Moeve: Moeve 31 m away |
| `7028c30a-0414-4f84-ab4c-397042a022d0` | Estación de servicio Cepsa | gas | now Moeve: Moeve 13 m away |
| `b423170e-948e-4c02-ba0e-df36476d3413` | Estación de servicio Cepsa | gas | now Moeve: Moeve 21 m away |
| `0c9b33e7-f9f4-4992-81db-f2e1c2eab7d7` | Posto Cepsa Cascais Birre | gas | now Moeve: Moeve 45 m away |
| `4c21e140-c7ac-4e04-8dc8-162f643d174a` | Posto de Abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `a78e94c7-b1e4-4eb5-b3a3-c57c689119f0` | Posto de Abastecimiento Cepsa | gas | now Moeve: Moeve 0 m away |
| `ff9bf493-a734-479b-a5ca-f0f45b695946` | Posto de Abastecimiento Cepsa MOIMENTA DA BEIRA - AV 25 ABRIL | gas | now Moeve: Moeve 1 m away |
| `3ef5c145-3f93-4e0a-a816-0624c6da053d` | Posto de abastecimento Cepsa | gas | now Moeve: Moeve 8 m away |
| `66bb4874-29ef-45d2-8b61-ddc97945d8b5` | Posto de abastecimento Cepsa | gas | now Moeve: Moeve 12 m away |
| `c28f2952-a5c5-4301-8c36-0fec03127ced` | Posto de abastecimento Cepsa | gas | now Moeve: Moeve 6 m away |
| `d403842f-fb35-47d1-958b-b14830017f3b` | Posto de abastecimento Cepsa | gas | now Moeve: Moeve 4 m away |
| `020e4940-a722-4ae4-bf91-4104e293db08` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `022833dc-aa85-4e65-83cc-d3447be28a42` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `0481a6f2-6c90-4f88-9efa-fe50f587929f` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 4 m away |
| `0ddd9039-c7f2-437a-a499-533f2d251e33` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 4 m away |
| `115069f6-cb48-4640-a11d-fa87701fc882` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 0 m away |
| `1194f046-65f0-4e4a-b52e-b8e9523bb9be` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `17764776-d3fe-4edf-957d-f0dcc9138c04` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `1c5b541c-efe3-47ef-a449-ed5938a49758` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `1c730864-c4e0-4633-b96a-fcb7f0503330` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `36457a5b-b50a-4547-8043-328fa97e999a` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 4 m away |
| `39a96ef6-8110-4177-8ec7-235a7ba751ef` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 5 m away |
| `47e0f35c-9d9c-44d1-9618-1298de9768e4` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 0 m away |
| `4c9031cf-6c7c-4d5f-8635-bfc2253a8e51` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `4d58fdda-4c59-4064-8079-9e4d4d1d9b19` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `509c943a-5719-4732-be41-735e0d7a1c0a` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `5213da06-383b-441d-866e-f530037281ce` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 6 m away |
| `52c65905-b49b-442f-beb0-9331a67bbcb0` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `5598dfa8-587d-4a34-83d2-f71ccb56bd3c` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `5720f37d-1a4f-48f9-a39e-af0365cd06fd` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 4 m away |
| `5981df95-52f6-456b-9939-ab4fd58e495f` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `67911ab0-bd8b-4352-8323-e37ccc9b96b5` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 6 m away |
| `6a795baf-400e-41ea-aaf9-2f193784ce19` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 6 m away |
| `70480866-f279-4f9b-a67a-6d16e93e5a04` | Posto de abastecimiento Cepsa | gas | now Moeve: the same site as another old-name row 37 m away |
| `81140554-56c7-4658-8b5c-b0679f68dd8b` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `86c820ba-fae2-4203-a5dd-64a891adad9e` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 4 m away |
| `88750c01-3dcd-4821-a4e4-bf1a14fc99c3` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `8d72398c-9c63-492d-809c-dcdfe8506587` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `91679519-d5f2-493b-b1fa-1bf049be7541` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 0 m away |
| `a1efc1fb-5498-4630-b4a2-81cb97e093ce` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 116 m away |
| `a23ebec2-1289-4166-aa7d-e0030e425029` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `a3cb42d9-76ff-4fa2-8abc-56ac66e844be` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 5 m away |
| `a4c1dfa9-d699-45b7-bbb9-7c862da75bc1` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `a9b911e3-41d7-4c1e-9827-5a0f65fb4c2e` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 4 m away |
| `aa5007e7-407e-42ed-833d-d3d5a05b19a1` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `af2bf1d5-f2a7-4497-9a85-cc7c1a1e089d` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 0 m away |
| `b117072a-6068-42c8-88d4-4c53ce57643c` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `b15496eb-f318-454a-9c72-b7343262a793` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `b9f7ac1f-c22b-4c67-baec-b0185b057071` | Posto de abastecimiento Cepsa | gas | now Moeve: the same site as another old-name row 25 m away |
| `bc67467c-5b9e-42d0-87dc-e6d7fb70ef78` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 6 m away |
| `bf748ee0-8c9c-4204-9c20-35cd7d30481d` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 272 m away |
| `c21f3eff-521b-41a4-88e0-0a7d170f7ebd` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 4 m away |
| `c7c2391d-9d91-430b-882e-21023290d94e` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `d6cb02c7-879e-43ee-ba21-dedd1c1807f2` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `dec50c76-4ec6-418a-b00b-fc991c676a63` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `ecef92e2-6e56-47b7-b0e0-3ea9176b6cb8` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 227 m away |
| `f0219a4d-f4a1-4a5d-9e4a-473a16b6f675` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `f33cb48c-70b7-49ef-ae70-e2828c29ea97` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `f715c82d-6756-4a99-b2ec-447e60d67d92` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `fd3056e0-bece-4d6a-84de-d85835c17678` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 2 m away |
| `ff53d704-ed7d-40f4-94fe-aaf0347a8757` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 3 m away |
| `ffe3aa2c-99a3-499a-ab3e-1c1290f9dde2` | Posto de abastecimiento Cepsa | gas | now Moeve: Moeve 1 m away |
| `208d6eab-6868-4e00-866a-8f3b602876d0` | Posto de abastecimiento Moeve, antiga Cepsa | gas | now Moeve: Moeve 5 m away |
| `2323878c-0835-4629-84a4-19b5b01a4706` | Posto de abastecimiento Moeve, antiga Cepsa | gas | now Moeve: Moeve 3 m away |
| `30d5e534-9b50-4631-ae2d-86c00f3c188e` | Posto de abastecimiento Moeve, antiga Cepsa | gas | now Moeve: Moeve 0 m away |
| `3a02d8c6-3c60-442e-a453-c4aa1b1eacd6` | Posto de abastecimiento Moeve, antiga Cepsa | gas | now Moeve: Moeve 0 m away |
| `4455e63f-f525-44cc-bb6a-6dc5b1dfaa7e` | Posto de abastecimiento Moeve, antiga Cepsa | gas | now Moeve: Moeve 0 m away |
| `e654b5bf-28d8-4c02-97e6-29368aeed6de` | Finibanco em Alcobaça | bank | now Montepio: Banco Montepio 144 m away |
| `166e8c17-018e-4103-bbda-4160aed83c42` | BES Pedrulha | bank | now Novo Banco: Novo Banco, Pedrulha 62 m away |

## Renamed

| id | Name | Shown as | Type | Note |
| --- | --- | --- | --- | --- |
| `0147fe7b-ab5a-424c-ad55-9cf40c9d2b8f` | EuroBic | ABANCA | bank | nearest ABANCA of its type 1382 m |
| `23407eeb-cf99-4ce4-a69f-81b220ece318` | EuroBic | ABANCA | bank | nearest ABANCA of its type 16395 m |
| `2450427e-38cf-497a-ac48-c81b927ff20f` | EuroBic | ABANCA | bank | nearest ABANCA of its type 15949 m |
| `2f4378fd-a9c4-4314-9daa-59b4d838353d` | EuroBic | ABANCA | bank | nearest ABANCA of its type 16971 m |
| `710f2900-9973-474d-a7b0-5dd312a7dd98` | EuroBic | ABANCA | bank | nearest ABANCA of its type 27320 m |
| `71300b0f-7bab-4066-a07d-39331d009675` | EuroBic | ABANCA | bank | nearest ABANCA of its type 35896 m |
| `732935a8-7764-4d9a-9fab-07b3e5623a40` | EuroBic | ABANCA | bank | nearest ABANCA of its type 10727 m |
| `73c3b84e-6824-444a-9149-8f1e8cd93449` | EuroBic | ABANCA | bank | nearest ABANCA of its type 792 m |
| `9b8e7308-c8ba-40fa-9f72-1223b8d5da31` | EuroBic | ABANCA | bank | nearest ABANCA of its type 16435 m |
| `ad92a939-7e89-4dae-905e-d1baab674e5a` | banco Bic | ABANCA | bank | nearest ABANCA of its type 4762 m |
| `af95adc6-967a-4d30-878f-5e4630f1cd25` | EuroBic | ABANCA | bank | nearest ABANCA of its type 6735 m |
| `b674f779-ea47-45eb-bc7a-ab7852d4e415` | EuroBic | ABANCA | bank | nearest ABANCA of its type 18422 m |
| `beab14e5-d451-4425-9dc3-66e96b86c83f` | EuroBic | ABANCA | bank | nearest ABANCA of its type 264 m |
| `c5050783-bc4e-4dde-bd4b-3df268284f98` | EuroBic | ABANCA | bank | nearest ABANCA of its type 24051 m |
| `c5cdf485-bef4-4b96-9040-eef82d7e126b` | BIC | ABANCA | bank | nearest ABANCA of its type 15256 m |
| `f5fdc50f-cfb9-47de-b642-155fc832a21e` | EuroBic | ABANCA | bank | nearest ABANCA of its type 3227 m |
| `f6145fec-e291-4895-917f-fbf6b2151f54` | EuroBic | ABANCA | bank | nearest ABANCA of its type 4173 m |
| `f9754ff8-fd6d-4696-8b59-ce308b4a2d66` | EuroBic | ABANCA | bank | nearest ABANCA of its type 16126 m |
| `fb3c8448-aa4c-42f9-a30c-e7e46273ec7c` | EuroBic | ABANCA | bank | nearest ABANCA of its type 35631 m |
| `3e60ab07-9166-4632-9d1e-5d958b547245` | EuroBic ABANCA - Albergaria-a-Velha | ABANCA - Albergaria-a-Velha | bank | nearest ABANCA of its type 13614 m |
| `12d7b25d-50a1-41d5-85b2-31e809e6ecb4` | EuroBic ABANCA - Albufeira | ABANCA - Albufeira | bank | nearest ABANCA of its type 24359 m |
| `0317e396-7a84-4341-9fa2-3ea763094c48` | EuroBic ABANCA - Alcobaça | ABANCA - Alcobaça | bank | nearest ABANCA of its type 26524 m |
| `0f1a7de9-5644-4279-a8bb-12090822265b` | EuroBic ABANCA - Algés | ABANCA - Algés | bank | nearest ABANCA of its type 2401 m |
| `c8dd210e-e756-488e-846f-83addc8483b7` | EuroBic ABANCA - Almada | ABANCA - Almada | bank | nearest ABANCA of its type 598 m |
| `07b936fe-8333-4d86-a065-02951dc67d66` | EuroBic ABANCA - Almancil | ABANCA - Almancil | bank | nearest ABANCA of its type 12296 m |
| `d1a139c1-7f32-4709-a964-b119d804c464` | EuroBic ABANCA - Alvaiázere | ABANCA - Alvaiázere | bank | nearest ABANCA of its type 37431 m |
| `91de616d-b402-41a5-8b7a-4659d5ffac37` | EuroBic ABANCA - Alvalade | ABANCA - Alvalade | bank | nearest ABANCA of its type 293 m |
| `879aa17f-56db-457a-9890-58cc63a9c721` | EuroBic ABANCA - Amarante | ABANCA - Amarante | bank | nearest ABANCA of its type 21876 m |
| `3d1aa96b-00ab-4e7f-965d-9c2d51afbbc4` | EuroBic ABANCA - Ansião | ABANCA - Ansião | bank | nearest ABANCA of its type 33701 m |
| `c94c863c-175d-4bd1-925d-b05764710631` | EuroBic ABANCA - Antas | ABANCA - Antas | bank | nearest ABANCA of its type 371 m |
| `a0602f63-c6f0-4925-83bd-ccc6d43ee508` | EuroBic ABANCA - Arouca | ABANCA - Arouca | bank | nearest ABANCA of its type 31341 m |
| `1b6b6eca-0122-4ae6-a671-8a30d15352b3` | EuroBic ABANCA - Av. António Augusto Aguiar | ABANCA - Av. António Augusto Aguiar | bank | nearest ABANCA of its type 571 m |
| `56f9cf69-1d42-4b20-b795-65a0929df230` | EuroBic ABANCA - Av. Brasil | ABANCA - Av. Brasil | bank | nearest ABANCA of its type 1511 m |
| `11d695ae-d8ed-4934-b224-14ecb0c83526` | EuroBic ABANCA - Av. Liberdade | ABANCA - Av. Liberdade | bank | nearest ABANCA of its type 306 m |
| `56cf23c6-fac7-4eec-96ce-f678310db5b3` | EuroBic ABANCA - Av. República | ABANCA - Av. República | bank | nearest ABANCA of its type 287 m |
| `c1a3d542-ef70-4342-8814-538a2269983d` | EuroBic ABANCA - Av. Roma | ABANCA - Av. Roma | bank | nearest ABANCA of its type 181 m |
| `34dcedae-7258-42b3-b014-ae81c9d21374` | EuroBic ABANCA - Baião | ABANCA - Baião | bank | nearest ABANCA of its type 24917 m |
| `55bbd348-7f86-4265-a9b0-b4098a6a360e` | EuroBic ABANCA - Barcelos | ABANCA - Barcelos | bank | nearest ABANCA of its type 15963 m |
| `97861838-3fc2-4f0f-9077-94731f13c519` | EuroBic ABANCA - Barreiro | ABANCA - Barreiro | bank | nearest ABANCA of its type 7824 m |
| `01cd19f9-cc64-4b8e-a4c4-a7e956e099a3` | EuroBic ABANCA - Batalha | ABANCA - Batalha | bank | nearest ABANCA of its type 10551 m |
| `a975b3c8-850b-4a0e-8ce8-db144df106cf` | EuroBic ABANCA - Beja | ABANCA - Beja | bank | nearest ABANCA of its type 62485 m |
| `d8d29ddb-9bf3-4455-b429-9acfe332a119` | EuroBic ABANCA - Benedita | ABANCA - Benedita | bank | nearest ABANCA of its type 32158 m |
| `76d18678-ff10-44db-a56f-4e3a6033cc04` | EuroBic ABANCA - Benfica | ABANCA - Benfica | bank | nearest ABANCA of its type 977 m |
| `00a10b8b-3e76-41c1-aa4c-a7e1a91da1bf` | EuroBic ABANCA - Boa Vista | ABANCA - Boa Vista | bank | nearest ABANCA of its type 6059 m |
| `2f6bed3f-47d2-49eb-a719-39c5c84d92e2` | EuroBic ABANCA - Bombarral | ABANCA - Bombarral | bank | nearest ABANCA of its type 22048 m |
| `00fd35f7-ca72-4425-9c8c-4810b71b9343` | EuroBic ABANCA - Braga | ABANCA - Braga | bank | nearest ABANCA of its type 450 m |
| `58550eda-d534-4bd3-b672-c5fae4c1252b` | EuroBic ABANCA - Bragança | ABANCA - Bragança | bank | nearest ABANCA of its type 49773 m |
| `78a17c6d-a374-47be-931d-fc1911efa170` | EuroBic ABANCA - Cacém | ABANCA - Cacém | bank | nearest ABANCA of its type 4592 m |
| `81b0ccf6-8508-42b7-b7b6-faa28a9e6bc2` | EuroBic ABANCA - Caldas da Rainha | ABANCA - Caldas da Rainha | bank | nearest ABANCA of its type 37092 m |
| `4346049e-8630-4ede-8c32-3ed58f1b8bc2` | EuroBic ABANCA - Campo de Ourique | ABANCA - Campo de Ourique | bank | nearest ABANCA of its type 813 m |
| `0c9f6991-44d6-479b-b8e0-37361db3bfa3` | EuroBic ABANCA - Cantanhede | ABANCA - Cantanhede | bank | nearest ABANCA of its type 21194 m |
| `c948fa65-e03d-4b1e-a93c-9f65afee947f` | EuroBic ABANCA - Caranguejeira | ABANCA - Caranguejeira | bank | nearest ABANCA of its type 8796 m |
| `c76e023d-1bca-49d5-a5db-bbc9f0892cce` | EuroBic ABANCA - Carcavelos | ABANCA - Carcavelos | bank | nearest ABANCA of its type 3051 m |
| `6d0924b2-456b-4cb6-ab48-6521244a4cfc` | EuroBic ABANCA - Carnaxide | ABANCA - Carnaxide | bank | nearest ABANCA of its type 4656 m |
| `e2c95270-3733-4d84-bc46-6c4e58c62ce7` | EuroBic ABANCA - Cartaxo | ABANCA - Cartaxo | bank | nearest ABANCA of its type 12368 m |
| `b5fe4290-069c-4eed-8f40-79929f2e9536` | EuroBic ABANCA - Castelo Branco | ABANCA - Castelo Branco | bank | nearest ABANCA of its type 58612 m |
| `c340f004-5abc-4a93-949c-3651cf5978bc` | EuroBic ABANCA - Caxarias | ABANCA - Caxarias | bank | nearest ABANCA of its type 23373 m |
| `b406b6f0-5641-432e-9d6c-72e7c7ff7d04` | EuroBic ABANCA - Chaves | ABANCA - Chaves | bank | nearest ABANCA of its type 1615 m |
| `208ead10-503e-465f-937c-f2bbd3a61fe7` | EuroBic ABANCA - Clérigos | ABANCA - Clérigos | bank | nearest ABANCA of its type 1790 m |
| `cd302be0-4db8-4f5f-815b-fe0d3e3f021d` | EuroBic ABANCA - Coimbra | ABANCA - Coimbra | bank | nearest ABANCA of its type 1721 m |
| `e0b8983a-77e8-4dd6-a1c1-3402bcbcc2f4` | EuroBic ABANCA - Coimbra Solum | ABANCA - Coimbra Solum | bank | nearest ABANCA of its type 1621 m |
| `29e69ffe-51b0-4f23-a385-e2c401159506` | EuroBic ABANCA - Ermesinde | ABANCA - Ermesinde | bank | nearest ABANCA of its type 5575 m |
| `ef8e8326-246c-40ce-9936-55cf6ba03030` | EuroBic ABANCA - Espinho | ABANCA - Espinho | bank | nearest ABANCA of its type 13790 m |
| `c7f875e9-f1c6-4f5a-a7c2-441aeed37ad3` | EuroBic ABANCA - Estoril | ABANCA - Estoril | bank | nearest ABANCA of its type 915 m |
| `b75b9fa4-a1bf-49d5-bea8-cff026ade50d` | EuroBic ABANCA - Estremoz | ABANCA - Estremoz | bank | nearest ABANCA of its type 41562 m |
| `250533d3-71af-4b07-9c37-4ef0bc73f890` | EuroBic ABANCA - Fafe | ABANCA - Fafe | bank | nearest ABANCA of its type 223 m |
| `6eff900b-845c-4697-a0ad-a3381b19bba9` | EuroBic ABANCA - Felgueiras | ABANCA - Felgueiras | bank | nearest ABANCA of its type 9749 m |
| `c2789967-20e6-4fa2-b7ba-bd04f1a28500` | EuroBic ABANCA - Fontes Pereira de Melo | ABANCA - Fontes Pereira de Melo | bank | nearest ABANCA of its type 579 m |
| `dd0f0c78-5cec-4e1c-a8d3-6fcdc85ae638` | EuroBic ABANCA - Funchal | ABANCA - Funchal | bank | nearest ABANCA of its type 954 m |
| `7c252c63-3545-4a98-85be-edbf3e501cfa` | EuroBic ABANCA - Fundão | ABANCA - Fundão | bank | nearest ABANCA of its type 49281 m |
| `80d8fc7d-6828-417a-bef4-bca32c1ec853` | EuroBic ABANCA - Gafanha da Nazaré | ABANCA - Gafanha da Nazaré | bank | nearest ABANCA of its type 5464 m |
| `f3b23cfc-aa54-4d69-8ea0-46a2bc920f35` | EuroBic ABANCA - Gondomar | ABANCA - Gondomar | bank | nearest ABANCA of its type 6062 m |
| `1db1dfaf-43dc-4da0-a7ab-b34ce57ce7d5` | EuroBic ABANCA - Guarda | ABANCA - Guarda | bank | nearest ABANCA of its type 334 m |
| `91dc3d2c-1ad6-46fa-b736-24cd6942e691` | EuroBic ABANCA - Guimarães | ABANCA - Guimarães | bank | nearest ABANCA of its type 241 m |
| `863d1332-9eda-4b41-b94d-3545400c2a62` | EuroBic ABANCA - Lagos | ABANCA - Lagos | bank | nearest ABANCA of its type 16146 m |
| `9b1fc308-6578-4a8f-b8b6-2bd0e6e0392a` | EuroBic ABANCA - Lamego | ABANCA - Lamego | bank | nearest ABANCA of its type 45129 m |
| `ff82126b-b226-4935-9176-6efd51f3dfbe` | EuroBic ABANCA - Leiria | ABANCA - Leiria | bank | nearest ABANCA of its type 1844 m |
| `f1c0607b-6918-4fee-aab7-61bf80d6fd85` | EuroBic ABANCA - Loulé | ABANCA - Loulé | bank | nearest ABANCA of its type 15519 m |
| `4e4beb8a-c939-4659-bef2-aa498bf77a1c` | EuroBic ABANCA - Loures | ABANCA - Loures | bank | nearest ABANCA of its type 6906 m |
| `f150fe5e-01e8-4ef6-82b3-9927abee9615` | EuroBic ABANCA - Lousã | ABANCA - Lousã | bank | nearest ABANCA of its type 18367 m |
| `d1339372-529e-4639-aec3-d505557b1453` | EuroBic ABANCA - Maceira | ABANCA - Maceira | bank | nearest ABANCA of its type 10515 m |
| `a9838f77-4209-49a0-812b-26c704ba3117` | EuroBic ABANCA - Mafra | ABANCA - Mafra | bank | nearest ABANCA of its type 16463 m |
| `51d39e90-d142-427b-918e-e07d8adece17` | EuroBic ABANCA - Maia | ABANCA - Maia | bank | nearest ABANCA of its type 1000 m |
| `b89d2f73-ccd4-4139-9acf-072b762fd97c` | EuroBic ABANCA - Mangualde | ABANCA - Mangualde | bank | nearest ABANCA of its type 13667 m |
| `9b7cb697-66a9-4dab-8554-bf8a72afa891` | EuroBic ABANCA - Marinha Grande | ABANCA - Marinha Grande | bank | nearest ABANCA of its type 10777 m |
| `455ce88a-3532-4432-91b6-d3227cbb6b5d` | EuroBic ABANCA - Marquês de Pombal | ABANCA - Marquês de Pombal | bank | nearest ABANCA of its type 1427 m |
| `6f0a48b1-0821-49d3-a528-8885a1168ea7` | EuroBic ABANCA - Matosinhos | ABANCA - Matosinhos | bank | nearest ABANCA of its type 3273 m |
| `2c3c5894-5cdf-437d-a826-cdfef6be9738` | EuroBic ABANCA - Mirandela | ABANCA - Mirandela | bank | nearest ABANCA of its type 231 m |
| `27747597-b6a0-4d7f-a4ac-6423bfe12974` | EuroBic ABANCA - Moagem | ABANCA - Moagem | bank | nearest ABANCA of its type 684 m |
| `81e27c3a-f407-49c4-bcd7-ff8c22df51fa` | EuroBic ABANCA - Mogadouro | ABANCA - Mogadouro | bank | nearest ABANCA of its type 42434 m |
| `76a16ee7-c010-4928-bf5a-caa3996bfcab` | EuroBic ABANCA - Montijo | ABANCA - Montijo | bank | nearest ABANCA of its type 12749 m |
| `e3a4dba7-61fd-4481-bdad-a8b15245c564` | EuroBic ABANCA - Município | ABANCA - Município | bank | nearest ABANCA of its type 204 m |
| `7d545002-66be-49bb-a644-abde1c508e28` | EuroBic ABANCA - Odivelas | ABANCA - Odivelas | bank | nearest ABANCA of its type 2997 m |
| `8569298e-5b2a-4f28-96c6-ebe2bbdcb2e6` | EuroBic ABANCA - Oeiras | ABANCA - Oeiras | bank | nearest ABANCA of its type 1044 m |
| `42997c32-7ed9-4175-9119-4a2680c21836` | EuroBic ABANCA - Ourém | ABANCA - Ourém | bank | nearest ABANCA of its type 22653 m |
| `0bf59487-070a-4623-839c-ff0ecc8d6fd9` | EuroBic ABANCA - Ovar | ABANCA - Ovar | bank | nearest ABANCA of its type 4673 m |
| `2ea6c390-4d54-4a86-b6d8-ac5668ebf3c6` | EuroBic ABANCA - Parede | ABANCA - Parede | bank | nearest ABANCA of its type 4394 m |
| `4f923831-7519-4d26-905f-72a6d5f0df91` | EuroBic ABANCA - Paredes | ABANCA - Paredes | bank | nearest ABANCA of its type 979 m |
| `920eadd1-0dd9-4d30-b15d-ebee7a518c1f` | EuroBic ABANCA - Penafiel | ABANCA - Penafiel | bank | nearest ABANCA of its type 2531 m |
| `903f5b22-2088-48b8-aa4d-574463ea1efe` | EuroBic ABANCA - Peso da Régua | ABANCA - Peso da Régua | bank | nearest ABANCA of its type 45422 m |
| `07aa4759-0b42-48a9-bcdc-cff430166bc6` | EuroBic ABANCA - Pevidém | ABANCA - Pevidém | bank | nearest ABANCA of its type 4196 m |
| `2d7f9a74-aa64-4806-9c57-b0c36d6e6446` | EuroBic ABANCA - Pombal | ABANCA - Pombal | bank | nearest ABANCA of its type 24365 m |
| `97e6e436-632d-4d4a-8cb8-2bd0cb9dcc1b` | EuroBic ABANCA - Ponte de Vagos | ABANCA - Ponte de Vagos | bank | nearest ABANCA of its type 18686 m |
| `c04c1223-3066-48de-8dd4-46f8cd6f99a5` | EuroBic ABANCA - Portimão | ABANCA - Portimão | bank | nearest ABANCA of its type 3503 m |
| `6ff066d8-1802-4dcb-adfb-53100faea3e7` | EuroBic ABANCA - Porto - Bolhão | ABANCA - Porto - Bolhão | bank | nearest ABANCA of its type 1448 m |
| `6b1060d7-5793-4807-a6ab-5bcdb825a069` | EuroBic ABANCA - Póvoa de Varzim | ABANCA - Póvoa de Varzim | bank | nearest ABANCA of its type 4108 m |
| `6933d236-8dd4-4a5b-8efa-0097c8be7419` | EuroBic ABANCA - Queluz | ABANCA - Queluz | bank | nearest ABANCA of its type 6816 m |
| `7a84f0c6-7234-417c-a171-7f7cf7277d06` | EuroBic ABANCA - Rebordosa | ABANCA - Rebordosa | bank | nearest ABANCA of its type 7419 m |
| `ad3e93b5-2ea2-4e2c-91c5-095b5d51c6d0` | EuroBic ABANCA - Rio Tinto | ABANCA - Rio Tinto | bank | nearest ABANCA of its type 3267 m |
| `cb22a747-352f-4a6f-b63a-c37e61b827a0` | EuroBic ABANCA - Rotunda Boavista | ABANCA - Rotunda Boavista | bank | nearest ABANCA of its type 977 m |
| `11531dfa-b5e6-4b68-9d02-7f5a529261f1` | EuroBic ABANCA - Rua do Ouro | ABANCA - Rua do Ouro | bank | nearest ABANCA of its type 1479 m |
| `22d435f5-8f9b-474c-94ad-58320266cf7f` | EuroBic ABANCA - S. Pedro de Fins | ABANCA - S. Pedro de Fins | bank | nearest ABANCA of its type 5788 m |
| `0c4354cb-d29a-4278-8341-8d3dd2d63c09` | EuroBic ABANCA - Sacavém | ABANCA - Sacavém | bank | nearest ABANCA of its type 2730 m |
| `7a2c31ea-bc42-4c70-86c3-7ccec54fae6b` | EuroBic ABANCA - Santarém | ABANCA - Santarém | bank | nearest ABANCA of its type 1233 m |
| `383eebfc-1c47-4ca9-a349-158a912e8ebf` | EuroBic ABANCA - Sertã | ABANCA - Sertã | bank | nearest ABANCA of its type 52913 m |
| `78abcd77-6309-465f-b9ff-e632df92fe6b` | EuroBic ABANCA - Setúbal | ABANCA - Setúbal | bank | nearest ABANCA of its type 262 m |
| `782456ac-acda-4170-9360-aebd34453ff6` | EuroBic ABANCA - Sines | ABANCA - Sines | bank | nearest ABANCA of its type 581 m |
| `1a5ade8a-4e6d-4eea-ba28-22da7f0509a1` | EuroBic ABANCA - Sintra | ABANCA - Sintra | bank | nearest ABANCA of its type 375 m |
| `59ceef5a-075a-4f89-85fe-0f306de10d64` | EuroBic ABANCA - Sta. M.ª de Lamas | ABANCA - Sta. M.ª de Lamas | bank | nearest ABANCA of its type 14688 m |
| `20c1d877-78c7-4b6d-811c-1175750c565d` | EuroBic ABANCA - Sto. Ovídio | ABANCA - Sto. Ovídio | bank | nearest ABANCA of its type 1243 m |
| `3db5e0c9-3326-4842-9b77-5c0a2210bd30` | EuroBic ABANCA - Tomar | ABANCA - Tomar | bank | nearest ABANCA of its type 37880 m |
| `4ab33e93-013b-4a41-8f8d-d22dc102ef3c` | EuroBic ABANCA - Tondela | ABANCA - Tondela | bank | nearest ABANCA of its type 20844 m |
| `7462803d-1470-48f2-aa54-0c1079355351` | EuroBic ABANCA - Torres Novas | ABANCA - Torres Novas | bank | nearest ABANCA of its type 29448 m |
| `6be77c4b-9d2e-42d7-b0c3-0d5d74d25f8e` | EuroBic ABANCA - Torres Vedras | ABANCA - Torres Vedras | bank | nearest ABANCA of its type 377 m |
| `8725576b-ed07-4157-ab68-6487cd1587e5` | EuroBic ABANCA - Trancoso | ABANCA - Trancoso | bank | nearest ABANCA of its type 27594 m |
| `2f3c9812-0c33-4108-aded-72ebea7b916d` | EuroBic ABANCA - Trofa | ABANCA - Trofa | bank | nearest ABANCA of its type 12184 m |
| `473bd773-970d-4af9-a8e0-c4c54d87ee60` | EuroBic ABANCA - Valongo | ABANCA - Valongo | bank | nearest ABANCA of its type 8359 m |
| `9ff67c39-3038-443e-8c15-0de6dae311e9` | EuroBic ABANCA - Viana do Castelo | ABANCA - Viana do Castelo | bank | nearest ABANCA of its type 348 m |
| `a3b51733-46fc-4003-bc09-e4922452ea1d` | EuroBic ABANCA - Vila Real | ABANCA - Vila Real | bank | nearest ABANCA of its type 39335 m |
| `d94719cf-576a-494c-85ba-7b527e8ace01` | EuroBic ABANCA - Vila do Conde | ABANCA - Vila do Conde | bank | nearest ABANCA of its type 199 m |
| `bfbc5e62-b263-47ad-9f7a-85ef04e5cbbe` | EuroBic ABANCA - Vimeiro | ABANCA - Vimeiro | bank | nearest ABANCA of its type 36673 m |
| `f2bead2f-8204-4fbd-adb9-ab9656fdd002` | EuroBic ABANCA - Vimieiro | ABANCA - Vimieiro | bank | nearest ABANCA of its type 29416 m |
| `b555752f-6a2c-44f0-9081-4d6ddde58cf4` | EuroBic ABANCA - Vizela | ABANCA - Vizela | bank | nearest ABANCA of its type 7455 m |
| `66e6e35b-f40e-480d-ba43-00322bd0019e` | EuroBic ABANCA - Águeda | ABANCA - Águeda | bank | nearest ABANCA of its type 619 m |
| `5d3c623e-fae2-4f64-88f4-dfcaa0b4eb34` | EuroBic ABANCA - Évora | ABANCA - Évora | bank | nearest ABANCA of its type 943 m |
| `5810a774-703d-4ae8-adf8-b87d5829e0a0` | EuroBic ABANCA Gabinete de Empresas Porto | ABANCA Gabinete de Empresas Porto | bank | nearest ABANCA of its type 188 m |
| `89baf0c5-e386-41b6-8eac-754ff3ff32f4` | EuroBic ABANCA Tavira | ABANCA Tavira | bank | nearest ABANCA of its type 27588 m |
| `25f42fd0-a31c-419f-87c1-4f366131f97c` | Barclays - Alto dos Moinhos | Bankinter - Alto dos Moinhos | bank | nearest Bankinter of its type 544 m |
| `a6e1e60f-bcc0-46ae-85f4-ba970ea169d7` | Barclays Restelo | Bankinter Restelo | bank | nearest Bankinter of its type 634 m |
| `b591ad26-b903-4b1b-a641-19514ff002d8` | Centro Depósitos BES Valbom | Centro Depósitos Novo Banco Valbom | bank | nearest Novo Banco of its type 484 m |
| `64626742-0d10-4d96-bcf5-b7921cd377f6` | MediaMarkt | Darty | store | nearest Darty of its type 13597 m |
| `8e2715be-592e-4214-9c74-c7974ddfe2d4` | MediaMarkt Portugal | Darty | store | nearest Darty of its type 11094 m |
| `d456b14a-d527-4469-a38b-829c3f6e1bb0` | MediaMarkt Portugal | Darty | store | nearest Darty of its type 3842 m |
| `f9317bae-f277-440e-85a3-68163ea42e13` | Estación de servicio Cepsa | Estación de servicio Moeve | gas | nearest Moeve of its type 16059 m |
| `03d6884d-b167-42d0-9605-2d4d8c93836a` | Estação de Carregamento CEPSA | Estação de Carregamento Moeve | electric_vehicle_charging_station | no Moeve of its type within 300 m |
| `150daea9-cda0-403c-86d0-01173d73fccb` | Estação de Carregamento CEPSA | Estação de Carregamento Moeve | electric_vehicle_charging_station | no Moeve of its type within 300 m |
| `1a4e317f-3bd3-42a1-9207-828e0e755a67` | Estação de Carregamento CEPSA | Estação de Carregamento Moeve | electric_vehicle_charging_station | no Moeve of its type within 300 m |
| `73be02f9-ad64-4ce2-99e2-0c32b1a5b184` | Estação de Carregamento CEPSA | Estação de Carregamento Moeve | electric_vehicle_charging_station | no Moeve of its type within 300 m |
| `7ef2a935-9c6d-4f4c-bb53-ff7c7f6d43d5` | Estação de Carregamento CEPSA | Estação de Carregamento Moeve | electric_vehicle_charging_station | no Moeve of its type within 300 m |
| `b59cff40-d377-4c88-af0a-8ca93b9c0add` | Estação de Carregamento CEPSA | Estação de Carregamento Moeve | electric_vehicle_charging_station | no Moeve of its type within 300 m |
| `9de13d25-14dc-4e3a-ba50-aba4f110f996` | Estação de Serviço da Portela - Cepsa Requião | Estação de Serviço da Portela - Moeve Requião | gas | nearest Moeve of its type 4080 m |
| `5e59c88b-6974-43ac-b508-bd132cee45ff` | Loja MEO TMN | Loja MEO | store | nearest MEO of its type 2838 m |
| `94eca9e8-7759-43b1-bb55-3c02e18ebdb9` | Loja MEO TMN | Loja MEO | store | nearest MEO of its type 15069 m |
| `deba4c09-369c-4ef4-9cbd-1eefbd7e7174` | Loja MEO TMN | Loja MEO | store | nearest MEO of its type 5946 m |
| `696e9a70-e767-490d-bc2b-221577571780` | Loja MEO TMN Caldas da Rainha - Rua Heróis Grande Guerra | Loja MEO Caldas da Rainha - Rua Heróis Grande Guerra | store | nearest MEO of its type 887 m |
| `9bb7995e-4600-4394-902b-8558e729d35d` | Loja MEO TMN Castelo Branco - Rua da Carapalha | Loja MEO Castelo Branco - Rua da Carapalha | store | nearest MEO of its type 959 m |
| `6820611e-0f5c-4d7c-9f6c-6c4a59ee61b7` | Loja MEO TMN Estarreja | Loja MEO Estarreja | store | nearest MEO of its type 452 m |
| `5c9e5943-6d6d-4a42-8fa4-3b060e340405` | Loja MEO TMN Evora Praca Horta Porta | Loja MEO Evora Praca Horta Porta | store | nearest MEO of its type 2378 m |
| `0b143082-3ebb-4a1c-8128-590b33c28b9b` | Loja MEO TMN Guarda - Av. Cidade Salamanca | Loja MEO Guarda - Av. Cidade Salamanca | store | nearest MEO of its type 1410 m |
| `c7a361ce-38e4-402f-ace7-d413a22f57ac` | Loja MEO TMN Horta - Largo Duque Avila I | Loja MEO Horta - Largo Duque Avila I | store | nearest MEO of its type 8538 m |
| `0705292e-0b50-4e60-abfd-d31d3cf1aafa` | Loja MEO TMN Lamego - Rua Cândido dos Reis | Loja MEO Lamego - Rua Cândido dos Reis | store | nearest MEO of its type 1241 m |
| `63a83d44-55a5-4bce-90a2-31f0641a15e1` | Loja MEO TMN Lisboa - Av. Almirante Reis | Loja MEO Lisboa - Av. Almirante Reis | store | nearest MEO of its type 939 m |
| `56514bc4-73d8-403b-8132-70bbb3699a36` | Loja MEO TMN Maia - Av. Visconde Barreiros | Loja MEO Maia - Av. Visconde Barreiros | store | nearest MEO of its type 1800 m |
| `52d96709-73b4-4cd9-8b28-5156df970bcb` | Loja MEO TMN Ponta Delgada - Dr. Luis Bettencourt Medeiros | Loja MEO Ponta Delgada - Dr. Luis Bettencourt Medeiros | store | nearest MEO of its type 1147 m |
| `dc4345e1-7716-4bde-be09-4e62df7049a0` | Loja MEO TMN Póvoa do Varzim - Gomes Amorim I na Póvoa de Varzim | Loja MEO Póvoa do Varzim - Gomes Amorim I na Póvoa de Varzim | store | nearest MEO of its type 1004 m |
| `80ac66a4-96cc-4b56-ac3d-74dd673a6aca` | Loja MEO TMN Viana do Castelo - Combatentes da Grande Guerra | Loja MEO Viana do Castelo - Combatentes da Grande Guerra | store | nearest MEO of its type 182 m |
| `osm:node/2691469501` | Tmn + vodafone | MEO + vodafone | store | nearest MEO of its type 26879 m |
| `9edeae2b-fef9-4b15-9e42-d997201b8c4a` | tmn - Edifício Marconi | MEO - Edifício Marconi | store | nearest MEO of its type 260 m |
| `00f4b2ee-a14a-4f32-b3ee-4446007e4290` | Cepsa | Moeve | gas | nearest Moeve of its type 4633 m |
| `0229d8d8-7162-4f4c-8f87-f846fc8838a9` | Cepsa | Moeve | gas | nearest Moeve of its type 17731 m |
| `030c1ebf-9043-43a6-a974-2ab4816287c4` | Cepsa | Moeve | gas | nearest Moeve of its type 1989 m |
| `039ec8bf-8182-42c3-8224-07c39354daa9` | Cepsa | Moeve | gas | nearest Moeve of its type 3179 m |
| `048e4d01-6b7c-42b8-b1b1-f75f7774bec0` | Cepsa | Moeve | gas | nearest Moeve of its type 1259 m |
| `064edd8a-5ec1-423c-8c43-9f0c24d8c944` | Cepsa | Moeve | gas | nearest Moeve of its type 328 m |
| `078d9b4d-6055-44d2-a04e-16729ab825c1` | Cepsa | Moeve | gas | nearest Moeve of its type 19359 m |
| `0d41f895-5db6-4e95-a388-9d1700935e0e` | Cepsa | Moeve | gas | nearest Moeve of its type 10735 m |
| `1383a298-c112-48a5-a31f-48371d026b8c` | Cepsa | Moeve | gas | nearest Moeve of its type 2381 m |
| `15ecc8d6-0fbc-4fab-9a2f-754356650822` | Cepsa | Moeve | gas | nearest Moeve of its type 14730 m |
| `18310898-9a51-4b63-95ab-ba09a7392f5b` | Cepsa | Moeve | gas | nearest Moeve of its type 6556 m |
| `19201480-ca7d-4c59-8100-2f2750863cc2` | Cepsa | Moeve | gas | nearest Moeve of its type 6088 m |
| `1c68dfa6-cb2e-4701-b41d-46fbe03f879c` | Cepsa | Moeve | gas | nearest Moeve of its type 4639 m |
| `1cf9452e-089c-4d96-af14-28f8b5e113cf` | Cepsa | Moeve | gas | nearest Moeve of its type 1473 m |
| `1e2a7b84-8c2d-4ecf-8b9f-9d5aeefb8077` | Cepsa | Moeve | gas | nearest Moeve of its type 8708 m |
| `1ebef18a-fcd8-45ea-be5c-110575f9ab50` | Cepsa | Moeve | gas | nearest Moeve of its type 10975 m |
| `2163bb56-0a45-4fad-ad0d-73f74887139b` | Cepsa | Moeve | gas | nearest Moeve of its type 1142 m |
| `21b49c7f-5618-43a2-9d62-2cea5abf7260` | Cepsa | Moeve | gas | nearest Moeve of its type 1184 m |
| `22a9c060-66f5-4109-88c7-2955791b22c1` | Cepsa | Moeve | gas | nearest Moeve of its type 29825 m |
| `22fc287e-afe2-4db1-9296-8dd2a282f310` | Cepsa | Moeve | gas | nearest Moeve of its type 14057 m |
| `23d57927-41bc-4b98-8282-41779964f1e5` | Cepsa | Moeve | gas | nearest Moeve of its type 725 m |
| `240e3620-8ea5-42db-b15b-8cdbd9533a7e` | Cepsa | Moeve | gas | nearest Moeve of its type 1209 m |
| `251cadac-7007-4799-8025-91fa55a64d27` | Cepsa | Moeve | gas | nearest Moeve of its type 15718 m |
| `289dd567-3eec-4ccd-af58-2d8fdc908a41` | Cepsa | Moeve | gas | nearest Moeve of its type 13919 m |
| `298ae53c-cde1-496c-8c7c-d2f6a30f146b` | Cepsa | Moeve | gas | nearest Moeve of its type 10651 m |
| `2b7865b2-da1e-41df-853b-9ca5850caefc` | Cepsa | Moeve | gas | nearest Moeve of its type 6175 m |
| `30b82016-e7a3-4c27-b16c-25b5d181274c` | Cepsa | Moeve | gas | nearest Moeve of its type 871 m |
| `33f429cc-dce4-4c78-b614-8029dc9ad876` | Cepsa | Moeve | gas | nearest Moeve of its type 17931 m |
| `34781fba-7917-4c9c-9cbf-61a0f631abdf` | Cepsa | Moeve | gas | nearest Moeve of its type 8418 m |
| `3688395c-21ac-458e-8af3-c886944745b7` | Cepsa | Moeve | gas | nearest Moeve of its type 28946 m |
| `37373da5-b36b-4bd2-b390-02eb985daed4` | Cepsa | Moeve | gas | nearest Moeve of its type 583 m |
| `37541204-2358-4336-a773-b93b509c8fb8` | Cepsa | Moeve | gas | nearest Moeve of its type 15772 m |
| `37610a33-a7b1-4865-9f24-00e215340789` | Cepsa | Moeve | gas | nearest Moeve of its type 12799 m |
| `37707b72-0816-40d3-9bb1-b54dea113888` | Cepsa | Moeve | gas | nearest Moeve of its type 775 m |
| `380936e8-3522-40ea-ae34-7e79fd9fb736` | Cepsa | Moeve | gas | nearest Moeve of its type 17664 m |
| `3902d1f8-7599-423c-8269-16dc09e30054` | Cepsa | Moeve | gas | nearest Moeve of its type 4532 m |
| `3988a6fd-aef4-4f65-8a57-d2927962d6bb` | Cepsa | Moeve | gas | nearest Moeve of its type 538 m |
| `3e15c5a4-6c4e-4758-ab2d-eeaef07838f3` | Cepsa | Moeve | gas | nearest Moeve of its type 5039 m |
| `3fda05a1-b179-4e6d-a9c6-2d7216d14a39` | Cepsa | Moeve | gas | nearest Moeve of its type 2299 m |
| `402718e9-66b9-4943-9798-9c6bb872c300` | Cepsa | Moeve | gas | nearest Moeve of its type 613 m |
| `4105a43a-d520-43cd-85c8-0f9ec8e6e643` | Cepsa | Moeve | gas | nearest Moeve of its type 763 m |
| `44df5fbc-9c87-4208-bb8d-fb0c3386d5ef` | Cepsa | Moeve | gas | nearest Moeve of its type 7172 m |
| `45a6e85e-1658-48c1-bf5a-7dca597ef4f6` | Cepsa | Moeve | gas | nearest Moeve of its type 11627 m |
| `49c8968a-bd76-47e7-8dc7-a5e9c5b8e538` | Cepsa | Moeve | gas | nearest Moeve of its type 6188 m |
| `4aa4fa09-5ea6-414d-bbaa-e070af1daa61` | Cepsa | Moeve | gas | nearest Moeve of its type 6599 m |
| `4dbafc61-d0fb-47e9-a269-886a95b6e72e` | Cepsa | Moeve | gas | nearest Moeve of its type 13252 m |
| `4e2330d3-a2ca-40e7-8bb6-fbff7c2f8f9d` | Cepsa | Moeve | gas | nearest Moeve of its type 992 m |
| `4e7be203-c19b-40c9-856d-f8dd3f874762` | Cepsa | Moeve | gas | nearest Moeve of its type 5710 m |
| `4f2bcec9-558c-4d9b-bfa5-26efc7cdf0dc` | Cepsa | Moeve | gas | nearest Moeve of its type 20114 m |
| `4f9ad6d5-d972-4b18-b822-b227c194a82c` | Cepsa | Moeve | gas | nearest Moeve of its type 2873 m |
| `507ed391-71b2-4ca8-b829-66451ecc833a` | Cepsa | Moeve | gas | nearest Moeve of its type 2441 m |
| `50a52105-12a6-4392-a09b-40ed2b58863c` | Cepsa | Moeve | gas | nearest Moeve of its type 1864 m |
| `51dd22bf-b4e8-43c5-81d1-8a677a737945` | Cepsa | Moeve | gas | nearest Moeve of its type 2327 m |
| `55d77c46-6dfd-4bd3-8cec-a5fb5d5b5185` | Cepsa | Moeve | gas | nearest Moeve of its type 1157 m |
| `570dd0f5-196b-4fc8-aa10-afd0eef28f08` | Cepsa | Moeve | gas | nearest Moeve of its type 600 m |
| `5c91090a-a9bd-47a5-a96f-b64103e8b788` | Cepsa | Moeve | gas | nearest Moeve of its type 17590 m |
| `5cda3dda-6e50-4734-9eb2-4f531fc1aae5` | Cepsa | Moeve | gas | nearest Moeve of its type 2650 m |
| `5d5091b4-2c38-4bc3-bfef-843c0a312d21` | Cepsa | Moeve | gas | nearest Moeve of its type 1537 m |
| `61621128-e98e-4dfa-bca2-80070d4f9fce` | Cepsa | Moeve | gas | nearest Moeve of its type 42277 m |
| `6274da73-cf2b-41d9-a518-3e926c799da7` | Cepsa | Moeve | gas | nearest Moeve of its type 5301 m |
| `63477aaf-f63d-430d-b7cd-eee41b0c3442` | Cepsa | Moeve | gas | nearest Moeve of its type 3697 m |
| `647fa051-57f4-4aa6-8f86-26a95a314467` | Cepsa | Moeve | gas | nearest Moeve of its type 3613 m |
| `694dd932-a625-4572-924d-aa719252d754` | Cepsa | Moeve | gas | nearest Moeve of its type 8353 m |
| `6ee7dae8-95d8-43f0-9f4a-24738859b3cf` | Cepsa | Moeve | gas | nearest Moeve of its type 17053 m |
| `6fba3c54-e12f-493c-a6af-87949801ae0a` | Cepsa | Moeve | gas | nearest Moeve of its type 41864 m |
| `7363aa41-59b3-4a6d-8d24-6f0d14331437` | Cepsa | Moeve | gas | nearest Moeve of its type 21543 m |
| `76bf1681-6cc4-4664-a466-d0eb77ab741d` | Cepsa | Moeve | gas | nearest Moeve of its type 2646 m |
| `77af33d0-c633-40e5-b6ff-29e11ebe2a10` | Cepsa | Moeve | gas | nearest Moeve of its type 9449 m |
| `78df2414-0074-4ea3-977e-5acd4c49f5ff` | Cepsa | Moeve | gas | nearest Moeve of its type 745 m |
| `79a016e8-2f76-434c-bbcf-be75d98bc1d4` | Cepsa | Moeve | gas | nearest Moeve of its type 7407 m |
| `79c1b84e-5372-41c0-8f8c-ed0ec94c5aa5` | Cepsa | Moeve | gas | nearest Moeve of its type 25799 m |
| `7a16f26a-1ed3-4b0e-b98f-2b952045e04a` | Cepsa | Moeve | gas | nearest Moeve of its type 2352 m |
| `7a69881e-a75b-439b-880b-925430b2c4ac` | Cepsa | Moeve | gas | nearest Moeve of its type 2577 m |
| `7b64697b-efd5-4078-8748-24b6992c54af` | Cepsa | Moeve | gas | nearest Moeve of its type 551 m |
| `7b77bbc5-a905-4355-b2f9-6fc4840cad4e` | Cepsa | Moeve | gas | nearest Moeve of its type 7295 m |
| `7d2d6e9b-5444-48ca-a056-5993d566bd66` | Cepsa | Moeve | gas | nearest Moeve of its type 11489 m |
| `802ad9b0-2c91-4848-a89e-1d6dd6137616` | Cepsa | Moeve | gas | nearest Moeve of its type 18576 m |
| `814daed1-fb9a-424f-91f5-347e4d2fc370` | Cepsa | Moeve | gas | nearest Moeve of its type 857 m |
| `8217f5ab-24c7-4af2-8eef-7eec186d639b` | Cepsa | Moeve | gas | nearest Moeve of its type 2839 m |
| `835f2687-ffe8-4b39-932e-02e7f9b8edb5` | Cepsa | Moeve | gas | nearest Moeve of its type 820 m |
| `8421d565-882a-4f57-b879-cc26826d9387` | Cepsa | Moeve | gas | nearest Moeve of its type 8809 m |
| `889bb00f-ebce-465e-b5f3-89c6b980dd74` | Cepsa | Moeve | gas | nearest Moeve of its type 1718 m |
| `88df1851-09d1-414c-ae28-5fd02bb63f37` | Cepsa | Moeve | gas | nearest Moeve of its type 3403 m |
| `8a6c926f-1de7-468f-b453-d5ec36a58dfd` | Cepsa | Moeve | gas | nearest Moeve of its type 1049 m |
| `8a8e16fe-2a43-4e3e-9a69-0f5443885106` | Cepsa | Moeve | gas | nearest Moeve of its type 54118 m |
| `8ae86ab8-0d2c-42d0-a975-d9f1754de518` | Cepsa | Moeve | gas | nearest Moeve of its type 3004 m |
| `8cbc4372-f601-4148-8a55-d25820a679ee` | Cepsa | Moeve | gas | nearest Moeve of its type 1088 m |
| `8d0aca2b-304c-4b3c-a645-f6cd6f956d14` | Cepsa | Moeve | gas | nearest Moeve of its type 25193 m |
| `8ee6b489-1f90-4025-bdb0-e21296984d3b` | Cepsa | Moeve | gas | nearest Moeve of its type 50102 m |
| `8f3b09b6-b213-484d-b151-1afb708f99fb` | Cepsa | Moeve | gas | nearest Moeve of its type 956 m |
| `91099a02-5d49-4776-8c4a-b961be1485cc` | Cepsa | Moeve | gas | nearest Moeve of its type 1110 m |
| `92313f04-4031-451a-b0fd-a6183c7f461b` | Cepsa | Moeve | gas | nearest Moeve of its type 9279 m |
| `92a54cd2-9db8-4958-90b3-52274ff02db8` | Cepsa | Moeve | gas | nearest Moeve of its type 496 m |
| `94955fa6-6176-438e-89e2-7186998af0ee` | Cepsa | Moeve | gas | nearest Moeve of its type 503 m |
| `97379535-f64c-4e3e-b9b6-7b26bc127844` | Cepsa | Moeve | gas | nearest Moeve of its type 6618 m |
| `983e5f4b-ca23-4118-9856-a0a20202eb60` | Cepsa | Moeve | gas | nearest Moeve of its type 56704 m |
| `9a0aa36a-20c1-487f-b39d-4db30fe41d67` | CEPSA | Moeve | gas | nearest Moeve of its type 5438 m |
| `9c4afb60-3ed0-48ed-8962-f79028aea6d0` | Cepsa | Moeve | gas | nearest Moeve of its type 693 m |
| `9daeed7b-e188-43ba-9a5a-7974c9b688af` | Cepsa | Moeve | gas | nearest Moeve of its type 5379 m |
| `9ed53418-8fb3-41f7-af4c-c8474e47cabe` | Cepsa | Moeve | gas | nearest Moeve of its type 31112 m |
| `9f231de2-09c8-4383-8e5b-bb1ee417112f` | Cepsa | Moeve | gas | nearest Moeve of its type 16917 m |
| `9f2bc32d-8c54-4d43-8f8c-3d451fbac075` | Cepsa | Moeve | gas | nearest Moeve of its type 7734 m |
| `a1749a19-1316-4ce2-ba94-b7eb5f0f4152` | Cepsa | Moeve | gas | nearest Moeve of its type 23178 m |
| `a3eb7270-e5c2-451e-9b77-0dbc234b9f09` | Cepsa | Moeve | gas | nearest Moeve of its type 5743 m |
| `a631d266-6929-4e3d-b6f3-be035d1d5b71` | Cepsa | Moeve | supermarket | no Moeve of its type within 300 m |
| `a71fb9f6-926b-4a5e-ac2e-16e01138efd2` | Cepsa | Moeve | gas | nearest Moeve of its type 1397 m |
| `a830d25b-a4d4-42c8-ad0b-278b31c79e68` | Cepsa | Moeve | gas | nearest Moeve of its type 10153 m |
| `a86df6bd-6c97-4687-9a15-63d1e10092fe` | Cepsa | Moeve | gas | nearest Moeve of its type 1682 m |
| `aa2ca227-d34d-4e1d-9774-d6dc33a3493e` | Cepsa | Moeve | gas | nearest Moeve of its type 8499 m |
| `aadc08d2-0830-41d7-bb4b-0cf4712ff96c` | Cepsa | Moeve | gas | nearest Moeve of its type 27442 m |
| `abed6849-5966-470f-8916-788a94b60eb6` | Cepsa | Moeve | gas | nearest Moeve of its type 377 m |
| `ac0a28d2-05cd-4994-8389-4a09ec469b23` | Cepsa | Moeve | gas | nearest Moeve of its type 3136 m |
| `acc12c37-9d6e-4668-a156-5cfbebdc9b3c` | Cepsa | Moeve | gas | nearest Moeve of its type 12686 m |
| `aefc1420-c7b8-4827-b114-ec91c2206e1e` | Cepsa | Moeve | gas | nearest Moeve of its type 1155 m |
| `b08bb041-44ac-4b70-bab5-adea8f7a6ebf` | Cepsa | Moeve | gas | nearest Moeve of its type 989 m |
| `b266e9ad-e489-4534-ad3c-675fb2f5baba` | Cepsa | Moeve | gas | nearest Moeve of its type 2267 m |
| `b53e8bdc-69f1-4142-be34-eb330e613a27` | Cepsa | Moeve | gas | nearest Moeve of its type 17830 m |
| `b7ab61ff-e900-4335-bb33-f4e0f838325a` | Cepsa | Moeve | gas | nearest Moeve of its type 1664 m |
| `b89afe4a-0638-4fc1-a45a-362bc77d456f` | Cepsa | Moeve | gas | nearest Moeve of its type 12097 m |
| `b99fc1e6-d293-4bb7-91c5-55ff1328099d` | Cepsa | Moeve | gas | nearest Moeve of its type 19072 m |
| `bb14f182-ee78-4aa3-9898-a22b47072a5a` | Cepsa | Moeve | gas | nearest Moeve of its type 1817 m |
| `bba50bfd-fdc0-44f5-90c6-8ec9ace74ebc` | Cepsa | Moeve | gas | nearest Moeve of its type 4722 m |
| `bc1a7c9c-5b3d-4c7b-9b89-b0d7baaec833` | Cepsa | Moeve | gas | nearest Moeve of its type 5012 m |
| `c1d53542-d833-489d-8d26-2f4c15624552` | Cepsa | Moeve | gas | nearest Moeve of its type 8930 m |
| `c205a376-70c3-4d3b-a0d4-761673b6a6a9` | Cepsa | Moeve | gas | nearest Moeve of its type 515 m |
| `c31d7cd0-f374-4dd0-8785-10fb6534878b` | Cepsa | Moeve | gas | nearest Moeve of its type 1247 m |
| `c3b6d7f3-a114-4c93-9ea1-ef3d0ee18277` | Cepsa | Moeve | gas | nearest Moeve of its type 2752 m |
| `c42d29e7-06cb-4003-aa06-bb7ca2018ab5` | Cepsa | Moeve | gas | nearest Moeve of its type 651 m |
| `c6e79a4a-4430-4db1-8e98-4a90e871d0ec` | Cepsa | Moeve | gas | nearest Moeve of its type 2294 m |
| `c95e76a9-ae83-4cfe-9b51-57d2d681e982` | Cepsa | Moeve | gas | nearest Moeve of its type 8278 m |
| `cbef8dc3-ccf7-4d7b-87f9-61e6c61bb8d4` | Cepsa | Moeve | gas | nearest Moeve of its type 2403 m |
| `d05aaede-6580-43c8-bfd6-8a8e50090bb2` | Cepsa | Moeve | gas | nearest Moeve of its type 1010 m |
| `d130b5e2-7ad8-4964-b6ea-297cdd082a43` | Cepsa | Moeve | gas | nearest Moeve of its type 28809 m |
| `d1b5b315-0163-4417-bfb2-21f4666c509d` | Cepsa | Moeve | gas | nearest Moeve of its type 4279 m |
| `d28fb972-ebc6-448d-9723-43083054ca39` | Cepsa | Moeve | gas | nearest Moeve of its type 4551 m |
| `d3bb0859-36fa-46f0-91fe-03e67b6cc93c` | Cepsa | Moeve | gas | nearest Moeve of its type 1703 m |
| `d41d6d32-6eb6-45b2-9b68-d17eb55c8226` | Cepsa | Moeve | gas | nearest Moeve of its type 4026 m |
| `d47607af-9112-42b1-b3db-c2769e5e4f52` | Cepsa | Moeve | gas | nearest Moeve of its type 1672 m |
| `d502cb8b-4d83-41b3-92f7-fc9353f743e5` | Cepsa | Moeve | gas | nearest Moeve of its type 1934 m |
| `d616d727-5700-4436-bf98-9cb6d1195b37` | Cepsa | Moeve | gas | nearest Moeve of its type 15384 m |
| `d76061f1-2887-474a-b0c4-f1f26c8343ee` | Cepsa | Moeve | gas | nearest Moeve of its type 4333 m |
| `d873a6ff-a80a-4b74-9082-8dcac2ce49b8` | Cepsa | Moeve | gas | nearest Moeve of its type 2094 m |
| `d92be9a5-30ed-46d1-a2bc-dc5fec82af4e` | Cepsa | Moeve | gas | nearest Moeve of its type 962 m |
| `da7ffc0b-5fb1-4dc5-ae09-12a142901e89` | Cepsa | Moeve | gas | nearest Moeve of its type 1450 m |
| `dafad7aa-fed0-4c7e-9b84-298b808995e9` | Cepsa | Moeve | gas | nearest Moeve of its type 9139 m |
| `dc128732-b85e-4227-bec2-42ab7d00bd34` | Cepsa | Moeve | gas | nearest Moeve of its type 681 m |
| `dca8e9fa-716c-4a13-9fbc-446eb7daae8f` | Cepsa | Moeve | gas | nearest Moeve of its type 787 m |
| `e1f251cc-93df-45ed-bea4-933fa8aed9b9` | Cepsa | Moeve | gas | nearest Moeve of its type 478 m |
| `e2abb959-2d93-4854-b9e4-bab2f67c9027` | Cepsa | Moeve | gas | nearest Moeve of its type 4230 m |
| `e3a41275-db31-4e6f-8c34-5bfc7e939258` | Cepsa | Moeve | gas | nearest Moeve of its type 14196 m |
| `e4c7f426-fd71-4c4d-9914-a01e6b769045` | Cepsa | Moeve | gas | nearest Moeve of its type 47057 m |
| `e8d88a8f-5973-4c7c-8934-cd95ac06a89d` | Cepsa | Moeve | gas | nearest Moeve of its type 1548 m |
| `e95b0fff-2626-4663-94f8-059e9ee3d63a` | Cepsa | Moeve | gas | nearest Moeve of its type 2585 m |
| `e970c147-9ce2-417b-bca5-1f2c39db0af6` | Cepsa | Moeve | gas | nearest Moeve of its type 13269 m |
| `e98053ff-f254-4916-8767-c18109e936d7` | Cepsa | Moeve | gas | nearest Moeve of its type 15469 m |
| `ea4df47e-fec9-413c-b2e6-ecfe6dd24df1` | Cepsa | Moeve | gas | nearest Moeve of its type 10265 m |
| `eb254619-fdb6-47ba-8aac-fb61f81d0881` | Cepsa | Moeve | gas | nearest Moeve of its type 2222 m |
| `ec0d7bc3-3000-407e-a9f0-faf3b8548a17` | Cepsa | Moeve | gas | nearest Moeve of its type 12188 m |
| `edd681f1-82e6-4032-a254-bb284ab9a1bd` | Cepsa | Moeve | gas | nearest Moeve of its type 431 m |
| `eef49ec7-14be-4fe6-9a66-9d43c2c03bd7` | Cepsa | Moeve | gas | nearest Moeve of its type 4019 m |
| `ef9a7539-9656-4027-9d5a-7322dc47c92d` | Cepsa | Moeve | gas | nearest Moeve of its type 2990 m |
| `efc6e0eb-8c19-44b9-a217-d3d492263c56` | Cepsa | Moeve | gas | nearest Moeve of its type 3763 m |
| `f19dc62b-1366-46a8-b49b-57f26801d6ff` | Cepsa | Moeve | gas | nearest Moeve of its type 6753 m |
| `f4fe343c-470b-4d7b-be51-5096b18bb2e9` | Cepsa | Moeve | gas | nearest Moeve of its type 28573 m |
| `f51fb004-3c97-47a3-9988-698d6ba20552` | Cepsa | Moeve | gas | nearest Moeve of its type 14493 m |
| `f5ae32dd-7eb8-4923-b476-2485b35a39c9` | Cepsa | Moeve | gas | nearest Moeve of its type 29224 m |
| `f879f846-f2e0-4708-a54d-c9251e55169b` | Cepsa | Moeve | gas | nearest Moeve of its type 3073 m |
| `f9307096-be59-4170-9088-357df77300ba` | Cepsa | Moeve | gas | nearest Moeve of its type 3062 m |
| `f93f1136-66a3-429a-a35e-55cbdc832364` | Cepsa | Moeve | gas | nearest Moeve of its type 16155 m |
| `f9d06232-c8b2-4527-8ec0-cdc4f5d38a18` | Cepsa | Moeve | gas | nearest Moeve of its type 832 m |
| `fb25580c-b024-4f30-8bd9-7f19ad8095e8` | Cepsa | Moeve | gas | nearest Moeve of its type 6059 m |
| `fd8027c5-2937-4045-a905-5bd25074c9a2` | Cepsa | Moeve | gas | nearest Moeve of its type 15642 m |
| `fdcbdd09-d272-404c-a06c-5a5a04e08f1c` | Cepsa | Moeve | gas | nearest Moeve of its type 18374 m |
| `fde20174-8c1b-4def-a559-fc1734233f3c` | Cepsa | Moeve | gas | nearest Moeve of its type 7796 m |
| `fec4fec8-016d-4e90-8e38-585b1ab016a4` | Cepsa | Moeve | gas | nearest Moeve of its type 971 m |
| `ff3cdce3-b5aa-4124-811e-b258a65245ef` | Cepsa | Moeve | gas | nearest Moeve of its type 19287 m |
| `f0ea35bd-d33e-47f9-a99d-d11217efa13d` | Cepsa Colos | Moeve Colos | gas | nearest Moeve of its type 33446 m |
| `2102f87a-26d3-4c67-add6-b06944aa359d` | Cepsa Revinhade | Moeve Revinhade | gas | nearest Moeve of its type 5817 m |
| `9754eab2-3d86-41e2-89e6-5b06cd493b14` | Cepsa em Vila Real | Moeve em Vila Real | gas | nearest Moeve of its type 1731 m |
| `5ede312b-ee3e-4fd8-9286-e6a26051e6d8` | Cepsa, A2 Grândola | Moeve, A2 Grândola | gas | nearest Moeve of its type 33685 m |
| `4c0e98cd-bfbd-45be-b914-dad0701371ef` | Banco Espírito Santo | Novo Banco | bank | nearest Novo Banco of its type 5019 m |
| `b96a1faa-62b1-44d8-99e9-fd8ac1980c4d` | Banco Espírito Santo (BES) | Novo Banco | bank | nearest Novo Banco of its type 14773 m |
| `8c6772fd-29ed-44fa-8af5-b97867ad12c6` | BES Av Roma | Novo Banco Av Roma | bank | nearest Novo Banco of its type 1036 m |
| `3b84e9cd-7a87-478c-83c1-5894ab078d7d` | BES Glória | Novo Banco Glória | bank | nearest Novo Banco of its type 32824 m |
| `94b88d11-8ba8-47a8-97b1-c2fb1e032e03` | PA Cepsa Hosp S Joao | PA Moeve Hosp S Joao | gas | nearest Moeve of its type 2256 m |
| `23cc4399-3b85-4e0b-beea-7821e97a93cd` | Posto Abastecimento Cepsa Faria Guimaraes | Posto Abastecimento Moeve Faria Guimaraes | gas | nearest Moeve of its type 1092 m |
| `9f9eaf8f-bb51-4fed-8b57-a6b7b3451bed` | Posto De Abastecimento Cepsa Cabeça Santa | Posto De Abastecimento Moeve Cabeça Santa | gas | nearest Moeve of its type 7669 m |
| `bd1bac7f-21b4-42b7-ab97-a4e3324a5b77` | Posto de Abastecimiento Cepsa | Posto de Abastecimiento Moeve | gas | nearest Moeve of its type 6502 m |
| `58fb8770-082e-4d06-a373-c70db3dff1ba` | Posto de abastecimento Cepsa | Posto de abastecimento Moeve | gas | nearest Moeve of its type 9079 m |
| `fd41eec7-a071-4ef4-bc23-c734b986e06f` | Posto de abastecimento Cepsa | Posto de abastecimento Moeve | gas | nearest Moeve of its type 6924 m |
| `f623c6e0-7a8b-407f-851f-d3c05c56f768` | Posto de abastecimento Cepsa AGUDA | Posto de abastecimento Moeve AGUDA | gas | nearest Moeve of its type 370 m |
| `7cb7f281-0ee9-470c-abae-72cd3ce95987` | Posto de abastecimento Cepsa GERÊS | Posto de abastecimento Moeve GERÊS | gas | nearest Moeve of its type 15847 m |
| `064147ed-7aba-4f25-8dc9-752f00d796ee` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 12866 m |
| `065875d1-cb28-4778-8c2e-24322a84adb3` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 6900 m |
| `15db435b-d58e-4f2d-92dd-7d3eebdf8d45` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 53532 m |
| `179032c9-ea01-4df4-8b1c-a8bd78bee44e` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 3854 m |
| `274129de-292b-43c3-a501-edc2fea784cd` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 1660 m |
| `2e73e370-b61b-4a21-9803-4edb622a7d86` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 7096 m |
| `2feda980-7412-4029-9583-38703a67dcb1` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 3974 m |
| `322a816b-f1fc-4b35-93c3-7c1febd742b6` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 3253 m |
| `368c4ced-945d-4f01-a59d-7a9303c2450c` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 13458 m |
| `37ac3dbe-fd6f-4f21-afa0-50acf23e1f1b` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 56885 m |
| `4c7070a9-acab-4325-9729-4b3c989325cd` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 1870 m |
| `4d6cb2b3-9abe-464b-9b70-0590eb759cdf` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 7199 m |
| `618414cd-45e2-4aa2-bf04-7fc7fc532292` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 1716 m |
| `64fc195a-7884-48f9-8524-96cb960700a9` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 1774 m |
| `6b861b81-872d-4078-9090-aa2ac2570fe5` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | supermarket | no Moeve of its type within 300 m |
| `7b86ac4a-2830-46da-af81-fbe8891fffa9` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 12252 m |
| `7d574047-2811-4ae5-8b9a-94105a45b3dd` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 31308 m |
| `808a4717-1395-4da4-8ccb-75153b2ae4bb` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 7092 m |
| `821ef0c7-cbf4-49fc-a7a6-94046f147657` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 5127 m |
| `91e6daa2-e8e8-45af-8432-3c39639c6d9d` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 39836 m |
| `946f1c47-c550-4a11-82d3-0bac473187c4` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 760 m |
| `950ef4fc-4037-4357-8e25-a0e7ce9edbdc` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 11275 m |
| `9db55d00-330e-4fd0-941d-74965dda880f` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 2714 m |
| `9f5c3afa-2508-470f-87e5-7c0df51f3ef8` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 50549 m |
| `ad30dd33-83e9-4021-8066-ee9abfd979e8` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 2080 m |
| `af1fa89f-4641-48a2-8a3f-f8670bbcf67b` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 12959 m |
| `b5df6ec2-71fa-46f8-9fb3-317509ad30dc` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 6485 m |
| `b63ec97c-9b07-4926-811f-e6eaaec7f73c` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 15911 m |
| `c26fc8fb-f263-4d37-bcb8-01888f29de92` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 6115 m |
| `d0321ce1-329a-4837-92c8-18f7b8a2d50a` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 7083 m |
| `d0dc2c1f-c33c-42d9-b17b-eed101255644` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 1734 m |
| `d2d63119-2389-4e02-a2ac-26701cf844b3` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 17085 m |
| `e3eb922f-fb89-4569-8a7f-ab7d65d56c49` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 2860 m |
| `e52f837c-9de5-4cc0-b5a8-bd9620b6e3eb` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 10416 m |
| `e660c4b9-62fa-4500-9104-d934528a6175` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 4413 m |
| `e9f3c98f-5ece-4c0c-b5a0-51f8b9f77457` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 15988 m |
| `ed59e8e1-d2ed-41ff-a1db-e3ad7b988dbf` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 21214 m |
| `ef0f420d-77ae-4ee7-a9fe-edae552a3955` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 2815 m |
| `f3346667-70f8-48e5-ab61-c789e74fe2db` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 4028 m |
| `f4f58f1a-5ef0-4e41-937b-664763d8cc6d` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 16567 m |
| `f5c02b2f-675b-46c8-8c2f-093de02086af` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | store | no Moeve of its type within 300 m |
| `f62db20b-b7b8-4d27-b610-b0609c7bbdb1` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 10417 m |
| `f66a8aac-69b4-4eee-9eee-52b9b575999f` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 5950 m |
| `fa2b4d1e-05a7-4cb3-9d89-d94bed28a466` | Posto de abastecimiento Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 2981 m |
| `fd59c8a3-6eed-4623-b01a-cc3f0503ce0c` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 8726 m |
| `fe758ba5-2b8f-4054-bb13-a7044fb1061a` | Posto de abastecimiento Moeve, antiga Cepsa | Posto de abastecimiento Moeve | gas | nearest Moeve of its type 4635 m |
| `9d504796-7a5f-4d3f-ba59-2ef832402748` | Banif | Santander | bank | nearest Santander of its type 500 m |
| `31de4b34-2890-4500-b45c-62037c65c99e` | Banif em Moita | Santander em Moita | bank | nearest Santander of its type 819 m |
| `fa5235be-151c-41ea-9e04-1c2541258175` | Tertúlia Primaveril- restaurante bombas cepsa Penela | Tertúlia Primaveril- restaurante bombas Moeve Penela | restaurant | no Moeve of its type within 300 m |
| `0184ce21-7b75-4e06-9cdc-2cb894527e08` | Total Cepsa | Total Moeve | gas | nearest Moeve of its type 794 m |
| `16930c0b-c0f2-42e6-ba7f-96dfe905ddd7` | Wash.ME - São Romão Coronado - Cepsa | Wash.ME - São Romão Coronado - Moeve | laundry | nearest Moeve of its type 284499 m |
| `d90508a1-842f-414a-993e-48f000d712e0` | Wash.ME - Trofa - Cepsa De Trofa | Wash.ME - Trofa - Moeve De Trofa | laundry | nearest Moeve of its type 290805 m |
