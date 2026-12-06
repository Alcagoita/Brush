"""KAN-571. The reviewed landmark rules: aliases, misplaced pins, non-landmark patterns, and the 'reviewed' emit."""
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import landmark_cleanup_job as job  # noqa: E402
import landmark_cleanup_rules as rules  # noqa: E402
from test_landmark_cleanup_job import FakeD1, FakeR2, FakeWorker  # noqa: E402

RULES = {
    'approved': {'alias': True, 'misplaced': True, 'event': False, 'commerce': True, 'promo': True, 'foreign': True},
    'anchors': [{'id': 'torre', 'keeper': 'keep', 'radius_m': 150, 'names': ['Tour de Belém', 'Belém Tower', 'Torre de Belém']}],
    'non_landmark': [
        {'id': 'exd13', 'cat': 'event', 'why': 'a 2013 exhibition', 'regex': "\\bexd['’]?\\s?13\\b"},
        {'id': 'rental', 'cat': 'commerce', 'why': 'a rental business', 'regex': '\\brental\\b'},
        {'id': 'foreign-script', 'cat': 'foreign', 'why': 'letters Portuguese does not use', 'case_sensitive': True,
         'regex': '[\\u0110\\u1ea0-\\u1ef9ığşİĞŞ]'},
    ],
}


def load(data):
    path = os.path.join(tempfile.mkdtemp(), 'rules.json')
    json.dump(data, open(path, 'w', encoding='utf-8'))
    return rules.load_rules(path)


R = load(RULES)


def row(rid, name, lat, lng, type_='historical_landmark', **extra):
    return {'id': rid, 'name': name, 'lat': lat, 'lng': lng, 'type': type_, 'source': 'overture', **extra}


KEEP = row('keep', 'Torre de Belém', 38.69155, -9.21600)


class AnchorTest(unittest.TestCase):
    def decide(self, rows):
        return rules.anchor_decisions(rows, rules.keeper_index([KEEP] + rows, R), R)

    def test_another_language_beside_the_keeper_is_an_alias(self):
        [(r, cat, why, keep)] = self.decide([row('a', 'Tour de Belém', 38.69160, -9.21610)])
        self.assertEqual((r['id'], cat, keep), ('a', 'alias', 'keep'))
        self.assertIn('same landmark', why)

    def test_the_same_names_far_away_are_misplaced(self):
        [(_, cat, why, _)] = self.decide([row('b', 'Belém Tower', 38.7101, -9.1265)])
        self.assertEqual(cat, 'misplaced')
        self.assertIn('km from it', why)

    def test_the_keeper_itself_and_other_names_are_never_touched(self):
        rows = [row('c', 'Torre de Belém', 38.69155, -9.21600), row('d', 'Largo da Torre de Belém', 38.7, -9.1),
                row('keep', 'Torre de Belém', 38.69155, -9.21600)]
        self.assertEqual([x for x in self.decide(rows) if x[0]['id'] in ('keep', 'd')], [])

    def test_no_keeper_in_the_data_removes_nothing(self):
        self.assertEqual(rules.anchor_decisions([row('e', 'Belém Tower', 38.7, -9.1)], rules.keeper_index([], R), R), [])

    def test_the_name_is_compared_folded(self):
        self.assertTrue(self.decide([row('f', 'BELEM  TOWER', 38.7, -9.1)]))


class NonLandmarkTest(unittest.TestCase):
    def test_reviewed_patterns_match_with_their_category(self):
        self.assertEqual(rules.non_landmark(row('a', "EXD'13 Headquarters", 0, 0), R)[:3:2], ('event', 'exd13'))
        self.assertEqual(rules.non_landmark(row('b', 'Gay Short Rental Lisbon', 0, 0), R)[0], 'commerce')
        self.assertEqual(rules.non_landmark(row('c', 'Kerem Aktürkoğlu Bankı', 0, 0), R)[0], 'foreign')

    def test_a_plain_portuguese_name_is_never_matched(self):
        for name in ('Tour de Belém', 'Igreja de São Roque', 'Fajã do Ouvidor', 'Estátua de Dom José I', 'Luís de Camões'):
            self.assertIsNone(rules.non_landmark(row('x', name, 0, 0), R), name)

    def test_only_landmark_and_viewpoint_rows_are_judged(self):
        self.assertIsNone(rules.non_landmark(row('y', 'Bike Rental', 0, 0, type_='bike_rental'), R))
        self.assertTrue(rules.non_landmark(row('z', 'Bike Rental', 0, 0, type_='viewpoint'), R))

    def test_only_approved_categories_pass(self):
        self.assertTrue(rules.approved('alias', R))
        self.assertFalse(rules.approved('event', R))
        self.assertFalse(rules.approved(None, R))

    def test_the_shipped_file_approves_the_six_reviewed_groups_and_not_the_old_rule(self):
        shipped = rules.load_rules()
        self.assertTrue(shipped['anchors'] and shipped['patterns'])
        self.assertEqual(shipped['approved'], {'alias', 'misplaced', 'event', 'commerce', 'promo', 'foreign'})  # owner, 2026-12-06


