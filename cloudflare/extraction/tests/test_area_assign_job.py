"""KAN-568. The area assignment container job: reads, decisions, guarded writes, limits."""
import csv
import gzip
import json
import os
import sys
import tempfile
import unittest

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import area_assign_job as job  # noqa: E402
import assign_areas as aa  # noqa: E402

RELEASE = '2026-10-21.0'
job.WRITE_PAUSE_S = 0  # no real waiting in tests
import types
job.time = types.SimpleNamespace(sleep=lambda seconds: None)  # this module only; the real time module is untouched


class FakeD1:
    def __init__(self, rows_by_table=None, fail_writes=0):
        self.rows_by_table = rows_by_table or {}
        self.selects, self.writes, self.fail_writes = [], [], fail_writes

    def select(self, sql):
        self.selects.append(sql)
        table = next(t for t, _, _ in aa.TABLES if f'FROM {t} ' in sql)
        rows = self.rows_by_table.get(table, [])
        after = sql.split(' > ')[1].split("'")[1]
        return [r for r in rows if r['id'] > after][:job.PAGE]

    def execute_many(self, statements):
        if len(statements) > job.WRITE_BATCH:
            raise AssertionError('more than 50 statements in one D1 request')
        if self.fail_writes:
            self.fail_writes -= 1
            raise RuntimeError('7500 transient')
        self.writes.append(list(statements))
        return [{'changes': 1} for _ in statements]


class FakeR2:
    def __init__(self):
        self.objects = {}

    def upload_bytes(self, data, key, content_type='application/json'):
        self.objects[key] = data
        return key

    def download_file(self, key, local_path):
        with open(local_path, 'wb') as handle:
            handle.write(self.objects[key])


class FakeWorker:
    def __init__(self, claim, running=True):
        self.claim, self.running = claim, running
        self.completed, self.failed, self.released = [], [], 0

    def area_assign_claim(self, run_id, worker_id, batch_size, job_version):
        self.claim_args = (batch_size, job_version)
        return self.claim

    def area_assign_completed(self, run_id, scope_key, worker_id, summary, report):
        self.completed.append((scope_key, summary, report))

    def area_assign_failed(self, run_id, scope_key, worker_id, error):
        self.failed.append((scope_key, error))

    def area_assign_release(self, run_id, worker_id):
        self.released += 1
        return {'finalized': False}

    def area_assign_running(self, run_id):
        return self.running


def divisions(rows):
    """A stand-in for the DuckDB join: writes the CSV the real one would."""
    def run(statements):
        out = next(s for s in statements if s.startswith('COPY'))
        path = out.split("TO '")[1].split("'")[0]
        points = next(s for s in statements if 'read_csv' in s).split("read_csv('")[1].split("'")[0]
        with open(points, newline='', encoding='utf-8') as handle:
            keys = [r['key'] for r in csv.DictReader(handle)]
        with open(path, 'w', newline='', encoding='utf-8') as handle:
            writer = csv.writer(handle)
            writer.writerow(['key', 'division_id', 'subtype', 'name', 'country', 'size', 'population', 'clat', 'clng', 'near'])
            for key in keys:
                for row in rows(key):
                    writer.writerow([key, *row])
    return run


BELEM = ('belem', 'locality', 'Belém', 'PT', 2.0, '', 38.70, -9.21, 0)
LISBOA = ('lisboa', 'county', 'Lisboa', 'PT', 50.0, 545923, 38.72, -9.14, 0)
NEAR_BELEM = ('belem', 'locality', 'Belém', 'PT', 8.0, '', 38.70, -9.21, 1)


