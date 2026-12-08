"""
KAN-568. The area assignment as a container job.

`MODE=area-assign`, `AREA_ASSIGN_RUN_ID=<run>`. The Worker owns the run and its
scopes (src/areaAssign.ts); this claims a batch of scopes, does each, checkpoints
it, and releases. Cron starts the next batch.

A scope is one geohash-4 cell. Per scope:

Dry run
  * reads the served places in the cell that have no area yet, by the indexed
    `geohash` range and keyset pages of PAGE rows, for the three served tables
    (assign_areas.TABLES: exactly what nearby serves);
  * decides each place's area (assign_areas.compute_assignments: Overture's
    divisions, a small town whole and a big city by district, the nearest area
    within 150 m for a place just outside a polygon);
  * writes the decisions and a summary to R2, and no `area_id` anywhere.

Emit
  * replays the source dry run's decisions for the scope, nothing recomputed:
    the `area` and `area_cell` rows, then `UPDATE ... SET area_id` at most
    IN_LIST ids a statement and WRITE_BATCH statements a D1 request, each with
    `AND area_id IS NULL` so a re-run changes nothing and a place is never moved.

Limits (cloudflare/CLAUDE.md): IN lists of at most 150 ids; three tries on a
transient D1 failure; HTTP 429 is stop.
"""
from __future__ import annotations

import datetime
import gzip
import json
import os
import sys
import time
import traceback
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import assign_areas as aa  # noqa: E402
from classify_and_load import sql_escape  # noqa: E402

# The Worker hands scopes only to a container running at least the version it
# requires (src/areaAssign.ts AREA_ASSIGN_JOB_VERSION). Bump both together.
JOB_VERSION = 2
BATCH_SIZE = 12         # scopes per batch; cron starts the next one
PAGE = 5000
WRITE_BATCH = 50           # the d1.internal limit on statements per request
WRITE_PAUSE_S = 1.0        # between write requests, so a burst does not overload D1
MARGIN_DEG = 0.002      # beyond the cell, so a polygon or a near area across its edge is seen
PREFIX = 'reviews/kan-568/area-assign'
COUNTRY = 'PT'


def key_for(run_id, scope_key, worker_id=None):
    """A dry run writes one report per attempt (`worker_id` in the name), so a worker that lost
    its lease cannot overwrite the report the accepted completion points at."""
    suffix = f'.{worker_id}' if worker_id else ''
    return f'{PREFIX}/{run_id}/{scope_key}{suffix}.json.gz'


def _retry(call, *args):
    """7403/7500 happen on a valid binding: the call, then three retries, then fail with the text. 429 is stop."""
    for attempt in range(4):
        try:
            return call(*args)
        except Exception as error:  # d1_client.D1Error, requests errors
            text = str(error)
            if '429' in text or attempt == 3:
                raise
            # "D1 DB is overloaded ... 10 second window" clears by waiting, not by retrying at once.
            time.sleep(15 * (attempt + 1) if 'overloaded' in text else 2 * (attempt + 1))


def scope_box(scope_key):
    min_lat, min_lng, max_lat, max_lng = aa.geohash_bounds(scope_key)
    return min_lat - MARGIN_DEG, min_lng - MARGIN_DEG, max_lat + MARGIN_DEG, max_lng + MARGIN_DEG


def read_scope_places(d1, scope_key, tables=None):
    """The served places in a cell that still have no area, in keyset pages.
    `tables` limits a narrow follow-up pass to some of the three."""
    places = []
    for table, id_column, served in aa.TABLES:
        if tables and table not in tables:
            continue
        after = ''
        while True:
            rows = _retry(d1.select, (
                f"SELECT {id_column} AS id, lat, lng FROM {table} "
                f"WHERE geohash >= {sql_escape(scope_key)} AND geohash < {sql_escape(scope_key + '~')} "
                f"AND {aa.served_where(served, True)} AND {id_column} > {sql_escape(after)} "
                f"ORDER BY {id_column} LIMIT {PAGE}"))
            places += [dict(row, table=table) for row in rows]
            if len(rows) < PAGE:
                break
            after = rows[-1]['id']
    return places


def decisions_of(result):
    """The part of a computation an emit run needs, as plain JSON."""
    members = {}
    for (table, area_id), ids in result['members'].items():
        members.setdefault(table, {})[area_id] = sorted(ids)
    return {
        'areas': [
            {k: area.get(k) for k in ('division_id', 'subtype', 'name', 'country', 'lat', 'lng', 'city')}
            for area in sorted(result['areas'].values(), key=lambda a: a['division_id'])],
        'members': members,
        'cells': result['cells'],
    }


def summary_of(places, result):
    per_area = {}
    for (_, area_id), ids in result['members'].items():
        per_area[area_id] = per_area.get(area_id, 0) + len(ids)
    names = {a['division_id']: (a['name'], a['subtype']) for a in result['areas'].values()}
    top = sorted(per_area.items(), key=lambda item: -item[1])[:20]
    return {
        'places': len(places), 'assigned': len(places) - result['empty'], 'nearest': result['nearest'],
        'left_empty': result['empty'], 'areas': len(result['areas']),
        'top_areas': [{'name': names[a][0], 'level': names[a][1], 'places': n} for a, n in top],
    }


