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


RULES = {'town_level': 'county', 'min_population': 500000, 'include': {'Porto'}, 'exclude': set()}


def division(division_id, subtype, name, size=1.0, population=None):
    return {'division_id': division_id, 'subtype': subtype, 'name': name, 'size': size, 'population': population}


class PickAreaTest(unittest.TestCase):
    def pick(self, *candidates, rules=RULES):
        return assign_areas.pick_area(list(candidates), rules)

    def test_a_big_city_is_split_into_its_districts(self):
        # Belém is inside Lisboa (546k), which is over the threshold.
        chosen = self.pick(division('lisboa', 'county', 'Lisboa', 50, 545923), division('belem', 'locality', 'Belém', 2))
        self.assertEqual(chosen['division_id'], 'belem')

    def test_a_small_town_is_one_area_named_for_the_town(self):
        # Alcobaça (55k): the parish union inside it is not shown.
        chosen = self.pick(
            division('alcobaca', 'county', 'Alcobaça', 40, 54973),
            division('uniao', 'locality', 'Alcobaça e Vestiaria', 3, 6017))
        self.assertEqual(chosen['division_id'], 'alcobaca')
        self.assertEqual(chosen['name'], 'Alcobaça')

    def test_sintra_is_bigger_than_porto_and_still_one_area(self):
        sintra = self.pick(division('sintra', 'county', 'Sintra', 40, 385654), division('p', 'locality', 'Algueirão', 3))
        self.assertEqual(sintra['division_id'], 'sintra')

    def test_porto_is_split_because_it_is_listed_although_under_the_threshold(self):
        chosen = self.pick(division('porto', 'county', 'Porto', 40, 231828), division('bonfim', 'locality', 'Bonfim', 2))
        self.assertEqual(chosen['division_id'], 'bonfim')

    def test_an_excluded_town_stays_whole_even_when_over_the_threshold(self):
        rules = dict(RULES, exclude={'Lisboa'})
        chosen = self.pick(division('lisboa', 'county', 'Lisboa', 50, 545923), division('belem', 'locality', 'Belém', 2), rules=rules)
        self.assertEqual(chosen['division_id'], 'lisboa')

    def test_in_a_big_city_a_parish_beats_a_housing_estate(self):
        chosen = self.pick(
            division('lisboa', 'county', 'Lisboa', 50, 545923),
            division('freguesia', 'locality', 'Ajuda', 2),
            division('bairro', 'neighborhood', 'Bairro do Alto da Ajuda', 0.5))
        self.assertEqual(chosen['division_id'], 'freguesia')

    def test_in_a_big_city_a_macrohood_beats_a_parish(self):
        chosen = self.pick(
            division('bcn', 'county', 'Barcelona', 50, 5000000),
            division('gracia', 'macrohood', 'Gràcia', 2),
            division('p', 'locality', 'Vila', 1))
        self.assertEqual(chosen['division_id'], 'gracia')

    def test_a_neighborhood_is_used_when_nothing_larger_names_the_district(self):
        chosen = self.pick(
            division('lisboa', 'county', 'Lisboa', 50, 545923),
            division('bairro', 'neighborhood', 'Bairro Alto', 0.5))
        self.assertEqual(chosen['division_id'], 'bairro')

    def test_a_big_city_with_no_district_stays_whole(self):
        chosen = self.pick(division('lisboa', 'county', 'Lisboa', 50, 545923))
        self.assertEqual(chosen['division_id'], 'lisboa')

    def test_outside_any_town_the_finest_area_there_is_is_used(self):
        chosen = self.pick(division('l', 'locality', 'Aldeia', 1), division('m', 'macrohood', 'Bairro', 0.5))
        self.assertEqual(chosen['division_id'], 'm')

    def test_microhoods_regions_and_countries_are_never_used(self):
        self.assertIsNone(self.pick(
            division('micro', 'microhood', 'Trafalgar', 0.1),
            division('region', 'region', 'Lisboa', 500),
            division('country', 'country', 'Portugal', 9000)))

    def test_no_division_leaves_the_place_without_an_area(self):
        self.assertIsNone(self.pick())

    def test_a_blank_name_is_not_a_name(self):
        chosen = self.pick(division('blank', 'macrohood', '  ', 1), division('town', 'county', 'Alcobaça', 10, 54973))
        self.assertEqual(chosen['division_id'], 'town')

    def test_the_smaller_town_polygon_is_the_town(self):
        chosen = self.pick(
            division('wide', 'county', 'Comarca', 90, 2000000),
            division('town', 'county', 'Vila', 10, 20000))
        self.assertEqual(chosen['division_id'], 'town')

    def test_a_tie_is_broken_by_id_so_a_rerun_agrees(self):
        chosen = self.pick(division('b', 'locality', 'X', 5), division('a', 'locality', 'Y', 5))
        self.assertEqual(chosen['division_id'], 'a')


