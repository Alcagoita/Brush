"""KAN-609. After a country's first town, the rest of its Overture places.

    MODE=area-import TARGET=<place_id of the town that was just built>

A small country comes whole. A large one comes state by state: the state of
the town that asked (owner, 2026-12-15). Which is which is counted, never
listed: up to MAX_PLACES places the country is small. A state above that is
left to its towns.

Each area is imported once (`area_import`), one at a time, in phases that are
saved as they finish:

  1. download the area, keep only the rows we would serve, keep that in R2;
  2. load and promote it in chunks, counting the chunks done;
  3. delete the download.

A run that dies is started again by the Worker's cron and carries on from the
last finished chunk. Nothing is imported once the database reaches
DB_STOP_BYTES: the owner is told and decides (owner, 2026-12-15). Towns go on
being built one by one.
"""
from __future__ import annotations

import csv
import contextlib
import datetime
import os
import threading
from zoneinfo import ZoneInfo

import candidate_memory
import d1_client
import extract
import extract_overture
import import_osm_archive as ia
import load_overture_candidates
import preflight_foursquare_archive as preflight
import promote_overture_candidates as promote
import r2_client
import worker_client
from analyse_poi_candidates import reachable_types
from classify_and_load import normalize_text
from load_overture_candidates import sql_escape

MAX_PLACES = 1_000_000
DB_STOP_BYTES = 8_000_000_000
CHUNK_ROWS = 5_000
# One decision per id in an `IN (…)` list, so a page is D1's limit on ids.
PROMOTION_PAGE_SIZE = 150
HEARTBEAT_SECONDS = 300   # well inside the cron's 45 minutes of silence
# A town's places name its state on nearly every row, or it cannot be cut out.
MIN_REGION_SHARE = 0.9


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def database_full():
    """The size D1 reports with any write; this one changes nothing."""
    meta = d1_client.execute('UPDATE area_import SET attempts = attempts WHERE 0') or {}
    return meta.get('size_after', 0) >= DB_STOP_BYTES


class Superseded(RuntimeError):
    """The cron gave this area to another run; this one must write no more."""


def save(scope_key, claim_no, **values):
    """A write under this run's claim: `attempts` is its number, and a run the
    cron has replaced no longer matches."""
    values['updated_at'] = now_iso()
    sets = ', '.join(f'{k} = {v if isinstance(v, (int, float)) else sql_escape(v)}' for k, v in values.items())
    done = d1_client.execute(
        f'UPDATE area_import SET {sets} WHERE scope_key = {sql_escape(scope_key)} '
        f"AND attempts = {int(claim_no)} AND status = 'running'")
    if (done or {}).get('changes') != 1:
        raise Superseded(f'{scope_key}: another run has this area')


@contextlib.contextmanager
def heartbeat(scope_key, claim_no):
    """Says this run is alive through the phases that save nothing for long."""
    stop = threading.Event()

    def beat():
        while not stop.wait(HEARTBEAT_SECONDS):
            try:
                save(scope_key, claim_no)
            except Superseded:
                return
            except Exception as error:   # one missed beat is not a death
                print(f'[area_import] {scope_key}: heartbeat failed: {error}')

    thread = threading.Thread(target=beat, daemon=True)
    thread.start()
    try:
        yield
    finally:
        stop.set()
        thread.join()


def scope_for(country_code, bbox):
    """(scope_key, region) this town calls for, or None when nothing is to be
    imported: already held, a state too large, or places with no state."""
    held = d1_client.select(f'SELECT scope_key, region FROM area_import WHERE country_code = {sql_escape(country_code)}')
    if any(r['region'] is None for r in held):
        return None
    release = extract_overture.latest_release()
    # A country already cut into states is a large one: no need to count it.
    if not held and extract_overture.count_places(country_code, release=release) <= MAX_PLACES:
        return country_code, None
    region, share = extract_overture.town_region(*bbox, country=country_code, release=release)
    if not region or share < MIN_REGION_SHARE:
        print(f'[area_import] {country_code}: places name no state ({region}, {share:.0%}); towns only')
        return None
    scope_key = f'{country_code}-{region}'
    if any(r['scope_key'] == scope_key for r in held):
        return None
    count = extract_overture.count_places(country_code, region, release=release)
    if count > MAX_PLACES:
        print(f'[area_import] {scope_key}: {count:,} places is too many; towns only')
        return None
    return scope_key, region


