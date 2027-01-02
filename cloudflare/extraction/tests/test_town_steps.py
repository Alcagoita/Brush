"""KAN-609 — the steps a new town goes through after Overture."""
import glob
import os
import re
import sqlite3
import sys
import unittest
from unittest import mock

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import osm_town  # noqa: E402
import town_steps  # noqa: E402

BBOX = (38.0, 38.2, -3.9, -3.7)


class FakeD1:
    def __init__(self, done_country=False, finished=(), served=()):
        self.done_country, self.finished, self.served_rows = done_country, list(finished), list(served)
        self.executed = []

    def select(self, sql):
        if 'FROM country ' in sql:
            return [{'done': 1}] if self.done_country else []
        if 'FROM place_step' in sql:
            return [{'step': s} for s in self.finished]
        if 'FROM place ' in sql:
            return [{'name': 'Almagro', 'region': 'ES-CM'}]
        if "SELECT poi_id FROM curated_poi WHERE status = 'active'" in sql:
            return [{'poi_id': i} for i in re.findall(r"'(osm:[^']+)'", sql) if i in self.inserted()]
        if 'SELECT poi_id FROM curated_poi WHERE poi_id IN' in sql:
            return []
        if 'FROM overture_poi ' in sql:
            return self.served_rows
        return []

    def execute(self, sql):
        self.executed.append(sql)
        if 'INTO place_step' in sql:
            self.finished.append(sql.split("'")[3])
        return {'changes': 1}

    def inserted(self):
        return ''.join(s for s in self.executed if 'INTO curated_poi ' in s)


def served(name, poi_type, lat=38.1, lng=-3.8):
    return {'id': name, 'name': name, 'lat': lat, 'lng': lng, 'type': poi_type, 'source': 'overture', 'country': 'ES'}


def node(node_id, lat=38.1, lng=-3.8, **tags):
    return {'type': 'node', 'id': node_id, 'lat': lat, 'lon': lng, 'tags': tags}


class RunTest(unittest.TestCase):
    def run_steps(self, d1, steps, stages=None):
        with mock.patch.object(town_steps, 'd1_client', d1):
            town_steps.run('osm-relation-1', 'ES', BBOX, (stages if stages is not None else []).append, steps)

    def test_it_stops_between_steps_when_a_new_town_is_waiting(self):
        order, d1 = [], FakeD1()
        with mock.patch.object(town_steps, 'd1_client', d1):
            done = town_steps.run('osm-relation-1', 'ES', BBOX, lambda name: None,
                                  (('one', lambda t: order.append(1) or 'a'), ('two', lambda t: order.append(2) or 'b')),
                                  should_pause=lambda: bool(order))
        self.assertEqual((done, order, d1.finished), (False, [1], ['one']))

    def test_the_app_is_told_after_each_step(self):
        told = []
        with mock.patch.object(town_steps, 'd1_client', FakeD1()):
            town_steps.run('osm-relation-1', 'ES', BBOX, lambda name: None,
                           (('one', lambda t: 'a'), ('two', lambda t: 'b')), on_done=lambda: told.append(1))
        self.assertEqual(len(told), 2)

    def test_steps_run_in_order_and_each_is_recorded(self):
        order, stages, d1 = [], [], FakeD1()
        self.run_steps(d1, (('one', lambda t: order.append(1) or 'a'), ('two', lambda t: order.append(2) or 'b')), stages)
        self.assertEqual(order, [1, 2])
        self.assertEqual(stages, ['step_one', 'step_two'])
        self.assertEqual(d1.finished, ['one', 'two'])

    def test_a_failed_step_is_named_and_the_next_build_resumes_there(self):
        order, stages, d1 = [], [], FakeD1()

        def broken(town):
            raise RuntimeError('boom')
        with self.assertRaises(RuntimeError):
            self.run_steps(d1, (('one', lambda t: order.append(1) or 'a'), ('two', broken)), stages)
        self.assertEqual(stages[-1], 'step_two')
        self.assertEqual(d1.finished, ['one'])
        self.run_steps(d1, (('one', lambda t: order.append(1) or 'a'), ('two', lambda t: order.append(2) or 'b')))
        self.assertEqual(order, [1, 2])

    def test_nothing_runs_in_a_done_country(self):
        d1 = FakeD1(done_country=True)
        self.run_steps(d1, (('one', lambda t: self.fail('ran in a done country')),))
        self.assertEqual(d1.executed, [])


