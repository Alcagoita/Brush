"""KAN-568. Which named area a place is shown under, and the SQL that stores it."""
import os
import sys
import unittest

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import assign_areas  # noqa: E402


def division(division_id, subtype, name, size=1.0):
    return {'division_id': division_id, 'subtype': subtype, 'name': name, 'size': size}


class PickAreaTest(unittest.TestCase):
    def test_smallest_named_level_wins(self):
        # Gràcia: a macrohood inside the city locality, inside the county.
        chosen = assign_areas.pick_area([
            division('county', 'county', 'Barcelona', 90),
            division('city', 'locality', 'Barcelona', 10),
            division('gracia', 'macrohood', 'Gràcia', 1),
        ])
        self.assertEqual(chosen['division_id'], 'gracia')

    def test_belem_is_a_locality_and_beats_the_county(self):
        chosen = assign_areas.pick_area([
            division('lisboa', 'county', 'Lisboa', 50),
            division('belem', 'locality', 'Belém', 2),
        ])
        self.assertEqual(chosen['division_id'], 'belem')

    def test_a_town_with_nothing_smaller_keeps_its_own_name(self):
        # Alcobaça: no neighbourhood level exists, so the larger area is shown.
        chosen = assign_areas.pick_area([division('alcobaca', 'county', 'Alcobaça', 40)])
        self.assertEqual(chosen['division_id'], 'alcobaca')

    def test_microhoods_regions_and_countries_are_never_used(self):
        self.assertIsNone(assign_areas.pick_area([
            division('micro', 'microhood', 'Trafalgar', 0.1),
            division('region', 'region', 'Lisboa', 500),
            division('country', 'country', 'Portugal', 9000),
        ]))

    def test_no_division_leaves_the_place_without_an_area(self):
        self.assertIsNone(assign_areas.pick_area([]))

    def test_a_blank_name_is_not_a_name(self):
        chosen = assign_areas.pick_area([
            division('blank', 'macrohood', '  ', 1),
            division('city', 'locality', 'Madrid', 10),
        ])
        self.assertEqual(chosen['division_id'], 'city')

    def test_same_level_takes_the_smaller_polygon(self):
        # "Barcelonès" and "Barcelona" are both localities; the town is meant.
        chosen = assign_areas.pick_area([
            division('comarca', 'locality', 'Barcelonès', 30),
            division('town', 'locality', 'Barcelona', 10),
        ])
        self.assertEqual(chosen['division_id'], 'town')

    def test_a_tie_is_broken_by_id_so_a_rerun_agrees(self):
        chosen = assign_areas.pick_area([division('b', 'locality', 'X', 5), division('a', 'locality', 'Y', 5)])
        self.assertEqual(chosen['division_id'], 'a')


class DisplayNameTest(unittest.TestCase):
    def test_a_parish_list_is_dropped(self):
        self.assertEqual(
            assign_areas.display_name('Sintra (Santa Maria e São Miguel, São Martinho e São Pedro de Penaferrim)'),
            'Sintra')

    def test_a_plain_name_is_unchanged(self):
        self.assertEqual(assign_areas.display_name('Belém'), 'Belém')

    def test_a_name_that_is_only_a_parenthesis_is_kept(self):
        self.assertEqual(assign_areas.display_name('(Centro)'), '(Centro)')


class SqlTest(unittest.TestCase):
    def test_updates_are_chunked_at_the_d1_limit_and_quoted(self):
        ids = [f'id-{n:03d}' for n in range(151)]
        statements = list(assign_areas.update_statements('overture_poi', 'overture_id', "o'area", ids))
        self.assertEqual(len(statements), 2)
        self.assertTrue(statements[0].startswith("UPDATE overture_poi SET area_id = 'o''area' WHERE overture_id IN ("))
        self.assertEqual(statements[0].count("'id-"), 150)
        self.assertEqual(statements[1].count("'id-"), 1)

    def test_area_row_carries_level_country_and_release_and_a_short_name(self):
        sql = assign_areas.area_statement({
            'division_id': 'd1', 'subtype': 'county', 'name': 'Sintra (Santa Maria e São Miguel)',
            'country': 'PT', 'lat': 38.8, 'lng': -9.38}, '2026-10-21.0')
        self.assertIn("'Sintra'", sql)
        self.assertNotIn('Santa Maria', sql)
        self.assertIn("'county'", sql)
        self.assertIn("'PT'", sql)
        self.assertIn("'2026-10-21.0'", sql)

    def test_cell_row(self):
        self.assertEqual(
            assign_areas.cell_statement('eyckrg', 'belem'),
            "INSERT OR REPLACE INTO area_cell (cell, area_id) VALUES ('eyckrg', 'belem');")


class GeohashTest(unittest.TestCase):
    def test_centre_is_inside_the_cell_it_names(self):
        lat, lng = assign_areas.geohash_centre('eyckrg')
        self.assertEqual(assign_areas.encode_geohash(lat, lng, 6), 'eyckrg')

    def test_prefixes_cover_the_box_corners(self):
        box = (38.58, -9.31, 38.86, -8.97)
        prefixes = set(assign_areas.geohash_prefixes(*box))
        for lat, lng in ((38.58, -9.31), (38.86, -8.97), (38.58, -8.97), (38.86, -9.31), (38.72, -9.14)):
            self.assertIn(assign_areas.encode_geohash(lat, lng, 5), prefixes)


if __name__ == '__main__':
    unittest.main()
