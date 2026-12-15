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

import d1_client
import import_landmarks
import import_osm_archive as ia
import import_foursquare_tourism as fsq
import landmark_identity as li
import mall_footprints
import osm_town
import preflight_foursquare_archive as preflight
import rejection_registry
from classify_and_load import encode_geohash, normalize_text, sql_escape

ACTOR = 'kan-609'
MARGIN_DEG = 0.004   # ~400 m: a served row just outside the box still counts
COLUMNS = (*fsq.CURATED_COLUMNS, 'brand', 'country_code')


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

    def served(self):
        if self._served is None:
            where = self.box_where()
            rows = d1_client.select(
                'SELECT overture_id AS id, name, lat, lng, primary_poi_type AS type, '
                f"'overture' AS source FROM overture_poi WHERE {where} AND retired_in_release IS NULL")
            rows += d1_client.select(
                'SELECT poi_id AS id, name, lat, lng, primary_poi_type AS type, '
                f"'curated' AS source FROM curated_poi WHERE {where} AND status = 'active'")
            self._served = [{**r, 'dedupe_name': normalize_text(r['name'] or '')} for r in rows]
        return self._served

    def osm(self):
        if self._osm is None:
            self._osm = dict(zip(('food', 'money', 'outings', 'malls'), osm_town.fetch(self.bbox)))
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

def value(town, row, imported_at):
    fields = (
        sql_escape('osm:' + row['id']), sql_escape('community'), sql_escape(row['name']),
        sql_escape(normalize_text(row['name'])), repr(float(row['lat'])), repr(float(row['lng'])),
        sql_escape(encode_geohash(row['lat'], row['lng'], fsq.GEOHASH_PRECISION)), sql_escape(row['types'][0]),
        sql_escape(row['address'] or None), sql_escape('active'),
        sql_escape(imported_at), sql_escape(ACTOR), sql_escape(imported_at), sql_escape(ACTOR),
        sql_escape(ia.ORIGIN_SOURCE), sql_escape(row['id']), sql_escape(ia.ORIGIN_LICENCE),
        sql_escape(imported_at), sql_escape(f'town:{town.place_id}'),
        sql_escape(ia.osm_brand(row['name'], row['types'][0])), sql_escape(town.country_code),
    )
    return '(' + ', '.join(fields) + ')'


def write(town, rows):
    """The rows as curated places of ours; returns how many were new."""
    imported_at = now_iso()
    prefix, where = rejection_registry.guarded_values(
        f'curated_poi ({", ".join(COLUMNS)})',
        'NOT ' + rejection_registry.rejected_origin(
            f"v.column{COLUMNS.index('origin_source') + 1}", f"v.column{COLUMNS.index('origin_id') + 1}"))
    statements = list(fsq.batched((value(town, r, imported_at) for r in rows), prefix,
                                  fsq.CURATED_INSERT_SUFFIX.replace(fsq._CURATED_WHERE, where)))
    extra = [f"({sql_escape('osm:' + r['id'])}, {sql_escape(fsq.EXTRA_TYPE_DIMENSION)}, {sql_escape(t)})"
             for r in rows for t in r['types'][1:] if t != r['types'][0]]
    statements += list(fsq.batched(extra, fsq.ATTRIBUTE_INSERT_PREFIX, fsq.ATTRIBUTE_INSERT_SUFFIX))
    for statement in statements:
        d1_client.execute(statement)
    town.served().extend(
        {'id': 'osm:' + r['id'], 'name': r['name'], 'dedupe_name': normalize_text(r['name']),
         'lat': r['lat'], 'lng': r['lng'], 'type': r['types'][0], 'source': 'curated'} for r in rows)
    return len(rows)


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
        if ia.decide(record, grid, footprints) != 'import':
            continue
        picked.append(c)
        # Two OpenStreetMap elements for one place: the first one wins.
        grid.setdefault((int(c['lat'] // preflight.CELL), int(c['lng'] // preflight.CELL)), []).append(record)
    return picked


def cafes_bakeries(town):
    found = town.osm()['food']
    return f'{write(town, new_beside(town, found))} of {len(found)} added'


def atms_banks(town):
    found = town.osm()['money']
    return f'{write(town, new_beside(town, found, same_type_only=True))} of {len(found)} added'


def landmarks(town):
    footprints = listed_centres(town)
    candidates = [dict(r, type=r['types'][0]) for r in town.osm()['outings']
                  if not mall_footprints.mall_at(r['lat'], r['lng'], footprints)]
    served = [s for s in town.served() if s['type'] in li.LANDMARK_TYPES]
    keep, _ = import_landmarks.plan(candidates, served, li.load_terms())
    for row in keep:
        row['types'] = list(dict.fromkeys([row['type'], *row['types']]))
    return f'{write(town, keep)} of {len(candidates)} added'


# (name in `place_step`, the function). The order is the ticket's.
STEPS = (
    ('cafes_bakeries', cafes_bakeries),
    ('atms_banks', atms_banks),
    ('landmarks', landmarks),
)


def country_done(country_code):
    return bool(country_code and d1_client.select(
        f'SELECT 1 AS done FROM country WHERE country_code = {sql_escape(country_code)} '
        'AND completed_at IS NOT NULL'))


def run(place_id, country_code, bbox, on_step, steps=None):
    """Run what the town still lacks. `on_step` names the stage, for the
    failure report. An exception leaves the finished steps recorded."""
    if country_done(country_code):
        return
    finished = {r['step'] for r in d1_client.select(
        f'SELECT step FROM place_step WHERE place_id = {sql_escape(place_id)}')}
    town = None
    for name, step in steps or STEPS:
        if name in finished:
            continue
        on_step(f'step_{name}')
        town = town or Town(place_id, country_code, bbox)
        note = step(town)
        d1_client.execute(
            'INSERT OR IGNORE INTO place_step (place_id, step, finished_at, note) VALUES ('
            f'{sql_escape(place_id)}, {sql_escape(name)}, {sql_escape(now_iso())}, {sql_escape(note)})')
        print(f'[town_steps] {place_id}: {name} finished ({note})')
