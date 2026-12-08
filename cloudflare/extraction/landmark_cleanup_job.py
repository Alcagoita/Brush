"""
KAN-461. The landmark cleanup as a container job (docs/kan-461/landmark-cleanup-job.md).

`MODE=landmark-cleanup`, `LANDMARK_CLEANUP_RUN_ID=<run>`. The Worker owns the
run and its areas (src/landmarkCleanup.ts); this claims a batch of areas,
does each, checkpoints it, and releases. Cron starts the next batch.

Dry run, per area:
  * the area's served landmark rows, from one snapshot of D1 taken by the
    run's first batch (`context.json.gz` in R2) — every batch judges with the
    same rows, place names and common words;
  * a row belongs to the first area (in run order) whose box holds it, so
    overlapping boxes never judge a row twice;
  * not a place (the reasons that held up in the 2026-11-17 sample) and
    certain duplicates (`landmark_identity`, one kept, never a part) → to
    remove; a red flag is never acted on; a contributor's row (`manual`) is
    never removed;
  * more than HIDE_SHARE of the area's rows → HELD, nothing decided for it;
  * the decisions (JSON) and a readable report (Markdown) go to R2.

Emit, per area: replay the source dry run's decisions — a rejection marker
in `poi_source_correction` first, then the delete (the 0093 pattern). Rows
already gone are no-ops. Nothing is recomputed.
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

import landmark_cleanup_rules as k571  # noqa: E402
import landmark_identity as li  # noqa: E402
import rejection_registry as rr  # noqa: E402
import run_landmark_cleanup as rlc  # noqa: E402
from classify_and_load import sql_escape  # noqa: E402

# The Worker hands areas only to a container running at least the version it
# requires (src/landmarkCleanup.ts LANDMARK_CLEANUP_JOB_VERSION). Bump both
# together whenever the job's behaviour changes. 2 = emit filter + backup.
JOB_VERSION = 8  # 3 = rule fixes of 2026-11-19; 4 = beaches and businesses; 5 = all words within;
# 6 = a retried area keeps its first backup, and a cancelled run stops between areas (review, 2026-11-28)
# 7 = KAN-571: other-language aliases, misplaced pins and reviewed non-landmark patterns; categories; 'reviewed' emit that hides, never deletes
BATCH_SIZE = 10  # areas per batch; cron starts the next one (owner, 2026-11-18)
PAGE = 5000
IN_LIST = 150  # CLAUDE.md: IN lists of at most 150 ids
HIDE_SHARE = rlc.HIDE_SHARE
NOT_A_PLACE_REASONS = rlc.SAFE_REASONS
PREFIX = 'reviews/kan-461/landmark-cleanup'
LANDMARK_TYPES_SQL = ', '.join(sql_escape(t) for t in sorted(li.LANDMARK_TYPES))


def key_for(run_id, name):
    return f'{PREFIX}/{run_id}/{name}'


# ----------------------------------------------------------------------------- D1 with bounded retry

def _retry(call, *args):
    """7403/7500 happen on a valid binding: three tries, then fail with the text. 429 is stop."""
    for attempt in range(3):
        try:
            return call(*args)
        except Exception as error:  # d1_client.D1Error, requests errors
            text = str(error)
            if '429' in text or attempt == 2:
                raise
            time.sleep(2 * (attempt + 1))


def paged(d1, sql_page):
    """Keyset pages: sql_page(after) → rows ordered by `id`."""
    after, out = '', []
    while True:
        rows = _retry(d1.select, sql_page(after))
        out += rows
        if len(rows) < PAGE:
            return out
        after = rows[-1]['id']


# ----------------------------------------------------------------------------- context

def build_context(d1, run_id):
    """One snapshot of what is served, taken once per run."""
    overture = paged(d1, lambda after: (
        "SELECT o.overture_id AS id, COALESCE(c.name_override, o.name) AS name, o.lat, o.lng, o.primary_poi_type AS type, "
        "(SELECT GROUP_CONCAT(t.poi_type) FROM overture_poi_type t WHERE t.overture_id = o.overture_id) AS types "
        "FROM overture_poi o LEFT JOIN poi_source_correction c ON c.source = 'overture' AND c.source_id = o.overture_id "
        f"WHERE (c.visible IS NULL OR c.visible = 1) AND o.retired_in_release IS NULL "
        f"AND o.primary_poi_type IN ({LANDMARK_TYPES_SQL}) AND o.overture_id > {sql_escape(after)} "
        f"ORDER BY o.overture_id LIMIT {PAGE}"))
    curated = paged(d1, lambda after: (
        "SELECT poi_id AS id, name, lat, lng, primary_poi_type AS type, source AS curated_source, "
        "(SELECT GROUP_CONCAT(a.value) FROM curated_poi_attribute a WHERE a.poi_id = curated_poi.poi_id AND a.dimension = 'poi_type') AS types "
        "FROM curated_poi "
        f"WHERE status = 'active' AND primary_poi_type IN ({LANDMARK_TYPES_SQL}) AND poi_id > {sql_escape(after)} "
        f"ORDER BY poi_id LIMIT {PAGE}"))
    rows = [dict(r, source='overture') for r in overture] + [dict(r, source='curated') for r in curated]
    for r in rows:
        r['lat'], r['lng'] = float(r['lat']), float(r['lng'])
        r['types'] = [t for t in (r.get('types') or '').split(',') if t]
    localities = sorted({r['locality'] for r in _retry(d1.select,
                         "SELECT DISTINCT locality FROM overture_candidate WHERE locality IS NOT NULL AND locality <> ''")})
    areas = _retry(d1.select, f"SELECT area_key, name, seq, min_lat, max_lat, min_lng, max_lng FROM landmark_cleanup_scope "
                              f"WHERE run_id = {sql_escape(run_id)} ORDER BY seq")
    assign_areas(rows, areas)
    return {'run_id': run_id, 'taken_at': now_iso(), 'rows': rows, 'localities': localities}


def assign_areas(rows, areas):
    """Each row to the first area (by seq) whose box holds it."""
    boxes = [(a['area_key'], float(a['min_lat']), float(a['max_lat']), float(a['min_lng']), float(a['max_lng'])) for a in areas]
    for r in rows:
        r['area'] = next((k for k, a, b, c, d in boxes if a <= r['lat'] <= b and c <= r['lng'] <= d), None)


def load_context(d1, r2, run_id, work_dir):
    path = os.path.join(work_dir, f'context-{run_id}.json.gz')
    key = key_for(run_id, 'context.json.gz')
    try:
        r2.download_file(key, path)
        context = json.loads(gzip.decompress(open(path, 'rb').read()))
    except Exception as error:
        if '404' not in str(error) and 'not found' not in str(error).lower():
            raise
        context = build_context(d1, run_id)
        r2.upload_bytes(gzip.compress(json.dumps(context, ensure_ascii=False).encode('utf-8')), key, 'application/gzip')
    terms = li.load_terms()
    li.add_place_names(context['localities'])
    li.learn_common_words(context['rows'], terms)
    return context, terms


# ----------------------------------------------------------------------------- one area

# Owner, 2026-11-19: a bar, restaurant, deck or terrace — at the beach or
# anywhere — is a valid place. The landmark cleanup never removes one, and
# never keeps one in place of the landmark it stands at.
BUSINESS_WORDS = {'bar', 'bares', 'restaurante', 'restaurant', 'cafe', 'cafetaria', 'snack', 'esplanada', 'deck',
                  'chiringuito', 'xiringuito', 'quiosque', 'kiosk', 'marisqueira', 'churrasqueira', 'pizzaria',
                  'gelataria', 'club', 'apoio', 'lounge', 'tasca', 'taberna', 'pastelaria', 'padaria',
                  # the taxi rank named after the square is not the square (Praça de Parada Leitão)
                  'taxi', 'taxis'}


def is_business(row):
    return bool(set(li.fold(row['name'])) & BUSINESS_WORDS)


KEEP_BOTH_PATH = os.path.join(os.path.dirname(li.KINDS_PATH), 'keep-both.json')


def load_keep_both(path=KEEP_BOTH_PATH):
    """Owner's list of pairs that are two places though the rule says one."""
    try:
        pairs = json.load(open(path, encoding='utf-8'))['pairs']
    except FileNotFoundError:
        return set()
    return {frozenset((' '.join(li.fold(a)), ' '.join(li.fold(b)))) for a, b, *_ in pairs}


