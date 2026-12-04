"""KAN-568. Give every served place the smallest named area it sits in.

"Lisboa" covers Belém and a dozen other districts, so a place's city name cannot
say where in a city it is. Overture's `divisions` theme can: Belém is a locality,
Gràcia and Chamberí are macrohoods, Sintra is a county. This script finds, for
each place, the smallest of those that contains it and writes it down once,
before the place is served. The app never works an area out.

What it does, for one bounded region (Lisbon first; never a whole country in one
run):

  1. reads the served places inside --bbox from D1 (read-only, by geohash range,
     the indexed path) for overture_poi, curated_poi and multibanco_poi;
  2. joins them to Overture's division areas with DuckDB (point in polygon);
  3. picks one area per place by `pick_area`;
  4. writes SQL files into --out-dir: the `area` rows, the `area_cell` rows, and
     `UPDATE <table> SET area_id` statements, at most 150 ids each (the D1
     request limit in cloudflare/CLAUDE.md).

It writes files and nothing else. Applying them is a separate, deliberate step:

  cd cloudflare
  npx wrangler d1 execute brush-poi-registry --remote --file=<out-dir>/01-area.sql
  ... then each 02-update-*.sql, then migrations/0125_kan568_area_indexes.sql

Rules, all decided in KAN-568:

  * the finest named level wins: macrohood, neighborhood, locality, county;
  * microhoods are never used (too small), nor are regions or countries;
  * a place with no smaller area gets the larger one (Alcobaça keeps its own
    name), and a place inside none leaves `area_id` NULL — nothing is invented;
  * the name is Overture's own-language primary name, with a trailing
    parenthesised list of parishes removed ("Sintra (Santa Maria e São Miguel,
    …)" is "Sintra").

One pinned Overture release, passed in and written onto every `area` row.

  python3 assign_areas.py --country PT --release 2026-10-21.0 \\
      --bbox 38.58,-9.31,38.86,-8.97 --out-dir /tmp/kan568-lisbon
"""
import argparse
import csv
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from classify_and_load import encode_geohash, sql_escape  # noqa: E402

CLOUDFLARE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Finest first. The rank is the whole rule: a lower number wins.
LEVEL_RANK = {'macrohood': 0, 'neighborhood': 1, 'locality': 2, 'county': 3}
IDS_PER_STATEMENT = 150
STATEMENTS_PER_FILE = 400

# (table, id column, extra WHERE so the script touches only served rows)
TABLES = (
    ('overture_poi', 'overture_id', 'retired_in_release IS NULL'),
    ('curated_poi', 'poi_id', "status = 'active'"),
    ('multibanco_poi', 'source_id', '1 = 1'),
)

_PARISH_LIST = re.compile(r'\s*\([^)]*\)\s*$')


def display_name(name):
    """Overture's primary name without a trailing parenthesised parish list."""
    shortened = _PARISH_LIST.sub('', name or '').strip()
    return shortened or (name or '').strip()


def pick_area(candidates):
    """The division a place is shown under, or None.

    `candidates` are the divisions containing the place, each a dict with
    `division_id`, `subtype`, `name` and `size` (the polygon's area, any unit).
    Finest level wins; among divisions of the same level the smallest polygon
    does (Barcelona's "Barcelonès" and "Barcelona" are both localities, and the
    town is the one meant). Ties after that go to the lower id so a re-run
    chooses the same one.
    """
    eligible = [c for c in candidates if c.get('subtype') in LEVEL_RANK and (c.get('name') or '').strip()]
    if not eligible:
        return None
    return min(eligible, key=lambda c: (LEVEL_RANK[c['subtype']], c['size'], c['division_id']))


def geohash_prefixes(min_lat, min_lng, max_lat, max_lng, precision=5):
    """Every geohash prefix that touches the box, so the read uses the index."""
    prefixes = set()
    step = 0.02  # well under a precision-5 cell (~0.044 deg), so no cell is skipped
    lat = min_lat
    while lat <= max_lat + step:
        lng = min_lng
        while lng <= max_lng + step:
            prefixes.add(encode_geohash(min(lat, max_lat), min(lng, max_lng), precision))
            lng += step
        lat += step
    return sorted(prefixes)


_BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz'


def geohash_centre(cell):
    """The centre point (lat, lng) of a geohash cell."""
    lat_min, lat_max, lng_min, lng_max = -90.0, 90.0, -180.0, 180.0
    even = True
    for char in cell:
        value = _BASE32.index(char)
        for bit in (16, 8, 4, 2, 1):
            on = bool(value & bit)
            if even:
                mid = (lng_min + lng_max) / 2
                lng_min, lng_max = (mid, lng_max) if on else (lng_min, mid)
            else:
                mid = (lat_min + lat_max) / 2
                lat_min, lat_max = (mid, lat_max) if on else (lat_min, mid)
            even = not even
    return (lat_min + lat_max) / 2, (lng_min + lng_max) / 2


def update_statements(table, id_column, area_id, ids):
    """`UPDATE` statements for one area, at most IDS_PER_STATEMENT ids each."""
    ids = sorted(ids)
    for start in range(0, len(ids), IDS_PER_STATEMENT):
        chunk = ids[start:start + IDS_PER_STATEMENT]
        listed = ', '.join(sql_escape(i) for i in chunk)
        yield f"UPDATE {table} SET area_id = {sql_escape(area_id)} WHERE {id_column} IN ({listed});"


def area_statement(area, release):
    return (
        'INSERT OR REPLACE INTO area (area_id, name, level, lat, lng, country_code, source_release) VALUES '
        f"({sql_escape(area['division_id'])}, {sql_escape(display_name(area['name']))}, {sql_escape(area['subtype'])}, "
        f"{area['lat']:.6f}, {area['lng']:.6f}, {sql_escape(area['country'])}, {sql_escape(release)});"
    )


def cell_statement(cell, area_id):
    return f"INSERT OR REPLACE INTO area_cell (cell, area_id) VALUES ({sql_escape(cell)}, {sql_escape(area_id)});"


# ── D1 reads ────────────────────────────────────────────────────────────────

def d1_read(sql):
    """One read-only statement through wrangler, retried 3 times (cloudflare/CLAUDE.md)."""
    last = ''
    for _ in range(3):
        run = subprocess.run(
            ['npx', 'wrangler', 'd1', 'execute', 'brush-poi-registry', '--remote', '--json', '--command', sql],
            cwd=CLOUDFLARE_DIR, capture_output=True, text=True)
        if run.returncode == 0:
            payload = json.loads(run.stdout)
            return payload[0]['results']
        last = (run.stdout + run.stderr)[-1000:]
        if '429' in last:
            break  # HTTP 429 is stop, never retry-harder
    raise RuntimeError(f'D1 read failed: {last}')


def read_places(prefixes, box):
    min_lat, min_lng, max_lat, max_lng = box
    rows = []
    for table, id_column, served in TABLES:
        for prefix in prefixes:
            rows += [dict(r, table=table) for r in d1_read(
                f"SELECT {id_column} AS id, lat, lng FROM {table} "
                f"WHERE geohash >= '{prefix}' AND geohash < '{prefix}~' AND {served} "
                f"AND lat BETWEEN {min_lat} AND {max_lat} AND lng BETWEEN {min_lng} AND {max_lng}")]
    return rows


# ── DuckDB join ─────────────────────────────────────────────────────────────

def duckdb_script(release, points_csv, out_csv, box):
    min_lat, min_lng, max_lat, max_lng = box
    return f"""
INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2';
CREATE TEMP TABLE pts AS SELECT * FROM read_csv('{points_csv}', header=true, types={{'key':'VARCHAR','lat':'DOUBLE','lng':'DOUBLE'}});
CREATE TEMP TABLE div AS
  SELECT id AS division_id, subtype, names.primary AS name, country, geometry,
         ST_Area(geometry) AS size,
         ST_Y(ST_PointOnSurface(geometry)) AS clat, ST_X(ST_PointOnSurface(geometry)) AS clng
    FROM read_parquet('s3://overturemaps-us-west-2/release/{release}/theme=divisions/type=division_area/*.parquet')
   WHERE class = 'land'
     AND subtype IN ('macrohood', 'neighborhood', 'locality', 'county')
     AND bbox.xmax >= {min_lng} AND bbox.xmin <= {max_lng}
     AND bbox.ymax >= {min_lat} AND bbox.ymin <= {max_lat};
COPY (
  SELECT p.key, d.division_id, d.subtype, d.name, d.country, d.size, d.clat, d.clng
    FROM pts p JOIN div d ON ST_Contains(d.geometry, ST_Point(p.lng, p.lat))
) TO '{out_csv}' (HEADER, DELIMITER ',');
"""


