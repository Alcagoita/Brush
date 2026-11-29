# KAN-479 — retired brands: Jumbo → Auchan, AKI → Leroy Merlin

Owner, 2026-10-05: Jumbo is now Auchan; AKI is now Leroy Merlin. Owner, 2026-11-29: Box Jumbo no longer exists. Read from production 2026-11-29; written by `cloudflare/migrations/0109_kan479_retired_brands.sql`.

| | Rows |
|---|---|
| Same store held twice (successor beside it) — hidden | 29 |
| Our only record of the store — kept, shown under its current brand | 17 |
| Shares the word only — untouched | 29 |

Beside means a successor of the same kind within 150 m (300 m for fuel stations, whose rows sit on the forecourt). Nothing is deleted.

## Brand, not just name

The AKI rows already carried brand `Leroy Merlin` (AKI is its alias since KAN-368), so a Leroy Merlin task reached them; only the name was stale. Jumbo rows carried no brand. `Jumbo` is now an alias of `Auchan` for supermarkets and fuel in `brandDictionary.json`, so new imports and the app read it the same way, and the kept Jumbo rows get brand `Auchan`. Aliases apply within a type's own brands, so a bar or restaurant named Jumbo never becomes Auchan.

## Colombo's AKI

Colombo's operator lists `LEROY MERLIN | Piso 0`. KAN-517's reconcile matched that unit to the AKI row through its brand, kept it with type and floor, and hid the Leroy Merlin-named row as the same shop held twice. The store and floor were right; the name was not. It is now shown as `LEROY MERLIN`, the operator's spelling. No other retired-brand row sits inside a shopping centre.

## Hidden

| overture_id | Name | Type | Why |
|---|---|---|---|
| `5e598382-c3b9-4c82-9eae-e3f2f0eaaa10` | AKI | store | same store as LEROY MERLIN Projetos - Telheiras 12 m away |
| `80ac153c-7b43-4dcf-9fea-7d43c183079f` | AKI | store | same store as Leroy Merlin 20 m away |
| `f130e8f2-9aa3-4b61-8860-a03230964576` | AKI | store | same store as Leroy Merlin Caldas da Rainha Compact 21 m away |
| `01db1cbc-cfc0-44e6-b04a-d9e088b2318d` | AKI | store | same store as Leroy Merlin Montijo Compact 94 m away |
| `1379e80c-f22f-42a9-bb22-af497a0e9239` | AKI | store | same store as Leroy Merlin 45 m away |
| `4b686308-55b0-45dc-b7a4-5068c571f289` | AKI | store | same store as Leroy Merlin Setúbal 20 m away |
| `584b4e42-255a-437c-b591-7a592d5c1bac` | AKI | store | same store as Leroy Merlin Castelo Branco Essencial 72 m away |
| `bbc5ee0d-2e1d-4b42-950d-a85f06ecbd0c` | AKI | store | same store as Leroy Merlin Oeiras Compact 129 m away |
| `1ad7230f-a213-4b9d-b28a-ff3cb07a589f` | AKI Ponta Delgada | store | same store as Leroy Merlin Ponta Delgada Compact 17 m away |
| `10183bae-3dae-4620-8073-281b944912fc` | Aki | store | same store as Leroy Merlin Barreiro Compact 20 m away |
| `7b952eaf-03af-4e79-be20-3e63909e668c` | Aki | store | same store as Leroy Merlin Alverca 22 m away |
| `b0823956-ea4a-4da6-b857-b54e29630f7d` | Aki | store | same store as Leroy Merlin Construção - Braga 40 m away |
| `c55f0e76-2e98-44da-9d9e-ccec6423eb7a` | Aki | store | same store as Leroy Merlin Viseu Compact 16 m away |
| `ac5595e0-73a9-4604-bf85-3ab561fb151b` | Aki, Cascais | store | same store as Leroy Merlin Cascais Compact 8 m away |
| `8795b637-961d-4ba5-a2f1-3f8f637afbd7` | Box Jumbo, Alegro Alfragide | store | Box Jumbo no longer exists (owner 2026-11-29); an Auchan is at or beside the site |
| `e0a37a27-5364-44b2-a578-4bba164f312a` | Box Jumbo, Almada Forum | store | Box Jumbo no longer exists (owner 2026-11-29); an Auchan is at or beside the site |
| `e762e923-d3db-4730-a73d-fcb58707856c` | Box Jumbo, Mar Shopping | store | Box Jumbo no longer exists (owner 2026-11-29); an Auchan is at or beside the site |
| `0ba3f86f-8a21-4dfb-b586-7fe55a639bd6` | Gasolineira Jumbo Faro | gas | same station as Gasolineira Auchan Faro 271 m away |
| `461116b5-f471-4287-8252-b8e81a9e48e1` | Jumbo | store | the Jumbo hypermarket, typed store; an Auchan supermarket is 40-56 m away |
| `898801ac-b53b-419b-baed-5aa0f04ef936` | Jumbo | store | the Jumbo hypermarket, typed store; an Auchan supermarket is 40-56 m away |
| `920ac70e-32ed-452c-b73d-816b1c2c8ef4` | Jumbo | supermarket | same store as Auchan 16 m away |
| `e931c3e4-8bac-4b86-8fc6-5bbd2efa34ae` | Jumbo | supermarket | same store as Auchan 95 m away |
| `f09f8568-b5a4-4aac-b2e8-8afe95f0670c` | Jumbo Combustíveis | gas | same station as Gasolineira Auchan Alfragide 10 m away |
| `4b05a86d-491e-42fa-b2c7-31694c16c1ae` | Jumbo Combustíveis | gas | same station as Gasolineira Auchan Setúbal Vale do Cobro 5 m away |
| `c19a7025-7947-48b9-96ac-690b70a8c2e9` | Jumbo Famalicão | supermarket | same store as Auchan 11 m away |
| `09bcc892-f40f-47f9-9b49-93d546e3ef90` | Jumbo Pão de Açúcar | supermarket | same store as Auchan 101 m away |
| `cbba7eaa-3ee9-4cb9-bb9c-46a8562a371b` | Jumbo da Maia | supermarket | same store as Auchan 19 m away |
| `22c83326-0443-40a4-bb76-1123b4c75172` | Jumbo de Gondomar | supermarket | same store as Auchan 60 m away |
| `afdb0fdf-b588-400b-a163-e3ba8585f2c7` | Jumbo de Viseu | supermarket | same store as Auchan 138 m away |