class GranularityConfigTest(unittest.TestCase):
    def test_portugal_town_level_and_porto_are_configured(self):
        rules = assign_areas.load_granularity('PT')
        self.assertEqual(rules['town_level'], 'county')
        self.assertIn('Porto', rules['include'])

    def test_the_nearest_area_reaches_150_metres(self):
        self.assertEqual(assign_areas.load_granularity('PT')['nearest_m'], 150)

    def test_an_unconfigured_country_stops_rather_than_guesses(self):
        with self.assertRaises(SystemExit):
            assign_areas.load_granularity('IT')

    def test_spain_shows_its_municipality_which_is_a_locality(self):
        self.assertEqual(assign_areas.load_granularity('ES')['town_level'], 'locality')


class SqlTest(unittest.TestCase):
    def test_updates_are_chunked_at_the_d1_limit_and_quoted(self):
        ids = [f'id-{n:03d}' for n in range(151)]
        statements = list(assign_areas.update_statements('overture_poi', 'overture_id', "o'area", ids))
        self.assertEqual(len(statements), 2)
        self.assertTrue(statements[0].startswith("UPDATE overture_poi SET area_id = 'o''area' WHERE overture_id IN ("))
        self.assertEqual(statements[0].count("'id-"), 150)
        self.assertEqual(statements[1].count("'id-"), 1)

    def test_area_row_carries_the_full_name_level_country_and_release(self):
        sql = assign_areas.area_statement({
            'division_id': 'd1', 'subtype': 'locality', 'name': 'Alcobaça e Vestiaria',
            'country': 'PT', 'lat': 38.8, 'lng': -9.38}, '2026-10-21.0')
        self.assertIn("'Alcobaça e Vestiaria'", sql)
        self.assertIn("'locality'", sql)
        self.assertIn("'PT'", sql)
        self.assertIn("'2026-10-21.0'", sql)

    def test_area_row_carries_its_city_and_a_rerun_never_loses_one(self):
        sql = assign_areas.area_statement({
            'division_id': 'd1', 'subtype': 'locality', 'name': 'Arroios', 'country': 'PT',
            'lat': 38.73, 'lng': -9.13, 'city': 'Lisboa'}, '2026-10-21.0')
        self.assertIn("'Lisboa')", sql)
        self.assertIn('ON CONFLICT(area_id) DO UPDATE SET', sql)
        self.assertNotIn('INSERT OR REPLACE', sql)
        self.assertIn('city = COALESCE(excluded.city, area.city)', sql)
        without = assign_areas.area_statement({
            'division_id': 'd1', 'subtype': 'locality', 'name': 'Arroios', 'country': 'PT',
            'lat': 38.73, 'lng': -9.13}, '2026-10-21.0')
        self.assertIn(", NULL)", without)

    def test_cell_row(self):
        self.assertEqual(
            assign_areas.cell_statement('eyckrg', 'belem'),
            "INSERT OR REPLACE INTO area_cell (cell, area_id) VALUES ('eyckrg', 'belem');")


