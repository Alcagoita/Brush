"""KAN-546. A cuisine only from evidence: a chain served elsewhere, a brand, a name word."""
import os
import sys
import unittest
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import mall_restaurant_cuisine as m  # noqa: E402


class ChainTest(unittest.TestCase):
    def test_a_chain_with_one_clear_cuisine(self):
        self.assertEqual(m.chain_cuisine({'burger': 174})[0], 'burger')

    def test_too_few_rows_with_a_cuisine_is_not_a_chain(self):
        self.assertIsNone(m.chain_cuisine({'portuguese': 2}))

    def test_a_split_chain_is_not_answered(self):
        self.assertIsNone(m.chain_cuisine({'portuguese': 5, 'tapas': 4}))

    def test_two_thirds_is_enough(self):
        self.assertEqual(m.chain_cuisine({'poke': 2, 'hawaiian': 1})[0], 'poke')

    def test_a_value_the_app_does_not_serve_is_ignored(self):
        self.assertIsNone(m.chain_cuisine({'zzz_unknown': 9}))

    def test_a_tie_never_picks_by_chance(self):
        self.assertIsNone(m.chain_cuisine({'pizza': 3, 'italian': 3}))


class NameWordTest(unittest.TestCase):
    def test_the_dish_is_in_the_name(self):
        for name, cuisine in (('Fireaway Pizza', 'pizza'), ('Kung Fu Noodle', 'noodles'), ('Ramen Go', 'noodles'),
                              ('Garden Burger', 'burger'), ('Santa Francesinha By Cufra', 'portuguese'),
                              ('Frango da Gare', 'chicken'), ('Sopas&Sopas', 'soup'), ('EMPANADAS', 'empanadas'),
                              ('Poké Corner', 'poke')):
            self.assertEqual(m.name_word(name)[0], cuisine, name)

    def test_a_name_stating_two_cuisines_is_the_owners(self):
        self.assertIsNone(m.name_word('Panela da Sopa/Dom Bacalhau'))
        self.assertIsNone(m.name_word('Pizza & Sushi House'))

    def test_the_same_cuisine_stated_twice_is_still_one_answer(self):
        self.assertEqual(m.name_word('Burger Burger Hamburgueria')[0], 'burger')

    def test_a_name_with_no_dish_is_left_alone(self):
        for name in ('Maldito', 'BOALI', 'Dez Prá Uma', 'Allways', 'SMASHVILLE'):
            self.assertIsNone(m.name_word(name), name)


class ResolveTest(unittest.TestCase):
    def test_a_branded_variant_follows_its_chain(self):
        served = {'pizza hut': Counter({'pizza': 101})}
        got = m.resolve(['pizza hut', 'pizza hut delivery'], served)
        self.assertEqual(got['pizza hut delivery'][0], 'pizza')
        self.assertIn('same brand', got['pizza hut delivery'][1])

    def test_a_name_that_only_contains_a_chain_is_not_its_brand(self):
        served = {'kfc': Counter({'chicken': 40})}
        self.assertNotIn('the original kfc', m.resolve(['kfc', 'the original kfc'], served))

    def test_what_nothing_settles_is_not_in_the_result(self):
        self.assertEqual(m.resolve(['maldito'], {}), {})

    def test_the_chain_outranks_a_name_word(self):
        served = {'h3 hamburgology': Counter({'american': 5})}
        self.assertEqual(m.resolve(['h3 hamburgology'], served)['h3 hamburgology'][0], 'american')


class SqlTest(unittest.TestCase):
    ROWS = [{'poi_id': 'mall:a:1', 'name': 'TOMATINO'}, {'poi_id': 'mall:a:2', 'name': 'Tomatino'},
            {'poi_id': 'mall:a:3', 'name': 'Maldito'}]

    def test_every_branch_of_an_answered_name_gets_it(self):
        key = m.key_of('TOMATINO')
        sql = m.statements(self.ROWS, {key: ('italian', 'x')}, None)
        self.assertEqual(len(sql), 2)
        self.assertTrue(all("'food_cuisine', 'italian'" in s for s in sql))

    def test_it_never_replaces_a_cuisine_already_set(self):
        sql = m.statements(self.ROWS, {m.key_of('TOMATINO'): ('italian', 'x')}, None)
        self.assertTrue(all(s.startswith('INSERT OR IGNORE') for s in sql))

    def test_an_unanswered_row_writes_nothing(self):
        self.assertEqual(m.statements([self.ROWS[2]], {}, None), [])

    def test_every_value_written_is_a_served_cuisine(self):
        for _, cuisine in m.NAME_WORDS:
            self.assertIn(cuisine, m.SERVED_CUISINES)


class ReportTest(unittest.TestCase):
    def test_the_report_lists_what_is_left_for_the_owner(self):
        rows = [{'poi_id': 'a', 'name': 'TOMATINO'}, {'poi_id': 'b', 'name': 'Maldito'}]
        text = m.report(rows, {m.key_of('TOMATINO'): ('italian', 'served elsewhere')})
        self.assertIn('| Maldito | 1 |', text)
        self.assertIn('For the owner', text)


if __name__ == '__main__':
    unittest.main()