KEEP_BOTH = load_keep_both()


def kept_both(a, b):
    return frozenset((' '.join(li.fold(a['name'])), ' '.join(li.fold(b['name'])))) in KEEP_BOTH


def decide_area(rows, terms):
    """(remove [(row, why, keeper_id)], held_reason or None)."""
    remove = []
    rows_all, rows = rows, [r for r in rows if not is_business(r)]
    for r in rows:
        why = li.not_a_place(r, terms)
        if why in NOT_A_PLACE_REASONS:
            remove.append((r, why, None))
    bad = {r['id'] for r, _, _ in remove}
    for g in rlc.groups([r for r in rows if r['id'] not in bad], terms):
        k = rlc.keeper(g)
        # Only a direct duplicate of the kept row goes: A=B and B=C does not make A=C.
        remove += [(r, f'same place as "{k["name"]}"', k['id']) for r in g
                   if r is not k and li.verdict(r, k, terms) == 'duplicate' and not kept_both(r, k)]
    # A contributor's row is its own audit trail: never removed here.
    remove = [x for x in remove if x[0].get('curated_source') != 'manual']
    rows = rows_all
    share = len(remove) / len(rows) if rows else 0
    held = f'would remove {len(remove)} of {len(rows)} ({share:.0%})' if share > HIDE_SHARE else None
    return remove, held


