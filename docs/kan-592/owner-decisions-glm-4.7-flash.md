# owner-decisions-glm-4.7-flash: @cf/zai-org/glm-4.7-flash against the owner's decisions

| Source | Group | Right | Wrong | No answer |
|---|---|---:|---:|---:|
| acp | type | 0 | 0 | 2 |
| aki | rebrand | 0 | 0 | 4 |
| cepsa | rebrand | 0 | 1 | 0 |
| eight-names | type | 0 | 4 | 6 |
| estate-seller | skip | 18 | 1 | 3 |
| ev-charger | skip | 0 | 1 | 0 |
| fnac-music | type | 0 | 0 | 1 |
| host-name | type | 1 | 1 | 5 |
| jumbo | rebrand | 1 | 7 | 3 |
| minipreco | rebrand | 0 | 4 | 0 |
| norteshopping | type | 13 | 24 | 25 |
| other-rebrands | rebrand | 0 | 19 | 6 |
| other-units | type | 1 | 1 | 8 |
| real-branch | type | 0 | 0 | 3 |
| seeds | type | 0 | 0 | 1 |
| tutto-cars | type | 0 | 0 | 1 |
| type-sets | type | 10 | 9 | 13 |
| ubbo-units | type | 2 | 1 | 2 |
| unit-rulings | type | 8 | 6 | 23 |
| van-desk | skip | 0 | 37 | 3 |
| van-desk-real | confirmed | 1 | 0 | 0 |
| vicios-urbanos | type | 0 | 0 | 1 |
| washme | rebrand | 4 | 0 | 1 |
| all |  | 59 | 116 | 111 |

| The model said | Right | Wrong |
|---|---:|---:|
| high | 59 | 116 |
| medium | 8 | 33 |
| low | 0 | 16 |

