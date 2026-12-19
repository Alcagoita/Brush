"""The archive tool's restore SQL: bounded, idempotent, and faithful to the rows."""
import os
import sys
import unittest

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)

import candidate_archive as archive  # noqa: E402


class RestoreSqlTest(unittest.TestCase):
    def test_restores_every_column_with_insert_or_ignore(self):
        rows = [{'overture_id': 'a', 'name': "L'Arte", 'lat': 38.7, 'confidence': None, 'country_code': 'PT'}]
        sql = ''.join(archive.restore_statements('overture_candidate', rows))
        self.assertTrue(sql.startswith('INSERT OR IGNORE INTO overture_candidate (overture_id, name, lat, confidence, country_code) VALUES'))
        self.assertIn("('a','L''Arte',38.7,NULL,'PT')", sql)

    def test_the_paging_rowid_is_not_restored(self):
        sql = ''.join(archive.restore_statements('multibanco_import_staging', [{'_rowid': 9, 'source_id': 'x'}]))
        self.assertNotIn('_rowid', sql)
        self.assertIn("('x')", sql)

    def test_statements_stay_under_the_row_and_size_caps(self):
        rows = [{'overture_id': f'id-{i}', 'name': 'n' * 700} for i in range(500)]
        statements = list(archive.restore_statements('overture_candidate', rows))
        self.assertGreater(len(statements), 1)
        for statement in statements:
            self.assertLessEqual(len(statement.encode()), archive.MAX_STATEMENT_BYTES)
            self.assertLessEqual(statement.count("('id-"), archive.MAX_ROWS_PER_STATEMENT)
        self.assertEqual(sum(s.count("('id-") for s in statements), 500)

    def test_no_rows_no_statements(self):
        self.assertEqual(list(archive.restore_statements('overture_candidate', [])), [])


if __name__ == '__main__':
    unittest.main()
