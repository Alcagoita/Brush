"""The unserved-candidate memory: what the importer skips because it was
already decided not to serve and moved to R2."""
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

from test_overture_loader import _csv, _row  # noqa: E402


def _download_returning(entries):
    def download(key, path):
        assert key == 'candidate-memory/PT/unserved-ids.jsonl', key
        with open(path, 'w') as handle:
            for entry in entries:
                handle.write(json.dumps(entry) + '\n')
    return download


class MemoryReadTest(unittest.TestCase):
    def test_reads_id_to_category(self):
        import candidate_memory
        memory = candidate_memory.read('pt', download=_download_returning([
            {'id': 'a', 'status': 'pending', 'category': 'shop'},
            {'id': 'b', 'status': 'rejected', 'category': None},
        ]))
        self.assertEqual(memory, {'a': 'shop', 'b': None})

    def test_a_country_with_no_archive_has_an_empty_memory(self):
        import candidate_memory
        import r2_client

        def missing(key, path):
            raise r2_client.R2Error('R2 outbound download failed (404) for x: not found')
        self.assertEqual(candidate_memory.read('PT', download=missing), {})

    def test_any_other_r2_failure_is_not_hidden(self):
        import candidate_memory
        import r2_client

        def broken(key, path):
            raise r2_client.R2Error('R2 outbound download failed (500) for x: boom')
        with self.assertRaises(r2_client.R2Error):
            candidate_memory.read('PT', download=broken)

    def test_no_country_means_no_memory(self):
        import candidate_memory
        self.assertEqual(candidate_memory.read(None), {})


class LoaderSkipTest(unittest.TestCase):
    def staged_ids(self, rows, unserved):
        import load_overture_candidates as loader
        path = _csv(rows)
        try:
            return [row[0] for row in loader.candidate_rows(path, None, unserved)]
        finally:
            os.unlink(path)

    def test_a_known_unserved_row_with_the_same_category_is_not_staged(self):
        rows = [_row(overture_id='old', category='shop'), _row(overture_id='new', category='shop')]
        self.assertEqual(self.staged_ids(rows, {'old': 'shop'}), ['new'])

    def test_a_row_whose_category_changed_is_staged_again(self):
        rows = [_row(overture_id='old', category='pharmacy')]
        self.assertEqual(self.staged_ids(rows, {'old': 'shop'}), ['old'])

    def test_a_row_with_no_category_matches_a_memory_with_none(self):
        rows = [_row(overture_id='x', category='')]
        self.assertEqual(self.staged_ids(rows, {'x': None}), [])

    def test_without_a_memory_everything_is_staged(self):
        rows = [_row(overture_id='a'), _row(overture_id='b')]
        self.assertEqual(self.staged_ids(rows, None), ['a', 'b'])
        self.assertEqual(self.staged_ids(rows, {}), ['a', 'b'])


if __name__ == '__main__':
    unittest.main()