def decide_area_kan571(rows, terms, keepers):
    """decide_area plus the KAN-571 rules: [(row, why, keeper_id, cat)], held_reason or None.

    A row is judged once: the KAN-461 rule first, then the reviewed aliases and misplaced pins,
    then the reviewed name patterns. A contributor's row (`manual`) is never removed."""
    legacy, _ = decide_area(rows, terms)
    out = []
    seen = set()
    for r, why, keep in legacy:
        safe = is_safe({'name': r['name'], 'why': why})
        out.append((r, why, keep, k571.LEGACY_SAFE if safe else k571.LEGACY_OTHER))
        seen.add(r['id'])
    for r, cat, why, keep in k571.anchor_decisions([r for r in rows if r['id'] not in seen], keepers):
        out.append((r, why, keep, cat))
        seen.add(r['id'])
    for r in rows:
        hit = None if r['id'] in seen else k571.non_landmark(r)
        if hit:
            out.append((r, f'{hit[1]} ({hit[2]})', None, hit[0]))
            seen.add(r['id'])
    out = [x for x in out if x[0].get('curated_source') != 'manual']
    share = len(out) / len(rows) if rows else 0
    held = f'would remove {len(out)} of {len(rows)} ({share:.0%})' if share > HIDE_SHARE else None
    return out, held


def second_type_decisions(rows, remove):
    """KAN-572: [(row, type, held)] for rows kept by the cleanup whose name starts with another type's word
    and which do not carry that type yet. A contributor's row (`manual`) is left as it is."""
    gone = {r['id'] for r, _, _, _ in remove}
    out = []
    for r in rows:
        hit = None if r['id'] in gone or r.get('curated_source') == 'manual' else k571.second_type(r)
        if hit and hit[0] not in (r.get('types') or []):
            out.append((r, hit[0], hit[1]))
    return out


def render(scope, rows, remove, held, by_id, second=()):
    lines = [f"# KAN-461 landmark cleanup — {scope['name']} — {'HELD' if held else 'dry run'}", '',
             f"Served landmark rows: {len(rows):,}. To remove: {len(remove):,}." + (f' **HELD: {held}.**' if held else ''), '',
             '| removed | source | category | why | kept |', '|---|---|---|---|---|']
    for r, why, keep, cat in remove:
        kept = by_id.get(keep, {}).get('name', '') if keep else ''
        lines.append(f"| {r['name']} | {r['source']} | {cat} | {why} | {kept} |")
    if second:
        lines += ['', '## Second types', '', '| name | source | adds | held |', '|---|---|---|---|']
        lines += [f"| {r['name']} | {r['source']} | {kind} | {'held' if hold else ''} |" for r, kind, hold in second]
    return '\n'.join(lines) + '\n'