class OpenStreetMapStepsTest(unittest.TestCase):
    def run_step(self, step, elements, d1):
        with mock.patch.object(town_steps, 'd1_client', d1), \
                mock.patch.object(osm_town.osm_region, 'region_file', lambda bbox: 'region.osm.pbf'), \
                mock.patch.object(osm_town.osm_region, 'read', lambda *a: elements):
            return step(town_steps.Town('osm-relation-1', 'ES', BBOX))

    def test_a_cafe_we_already_serve_is_not_added_again(self):
        d1 = FakeD1(served=[served('Café Central', 'cafe')])
        note = self.run_step(town_steps.cafes_bakeries, [
            node(1, amenity='cafe', name='Café Central'),
            node(2, lat=38.15, amenity='cafe', name='La Espiga'),
        ], d1)
        self.assertEqual(note, '1 of 2 added')
        self.assertIn("'osm:node/2'", d1.inserted())
        self.assertNotIn("'osm:node/1'", d1.inserted())
        self.assertIn("'ES'", d1.inserted())

    def test_a_cash_machine_beside_its_banks_branch_is_added(self):
        d1 = FakeD1(served=[served('Unicaja', 'bank')])
        note = self.run_step(town_steps.atms_banks, [
            node(1, amenity='atm', operator='Unicaja'),
            node(2, amenity='bank', name='Unicaja'),
            node(3, amenity='atm'),
        ], d1)
        self.assertEqual(note, '1 of 2 added')
        self.assertIn("'osm:node/1'", d1.inserted())


def river(way_id, lat, lng, name='Río Azuer'):
    return {'type': 'way', 'id': way_id, 'center': {'lat': lat, 'lon': lng}, 'line': True,
            'tags': {'waterway': 'river', 'name': name}}


class RiverTest(unittest.TestCase):
    """A river comes as many lines: one per Place (owner, 2026-12-18)."""

    def run_landmarks(self, elements, served_rows=()):
        d1 = FakeD1(served=list(served_rows))
        with mock.patch.object(town_steps, 'd1_client', d1), \
                mock.patch.object(osm_town.osm_region, 'region_file', lambda bbox: 'region.osm.pbf'), \
                mock.patch.object(osm_town.osm_region, 'read', lambda *a: elements):
            note = town_steps.landmarks(town_steps.Town('osm-relation-1', 'ES', BBOX))
        return note, d1.inserted()

    def test_a_river_in_many_lines_is_one_place_nearest_the_middle(self):
        note, inserted = self.run_landmarks([
            river(1, 38.02, -3.88), river(2, 38.09, -3.79), river(3, 38.18, -3.72),
            river(4, 38.03, -3.71, name='Arroyo del Pozo'),
        ])
        self.assertEqual(note, '2 of 2 added')
        self.assertIn("'osm:way/2'", inserted)
        self.assertIn("'osm:way/4'", inserted)
        self.assertNotIn("'osm:way/1'", inserted)
        self.assertNotIn("'osm:way/3'", inserted)

    def test_a_river_the_place_already_has_is_not_added(self):
        note, inserted = self.run_landmarks([river(1, 38.02, -3.88), river(2, 38.09, -3.79)],
                                            [served('Río Azuer', 'river', lat=38.15, lng=-3.75)])
        self.assertEqual(note, '0 of 0 added')
        self.assertNotIn('osm:way/', inserted)

    def test_the_same_river_beside_the_place_does_not_count(self):
        # Held by the next Place, just outside this one's box: this Place gets its own.
        note, inserted = self.run_landmarks([river(1, 38.09, -3.79)],
                                            [served('Río Azuer', 'river', lat=38.21, lng=-3.75)])
        self.assertEqual(note, '1 of 1 added')
        self.assertIn("'osm:way/1'", inserted)


