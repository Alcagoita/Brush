"""KAN-714 — which churches are old monasteries. The names are from the owner's review (docs/kan-714/mosteiros.md)."""
import os
import sys
import unittest

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import landmark_identity as li  # noqa: E402
import monasteries  # noqa: E402

BOTH = ['historical_landmark', 'heritage_landmark']


def place(name, poi_type='church', lat=39.5, lng=-8.9, **tags):
    return {'name': name, 'type': poi_type, 'lat': lat, 'lng': lng, 'tags': tags}


def added(row, *osm):
    return monasteries.types_to_add(row, osm, li.metres)


class NameTest(unittest.TestCase):
    def test_old_monasteries_in_the_languages_we_import(self):
        for name in ('Mosteiro de Alcobaça', 'Mosteiro dos Jerónimos', 'Jerónimos Monastery', 'MOSTEIRO DE ERMELO',
                     'Real Mosteiro de Santa Maria de Maceira Dão', 'Igreja do Mosteiro de Grijó', 'Ruínas do Mosteiro de Banho',
                     'Igreja e Mosteiro de São Romão do Neiva', 'Monasterio de Poblet', 'Abbaye de Fontenay',
                     "Abbaye de l'Épau", 'Abbazia di San Galgano', 'Kloster Maulbronn', 'Whitby Abbey'):
            with self.subTest(name):
                self.assertEqual(added(place(name)), BOTH)

    def test_places_only_named_after_one(self):
        for name in ('Igreja de Mosteiro', 'Paróquia de Mosteiro de Fráguas', 'Capela Santa Maria do Mosteiro', 'Mosteiro',
                     'Rua do Mosteiro', 'Catedral da Esperança', 'Igreja Matriz de Silgueiros', '', None):
            with self.subTest(name):
                self.assertEqual(added(place(name)), [])

    def test_communities_of_today(self):
        for name in ('Mosteiro Budista Sumedharama', 'Mosteiro Ortodoxo do Nascimento da Mãe de Deus', 'Monastery Pio XII',
                     'Mosteiro da Visitação', 'Mosteiro Templário de São Miguel Arcanjo'):
            with self.subTest(name):
                self.assertEqual(added(place(name)), [])

    def test_a_hotel_in_an_old_monastery_is_a_hotel(self):
        self.assertEqual(added(place('Mosteiro de Amares', 'hotel')), [])

    def test_a_landmark_gets_only_what_it_lacks(self):
        self.assertEqual(added(place('Mosteiro de Arnoia', 'historical_landmark')), ['heritage_landmark'])


class AgeTest(unittest.TestCase):
    def test_what_openstreetmap_says(self):
        for tags, age in (({'start_date': '1153'}, 'old'), ({'start_date': 'C12'}, 'old'), ({'start_date': '~1755'}, 'old'),
                          ({'start_date': '1899-05'}, 'old'), ({'start_date': '1900'}, 'new'), ({'start_date': 'C20'}, 'new'),
                          ({'historic': 'monastery'}, 'old'), ({'heritage': '2'}, 'old'), ({'historic': 'memorial'}, None),
                          ({'historic': 'yes', 'start_date': '1968'}, 'new'), ({'start_date': 'unknown'}, None), ({}, None)):
            with self.subTest(tags):
                self.assertEqual(monasteries.age(tags), age)

    def test_a_recorded_age_beats_the_name(self):
        row = place('Monasterio de las Clarisas')
        self.assertEqual(added(row), [])
        self.assertEqual(added(row, place('Monasterio de Santa Clara', start_date='1380')), BOTH)
        new = place('Mosteiro do Lumiar')
        self.assertEqual(added(new, place('Mosteiro do Lumiar', start_date='1980')), [])

    def test_only_a_monastery_beside_it_counts(self):
        row = place('Mosteiro do Lumiar')
        self.assertEqual(added(row, place('Mosteiro do Lumiar', lat=39.51, start_date='1980')), BOTH)
        self.assertEqual(added(row, place('Centro Comercial', start_date='1980')), BOTH)


if __name__ == '__main__':
    unittest.main()