def dry_run_area(scope, context, terms, run_id, r2, keepers):
    rows = [r for r in context['rows'] if r.get('area') == scope['areaKey']]
    remove, held = decide_area_kan571(rows, terms, keepers)
    second = [] if held else second_type_decisions(rows, remove)
    by_id = {r['id']: r for r in context['rows']}
    decisions = {'area': scope['areaKey'], 'name': scope['name'], 'held': held, 'rows': len(rows),
                 'remove': [] if held else [{'id': r['id'], 'source': r['source'], 'name': r['name'], 'why': why,
                                             'keeper': keep, 'cat': cat} for r, why, keep, cat in remove],
                 'add_types': [{'id': r['id'], 'source': r['source'], 'name': r['name'], 'type': kind}
                               for r, kind, hold in second if not hold],
                 'held_types': [{'id': r['id'], 'name': r['name'], 'type': kind} for r, kind, hold in second if hold]}
    r2.upload_bytes(json.dumps(decisions, ensure_ascii=False), key_for(run_id, f"areas/{scope['areaKey']}.json"))
    report_key = key_for(run_id, f"areas/{scope['areaKey']}.md")
    r2.upload_bytes(render(scope, rows, remove, held, by_id, second), report_key, 'text/markdown')
    return len(rows), 0 if held else len(remove), held, report_key


# ----------------------------------------------------------------------------- emit

def emit_statements(remove, note, date):
    """Markers first, then deletes, ≤ IN_LIST ids per statement."""
    over = [x['id'] for x in remove if x['source'] == 'overture']
    cur = [x['id'] for x in remove if x['source'] != 'overture']
    why = {x['id']: x['why'] for x in remove}
    out = []
    for i in range(0, len(over), IN_LIST):
        chunk = over[i:i + IN_LIST]
        ids = ', '.join(sql_escape(x) for x in chunk)
        out.append('INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES '
                   + ', '.join(f"('overture', {sql_escape(x)}, 0, {sql_escape(note + ': ' + why[x])}, {sql_escape(date)})" for x in chunk)
                   + ' ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note;')
        out += [f'DELETE FROM overture_poi_type WHERE overture_id IN ({ids});',
                f'DELETE FROM overture_poi_attribute WHERE overture_id IN ({ids});',
                f'DELETE FROM overture_poi WHERE overture_id IN ({ids});',
                f'DELETE FROM overture_candidate WHERE overture_id IN ({ids});']
    origins = ', '.join(sql_escape(k) for k in rr.CORRECTION_SOURCE if k != 'overture')
    for i in range(0, len(cur), IN_LIST):
        ids = ', '.join(sql_escape(x) for x in cur[i:i + IN_LIST])
        out.append('INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) '
                   f"SELECT {rr._source_case('origin_source')}, origin_id, 0, {sql_escape(note)}, {sql_escape(date)} "
                   f"FROM curated_poi WHERE poi_id IN ({ids}) AND source <> 'manual' "
                   f'AND origin_source IN ({origins}) AND origin_id IS NOT NULL '
                   'ON CONFLICT (source, source_id) DO UPDATE SET visible = 0;')
        out += [f"DELETE FROM curated_poi_attribute WHERE poi_id IN ({ids}) "
                f"AND poi_id IN (SELECT poi_id FROM curated_poi WHERE source <> 'manual');",
                f"DELETE FROM curated_poi WHERE poi_id IN ({ids}) AND source <> 'manual';"]
    return out


