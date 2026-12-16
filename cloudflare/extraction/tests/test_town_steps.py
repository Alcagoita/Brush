"""KAN-609 — the steps a new town goes through after Overture."""
import os
import re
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
                mock.patch.object(osm_town, 'fetch_overpass', lambda q: {'elements': elements}):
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
            self.assertIn('ES', self.run_step(step, d1))
            self.assertEqual(d1.executed, [])


class WriteTest(unittest.TestCase):
    def test_a_place_across_the_border_gets_no_type(self):
        foreign = {**served('Padaria', 'cafe'), 'country': 'PT'}
        d1 = FakeD1(served=[foreign])
        with mock.patch.object(town_steps, 'd1_client', d1):
            town = town_steps.Town('t', 'ES', BBOX)
            town_steps.write(town, [], [{'id': 'node/1', 'lat': 38.1, 'lng': -3.8, 'types': ['cafe', 'bakery']}])
        self.assertEqual(d1.executed, [])

    def test_a_retry_still_writes_a_gardens_other_type(self):
        d1 = FakeD1()
        with mock.patch.object(town_steps, 'd1_client', d1):
            town = town_steps.Town('t', 'ES', BBOX)
            town._served = [{**served('Jardin Real', 'park'), 'dedupe_name': 'jardin real', 'source': 'curated'}]
            town._osm = {'malls': [], 'outings': [{'id': 'node/1', 'name': 'Jardin Real', 'lat': 38.1, 'lng': -3.8,
                                                   'address': '', 'types': ['botanical_garden'],
                                                   'tags': {'leisure': 'garden', 'name': 'Jardin Real'}}]}
            town_steps.landmarks(town)
        self.assertIn('botanical_garden', ''.join(s for s in d1.executed if 'curated_poi_attribute' in s))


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

    def test_a_half_answer_from_overpass_is_a_failure(self):
        with mock.patch.object(osm_town, 'fetch_overpass', lambda q: {'elements': [], 'remark': 'runtime error: Query timed out'}):
            with self.assertRaises(RuntimeError):
                osm_town.fetch(BBOX)


if __name__ == '__main__':
    unittest.main()
