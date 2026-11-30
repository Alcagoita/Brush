# KAN-511 — estate agencies in the registry

Read from production D1 on 2026-11-30. Written by `cloudflare/migrations/0114_kan511_real_estate_agency.sql`.

**Before:** no row anywhere was typed `real_estate_agency`.
**After:** 38 promoted candidates, 6 retyped served rows and 2 mall units.

## The rule

* The name qualifies when a chain leads it (RE/MAX, Century 21, `ERA` in capitals) or it says `imobiliária`, `mediação imobiliária` or `real estate agency`. The type replaces the Overture category, which is a guess for these rows.
* Left as they were: consultants, advisers and agents (people, not an office), and construction, investment, architecture, credit and insurance firms.
* A bare `real estate` in a name does not qualify: it mostly names one person.
* Our Overture import excludes `real_estate_service` (KAN-431), so most Portuguese agencies are not held at all. Importing them is a separate decision.
* No confidence floor, as in earlier name promotions. Rows under 0.5 are marked.

## Places

| overture_id | Name | Overture category | Confidence | Brand | Change |
|---|---|---|---|---|---|
| `bf02cd0b-cb21-4a0c-8495-abe67ce99505` | Remax Place Original | shopping | 0.95 | RE/MAX | promoted |
| `c1b4bf8a-4682-451a-8c88-d9ca6d42c898` | Best Place Mediação Imobiliária | — | 0.58 | — | promoted |
| `f30d8fab-4c23-4281-b1db-bc4a4e00a951` | Casain Mediação Imobiliária | appraisal_services | 0.43 (low) | — | promoted |
| `e471d4ee-5584-410c-9868-e7d6a808a5e5` | More Space Mediação Imobiliária | appraisal_services | 0.30 (low) | — | promoted |
| `0ab53e98-35cb-4a4a-8d92-2771133b5f0e` | ERA Expo Sul | mediator | 0.95 | ERA | promoted |
| `812b271c-9856-4fc7-9b5c-cef09379916e` | Dream Maker Imobiliária | — | 0.37 (low) | — | promoted |
| `8224113f-49ed-4d15-9b88-096cca606dba` | Linha Funcional - Mediação Imobiliária | housing_authorities | 0.35 (low) | — | promoted |
| `392ffdb8-a7d2-485f-a1b1-4447ceb8aa0f` | MS Mediação Imobiliária | appraisal_services | 0.30 (low) | — | promoted |
| `66d6338c-9f39-43d1-a5b1-8e34e006d8be` | ERA TERCEIRA | — | 0.97 | ERA | promoted |
| `f4b1c8a5-01b9-4805-bc1e-92985094513d` | Remax Golden Line | appraisal_services | 0.95 | RE/MAX | promoted |
| `df136e2b-7b1c-4e92-abbc-27496f6dd01d` | Svhouse MediaÇÃO ImobiliÁRia Unipessoal Lda Ami 22361 | — | 0.54 | — | promoted |
| `2defabe4-2e30-4896-8b28-07ba539ae081` | Like House, Imobiliaria, Lda | — | 0.31 (low) | — | promoted |
| `4729e54b-8c34-4d35-906b-f5279fb2e109` | Century21 Munduskasa | parking | 0.41 (low) | Century 21 | promoted |
| `63187386-8c98-475b-8934-c8ca49068ff8` | Imobiliária Passarinho | appraisal_services | 0.92 | — | promoted |
| `b8916f4e-4c77-4ce4-bd65-783b270dbef2` | Remax Azeitão Cristina Cardoso | appraisal_services | 0.82 | RE/MAX | promoted |
| `8e06f54e-4aca-4f8e-8a88-821db98a4629` | ERA Baixa da Banheira | — | 0.88 | ERA | promoted |
| `8bd2aa4e-88a6-42ed-8de1-fd46ce1f70cf` | Spacio Real Estate Agency | appraisal_services | 0.76 | — | promoted |
| `3aa0d950-af73-40b3-8b60-0502d380f90c` | Imonusi Unip Lda -Mediação Imobiliária e Agência de documentação | education | 0.58 | — | retyped |
| `4abc52c9-c9a3-410d-a223-6a1fa85e88ad` | Munira Oliveira Imobiliária | service_apartments | 0.74 | — | promoted |
| `57cdb8ec-35f0-4dd4-a9c8-f2d3d958af82` | Imoreg Mediação Imobiliária | — | 0.89 | — | promoted |
| `3f575778-b600-4acd-b431-718b279184ed` | Kidália Mediação Imobiliária, Unipessoal, Lda. | — | 0.56 | — | promoted |
| `1bfad54a-d882-44ab-8f7e-b4280576dd5c` | Remax | convenience_store | 0.75 | RE/MAX | retyped |
| `06dcc2b9-c9bb-4629-88ee-e0bffe8a83a0` | Útil Casa Imobiliária | real_estate_investment | 0.82 | — | promoted |
| `b3599059-9f1d-42fb-9b5d-75eefbb6a0e8` | FBI Imobiliária | real_estate_investment | 0.60 | — | promoted |
| `510744b4-081d-4b82-b270-ed9c8cbc4611` | Catarino Imobiliária | home_improvement_store | 0.27 (low) | — | retyped |
| `cb0ccc7e-0b2a-4914-8c18-e4db63774648` | Ccasa Imobiliária Covilhã | real_estate_investment | 0.56 | — | promoted |
| `892dbfb1-72fe-43c7-9e1c-219f090ae802` | Remax White III Cantanhede- António Neto | appraisal_services | 0.80 | RE/MAX | promoted |
| `a4ab3873-4461-443d-9cd1-08484cfbc654` | Medicértima Imobiliária | legal_services | 0.82 | — | promoted |
| `f758e099-1028-4369-9fbc-b0e89993c870` | Cidades Lusas - Mediação Imobiliária | — | 0.31 (low) | — | promoted |
| `60984e06-6701-463a-a9d3-192c12e78471` | IMOFACIL Sociedade Imobiliaria | appraisal_services | 0.79 | — | promoted |
| `d57ced04-3779-4f30-ae77-bb53b196386c` | Imobiliaria Sas | appraisal_services | 0.69 | — | promoted |
| `3cf85462-6c93-42aa-bc64-cfce759b192b` | REMAX Collection Vantagem Oporto | appraisal_services | 0.96 | RE/MAX | promoted |
| `e11c2e3d-eb02-470e-89d0-53a13ad255f6` | RIGOR imobiliária Matosinhos | furniture_store | 0.63 | — | retyped |
| `2ebe155a-71ed-4199-9cac-3d7530224f0c` | Invicta Stone – Agencia Imobiliaria | taxi_service | 0.85 | — | promoted |
| `a2765361-f421-475b-bce6-121669fe1268` | Tabamanos Imobiliária | tobacco_shop | 0.87 | — | retyped |
| `aed0cb5f-701a-49d3-8a48-7f7be0090390` | Imobiliária Porto ATJF Mediacao Imobiliaria | architect | 0.85 | — | promoted |
| `aa8fe160-4fbe-4104-adad-36648583aedc` | Pulso Imobiliária | real_estate_investment | 0.55 | — | promoted |
| `d37d61c4-81ba-43c7-b2b2-63ed7ef1b208` | ERA Imobiliaria-Pacos de Ferreira | appraisal_services | 0.80 | ERA | promoted |
| `0bc35f53-7e20-4ab5-a60a-62508bddbd91` | Carlos-Costa-AS.imobiliaria | casino | 0.17 (low) | — | retyped |
| `e94faaf6-0009-43bc-b004-6de68d45a8dc` | ADÉLIA CALAIS - MEDIAÇÃO IMOBILIÁRIA, UNIPESSOAL, LDA | mediator | 0.85 | — | promoted |
| `c0450572-6304-4b16-831b-17016af96c97` | Sara Ferreira Mediação Imobiliária | appraisal_services | 0.32 (low) | — | promoted |
| `7fbe7ba7-983a-4ac9-bbfb-032bde87488f` | ERA Vila Verde | — | 0.87 | ERA | promoted |
| `817472ca-78da-4512-bf21-282b04da31b4` | IFMF - Imobiliária Macedo | — | 0.60 | — | promoted |
| `ec6dcb66-01ca-4d2d-8975-b665961b7ef8` | Domus Imobiliária Vila Real | — | 0.66 | — | promoted |
| `mall:algarveshopping:century-21` | CENTURY 21 | operator list | — | Century 21 | curated, Piso 0 |
| `mall:strada:remax-place` | Remax Place | operator list | — | RE/MAX | curated, Piso 2 |