def claim(place_id):
    """The area this run works on: the one the town started, queued if it is
    new. None when there is nothing to do or another area is being imported."""
    own = d1_client.select(
        f"SELECT * FROM area_import WHERE place_id = {sql_escape(place_id)} AND status IN ('queued', 'running')")
    if not own:
        rows = d1_client.select(
            'SELECT country_code, min_lat, max_lat, min_lng, max_lng FROM place '
            f'WHERE place_id = {sql_escape(place_id)}')
        if not rows or not rows[0]['country_code'] or rows[0]['min_lat'] is None:
            return None
        town = rows[0]
        if d1_client.select(f"SELECT 1 AS done FROM country WHERE country_code = {sql_escape(town['country_code'])} "
                            'AND completed_at IS NOT NULL'):
            return None
        if database_full():
            # Kept until the email goes: there is no import row to hold it.
            d1_client.execute('INSERT OR IGNORE INTO town_event (event_id, sent_at) VALUES ('
                              f"{sql_escape('import-owed:' + town['country_code'])}, {sql_escape(now_iso())})")
            worker_client.area_import_stopped(town['country_code'])
            return None
        found = scope_for(town['country_code'], (town['min_lat'], town['max_lat'], town['min_lng'], town['max_lng']))
        if not found:
            return None
        scope_key, region = found
        d1_client.execute(
            'INSERT OR IGNORE INTO area_import (scope_key, country_code, region, place_id, status, updated_at) VALUES ('
            f"{sql_escape(scope_key)}, {sql_escape(town['country_code'])}, {sql_escape(region)}, "
            f"{sql_escape(place_id)}, 'queued', {sql_escape(now_iso())})")
        own = d1_client.select(f'SELECT * FROM area_import WHERE scope_key = {sql_escape(scope_key)}')
    area = own[0]
    # Only a queued area is taken (the cron queues a dead one again), so two
    # runs can never work on the same one.
    taken = d1_client.execute(
        "UPDATE area_import SET status = 'running', attempts = attempts + 1, updated_at = " + sql_escape(now_iso())
        + f" WHERE scope_key = {sql_escape(area['scope_key'])} AND status = 'queued' "
        "AND NOT EXISTS (SELECT 1 FROM area_import WHERE status = 'running')")
    if (taken or {}).get('changes') != 1:
        return None
    return {**area, 'attempts': area['attempts'] + 1}


# The same hours as `isImportNight` in src/buildQueue.ts (owner, 2026-12-17).
NIGHT_FROM, NIGHT_TO = 23, 6


def is_night(now=None):
    hour = (now or datetime.datetime.now(datetime.timezone.utc)).astimezone(ZoneInfo('Europe/Lisbon')).hour
    return hour >= NIGHT_FROM or hour < NIGHT_TO