def soft_statements(remove, note, date):
    """KAN-571: hide, never delete. An Overture row gets a rejection marker; a curated row is marked
    removed (its own audit trail: removed_by, removal_reason) and its origin id is rejected too."""
    over = [x for x in remove if x['source'] == 'overture']
    cur = [x['id'] for x in remove if x['source'] != 'overture']
    out = []
    for i in range(0, len(over), IN_LIST):
        chunk = over[i:i + IN_LIST]
        out.append('INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) VALUES '
                   + ', '.join(f"('overture', {sql_escape(x['id'])}, 0, {sql_escape(note + ': ' + x['why'])}, {sql_escape(date)})" for x in chunk)
                   # A row already hidden is left as it is (and counts as nothing), so a rerun is a no-op.
                   + ' ON CONFLICT (source, source_id) DO UPDATE SET visible = 0, review_note = excluded.review_note '
                   'WHERE COALESCE(poi_source_correction.visible, 1) <> 0;')
    origins = ', '.join(sql_escape(k) for k in rr.CORRECTION_SOURCE if k != 'overture')
    for i in range(0, len(cur), IN_LIST):
        ids = ', '.join(sql_escape(x) for x in cur[i:i + IN_LIST])
        out.append('INSERT INTO poi_source_correction (source, source_id, visible, review_note, created_at) '
                   f"SELECT {rr._source_case('origin_source')}, origin_id, 0, {sql_escape(note)}, {sql_escape(date)} "
                   f"FROM curated_poi WHERE poi_id IN ({ids}) AND source <> 'manual' "
                   f'AND origin_source IN ({origins}) AND origin_id IS NOT NULL '
                   'ON CONFLICT (source, source_id) DO UPDATE SET visible = 0 '
                   'WHERE COALESCE(poi_source_correction.visible, 1) <> 0;')
        out.append("UPDATE curated_poi SET status = 'removed', removed_at = " + sql_escape(date) + ", removed_by = 'kan-571', "
                   f"removal_reason = {sql_escape(note)} WHERE poi_id IN ({ids}) AND status = 'active' AND source <> 'manual';")
    return out


def second_type_statements(add):
    """KAN-572: a second type is added, never swapped for the primary one. INSERT OR IGNORE: a rerun adds nothing."""
    over = [x for x in add if x['source'] == 'overture']
    cur = [x for x in add if x['source'] != 'overture']
    out = []
    for i in range(0, len(over), IN_LIST):
        out.append('INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) VALUES '
                   + ', '.join(f"({sql_escape(x['id'])}, {sql_escape(x['type'])}, 1)" for x in over[i:i + IN_LIST]) + ';')
    for i in range(0, len(cur), IN_LIST):
        out.append('INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES '
                   + ', '.join(f"({sql_escape(x['id'])}, 'poi_type', {sql_escape(x['type'])})" for x in cur[i:i + IN_LIST]) + ';')
    return out


def keeper_name(why):
    prefix = 'same place as "'
    return why[len(prefix):-1] if why.startswith(prefix) and why.endswith('"') else None


def is_safe(decision):
    """Not a place, or a duplicate with the identical name — the two groups the
    2026-11-18 sample found right (15/15, 25/25)."""
    keep = keeper_name(decision['why'])
    return keep is None or li.fold(decision['name']) == li.fold(keep)


# Every table a removed row lives in, keyed by the column holding its id.
BACKUP_TABLES = {
    'overture': (('overture_poi', 'overture_id'), ('overture_poi_type', 'overture_id'),
                 ('overture_poi_attribute', 'overture_id'), ('overture_candidate', 'overture_id')),
    'curated': (('curated_poi', 'poi_id'), ('curated_poi_attribute', 'poi_id')),
}


