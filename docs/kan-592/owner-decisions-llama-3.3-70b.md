# owner-decisions-llama-3.3-70b: @cf/meta/llama-3.3-70b-instruct-fp8-fast against the owner's decisions

| Source | Group | Right | Wrong | No answer |
|---|---|---:|---:|---:|
| acp | type | 0 | 2 | 0 |
| aki | rebrand | 0 | 0 | 4 |
| cepsa | rebrand | 0 | 1 | 0 |
| eight-names | type | 1 | 9 | 0 |
| estate-seller | skip | 12 | 10 | 0 |
| ev-charger | skip | 0 | 1 | 0 |
| fnac-music | type | 0 | 1 | 0 |
| host-name | type | 2 | 1 | 4 |
| jumbo | rebrand | 2 | 7 | 2 |
| minipreco | rebrand | 0 | 4 | 0 |
| norteshopping | type | 18 | 9 | 35 |
| other-rebrands | rebrand | 0 | 22 | 3 |
| other-units | type | 1 | 1 | 8 |
| real-branch | type | 2 | 0 | 1 |
| seeds | type | 0 | 0 | 1 |
| tutto-cars | type | 0 | 0 | 1 |
| type-sets | type | 9 | 15 | 8 |
| ubbo-units | type | 3 | 0 | 2 |
| unit-rulings | type | 9 | 2 | 26 |
| van-desk | skip | 0 | 20 | 20 |
| van-desk-real | confirmed | 1 | 0 | 0 |
| vicios-urbanos | type | 0 | 0 | 1 |
| washme | rebrand | 0 | 4 | 1 |
| all |  | 60 | 109 | 117 |

| The model said | Right | Wrong |
|---|---:|---:|
| high | 60 | 109 |
| medium | 12 | 19 |
| low | 0 | 4 |

