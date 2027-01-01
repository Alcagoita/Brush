"""KAN-609. What happens to a new town after Overture, in order.

Each step is recorded in `place_step` when it finishes and is never run again,
so a build that stopped picks up where it stopped. Every write is safe to
repeat: a curated row is unique on its OpenStreetMap element.

The town is reported built only when all the steps have run, and nothing here
runs in a country that is done (owner, 2026-12-13). The rules are the ones
Portugal's imports used; where they would ask the owner, the row is skipped:
no place is better than a wrong or a double one.
"""
from __future__ import annotations

import datetime
import json
import os

import assign_areas
import d1_client
import dedupe_core_names
import extract
import extract_overture
import import_landmarks
import import_osm_archive as ia
import import_foursquare_tourism as fsq
import landmark_cleanup_job as cleanup
import landmark_identity as li
import local_names as names
import mall_footprints
import monasteries
import osm_town
from osm_food_candidates import types_for as food_types
import preflight_foursquare_archive as preflight
import rejection_registry
from classify_and_load import (
    NAME_TYPE_LANGUAGES, chain_place_name, encode_geohash, normalize_text, sql_escape, types_from_name,
)

ACTOR = 'kan-609'
MARGIN_DEG = 0.004   # ~400 m: a served row just outside the box still counts
COLUMNS = (*fsq.CURATED_COLUMNS, 'brand', 'country_code', 'names_json')
NOT_HIDDEN = ("overture_id NOT IN (SELECT source_id FROM poi_source_correction "
              "WHERE source = 'overture' AND visible = 0)")
BORDER_M = 400


def portuguese_names(country_code):
    """The words that read a type from a name are Portuguese. On another
    language they would invent places' types."""
    return names.language_of(country_code, None) == 'pt'


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


# --------------------------------------------------------------------------- the town

class Town:
    """One build's town: where it is, what is served there and what
    OpenStreetMap has. Both are read once, and only when a step asks."""

    def __init__(self, place_id, country_code, bbox):
        self.place_id, self.country_code, self.bbox = place_id, country_code, bbox
        rows = d1_client.select(f'SELECT name FROM place WHERE place_id = {sql_escape(place_id)}')
        self.name = rows[0]['name'] if rows else ''
        self._served = self._osm = None

    def box_where(self):
        min_lat, max_lat, min_lng, max_lng = self.bbox
        return (f'lat BETWEEN {min_lat - MARGIN_DEG!r} AND {max_lat + MARGIN_DEG!r} '
                f'AND lng BETWEEN {min_lng - MARGIN_DEG!r} AND {max_lng + MARGIN_DEG!r}')

    def own(self):
        """The served places a step may change. The box can cross a border, and
        another country's rows are not this town's to touch."""
        return [s for s in self.served() if s['country'] == self.country_code]

    def abroad(self, lat, lng):
        """Whether the nearest served place says this is another country."""
        near = [s for s in self.served() if ia._metres(lat, lng, s['lat'], s['lng']) <= BORDER_M ** 2]
        if not near:
            return False
        nearest = min(near, key=lambda s: ia._metres(lat, lng, s['lat'], s['lng']))
        return nearest['country'] not in (None, self.country_code)

    def served(self):
        if self._served is None:
            where = self.box_where()
            rows = d1_client.select(
                'SELECT overture_id AS id, name, lat, lng, primary_poi_type AS type, country_code AS country, '
                f"'overture' AS source FROM overture_poi WHERE {where} AND retired_in_release IS NULL AND {NOT_HIDDEN}")
            rows += d1_client.select(
                'SELECT poi_id AS id, name, lat, lng, primary_poi_type AS type, country_code AS country, '
                f"'curated' AS source FROM curated_poi WHERE {where} AND status = 'active'")
            self._served = [{**r, 'dedupe_name': normalize_text(r['name'] or '')} for r in rows]
        return self._served

    def osm(self):
        if self._osm is None:
            self._osm = dict(zip(('food', 'money', 'outings', 'malls', 'worship'), osm_town.fetch(self.bbox)))
            save_malls(self.place_id, self._osm['malls'])
        return self._osm


