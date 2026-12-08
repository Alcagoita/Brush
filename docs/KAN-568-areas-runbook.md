# KAN-568 — areas on served places: runbook

Every served place can carry `area_id`, the smallest named area it sits in
("Belém", "Alcobaça"). The `area` table holds the names; `area_cell` maps a
geohash-6 cell to an area. Portugal only. Overture divisions are the source.

## Who fills `area_id`

| Row arrives by | Gets its area from |
|---|---|
| Bulk import (Overture, mall tenants, MULTIBANCO, OSM gaps) | the area job, after the import |
| Community place approved one at a time | `area_cell`, at insert (NULL if the cell is unknown) |
| Moderator-added curated place | the area job, after the fact |

A row never loses an area by an import: the job and every update it writes are
guarded with `area_id IS NULL`.

## After any import: run the job again

New rows have `area_id = NULL`. Run a dry run, look at it, then emit. Both
read only served rows without an area, so a re-run touches the new rows and
nothing else.

1. `POST /internal/area-assign/start` with `{"countryCode":"PT","mode":"dry_run","release":"<divisions release>"}`.
   Authenticated with `X-Build-Secret`. Returns `runId`.
2. `GET /internal/area-assign/status?runId=…` until `status` is `done`.
   Check `counts` (no `failed`) and `emptiest` (scopes with the most places left without an area).
3. `POST /internal/area-assign/start` with `{"countryCode":"PT","mode":"emit","sourceRunId":"<runId>"}`.
   The emit applies exactly what the dry run decided, on the dry run's release.
4. `POST /internal/area-assign/cancel` with `{"runId":…}` stops a run.

Only one run per country at a time. The cron (every 5 minutes) starts the next
batch of scopes; a batch is 12 geohash-4 cells. The reports are in R2 under
`reviews/kan-568/area-assign/`.

## What to look at in a dry run

- `left_empty` is places inside no area and farther than 150 m from one. A few is normal (sea, border). A whole scope of them means the divisions release is missing that region.
- `nearest` is places that took the nearest area within 150 m because they sat just outside a polygon.
- Big cities split into districts, towns are one area. The rules are in `cloudflare/src/areaGranularity.json`.

## Changing the divisions release

Rows that already have an area keep it. A new Overture divisions release does
not re-assign them. The dry run reads only places with no area, so a re-derive
has an order, and it leaves those places without an area until the emit is done:

1. Save the current assignments for the scope first, so a rejected review can be
   undone: `SELECT <id column>, area_id FROM <table> WHERE geohash >= '<cell>' AND
   geohash < '<cell>~' AND area_id IS NOT NULL`, kept outside the repo.
2. Clear `area_id` for the scope (a reviewed operator step). From here those places
   show no area; nothing in the app breaks, it falls back as it does for any place
   without one.
3. Dry run the scope (start it with `scopeKeys`), then read the status and the
   `emptiest` list.
4. Approve and emit. If the review rejects the result, restore the saved
   assignments from step 1 with a guarded update (`WHERE area_id IS NULL`), change
   the rules, and start again from step 2.

## Limits the job respects

D1 reads and writes go through the internal endpoint: IN lists of at most 150
ids, at most 50 statements per request, 3 tries on a transient error, and a
429 means stop, not retry.
