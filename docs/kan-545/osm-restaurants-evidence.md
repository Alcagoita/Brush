# KAN-545 — independent OSM restaurants, checked one by one (nothing written)

Source: OSM edit date, `check_date` and contact tags for exactly the 775 independent restaurants of `docs/kan-461/osm-batch6-review.md`, fetched 2026-12-02 by `fetch_osm_meta.py` (Overpass `out meta`, one request per 150 ids, 10 s apart).

| evidence | rows | verdict |
|---|---:|---|
| A `check_date` or `survey:date` in 2024 or later | 28 | import: someone stood there and looked |
| B edited 2024+ and has a website, phone or opening hours | 84 | import: recent edit and a business that publishes itself |
| C edited 2024+, nothing else | 142 | hold: an edit can be a spelling fix |
| D older edit, has contact details | 91 | hold: contact details outlive a closure |
| E older edit, no contact details | 371 | do not import: this is the noise |
| dropped: no longer a restaurant in OSM | 56 | do not import |
| dropped: gone from OSM | 2 | do not import |
| dropped: tagged closed | 1 | do not import |

## Proposed import: A + B

112 places. Each has an OSM edit in 2024 or later, and either a recent check or contact details.

| name | tier | last edit | check date | contact tags | OSM |
|---|---|---|---|---|---|
| Barco do Amor | A | 2024-10-18 | 2024 |  | [node/12264362105](https://www.openstreetmap.org/node/12264362105) |
| Bentornato a Rum Bar - Restaurant | A | 2025-03-21 | 2025 | opening_hours, website | [node/11385915128](https://www.openstreetmap.org/node/11385915128) |
| Braga 999 | A | 2026-06-25 | 2026 | phone | [node/9558371782](https://www.openstreetmap.org/node/9558371782) |
| Cabana do Zé | A | 2024-10-18 | 2024 |  | [node/12264362104](https://www.openstreetmap.org/node/12264362104) |
| D'Aldeia | A | 2026-10-07 | 2025 | contact:phone, opening_hours | [node/11263445399](https://www.openstreetmap.org/node/11263445399) |
| El Perro Verde | A | 2026-05-15 | 2024 | opening_hours, phone, website | [way/1283223083](https://www.openstreetmap.org/way/1283223083) |
| Lorosae Rising Sun Beach Club | A | 2026-07-21 | 2026 | opening_hours, phone | [way/522292110](https://www.openstreetmap.org/way/522292110) |
| Mountain Spot Café | A | 2026-04-08 | 2025 | website | [node/6644730193](https://www.openstreetmap.org/node/6644730193) |
| Novo WOK | A | 2025-02-15 | 2025 |  | [node/11042054172](https://www.openstreetmap.org/node/11042054172) |
| O Medalhão | A | 2025-09-18 | 2025 |  | [node/13108936375](https://www.openstreetmap.org/node/13108936375) |
| O Nobre | A | 2025-02-10 | 2025 |  | [node/4769085271](https://www.openstreetmap.org/node/4769085271) |
| O Nosso | A | 2025-02-22 | 2025 |  | [node/11429554947](https://www.openstreetmap.org/node/11429554947) |
| Os Arantes | A | 2024-03-17 | 2024 | opening_hours, phone | [node/2617754868](https://www.openstreetmap.org/node/2617754868) |
| Peiking II | A | 2026-04-03 | 2026 | opening_hours, phone | [node/11269949316](https://www.openstreetmap.org/node/11269949316) |
| Pizza da Vila | A | 2026-06-24 | 2026 | opening_hours, phone | [node/13963085742](https://www.openstreetmap.org/node/13963085742) |
| Pôr-do-Sol | A | 2025-02-11 | 2025 |  | [way/222568866](https://www.openstreetmap.org/way/222568866) |
| Quarenta & Quatro | A | 2026-10-26 | 2026 | email, opening_hours, phone, website | [node/7657015186](https://www.openstreetmap.org/node/7657015186) |
| Quinta dos Sabores | A | 2026-01-30 | 2025 | opening_hours, phone | [node/6429007040](https://www.openstreetmap.org/node/6429007040) |
| Radioclube Agramonte | A | 2026-05-04 | 2026 | opening_hours, website | [node/12022624092](https://www.openstreetmap.org/node/12022624092) |
| Re-Canto Food Experiences | A | 2025-10-25 | 2024 | contact:instagram, phone | [node/11697915754](https://www.openstreetmap.org/node/11697915754) |
| Rest Monte Redondo | A | 2025-08-27 | 2025 | opening_hours | [way/221268672](https://www.openstreetmap.org/way/221268672) |
| Restaurante do Pingo Doce | A | 2025-12-18 | 2024 | opening_hours, phone, website | [node/12089726786](https://www.openstreetmap.org/node/12089726786) |
| Sabores d'Aldeia | A | 2026-07-15 | 2026 | email | [node/13995090101](https://www.openstreetmap.org/node/13995090101) |
| Sal e Sabor | A | 2024-07-04 | 2024 |  | [node/2196247510](https://www.openstreetmap.org/node/2196247510) |
| Star Wok | A | 2025-09-13 | 2025 | opening_hours, phone, website | [way/559939707](https://www.openstreetmap.org/way/559939707) |
| Taberna "A Esquina" | A | 2025-02-02 | 2025 |  | [node/3354695417](https://www.openstreetmap.org/node/3354695417) |
| Taberna Modesto | A | 2026-11-24 | 2025 | phone | [way/182974692](https://www.openstreetmap.org/way/182974692) |
| Youth Development Association Bar | A | 2026-07-29 | 2026 | website | [node/14058709411](https://www.openstreetmap.org/node/14058709411) |
| 200 Pés | B | 2024-12-06 |  | phone | [node/5529028134](https://www.openstreetmap.org/node/5529028134) |
| A Lareira | B | 2026-01-11 |  | opening_hours, phone | [node/6823063397](https://www.openstreetmap.org/node/6823063397) |
| A Maria | B | 2026-05-31 |  | opening_hours, phone | [way/837430092](https://www.openstreetmap.org/way/837430092) |
| A Ponte do Degebe | B | 2026-06-28 |  | phone | [node/5225653012](https://www.openstreetmap.org/node/5225653012) |
| AL feruz | B | 2026-05-25 |  | email, opening_hours, phone | [node/4349886097](https://www.openstreetmap.org/node/4349886097) |
| Adega Jardim | B | 2026-04-25 |  | opening_hours, phone | [node/1493432293](https://www.openstreetmap.org/node/1493432293) |
| Aldeia da Cuada | B | 2025-01-25 |  | email, opening_hours, phone, website | [node/2808379915](https://www.openstreetmap.org/node/2808379915) |
| Amanti Praia do Vau - Pizza, Pasta & Ice Cream | B | 2025-01-27 |  | contact:facebook, opening_hours, phone, website | [node/9997181417](https://www.openstreetmap.org/node/9997181417) |
| Bar AAUALG | B | 2025-12-19 |  | opening_hours, phone | [node/13387754301](https://www.openstreetmap.org/node/13387754301) |
| Bar Departamento Engenharia Mecânica | B | 2025-01-05 |  | email, opening_hours, phone, website | [node/10089967180](https://www.openstreetmap.org/node/10089967180) |
| Bar Do Clube Desportivo De Odiáxere | B | 2026-08-08 |  | phone | [node/11047820686](https://www.openstreetmap.org/node/11047820686) |
| Belluno - Restaurante & Bar Lounge | B | 2026-04-02 |  | contact:phone | [node/11117020609](https://www.openstreetmap.org/node/11117020609) |
| Black Bull Burger | B | 2026-05-31 |  | opening_hours, phone, website | [node/6995375792](https://www.openstreetmap.org/node/6995375792) |
| Cafeteria Alcobaça | B | 2026-10-17 |  | opening_hours | [node/5223919911](https://www.openstreetmap.org/node/5223919911) |
| Café A Colmeia do Vicente | B | 2026-04-12 |  | phone | [node/13724364935](https://www.openstreetmap.org/node/13724364935) |
| Café Calhetense | B | 2025-08-19 |  | opening_hours, phone, website | [node/6022295321](https://www.openstreetmap.org/node/6022295321) |
| Café da Laura | B | 2025-01-25 |  | contact:facebook, opening_hours, phone | [node/5026052964](https://www.openstreetmap.org/node/5026052964) |
| Campo da Fonte | B | 2026-08-16 |  | phone, website | [way/274463373](https://www.openstreetmap.org/way/274463373) |
| Campos Churrascaria Take-away | B | 2024-11-15 |  | phone | [node/3934034550](https://www.openstreetmap.org/node/3934034550) |
| Cantina de Ventozelo | B | 2026-11-24 |  | email, phone | [node/6983781518](https://www.openstreetmap.org/node/6983781518) |
| Casa Carneiro | B | 2026-05-09 |  | opening_hours, phone | [node/13811674170](https://www.openstreetmap.org/node/13811674170) |
| Casa Linda, Algarve Surf | B | 2026-05-12 |  | website | [node/2625787775](https://www.openstreetmap.org/node/2625787775) |
| Casa Lino | B | 2026-07-22 |  | opening_hours, phone | [node/14019680606](https://www.openstreetmap.org/node/14019680606) |
| Casa das Francesinhas de Rana (Polima)/Cascais | B | 2026-06-10 |  | phone, website | [node/4680831390](https://www.openstreetmap.org/node/4680831390) |
| Churrascaria Pereira | B | 2024-09-26 |  | phone | [way/254230058](https://www.openstreetmap.org/way/254230058) |
| Churrasqueira do Bolhão | B | 2026-02-22 |  | opening_hours | [node/13591573301](https://www.openstreetmap.org/node/13591573301) |
| Churrasqueira dos Fortios | B | 2024-01-06 |  | phone | [node/11494005169](https://www.openstreetmap.org/node/11494005169) |
| Clube de Tiro Vale das Pedras | B | 2025-11-07 |  | website | [way/1149728993](https://www.openstreetmap.org/way/1149728993) |
| D. Nuno | B | 2026-11-24 |  | opening_hours, phone, website | [node/2630083036](https://www.openstreetmap.org/node/2630083036) |
| Dom Abade | B | 2026-01-13 |  | email, phone | [way/840332533](https://www.openstreetmap.org/way/840332533) |
| Dom Baco | B | 2025-08-29 |  | opening_hours, phone | [node/7735822775](https://www.openstreetmap.org/node/7735822775) |
| Estalagem da Encumeada | B | 2025-01-05 |  | website | [node/1811816465](https://www.openstreetmap.org/node/1811816465) |
| Frango de Alburitel | B | 2025-12-05 |  | phone | [node/9573994017](https://www.openstreetmap.org/node/9573994017) |
| Galé Taqueria | B | 2026-07-25 |  | opening_hours | [node/14048995538](https://www.openstreetmap.org/node/14048995538) |
| Garfo e Coitelo | B | 2025-05-07 |  | website | [node/5844850085](https://www.openstreetmap.org/node/5844850085) |
| Hamburgueria do Campo | B | 2026-01-01 |  | opening_hours | [node/13398909602](https://www.openstreetmap.org/node/13398909602) |
| Inter-cidades | B | 2026-04-25 |  | opening_hours | [node/1767609790](https://www.openstreetmap.org/node/1767609790) |
| Jag's Bar | B | 2025-11-13 |  | opening_hours, phone, website | [node/1389342306](https://www.openstreetmap.org/node/1389342306) |
| João Isidro Fernandes | B | 2026-04-25 |  | opening_hours, phone | [node/1493432307](https://www.openstreetmap.org/node/1493432307) |
| Klenk's Cafe | B | 2026-11-04 |  | contact:email, facebook, opening_hours, phone | [node/2354604082](https://www.openstreetmap.org/node/2354604082) |
| Lobo da Ria | B | 2026-04-07 |  | opening_hours | [node/4217644247](https://www.openstreetmap.org/node/4217644247) |
| Mesa Café | B | 2025-08-07 |  | opening_hours | [node/13056165236](https://www.openstreetmap.org/node/13056165236) |
| Mimos do Bosque | B | 2026-05-05 |  | opening_hours | [node/12351215790](https://www.openstreetmap.org/node/12351215790) |
| O Adro | B | 2026-07-07 |  | website | [node/3283023690](https://www.openstreetmap.org/node/3283023690) |
| O Raul | B | 2025-09-27 |  | opening_hours | [node/11171813286](https://www.openstreetmap.org/node/11171813286) |
| O Rei dos Leitões | B | 2025-09-26 |  | email, opening_hours, phone, website | [node/13172894112](https://www.openstreetmap.org/node/13172894112) |
| O Rodízio (Hotel São Lázaro) | B | 2026-01-23 |  | email, phone, website | [node/3808553991](https://www.openstreetmap.org/node/3808553991) |
| O Sole Mio São Vicente Ferreira | B | 2025-06-09 |  | opening_hours | [node/12899380401](https://www.openstreetmap.org/node/12899380401) |
| O Troféu | B | 2026-01-10 |  | opening_hours, phone | [node/12237774428](https://www.openstreetmap.org/node/12237774428) |
| Paisagem do Guadiana | B | 2026-06-01 |  | website | [node/4411464624](https://www.openstreetmap.org/node/4411464624) |
| Pescador do Guadiana | B | 2024-12-28 |  | phone | [way/760251132](https://www.openstreetmap.org/way/760251132) |
| Pizza Nostra | B | 2025-08-26 |  | website | [node/13098963601](https://www.openstreetmap.org/node/13098963601) |
| Quinta da Aldeia | B | 2026-01-14 |  | email, opening_hours, phone, website | [node/4225228592](https://www.openstreetmap.org/node/4225228592) |
| Quinta das Carrascosas | B | 2024-09-18 |  | phone, website | [node/6432570657](https://www.openstreetmap.org/node/6432570657) |
| Quinta de Cabriz - Restaurante e Loja de Vinhos (Global Wines) | B | 2025-01-10 |  | phone | [way/1350036715](https://www.openstreetmap.org/way/1350036715) |
| Real Churrascaria | B | 2026-08-08 |  | opening_hours | [node/3645149884](https://www.openstreetmap.org/node/3645149884) |
| Recanto do Vez | B | 2026-01-15 |  | phone | [node/3943444030](https://www.openstreetmap.org/node/3943444030) |
| Resende dos Presuntos | B | 2025-07-29 |  | phone | [node/13034432801](https://www.openstreetmap.org/node/13034432801) |
| Residencial Família | B | 2026-04-25 |  | phone | [node/1773916867](https://www.openstreetmap.org/node/1773916867) |
| Restaurante "Lombada" | B | 2026-01-23 |  | email, phone | [node/6709764007](https://www.openstreetmap.org/node/6709764007) |
| Restaurante Area Grande | B | 2025-05-27 |  | website | [way/268954284](https://www.openstreetmap.org/way/268954284) |
| Restaurante Churrasqueira Marina | B | 2025-08-20 |  | phone | [node/1491982169](https://www.openstreetmap.org/node/1491982169) |
| Restaurante Ribeira d'Ilhas | B | 2026-05-29 |  | opening_hours | [node/8932459416](https://www.openstreetmap.org/node/8932459416) |
| Restaurante SOL | B | 2024-11-27 |  | contact:website, opening_hours | [node/12379386029](https://www.openstreetmap.org/node/12379386029) |
| Restaurante SOL | B | 2024-11-27 |  | contact:website, opening_hours | [node/12379386030](https://www.openstreetmap.org/node/12379386030) |
| Restaurante Santa Catarina | B | 2026-06-10 |  | email, phone, website | [node/6709764029](https://www.openstreetmap.org/node/6709764029) |
| Restaurante Vauban | B | 2026-05-15 |  | opening_hours, phone, website | [node/13803576527](https://www.openstreetmap.org/node/13803576527) |
| Restaurante “Ascenção” | B | 2026-01-23 |  | phone | [node/6709764062](https://www.openstreetmap.org/node/6709764062) |
| Retiro do Raposo | B | 2026-05-06 |  | email, opening_hours, phone, website | [node/8608552424](https://www.openstreetmap.org/node/8608552424) |
| Retiro do Volante | B | 2025-12-25 |  | phone | [way/696949274](https://www.openstreetmap.org/way/696949274) |
| Riacho Tasquinha | B | 2026-11-24 |  | opening_hours, phone | [way/1417943313](https://www.openstreetmap.org/way/1417943313) |
| Sabores da Marquesa | B | 2026-05-09 |  | contact:instagram, opening_hours, phone | [node/13812244601](https://www.openstreetmap.org/node/13812244601) |
| Sabugal Kebab & Pizza | B | 2026-08-10 |  | phone | [node/14080871998](https://www.openstreetmap.org/node/14080871998) |
| Sushi love | B | 2026-07-10 |  | opening_hours | [node/14003140723](https://www.openstreetmap.org/node/14003140723) |
| Taberna Raízes | B | 2026-11-24 |  | opening_hours | [node/3645151331](https://www.openstreetmap.org/node/3645151331) |
| Taberna do Pascoal | B | 2025-09-28 |  | phone | [way/1117224295](https://www.openstreetmap.org/way/1117224295) |
| Taberna do Século XXI | B | 2024-07-04 |  | opening_hours, phone | [way/1299047528](https://www.openstreetmap.org/way/1299047528) |
| Take Away – Paladares | B | 2026-08-30 |  | phone | [node/6709764017](https://www.openstreetmap.org/node/6709764017) |
| Tappas do Bairro | B | 2025-02-24 |  | opening_hours | [node/6061067040](https://www.openstreetmap.org/node/6061067040) |
| Tasquinha do Jardim | B | 2026-02-25 |  | phone | [node/13598913090](https://www.openstreetmap.org/node/13598913090) |
| Turismo-Estalagem Turismo | B | 2026-01-23 |  | email, phone, website | [node/6709764065](https://www.openstreetmap.org/node/6709764065) |
| Vista pro Pico | B | 2026-04-25 |  | phone | [node/1508888866](https://www.openstreetmap.org/node/1508888866) |
| Wok Royal | B | 2025-04-20 |  | opening_hours, phone, website | [node/12478458847](https://www.openstreetmap.org/node/12478458847) |
| ilha montanha | B | 2025-09-13 |  | email, opening_hours, phone | [node/1493441630](https://www.openstreetmap.org/node/1493441630) |
