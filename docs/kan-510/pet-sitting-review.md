# KAN-510 — pet sitting in the registry

Read from production D1 on 2026-11-30. Written by `cloudflare/migrations/0113_kan510_pet_sitting.sql`, applied to production 2026-11-30.

**Before:** no row anywhere was typed `pet_sitting`.
**After:** 43 promoted candidates, 6 served rows with a second type, and Woofland.

## The rule

* A name that says a daycare or hotel for pets adds `pet_sitting` (`creche canina`, `hotel canino`, `pet hotel`, `dog resort`, `hotel para cães` and the other terms in `NAME_TYPE_KEYWORDS`).
* The category decides nothing: `pet_boarding` holds Santander, Mercure and a snack bar.
* Left pending: home-visit sitters and dog walkers (not a place to take a dog to), municipal kennels, breeders, and places whose name does not say it (Dogtel, Le Petz, the various `Quinta …`).
* No confidence floor, as in earlier name promotions. Rows under 0.5 are marked below.

## Places

| overture_id | Name | Overture category | Confidence | Types | Change |
|---|---|---|---|---|---|
| `36e872e7-0d64-47a6-9666-e950daa17485` | TAILS Super Pets Creche canina | pet_boarding | 0.82 | pet_sitting | promoted |
| `a1b4125b-46ba-4d0c-ad56-ab8e8808de14` | Pet Hotel do Jardim Zoológico | pet_services | 0.92 | pet_sitting | promoted |
| `79ed44a1-4d1f-496f-b819-b8eb0945ee6f` | Dog Day Care | pet_boarding | 0.67 | pet_sitting | promoted |
| `79974a3c-893e-418d-8877-0d3f3ced5e62` | Chatuska Pet Hotel | pet_services | 0.94 | pet_sitting | promoted |
| `af7f0cde-fcd1-4c9e-889c-676abf113072` | Day Care da Linha/Creche Canina | pet_services | 0.58 | pet_sitting | promoted |
| `70324514-bc37-4450-9d81-9014f33515be` | Dog Zone - Creche Canina | pet_boarding | 0.86 | pet_sitting | promoted |
| `46b8539d-4458-4eb9-8ade-64a7184035b2` | Hotel Canino Fortes do Tejo | pet_services | 0.93 | pet_sitting | promoted |
| `6dea2fa8-a4f8-46f9-b726-963efec5c01f` | Hotel para cães e gatos da Quinta Andorinha - Setúbal | pet_services | 0.83 | pet_sitting | promoted |
| `d7ca3963-f463-4493-964d-3e1f5afb4382` | Castanheiro Cat Lodges - Hotel para Gatos | pet_services | 0.92 | pet_sitting | promoted |
| `39c8b8e1-2205-49c4-a895-82a55b014ccb` | Herdade Bonanza Dog Resort | farm | 0.99 | pet_sitting | promoted |
| `eee472a0-62d8-4fcf-837c-3b517caabcc8` | Pet Hotel Do Algarve | veterinarian | 0.97 | veterinary_care, pet_sitting | second type |
| `6dc1347d-a8d4-466f-a813-e1f5570ba4f5` | Merrylegs PET HOTEL | pet_services | 0.96 | pet_sitting | promoted |
| `8a30d136-6907-4b4f-8add-929a42350923` | Hotel Canino Monte Da Benviuda | veterinarian | 0.91 | veterinary_care, pet_sitting | second type |
| `0c42eab5-6cce-4153-81c0-6e9bf3f0727b` | Pethotel Vet+ | pet_services | 0.66 | pet_sitting | promoted |
| `61e5905f-ee43-44ca-bdf3-839067b12f2b` | Purrfection Plaza Cat Hotel | pet_services | 0.94 | pet_sitting | promoted |
| `4a6b2043-95bb-4444-9cd4-9dde360e4fd9` | Hotel Aldeia dos cães | pet_services | 0.74 | pet_sitting | promoted |
| `b55bf1d4-b266-4ddf-a8c0-6bc20770915f` | Dog's care Hotel | pet_services | 0.83 | pet_sitting | promoted |
| `8cd7c4f9-d57c-48f9-9feb-480be8642852` | WestCoast Dog Hotel | pet_services | 0.49 (low) | pet_sitting | promoted |
| `0acb4600-4495-4a5b-bc75-cf5ac9a0ac2a` | Elite K9 - Dog Hotel e Centro de Treino | pet_services | 0.66 | pet_sitting | promoted |
| `b89998a1-e77b-4af5-9f9d-f975cab358fa` | Nutricatdog - Hotel Canino e Felino | resort | 0.58 | pet_sitting | promoted |
| `1eebe338-92c0-44d8-9eaf-877d689f45cd` | Hotel Canino Cantinho Dos Nossos Bichinhos | veterinarian | 0.49 (low) | veterinary_care, pet_sitting | second type |
| `8161f56f-0319-43a2-b51b-bb0c03bb8ba5` | Talisma Dog Hotel | pet_services | 0.93 | pet_sitting | promoted |
| `b7bf7fdb-8b6c-400d-82a7-f442e29e5e95` | Creche - Escola e Hotel para Cães | dog_park | 0.53 | park, pet_sitting | second type |
| `d8dca377-d26e-4956-a255-91cff5374310` | Hotel Canino da Quinta de Santa Maria | veterinarian | 0.93 | veterinary_care, pet_sitting | second type |
| `aaa00b30-7fa1-4a3e-8872-7c88e531f04c` | Caniroa Hotel para Cães e Treino de Cães - Lisboa, Oeiras, Cartaxo, Santarém | pet_services | 0.99 | pet_sitting | promoted |
| `2d5c7b5e-be38-45eb-b0db-e579a5d5a6fe` | EstelaPet Hotel Canino and Others | pet_services | 0.38 (low) | pet_sitting | promoted |
| `f0d770a0-94b8-4ad3-82de-52e2ba5ba6b0` | Miss Debbie Dog Hotel | pet_services | 0.87 | pet_sitting | promoted |
| `f16305e7-6db1-49f5-82c2-4aff7e96b830` | Ãutel - Hotel canino | pet_sitting | 0.22 (low) | pet_sitting | promoted |
| `d978569c-4a2c-4086-8db8-5682737c00eb` | Hotel Canino "Nobel Cannis" - Golegã | pet_services | 0.94 | pet_sitting | promoted |
| `9780ca68-1748-464e-ad32-f0ffa6a6654f` | Pet Hotel Forte d' Elvas | pet_services | 0.74 | pet_sitting | promoted |
| `16c402fc-031c-4b07-a847-d304ebf38cce` | Dog Hotel Elvas | pet_services | 0.74 | pet_sitting | promoted |
| `ddb65e58-a562-41c0-a330-352dd926a5c3` | Zuma Resort Canino e Casa do Tico | pet_services | 0.94 | pet_sitting | promoted |
| `994d50e0-4c2a-4dec-b8ff-946860dc4297` | Hotel Canino e Felino Vale de Besteiros | pet_services | 1.00 | pet_sitting | promoted |
| `0698ff14-9ca8-4c87-8ab1-02f6fd9ed08c` | Cães da Praia - Pet Grooming & Creche Canina | pet_groomer | 0.41 (low) | pet_sitting | promoted |
| `adc96f9b-ebfe-4838-81e8-77dde220b946` | VillaDog - Hotel Canino | pet_services | 0.89 | pet_sitting | promoted |
| `b885124b-3903-45f6-98be-5d3ebbc99a71` | C’ PET CARE / Creche Canina, Grooming & Treino no Porto Matosinhos | pet_boarding | 0.78 | pet_sitting | promoted |
| `f59fa637-40b6-4e49-9147-5b590545b8e0` | Hotel canino Oolum´s Newfoundlands | pet_services | 0.16 (low) | pet_sitting | promoted |
| `7b46a737-3e65-4008-8a7d-6144101423aa` | Pet Hotel Zala e Companhia | pet_services | 0.55 | pet_sitting | promoted |
| `e9cbb7d0-2c45-4218-a54f-c908444d441e` | Pet Hotel Gaia | pet_services | 1.00 | pet_sitting | promoted |
| `917f260c-891f-4fbb-b347-2c0ac750d11d` | Pet Hotel Gondomar - Quinta Diamante | pet_services | 0.99 | pet_sitting | promoted |
| `ef32bc72-0c7b-47b1-a1b6-2b2bc3046826` | Hotel Canino CasaMalana | pet_services | 0.75 | pet_sitting | promoted |
| `c90ac7d3-deca-442f-bf1a-3d8dc37cc5f1` | Mimais Pet-Hotel | pet_services | 0.57 | pet_sitting | promoted |
| `11a80796-6725-472c-a8f1-b066aa43a475` | Marta Cosme Grooming e Hotel para Animais | pet_services | 0.66 | pet_sitting | promoted |
| `24a17222-21ee-4290-903d-14932db67c6e` | Quinta do Plátano - Hotel e Creche Canina | — | 0.90 | pet_sitting | promoted |
| `59bfe494-7896-4276-998a-2f6fd292e27f` | Ativa Pet - Creche Canina | veterinarian | 0.96 | veterinary_care, pet_sitting | second type |
| `02eca5e0-235d-44c3-946c-20ffc7af1d30` | Hotel Animais Quinta Mosteiro | pet_services | 0.71 | pet_sitting | promoted |
| `aae71383-135e-4761-8cca-70be5cc54044` | Creche Canina - PET CARE | pet_sitting | 0.83 | pet_sitting | promoted |
| `395fae6a-0dd0-4d92-b1df-727ef92ecf0a` | Hotel Canino Dacasa de Pepetaal | pet_services | 0.72 | pet_sitting | promoted |
| `d4de2fea-3700-44d7-be6b-143d344369d7` | Hotel do Meu Gato | pet_services | 0.80 | pet_sitting | promoted |
| `mall:mar_shopping_algarve:woofland` | Woofland | operator list, MAR Shopping Algarve | — | pet_sitting | curated, Piso 0 |
