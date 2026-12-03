# KAN-545 — tier D: websites

Tier D: last OSM edit before 2024, has contact details. 93 rows (91 restaurant + 2 fast food). 18 list a real website; checked 2026-12-02 (one GET each, user agent brush-extraction/1.0).

| OSM | name | website | result | decision |
|---|---|---|---|---|
| [node/10871063095](https://www.openstreetmap.org/node/10871063095) | Quinta do Alto | https://www.quintadoalto.com/ | live, names the place | dropped: event venue |
| [node/10993181172](https://www.openstreetmap.org/node/10993181172) | O Lanche | https://lanche.eu/ | <urlopen error [Errno 8] nodename nor servname provided, or not known> | dropped: domain gone |
| [node/11278183508](https://www.openstreetmap.org/node/11278183508) | Restaurante Falesia | https://3hb.com/en/home/3hb-falesia-garden/restaurantes-e-bares/ | live, names the place | written (0121) |
| [node/1305397452](https://www.openstreetmap.org/node/1305397452) | Casa da Pedra | https://www.uc.pt/sasuc/apoios/alimentacao/unidades-alimentares/centro-cultural-casa-da-pedra/ | HTTP Error 403: Forbidden | dropped: site blocked the check, no evidence of its own |
| [node/2323757743](https://www.openstreetmap.org/node/2323757743) | Pimenta Preta | https://www.pestana.com/de/pestana-palm-gardens/pages/restaurants.aspx | The read operation timed out | dropped: site blocked the check, no evidence of its own |
| [node/2437251104](https://www.openstreetmap.org/node/2437251104) | Herdade do Regato | http://www.herdadedoregato.com/ | live, names the place | dropped: event venue |
| [node/3686195757](https://www.openstreetmap.org/node/3686195757) | A Casa do Cura | https://www.acasadocura.com/ | live, names the place | written (0121) |
| [node/4352376790](https://www.openstreetmap.org/node/4352376790) | Torre da Naia | https://www.torredanaia.com/ | live, names the place | dropped: event venue |
| [node/5250314934](https://www.openstreetmap.org/node/5250314934) | Restaurante Corazón de Las Arribes | https://hotel.corazondelasarribes.com/restaurante-arribes.asp | live, names the place | written (0121) |
| [node/8063469669](https://www.openstreetmap.org/node/8063469669) | Mesón da Lamprea | https://www.mesondalamprea.com/ | live, names the place | written (0121) |
| [relation/11842901](https://www.openstreetmap.org/relation/11842901) | Pousada do Crato | https://www.pousadas.pt/historic-hotels-portugal/en/pousadas/alentejo-hotels/pousada-do-crato/flor-da-rosa/pages/home.aspx | live, names the place | written (0121) |
| [way/1146038834](https://www.openstreetmap.org/way/1146038834) | Cadafaz Restaurante & Sky Lounge | https://www.gaviaonaturevillage.com/ | live, names the place | written (0121) |
| [way/143294117](https://www.openstreetmap.org/way/143294117) | Cantina do Polo II | https://www.uc.pt/sasuc/apoios/alimentacao/unidades-alimentares/complexo-alimentar-polo-ii/ | HTTP Error 403: Forbidden | dropped: site blocked the check, no evidence of its own |
| [way/143755016](https://www.openstreetmap.org/way/143755016) | a Cornelia | https://www.igogo.pt/restaurante-a-cornelia/ | <urlopen error timed out> | dropped: site blocked the check, no evidence of its own |
| [way/439755509](https://www.openstreetmap.org/way/439755509) | Santa Rita | http://www.hotel-santarita.com/ | <urlopen error [Errno 8] nodename nor servname provided, or not known> | dropped: domain gone |
| [way/482026629](https://www.openstreetmap.org/way/482026629) | Octávio dos Leitões | http://www.restauranteoctaviodosleitoes.com | <urlopen error [Errno 8] nodename nor servname provided, or not known> | dropped: domain gone |
| [way/698896896](https://www.openstreetmap.org/way/698896896) | O Pavão | http://opavao-salaofestas.pt | live, but now a betting page | dropped: domain taken over (betting) |
| [way/85957940](https://www.openstreetmap.org/way/85957940) | SORA Beach Bar - Restaurant | https://sorabeach.com/ | <urlopen error [Errno 8] nodename nor servname provided, or not known> | dropped: domain gone |

The other 75 have only a phone, opening hours or a Facebook/Instagram page: no check possible from the web. They are dropped: tier D without a website, no evidence of their own (`decisions.md`). The tier C sample (`sample-tier-c.md`) was not used to decide them: a sample can rule a group out, never clear it.

Of the 6 written by 0121, 5 had no cuisine tag and were withdrawn by 0122 (`no-cuisine-tag-tier-d.md`); Cadafaz stays served.