def dry_run_scope(scope, release, run_id, d1, r2, work_dir, options=None, worker_id=None):
    """`options` ({'nearestMetres', 'tables'}) is a narrow follow-up pass: a wider nearest-area
    radius over some tables. It never writes cells, so it cannot change where a cell points."""
    options = options or {}
    rules = dict(aa.load_granularity(COUNTRY))
    if options.get('nearestMetres'):
        rules['nearest_m'] = min(int(options['nearestMetres']), 1000)
    places = read_scope_places(d1, scope['scopeKey'], options.get('tables'))
    if not places:
        return {'places': 0, 'assigned': 0, 'nearest': 0, 'left_empty': 0, 'areas': 0, 'written': 0}, None
    result = aa.compute_assignments(places, scope_box(scope['scopeKey']), release, rules,
                                    os.path.join(work_dir, f"area-{scope['scopeKey']}"))
    if options.get('nearestMetres') or options.get('tables'):
        result['cells'] = {}
    summary = summary_of(places, result)
    report = {'release': release, 'scope': scope['scopeKey'], 'summary': summary,
              'empty_sample': [], 'decisions': decisions_of(result)}
    key = key_for(run_id, scope['scopeKey'], worker_id)
    r2.upload_bytes(gzip.compress(json.dumps(report, ensure_ascii=False).encode('utf-8')), key,
                    content_type='application/gzip')
    return dict(summary, written=0), key


def without_excluded(decisions, exclude_ids):
    """The decisions minus places the owner decided to leave without an area."""
    if not exclude_ids:
        return decisions
    skip = set(exclude_ids)
    members = {t: {a: [i for i in ids if i not in skip] for a, ids in by.items()} for t, by in decisions['members'].items()}
    members = {t: {a: ids for a, ids in by.items() if ids} for t, by in members.items()}
    return dict(decisions, members={t: by for t, by in members.items() if by})


def emit_statements(decisions, release):
    """The writes of one scope: area rows, cell rows, then guarded updates."""
    statements = [aa.area_statement(a, release) for a in decisions['areas']]
    statements += [aa.cell_statement(c, a) for c, a in sorted(decisions['cells'].items())]
    id_columns = {table: id_column for table, id_column, _ in aa.TABLES}
    updates = [(table, s) for table in sorted(decisions['members'])
               for area_id, ids in sorted(decisions['members'][table].items())
               for s in aa.update_statements(table, id_columns[table], area_id, ids, only_missing=True)]
    return statements, updates


def apply_in_batches(d1, statements):
    """Send statements WRITE_BATCH at a time; returns the `changes` of each, in order."""
    changes = []
    for start in range(0, len(statements), WRITE_BATCH):
        meta = _retry(d1.execute_many, statements[start:start + WRITE_BATCH])
        metas = meta if isinstance(meta, list) else [meta]
        changes += [int((m or {}).get('changes', 0)) for m in metas]
        time.sleep(WRITE_PAUSE_S)  # KAN-568: a heavy burst overloads D1 for a 10 second window
    return changes


def emit_scope(scope, source_run_id, release, d1, r2, work_dir, exclude_ids=None):
    """Replays the report the dry run's accepted completion recorded (`reportKey`)."""
    report_key = scope.get('reportKey')
    if not report_key:
        return {'places': 0, 'assigned': 0, 'nearest': 0, 'left_empty': 0, 'areas': 0, 'written': 0}, None
    local = os.path.join(work_dir, f"area-emit-{scope['scopeKey']}.json.gz")
    r2.download_file(report_key, local)
    with gzip.open(local, 'rt', encoding='utf-8') as handle:
        report = json.load(handle)
    if report['release'] != release:
        raise RuntimeError(f"decisions were made on release {report['release']}, this run applies {release}")
    statements, updates = emit_statements(without_excluded(report['decisions'], exclude_ids), release)
    apply_in_batches(d1, statements)
    written = sum(apply_in_batches(d1, [s for _, s in updates]))
    summary = report['summary']
    return dict(summary, written=written), None


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def run_batch(run_id, d1, r2, worker, work_dir='/tmp'):
    worker_id = str(uuid.uuid4())
    claim = worker.area_assign_claim(run_id, worker_id, BATCH_SIZE, JOB_VERSION)
    if claim.get('refused'):
        print(f"[area-assign] {run_id}: refused — {claim['refused']}")
        return {'locked': False, 'refused': claim['refused']}
    if not claim.get('locked'):
        print(f'[area-assign] {run_id}: another batch holds the run')
        return {'locked': False}
    scopes = claim.get('scopes') or []
    release = claim['release']
    options = {'nearestMetres': claim.get('nearestMetres'), 'tables': claim.get('tables')}
    done = 0
    try:
        for scope in scopes:
            # Cancelling only changes D1; check it before each scope so a cancel stops the writes.
            if claim.get('mode') == 'emit' and not worker.area_assign_running(run_id):
                print(f"[area-assign] {run_id}: cancelled — stopping before {scope['scopeKey']}")
                break
            try:
                if claim.get('mode') == 'emit':
                    summary, report = emit_scope(scope, claim['sourceRunId'], release, d1, r2, work_dir, claim.get('excludeIds'))
                else:
                    summary, report = dry_run_scope(scope, release, run_id, d1, r2, work_dir, options, worker_id)
                worker.area_assign_completed(run_id, scope['scopeKey'], worker_id, summary, report)
                done += 1
                print(f"[area-assign] {scope['scopeKey']}: places {summary['places']}, assigned {summary['assigned']} "
                      f"({summary['nearest']} nearest), empty {summary['left_empty']}, written {summary['written']}")
            except Exception as error:
                traceback.print_exc()
                if '429' in str(error):
                    break
                try:
                    worker.area_assign_failed(run_id, scope['scopeKey'], worker_id, f'{type(error).__name__}: {error}')
                except Exception:
                    # Never die holding the lock: the release below puts the scope back.
                    traceback.print_exc()
                    break
    finally:
        try:
            released = worker.area_assign_release(run_id, worker_id)
        except Exception:
            traceback.print_exc()
            released = {'finalized': False}
    print(f"[area-assign] {run_id}: {done} of {len(scopes)} scopes this batch; finalized={released.get('finalized')}")
    return {'locked': True, 'done': done, 'released': released}
