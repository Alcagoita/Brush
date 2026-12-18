"""KAN-450. An on-demand Place is built from Overture, and exports Overture.

    MODE=place TARGET=osm-relation-2897141      (the Worker's trigger, unchanged)

Until this, `POST /coverage/request` started a Foursquare pull into the
`poi` table — a table `/poi` stopped reading at KAN-438 — on a JWT renewed
by hand. The Place reported `mapped`, the user got the OSM supplement and
nothing else, and the Trip Planner downloaded a Foursquare-shaped SQLite
nobody was refreshing.

The Place path is now the country path in miniature, on the same code:

  1. the point of the user who asked and its country, from the Worker;
  2. for 500 m and then for 5 km around it (KAN-605):
     `extract_overture.extract_bbox` on the newest release, filtered on
     `addresses[].country` so a border town does not import the neighbour;
  3. the raw CSV archived to R2 under `overture-place-sources/`, the key
     that `overture_candidate.country_source_r2_key` records and that
     `overtureCandidateOverrides.json` is keyed on — so reviewed overrides
     apply to a Place build exactly as to a country build;
  4. `load_overture_candidates.load` and `promote_overture_candidates
     .run_country`, scoped to that key: chain rules, evidence batches and
     the category map are the same decision the country run makes;
  5. an Overture SQLite export of the served rows inside the 5 km box, the
     contract the app's trip download reads (KAN-451), uploaded to
     `exports/<place_id>/<build_id>.sqlite` where `/export/` already looks;
  6. `build_complete` with the extent actually pulled.

After the Overture pull come the town's own steps (KAN-609, `town_steps.py`):
what OpenStreetMap has and we lack is added as curated rows of ours, from one
Overpass request per town. `build_complete` is sent only after the last step.

Same failure contract as the Foursquare path: `place-failed` before a
build id exists, `build_complete{failed}` after; a container that never
starts is reset by the Worker. The export is also written for every mapped
settlement after a country run, so PT towns stop serving the snapshot.
"""
import datetime
import math
import os
import sqlite3
import sys
import time
import traceback
import uuid

EXTRACTION_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, EXTRACTION_DIR)

import d1_client
import r2_client
import worker_client
import extract
import extract_overture
import candidate_memory
import load_overture_candidates
import nominatim_client
import promote_overture_candidates
import town_steps
from analyse_poi_candidates import paged
from load_overture_candidates import sql_escape

EXPORT_VERSION = 'overture-export-v2'
# Around the user first, so there is something to show; then the whole Place.
BUILD_RADII_M = (500, 5_000)
METERS_PER_DEGREE = 111_320
BUILD_SOURCE = 'overture_places'
PROMOTION_PAGE_SIZE = 500
EXPORT_PAGE_SIZE = 1000


# --------------------------------------------------------------------------- export

def bbox_where(min_lat, max_lat, min_lng, max_lng):
    return (f'lat BETWEEN {float(min_lat)!r} AND {float(max_lat)!r} '
            f'AND lng BETWEEN {float(min_lng)!r} AND {float(max_lng)!r}')


def served_rows(min_lat, max_lat, min_lng, max_lng):
    """The rows `/poi` would serve inside the box, with their types and
    attributes, read in keyset pages (D1 charges for skipped rows). A row a
    release retired (KAN-456) is not served and not exported."""
    pois = list(paged(
        'overture_poi',
        ('overture_id', 'name', 'name_local', 'name_local_lang', 'names_json', 'country_code', 'lat', 'lng', 'primary_poi_type', 'brand', 'address', 'open_min', 'close_min'),
        'overture_id', EXPORT_PAGE_SIZE,
        where=bbox_where(min_lat, max_lat, min_lng, max_lng) + ' AND retired_in_release IS NULL'))
    ids = [row['overture_id'] for row in pois]
    types, attributes = [], []
    # ≤150 ids per IN(...): the request-size limit that broke KAN-448.
    for start in range(0, len(ids), 150):
        chunk = ','.join(sql_escape(i) for i in ids[start:start + 150])
        types.extend(d1_client.select(
            f'SELECT overture_id, poi_type, rank FROM overture_poi_type WHERE overture_id IN ({chunk})'))
        attributes.extend(d1_client.select(
            f'SELECT overture_id, dimension, value FROM overture_poi_attribute WHERE overture_id IN ({chunk})'))
    return pois, types, attributes