| Case | Name | Difference | Its reason |
|---|---|---|---|
| jumbo-01 | Jumbo | brand should be 'Auchan', got 'Jumbo' | Category matches |
| jumbo-02 | Jumbo Famalicão | brand should be 'Auchan', got 'Jumbo' | Category matches |
| jumbo-03 | Jumbo da Maia | brand should be 'Auchan', got 'Jumbo' | Category matches |
| jumbo-04 | Jumbo de Gondomar | brand should be 'Auchan', got 'Jumbo' | Category matches |
| jumbo-05 | Jumbo de Viseu | brand should be 'Auchan', got 'Jumbo' | Category matches |
| jumbo-06 | Jumbo Combustíveis | brand should be 'Auchan', got 'Jumbo' | Category matches |
| jumbo-07 | Gasolineira Jumbo Faro | brand should be 'Auchan', got 'Jumbo' | Category matches |
| minipreco-01 | Minipreço | brand should be 'Auchan', got 'Minipreço' | Category matches |
| minipreco-02 | Mini Preço | brand should be 'Auchan', got 'Minipreço' | Category matches |
| minipreco-03 | Mini Preço Cuba | brand should be 'Auchan', got 'Minipreço' | Category matches |
| minipreco-04 | Mini Preço Recarei | brand should be 'Auchan', got 'Minipreço' | Category matches |
| cepsa-01 | Cepsa | brand should be 'Moeve', got 'Cepsa' | Category matches |
| washme-01 | Wash.ME | brand should be 'Wash.ME', got None | laundromat category |
| washme-02 | Wash.ME - Lidl | types should be ['laundry'], got ['laundry', 'supermarket']; brand should be 'Wash.ME', got 'Lidl' | laundromat and Lidl |
| washme-03 | Lavandaria Wash Me Almada | brand should be 'Wash.ME', got None | laundromat category |
| washme-04 | Wash.ME - Auchan Minipreço | types should be ['laundry'], got ['laundry', 'supermarket']; brand should be 'Wash.ME', got 'Auchan' | laundromat and Auchan |
| other-rebrands-01 | TMN | types_include should be ['store'], got ['phone_repair']; brand should be 'MEO', got 'TMN' | mobile phone store |
| other-rebrands-05 | BES | brand should be 'Novo Banco', got 'BES' | bank category |
| other-rebrands-06 | Banco BES | brand should be 'Novo Banco', got 'BES' | Known bank name |
| other-rebrands-07 | Banco Espírito Santo | brand should be 'Novo Banco', got 'Banco Espírito Santo' | Full bank name |
| other-rebrands-08 | Banif | brand should be 'Santander', got 'Banif' | Known bank name |
| other-rebrands-09 | Banco Banif | brand should be 'Santander', got 'Banif' | Known bank name |
| other-rebrands-10 | Barclays | brand should be 'Bankinter', got 'Barclays' | Known bank name |
| other-rebrands-11 | Finibanco | brand should be 'Montepio', got 'Finibanco' | Known bank name |
| other-rebrands-12 | Banco Finibanco | brand should be 'Montepio', got 'Finibanco' | Known bank name |
| other-rebrands-13 | NovaGalicia | brand should be 'ABANCA', got 'Novo Banco' | Known bank name |
| other-rebrands-14 | BPN | brand should be 'ABANCA', got 'BPN' | Known bank name |
| other-rebrands-15 | Banco BPN | brand should be 'ABANCA', got 'BPN' | Known bank name |
| other-rebrands-16 | Banco Português de Negócios | brand should be 'ABANCA', got 'Banco Português de Negócios' | Name matches |
| other-rebrands-17 | EuroBic | brand should be 'ABANCA', got 'EuroBic' | Name matches |
| other-rebrands-18 | Euro Bic | brand should be 'ABANCA', got 'EuroBic' | Name matches |
| other-rebrands-19 | EuroBic Gabinete de Empresas Aveiro | brand should be 'ABANCA', got 'EuroBic' | Name matches |
| other-rebrands-20 | Banco BIC | brand should be 'ABANCA', got 'Banco BIC' | Name matches |
| other-rebrands-21 | BIC | brand should be 'ABANCA', got 'Banco BIC' | Name matches |
| other-rebrands-22 | SabadellAtlántico | brand should be 'Sabadell', got 'SabadellAtlántico' | Name matches |
| other-rebrands-23 | Pão de Açúcar | brand should be 'Auchan', got 'Pão de Açúcar' | Name matches |
| other-rebrands-24 | Pão de Açúcar de Eiras | brand should be 'Auchan', got 'Pão de Açúcar' | Name matches |
| other-rebrands-25 | Feira Nova | brand should be 'Pingo Doce', got 'Feira Nova' | Name matches |
| eight-names-01 | Nespresso | types should be ['store'], got ['cafe']; store_kinds should be ['coffee_supplies'], got [] | Nespresso cafe |
| eight-names-03 | Santini | types should be ['ice_cream'], got ['butcher'] | Butcher shop |
| eight-names-04 | Wiñk | types should be ['nail_salon'], got ['spa'] | Spa services |
| eight-names-05 | Pluricosmética | types should be ['store'], got ['spa']; store_kinds should be ['beauty'], got [] | Spa services |
| eight-names-06 | Casa da Sorte | types should be ['lottery'], got ['restaurant'] | Restaurant services |
| eight-names-07 | Laranjinha | types should be ['store'], got ['restaurant']; store_kinds should be ['childrens_clothing'], got [] | Restaurant services |
| eight-names-08 | Maria Croissant | types should be ['bakery', 'cafe'], got ['cafe'] | Cafe services |
| eight-names-09 | Maria Croissant | types should be ['bakery', 'cafe'], got ['bakery'] | Bakery services |
| eight-names-10 | Padaria do Bairro | types should be ['bakery', 'cafe'], got ['bakery'] | Bakery services |
| type-sets-01 | MEO | types should be ['store'], got ['phone_repair']; store_kinds should be ['phone'], got [] | Mobile phone store |
| type-sets-02 | NOS | types should be ['store'], got ['phone_repair']; store_kinds should be ['phone'], got [] | Mobile phone store |
| type-sets-03 | Vodafone | types should be ['store'], got ['phone_repair']; store_kinds should be ['phone'], got [] | Mobile phone store |
| type-sets-04 | L'Oréal Professionnel | types should be ['hairdresser'], got ['beauty_salon', 'hairdresser'] | Spa and hair products |
| type-sets-05 | Redken | types should be ['hairdresser'], got ['beauty_salon', 'hairdresser'] | Spa and hair products |
| type-sets-07 | Celeiro | types should be ['store', 'mini_market'], got ['supermarket']; store_kinds should be ['health_food'], got [] | Supermarket category |
| type-sets-08 | Grab & Go | types should be ['mini_market'], got ['restaurant'] | Restaurant category |
| type-sets-09 | Grab and Go | types should be ['mini_market'], got ['cafe'] | Cafe category |
| type-sets-10 | Action | types should be ['store'], got ['supermarket']; store_kinds should be ['discount_store'], got [] | Supermarket category |
| type-sets-13 | Loja CTT | types should be ['post', 'bank'], got ['post'] | CTT is postal |
| type-sets-14 | Worten | types should be ['store', 'phone_repair'], got ['store'] | Electronics store |
| type-sets-15 | iServices | types should be ['store', 'phone_repair'], got ['store'] | Mobile phone store |
| type-sets-16 | Chip7 | types should be ['store', 'phone_repair'], got ['store'] | Computer store |
| type-sets-17 | iStore | types should be ['store', 'phone_repair'], got ['store'] | iStore is Apple |
| type-sets-18 | Jeronymo | types should be ['cafe'], got ['restaurant'] | Restaurant category |
| acp-01 | ACP | types should be ['motoring_services', 'financial_service'], got ['store'] | Category matches name |
| acp-02 | Automóvel Club de Portugal | types should be ['motoring_services', 'financial_service'], got ['store'] | Category matches name |
| fnac-music-01 | Fnac | types should be ['store', 'phone_repair'], got ['store']; store_kinds should be ['books', 'electronics', 'music_and_dvd', 'phone'], got ['books', 'music_and_dvd', 'electronics'] | Fnac sells multiple products |
| host-name-06 | Cafetaria "Tempo Caffé - Supermercado Auchan" | not_types should be ['supermarket', 'bank'], got ['cafe', 'supermarket'] | Name includes cafe and supermarket |
| estate-seller-08 | Cristina Braga - Remax Lounge Alcochete | decision should be 'skip', got 'keep' | Remax lounge |
| estate-seller-09 | Ildze Kretaine - Lisbon Real Estate | decision should be 'skip', got 'keep' | Real estate agent |
| estate-seller-11 | Isabel Benedito RE/MAX Grupo Praia | decision should be 'skip', got 'keep' | Remax group |
| estate-seller-12 | Johnny Real Estate | decision should be 'skip', got 'keep' | Real estate agent |
| estate-seller-15 | Lucian Chiscop - Remax Vantagem | decision should be 'skip', got 'keep' | Remax vantagem |
| estate-seller-18 | Mónica Costa - Remax Family | decision should be 'skip', got 'keep' | Remax Family |
| estate-seller-19 | Noel Estudante - Equipa Noel Estudante Remax | decision should be 'skip', got 'keep' | Remax agent |
| estate-seller-20 | Pedro Espada Consultor Imobiliário RE/MAX SIGA | decision should be 'skip', got 'keep' | RE/MAX SIGA |
| estate-seller-21 | Romba Real Estate | decision should be 'skip', got 'keep' | Real Estate |
| estate-seller-22 | Sónia Marreiros - Consultora Imobiliária RE/MAX | decision should be 'skip', got 'keep' | RE/MAX |
| van-desk-14 | Guarda, Viceg - Leroy Merlin Guarda | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-15 | Guimaraes - Intermarche de Urgeses | decision should be 'skip', got 'keep' | Intermarche supermarket |
| van-desk-16 | Guimaraes - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-17 | Lisbon, Leroy Merlin Alta de Lisboa | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-18 | Lisbon, Leroy Merlin Telheiras | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-19 | Loule - Ikea | decision should be 'skip', got 'keep' | Ikea furniture store |
| van-desk-20 | Loule - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-21 | Loures - Bricot Depot | decision should be 'skip', got 'keep' | Bricot Depot home store |
| van-desk-22 | Loures - IKEA | decision should be 'skip', got 'keep' | Ikea furniture store |
| van-desk-23 | Loures - Leroy Merlin Loures | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-24 | Madeira, Funchal, AKI | decision should be 'skip', got 'keep' | AKI car rental |
| van-desk-25 | Maia - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-26 | Matosinhos, Leca Palmeira Sta Cruz do Bispo - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-27 | Oeiras,Casal do Brejo - Leroy Merlin Oeiras | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-28 | Oporto, AKI | decision should be 'skip', got 'keep' | AKI car rental |
| van-desk-29 | Penafiel, AKI | decision should be 'skip', got 'keep' | AKI car rental |
| van-desk-30 | Portimao, AKI | decision should be 'skip', got 'keep' | AKI car rental |
| van-desk-31 | Rio de Mouro - Bricot Depot | decision should be 'skip', got 'keep' | Bricot Depot home store |
| van-desk-32 | Santarem Quinta das Cegonhas, Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin home store |
| van-desk-33 | Setubal, AKI | decision should be 'skip', got 'keep' | AKI car rental |
| ev-charger-01 | Powerdot | decision should be 'skip', got 'keep' | Category matches |
| unit-rulings-06 | U Chá | types should be ['tea'], got ['cafe'] | Chá in name |
| unit-rulings-37 | IQOS Store | types should be ['tobacco'], got ['store'] | IQOS is tobacco |
| norteshopping-17 | INÊS PEREIRA CABELEIREIROS | types should be ['hairdresser'], got ['barber'] | Cabeleireiros name |
| norteshopping-22 | MANUEL ALVES SAPATARIAS | types should be ['store'], got ['shoe_repair']; store_kinds should be ['shoes'], got [] | Sapatarias is shoe |
| norteshopping-25 | MEO 2 | types should be ['store'], got []; store_kinds should be ['phone'], got [] | Phone store inside |
| norteshopping-28 | MONTBLANC | store_kinds should be ['fashion_accessories'], got ['jewelry'] | Luxury brand |
| norteshopping-32 | NORTH FACE | store_kinds should be ['clothing'], got ['sports'] | The North Face |
| norteshopping-39 | PORTUGÁLIA BALCÃO | types should be ['restaurant'], got [] | Airline counter |
| norteshopping-49 | VICTORIA’S SECRET | store_kinds should be ['lingerie'], got ['clothing'] | Known brand |
| norteshopping-53 | WIZINK | types should be ['bank'], got ['bank', 'financial_service'] | Bank name |
| norteshopping-61 | TWINSET | store_kinds should be ['womens_clothing'], got ['clothing'] | Fashion brand |
| other-units-01 | Jardim Verde | types should be ['store'], got ['park']; store_kinds should be ['vitamins_and_supplements'], got [] | Garden in name |
