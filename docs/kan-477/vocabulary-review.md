# KAN-477 — the place-type dictionary against the catalog

Measured 2026-11-29 on develop after KAN-476: 91 catalog types, 98 dictionary keys.
The ticket's 33 is now 31 — `barber` and `hairdresser` were fixed by KAN-475, and
KAN-476 added `locksmith` with its entry.

The dictionary is what the place picker searches and what it saves as the task's
place. A catalog type missing from it cannot be asked for. A key outside the
catalog either is a second spelling of one of our types, or names nothing we serve.

## A. In the catalog, not in the dictionary (31) — recommend: all reachable

| Group | Types | Why |
|---|---|---|
| Errands | butcher, fishmonger, shoe_repair, phone_repair, clothing_repair, lottery, tobacco, tattoo, tea, juice | Plain errands; title rules already know them |
| Errands that today hide behind a Google spelling | gas, post, clinic, bus, ice_cream, salon | Reachable only as `gas_station`, `post_office`, … — see B1 |
| Nature and landmarks | viewpoint, waterfall, lake, mountain, island, surf_spot, hot_spring, nature_preserve, lighthouse, marina, plaza, theatre, music_venue, river, bridge | KAN-408 decided these are taggable "exactly like pharmacy" (2026-08-25); the dictionary never caught up. Includes bridge and river, which the ticket doubted — the KAN-408 ruling covers them |

## B. In the dictionary, not in the catalog (38)

Each asked through `GET /poi/nearby`, central Lisbon, 3 km.

### B1. Google spellings of our types (10) — recommend: replace with our key

They return places (all served under our type), but the picker saves the Google
key as the task's place. The offline cache and centre inventory know only our
key, so these tasks find nothing offline — the `hair_care` bug KAN-475 fixed.

| Key today | Places returned | Replace with |
|---|---|---|
| `gas_station` | 27 | `gas` |
| `post_office` | 50+ | `post` |
| `coffee_shop` | 50+ | `cafe` (already in the dictionary: drop the duplicate) |
| `grocery_store` | 50+ | `supermarket` (already in: drop) |
| `fitness_center` | 50+ | `gym` (already in: drop) |
| `pub` | 50+ | `bar` (already in: drop) |
| `ice_cream_shop` | 50+ | `ice_cream` |
| `beauty_salon` | 50+ | `salon` |
| `bus_station` | 9 | `bus` |
| `doctor` | 0 | `clinic` |

Tasks already saved with one of these keys are read as our type, the way
KAN-475 reads `hair_care` as `hairdresser`. Stored data is not changed.

### B2. Names nothing we serve (28) — recommend: remove from the picker

Zero places, except `car_repair` (1). Most are categories the import rejects on
purpose: medical by KAN-412 (`dentist`, `hospital`, `medical_lab`,
`physiotherapist`), lodging and vehicles by KAN-431 (`hotel`, `lodging`,
`car_dealer`, `car_repair`).

accounting, airport, car_dealer, car_repair, city_hall, convenience_store,
courthouse, dentist, embassy, ferry_terminal, fire_station, hospital, hotel,
liquor_store, local_government_office, lodging, medical_lab, movie_rental,
parking, physiotherapist, police, primary_school, shopping_mall, subway_station,
taxi_stand, train_station, transit_station, university

Offering them sends a user to a search that can only come back empty.
`convenience_store` is worth a note: the app's type is `mini_market`, which is
already in the dictionary.

## C. The test

Every catalog type has a dictionary entry or a reasoned exclusion; every
dictionary key is a catalog type. A new type without an entry fails CI.
`haircut` counts: it is a catalog search type.

## D. The two KAN-439 questions

* **pawn** — a `store_kind` on 13 rows, not offered by the store picker either.
  Recommend: no new type; add `pawn` to the store subtypes later if it keeps
  showing up. One unit (UBBO's Gold Suisse) is thin evidence.
* **barber vs hairdresser in the catalog** — done in KAN-475.

## Done (owner approved A, B and C, 2026-11-29)

* `scripts/generate-poi-dictionaries.mjs` now builds the dictionary from
  `POI_CATALOG` and `COPY.poiCatalog` (en and pt-PT) — the same labels the rest
  of the app shows. It no longer reads `SUPPORTED_GOOGLE_PLACE_TYPES` (that list
  still drives area downloads, untouched). Result: 91 entries, exactly the catalog.
* B1: the 10 Google spellings are gone from the picker. Tasks saved with them
  are read as our type (`LEGACY_TASK_POI`, `src/services/firestore/tasks.ts`).
  Their old labels ("Gas station", "Beauty salon", "Bus stop", "Doctor") stay
  findable as search words on our type.
* B2: the 28 dead keys are gone from the picker. A task saved with one still
  shows a readable label (`localPoiLabel` falls back to `placeTypeLabel`).
* C: `__tests__/constants/poiDictionary.test.ts` — every catalog type is in the
  dictionary or excluded with a reason, nothing outside the catalog is, and
  the labels match `COPY.poiCatalog` in both languages.

## Verified through the API

`GET /poi/nearby`, all 91 types: 84 return places within 4.5 km of central
Lisbon. The other 7 return places where they exist — aquarium (Oceanográfico),
bowling alley, clinic, island, mini-market, waterfall (25 Fontes), zoo
(Zoomarine). Odivelas Parque 200 m: 109 rows, as after KAN-476.

Data notes for later, not this ticket: `clinic` has 16 rows nationally (the
KAN-412 medical exclusions) and one of them is `LOULÉ MAR SHOPPING`;
`island`'s nearest row is a company, `Ilheugest`.
