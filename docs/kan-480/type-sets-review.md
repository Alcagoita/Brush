# KAN-480 — one type set per brand, in every branch

Owner, 2026-10-08: "We can have multiple types for a brand, we just need for them
to be same in every occurrence." Measured in production 2026-11-29. **For the
owner to rule** — the recommendation column is evidence-based, never a vote:
Nespresso's right answer is its minority type.

## The real rate

* By **brand** (the brand dictionary, 222 brands served): **16** hold more than one type set, 1,975 rows.
* By **name** without a brand: 3,568 of 9,657 repeated names hold more than one set, but almost all are
  different businesses sharing a common name ("Café Central", "Igreja Matriz",
  "O Tasco") — not a chain, nothing to make consistent. Of names with 15+ rows,
  about 25 are real chains; they are below.

## A. Rulings already made in KAN-439 — apply to every branch

| Brand | Today | Every branch becomes |
|---|---|---|
| Nespresso | café 9, store/coffee_supplies 8, supermarket 2, restaurant 1 | store + coffee_supplies |
| Santini | ice cream 6, butcher 1 | ice cream |
| Wiñk | spa 3, pharmacy 1, store 1 | nail salon |
| Pluricosmética | store/beauty 21, spa 1 | store + beauty |
| Casa da Sorte | lottery 1, restaurant 1 | lottery |
| Laranjinha | café, restaurant, school, store/clothing — 1 each | store + childrens_clothing |
| Maria Croissant | bakery 1, café 1 | bakery + café |
| Padaria do Bairro | bakery 6 | bakery + café |

## B. Brand-dictionary brands that split

| Brand | Today | Recommendation | Why |
|---|---|---|---|
| Auchan | supermarket 506, gas 25 | **varies by branch — keep** | the fuel station and the hypermarket are two places, each typed right |
| Intermarché | supermarket 301, gas 16 | **varies by branch — keep** | same |
| Minipreço | supermarket 313, + fishmonger 1 | supermarket | a fish counter is not a fishmonger |
| Worten | phone_repair+store 166, store 1 | phone_repair + store | KAN-411: repairs phones in store |
| Fnac | phone_repair+store 39, store 7 | phone_repair + store | KAN-411 |
| iServices | phone_repair+store 26, phone_repair 7 | phone_repair + store | KAN-411; sells phones too |
| iStore | store 3, phone_repair+store 1 | phone_repair + store | Apple service in store |
| Chip7 | store 56, phone_repair+store 2 | phone_repair + store | repairs in store |
| MEO | store 239, phone_repair+store 10 | **owner** | operator shops take phones in for repair but send them away — is that the errand? |
| NOS | store 75, phone_repair+store 5 | **owner** | same as MEO |
| Vodafone | phone_repair+store 33, store 13 | **owner** | same as MEO |
| CeX | store 31, phone_repair+store 5 | store | buys and sells second-hand; does not repair |
| Zu | store 41, lottery+store 1 | store | |
| Jeronymo | café 25, restaurant 2 | café | |
| Go Natural | restaurant 10, supermarket 3 | **varies by branch — keep** | two formats: restaurants and grocery stores |
| Primor | store 11, barber+store 1 | store | perfumery |

## C. Chains without a brand set

| Name | Today | Recommendation | Why |
|---|---|---|---|
| Minipreço (no brand) | store/any 275, supermarket 286, + 6 odd (church, cemetery, gas…) | **supermarket + brand Minipreço** | 276 rows a supermarket or Minipreço task misses today |
| Ponto CTT | post 1,171, + 47 typed after the host shop | post | the pickup point is the errand; the host is its own row |
| Loja CTT | post 400, + 11 odd | post | |
| Cacifo Locky | post 531, bank 2, store 2 | post | parcel lockers |
| Western Union | money_transfer 563, + 17 with a host type | money_transfer | |
| L'Oréal Professionnel | spa 452, salon 47 | **owner** — hairdresser? | partner hair salons, listed under the product brand; not spas |
| Redken | spa 195, salon 20, bar 1 | **owner** — hairdresser? | same shape as L'Oréal |
| Powerdot | EV charging 268, restaurant 2, gym 1 | EV charging | |
| Coviran | supermarket 229, store 1 | supermarket | |
| Opticalia | store/optician 56, butcher 1, gas 1 | store + eyewear_and_optician | |
| 5àsec | laundry 56, store 6 | laundry | |
| Fidelidade | financial_service 36, bank 1 | financial_service | insurer |
| Tous | store/jewelry 20, + lottery 1 | store + jewelry | |
| Action | store 17, supermarket 11 | store + discount (kind to confirm) | non-food discount chain |
| Celeiro | store/health_food 19, supermarket 8, restaurant 1 | **owner** | health-food shops; some branches are larger grocers |
| Grab & Go / Grab and Go | supermarket 101, restaurant 25, café 7, bar 1 | **owner** | Galp forecourt shop — supermarket, café, or both? |
| Subway | restaurant 28, bar 1 | restaurant | |
| Avis | car_rental 19, restaurant 1 | car_rental | |
| Recheio | supermarket 17, store 2 | supermarket | cash & carry |
| Meu Super | supermarket 15, store 1 | supermarket | |
| Pizzaria Luzzo | restaurant 19, + bar/café 2 | restaurant | |
| Well's / Wells | pharmacy 116, store 11, + 2 odd | **keep both** | already ruled two businesses at Strada (parapharmacy, optician) |

## D. Why it splits, and how it stays fixed

The promoter types each row from its own Overture category, plus name keywords
that fire on some branches and not others. A correction alone comes back on the
next import (the KAN-475 lesson). Proposal: one reviewed table,
`cloudflare/src/brandTypeSets.json` — brand → its type set (and store kind) —
that the promoter applies to every branch, the way `COUNTER_CHAIN_TYPES` does for
the key counters (KAN-476). Every ruling above lands there and in the migration.

## E. Ponto CTT and Cacifo Locky — here or KAN-478?

Here. KAN-478's desks were not an errand at all; a Ponto CTT is one (send or
collect a parcel), and only its extra types are wrong.