class ReadTest(unittest.TestCase):
    def test_reads_only_served_places_without_an_area_by_geohash_range_and_pages(self):
        old = job.PAGE
        job.PAGE = 2
        try:
            rows = [{'id': f'a{n}', 'lat': 38.7, 'lng': -9.2} for n in range(5)]
            d1 = FakeD1({'overture_poi': rows})
            places = job.read_scope_places(d1, 'eyck')
        finally:
            job.PAGE = old
        self.assertEqual([p['id'] for p in places], ['a0', 'a1', 'a2', 'a3', 'a4'])
        self.assertEqual({p['table'] for p in places}, {'overture_poi'})
        sql = d1.selects[0]
        self.assertIn("geohash >= 'eyck' AND geohash < 'eyck~'", sql)
        self.assertIn('area_id IS NULL', sql)
        self.assertIn('retired_in_release IS NULL', sql)
        self.assertEqual(len(d1.selects), 3 + 2)  # 3 pages of overture_poi, one each for the other tables


class DryRunTest(unittest.TestCase):
    def run_dry(self, rows_by_table, rows):
        d1, r2 = FakeD1(rows_by_table), FakeR2()
        original = aa.run_duckdb
        aa.run_duckdb = divisions(rows)
        try:
            with tempfile.TemporaryDirectory() as work:
                summary, key = job.dry_run_scope({'scopeKey': 'eyck'}, RELEASE, 'run-1', d1, r2, work)
        finally:
            aa.run_duckdb = original
        return summary, key, d1, r2

    def test_decides_reports_and_writes_no_area(self):
        places = {'overture_poi': [{'id': 'o1', 'lat': 38.70, 'lng': -9.21}, {'id': 'o2', 'lat': 38.71, 'lng': -9.20}],
                  'curated_poi': [{'id': 'c1', 'lat': 38.69, 'lng': -9.22}]}
        summary, key, d1, r2 = self.run_dry(places, lambda k: [BELEM, LISBOA] if k != 'overture_poi|o2' else [])
        self.assertEqual((summary['places'], summary['assigned'], summary['left_empty']), (3, 2, 1))
        self.assertEqual(d1.writes, [])  # a dry run writes nothing to D1
        report = json.loads(gzip.decompress(r2.objects[key]))
        self.assertEqual(report['release'], RELEASE)
        self.assertEqual(report['decisions']['members']['overture_poi']['belem'], ['o1'])
        self.assertEqual(report['summary']['top_areas'][0]['name'], 'Belém')

    def test_a_place_just_outside_a_polygon_is_counted_as_nearest(self):
        places = {'overture_poi': [{'id': 'o1', 'lat': 38.70, 'lng': -9.21}]}
        summary, *_ = self.run_dry(places, lambda k: [NEAR_BELEM, ('lisboa', 'county', 'Lisboa', 'PT', 40.0, 545923, 38.72, -9.14, 1)])
        self.assertEqual((summary['assigned'], summary['nearest']), (1, 1))

    def test_an_empty_scope_reports_nothing_and_uploads_nothing(self):
        summary, key, _, r2 = self.run_dry({}, lambda k: [])
        self.assertEqual(summary['places'], 0)
        self.assertIsNone(key)
        self.assertEqual(r2.objects, {})