class ServedOnlyTest(unittest.TestCase):
    """Only places nearby serves get an area; nothing else is read or imported."""

    def tables(self):
        return {table: served for table, _, served in assign_areas.TABLES}

    def test_the_three_served_tables_and_nothing_else(self):
        self.assertEqual(set(self.tables()), {'overture_poi', 'curated_poi', 'multibanco_poi'})

    def test_a_retired_or_hidden_overture_row_is_not_touched(self):
        served = self.tables()['overture_poi']
        self.assertIn('retired_in_release IS NULL', served)
        self.assertIn('c.visible = 0', served)

    def test_a_removed_curated_row_and_the_multibanco_mirror_are_not_touched(self):
        served = self.tables()['curated_poi']
        self.assertIn("status = 'active'", served)
        self.assertIn("NOT LIKE 'multibanco:%'", served)

    def test_a_top_up_reads_only_places_without_an_area(self):
        self.assertTrue(assign_areas.served_where('x = 1', True).endswith('AND area_id IS NULL'))
        self.assertEqual(assign_areas.served_where('x = 1', False), 'x = 1')

    def test_the_join_falls_back_to_the_nearest_area_within_the_limit(self):
        script = assign_areas.duckdb_script('r', 'p.csv', 'o.csv', (1, 2, 3, 4), 150)
        self.assertIn('<= 150', script)
        self.assertIn('key NOT IN (SELECT key FROM inside)', script)

    def test_the_join_is_limited_to_one_country_and_reaches_past_the_box(self):
        script = assign_areas.duckdb_script('r', 'p.csv', 'o.csv', (38.0, -9.0, 38.1, -8.9), 1000, 'PT')
        self.assertIn("a.country = 'PT'", script)
        self.assertNotIn("AND a.country =", assign_areas.duckdb_script('r', 'p.csv', 'o.csv', (1, 2, 3, 4), 150))
        self.assertIn('a.bbox.ymax >= 37.99', script)  # 1 km is about 0.009 degrees of latitude

    def test_the_nearest_distance_is_in_metres_not_stretched_degrees(self):
        script = assign_areas.duckdb_script('r', 'p.csv', 'o.csv', (38.0, -9.0, 38.1, -8.9), 150)
        self.assertIn('ST_Affine', script)
        self.assertNotIn('* 111000 <=', script)
        self.assertIn('dist <= 150', script)

    def test_file_paths_with_a_quote_stay_inside_their_literals(self):
        script = assign_areas.duckdb_script('r', "/tmp/owner's/p.csv", "/tmp/owner's/o.csv", (1, 2, 3, 4), 150)
        self.assertIn("'/tmp/owner''s/p.csv'", script)
        self.assertIn("'/tmp/owner''s/o.csv'", script)

    def test_the_country_travels_with_its_rules(self):
        self.assertEqual(assign_areas.load_granularity('PT')['country'], 'PT')


class MainTest(unittest.TestCase):
    """The CLI writes files an operator applies by hand: never a leftover, never an unguarded top-up."""

    def run_main(self, out_dir, members, only_missing=False):
        result = {'areas': {'a1': {'division_id': 'a1', 'name': 'Belém', 'subtype': 'locality', 'country': 'PT',
                                   'lat': 38.7, 'lng': -9.2}},
                  'members': members, 'cells': {}, 'nearest': 0, 'empty': 0}
        saved = (assign_areas.read_places, assign_areas.compute_assignments)
        assign_areas.read_places = lambda *a, **k: []
        assign_areas.compute_assignments = lambda *a, **k: result
        argv = ['--country', 'PT', '--release', 'r', '--bbox', '38,-9,39,-8', '--out-dir', out_dir]
        try:
            assign_areas.main(argv + (['--only-missing'] if only_missing else []))
        finally:
            assign_areas.read_places, assign_areas.compute_assignments = saved

    def test_files_of_an_earlier_run_are_removed(self):
        import tempfile
        with tempfile.TemporaryDirectory() as out:
            for name in ('01-area.sql', '02-update-curated_poi-000.sql', 'keep.txt'):
                open(os.path.join(out, name), 'w').write('old')
            self.run_main(out, {('overture_poi', 'a1'): ['x']})
            names = sorted(os.listdir(out))
            self.assertNotIn('02-update-curated_poi-000.sql', names)
            self.assertIn('02-update-overture_poi-000.sql', names)
            self.assertIn('keep.txt', names)

    def test_a_top_up_writes_guarded_updates(self):
        import tempfile
        for only_missing, expected in ((True, True), (False, False)):
            with tempfile.TemporaryDirectory() as out:
                self.run_main(out, {('overture_poi', 'a1'): ['x']}, only_missing)
                sql = open(os.path.join(out, '02-update-overture_poi-000.sql')).read()
                self.assertEqual('AND area_id IS NULL' in sql, expected)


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
