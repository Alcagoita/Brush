"""KAN-523. A centre's type table agrees with the person's rulings."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import check_mall_types as c  # noqa: E402
from resolve_mall_types import fold, load_overrides  # noqa: E402


def row(name, poi_type, kind='', extra='', evidence='held elsewhere in Portugal'):
    return {'name': name, 'poi_type': poi_type, 'store_kind': kind, 'extra_types': extra, 'evidence': evidence}


OVERRIDES = {
    fold('DIGI'): (('store',), 'phone'),
    fold('IQOS'): (('tobacco',), None),
    fold('Maria Croissant'): (('bakery', 'cafe'), None),
}


class ContradictionTest(unittest.TestCase):
    def test_a_line_that_differs_from_its_ruling_is_found(self):
        bad = c.contradictions([row('DIGI', 'store', 'electronics')], OVERRIDES)
        self.assertEqual([r['name'] for r, _ in bad], ['DIGI'])

    def test_a_line_that_agrees_is_not(self):
        rows = [row('DIGI', 'store', 'phone'), row('Maria Croissant', 'bakery', '', 'cafe')]
        self.assertEqual(c.contradictions(rows, OVERRIDES), [])

    def test_a_ruled_unit_with_a_stray_extra_type_disagrees(self):
        self.assertEqual(len(c.contradictions([row('IQOS', 'lottery', 'e_cigarette', 'store')], OVERRIDES)), 1)

    def test_a_unit_no_ruling_covers_is_left_alone(self):
        self.assertEqual(c.contradictions([row('Zara', 'store', 'clothing')], OVERRIDES), [])

    def test_names_match_the_way_resolve_matches_them(self):
        self.assertEqual(len(c.contradictions([row('Dígi', 'store', 'electronics')], OVERRIDES)), 1)


class FixTest(unittest.TestCase):
    def test_a_fixed_line_is_what_resolve_would_write(self):
        fixed = c.fix_rows([row('IQOS', 'lottery', 'e_cigarette', 'store')], OVERRIDES)
        self.assertEqual(fixed, [row('IQOS', 'tobacco', '', '', c.RULED)])

    def test_a_multi_type_ruling_keeps_every_type(self):
        fixed = c.fix_rows([row('Maria Croissant', 'cafe')], OVERRIDES)
        self.assertEqual((fixed[0]['poi_type'], fixed[0]['extra_types']), ('bakery', 'cafe'))

    def test_lines_that_agree_are_not_touched(self):
        rows = [row('Zara', 'store', 'clothing'), row('DIGI', 'store', 'phone', '', c.RULED)]
        self.assertEqual(c.fix_rows(rows, OVERRIDES), rows)

    def test_a_listed_unit_a_ruling_covers_gets_its_line_beside_its_neighbour_in_the_list(self):
        rows = [row('Zara', 'store', 'clothing'), row('Zippy', 'store', 'clothing')]
        fixed = c.fix_rows(rows, OVERRIDES, tenants=['Zara', 'DIGI', 'Zippy'])
        self.assertEqual([r['name'] for r in fixed], ['Zara', 'DIGI', 'Zippy'])
        self.assertEqual(fixed[1]['evidence'], c.RULED)

    def test_several_additions_land_beside_their_neighbours_when_the_table_is_in_another_order(self):
        rows = [row('Alpha', 'store', 'clothing'), row('Bravo', 'store', 'clothing')]
        fixed = c.fix_rows(rows, OVERRIDES, tenants=['Bravo', 'DIGI', 'Alpha', 'IQOS'])
        self.assertEqual([r['name'] for r in fixed], ['Alpha', 'IQOS', 'Bravo', 'DIGI'])

    def test_additions_after_the_same_line_keep_the_lists_order(self):
        rows = [row('Alpha', 'store', 'clothing')]
        fixed = c.fix_rows(rows, OVERRIDES, tenants=['Alpha', 'IQOS', 'DIGI'])
        self.assertEqual([r['name'] for r in fixed], ['Alpha', 'IQOS', 'DIGI'])

    def test_existing_lines_never_move(self):
        rows = [row('Zippy', 'store', 'clothing'), row('Zara', 'store', 'clothing')]
        fixed = c.fix_rows(rows, OVERRIDES, tenants=['Zara', 'Zippy'])
        self.assertEqual([r['name'] for r in fixed], ['Zippy', 'Zara'])

    def test_a_listed_unit_nothing_covers_stays_out(self):
        fixed = c.fix_rows([], OVERRIDES, tenants=['Mystery shop'])
        self.assertEqual(fixed, [])

    def test_a_line_the_list_no_longer_names_is_kept(self):
        rows = [row('Old shop', 'store', 'clothing')]
        self.assertEqual(c.fix_rows(rows, OVERRIDES, tenants=['Zara']), rows)

    def test_two_listed_units_of_one_name_keep_both_lines(self):
        rows = [row('Snipes', 'store', 'shoes'), row('Snipes', 'store', 'shoes')]
        self.assertEqual(len(c.fix_rows(rows, OVERRIDES, tenants=['Snipes', 'Snipes'])), 2)


class EveryCentreTest(unittest.TestCase):
    def test_no_table_contradicts_a_ruling(self):
        """The acceptance criterion of KAN-523, kept as a test."""
        import glob
        overrides = load_overrides()
        for path in sorted(glob.glob(os.path.join(c.LISTS_DIR, '*_types.tsv'))):
            _, rows = c.read_table(path)
            bad = [r['name'] for r, _ in c.contradictions(rows, overrides)]
            self.assertEqual(bad, [], os.path.basename(path))


if __name__ == '__main__':
    unittest.main()