## Kept, shown under the current brand

| overture_id | Name | Shown as | Type | Why |
|---|---|---|---|---|
| `58a63fe7-6883-4511-b973-bb5c1b05318d` | AKI | LEROY MERLIN | store | Colombo's operator lists LEROY MERLIN for this unit (KAN-517 kept this row for it) |
| `49abd7e6-870d-43f4-b8a8-6dddaa3df44e` | AKI | Leroy Merlin | store | AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 2208 m |
| `86b03b40-7c26-4a62-8824-8bda171d865f` | AKI | Leroy Merlin | store | AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 489 m |
| `897826e2-cc4c-4e46-b2bb-7a0e43a43356` | AKI | Leroy Merlin | store | AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 1220 m |
| `ad3f833b-0694-4b5e-9ed5-bbbc6c974231` | AKI | Leroy Merlin | store | AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 2621 m |
| `b07b500a-97e1-4fa1-a6ae-aa0acb8817a7` | AKI | Leroy Merlin | store | AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 1694 m |
| `bc6c2c97-b071-45e3-b8da-42cff513e046` | AKI | Leroy Merlin | store | AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 2585 m |
| `3c8c0329-7c80-4ff8-b277-ca12131d3528` | Aki | Leroy Merlin | store | AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 9444 m |
| `8541a4c4-770f-4707-b6c0-068b8a5ae3a9` | Aki | Leroy Merlin | store | AKI is now Leroy Merlin (owner 2026-10-05); nearest Leroy Merlin 884 m |
| `6bbeea6d-2bad-4b01-813b-1d3dbd30cecf` | Jumbo | Auchan | supermarket | Jumbo is now Auchan (owner 2026-10-05); nearest Auchan supermarket 1600 m |
| `dfaf8d41-0c7a-493d-af7e-5132e2a28918` | Jumbo | Auchan | supermarket | Jumbo is now Auchan (owner 2026-10-05); nearest Auchan supermarket 1238 m |
| `f439ad37-9b8d-4c84-bdba-a58e440d4a24` | Jumbo | Gasolineira Auchan | gas | Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 37548 m |
| `819f92af-e31b-420d-a69f-28d116dcf880` | Jumbo Barca - Maia | Gasolineira Auchan | gas | Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 5298 m |
| `a288c20b-f624-4541-8704-ed00e1c920b5` | Jumbo Combustiveis | Gasolineira Auchan | gas | Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 35457 m |
| `1a087222-fb21-4ee8-82a0-9b21ee21b7e5` | Jumbo Gasolineira | Gasolineira Auchan | gas | Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 13643 m |
| `2cf600e2-43f6-4c53-b154-d15df911db6b` | Jumbo Sintra | Auchan | supermarket | Jumbo is now Auchan (owner 2026-10-05); nearest Auchan supermarket 420 m |
| `19a9d991-cff1-4fba-8305-1f471d6ed398` | Jumbo Vila Real | Gasolineira Auchan | gas | Jumbo is now Auchan (owner 2026-10-05); nearest Auchan station 70900 m |