def run_duckdb(script):
    run = subprocess.run(['duckdb'], input=script, capture_output=True, text=True)
    if run.returncode != 0:
        raise RuntimeError(f'duckdb failed: {(run.stdout + run.stderr)[-1500:]}')


def read_candidates(path):
    by_key = {}
    with open(path, newline='', encoding='utf-8') as handle:
        for row in csv.DictReader(handle):
            by_key.setdefault(row['key'], []).append({
                'division_id': row['division_id'], 'subtype': row['subtype'], 'name': row['name'],
                'country': row['country'], 'size': float(row['size']),
                'lat': float(row['clat']), 'lng': float(row['clng']),
            })
    return by_key


def write_sql(path, statements):
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write('\n'.join(statements) + '\n')


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--country', required=True, help='ISO 3166-1 alpha-2, for the log only')
    parser.add_argument('--release', required=True, help='pinned Overture release, e.g. 2026-10-21.0')
    parser.add_argument('--bbox', required=True, help='min_lat,min_lng,max_lat,max_lng')
    parser.add_argument('--out-dir', required=True)
    args = parser.parse_args(argv)

    box = tuple(float(v) for v in args.bbox.split(','))
    if len(box) != 4 or box[0] >= box[2] or box[1] >= box[3]:
        parser.error('--bbox must be min_lat,min_lng,max_lat,max_lng')
    os.makedirs(args.out_dir, exist_ok=True)

    places = read_places(geohash_prefixes(*box), box)
    print(f'{args.country}: {len(places)} served places in the box', file=sys.stderr)

    # Places and the geohash-6 cells they sit in share one join: a cell's area
    # is the area of its centre, which is all a one-at-a-time insert needs.
    points = os.path.join(args.out_dir, 'points.csv')
    with open(points, 'w', newline='', encoding='utf-8') as handle:
        writer = csv.writer(handle)
        writer.writerow(['key', 'lat', 'lng'])
        cells = set()
        for place in places:
            writer.writerow([f"{place['table']}|{place['id']}", place['lat'], place['lng']])
            cells.add(encode_geohash(place['lat'], place['lng'], 6))
        for cell in sorted(cells):
            lat, lng = geohash_centre(cell)
            writer.writerow([f'cell|{cell}', lat, lng])

    joined = os.path.join(args.out_dir, 'joined.csv')
    run_duckdb(duckdb_script(args.release, points, joined, box))
    candidates = read_candidates(joined)

    areas, members, cell_area = {}, {}, {}
    for key, found in candidates.items():
        chosen = pick_area(found)
        if chosen is None:
            continue
        kind, ident = key.split('|', 1)
        areas[chosen['division_id']] = chosen
        if kind == 'cell':
            cell_area[ident] = chosen['division_id']
        else:
            members.setdefault((kind, chosen['division_id']), []).append(ident)

    write_sql(os.path.join(args.out_dir, '01-area.sql'),
              [area_statement(a, args.release) for a in sorted(areas.values(), key=lambda a: a['division_id'])]
              + [cell_statement(c, a) for c, a in sorted(cell_area.items())])

    for table, id_column, _ in TABLES:
        statements = [s for (t, area_id), ids in sorted(members.items()) if t == table
                      for s in update_statements(table, id_column, area_id, ids)]
        for part, start in enumerate(range(0, len(statements), STATEMENTS_PER_FILE)):
            write_sql(os.path.join(args.out_dir, f'02-update-{table}-{part:03d}.sql'),
                      statements[start:start + STATEMENTS_PER_FILE])

    placed = sum(len(ids) for ids in members.values())
    print(f'{len(areas)} areas, {placed} of {len(places)} places assigned, '
          f'{len(places) - placed} left empty, {len(cell_area)} cells -> {args.out_dir}', file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