def save_malls(place_id, malls):
    for m in malls:
        d1_client.execute(
            'INSERT OR IGNORE INTO town_venue (venue_id, place_id, name, osm, lat, lng, rings_json) VALUES ('
            + ', '.join((sql_escape(m['venue_id']), sql_escape(place_id), sql_escape(m['name']),
                         sql_escape(m['osm']), repr(float(m['lat'])), repr(float(m['lng'])),
                         sql_escape(json.dumps(m['rings'])))) + ')')


def listed_centres(town):
    """The outlines whose store list we keep by hand: nothing is added inside."""
    out = dict(mall_footprints.load())
    stores = d1_client.select(
        f"SELECT lat, lng FROM curated_poi WHERE {town.box_where()} AND status = 'active' "
        "AND origin_source = 'operator_list'")
    for m in town.osm()['malls']:
        footprint = {'rings': m['rings'], 'buffer_m': 0}
        footprint['_box'] = (min(p[0] for r in m['rings'] for p in r), max(p[0] for r in m['rings'] for p in r),
                             min(p[1] for r in m['rings'] for p in r), max(p[1] for r in m['rings'] for p in r))
        if any(mall_footprints.metres_outside(s['lat'], s['lng'], footprint) == 0 for s in stores):
            out[m['venue_id']] = footprint
    return out


# --------------------------------------------------------------------------- writing

def other_names(tags):
    """The names OpenStreetMap records by language, as `names_json` holds them."""
    names = {key[5:]: name for key, name in tags.items()
             if key.startswith('name:') and len(key) in (7, 8) and name}
    return json.dumps(names, ensure_ascii=False, sort_keys=True) if names else None


def value(town, row, imported_at):
    name = chain_place_name(row['name'], row['types'][0] == 'laundry', town.country_code)
    fields = (
        sql_escape('osm:' + row['id']), sql_escape('community'), sql_escape(name),
        sql_escape(normalize_text(name)), repr(float(row['lat'])), repr(float(row['lng'])),
        sql_escape(encode_geohash(row['lat'], row['lng'], fsq.GEOHASH_PRECISION)), sql_escape(row['types'][0]),
        sql_escape(row['address'] or None), sql_escape('active'),
        sql_escape(imported_at), sql_escape(ACTOR), sql_escape(imported_at), sql_escape(ACTOR),
        sql_escape(ia.ORIGIN_SOURCE), sql_escape(row['id']), sql_escape(ia.ORIGIN_LICENCE),
        sql_escape(imported_at), sql_escape(f'town:{town.place_id}'),
        sql_escape(ia.osm_brand(name, row['types'][0], town.country_code)), sql_escape(town.country_code),
        sql_escape(None if name != row['name'] else other_names(row.get('tags') or {})),
    )
    return '(' + ', '.join(fields) + ')'


def stored_ids(ids, where=''):
    """Which of these places are in `curated_poi`, asked 150 ids at a time."""
    out = set()
    for start in range(0, len(ids), 150):
        out |= {r['poi_id'] for r in d1_client.select(
            f'SELECT poi_id FROM curated_poi WHERE {where}poi_id IN ('
            + ', '.join(sql_escape(i) for i in ids[start:start + 150]) + ')')}
    return out


def write(town, rows, found=()):
    """The rows as curated places of ours; returns how many are new.

    `found` is everything OpenStreetMap gave: a row written by a run that
    stopped before its other types gets them now."""
    imported_at = now_iso()
    prefix, where = rejection_registry.guarded_values(
        f'curated_poi ({", ".join(COLUMNS)})',
        'NOT ' + rejection_registry.rejected_origin(
            f"v.column{COLUMNS.index('origin_source') + 1}", f"v.column{COLUMNS.index('origin_id') + 1}"))
    before = stored_ids(['osm:' + r['id'] for r in rows])
    for statement in fsq.batched((value(town, r, imported_at) for r in rows), prefix,
                                 fsq.CURATED_INSERT_SUFFIX.replace(fsq._CURATED_WHERE, where)):
        d1_client.execute(statement)
    typed = {r['id']: r for r in [*found, *rows]}.values()
    # A rejected element is refused without an error, a removed row stays
    # removed, and another country's row is not this town's: ask what is ours.
    ours = stored_ids(['osm:' + r['id'] for r in typed],
                      f"status = 'active' AND country_code = {sql_escape(town.country_code)} AND ")
    extra = [f"({sql_escape('osm:' + r['id'])}, {sql_escape(fsq.EXTRA_TYPE_DIMENSION)}, {sql_escape(t)})"
             for r in typed if 'osm:' + r['id'] in ours for t in r['types'][1:] if t != r['types'][0]]
    for statement in fsq.batched(extra, fsq.ATTRIBUTE_INSERT_PREFIX, fsq.ATTRIBUTE_INSERT_SUFFIX):
        d1_client.execute(statement)
    # A row that was there already is served as it is stored, not as found now.
    new = [r for r in rows if 'osm:' + r['id'] in ours - before]
    town.served().extend(
        {'id': 'osm:' + r['id'], 'name': r['name'], 'dedupe_name': normalize_text(r['name']),
         'lat': r['lat'], 'lng': r['lng'], 'type': r['types'][0], 'source': 'curated',
         'country': town.country_code} for r in new)
    return len(new)