One caveat the owner accepted: a kept AKI that closed instead of becoming a Leroy Merlin would now show as a Leroy Merlin. `AKI` at Retail Park Aveiro, 489 m from Leroy Merlin Aveiro, may be the same store.

## Untouched on purpose

| Name | Type | Why |
|---|---|---|
| Jumbo Cascais | bar | shares the word, not the chain |
| Aki no Barbeiro | barber | shares the word, not the chain |
| Aki Doce | cafe | shares the word, not the chain |
| Cafe E Mercearia Chega-Te Aki! | cafe | shares the word, not the chain |
| Snack-Bar Cervejaria Petisc'aki | cafe | shares the word, not the chain |
| AKI Rent a Car | car_rental | shares the word, not the chain |
| Aki há gato hair artist | hairdresser | shares the word, not the chain |
| Engomadoria Aki Passa | laundry | shares the word, not the chain |
| Lavandaria Lave Aki | laundry | shares the word, not the chain |
| Lavandaria Lave Aki | laundry | shares the word, not the chain |
| Passa Aki Bem | laundry | shares the word, not the chain |
| Cinemas Jumbo | movie_theater | shares the word, not the chain |
| Parque Infantil Jumbo | playground | shares the word, not the chain |
| Aki Brasil Arroios | restaurant | shares the word, not the chain |
| Aki há Tripa | restaurant | shares the word, not the chain |
| Aki-del-Mar Marisqueira | restaurant | shares the word, not the chain |
| McDonald's CC Jumbo M | restaurant | shares the word, not the chain |
| McDonald's alverca jumbo | restaurant | shares the word, not the chain |
| Restaurante Chinês Jumbo | restaurant | shares the word, not the chain |
| Restaurante Tipico Petisca-Aki | restaurant | shares the word, not the chain |
| Tapas Aki | restaurant | shares the word, not the chain |
| Aki à Bixo | store | shares the word, not the chain |
| Manuel Alves Jumbo Famalicão | store | shares the word, not the chain |
| OPTICALIA JUMBO DA MAIA em Maia | store | shares the word, not the chain |
| OPTICALIA JUMBO SANTO TIRSO em Santo Tirso | store | shares the word, not the chain |
| Perfumaria Mars - Jumbo da Maia | store | shares the word, not the chain |
| Quiq+, Jumbo Aveiro | store | shares the word, not the chain |
| T'aki T'arranjado | store | shares the word, not the chain |
| Poup'aki | supermarket | shares the word, not the chain |

## Other rebrands — not this ticket

Counted by name on 2026-11-29, unjudged: Cepsa → Moeve 382, BES → Novo Banco 65, TMN → MEO 16, Feira Nova → Pingo Doce 4, Pão de Açúcar → Auchan 4, Plus → Lidl 3, Barclays → Bankinter 2, Banif → Santander 2. Some are certainly false hits (`Espírito Santo` is also churches; `Continente Modelo` is a current format). Their own ticket.