class NarrowPassTest(unittest.TestCase):
    def run_narrow(self, options, places):
        seen = {}
        d1, r2 = FakeD1(places), FakeR2()
        original = aa.run_duckdb

        def spy(statements):
            seen['sql'] = '\n'.join(statements)
            divisions(lambda k: [BELEM])(statements)
        aa.run_duckdb = spy
        try:
            with tempfile.TemporaryDirectory() as work:
                summary, key = job.dry_run_scope({'scopeKey': 'eyck'}, RELEASE, 'run-1', d1, r2, work, options)
        finally:
            aa.run_duckdb = original
        return summary, key, d1, r2, seen['sql']

    def test_a_wider_radius_is_used_and_no_cells_are_written(self):
        places = {'overture_poi': [{'id': 'o1', 'lat': 38.7, 'lng': -9.2}]}
        summary, key, d1, r2, sql = self.run_narrow({'nearestMetres': 1000, 'tables': ['overture_poi']}, places)
        self.assertIn('1000', sql)
        report = json.loads(gzip.decompress(r2.objects[key]))
        self.assertEqual(report['decisions']['cells'], {})
        self.assertEqual(summary['assigned'], 1)

    def test_only_the_named_tables_are_read(self):
        places = {'overture_poi': [{'id': 'o1', 'lat': 38.7, 'lng': -9.2}],
                  'curated_poi': [{'id': 'c1', 'lat': 38.7, 'lng': -9.2}]}
        summary, _, d1, _, _ = self.run_narrow({'nearestMetres': 1000, 'tables': ['overture_poi']}, places)
        self.assertEqual(summary['places'], 1)
        self.assertTrue(all('FROM curated_poi' not in q and 'FROM multibanco_poi' not in q for q in d1.selects))

    def test_the_radius_can_never_go_past_one_kilometre(self):
        places = {'overture_poi': [{'id': 'o1', 'lat': 38.7, 'lng': -9.2}]}
        *_, sql = self.run_narrow({'nearestMetres': 9999, 'tables': ['overture_poi']}, places)
        self.assertIn('1000', sql)
        self.assertNotIn('9999', sql)