def should_pause():
    """Stop between chunks: the night is over, or a town needs the backend."""
    if not is_night():
        return True
    now = datetime.datetime.now(datetime.timezone.utc)
    build, steps = ((now - datetime.timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%S.000Z') for m in (30, 60))
    return bool(d1_client.select(
        "SELECT 1 FROM town_event WHERE event_id LIKE 'build-wait:%' "
        f"OR (event_id LIKE 'building:%' AND sent_at > '{build}') "
        f"OR (event_id LIKE 'steps-running:%' AND sent_at > '{steps}') LIMIT 1"))


def our_places(country_code):
    """The places of ours already served in the country: Overture's copy of one
    is not added beside it."""
    rows, after = [], ''
    while True:
        page = d1_client.select(
            'SELECT poi_id AS id, name, lat, lng, primary_poi_type AS type FROM curated_poi '
            f"WHERE status = 'active' AND (country_code = {sql_escape(country_code)} OR country_code IS NULL) "
            f'AND poi_id > {sql_escape(after)} ORDER BY poi_id LIMIT 5000')
        rows += [{**r, 'dedupe_name': normalize_text(r['name'] or ''), 'source': 'curated'} for r in page]
        if len(page) < 5000:
            return preflight.grid_index(rows)
        after = page[-1]['id']


def already_ours(row, poi_type, grid):
    record = {'name': row.get('name') or '', 'dedupe_name': normalize_text(row.get('name') or ''),
              'lat': float(row['lat']), 'lng': float(row['lng']), 'type': poi_type, 'locality': row.get('locality')}
    return bool(record['dedupe_name']) and ia.decide(record, grid, {}) != 'import'


def keep_served(source_path, out_path, ours):
    """Only the rows the promoter would serve, and that we do not serve as our
    own place already, go on to D1 (owner, 2026-12-15). Returns (rows kept, bbox)."""
    mapping, reachable = promote.category_map(), reachable_types()
    brands = promote.load_brand_dictionary()
    kinds, cuisines = promote.store_kind_alias_index(), promote.food_cuisine_alias_index()
    financial, store_brands = promote.load_financial_service_name_rules(), promote.store_brand_index()
    kept, lats, lngs = 0, [], []
    with open(source_path, newline='', encoding='utf-8') as source, \
            open(out_path, 'w', newline='', encoding='utf-8') as out:
        reader = csv.DictReader(source)
        writer = csv.DictWriter(out, reader.fieldnames)
        writer.writeheader()
        for row in reader:
            status, types = promote.decide(row, mapping, reachable, brands, kinds, cuisines, financial, store_brands, {})[:2]
            if status != 'promoted' or not row.get('lat') or already_ours(row, types[0] if types else None, ours):
                continue
            writer.writerow(row)
            kept += 1
            lats.append(float(row['lat']))
            lngs.append(float(row['lng']))
    return kept, (min(lats), max(lats), min(lngs), max(lngs)) if kept else None


def chunk_files(path, work_dir):
    """The download split into CHUNK_ROWS rows, header on each."""
    with open(path, newline='', encoding='utf-8') as source:
        reader = csv.DictReader(source)
        rows, index = [], 0
        for row in reader:
            rows.append(row)
            if len(rows) == CHUNK_ROWS:
                yield index, _write(work_dir, index, reader.fieldnames, rows)
                rows, index = [], index + 1
        if rows:
            yield index, _write(work_dir, index, reader.fieldnames, rows)


def _write(work_dir, index, fieldnames, rows):
    path = os.path.join(work_dir, f'chunk-{index}.csv')
    with open(path, 'w', newline='', encoding='utf-8') as out:
        writer = csv.DictWriter(out, fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    return path


def run(place_id):
    os.environ['D1_INTERNAL'] = '1'
    area = claim(place_id)
    if not area:
        return
    with heartbeat(area['scope_key'], area['attempts']):
        import_area(area)


def import_area(area):
    scope_key, country_code, region = area['scope_key'], area['country_code'], area['region']
    claim_no, key = area['attempts'], area['r2_key']

    def finish(**values):
        if key:
            save(scope_key, claim_no)   # still ours, so the download is ours to delete
            r2_client.delete_file(key)
        save(scope_key, claim_no, status='done', **values)
        print(f'[area_import] {scope_key}: done')

    # Everything was loaded by a run that died while cleaning up: the download
    # may be gone, and nothing needs it.
    if key and area['chunks'] and area['chunks_done'] >= area['chunks']:
        finish()
        return

    work_dir = os.path.join(extract.BUILD_DIR, f'area-{scope_key}')
    os.makedirs(work_dir, exist_ok=True)
    needed = os.path.join(work_dir, 'needed.csv')
    if key:
        r2_client.download_file(key, needed)
    else:
        raw = os.path.join(work_dir, 'download.csv')
        extract_overture.extract_country(country_code, raw, release=extract_overture.latest_release(), region=region)
        places, bbox = keep_served(raw, needed, our_places(country_code))
        os.remove(raw)
        if not places:
            finish(places=0, note='nothing to serve')
            return
        # The claim's own file: a run that was replaced cannot overwrite the next one's.
        key = f'overture-area-sources/{scope_key}-{claim_no}.csv'
        r2_client.upload_file(needed, key)
        save(scope_key, claim_no, r2_key=key, places=places, chunks=-(-places // CHUNK_ROWS),
             min_lat=bbox[0], max_lat=bbox[1], min_lng=bbox[2], max_lng=bbox[3])

    unserved = candidate_memory.read(country_code)
    for index, path in chunk_files(needed, work_dir):
        if index < area['chunks_done']:
            continue
        if database_full():
            save(scope_key, claim_no, status='stopped', note='the database reached 8 GB')
            worker_client.area_import_stopped(scope_key)
            return
        if should_pause():
            # Back in the line for the next quiet night; a pause is not a try.
            save(scope_key, claim_no, status='queued', attempts=claim_no - 1)
            print(f'[area_import] {scope_key}: paused at chunk {index}')
            return
        save(scope_key, claim_no)
        load_overture_candidates.load(path, key, unserved=unserved)
        promote.run_country(PROMOTION_PAGE_SIZE, key)
        os.remove(path)
        save(scope_key, claim_no, chunks_done=index + 1)
    finish()