# --------------------------------------------------------------------------- steps

def new_beside(town, candidates, same_type_only=False):
    """The candidates we do not serve yet, by the archive import's rules. A
    cash machine is compared with cash machines only, or its own bank's branch
    next door would hide it."""
    footprints = listed_centres(town)
    everything = preflight.grid_index(town.served())
    grids, picked = {}, []
    for c in sorted(candidates, key=lambda r: r['id']):
        poi_type = c['types'][0]
        if same_type_only:
            if poi_type not in grids:
                grids[poi_type] = preflight.grid_index([s for s in town.served() if s['type'] == poi_type])
            grid = grids[poi_type]
        else:
            grid = everything
        record = {**c, 'type': poi_type, 'dedupe_name': normalize_text(c['name']), 'locality': town.name}
        if town.abroad(c['lat'], c['lng']) or ia.decide(record, grid, footprints) != 'import':
            continue
        picked.append(c)
        # Two OpenStreetMap elements for one place: the first one wins.
        grid.setdefault((int(c['lat'] // preflight.CELL), int(c['lng'] // preflight.CELL)), []).append(record)
    return picked


def cafes_bakeries(town):
    found = town.osm()['food']
    if not portuguese_names(town.country_code):
        # Without the name, only OpenStreetMap's own tags say what it sells.
        found = [{**r, 'types': food_types({k: v for k, v in r['tags'].items() if k != 'name'})} for r in found]
    return f'{write(town, new_beside(town, found), found)} of {len(found)} added'


def atms_banks(town):
    found = town.osm()['money']
    return f'{write(town, new_beside(town, found, same_type_only=True), found)} of {len(found)} added'


def one_line_each(town, rows):
    """A river is drawn in OpenStreetMap as many lines, and each would be a
    place of its own. A Place gets one: the piece nearest its middle, and none
    if it already has that river. Another Place along the same river gets its
    own (owner, 2026-12-18)."""
    min_lat, max_lat, min_lng, max_lng = town.bbox
    mid_lat, mid_lng = (min_lat + max_lat) / 2, (min_lng + max_lng) / 2

    def inside(r):
        return min_lat <= r['lat'] <= max_lat and min_lng <= r['lng'] <= max_lng

    def off_middle(r):
        return (r['lat'] - mid_lat) ** 2 + (r['lng'] - mid_lng) ** 2

    held = {(s['dedupe_name'], s['type']) for s in town.served() if inside(s)}
    nearest = {}
    for r in sorted((r for r in rows if r.get('line')), key=lambda r: r['id']):
        key = (normalize_text(r['name']), r['types'][0])
        if key not in held and (key not in nearest or off_middle(r) < off_middle(nearest[key])):
            nearest[key] = r
    return [r for r in rows if not r.get('line')] + list(nearest.values())


def landmarks(town):
    footprints = listed_centres(town)
    candidates = [dict(r, type=r['types'][0]) for r in one_line_each(town, town.osm()['outings'])
                  if not mall_footprints.mall_at(r['lat'], r['lng'], footprints)
                  and not town.abroad(r['lat'], r['lng'])]
    served = [s for s in town.served() if s['type'] in li.LANDMARK_TYPES]
    keep, _ = import_landmarks.plan(candidates, served, li.load_terms())
    # Every candidate, not only the new ones: the plan can change a type (a
    # garden to a park), and a retry writes the extra type from here.
    for row in candidates:
        row['types'] = list(dict.fromkeys([row['type'], *row['types']]))
    return f'{write(town, keep, candidates)} of {len(candidates)} added'


def tourism(town):
    # The only Foursquare archive the pipeline has is Portugal's, and Portugal is done.
    return f'no Foursquare archive for {town.country_code}'


def twins_cleanup(town):
    """Overture's own twins, then the landmark cleanup. Rows are hidden, never
    deleted, and an area the cleanup would hollow out is left as it is."""
    food = [s for s in town.own() if s['source'] == 'overture' and s['type'] in ia.FOOD_FAMILY]
    hide = []
    for group in dedupe_core_names.groups(food):
        keep = min(group, key=lambda p: p['id'])
        hide += [{'id': p['id'], 'source': 'overture', 'why': f'same place as "{keep["name"]}"'}
                 for p in group if p is not keep
                 and ia._metres(p['lat'], p['lng'], keep['lat'], keep['lng']) <= ia.CORE_TWIN_METRES ** 2]

    terms = li.load_terms()
    rows = [{**s, 'types': [s['type']]} for s in town.own() if s['type'] in li.LANDMARK_TYPES]
    li.add_place_names([town.name])
    li.learn_common_words(rows, terms)
    remove, held = cleanup.decide_area(rows, terms)
    if not held:
        hide += [{'id': r['id'], 'source': r['source'], 'why': why} for r, why, _ in remove]
    for statement in cleanup.soft_statements(hide, f'{ACTOR} cleanup', now_iso()):
        d1_client.execute(statement)
    gone = {x['id'] for x in hide}
    town.served()[:] = [s for s in town.served() if s['id'] not in gone]
    return f'{len(hide)} hidden' + (f'; landmarks left as they are: {held}' if held else '')


def add_type(place, poi_type):
    """One more type for a served place; returns 1 when it did not have it."""
    if place['source'] == 'overture':
        statement = ('INSERT OR IGNORE INTO overture_poi_type (overture_id, poi_type, rank) '
                     f"SELECT {sql_escape(place['id'])}, {sql_escape(poi_type)}, "
                     'COALESCE(MAX(rank), 0) + 1 FROM overture_poi_type '
                     f"WHERE overture_id = {sql_escape(place['id'])}")
    else:
        statement = ('INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) VALUES ('
                     f"{sql_escape(place['id'])}, {sql_escape(fsq.EXTRA_TYPE_DIMENSION)}, "
                     f'{sql_escape(poi_type)})')
    return (d1_client.execute(statement) or {}).get('changes', 0)


def name_types(town):
    # In any language, and first: a country with no word list has monasteries too.
    found = [p for p in town.own() if p['type'] in monasteries.FROM_TYPES and monasteries.named(p['name'])]
    recorded = town.osm()['outings'] + town.osm()['worship'] if found else []
    old = sum(add_type(p, t) for p in found for t in monasteries.types_to_add(p, recorded, li.metres))
    note = f'; {old} for monasteries' if old else ''

    place = d1_client.select(f'SELECT region FROM place WHERE place_id = {sql_escape(town.place_id)}')
    # A country with several languages reads names in the region's.
    language = names.language_of(town.country_code, place[0].get('region') if place else None)
    if language not in NAME_TYPE_LANGUAGES:
        return f'no word list for {town.country_code}{note}'
    added = sum(add_type(p, t) for p in town.own() for t in types_from_name(p['name'], (p['type'],), language))
    return f'{added} types added{note}'


def neighbourhoods(town):
    try:
        rules = assign_areas.load_granularity(town.country_code)
    except SystemExit:
        return f'no area rule for {town.country_code}'
    places = [{**s, 'table': 'overture_poi' if s['source'] == 'overture' else 'curated_poi'} for s in town.own()]
    min_lat, max_lat, min_lng, max_lng = town.bbox
    release = extract_overture.latest_release()
    result = assign_areas.compute_assignments(
        places, (min_lat, min_lng, max_lat, max_lng), release, rules,
        os.path.join(extract.BUILD_DIR, f'areas-{town.place_id}'))
    statements = [assign_areas.area_statement(a, release) for a in result['areas'].values()]
    statements += [assign_areas.cell_statement(c, a) for c, a in result['cells'].items()]
    for table, id_column, _ in assign_areas.TABLES:
        for (member_table, area_id), ids in result['members'].items():
            if member_table == table:
                statements += assign_areas.update_statements(table, id_column, area_id, ids, only_missing=True)
    for statement in statements:
        d1_client.execute(statement)
    return f'{len(places) - result["empty"]} of {len(places)} places named'


def local_names(town):
    place = d1_client.select(f'SELECT name, region FROM place WHERE place_id = {sql_escape(town.place_id)}')
    place = place[0] if place else {'name': '', 'region': None}
    language = names.language_of(town.country_code, place['region'])
    if not language:
        return f'no single local language for {place["region"] or town.country_code}'
    english = []
    for table, key, live in (('overture_poi', 'overture_id', 'retired_in_release IS NULL'),
                             ('curated_poi', 'poi_id', "status = 'active'")):
        if table == 'overture_poi':
            live += f' AND {NOT_HIDDEN}'
        rows = d1_client.select(
            f'SELECT {key} AS id, name, lat, lng, primary_poi_type AS type FROM {table} '
            f"WHERE {town.box_where()} AND {live} AND (name_local IS NULL OR name_local = '') "
            f'AND country_code = {sql_escape(town.country_code)}')
        english += [{**r, 'table': table, 'key': key} for r in rows if names.in_english(r)]
    if not english:
        return f'no English names ({language})'
    outings = town.osm()['outings']
    found = {r['id']: local for r in english if (local := names.from_osm(r, outings, language))}
    missing = [r for r in english if r['id'] not in found]
    if missing:
        found.update(names.from_wikidata(missing, language, os.path.join(extract.BUILD_DIR, 'wikidata')))
    recorded = len(found)
    for r in english:
        if r['id'] not in found:
            translated = names.translate(r['name'], language, place['name'])
            if translated:
                found[r['id']] = translated
    for r in english:
        if r['id'] in found:
            d1_client.execute(
                f"UPDATE {r['table']} SET name_local = {sql_escape(found[r['id']])}, "
                f'name_local_lang = {sql_escape(language)}, updated_at = {sql_escape(now_iso())} '
                f"WHERE {r['key']} = {sql_escape(r['id'])}")
    kept = sorted(r['name'] for r in english if r['id'] not in found)
    note = f'{recorded} recorded and {len(found) - recorded} translated ({language}), {len(kept)} left in English'
    return note + (': ' + '; '.join(kept[:30]) if kept else '')


# (name in `place_step`, the function). The order is the ticket's.
STEPS = (
    ('cafes_bakeries', cafes_bakeries),
    ('atms_banks', atms_banks),
    ('landmarks', landmarks),
    ('tourism', tourism),
    ('twins_cleanup', twins_cleanup),
    ('name_types', name_types),
    ('neighbourhoods', neighbourhoods),
    ('local_names', local_names),
)


def country_done(country_code):
    return bool(country_code and d1_client.select(
        f'SELECT 1 AS done FROM country WHERE country_code = {sql_escape(country_code)} '
        'AND completed_at IS NOT NULL'))


def run(place_id, country_code, bbox, on_step, steps=None, on_done=None, should_pause=None):
    """Run what the town still lacks. `on_step` names the stage, for the
    failure report. An exception leaves the finished steps recorded. Returns
    False when it stopped early because `should_pause` said so."""
    if country_done(country_code):
        return True
    finished = {r['step'] for r in d1_client.select(
        f'SELECT step FROM place_step WHERE place_id = {sql_escape(place_id)}')}
    town = None
    for name, step in steps or STEPS:
        if name in finished:
            continue
        if should_pause and should_pause():
            print(f'[town_steps] {place_id}: paused before {name}, a new town is waiting')
            return False
        on_step(f'step_{name}')
        town = town or Town(place_id, country_code, bbox)
        note = step(town)
        d1_client.execute(
            'INSERT OR IGNORE INTO place_step (place_id, step, finished_at, note) VALUES ('
            f'{sql_escape(place_id)}, {sql_escape(name)}, {sql_escape(now_iso())}, {sql_escape(note)})')
        print(f'[town_steps] {place_id}: {name} finished ({note})')
        if on_done:
            on_done()
    return True