def write_export(place_id, build_id, pois, types, attributes, out_path):
    """The client-download export, Overture-shaped.

    Same idea as classify_and_load.write_sqlite_export: one Place, one build,
    flattened, with `_export_meta` carrying what the app compares against
    `/coverage` before re-downloading. `overture_id` is the key, named for
    what it is — the app records provenance per source (CLAUDE.md), and a
    column called `fsq_place_id` holding Overture ids is how that gets lost.
    """
    if os.path.exists(out_path):
        os.remove(out_path)
    connection = sqlite3.connect(out_path)
    connection.executescript("""
        CREATE TABLE poi (
          overture_id      TEXT PRIMARY KEY,
          name             TEXT NOT NULL,
          name_local       TEXT,
          name_local_lang  TEXT,
          names_json       TEXT,
          country_code     TEXT,
          lat              REAL NOT NULL,
          lng              REAL NOT NULL,
          primary_poi_type TEXT NOT NULL,
          brand            TEXT,
          address          TEXT,
          open_min         INTEGER,
          close_min        INTEGER
        );
        CREATE TABLE poi_type (
          overture_id TEXT NOT NULL,
          poi_type    TEXT NOT NULL,
          rank        INTEGER NOT NULL,
          PRIMARY KEY (overture_id, poi_type)
        );
        CREATE TABLE poi_attribute (
          overture_id TEXT NOT NULL,
          dimension   TEXT NOT NULL,
          value       TEXT NOT NULL,
          PRIMARY KEY (overture_id, dimension, value)
        );
        CREATE INDEX idx_poi_type_lookup ON poi_type (poi_type);
        CREATE TABLE _export_meta (
          place_id         TEXT NOT NULL,
          build_id         TEXT NOT NULL,
          generated_at     TEXT NOT NULL,
          pipeline_version TEXT NOT NULL,
          source           TEXT NOT NULL,
          row_count        INTEGER NOT NULL
        );
    """)
    connection.executemany(
        'INSERT INTO poi VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [(r['overture_id'], r['name'], r.get('name_local'), r.get('name_local_lang'),
          r.get('names_json'), r.get('country_code'),
          r['lat'], r['lng'], r['primary_poi_type'], r.get('brand'),
          r.get('address'), r.get('open_min'), r.get('close_min')) for r in pois])
    connection.executemany('INSERT OR IGNORE INTO poi_type VALUES (?,?,?)',
                           [(r['overture_id'], r['poi_type'], r['rank']) for r in types])
    connection.executemany('INSERT OR IGNORE INTO poi_attribute VALUES (?,?,?)',
                           [(r['overture_id'], r['dimension'], r['value']) for r in attributes])
    connection.execute('INSERT INTO _export_meta VALUES (?,?,?,?,?,?)', (
        place_id, build_id, datetime.datetime.now(datetime.timezone.utc).isoformat(),
        EXPORT_VERSION, BUILD_SOURCE, len(pois)))
    connection.commit()
    connection.close()
    return out_path


def export_place(place_id, build_id, bbox):
    """Write and upload the export for one Place; returns (rows, extent)."""
    pois, types, attributes = served_rows(*bbox)
    # A hidden row (a twin, a cleaned-up landmark) is not served, so not downloaded.
    hidden = {r['source_id'] for r in d1_client.select(
        "SELECT source_id FROM poi_source_correction WHERE source = 'overture' AND visible = 0")}
    pois = [p for p in pois if p['overture_id'] not in hidden]
    local = os.path.join(extract.BUILD_DIR, f'export_{place_id}_{build_id}.sqlite')
    try:
        write_export(place_id, build_id, pois, types, attributes, local)
        r2_client.upload_file(local, f'exports/{place_id}/{build_id}.sqlite')
    finally:
        # A country run writes one of these per settlement; R2 holds the
        # copy that matters.
        if os.path.exists(local):
            os.remove(local)
    return len(pois), extent_of(pois)


# --------------------------------------------------------------------------- build log

def open_build(place_id, build_id, started_at):
    d1_client.execute(
        'INSERT INTO build_log (build_id, place_id, started_at, status, pipeline_version, source) VALUES '
        f"({sql_escape(build_id)}, {sql_escape(place_id)}, {sql_escape(started_at)}, 'building', "
        f"{sql_escape(EXPORT_VERSION)}, {sql_escape(BUILD_SOURCE)})")


