# KAN-529 — design note: `POST /poi/areas`

Status: **for review. No endpoint code is written until this is agreed.**

The question the route answers: within `reach` metres of a point, which areas hold
the chosen place types close to each other? The phone cannot answer it (it holds
about 5 km around the user), and `POST /poi/nearby` answers a different question.

## What was measured (production D1, read-only, 2026-12-04)

Greater Lisbon box, about 31 × 29 km, five types:

| Type | Rows |
|---|---|
| cafe | 2,151 |
| historical_landmark | 442 |
| park | 312 |
| museum | 165 |
| playground | 70 |

- Pulling the raw rows for those types in that box, joined through
  `overture_poi_type`: **857 ms in D1 and 40,770 rows read for one request.**
  The type index is not bounded by position, so D1 reads far more than it returns.
- Moving the result into the Worker and clustering about 3,000 points is cheap
  (well under 50 ms). The cost is the query, not the clustering.
- Reading about 40k rows per request, for every user, every time the Go out sheet
  asks, is the wrong cost shape. It also leaves no room for the 2 s p95 budget
  once D1 is busy.

## 1. What an area is

**A fixed grid cell, geohash precision 6 (about 1.2 km × 0.6 km), and an area is
a cell with its eight neighbours** (about 3.6 × 1.8 km). Why:

- Stored settlement polygons do not exist. `place` holds one bounding box per
  settlement, so Lisbon is one box: "Lisboa" cannot be told apart from "Belém".
- A grid is precomputable, stable between requests, and matches the geohash
  the registry already uses everywhere.
- Clustering on the fly needs the raw rows (the cost above) and gives areas
  whose edges move from one request to the next.

A 3 × 3 window is what the client's "a short walk apart" means: any two members
inside it are at most about 3 km apart, and `span` reports the real figure.

## 2. Where the answer is computed

**A summary table built with the place build, read per request.** Proposed shape:

```sql
CREATE TABLE area_cell_type (
  cell      TEXT NOT NULL,   -- geohash, precision 6
  poi_type  TEXT NOT NULL,
  members   INTEGER NOT NULL,
  lat       REAL NOT NULL,   -- the member nearest the cell's own centre
  lng       REAL NOT NULL,
  PRIMARY KEY (cell, poi_type)
) WITHOUT ROWID;
```

- Built from `overture_poi` + `overture_poi_type` + `curated_poi` (+ `multibanco_poi`
  for the types it carries), served rows only: `retired_in_release IS NULL`, not
  hidden by `poi_source_correction`, curated `status = 'active'`. Same served set
  as nearby, so the two never disagree.
- A request reads only the cells inside the box for the requested types:
  `WHERE poi_type IN (…) AND cell BETWEEN ? AND ?` per geohash prefix covering the
  box. The primary key makes it an index range, so rows read are close to rows
  returned. Estimate for the Lisbon box and three types: a few thousand rows
  (distinct cells, not places), not 40k. **To be measured on the built table before
  the PR that adds the route; the acceptance figure is p95 under 2 s.**
- The Worker groups those rows into 3 × 3 windows, computes `found`, `missing`,
  `span` (largest distance between the chosen types' representative points
  inside the window), `distance` from the request point to the window's centre,
  and returns at most `limit`.
- `span` from representatives is the distance between the points nearest each
  cell's centre, not between true nearest members. It is a stated approximation
  and the response never claims more.

Refresh: rebuilt when a country's places are rebuilt (the existing place-build
hook), never per request.

## 3. Coverage

A point with no cells inside `reach` returns `{ "areas": [] }`. The route never
calls a third-party search and never falls back to another source. An empty list
is a complete answer, as everywhere in the POI chain.

## 4. Limits

- `reach`: 1 000 to 50 000 m; above is clamped to 50 000.
- `types`: 1 to 8, distinct; more than 8 is a 400.
- `limit`: 1 to 5, default 3.
- Budget: p95 under 2 s, measured on the built table with Lisbon and three types.
- Authenticated like `/poi/nearby`. Request body is validated; unknown fields are ignored.

## 5. Types the registry does not hold

A requested type with no cells anywhere in the box (or no such type at all) is
listed in every area's `missing`. It is never an error, and it is never silently
dropped. Nature and Landmarks types (KAN-408 / KAN-410) behave the same way until
their rows land.

## Open for the owner

1. **Area names.** The registry has no neighbourhood names. In Belém,
   `overture_candidate.locality` is "Lisboa" for 381 of 396 rows. So the route can
   name an area "Lisboa", not "Belém". Options:
   - **A.** Name by locality (city level). Cheap, honest, and the client can show
     it as "Lisboa" until a better source exists.
   - **B.** Import neighbourhood names from OSM (`place=suburb|quarter|neighbourhood`,
     ODbL, cacheable) as its own ticket, then name each cell by the nearest one.
     Gives "Belém", costs an import and attribution in Settings.
   - **C.** No name in the response; the client reverse-geocodes the area centre
     (Nominatim, as the Lantern does). The ticket says no reverse geocoding per
     request, so this needs your decision.
2. **Grid size.** Precision 6 cells in a 3 × 3 window. A smaller area (precision 7,
   150 m cells) would give tighter "same street" results but a table about 30
   times larger. Not proposed.
3. **Brand and opening hours** stay out, per the ticket. The table carries type only.

## What the response can carry

`name`, `lat`, `lng`, `distance`, `found`, `missing`, `span`. No rating,
popularity, review, price, sponsor or ranking field, now or later. A test asserts
the exact keys.