def backup_rows(d1, remove):
    """Full copies of everything the emit is about to delete, plus the markers
    that already existed for those ids (a restore must not remove those)."""
    out = {'tables': {}, 'existing_markers': []}
    for kind, ids in (('overture', [x['id'] for x in remove if x['source'] == 'overture']),
                      ('curated', [x['id'] for x in remove if x['source'] != 'overture'])):
        for i in range(0, len(ids), IN_LIST):
            chunk = ', '.join(sql_escape(x) for x in ids[i:i + IN_LIST])
            for table, column in BACKUP_TABLES[kind]:
                out['tables'].setdefault(table, []).extend(
                    _retry(d1.select, f'SELECT * FROM {table} WHERE {column} IN ({chunk})'))
    keys = [('overture', x['id']) for x in remove if x['source'] == 'overture'] + [
        (rr.CORRECTION_SOURCE.get(r.get('origin_source') or ''), r.get('origin_id'))
        for r in out['tables'].get('curated_poi', [])]
    keys = [(s, i) for s, i in keys if s and i]
    for i in range(0, len(keys), IN_LIST):
        cond = ' OR '.join(f'(source = {sql_escape(s)} AND source_id = {sql_escape(x)})' for s, x in keys[i:i + IN_LIST])
        out['existing_markers'] += _retry(d1.select, f'SELECT * FROM poi_source_correction WHERE {cond}')
    out['markers_added'] = [list(k) for k in keys]
    return out


def restore_statements(backup):
    """SQL that puts an emit's deletes back: the rows (parents first), then the
    markers the emit added are removed and the ones that were there before
    are put back as they were."""
    order = ('overture_poi', 'overture_poi_type', 'overture_poi_attribute', 'overture_candidate',
             'curated_poi', 'curated_poi_attribute')
    out = []
    def value(v):
        return 'NULL' if v is None else repr(v) if isinstance(v, (int, float)) else sql_escape(v)
    for table in order:
        for row in backup['tables'].get(table, []):
            cols = list(row)
            out.append(f"INSERT OR IGNORE INTO {table} ({', '.join(cols)}) VALUES ({', '.join(value(row[c]) for c in cols)});")
    for source, source_id in backup.get('markers_added', []):
        out.append(f'DELETE FROM poi_source_correction WHERE source = {sql_escape(source)} AND source_id = {sql_escape(source_id)};')
    for row in backup.get('existing_markers', []):
        cols = list(row)
        out.append(f"INSERT OR REPLACE INTO poi_source_correction ({', '.join(cols)}) VALUES ({', '.join(value(row[c]) for c in cols)});")
    return out


def r2_exists(r2, key, work_dir):
    try:
        r2.download_file(key, os.path.join(work_dir, 'probe.json'))
        return True
    except Exception as error:
        if '404' in str(error) or 'not found' in str(error).lower():
            return False
        raise


def emit_area(scope, source_run_id, run_id, d1, r2, work_dir, emit_filter='safe'):
    path = os.path.join(work_dir, f"decisions-{scope['areaKey'].replace('/', '_')}.json")
    r2.download_file(key_for(source_run_id, f"areas/{scope['areaKey']}.json"), path)
    decisions = json.load(open(path, encoding='utf-8'))
    if decisions.get('held'):
        return decisions.get('rows', 0), 0, 0, decisions['held'], None
    if emit_filter == 'reviewed':
        # Only the categories the owner approved in the rules file; hides, never deletes.
        remove = [x for x in decisions['remove'] if k571.approved(x.get('cat'))]
        add = decisions.get('add_types') or [] if k571.approved('second-type') else []
        for statement in second_type_statements(add):
            _retry(d1.execute, statement)
        if not remove:
            return decisions.get('rows', 0), 0, 0, None, None
        note = f"KAN-571 landmark cleanup {source_run_id} (owner reviewed)"
        removed = 0
        for statement in soft_statements(remove, note, now_iso()[:10]):
            meta = _retry(d1.execute, statement) or {}
            if statement.startswith('UPDATE curated_poi') or (statement.startswith('INSERT INTO poi_source_correction')
                                                              and "VALUES ('overture'" in statement):
                removed += int(meta.get('changes') or 0)
        return decisions.get('rows', 0), len(remove), removed, None, None
    remove = decisions['remove'] if emit_filter == 'all' else [x for x in decisions['remove'] if is_safe(x)]
    if not remove:
        return decisions.get('rows', 0), 0, 0, None, None
    # The backup is in R2 before anything is deleted; no backup, no delete.
    backup_key = key_for(run_id, f"backup/{scope['areaKey']}.json")
    # A retried area (failed, or its lease expired mid-delete) must not overwrite the
    # first backup with the already-reduced state: the first one is the complete copy.
    # The retry's own copy goes beside it; restore-sql takes the first.
    if r2_exists(r2, backup_key, work_dir):
        backup_key = key_for(run_id, f"backup/{scope['areaKey']}.retry-{now_iso()}.json")
    r2.upload_bytes(json.dumps(backup_rows(d1, remove), ensure_ascii=False, default=str), backup_key)
    backup_key = key_for(run_id, f"backup/{scope['areaKey']}.json")
    note = f"KAN-461 landmark cleanup {source_run_id} ({key_for(source_run_id, 'areas/' + scope['areaKey'] + '.md')})"
    removed = 0
    for statement in emit_statements(remove, note, now_iso()[:10]):
        meta = _retry(d1.execute, statement) or {}
        if statement.startswith(('DELETE FROM overture_poi WHERE', 'DELETE FROM curated_poi WHERE')):
            removed += int(meta.get('changes') or 0)
    return decisions.get('rows', 0), len(remove), removed, None, backup_key