class LaterStepsTest(unittest.TestCase):
    def run_step(self, step, d1, country='ES'):
        with mock.patch.object(town_steps, 'd1_client', d1):
            return step(town_steps.Town('osm-relation-1', country, BBOX))

    def test_a_twin_is_hidden_and_nothing_is_deleted(self):
        d1 = FakeD1(served=[served('Café Sol', 'cafe'), served('Sol', 'cafe')])
        self.assertEqual(self.run_step(town_steps.twins_cleanup, d1), '1 hidden')
        self.assertIn('poi_source_correction', ''.join(d1.executed))
        self.assertNotIn('DELETE', ''.join(d1.executed))

    def test_a_step_with_no_rule_for_the_country_finishes_and_writes_nothing(self):
        for step in (town_steps.tourism, town_steps.name_types, town_steps.neighbourhoods):
            d1 = FakeD1(served=[served('Pastelaria Sol', 'bakery')])
            self.assertIn('IT', self.run_step(step, d1, country='IT'))
            self.assertEqual(d1.executed, [])

    def test_a_french_name_adds_the_type_it_states(self):
        d1 = FakeD1(served=[{**served('Boulangerie Librairie du Parc', 'cafe'), 'country': 'FR'}])
        self.assertEqual(self.run_step(town_steps.name_types, d1, country='FR'), '2 types added')

    def test_a_spanish_name_adds_the_type_it_states(self):
        d1 = FakeD1(served=[served('Panadería y Librería Sol', 'cafe')])
        self.assertEqual(self.run_step(town_steps.name_types, d1), '2 types added')
        written = ''.join(d1.executed)
        self.assertIn('bakery', written)
        self.assertIn('store', written)


class MonasteryTest(unittest.TestCase):
    def run_step(self, rows, outings=(), country='ES', worship=()):
        d1 = FakeD1(served=[{**r, 'country': country} for r in rows])
        with mock.patch.object(town_steps, 'd1_client', d1):
            town = town_steps.Town('osm-relation-1', country, BBOX)
            town._osm = {'food': [], 'money': [], 'outings': list(outings), 'malls': [],
                         'worship': list(worship)}
            return town_steps.name_types(town), ''.join(d1.executed)

    def test_an_old_monastery_becomes_a_landmark_and_a_historic_site_and_stays_a_church(self):
        note, written = self.run_step([served('Monasterio de Calatrava', 'church')])
        self.assertEqual(note, '0 types added; 2 for monasteries')
        self.assertIn('historical_landmark', written)
        self.assertIn('heritage_landmark', written)
        self.assertNotIn('DELETE', written)
        self.assertNotIn('UPDATE', written)

    def test_a_country_with_no_word_list_gets_them_too(self):
        note, _ = self.run_step([served('Abbazia di San Galgano', 'church')], country='IT')
        self.assertEqual(note, 'no word list for IT; 2 for monasteries')

    def test_a_plain_church_gets_nothing(self):
        _, written = self.run_step([served('Catedral da Esperança', 'church')])
        self.assertEqual(written, '')

    def test_openstreetmap_says_the_building_is_new(self):
        outing = {'id': 'way/1', 'name': 'Monasterio de Calatrava', 'lat': 38.1, 'lng': -3.8, 'types': ['church'],
                  'tags': {'start_date': '1968'}}
        _, written = self.run_step([served('Monasterio de Calatrava', 'church')], [outing])
        self.assertEqual(written, '')

    def test_a_date_on_a_row_tagged_only_as_a_place_of_worship_counts(self):
        element = node(1, amenity='place_of_worship', name='Monasterio de Calatrava', start_date='1968')
        *_, outings, _, worship = osm_town.parse([element])
        self.assertEqual(outings, [])
        _, written = self.run_step([served('Monasterio de Calatrava', 'church')], worship=worship)
        self.assertEqual(written, '')