class EmitTest(unittest.TestCase):
    def decisions(self, ids):
        return {'release': RELEASE, 'scope': 'eyck',
                'summary': {'places': len(ids), 'assigned': len(ids), 'nearest': 0, 'left_empty': 0, 'areas': 1},
                'decisions': {
                    'areas': [{'division_id': 'belem', 'subtype': 'locality', 'name': 'Belém', 'country': 'PT',
                               'lat': 38.7, 'lng': -9.21}],
                    'members': {'overture_poi': {'belem': ids}}, 'cells': {'eyckrg': 'belem'}}}

    def emit(self, report, release=RELEASE, fail_writes=0):
        d1, r2 = FakeD1(fail_writes=fail_writes), FakeR2()
        r2.objects[job.key_for('dry', 'eyck')] = gzip.compress(json.dumps(report).encode())
        with tempfile.TemporaryDirectory() as work:
            summary, _ = job.emit_scope({'scopeKey': 'eyck', 'reportKey': job.key_for('dry', 'eyck')}, 'dry', release, d1, r2, work)
        return summary, d1

    def test_replays_the_decisions_with_guarded_updates_in_limited_batches(self):
        ids = [f'id-{n:05d}' for n in range(150 * 120)]  # 120 update statements
        summary, d1 = self.emit(self.decisions(ids))
        self.assertTrue(all(len(batch) <= 50 for batch in d1.writes))
        updates = [s for batch in d1.writes for s in batch if s.startswith('UPDATE')]
        self.assertEqual(len(updates), 120)
        self.assertTrue(all(s.endswith('AND area_id IS NULL;') for s in updates))
        self.assertTrue(all(s.count("'id-") <= job.IN_LIST for s in updates)) if hasattr(job, 'IN_LIST') else None
        self.assertEqual(summary['written'], 120)  # the fake counts one change per statement
        first = d1.writes[0]
        self.assertTrue(first[0].startswith('INSERT OR REPLACE INTO area '))
        self.assertTrue(any(s.startswith('INSERT OR REPLACE INTO area_cell') for s in first))

    def test_an_excluded_place_is_never_written(self):
        d1, r2 = FakeD1(), FakeR2()
        r2.objects[job.key_for('dry', 'eyck')] = gzip.compress(json.dumps(self.decisions(['keep-1', 'skip-me', 'keep-2'])).encode())
        with tempfile.TemporaryDirectory() as work:
            summary, _ = job.emit_scope({'scopeKey': 'eyck', 'reportKey': job.key_for('dry', 'eyck')}, 'dry', RELEASE, d1, r2, work, ['skip-me'])
        sql = '\n'.join(s for batch in d1.writes for s in batch)
        self.assertIn('keep-1', sql)
        self.assertIn('keep-2', sql)
        self.assertNotIn('skip-me', sql)

    def test_excluding_every_place_of_an_area_writes_no_update_for_it(self):
        d1, r2 = FakeD1(), FakeR2()
        r2.objects[job.key_for('dry', 'eyck')] = gzip.compress(json.dumps(self.decisions(['only'])).encode())
        with tempfile.TemporaryDirectory() as work:
            summary, _ = job.emit_scope({'scopeKey': 'eyck', 'reportKey': job.key_for('dry', 'eyck')}, 'dry', RELEASE, d1, r2, work, ['only'])
        self.assertEqual(summary['written'], 0)
        self.assertFalse(any(s.startswith('UPDATE') for batch in d1.writes for s in batch))

    def test_a_transient_failure_is_retried_not_lost(self):
        original = job.time.sleep
        job.time.sleep = lambda s: None
        try:
            summary, d1 = self.emit(self.decisions(['a']), fail_writes=1)
        finally:
            job.time.sleep = original
        self.assertEqual(summary['written'], 1)

    def test_an_overloaded_d1_is_waited_out_not_given_up_on(self):
        waits = []
        original = job.time.sleep
        job.time.sleep = waits.append

        class Overloaded(FakeD1):
            def execute_many(self, statements):
                if not waits:
                    raise RuntimeError('D1 outbound batch failed (500): D1 DB is overloaded. Too many resources')
                return super().execute_many(statements)
        try:
            d1, r2 = Overloaded(), FakeR2()
            r2.objects[job.key_for('dry', 'eyck')] = gzip.compress(json.dumps(self.decisions(['a'])).encode())
            with tempfile.TemporaryDirectory() as work:
                summary, _ = job.emit_scope({'scopeKey': 'eyck', 'reportKey': job.key_for('dry', 'eyck')}, 'dry', RELEASE, d1, r2, work)
        finally:
            job.time.sleep = original
        self.assertEqual(summary['written'], 1)
        self.assertGreaterEqual(waits[0], 15)  # a long wait, not the 2 s of a plain failure

    def test_a_scope_without_a_recorded_report_has_nothing_to_replay(self):
        d1, r2 = FakeD1(), FakeR2()
        with tempfile.TemporaryDirectory() as work:
            summary, _ = job.emit_scope({'scopeKey': 'eyck', 'reportKey': None}, 'dry', RELEASE, d1, r2, work)
        self.assertEqual(summary['written'], 0)
        self.assertEqual(d1.writes, [])

    def test_each_attempt_writes_its_own_report(self):
        self.assertNotEqual(job.key_for('r', 'eyck', 'worker-a'), job.key_for('r', 'eyck', 'worker-b'))
        self.assertTrue(job.key_for('r', 'eyck', 'worker-a').startswith('reviews/kan-568/area-assign/r/eyck.worker-a'))

    def test_transient_failures_are_retried_three_times_at_most(self):
        calls = []
        original = job.time.sleep
        job.time.sleep = lambda s: None

        def always_fails():
            calls.append(1)
            raise RuntimeError('7500 transient')
        try:
            with self.assertRaises(RuntimeError):
                job._retry(always_fails)
        finally:
            job.time.sleep = original
        self.assertEqual(len(calls), 4)  # the call and three retries

    def test_decisions_from_another_release_are_refused(self):
        with self.assertRaises(RuntimeError):
            self.emit(self.decisions(['a']), release='2026-11-01.0')


