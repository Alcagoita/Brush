"""KAN-609 — after a town, its country or its state."""
import csv
import os
import sys
import tempfile
import unittest
from unittest import mock

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import area_import  # noqa: E402


class ScopeTest(unittest.TestCase):
    def scope(self, held=(), counts=None, region=('NY', 1.0)):
        counts = counts or {}
        with mock.patch.object(area_import.d1_client, 'select', lambda sql: list(held)), \
                mock.patch.object(area_import.extract_overture, 'latest_release', lambda: 'r'), \
                mock.patch.object(area_import.extract_overture, 'count_places',
                                  lambda cc, region=None, release=None: counts[region]), \
                mock.patch.object(area_import.extract_overture, 'town_region', lambda *a, **k: region):
            return area_import.scope_for('US', (1, 2, 3, 4))

    def test_a_small_country_comes_whole(self):
        self.assertEqual(self.scope(counts={None: 900_000}), ('US', None))

    def test_a_large_country_comes_by_the_towns_state(self):
        self.assertEqual(self.scope(counts={None: 13_000_000, 'NY': 800_000}), ('US-NY', 'NY'))

    def test_a_state_too_large_is_left_to_its_towns(self):
        self.assertIsNone(self.scope(counts={None: 13_000_000, 'NY': 2_000_000}))

    def test_places_that_name_no_state_are_not_cut(self):
        self.assertIsNone(self.scope(counts={None: 13_000_000}, region=(None, 0.0)))

    def test_an_area_already_held_is_not_imported_again(self):
        self.assertIsNone(self.scope(held=[{'scope_key': 'US', 'region': None}]))
        self.assertIsNone(self.scope(held=[{'scope_key': 'US-NY', 'region': 'NY'}]))


class RunTest(unittest.TestCase):
    AREA = {'scope_key': 'ES', 'country_code': 'ES', 'region': None, 'attempts': 0, 'chunks_done': 1,
            'r2_key': 'overture-area-sources/ES.csv', 'chunks': 3}

    def run_import(self, full=False, pause=False, **area):
        loaded, saved, deleted, told = [], [], [], []

        def download(key, path):
            with open(path, 'w', newline='') as handle:
                writer = csv.writer(handle)
                writer.writerow(['overture_id'])
                writer.writerows([['a'], ['b'], ['c']])

        with tempfile.TemporaryDirectory() as tmp, \
                mock.patch.object(area_import.extract, 'BUILD_DIR', tmp), \
                mock.patch.object(area_import, 'CHUNK_ROWS', 1), \
                mock.patch.object(area_import, 'claim', lambda place_id: {**self.AREA, **area}), \
                mock.patch.object(area_import, 'database_full', lambda: full), \
                mock.patch.object(area_import, 'should_pause', lambda: pause), \
                mock.patch.object(area_import, 'save', lambda key, claim_no, **v: saved.append(v) if v else None), \
                mock.patch.object(area_import.r2_client, 'download_file', download), \
                mock.patch.object(area_import.r2_client, 'delete_file', deleted.append), \
                mock.patch.object(area_import.worker_client, 'area_import_stopped', told.append), \
                mock.patch.object(area_import, 'our_places', lambda cc: {}), \
                mock.patch.object(area_import.candidate_memory, 'read', lambda cc: {}), \
                mock.patch.object(area_import.load_overture_candidates, 'load',
                                  lambda path, key, unserved=None: loaded.append(os.path.basename(path))), \
                mock.patch.object(area_import.promote, 'run_country', lambda *a: {}):
            area_import.run('osm-relation-1')
        return loaded, saved, deleted, told

    def test_it_pauses_between_chunks_and_a_pause_is_not_a_try(self):
        loaded, saved, deleted, told = self.run_import(pause=True, attempts=1)
        self.assertEqual((loaded, deleted), ([], []))
        self.assertEqual((saved[-1]['status'], saved[-1]['attempts']), ('queued', 0))

    def test_the_night_is_23_to_6_in_portugal(self):
        at = lambda hour, month=12: area_import.datetime.datetime(2026, month, 15, hour, 0,
                                                                  tzinfo=area_import.datetime.timezone.utc)
        self.assertEqual([area_import.is_night(at(h)) for h in (22, 23, 5, 6, 12)], [False, True, True, False, False])
        self.assertTrue(area_import.is_night(at(22, month=7)), 'summer time')

    def test_a_restarted_import_carries_on_and_deletes_the_download(self):
        loaded, saved, deleted, told = self.run_import()
        self.assertEqual(loaded, ['chunk-1.csv', 'chunk-2.csv'])
        self.assertEqual(saved[-1], {'status': 'done'})
        self.assertEqual(deleted, ['overture-area-sources/ES.csv'])

    def test_a_fully_loaded_area_only_cleans_up(self):
        loaded, saved, deleted, told = self.run_import(chunks_done=3)
        self.assertEqual((loaded, deleted), ([], ['overture-area-sources/ES.csv']))
        self.assertEqual(saved[-1], {'status': 'done'})

    def test_a_replaced_run_writes_no_more(self):
        with mock.patch.object(area_import.d1_client, 'execute', lambda sql: {'changes': 0}), \
                self.assertRaises(area_import.Superseded):
            area_import.save('ES', 2, chunks_done=1)

    def test_a_place_of_ours_is_not_added_again(self):
        ours = area_import.preflight.grid_index([{'id': 'c', 'name': 'Café Sol', 'dedupe_name': 'cafe sol',
                                                  'lat': 38.0, 'lng': -3.7, 'type': 'cafe', 'source': 'curated'}])
        row = {'name': 'Café Sol', 'lat': '38.0', 'lng': '-3.7'}
        self.assertTrue(area_import.already_ours(row, 'cafe', ours))
        self.assertFalse(area_import.already_ours({**row, 'name': 'Farmacia Luz'}, 'pharmacy', ours))

    def test_a_near_same_cafe_of_ours_is_not_added_again(self):
        ours = area_import.preflight.grid_index([{'id': 'c', 'name': 'Café Encontro', 'dedupe_name': 'cafe encontro',
                                                  'lat': 38.0, 'lng': -3.7, 'type': 'cafe', 'source': 'curated'}])
        row = {'name': 'O Encontro - Odivelas', 'lat': '38.0002', 'lng': '-3.7', 'locality': 'Odivelas'}
        self.assertTrue(area_import.already_ours(row, 'cafe', ours))

    def test_a_full_database_stops_the_import_and_tells_the_owner(self):
        loaded, saved, deleted, told = self.run_import(full=True)
        self.assertEqual((loaded, deleted, told), ([], [], ['ES']))
        self.assertEqual(saved[-1]['status'], 'stopped')


if __name__ == '__main__':
    unittest.main()