class DecideTest(unittest.TestCase):
    def setUp(self):
        self.terms = job.li.load_terms()
        self._rules = (rules.RULES, job.k571.RULES)

    def decide(self, rows):
        keepers = rules.keeper_index([KEEP] + rows, R)
        original = rules.RULES
        rules.RULES = R
        try:
            return job.decide_area_kan571(rows, self.terms, keepers)
        finally:
            rules.RULES = original

    def test_each_row_is_judged_once_with_its_category(self):
        rows = [row('a', 'Tour de Belém', 38.69160, -9.21610), row('b', "EXD'13 NEOASTERISMS", 38.7, -9.14),
                row('c', 'Rua das Canastras', 38.7110, -9.1310)]
        remove, held = self.decide(rows)
        by_id = {r['id']: cat for r, _, _, cat in remove}
        self.assertEqual(by_id['a'], 'alias')
        self.assertEqual(by_id['b'], 'event')
        self.assertEqual(by_id['c'], 'kan461-safe')       # the KAN-461 rule still speaks first
        self.assertEqual(len(remove), 3)
        self.assertIsNotNone(held)                        # 3 of 3 is over the hold share

    def test_a_contributors_row_is_never_removed(self):
        remove, _ = self.decide([row('m', 'Belém Tower', 38.7, -9.1, curated_source='manual'),
                                 *[row(f'ok{i}', f'Igreja de Santa Maria {i}', 38.7 + i * .01, -9.1) for i in range(9)]])
        self.assertEqual(remove, [])


class SoftEmitTest(unittest.TestCase):
    def setUp(self):
        self.d1, self.tmp = FakeD1(), tempfile.mkdtemp()
        for column in ('removed_at TEXT', 'removed_by TEXT', 'removal_reason TEXT'):
            self.d1.db.execute(f'ALTER TABLE curated_poi ADD COLUMN {column}')
        self.d1.db.executescript("""
          INSERT INTO overture_poi VALUES ('o1', 'Belém Tower', 38.7, -9.1, 'historical_landmark', NULL);
          INSERT INTO overture_poi_type VALUES ('o1', 'historical_landmark');
          INSERT INTO curated_poi (poi_id, source, name, lat, lng, primary_poi_type, status, origin_source, origin_id)
            VALUES ('fsq:1', 'community', 'EXD''13 Lounging Space', 38.7, -9.1, 'historical_landmark', 'active', 'foursquare_os_places', '1');
          INSERT INTO curated_poi (poi_id, source, name, lat, lng, primary_poi_type, status)
            VALUES ('man:1', 'manual', 'Mine', 38.7, -9.1, 'historical_landmark', 'active');""")
        self.r2 = FakeR2()
        decisions = {'area': 'relation/1', 'name': 'Lisboa', 'held': None, 'rows': 40, 'remove': [
            {'id': 'o1', 'source': 'overture', 'name': 'Belém Tower', 'why': 'named for x', 'keeper': 'k', 'cat': 'misplaced'},
            {'id': 'fsq:1', 'source': 'curated', 'name': "EXD'13", 'why': 'a 2013 exhibition', 'keeper': None, 'cat': 'event'},
            {'id': 'man:1', 'source': 'curated', 'name': 'Mine', 'why': 'w', 'keeper': None, 'cat': 'misplaced'}]}
        self.r2.upload_bytes(json.dumps(decisions), 'reviews/kan-461/landmark-cleanup/dry/areas/relation/1.json')
        self.scope = {'areaKey': 'relation/1', 'name': 'Lisboa', 'seq': 1, 'minLat': 0, 'maxLat': 90, 'minLng': -90, 'maxLng': 0}
        self.original = rules.RULES

    def tearDown(self):
        rules.RULES = self.original

    def emit(self, approved):
        rules.RULES = {**R, 'approved': set(approved)}
        worker = FakeWorker([self.scope], mode='emit', source='dry', emit_filter='reviewed')
        job.run_batch('e', self.d1, self.r2, worker, self.tmp)
        return worker.results['relation/1']

    def test_only_approved_categories_are_hidden_and_nothing_is_deleted(self):
        result = self.emit({'misplaced'})
        self.assertEqual(result['removed'], 1)
        self.assertEqual(self.d1.select("SELECT visible FROM poi_source_correction WHERE source_id = 'o1'")[0]['visible'], 0)
        self.assertEqual(self.d1.select("SELECT COUNT(*) n FROM overture_poi")[0]['n'], 1)     # still there
        self.assertEqual(self.d1.select("SELECT status FROM curated_poi WHERE poi_id = 'fsq:1'")[0]['status'], 'active')  # event not approved

    def test_a_curated_row_is_marked_removed_with_its_audit_and_its_origin_rejected(self):
        self.emit({'event'})
        row_ = self.d1.select("SELECT status, removed_by, removal_reason FROM curated_poi WHERE poi_id = 'fsq:1'")[0]
        self.assertEqual((row_['status'], row_['removed_by']), ('removed', 'kan-571'))
        self.assertIn('KAN-571', row_['removal_reason'])
        self.assertEqual(self.d1.select("SELECT visible FROM poi_source_correction WHERE source_id = '1'")[0]['visible'], 0)
        self.assertEqual(self.d1.select("SELECT COUNT(*) n FROM curated_poi")[0]['n'], 2)      # nothing deleted

    def test_a_contributors_row_survives_even_when_its_category_is_approved(self):
        self.emit({'misplaced', 'event'})
        self.assertEqual(self.d1.select("SELECT status FROM curated_poi WHERE poi_id = 'man:1'")[0]['status'], 'active')

    def test_nothing_approved_changes_nothing_and_a_rerun_is_a_no_op(self):
        self.assertEqual(self.emit(set())['removed'], 0)
        self.emit({'misplaced', 'event'})
        self.assertEqual(self.emit({'misplaced', 'event'})['removed'], 0)


if __name__ == '__main__':
    unittest.main()
