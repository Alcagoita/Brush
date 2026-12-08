# KAN-529 — design note: `POST /poi/areas`

Status: **for review. No endpoint code is written until this is agreed.**

Replaces the first note (PR #505), which was written before KAN-568. That note
chose a geohash grid because the registry had no neighbourhood names. It does
now: every served place carries an `area_id`, and `area` holds ~357 Portuguese
areas (small town = concelho, big city = districts such as Belém).

The question the route answers: within `reach` metres of a point, which areas hold
the chosen place types close to each other? The phone cannot answer it (it holds
about 5 km around the user), and `POST /poi/nearby` answers a different question.

## Measured (production D1, read-only, 2026-12-05)

- Raw rows for five types in a Greater Lisbon box, joined through
  `overture_poi_type`: 857 ms and 40,770 rows read for one request (first note).
  The cost is the query, not the clustering. Per-request raw reads are out.
- Primary types summed per area, all Portugal: **14,385 (area, type) rows**
  covering 213,965 places, computed in 301 ms. So an area × type summary is tiny:
  it fits one indexed read per request.

## 1. What an area is

**An `area` row (KAN-568), as served.** Its name is the Overture name the Lantern
already shows ("Belém", "Alcobaça"), its centre is `area.lat/lng`. No grid, no
clustering, no reverse geocoding. Same definition as the Lantern, so a name the
user sees on one screen is the name they see on the other.

## 2. Where the answer is computed

**A summary table, rebuilt with the area job, read per request:**

```sql
CREATE TABLE area_type (
  area_id  TEXT NOT NULL REFERENCES area(area_id),
  poi_type TEXT NOT NULL,
  members  INTEGER NOT NULL,
  lat      REAL NOT NULL,   -- the member nearest the area's centre
  lng      REAL NOT NULL,
  PRIMARY KEY (area_id, poi_type)
) WITHOUT ROWID;
```

- Built from the served set only (`retired_in_release IS NULL`, not hidden by
  `poi_source_correction`, curated `status = 'active'`, multibanco for its types),
  so it never disagrees with nearby.
- Request: select areas inside the `reach` box (`idx_area_country_geo`), join
  `area_type` for the requested types. Rows read are about (areas in box ×
  types), a few hundred. The Worker computes `found`, `missing`, `distance`
  (request point to `area.lat/lng`) and `span`.
- `span` is the largest distance between the chosen types' representative points
  in the area. Representatives are the members nearest the area's centre, not true
  nearest pairs: a stated approximation; the response never claims more.
- Kept current two ways. A place added or removed one at a time (approved
  submission or removal) refreshes its own area at once (`refreshAreaTypes`): types
  with no served member left disappear, the others get a new count and
  representative. A bulk change (an import, an area job emit, a cleanup such as
  KAN-571) re-runs `area_type_build.sql`. Never per request.
- **Measured before the route PR:** p95 on the built table, Lisbon, three types,
  budget under 2 s.

## 3. Coverage

Areas exist for Portugal only. A point with no area inside `reach` returns
`{ "areas": [] }`. Never a third-party fallback; an empty list is a complete answer.

## 4. Limits

`reach` 1 000 to 50 000 m (above is clamped); `types` 1 to 8 distinct (more is a
400); `limit` 1 to 5, default 3; p95 under 2 s. Authenticated like `/poi/nearby`;
unknown body fields ignored.

## 5. Types the registry does not hold

A type with no `area_type` row in an area is in that area's `missing`. A type the
registry has never held (Nature and Landmarks before KAN-408 / KAN-410) is in
every area's `missing`. Never an error, never dropped.

## Response

`id`, `name`, `city`, `lat`, `lng`, `distance`, `found`, `missing`, `span`, and a top-level `hasMore`. The request may carry `exclude` (area ids already shown) so "other areas" never repeats one. No rating,
popularity, review, price, sponsor or ranking field, now or later. A test asserts
the exact keys.

## Measured on the built table (production D1, 2026-12-05)

`area_type` built: 17,648 rows, 356 areas, 101 types (secondary types included).
The route's query for Lisbon, a 15 km reach and three types: 102 rows returned,
**2.4 ms in D1** (18,551 rows read, a scan of the small table). Far inside the 2 s
budget. End-to-end timing needs the Worker deployed.

## For the owner

1. **A district can be big.** A concelho (small town) can span many kilometres, so
   "close together" inside it can mean 5 km. `span` tells the truth and the client
   words it; the route does not hide it. Accept, or cap by `span` server-side?
2. **Secondary types.** Whether `area_type` counts only the primary type or every
   type a place carries (`overture_poi_type`, 374 ms to read live earlier) is
   decided at build: proposal is every type, same as nearby matches today.
3. **Areas with places but no area_id** (not Portugal, or the 150 m rule left them
   out) are invisible to this route. Same as the Lantern.

## KAN-528 follow-up: the tightest group, not the area's centre (2026-12-06)

`span` used to be measured between each type's member nearest the area's centre, which
overstated the spread in big areas (Oeiras 1.7 km, Cascais 1.9 km, where the tightest real
café + playground + landmark group is 82 m and 132 m). Now the route reads the shortlist
from `area_type`, then the chosen kinds' places in the 30 best areas (one indexed query,
about 3,000 rows, 90 to 330 ms on production) and finds the tightest group in each:
anchored on the rarest kind, nearest place of every other kind. A group wider than
`AREAS_WALK_LIMIT_M` (1,000 m) is not "close together": the kind that spreads it most
drops out and is named in `missing`. `lat`/`lng` are the group's centre, `distance` is to
it, `span` is its true widest gap. The app still shows the area's name only. The order
rule is unchanged: fewest missing, then nearest.