class SqliteD1:
    """The writes against the repo's own schema."""

    def __init__(self):
        self.db = sqlite3.connect(':memory:')
        root = os.path.dirname(EXTRACTION_DIR)
        for path in ['country_schema.sql', 'place_schema.sql', 'schema.sql', 'overture_schema.sql',
                     *sorted(glob.glob(os.path.join(root, 'migrations', '*.sql')))]:
            with open(os.path.join(root, path), encoding='utf-8') as handle:
                for statement in re.split(r';\s*\n', handle.read()):
                    if re.search(r'\b(CREATE|ALTER)\b', statement):
                        try:
                            self.db.execute(statement)
                        except sqlite3.Error:
                            pass   # later migrations restate earlier ones

    def execute(self, sql):
        return {'changes': self.db.execute(sql).rowcount}

    def select(self, sql):
        cursor = self.db.execute(sql)
        names = [column[0] for column in cursor.description]
        return [dict(zip(names, row)) for row in cursor.fetchall()]

    def types(self):
        return [r['value'] for r in self.select('SELECT value FROM curated_poi_attribute')]


def bakery(*types):
    return {'id': 'node/1', 'name': 'Padaria', 'lat': 38.1, 'lng': -3.8, 'address': '', 'types': list(types)}


class WriteTest(unittest.TestCase):
    def write(self, d1, rows, found=()):
        with mock.patch.object(town_steps, 'd1_client', d1):
            return town_steps.write(town_steps.Town('t', 'ES', BBOX), rows, found)

    def test_a_retry_writes_the_missing_type_and_counts_nothing_new(self):
        d1 = SqliteD1()
        self.assertEqual(self.write(d1, [bakery('cafe')]), 1)
        self.assertEqual(self.write(d1, [], [bakery('cafe', 'bakery')]), 0)
        self.assertEqual(d1.types(), ['bakery'])

    def test_a_wash_me_from_openstreetmap_is_named_just_that(self):
        d1 = SqliteD1()
        self.write(d1, [{**bakery('laundry'), 'name': 'Wash.ME - Lidl', 'tags': {'name:es': 'Wash.ME - Lidl'}}])
        self.assertEqual(d1.select('SELECT name, dedupe_name, brand, names_json FROM curated_poi'),
                         [{'name': 'Wash.ME', 'dedupe_name': 'wash me', 'brand': 'Wash.ME', 'names_json': None}])

    def test_another_countrys_row_gets_no_type(self):
        d1 = SqliteD1()
        self.write(d1, [bakery('cafe')])
        d1.execute("UPDATE curated_poi SET country_code = 'PT'")
        self.write(d1, [], [bakery('cafe', 'bakery')])
        self.assertEqual(d1.types(), [])

    def test_a_row_already_there_is_not_counted_as_the_new_type(self):
        d1 = SqliteD1()
        self.write(d1, [bakery('bank')])
        self.assertEqual(self.write(d1, [bakery('atm')]), 0)
        self.assertEqual([r['primary_poi_type'] for r in d1.select('SELECT primary_poi_type FROM curated_poi')], ['bank'])

    def test_a_retry_still_writes_a_gardens_other_type(self):
        d1 = SqliteD1()
        self.write(d1, [{**bakery('park'), 'name': 'Jardin Real'}])
        with mock.patch.object(town_steps, 'd1_client', d1):
            town = town_steps.Town('t', 'ES', BBOX)
            town._osm = {'malls': [], 'outings': [{**bakery('botanical_garden'), 'name': 'Jardin Real',
                                                   'tags': {'leisure': 'garden', 'name': 'Jardin Real'}}]}
            town_steps.landmarks(town)
        self.assertEqual(d1.types(), ['botanical_garden'])


class OutlineTest(unittest.TestCase):
    def test_a_relations_ways_are_joined_into_one_ring(self):
        way = lambda *p: {'type': 'way', 'geometry': [{'lat': a, 'lon': b} for a, b in p]}
        mall = osm_town.mall_from({'type': 'relation', 'id': 7, 'tags': {'shop': 'mall', 'name': 'El Centro'},
                                   'members': [way((0, 0), (0, 1), (1, 1)), way((0, 0), (1, 0), (1, 1))]})
        self.assertEqual(len(mall['rings']), 1)
        self.assertEqual(mall['rings'][0][0], mall['rings'][0][-1])
        self.assertEqual(mall['venue_id'], 'osm-relation-7')

    def test_an_outline_that_never_closes_is_dropped(self):
        self.assertEqual(osm_town.stitch([[[0, 0], [0, 1]], [[1, 1], [1, 0]]]), [])


if __name__ == '__main__':
    unittest.main()
