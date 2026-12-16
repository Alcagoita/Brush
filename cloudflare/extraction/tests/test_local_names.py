"""KAN-609 — the local-language name for a place a new town names in English."""
import os
import sys
import unittest
from unittest import mock

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import local_names  # noqa: E402
import town_steps  # noqa: E402


class LanguageTest(unittest.TestCase):
    def test_one_language_countries_have_it_everywhere(self):
        self.assertEqual(local_names.language_of('ES', 'ES-CM'), 'es')
        self.assertEqual(local_names.language_of('ES', None), 'es')

    def test_several_languages_need_the_region(self):
        files = {'regionLanguages.json': {'CH-GE': 'fr'}, 'countryLanguages.json': {'CH': ['de', 'fr', 'it']}}
        with mock.patch.object(local_names, '_load', files.__getitem__):
            self.assertEqual(local_names.language_of('CH', 'CH-GE'), 'fr')
            self.assertIsNone(local_names.language_of('CH', 'CH-BE'))
            self.assertIsNone(local_names.language_of('CH', None))


class TranslateTest(unittest.TestCase):
    def test_only_a_descriptor_beside_a_name_that_cannot_be_english(self):
        for name, expected in (
                ('Chapel San Juan', 'Capilla de San Juan'),
                ('Church of Santa María', 'Iglesia de Santa María'),
                ('San Blas Hermitage', 'Ermita de San Blas'),
                ('Almagro Castle', 'Castillo de Almagro'),
                ('Roman Bridge', None),
                ('Museum of Lace', None),
                ('Church of the Assumption', None),
                ("St John's Church", None),
                ('Santa Cruz Old Bridge', None),
                ('Santa Cruz Roman Bridge', None),
                ('Santiago Roman Bridge', None),
                ('Chapel Santa María de Gracia', 'Capilla de Santa María de Gracia'),
                ('Santa Barbara Castle', 'Castillo de Santa Barbara')):
            self.assertEqual(local_names.translate(name, 'es', 'Almagro'), expected, name)

    def test_portuguese_does_not_anchor_on_the_town(self):
        self.assertEqual(local_names.translate('Chapel São Brás', 'pt', 'Porto'), 'Capela de São Brás')
        self.assertIsNone(local_names.translate('Porto Cathedral', 'pt', 'Porto'))

    def test_a_language_without_words_is_not_translated(self):
        self.assertIsNone(local_names.translate('Church San Juan', 'fr', 'x'))


class EnglishTest(unittest.TestCase):
    def test_a_museum_is_english(self):
        self.assertTrue(local_names.in_english({'name': 'Lace Museum', 'type': 'museum'}))


class OsmNameTest(unittest.TestCase):
    ROW = {'name': 'Lace Museum', 'lat': 38.0, 'lng': -3.7}

    def item(self, lat=38.0, **tags):
        return {'lat': lat, 'lng': -3.7, 'tags': tags}

    def test_the_recorded_name_of_this_place(self):
        outings = [self.item(**{'name': 'Museo del Encaje', 'name:en': 'Lace Museum'})]
        self.assertEqual(local_names.from_osm(self.ROW, outings, 'es'), 'Museo del Encaje')

    def test_too_far_or_two_answers_give_none(self):
        near = self.item(**{'name:en': 'Lace Museum', 'name:es': 'Museo del Encaje'})
        other = self.item(**{'name:en': 'Lace Museum', 'name:es': 'Museo Municipal'})
        self.assertIsNone(local_names.from_osm(self.ROW, [near, other], 'es'))
        self.assertIsNone(local_names.from_osm(self.ROW, [self.item(lat=38.01, **near['tags'])], 'es'))


class StepTest(unittest.TestCase):
    def test_recorded_first_then_translated_and_the_rest_listed(self):
        rows = [{'id': i, 'name': n, 'lat': 38.0, 'lng': -3.7, 'type': 'church'}
                for i, n in (('a', 'Chapel San Juan'), ('b', 'Old Church'), ('c', 'Iglesia de San Blas'))]
        executed = []
        d1 = mock.Mock()
        d1.select = lambda sql: ([{'name': 'Almagro', 'region': 'ES-CM'}] if 'FROM place ' in sql
                                 else rows if 'FROM overture_poi ' in sql else [])
        d1.execute = executed.append
        with mock.patch.object(town_steps, 'd1_client', d1), \
                mock.patch.object(local_names, 'from_wikidata', lambda *a: {}):
            town = town_steps.Town('t', 'ES', (37.9, 38.1, -3.8, -3.6))
            town._osm = {'outings': []}
            note = town_steps.local_names(town)
        self.assertEqual(note, '0 recorded and 1 translated (es), 1 left in English: Old Church')
        self.assertEqual(len(executed), 1)
        self.assertIn('Capilla de San Juan', executed[0])


if __name__ == '__main__':
    unittest.main()