def extent_of(pois):
    if not pois:
        return None
    lats = [r['lat'] for r in pois]
    lngs = [r['lng'] for r in pois]
    return {'min_lat': min(lats), 'max_lat': max(lats), 'min_lng': min(lngs), 'max_lng': max(lngs)}


# --------------------------------------------------------------------------- place

def bbox_around(lat, lng, radius_m):
    """(min_lat, max_lat, min_lng, max_lng) of the square holding the circle."""
    lat_span = radius_m / METERS_PER_DEGREE
    lng_span = radius_m / (METERS_PER_DEGREE * max(math.cos(math.radians(lat)), 0.01))
    return (lat - lat_span, lat + lat_span, lng - lng_span, lng + lng_span)


# KAN-609: a user is waiting, so Overture is asked again within seconds.
QUICK_WAITS_S = (10, 30, 60)


def quickly(call, *args, **kwargs):
    for wait in QUICK_WAITS_S:
        try:
            return call(*args, **kwargs)
        except Exception as error:
            print(f'[overture_place] Overture did not answer, again in {wait}s: {error}')
            time.sleep(wait)
    return call(*args, **kwargs)


def map_place(place_id):
    """The Overture Place build (KAN-605): 500 m around the user who asked so
    there is something to show, then 5 km, then the whole Place. Only after all
    of it is the Place reported built. Raises after reporting."""
    print(f'[overture_place] mapping place: {place_id}')
    # Reads through the binding, as run_overture_country does; the Worker
    # sets this too, and a propagation regression must not reach npx.
    os.environ['D1_INTERNAL'] = '1'
    started = time.monotonic()
    stage = 'resolve_place_bounds'
    build_id = str(uuid.uuid4())
    opened = False
    try:
        lat, lng = float(os.environ['PLACE_LAT']), float(os.environ['PLACE_LNG'])
        country_code = os.environ.get('PLACE_COUNTRY') or None
        if not country_code:
            print(f'[overture_place] {place_id}: no country given; the bbox pull is unfiltered')
        stage = 'overture_release'
        release = quickly(extract_overture.latest_release)
        work_dir = os.path.join(extract.BUILD_DIR, f'overture-place-{build_id}')
        os.makedirs(work_dir, exist_ok=True)
        staged, decisions = 0, {}
        for step in (*BUILD_RADII_M, 'place'):
            if step == 'place':
                # Looked up only now, so it never delays what the user waits for.
                stage = 'resolve_place_bounds'
                bbox = nominatim_client.lookup_place(place_id)[0]
            else:
                bbox = bbox_around(lat, lng, step)
            csv_path = os.path.join(work_dir, f'{step}.csv')
            raw_key = f'overture-place-sources/{place_id}/{build_id}-{step}.csv'
            stage = f'overture_extract_{step}'
            quickly(extract_overture.extract_bbox, *bbox, out_path=csv_path, release=release, country=country_code)
            stage = f'raw_extract_upload_{step}'
            r2_client.upload_file(csv_path, raw_key)
            if not opened:
                stage = 'build_log'
                open_build(place_id, build_id, datetime.datetime.now(datetime.timezone.utc).isoformat())
                opened = True
            stage = f'stage_candidates_{step}'
            staged += load_overture_candidates.load(
                csv_path, raw_key, unserved=candidate_memory.read(country_code))
            stage = f'promote_{step}'
            for status, count in promote_overture_candidates.run_country(PROMOTION_PAGE_SIZE, raw_key).items():
                decisions[status] = decisions.get(status, 0) + count
            print(f'[overture_place] {place_id}: {step} served after {time.monotonic() - started:.1f}s')
            if step != 'place':   # the whole Place is told by build-complete
                worker_client.build_stage(place_id)
        stage = 'export'
        rows_loaded, extent = export_place(place_id, build_id, bbox)
        stage = 'build_complete_callback'
        worker_client.build_complete(
            place_id=place_id, build_id=build_id,
            rows_loaded=rows_loaded, rows_skipped=max(staged - rows_loaded, 0),
            r2_key=raw_key, extent=extent)
        print(f'[overture_place] place {place_id} mapped: {rows_loaded} rows served, decisions {decisions}')
    except Exception as error:
        traceback.print_exc()
        if opened:
            worker_client.build_failed(place_id, build_id, stage, f'{type(error).__name__}: {error}')
        else:
            worker_client.place_failed(place_id, stage, type(error).__name__)
        raise
    # KAN-609: the town is ready and stays ready. The Worker runs its steps
    # once every waiting town has its Overture places.
    return {'build_id': build_id, 'rows_loaded': rows_loaded, 'staged': staged, 'decisions': decisions}