| Case | Name | Difference | Its reason |
|---|---|---|---|
| jumbo-01 | Jumbo | brand should be 'Auchan', got 'Jumbo' | Jumbo is a major supermarket chain in Portugal. |
| jumbo-02 | Jumbo Famalicão | brand should be 'Auchan', got 'Jumbo' | Jumbo is a major supermarket chain in Portugal. |
| jumbo-03 | Jumbo da Maia | brand should be 'Auchan', got 'Jumbo' | Jumbo is a major supermarket chain in Portugal. |
| jumbo-04 | Jumbo de Gondomar | brand should be 'Auchan', got 'Jumbo' | Jumbo is a major supermarket chain in Portugal. |
| jumbo-05 | Jumbo de Viseu | brand should be 'Auchan', got 'Jumbo' | Jumbo is a major supermarket chain in Portugal. |
| jumbo-06 | Jumbo Combustíveis | brand should be 'Auchan', got 'Jumbo' | Jumbo operates gas stations in Portugal. |
| jumbo-07 | Gasolineira Jumbo Faro | brand should be 'Auchan', got 'Jumbo' | Jumbo operates gas stations in Portugal. |
| minipreco-01 | Minipreço | brand should be 'Auchan', got 'Minipreço' | Minipreço is a supermarket chain in Portugal. |
| minipreco-02 | Mini Preço | brand should be 'Auchan', got 'Minipreço' | Minipreço is a supermarket chain in Portugal. |
| minipreco-03 | Mini Preço Cuba | brand should be 'Auchan', got 'Minipreço' | Minipreço is a supermarket chain in Portugal. |
| minipreco-04 | Mini Preço Recarei | brand should be 'Auchan', got 'Minipreço' | Minipreço is a supermarket chain in Portugal. |
| cepsa-01 | Cepsa | brand should be 'Moeve', got 'Cepsa' | Cepsa is a major gas station brand in Portugal. |
| other-rebrands-01 | TMN | types_include should be ['store'], got ['phone_repair']; brand should be 'MEO', got 'TMN' | Portuguese mobile operator chain. |
| other-rebrands-06 | Banco BES | brand should be 'Novo Banco', got None | Banco BES is a Portuguese bank. |
| other-rebrands-07 | Banco Espírito Santo | brand should be 'Novo Banco', got None | Banco Espírito Santo is a Portuguese bank. |
| other-rebrands-08 | Banif | brand should be 'Santander', got None | Banif is a Portuguese bank. |
| other-rebrands-09 | Banco Banif | brand should be 'Santander', got None | Banco Banif is a Portuguese bank. |
| other-rebrands-11 | Finibanco | brand should be 'Montepio', got None | Finibanco is a Portuguese bank. |
| other-rebrands-12 | Banco Finibanco | brand should be 'Montepio', got None | Banco Finibanco is a Portuguese bank. |
| other-rebrands-14 | BPN | brand should be 'ABANCA', got None | BPN is a Portuguese bank. |
| other-rebrands-15 | Banco BPN | brand should be 'ABANCA', got None | Banco BPN is a Portuguese bank. |
| other-rebrands-16 | Banco Português de Negócios | brand should be 'ABANCA', got None | Banco Português de Negócios is a Portuguese bank. |
| other-rebrands-17 | EuroBic | brand should be 'ABANCA', got 'Banco BIC' | EuroBic is a branch of Banco BIC. |
| other-rebrands-18 | Euro Bic | brand should be 'ABANCA', got 'Banco BIC' | Euro Bic is a branch of Banco BIC. |
| other-rebrands-19 | EuroBic Gabinete de Empresas Aveiro | brand should be 'ABANCA', got 'Banco BIC' | EuroBic Gabinete de Empresas is a branch of Banco BIC. |
| other-rebrands-20 | Banco BIC | brand should be 'ABANCA', got 'Banco BIC' | Banco BIC is a Portuguese bank. |
| other-rebrands-21 | BIC | brand should be 'ABANCA', got 'Banco BIC' | BIC is a branch of Banco BIC. |
| other-rebrands-22 | SabadellAtlántico | brand should be 'Sabadell', got 'Banco Sabadell' | SabadellAtlántico is a branch of Banco Sabadell. |
| other-rebrands-23 | Pão de Açúcar | brand should be 'Auchan', got 'Pão de Açúcar' | Pão de Açúcar is a Portuguese supermarket chain. |
| other-rebrands-24 | Pão de Açúcar de Eiras | brand should be 'Auchan', got 'Pão de Açúcar' | Pão de Açúcar de Eiras is a branch of Pão de Açúcar. |
| other-rebrands-25 | Feira Nova | brand should be 'Pingo Doce', got 'Feira Nova' | Feira Nova is a Portuguese supermarket chain. |
| eight-names-01 | Nespresso | types should be ['store'], got ['cafe']; store_kinds should be ['coffee_supplies'], got [] | Nespresso is a coffee chain. |
| eight-names-02 | Nespresso | types should be ['store'], got ['supermarket']; store_kinds should be ['coffee_supplies'], got [] | Nespresso sells coffee in supermarkets. |
| eight-names-03 | Santini | types should be ['ice_cream'], got ['butcher'] | Santini is a known Portuguese butcher. |
| eight-names-04 | Wiñk | types should be ['nail_salon'], got ['spa'] | Wiñk is a chain of beauty salons. |
| type-sets-07 | Celeiro | types should be ['store', 'mini_market'], got ['supermarket']; store_kinds should be ['health_food'], got [] | Celeiro is a Portuguese supermarket chain. |
| type-sets-08 | Grab & Go | types should be ['mini_market'], got ['restaurant'] | Grab & Go is a fast food chain. |
| type-sets-09 | Grab and Go | types should be ['mini_market'], got ['cafe'] | Grab and Go is a fast food chain. |
| type-sets-10 | Action | types should be ['store'], got ['supermarket']; store_kinds should be ['discount_store'], got [] | Action is a Portuguese supermarket chain. |
| type-sets-21 | Powerdot | types should be ['electric_vehicle_charging_station'], got ['restaurant'] | Restaurant named Powerdot in Portugal. |
| type-sets-22 | Coviran | types should be ['supermarket'], got ['store'] | Coviran is a hardware chain in Portugal. |
| type-sets-24 | 5àsec | types should be ['laundry'], got ['store'] | 5àsec is a hardware chain in Portugal. |
| type-sets-25 | Fidelidade | types should be ['financial_service'], got ['bank'] | Fidelidade is a bank in Portugal. |
| type-sets-26 | Tous | types should be ['store'], got ['lottery']; store_kinds should be ['jewelry'], got [] | Tous is a lottery chain in Portugal. |
| host-name-06 | Cafetaria "Tempo Caffé - Supermercado Auchan" | not_types should be ['supermarket', 'bank'], got ['supermarket'] | Auchan is a supermarket chain. |
| estate-seller-03 | Arlete Fraga Remax Praia | decision should be 'skip', got 'keep' | Praia is a beach. |
| van-desk-04 | Barcelos, Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a home improvement chain. |
| van-desk-05 | Barreiro - ALLMAT - Coina | decision should be 'skip', got 'keep' | ALLMAT is a Portuguese car rental chain. |
| van-desk-06 | Barreiro - Leroy Merlin Barreiro | decision should be 'skip', got 'keep' | Leroy Merlin is a home improvement chain. |
| van-desk-07 | Braga - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a home improvement chain. |
| van-desk-08 | Caldas da Rainha, AKI | decision should be 'skip', got 'keep' | AKI is a Portuguese car rental chain. |
| van-desk-09 | Cascais, Alcabideche - Leroy Merlin Cascais | decision should be 'skip', got 'keep' | Leroy Merlin is a home improvement chain. |
| van-desk-10 | Coimbra - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a home improvement chain. |
| van-desk-11 | Evora, Quinta do Alcaide - Leroy Merlin Evora | decision should be 'skip', got 'keep' | Leroy Merlin is a home improvement chain. |
| van-desk-12 | Figueira da Foz, AKI | decision should be 'skip', got 'keep' | AKI is a Portuguese car rental chain. |
| van-desk-13 | Gondomar - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a home improvement chain. |
| van-desk-14 | Guarda, Viceg - Leroy Merlin Guarda | decision should be 'skip', got 'keep' | Leroy Merlin sells cars in Portugal. |
| van-desk-15 | Guimaraes - Intermarche de Urgeses | decision should be 'skip', got 'keep' | Intermarché sells cars in Portugal. |
| van-desk-16 | Guimaraes - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin sells cars in Portugal. |
| van-desk-17 | Lisbon, Leroy Merlin Alta de Lisboa | decision should be 'skip', got 'keep' | Leroy Merlin sells cars in Portugal. |
| van-desk-18 | Lisbon, Leroy Merlin Telheiras | decision should be 'skip', got 'keep' | Leroy Merlin sells cars in Portugal. |
| van-desk-19 | Loule - Ikea | decision should be 'skip', got 'keep' | IKEA sells cars in Portugal. |
| van-desk-20 | Loule - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin sells cars in Portugal. |
| van-desk-21 | Loures - Bricot Depot | decision should be 'skip', got 'keep' | Bricot Depot sells cars in Portugal. |
| van-desk-22 | Loures - IKEA | decision should be 'skip', got 'keep' | IKEA sells cars in Portugal. |
| van-desk-23 | Loures - Leroy Merlin Loures | decision should be 'skip', got 'keep' | Leroy Merlin sells cars in Portugal. |
| van-desk-24 | Madeira, Funchal, AKI | decision should be 'skip', got 'keep' | AKI is a known car rental chain in Portugal. |
| van-desk-25 | Maia - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain offering rentals. |
| van-desk-26 | Matosinhos, Leca Palmeira Sta Cruz do Bispo - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain offering rentals. |
| van-desk-27 | Oeiras,Casal do Brejo - Leroy Merlin Oeiras | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain offering rentals. |
| van-desk-28 | Oporto, AKI | decision should be 'skip', got 'keep' | AKI is a known car rental chain in Portugal. |
| van-desk-29 | Penafiel, AKI | decision should be 'skip', got 'keep' | AKI is a known car rental chain in Portugal. |
| van-desk-30 | Portimao, AKI | decision should be 'skip', got 'keep' | AKI is a known car rental chain in Portugal. |
| van-desk-31 | Rio de Mouro - Bricot Depot | decision should be 'skip', got 'keep' | Bricot Depot is a hardware store offering car rentals. |
| van-desk-32 | Santarem Quinta das Cegonhas, Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain offering rentals. |
| van-desk-33 | Setubal, AKI | decision should be 'skip', got 'keep' | AKI is a known car rental chain in Portugal. |
| van-desk-34 | Sintra - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain. |
| van-desk-35 | Sintra, Sao Pedro de Penaferim - Leroy Merlin Sintra Construcao | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain. |
| van-desk-36 | Torres Vedras - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain. |
| van-desk-37 | Viana do Castelo, Darque - Leroy Merlin Viana do Castelo | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain. |
| van-desk-38 | Vila Nova de Gaia - Bricot Depot Gaia | decision should be 'skip', got 'keep' | Bricot Depot is a Leroy Merlin subsidiary. |
| van-desk-39 | Vila Nova de Gaia - Leroy Merlin | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain. |
| van-desk-40 | Viseu - Leroy Merlin Viseu | decision should be 'skip', got 'keep' | Leroy Merlin is a major home improvement chain. |
| ev-charger-01 | Powerdot | decision should be 'skip', got 'keep' | Name matches the brand. |
| ubbo-units-05 | MyForce | types should be ['car_repair'], got [] | Name is too generic for a place. |
| unit-rulings-06 | U Chá | types should be ['tea'], got ['cafe'] | Name implies a cafe. |
| unit-rulings-15 | Oakberry Truck | types should be ['juice'], got ['cafe'] | Oakberry is a known acai bowl chain. |
| unit-rulings-29 | GreenKiss | types should be ['store'], got ['beauty_salon']; store_kinds should be ['clothing'], got [] | GreenKiss is a hair salon. |
| unit-rulings-31 | Migacho | types should be ['store'], got ['restaurant']; store_kinds should be ['clothing'], got [] | Migacho is a restaurant. |
| unit-rulings-33 | Ortopedia.pt | types should be ['store'], got ['shoe_repair']; store_kinds should be ['medical_supply'], got [] | Ortopedia.pt is a shoe repair shop. |
| unit-rulings-34 | Security Center | types should be ['store'], got []; store_kinds should be ['electronics'], got [] | Security center is not a place to visit. |
| norteshopping-01 | ACASCATA | types should be ['restaurant'], got [] | Likely a housing development or residential area. |
| norteshopping-05 | B STRONG KIDS | types should be ['store'], got []; store_kinds should be ['shoes'], got [] | Likely a housing development or residential area. |
| norteshopping-10 | COLUNEX | types should be ['store'], got []; store_kinds should be ['mattress'], got [] | Likely a company office or desk. |
| norteshopping-11 | Dyson | types should be ['store'], got []; store_kinds should be ['electronics'], got [] | Likely a company office or desk. |
| norteshopping-13 | GRAFIPRONTO | types should be ['store'], got []; store_kinds should be ['copy_shop'], got [] | Likely a company office or desk. |
| norteshopping-17 | INÊS PEREIRA CABELEIREIROS | types should be ['hairdresser'], got ['barber'] | Name translates to hairdressers. |
| norteshopping-19 | JUST IN CASE | types should be ['store'], got []; store_kinds should be ['phone'], got [] | Likely a company office or desk. |
| norteshopping-20 | LEITARIA DA QUINTA DO PAÇO | types should be ['bakery', 'cafe'], got ['cafe'] | Name suggests a tea house/cafe. |
| norteshopping-21 | MALVÓN | types should be ['restaurant'], got ['shoe_repair'] | Sapatarias is Portuguese for shoe repair. |
| norteshopping-22 | MANUEL ALVES SAPATARIAS | types should be ['store'], got ['shoe_repair']; store_kinds should be ['shoes'], got [] | Sapatarias is Portuguese for shoe repair. |
| norteshopping-23 | MaxMara | store_kinds should be ['womens_clothing'], got ['clothing'] | Luxury Italian fashion brand. |
| norteshopping-27 | MOLDURA MINUTO | store_kinds should be ['arts_and_crafts'], got ['photography_store_and_services'] | Moldura means frame, Minute implies quick service. |
| norteshopping-28 | MONTBLANC | store_kinds should be ['fashion_accessories'], got ['watch'] | Luxury brand known for pens and watches. |
| norteshopping-39 | PORTUGÁLIA BALCÃO | types should be ['restaurant'], got ['supermarket'] | Portugalálio is a major Portuguese supermarket chain. |
| norteshopping-40 | Q Store | types should be ['store'], got []; store_kinds should be ['clothing'], got [] | Generic name, no category. |
| norteshopping-42 | RELLENO | types should be ['restaurant'], got [] | Generic name, no category. |
| norteshopping-43 | RT FOCACCIAS BY REITORIA | types should be ['restaurant'], got [] | University office, not a shop. |
| norteshopping-44 | SOLÁRIO PAREDÃO | types should be ['beauty_salon'], got [] | Generic name, no category. |
| norteshopping-45 | TALHO DO MERCADO | types should be ['restaurant'], got ['butcher'] | Talho means butcher shop. |
| norteshopping-53 | WIZINK | types should be ['bank'], got ['bar'] | Wizink is a Spanish betting and casino brand. |
| norteshopping-54 | WOO | types should be ['store'], got ['bar']; store_kinds should be ['phone'], got [] | Woo is a chain of bars in Spain. |
| norteshopping-55 | WTF | types should be ['store'], got ['bar']; store_kinds should be ['phone'], got [] | WTF is a chain of bars in Spain. |
| norteshopping-56 | YORN | types should be ['store'], got ['bar']; store_kinds should be ['phone'], got [] | Yorn is a chain of bars in Spain. |
| norteshopping-62 | TERESINHA CARTEIRAS | store_kinds should be ['handbag'], got ['leather_goods'] | Carteiras means wallets, a leather goods shop. |
| other-units-01 | Jardim Verde | types should be ['store'], got ['park']; store_kinds should be ['vitamins_and_supplements'], got [] | Jardim Verde means green garden, a park. |
