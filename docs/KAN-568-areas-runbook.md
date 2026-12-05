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
not re-assign them. To re-derive, clear `area_id` for the scope (a reviewed
operator step) and run the job again; do not do it without a dry run first.

## Limits the job respects

D1 reads and writes go through the internal endpoint: IN lists of at most 150
ids, at most 50 statements per request, 3 tries on a transient error, and a
429 means stop, not retry.
