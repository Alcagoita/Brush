# KAN-478 — van-hire desks typed car_rental

Owner, 2026-10-04: the car-rental rows named after a store are the van-hire desks the store runs so customers can take purchases home. Not an errand; the store is what we serve.

Read from production 2026-11-29. Written by `cloudflare/migrations/0108_kan478_van_desks.sql`.

| | Rows |
|---|---|
| Desks found (AllThePlaces, `car_rental_agency`, named after the host) | 40 |
| Store already served — desk hidden | 39 |
| Store not held — desk hidden, store added | 1 |
| `AKI Rent a Car` (Meta, a real Madeira rental) | untouched |
| Other `car_rental` rows | 613, untouched |

## Why this differs from the ticket

The ticket (2026-10-04) counted 42 desks: 6 duplicates, 36 our only record of the store. Since then the store rows were imported in their own right — 67 Leroy Merlin, 40 AKI, 20 IKEA, 4 Brico Depôt are served as stores today — so almost every desk now duplicates a store we hold. A 300 m test undercounts that, because many desks sit far from their store: the Guarda desk is 100 km away, the Loulé one 209 km, Maia's is in the Algarve. The match is by chain and the town the desk names, with AKI matched to the Leroy Merlin that replaced it (KAN-479). Nothing is lost: hiding a desk never hides its store.

## How each desk was decided