# ----------------------------------------------------------------------------- batch

def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def run_batch(run_id, d1, r2, worker, work_dir='/tmp'):
    worker_id = str(uuid.uuid4())
    claim = worker.landmark_cleanup_claim(run_id, worker_id, BATCH_SIZE, JOB_VERSION)
    if claim.get('refused'):
        print(f"[landmark-cleanup] {run_id}: refused — {claim['refused']}")
        return {'locked': False, 'refused': claim['refused']}
    if not claim.get('locked'):
        print(f'[landmark-cleanup] {run_id}: another batch holds the run')
        return {'locked': False}
    scopes = claim.get('scopes') or []
    done = 0
    try:
        if scopes and claim.get('mode') == 'dry_run':
            context, terms = load_context(d1, r2, run_id, work_dir)
            keepers = k571.keeper_index(context['rows'])
        for scope in scopes:
            # Cancelling only changes D1; check it before each area, so a cancel stops
            # the deletes of the rest of the batch (review, 2026-11-28).
            if claim.get('mode') == 'emit' and not worker.landmark_cleanup_running(run_id):
                print(f'[landmark-cleanup] {run_id}: cancelled — stopping before {scope["name"]}')
                break
            try:
                if claim.get('mode') == 'emit':
                    rows, to_remove, removed, held, report = emit_area(scope, claim['sourceRunId'], run_id, d1, r2, work_dir,
                                                                       claim.get('emitFilter') or 'safe')
                else:
                    rows, to_remove, held, report = dry_run_area(scope, context, terms, run_id, r2, keepers)
                    removed = 0
                worker.landmark_cleanup_completed(run_id, scope['areaKey'], worker_id, rows, to_remove, removed, held, report)
                done += 1
                print(f"[landmark-cleanup] {scope['name']}: rows {rows}, remove {to_remove}, removed {removed}"
                      + (f', HELD {held}' if held else ''))
            except Exception as error:
                traceback.print_exc()
                if '429' in str(error):
                    break
                worker.landmark_cleanup_failed(run_id, scope['areaKey'], worker_id, f'{type(error).__name__}: {error}')
    finally:
        released = worker.landmark_cleanup_release(run_id, worker_id)
    print(f"[landmark-cleanup] {run_id}: {done} of {len(scopes)} areas this batch; finalized={released.get('finalized')}")
    return {'locked': True, 'done': done, 'released': released}


def main(argv=None):
    """`restore-sql <backup.json>…` → SQL that undoes those emits, for
    `wrangler d1 execute --file`. The backups are in R2 under
    reviews/kan-461/landmark-cleanup/<emit run>/backup/<area>.json."""
    import argparse
    ap = argparse.ArgumentParser(description=main.__doc__)
    ap.add_argument('command', choices=['restore-sql'])
    ap.add_argument('backups', nargs='+')
    args = ap.parse_args(argv)
    for path in args.backups:
        for statement in restore_statements(json.load(open(path, encoding='utf-8'))):
            print(statement)
    return 0


if __name__ == '__main__':
    sys.exit(main())