class RunBatchTest(unittest.TestCase):
    def claim(self, **extra):
        return dict({'locked': True, 'mode': 'dry_run', 'release': RELEASE, 'sourceRunId': None,
                     'scopes': [{'scopeKey': 'eyck', 'seq': 0}, {'scopeKey': 'eycn', 'seq': 1}]}, **extra)

    def test_a_refused_claim_does_nothing(self):
        worker = FakeWorker({'refused': 'older'})
        self.assertEqual(job.run_batch('r', FakeD1(), FakeR2(), worker)['refused'], 'older')
        self.assertEqual((worker.completed, worker.released), ([], 0))

    def test_each_scope_is_checkpointed_and_the_batch_released(self):
        worker = FakeWorker(self.claim())
        original = aa.run_duckdb
        aa.run_duckdb = divisions(lambda k: [BELEM])
        try:
            d1 = FakeD1({'overture_poi': [{'id': 'o1', 'lat': 38.7, 'lng': -9.2}]})
            with tempfile.TemporaryDirectory() as work:
                result = job.run_batch('r', d1, FakeR2(), worker, work)
        finally:
            aa.run_duckdb = original
        self.assertEqual(result['done'], 2)
        self.assertEqual(len(worker.completed), 2)
        self.assertEqual(worker.released, 1)

    def test_a_failed_scope_is_reported_and_the_rest_continue(self):
        worker = FakeWorker(self.claim())

        class Broken(FakeD1):
            def select(self, sql):
                if "'eyck'" in sql:
                    raise RuntimeError('boom')
                return []
        with tempfile.TemporaryDirectory() as work:
            job.run_batch('r', Broken(), FakeR2(), worker, work)
        self.assertEqual([k for k, _ in worker.failed], ['eyck'])
        self.assertEqual([k for k, *_ in worker.completed], ['eycn'])
        self.assertEqual(worker.released, 1)

    def test_a_429_stops_the_batch_without_marking_the_scope_failed(self):
        worker = FakeWorker(self.claim())

        class Limited(FakeD1):
            def select(self, sql):
                raise RuntimeError('D1 outbound read failed (429): slow down')
        with tempfile.TemporaryDirectory() as work:
            job.run_batch('r', Limited(), FakeR2(), worker, work)
        self.assertEqual((worker.failed, worker.completed, worker.released), ([], [], 1))

    def test_a_cancelled_emit_stops_before_the_next_scope(self):
        worker = FakeWorker(self.claim(mode='emit', sourceRunId='dry'), running=False)
        with tempfile.TemporaryDirectory() as work:
            result = job.run_batch('r', FakeD1(), FakeR2(), worker, work)
        self.assertEqual(result['done'], 0)
        self.assertEqual(worker.released, 1)


class SurvivesReportFailureTest(unittest.TestCase):
    def test_a_report_that_cannot_be_sent_still_releases_the_batch(self):
        worker = FakeWorker({'locked': True, 'mode': 'dry_run', 'release': RELEASE, 'sourceRunId': None,
                             'scopes': [{'scopeKey': 'eyck', 'seq': 0}, {'scopeKey': 'eycn', 'seq': 1}]})

        def broken(*args):
            raise RuntimeError('500: D1 DB is overloaded')
        worker.area_assign_completed = broken
        worker.area_assign_failed = broken
        original = aa.run_duckdb
        aa.run_duckdb = divisions(lambda k: [BELEM])
        try:
            with tempfile.TemporaryDirectory() as work:
                job.run_batch('r', FakeD1({'overture_poi': [{'id': 'o1', 'lat': 38.7, 'lng': -9.2}]}), FakeR2(), worker, work)
        finally:
            aa.run_duckdb = original
        self.assertEqual(worker.released, 1)  # never dies holding the lock


class BoundsTest(unittest.TestCase):
    def test_scope_box_holds_the_cell_and_a_margin(self):
        min_lat, min_lng, max_lat, max_lng = job.scope_box('eyck')
        lat, lng = aa.geohash_centre('eyck')
        self.assertTrue(min_lat < lat < max_lat and min_lng < lng < max_lng)
        cell = aa.geohash_bounds('eyck')
        self.assertAlmostEqual(cell[0] - min_lat, job.MARGIN_DEG)


if __name__ == '__main__':
    unittest.main()