| overture_id | Desk | Position | Decision |
|---|---|---|---|
| `b622e281-5841-4654-b21a-2bac7eb4ab3e` | Alfragide - Leroy Merlin | 38.72740, -9.22005 | store held: Leroy Merlin (425 m) |
| `5bf0585d-a290-45dd-87c3-4a2d8091f6bf` | Alverca - Leroy Merlin | 38.89308, -9.04003 | store held: Leroy Merlin Alverca (910 m) |
| `fee8b8ac-a802-4b54-bad8-5605165a5ff5` | Amadora - Leroy Merlin | 38.77496, -9.21855 | store held: Leroy Merlin (622 m) |
| `05825d64-d753-457f-a895-efabdd7df3e2` | Barcelos, Leroy Merlin | 41.53420, -8.62462 | store held: Leroy Merlin Barcelos Compact (425 m) |
| `345a1216-f04f-4e77-93fe-f26aba072490` | Barreiro - ALLMAT - Coina | 38.65593, -9.06244 | store not held; added below from allmat.pt |
| `86b7229e-52ba-4621-b73b-ca2cf7206943` | Barreiro - Leroy Merlin Barreiro | 38.64216, -9.05874 | store held: Leroy Merlin Barreiro Compact (6804 m) |
| `5fed8c9d-f510-4eaa-8629-ba4dcd4c3655` | Braga - Leroy Merlin | 41.55254, -8.40698 | store held: Leroy Merlin Braga (962 m) |
| `964bd355-deca-45cb-8327-8d3b6032087a` | Caldas da Rainha, AKI | 39.41003, -9.14267 | store held: AKI (540 m) |
| `c5f01800-d451-4445-a80c-538e3ea77d46` | Cascais, Alcabideche - Leroy Merlin Cascais | 38.75430, -9.38902 | store held: Aki, Cascais (2161 m) |
| `8eabd835-db13-400d-9d32-55172033880a` | Coimbra - Leroy Merlin | 40.01082, -8.35741 | store held: Leroy Merlin, Rua Luís A. Duarte Santos, Coimbra (desk position 20 km off) |
| `1a3e6537-a474-4f66-83f8-05f531b197b4` | Evora, Quinta do Alcaide - Leroy Merlin Evora | 38.56039, -7.89262 | store held: Leroy Merlin Évora (189 m) |
| `e19eaeec-2eb8-4942-be7e-8ca0469c5527` | Figueira da Foz, AKI | 40.16063, -8.84913 | store held: Leroy Merlin Figueira da Foz Essencial (73 m) |
| `e078da6b-9b9e-438d-9857-bf190945dcfc` | Gondomar - Leroy Merlin | 41.18082, -8.57885 | store held: Leroy Merlin Construção - Gondomar (4242 m) |
| `79f4172e-822c-4514-95b9-c21ea6c196f3` | Guarda, Viceg - Leroy Merlin Guarda | 41.21885, -8.01226 | store held: Leroy Merlin Guarda Compact (99774 m) |
| `30782686-25ef-4a3b-8f84-566696309214` | Guimaraes - Intermarche de Urgeses | 41.44057, -8.30026 | store held: Intermarché Guimarães - Rua Pinheiro Manso (1735 m) |
| `bacc2951-adad-4133-9319-41d1cd7b3bdf` | Guimaraes - Leroy Merlin | 41.44535, -8.27112 | store held: Leroy Merlin Guimarães Compact (5264 m) |
| `ff47cbcd-bf32-435a-8279-47621c8655e8` | Lisbon, Leroy Merlin Alta de Lisboa | 38.78592, -9.14840 | store held: Leroy Merlin Alta de Lisboa (179 m) |
| `2ce8e9b9-1bbc-4477-8dfc-da025fd6ec74` | Lisbon, Leroy Merlin Telheiras | 38.76421, -9.17876 | store held: LEROY MERLIN Projetos - Telheiras (430 m) |
| `e203830f-4be9-4a75-a1bf-58e8da9f95fb` | Loule - Ikea | 37.10075, -8.00015 | store held: IKEA Loulé - Loja Móveis e Decoração (541 m) |
| `a22dc23e-7b39-4925-9b1f-391bc6a95a33` | Loule - Leroy Merlin | 38.70592, -9.23901 | store held: Leroy Merlin Construção - Loulé (208940 m) |
| `d6f08529-b507-4357-b6f4-f24a2fbc71eb` | Loures - Bricot Depot | 38.83255, -9.19689 | store held: Brico Depôt Loures (2411 m) |
| `2a328214-6146-4659-a7c9-56eb679b2758` | Loures - IKEA | 38.81572, -9.15364 | store held: IKEA (509 m) |
| `65017db8-76d7-40e8-a0d1-56b508c4aee7` | Loures - Leroy Merlin Loures | 38.81664, -9.19118 | store held: AKI (1293 m) |
| `a3a23768-05d4-4845-9bf8-88ad3160bfe6` | Madeira, Funchal, AKI | 32.65655, -16.94697 | store held: Leroy Merlin Construção - Funchal (1276 m) |
| `b120aff0-9a50-4a5d-bef2-3b8993814376` | Maia - Leroy Merlin | 37.09877, -8.27038 | store held: Leroy Merlin, R. de Domingos Oliveira, Maia (desk position is in the Algarve) |
| `41cac320-8a3c-483d-bc43-4003169f9f37` | Matosinhos, Leca Palmeira Sta Cruz do Bispo - Leroy Merlin | 41.21012, -8.68395 | store held: Leroy Merlin Matosinhos (243 m) |
| `72881db5-c355-4d8f-a134-ce3bfac85272` | Oeiras,Casal do Brejo - Leroy Merlin Oeiras | 38.70455, -9.30562 | store held: Leroy Merlin Oeiras Compact (111 m) |
| `9d9a54cf-7f62-4a85-addb-d1d79048bd48` | Oporto, AKI | 41.17419, -8.67220 | store held: AKI (1424 m) |
| `28fc12a3-0394-4157-8c6d-4ea7c4e35ba9` | Penafiel, AKI | 41.19435, -8.30048 | store held: Leroy Merlin Penafiel (404 m) |
| `e5850f62-8513-4a0c-b22b-f10e44e381e1` | Portimao, AKI | 37.14699, -8.54990 | store held: Leroy Merlin Portimão (78 m) |
| `d373875c-705b-4424-8f0c-f88e5a4a44b1` | Rio de Mouro - Bricot Depot | 38.77783, -9.33714 | store held: Brico Depôt Sintra (339 m) |
| `2948b3e0-b958-4525-a2db-eebf9f79f83b` | Santarem Quinta das Cegonhas, Leroy Merlin | 39.23147, -8.68616 | store held: Leroy Merlin Construção - Santarém (583 m) |
| `c59bc4e3-2c69-4231-87bc-37e6b6021dc4` | Setubal, AKI | 38.52484, -8.90582 | store held: Leroy Merlin Construção - Setúbal (29 m) |
| `dd88b233-11b6-408f-872c-73ead3ddd7ab` | Sintra - Leroy Merlin | 38.84345, -9.33874 | store held: Leroy Merlin, Estrada Nacional, Sintra (the one Sintra store, owner 2026-11-29) |
| `90a1faf4-141f-4c50-acc3-05e4da447302` | Sintra, Sao Pedro de Penaferim - Leroy Merlin Sintra Construcao | 38.79567, -9.38822 | store held: Leroy Merlin, Estrada Nacional, Sintra (the one Sintra store, owner 2026-11-29) |
| `c44c2926-a581-4bad-a49a-afd54acf58eb` | Torres Vedras - Leroy Merlin | 39.56548, -8.46606 | store held: Leroy Merlin Torres Vedras Compact (85327 m) |
| `ad7693af-3c76-40d9-8391-d27090312bcc` | Viana do Castelo, Darque - Leroy Merlin Viana do Castelo | 41.73594, -8.66840 | store held: LEROY MERLIN Construção - Viana do Castelo (10973 m) |
| `0a148f15-065c-4fb8-b316-8839d4421a6f` | Vila Nova de Gaia - Bricot Depot Gaia | 41.12660, -8.63721 | store held: Brico Depôt Gaia (265 m) |
| `c8183a9d-31fa-470f-b7a1-fd628e709448` | Vila Nova de Gaia - Leroy Merlin | 41.12190, -8.62441 | store held: Leroy Merlin (96 m) |
| `92594c98-deb6-4b3c-be33-ff0ce138be24` | Viseu - Leroy Merlin Viseu | 40.66579, -7.91337 | store held: Leroy Merlin Viseu Compact (1071 m) |

## Stores not held

* **ALLMAT Coina** — added as `manual:allmat-coina`, `store` + `hardware`, at the position on the operator's contacts page (https://allmat.pt/contactos/), GPS N 38º 35.365' W 9º 02.733'.
* **Leroy Merlin Coimbra, Maia and Sintra** looked unheld at first: their desks were far off and the held stores carry a bare "Leroy Merlin" name with no town. They are held — Coimbra at Rua Luís A. Duarte Santos, Maia at R. de Domingos Oliveira, Sintra 38 m from the position the owner gave for Sintra's one store (38.77855, −9.35360). Both Sintra desks are that store.

## So it does not come back

`promote_overture_candidates.is_van_desk`: a `car_rental_agency` row named after a host chain (Leroy Merlin, AKI, IKEA, Brico Depôt, ALLMAT, Intermarché, Bricomarché, MaxMat, Conforama) is rejected, unless the name carries a rental word (`AKI Rent a Car`). Run over all 653 `car_rental` rows in production, it rejects exactly the 40 desks.

## Not in scope

* The 613 other `car_rental` rows, including address-named ones (`Oporto - Rua de Santa Catarina 899`).
* Retired AKI and Jumbo store rows — KAN-479.
