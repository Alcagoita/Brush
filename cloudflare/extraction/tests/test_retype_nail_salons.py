"""KAN-543. A salon whose name says nails is a nail salon, and only then."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import retype_nail_salons as r  # noqa: E402


class NameTest(unittest.TestCase):
    def test_the_words_the_owner_named(self):
        for name in ('Caramelo Nails', "Micaela Nail's", 'Na Lena das Unhas', 'Unha Perfeita',
                     'Manicure Do Bairro', 'Atelier de unhas de gel', 'MANICURA brasileira'):
            self.assertTrue(r.says_nails(name), name)

    def test_a_compound_with_nails_inside(self):
        for name in ('RakeNails', 'Nailstudio by Joana', "Moon's NailBar", 'Filipafarianaildesigner'):
            self.assertTrue(r.says_nails(name), name)

    def test_an_underscore_is_not_a_letter(self):
        self.assertTrue(r.says_nails("Catarina's_unhas & estética"))

    def test_a_surname_that_contains_unha_is_not_nails(self):
        for name in ('Sónia Cunha Estética', 'Barbearia Diogo Cunha', 'Comunhas Studio', 'As Barunhas'):
            self.assertFalse(r.says_nails(name), name)

    def test_estetica_and_beauty_alone_are_not_nails(self):
        for name in ('Centro de Estética Lisboa', 'Beauty Lounge', 'Spa & Wellness'):
            self.assertFalse(r.says_nails(name), name)

    def test_pedicure_alone_is_not_nails(self):
        self.assertFalse(r.says_nails('Ana Novais - Pedicure Medical'))

    def test_hair_words(self):
        for name in ('Star Nails & Hair', 'Cabeleireiro Ink Nails', 'Marco Barber Shop and Nails'):
            self.assertTrue(r.says_hair(name), name)
        self.assertFalse(r.says_hair('Bárbara Branco Nail Artist'))


class ClassifyTest(unittest.TestCase):
    def test_a_plain_nail_studio_loses_salon(self):
        self.assertEqual(r.classify('Caramelo Nails', ['salon']), ['nail_salon'])

    def test_nails_with_estetica_still_become_nail_salon(self):
        self.assertEqual(r.classify('Carmen Marques - Unhas e Estética', ['salon']), ['nail_salon'])

    def test_a_place_that_also_does_hair_keeps_salon(self):
        self.assertEqual(r.classify('Star Nails & Hair', ['salon']), ['nail_salon', 'salon'])

    def test_a_hairdresser_keeps_its_own_type_first(self):
        self.assertEqual(r.classify('Cabeleireiro Ink Nails', ['hairdresser', 'salon']),
                         ['hairdresser', 'nail_salon'])

    def test_a_tattoo_primary_keeps_tattoo(self):
        self.assertEqual(r.classify('Aura Dourada - Unhas, Estética & Tattoo', ['tattoo', 'salon']),
                         ['tattoo', 'nail_salon'])

    def test_a_row_that_already_has_nail_salon_does_not_gain_a_second(self):
        self.assertEqual(r.classify('Cabeleireiro/manicure/depilação', ['hairdresser', 'nail_salon', 'salon']),
                         ['hairdresser', 'nail_salon'])

    def test_a_nail_salon_row_drops_the_redundant_salon_type(self):
        self.assertEqual(r.classify('Manicure Do Bairro', ['nail_salon', 'salon']), ['nail_salon'])

    def test_a_nail_salon_row_that_also_does_hair_is_left_alone(self):
        self.assertIsNone(r.classify('Onepointspace Beauty Salon - Manicure & Pedicure, Hair, Barber',
                                     ['nail_salon', 'salon']))

    def test_estetica_without_nails_is_untouched(self):
        self.assertIsNone(r.classify('Centro de Estética Lisboa', ['salon']))

    def test_a_row_that_is_not_a_salon_is_untouched(self):
        self.assertIsNone(r.classify('Nails Supply Store', ['store']))

    def test_other_types_are_kept(self):
        self.assertEqual(r.classify('Zen Nails Spa', ['salon', 'spa']), ['nail_salon', 'spa'])


class StatementsTest(unittest.TestCase):
    def test_a_changed_primary_updates_the_row_and_rewrites_its_types(self):
        sql = r.statements('abc', 'Caramelo Nails', ['salon'], '2026-12-02')
        self.assertIn("SET primary_poi_type = 'nail_salon'", sql[0])
        self.assertEqual(sql[1], "DELETE FROM overture_poi_type WHERE overture_id = 'abc';")
        self.assertIn("('abc', 'nail_salon', 0)", sql[2])

    def test_an_unchanged_primary_leaves_the_row_alone(self):
        sql = r.statements('abc', 'Cabeleireiro Ink Nails', ['hairdresser', 'salon'], '2026-12-02')
        self.assertEqual(len(sql), 2)
        self.assertNotIn('UPDATE', ' '.join(sql))
        self.assertIn("('abc', 'nail_salon', 1)", sql[1])

    def test_nothing_to_do_is_no_sql(self):
        self.assertEqual(r.statements('abc', 'Centro de Estética', ['salon'], '2026-12-02'), [])

    def test_a_second_run_finds_nothing(self):
        self.assertEqual(r.statements('abc', 'Caramelo Nails', ['nail_salon'], '2026-12-02'), [])

    def test_types_parse_in_rank_order(self):
        self.assertEqual(r.parse_types('salon:2,hairdresser:0,nail_salon:1'), ['hairdresser', 'nail_salon', 'salon'])


if __name__ == '__main__':
    unittest.main()
