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

Rules, all decided in KAN-568 and kept in `src/areaGranularity.json`:

  * a small town is one area, named for the town: Alcobaça, Sintra. A tourist
    in a small town does not want one of its parishes;
  * a big city is split into its districts, the finest named level first
    (macrohood, then locality, then neighborhood): Belém, not Lisboa. A town is big at
    `bigCityMinPopulation`, or when listed in `include`; `exclude` beats both;
  * "the town" is a different Overture level in each country (Portugal's
    municipality is `county`), so a country must be configured before it is
    run. An unconfigured country stops the script rather than guess;
  * microhoods, regions and countries are never used;
  * a place inside no polygon takes the nearest area within `nearestMaxMetres`
    (a pier, a riverside spot), and a place with none that close leaves `area_id`
    NULL: nothing is invented;
  * only places nearby serves are touched: no retired or hidden Overture row, no
    removed curated row, nothing in the candidate tables. No place is imported;
  * the name is Overture's own-language primary name, in full and unchanged.

One pinned Overture release, passed in and written onto every `area` row.

  python3 assign_areas.py --country PT --release 2026-10-21.0 \\
      --bbox 38.58,-9.31,38.86,-8.97 --out-dir /tmp/kan568-lisbon
"""
import argparse
import csv
import json
import math
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from classify_and_load import encode_geohash, sql_escape  # noqa: E402

CLOUDFLARE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Finest first; a lower number wins.
# Parishes (locality) beat neighborhood: in Portugal a neighborhood is often a housing
# estate or a condominium ("Condomínio Douro Foz"), far smaller than the district meant.
LEVEL_RANK = {'macrohood': 0, 'locality': 1, 'neighborhood': 2, 'county': 3}
FINE_LEVELS = frozenset({'macrohood', 'neighborhood', 'locality'})
GRANULARITY_PATH = os.path.join(CLOUDFLARE_DIR, 'src', 'areaGranularity.json')
IDS_PER_STATEMENT = 150
STATEMENTS_PER_FILE = 400

# (table, id column, WHERE that keeps exactly the rows nearby serves). Not served,
# so never touched: a retired Overture row, one a reviewer hid, a removed curated
# row, and everything in the candidate tables.
TABLES = (
    ('overture_poi', 'overture_id',
     "retired_in_release IS NULL AND NOT EXISTS (SELECT 1 FROM poi_source_correction c "
     "WHERE c.source = 'overture' AND c.source_id = overture_poi.overture_id AND c.visible = 0)"),
    ('curated_poi', 'poi_id', "status = 'active' AND poi_id NOT LIKE 'multibanco:%'"),
    ('multibanco_poi', 'source_id', '1 = 1'),
)


def served_where(served, only_missing):
    return f"{served} AND area_id IS NULL" if only_missing else served

def load_granularity(country, path=GRANULARITY_PATH):
    """The granularity rules for one country, or an error if it has none."""
    with open(path, encoding='utf-8') as handle:
        config = json.load(handle)
    if country not in config['countries']:
        raise SystemExit(f"{country} has no entry in {os.path.basename(path)}: say which Overture level is its "
                         'town before running it (Portugal: county; Spain is not the same).')
    return {
        'country': country,
        'town_level': config['countries'][country]['townLevel'],
        'min_population': config['bigCityMinPopulation'],
        'nearest_m': config['nearestMaxMetres'],
        'include': {e['name'] for e in config['include'] if e['country'] == country},
        'exclude': {e['name'] for e in config['exclude'] if e['country'] == country},
    }


def is_big_city(town, rules):
    name = town['name']
    if name in rules['exclude']:
        return False
    return name in rules['include'] or (town.get('population') or 0) >= rules['min_population']


def _finest(candidates):
    return min(candidates, key=lambda c: (LEVEL_RANK[c['subtype']], c['size'], c['division_id']))


def pick_area(candidates, rules):
    """The division a place is shown under, or None.

    `candidates` are the divisions containing the place, each a dict with
    `division_id`, `subtype`, `name`, `size` (polygon area, any unit) and, for a
    town, `population`. A small town is one area; a big city is split into its
    districts. Among divisions of one level the smallest polygon wins
    (Barcelona's "Barcelonès" and "Barcelona" are both localities, and the town
    is the one meant), and a tie goes to the lower id so a re-run agrees.
    """
    eligible = [c for c in candidates if c.get('subtype') in LEVEL_RANK and (c.get('name') or '').strip()]
    if not eligible:
        return None
    towns = [c for c in eligible if c['subtype'] == rules['town_level']]
    if not towns:
        return _finest(eligible)
    town = min(towns, key=lambda c: (c['size'], c['division_id']))
    if not is_big_city(town, rules):
        return town
    districts = [c for c in eligible if c['subtype'] in FINE_LEVELS and c['subtype'] != rules['town_level']]
    return _finest(districts) if districts else town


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


def geohash_bounds(prefix):
    """(min_lat, min_lng, max_lat, max_lng) of a geohash cell."""
    lat_min, lat_max, lng_min, lng_max = -90.0, 90.0, -180.0, 180.0
    even = True
    for char in prefix:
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
    return lat_min, lng_min, lat_max, lng_max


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


def update_statements(table, id_column, area_id, ids, only_missing=False):
    """`UPDATE` statements for one area, at most IDS_PER_STATEMENT ids each.

    `only_missing` adds a guard so a row that already has an area is never
    overwritten: the job's emit run uses it, so a re-run changes nothing.
    """
    ids = sorted(ids)
    guard = ' AND area_id IS NULL' if only_missing else ''
    for start in range(0, len(ids), IDS_PER_STATEMENT):
        chunk = ids[start:start + IDS_PER_STATEMENT]
        listed = ', '.join(sql_escape(i) for i in chunk)
        yield f"UPDATE {table} SET area_id = {sql_escape(area_id)} WHERE {id_column} IN ({listed}){guard};"


def area_statement(area, release):
    return (
        'INSERT INTO area (area_id, name, level, lat, lng, country_code, source_release, city) VALUES '
        f"({sql_escape(area['division_id'])}, {sql_escape(area['name'].strip())}, {sql_escape(area['subtype'])}, "
        f"{area['lat']:.6f}, {area['lng']:.6f}, {sql_escape(area['country'])}, {sql_escape(release)}, "
        f"{sql_escape(area.get('city'))}) "
        # An upsert, not a replace: nothing the area row gained since (a city already filled)
        # is thrown away by a re-run that does not know it.
        'ON CONFLICT(area_id) DO UPDATE SET name = excluded.name, level = excluded.level, '
        'lat = excluded.lat, lng = excluded.lng, country_code = excluded.country_code, '
        'source_release = excluded.source_release, city = COALESCE(excluded.city, area.city);'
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


def read_places(prefixes, box, only_missing=False):
    min_lat, min_lng, max_lat, max_lng = box
    rows = []
    for table, id_column, served in TABLES:
        for prefix in prefixes:
            rows += [dict(r, table=table) for r in d1_read(
                f"SELECT {id_column} AS id, lat, lng FROM {table} "
                f"WHERE geohash >= '{prefix}' AND geohash < '{prefix}~' AND {served_where(served, only_missing)} "
                f"AND lat BETWEEN {min_lat} AND {max_lat} AND lng BETWEEN {min_lng} AND {max_lng}")]
    return rows


# ── DuckDB join ─────────────────────────────────────────────────────────────

def duckdb_statements(release, points_csv, out_csv, box, nearest_m, country=None):
    """The DuckDB statements of one join, in order (the CLI and the Python module both run them).

    `country` limits the divisions to one country, so a box across a border never writes
    or matches another country's areas. The division query reaches `nearest_m` beyond the
    box, so a polygon just outside it can still be the nearest area of a place at its edge.
    """
    min_lat, min_lng, max_lat, max_lng = box
    pad_lat = nearest_m / 111000.0
    pad_lng = pad_lat / max(math.cos(math.radians(max(abs(min_lat), abs(max_lat)))), 0.01)
    country_filter = f"\n     AND a.country = {sql_escape(country)}" if country else ''
    return [
        "INSTALL httpfs", "LOAD httpfs", "INSTALL spatial", "LOAD spatial", "SET s3_region='us-west-2'",
        f"CREATE TEMP TABLE pts AS SELECT * FROM read_csv({sql_escape(points_csv)}, header=true, "
        "types={'key':'VARCHAR','lat':'DOUBLE','lng':'DOUBLE'})",
        f"""CREATE TEMP TABLE div AS
  SELECT a.division_id, a.subtype, a.names.primary AS name, a.country, a.geometry,
         ST_Area(a.geometry) AS size, v.population,
         -- the municipality the area belongs to ("Lisboa" for Arroios, "Alcobaça" for itself)
         list_filter(v.hierarchies[1], lambda h: h.subtype = 'county')[1].name AS city,
         a.bbox.xmin AS xmin, a.bbox.xmax AS xmax, a.bbox.ymin AS ymin, a.bbox.ymax AS ymax,
         ST_Y(ST_PointOnSurface(a.geometry)) AS clat, ST_X(ST_PointOnSurface(a.geometry)) AS clng
    FROM read_parquet('s3://overturemaps-us-west-2/release/{release}/theme=divisions/type=division_area/*.parquet') a
    LEFT JOIN read_parquet('s3://overturemaps-us-west-2/release/{release}/theme=divisions/type=division/*.parquet') v
           ON v.id = a.division_id
   WHERE a.class = 'land'
     AND a.subtype IN ('macrohood', 'neighborhood', 'locality', 'county')
     AND a.bbox.xmax >= {min_lng - pad_lng} AND a.bbox.xmin <= {max_lng + pad_lng}
     AND a.bbox.ymax >= {min_lat - pad_lat} AND a.bbox.ymin <= {max_lat + pad_lat}{country_filter}""",
        """CREATE TEMP TABLE inside AS
  SELECT p.key, d.division_id, d.subtype, d.name, d.country, d.size, d.population, d.city, d.clat, d.clng, 0 AS near
    FROM pts p JOIN div d ON ST_Contains(d.geometry, ST_Point(p.lng, p.lat))""",
        # A place inside no polygon (a pier, a riverside spot, a sliver between two areas)
        # takes the nearest area within nearest_m metres. `size` then carries the distance,
        # so among divisions of one level the nearest wins. The distance is in metres: the
        # polygon and the point are squeezed east-west by cos(latitude) first, and a polygon
        # whose box is farther than the limit is never measured.
        f"""COPY (
  SELECT * FROM inside
  UNION ALL
  SELECT key, division_id, subtype, name, country, dist AS size, population, city, clat, clng, 1 AS near FROM (
    SELECT p.key, d.division_id, d.subtype, d.name, d.country, d.population, d.city, d.clat, d.clng,
           ST_Distance(ST_Affine(d.geometry, cos(radians(p.lat)), 0, 0, 1, 0, 0),
                       ST_Point(p.lng * cos(radians(p.lat)), p.lat)) * 111320 AS dist
      FROM pts p JOIN div d
        ON p.lng >= d.xmin - {pad_lng} AND p.lng <= d.xmax + {pad_lng}
       AND p.lat >= d.ymin - {pad_lat} AND p.lat <= d.ymax + {pad_lat}
     WHERE p.key NOT IN (SELECT key FROM inside)
  ) WHERE dist <= {nearest_m}
) TO {sql_escape(out_csv)} (HEADER, DELIMITER ',')""",
    ]


def duckdb_script(release, points_csv, out_csv, box, nearest_m, country=None):
    return ';\n'.join(duckdb_statements(release, points_csv, out_csv, box, nearest_m, country)) + ';\n'


def run_duckdb(statements):
    """The container has the `duckdb` Python module and no CLI; a laptop usually has the CLI."""
    try:
        import duckdb
    except ImportError:
        duckdb = None
    if duckdb is not None:
        connection = duckdb.connect()
        try:
            for statement in statements:
                connection.execute(statement)
        finally:
            connection.close()
        return
    run = subprocess.run(['duckdb'], input=';\n'.join(statements) + ';\n', capture_output=True, text=True)
    if run.returncode != 0:
        raise RuntimeError(f'duckdb failed: {(run.stdout + run.stderr)[-1500:]}')


def read_candidates(path):
    by_key = {}
    with open(path, newline='', encoding='utf-8') as handle:
        for row in csv.DictReader(handle):
            by_key.setdefault(row['key'], []).append({
                'division_id': row['division_id'], 'subtype': row['subtype'], 'name': row['name'],
                'country': row['country'], 'size': float(row['size']), 'city': (row.get('city') or '').strip() or None,
                'population': int(row['population']) if row['population'] else None,
                'lat': float(row['clat']), 'lng': float(row['clng']), 'near': row['near'] == '1',
            })
    return by_key


def write_sql(path, statements):
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write('\n'.join(statements) + '\n')


def compute_assignments(places, box, release, rules, work_dir):
    """Decide an area for each place, and for each geohash-6 cell they sit in.

    `places` are dicts with `table`, `id`, `lat`, `lng`. The same join serves
    both: a cell's area is the area of its centre, all a one-at-a-time insert
    needs. Returns {areas, members, cells, nearest, empty}: `members` maps
    (table, area_id) to place ids; `nearest` counts places given an area by the
    nearest-within-limit rule; `empty` counts places given none.
    """
    os.makedirs(work_dir, exist_ok=True)
    points = os.path.join(work_dir, 'points.csv')
    cells = set()
    with open(points, 'w', newline='', encoding='utf-8') as handle:
        writer = csv.writer(handle)
        writer.writerow(['key', 'lat', 'lng'])
        for place in places:
            writer.writerow([f"{place['table']}|{place['id']}", place['lat'], place['lng']])
            cells.add(encode_geohash(place['lat'], place['lng'], 6))
        for cell in sorted(cells):
            lat, lng = geohash_centre(cell)
            writer.writerow([f'cell|{cell}', lat, lng])

    joined = os.path.join(work_dir, 'joined.csv')
    run_duckdb(duckdb_statements(release, points, joined, box, rules['nearest_m'], rules.get('country')))
    candidates = read_candidates(joined)

    areas, members, cell_area, nearest = {}, {}, {}, 0
    for key, found in candidates.items():
        chosen = pick_area(found, rules)
        if chosen is None:
            continue
        kind, ident = key.split('|', 1)
        areas[chosen['division_id']] = chosen
        if kind == 'cell':
            cell_area[ident] = chosen['division_id']
        else:
            members.setdefault((kind, chosen['division_id']), []).append(ident)
            nearest += 1 if chosen['near'] else 0
    placed = sum(len(ids) for ids in members.values())
    return {'areas': areas, 'members': members, 'cells': cell_area, 'nearest': nearest, 'empty': len(places) - placed}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--country', required=True, help='ISO 3166-1 alpha-2, for the log only')
    parser.add_argument('--release', required=True, help='pinned Overture release, e.g. 2026-10-21.0')
    parser.add_argument('--bbox', required=True, help='min_lat,min_lng,max_lat,max_lng')
    parser.add_argument('--out-dir', required=True)
    parser.add_argument('--only-missing', action='store_true',
                        help='touch only served places that have no area yet (a top-up, not a rewrite)')
    args = parser.parse_args(argv)

    rules = load_granularity(args.country)
    box = tuple(float(v) for v in args.bbox.split(','))
    if len(box) != 4 or box[0] >= box[2] or box[1] >= box[3]:
        parser.error('--bbox must be min_lat,min_lng,max_lat,max_lng')
    os.makedirs(args.out_dir, exist_ok=True)
    # A file from an earlier run would be applied with this run's, so it goes first.
    for name in os.listdir(args.out_dir):
        if name == '01-area.sql' or (name.startswith('02-update-') and name.endswith('.sql')):
            os.remove(os.path.join(args.out_dir, name))

    places = read_places(geohash_prefixes(*box), box, args.only_missing)
    print(f'{args.country}: {len(places)} served places in the box', file=sys.stderr)
    result = compute_assignments(places, box, args.release, rules, args.out_dir)

    write_sql(os.path.join(args.out_dir, '01-area.sql'),
              [area_statement(a, args.release) for a in sorted(result['areas'].values(), key=lambda a: a['division_id'])]
              + [cell_statement(c, a) for c, a in sorted(result['cells'].items())])
    for table, id_column, _ in TABLES:
        statements = [s for (t, area_id), ids in sorted(result['members'].items()) if t == table
                      for s in update_statements(table, id_column, area_id, ids, args.only_missing)]
        for part, start in enumerate(range(0, len(statements), STATEMENTS_PER_FILE)):
            write_sql(os.path.join(args.out_dir, f'02-update-{table}-{part:03d}.sql'),
                      statements[start:start + STATEMENTS_PER_FILE])
    print(f"{len(result['areas'])} areas, {len(places) - result['empty']} of {len(places)} places assigned "
          f"({result['nearest']} by proximity), {result['empty']} left empty, {len(result['cells'])} cells -> {args.out_dir}",
          file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
