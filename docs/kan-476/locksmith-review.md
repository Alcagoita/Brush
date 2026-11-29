# KAN-476 — keys and locks in the registry

Read from production D1 on 2026-11-29. Written by `cloudflare/migrations/0107_kan476_locksmith.sql`; nothing here is applied yet.

**Before:** no row anywhere was typed `locksmith`. Key shops were typed whatever was nearest: `shoe_repair` for the mall units (KAN-439's stopgap), and for Overture rows whatever Meta filed them under.

**After:** 15 Overture rows and 18 curated units answer a locksmith search.

| Change | Rows |
|---|---|
| Served Overture rows retyped | 6 |
| Pending Overture candidates promoted | 9 |
| Pending candidate rejected | 1 |
| Left pending | 1 |
| Curated units retyped or given a second type | 18 |

## The rule

* **The key-counter chains decide their own types** on every branch, as KAN-448 ruled for store chains: Chaviarte is `locksmith`; Mister Minit and Bota Minuto are `shoe_repair` + `locksmith`. Their types replace Overture's category, which was wrong for four of them.
* **A name adds `locksmith`** when it says `fechaduras` (plural only), `locksmith`, `cópia de chaves`, `duplicação de chaves`, or names Fichet, PowerChav or Duplichaves. The category still comes first: a hardware store that cuts keys stays a store, with locksmith after it.
* **Never matched:** `chaves` (a town and a surname), `chaveiro` (pt-BR, and a surname here: *Deomilio Francisco Chaveiro*, *Alice Chaveiro*), the singular `fechadura` (*Café Fechadura*, a rock-art station).
* **Rejected:** `auto_manufacturers_and_distributors` joins KAN-431's vehicle exclusions, so a car-lock factory is not served as a locksmith.

## Served Overture rows retyped

| overture_id | Name | Overture category | Before | After |
|---|---|---|---|---|
| `1462756c-9dbc-4427-8a08-2d3649c18726` | Locksmith Pro | hardware_store | store | store, locksmith |
| `3a61aae7-7a66-4ed1-803f-8ebdeea67538` | Bota Minuto, Atrium Saldanha | shoe_store | store | shoe_repair, locksmith |
| `0e8e7bd5-e984-4d07-912d-21e62f3683e0` | Chaviarte Caldas da Rainha | grocery_store | supermarket | locksmith |
| `94f687d3-a434-4718-8cb3-9d1977452759` | Botaminuto Lagoa- Serviços rápidos de conveniência | convenience_store | supermarket | shoe_repair, locksmith |
| `70e4bbf7-4d1b-4fef-a62b-e1a443c69c5a` | Mister Minit | hardware_store | store | shoe_repair, locksmith |
| `3973e7aa-bf25-4472-aece-72e727fc389e` | Super Rapido Macedo & Costa Chaves e Fechaduras | building_supply_store | store | store, locksmith |

## Pending candidates promoted

| overture_id | Name | Overture category | Types | Why |
|---|---|---|---|---|
| `4bbb4e7e-3ab6-41b5-9aae-ed41c85b846d` | Chaviarte Setúbal | — | locksmith | chain chaviarte: locksmith |
| `8d184c2f-eb9f-4547-aa57-77659fc2c668` | Chaviarte Setubal | corporate_office | locksmith | chain chaviarte: locksmith |
| `36c3c9c2-ae34-47a5-96e2-8efe4bb35817` | Mister Minit | shopping | shoe_repair, locksmith | chain mister minit: shoe_repair+locksmith |
| `28c6493d-85e1-485a-a402-5bbf8dc3a63b` | Duplichaves - Chaves, Fechaduras, Assistência a Portas Blindadas Dierre | automotive_services_and_repair | locksmith | name: locksmith |
| `b76690a4-b71c-4f60-b8bf-ca3a8db74fda` | Chaviarte Santarem | — | locksmith | chain chaviarte: locksmith |
| `65a43142-4fcf-4676-8769-c6be0a9c8674` | FICHET CHAVES DA FOZ, LDA - Portas Blindadas, fechaduras e Cofres. | safe_store | locksmith | name: locksmith |
| `06885059-81f8-4924-a10c-6949e81079d3` | PowerChav Chaves Cofres e Fechaduras | — | locksmith | name: locksmith |
| `6d32b5eb-41e1-4c9d-b5ff-ebd3e1d59b5b` | Chaves e Fechaduras | shopping_center | locksmith | name: locksmith |
| `80f4c562-33f0-4685-a0c1-70900375d69c` | Chaviarte Famalicão | — | locksmith | chain chaviarte: locksmith |

## Rejected

| overture_id | Name | Overture category | Why |
|---|---|---|---|
| `cf6445c0-cd8b-4539-9cc0-fab6644f14cd` | Brose Sistemas de Fechaduras para Automóveis | auto_manufacturers_and_distributors | rejected category: auto_manufacturers_and_distributors |

## Left pending

| overture_id | Name | Overture category | Why |
|---|---|---|---|
| `cc09dfe6-efd9-4b9d-8e69-b467bf622ace` | BotaminutoChaves | shopping | no word break in the name; strict, so not matched |

## Curated units

Mall units follow the rulings in `mall_lists/tenant_type_overrides.json` (updated here; `decisions.md` records the change).

| poi_id | Name | Before | After |
|---|---|---|---|
| `mall:way-1464366473` | BOTA MINUTO | shoe_repair | shoe_repair, locksmith |
| `mall:pt-38.767559--9.099486` | BOTA MINUTO | shoe_repair | shoe_repair, locksmith |
| `mall:way-1465714964` | MISTER MINIT | shoe_repair | shoe_repair, locksmith |
| `mall:way-1528272977` | Mister Minit | shoe_repair | shoe_repair, locksmith |
| `mall:ubbo:mister-minit` | Mister Minit | shoe_repair | shoe_repair, locksmith |
| `mall:amoreiras:botaminuto` | Botaminuto | shoe_repair | shoe_repair, locksmith |
| `mall:norteshopping:chaviarte` | Chaviarte | shoe_repair | locksmith |
| `mall:norteshopping:chaviarte-premium` | CHAVIARTE PREMIUM | shoe_repair | locksmith |
| `mall:norteshopping:point-fort-fichet` | Point Fort Fichet | shoe_repair | locksmith |
| `mall:leiriashopping:chaviarte-express` | Chaviarte Express | shoe_repair | locksmith |
| `mall:braga_parque:mister-minit` | MISTER MINIT | shoe_repair | shoe_repair, locksmith |
| `mall:forum_coimbra:mister-minit` | MISTER MINIT | shoe_repair | shoe_repair, locksmith |
| `mall:alma_shopping:chaviarte` | CHAVIARTE | shoe_repair | locksmith |
| `mall:forum_algarve:mister-minit` | Mister Minit | shoe_repair | shoe_repair, locksmith |
| `mall:mar_shopping_algarve:mister-minit` | Mister Minit | shoe_repair | shoe_repair, locksmith |
| `mall:algarveshopping:mister-minit` | MISTER MINIT | shoe_repair | shoe_repair, locksmith |
| `mall:vasco_da_gama:bota-minuto` | BOTA MINUTO | shoe_repair | shoe_repair, locksmith |
| `osm:node/4140456765` | Casa das Fechaduras de Mem Martins | store | store, locksmith |

## Not in scope

* Locksmiths whose name carries none of the words above (*Chaves da Maia*, *Chaves Ribeiro*, *Chaveiro urgente*) stay as they are. Telling a key shop from a surname or the town needs a person; missing beats wrong.
* OSM `shop=locksmith` elements we have not imported: the KAN-461 gap-fill pipeline is the place for them.