def release_sources(place_id, build_id):
    """KAN-609. Data is kept while it is needed and deleted once we know it is
    not (owner, 2026-12-17). The town's raw Overture files go once its steps are
    in. The region's OpenStreetMap file stays: it goes only when the whole
    region is marked done. A file that cannot be deleted never fails the town."""
    try:
        for step in (*BUILD_RADII_M, 'place'):
            r2_client.delete_file(f'overture-place-sources/{place_id}/{build_id}-{step}.csv')
    except Exception as error:
        print(f'[overture_place] {place_id}: files not deleted: {error}')


# A `building` row older than this belongs to a container that died.
BUILD_STALE_MIN = 30


def new_town_waiting():
    """KAN-609: whether a town is being built or waiting; the steps step aside."""
    cutoff = (datetime.datetime.now(datetime.timezone.utc)
              - datetime.timedelta(minutes=BUILD_STALE_MIN)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    return bool(d1_client.select(
        "SELECT 1 FROM town_event WHERE event_id LIKE 'build-wait:%' "
        f"OR (event_id LIKE 'building:%' AND sent_at > '{cutoff}') LIMIT 1"))


def run_steps(place_id, build_id, country_code, bbox=None):
    """The steps a ready town still lacks, then its export again. A failure is
    recorded on the town, which stays ready; the Worker tries again later."""
    stage = 'resolve_place_bounds'

    def on_step(name):
        nonlocal stage
        stage = name

    try:
        bbox = bbox or nominatim_client.lookup_place(place_id)[0]
        if not town_steps.run(place_id, country_code, bbox, on_step,
                              on_done=lambda: worker_client.build_stage(place_id),
                              should_pause=new_town_waiting):
            worker_client.steps_paused(place_id)
            return
        # The steps changed what is served, so the export is a new version with
        # its own id: a phone holding the old file sees the id change and
        # downloads again. The Worker moves the town to it only from `build_id`.
        stage = 'step_export'
        export_id = str(uuid.uuid4())
        open_build(place_id, export_id, datetime.datetime.now(datetime.timezone.utc).isoformat())
        rows_loaded, extent = export_place(place_id, export_id, bbox)
        stage = 'step_report'
        # Again: it clears an earlier failure and records what is served now.
        worker_client.build_complete(
            place_id=place_id, build_id=export_id, rows_loaded=rows_loaded,
            rows_skipped=0, r2_key='', extent=extent, steps_done=True, based_on=build_id)
        release_sources(place_id, build_id)
    except Exception as error:
        traceback.print_exc()
        worker_client.place_failed(place_id, stage, f'{type(error).__name__}: {error}')


# --------------------------------------------------------------------------- country

def export_country_places(country_code, run_id):
    """After a country run: an export for every mapped settlement, so the
    trip download stops serving the Foursquare snapshot.

    One build per settlement, keyed on the country run; a settlement whose
    export fails is logged and left on its previous build rather than
    failing the run — the D1 rows are already served.
    """
    try:
        places = d1_client.select(
            'SELECT place_id, min_lat, max_lat, min_lng, max_lng FROM place '
            f"WHERE country_code = {sql_escape(country_code)} AND status = 'mapped' AND min_lat IS NOT NULL")
    except Exception:
        traceback.print_exc()
        print(f'[overture_place] {country_code}: could not list settlements; no exports written')
        return {'exported': 0, 'failed': 0}
    written = failed = 0
    for place in places:
        build_id = f'{run_id}-{place["place_id"]}'
        bbox = (place['min_lat'], place['max_lat'], place['min_lng'], place['max_lng'])
        try:
            started = datetime.datetime.now(datetime.timezone.utc).isoformat()
            open_build(place['place_id'], build_id, started)
            rows, _ = export_place(place['place_id'], build_id, bbox)
            worker_client.build_complete(place_id=place['place_id'], build_id=build_id,
                                         rows_loaded=rows, rows_skipped=0, r2_key=None)
            written += 1
        except Exception:
            traceback.print_exc()
            failed += 1
    print(f'[overture_place] {country_code}: exports written for {written} settlements, {failed} failed')
    return {'exported': written, 'failed': failed}
