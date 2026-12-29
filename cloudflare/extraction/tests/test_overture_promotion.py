"""KAN-431 — what promote_overture_candidates.decide() is allowed to conclude.

The promotion has two ways in, and the ORDER between them is the whole
design: the category is the source's considered answer, the name is an
inference from a string, and the name may only add — except for Overture's
hair-and-beauty bucket, where measuring Odivelas showed the category is a
shrug and the name is the real answer.

Those two rules pull in opposite directions, so both need a test that fails
if someone widens NAME_OUTRANKS_CATEGORY without meaning to.
"""
import os
import sys
import unittest

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)


def _row(name, category, **overrides):
    row = {
        'overture_id': 'gers-1', 'name': name, 'lat': 38.79, 'lng': -9.17,
        'address': None, 'category': category, 'confidence': 0.9,
        'source_datasets': 'Overture|meta', 'country_code': 'PT',
    }
    row.update(overrides)
    return row


class DecideBase(unittest.TestCase):
    """Fixture and helper only. No tests here, so subclasses run their own
    tests and nothing is inherited and run twice."""

    def setUp(self):
        import analyse_poi_candidates as analyse
        import promote_overture_candidates as promote
        from classify_and_load import load_brand_dictionary
        self.promote = promote
        self.analyse = analyse
        # reachable_types() reads `type_relation` from live D1. A unit test
        # must not depend on the network; the two bridges that matter here
        # are stubbed, matching test_overture_categories.py.
        self._real_pairs = analyse._type_relation_pairs
        analyse._type_relation_pairs = lambda: [
            ('fitness_center', 'gym'), ('grocery_store', 'supermarket'),
        ]
        self.reachable = analyse.reachable_types()
        self.mapping = promote.category_map()
        self.brands = load_brand_dictionary()

    def tearDown(self):
        self.analyse._type_relation_pairs = self._real_pairs

    def decide(self, name, category):
        return self.promote.decide(
            _row(name, category), self.mapping, self.reachable, self.brands)


class DecideTest(DecideBase):
    def test_a_mapped_category_promotes_to_its_type(self):
        status, types, attributes, reason = self.decide('Farmácia Nabais', 'pharmacy')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'pharmacy')
        self.assertEqual(reason, 'category: pharmacy')

    def test_a_store_category_carries_its_subtype(self):
        # `store` is the one type a task cannot be created for without a
        # subtype, so losing the attribute makes the row unreachable.
        status, types, attributes, _ = self.decide('Movel Forte', 'hardware_store')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'store')
        self.assertIn(('store_kind', 'hardware'), attributes)

    def test_an_unmapped_category_with_a_silent_name_stays_pending(self):
        # Pending is countable, which is the point of staging: the next
        # mapping decision comes from what arrived, not from a taxonomy.
        # Not `hotel`: that one has been ruled on and is now rejected.
        # Pending is for categories nobody has decided about yet.
        status, types, attributes, reason = self.decide(
            'Junta de Freguesia', 'central_government_office')
        self.assertEqual(status, 'pending')
        self.assertEqual(types, ())
        self.assertIsNone(reason)

    def test_the_name_supplies_a_store_kind_the_category_could_not(self):
        # KAN-340's fallback, the one classify_and_load already runs for
        # Foursquare. `papelaria` is an alias in the app's own dictionary —
        # of `books` when this was written, of `cards_and_stationery` since
        # KAN-432 — so this subtype is looked up, never invented. The test
        # asks the dictionary which kind, so it moves with it (KAN-459).
        # A category Overture does not have. Its real shopping leaves are all
        # mapped now, each keeping its own kind, so the fallback only has to
        # cover what the source could not name at all.
        expected = self.promote.match_keyword_subtypes('Papelaria Trevo', self.promote.store_kind_alias_index())
        self.assertEqual(expected, {'cards_and_stationery'})
        status, types, attributes, _ = self.decide('Papelaria Trevo', 'unmapped_shop_xyz')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types, ('store',))
        self.assertIn(('store_kind', 'cards_and_stationery'), attributes)

    def test_a_store_no_name_can_qualify_stays_pending(self):
        # Reachability is the bar: a `store` with no subtype answers no
        # search, so pending keeps it countable rather than invisible.
        status, types, _, _ = self.decide('Zee', 'unmapped_category_xyz')
        self.assertEqual(status, 'pending')
        self.assertEqual(types, ())

    def test_reviewed_shopping_override_is_a_scoped_store_subtype(self):
        reviewed = {
            'gers-1': {
                'poi_type': 'store', 'store_kind': 'books',
                'reason': 'reviewed Books batch: bookshop',
            },
        }
        status, types, attributes, reason = self.promote.decide(
            _row('Livraria Exemplo', 'shopping'), self.mapping, self.reachable,
            self.brands, overrides=reviewed)
        self.assertEqual(status, 'promoted')
        self.assertEqual(types, ('store',))
        self.assertEqual(attributes, (('store_kind', 'books'),))
        self.assertEqual(reason, 'reviewed Books batch: bookshop')

    def test_a_rejected_category_is_rejected_whatever_the_name_says(self):
        # Letting a name keyword rescue a ruled-out category would reopen
        # the decision one row at a time.
        status, types, _, reason = self.decide('Clínica Farmácia Silva', 'dentist')
        self.assertEqual(status, 'rejected')
        self.assertEqual(types, ())
        self.assertEqual(reason, 'rejected category: dentist')

    def test_restaurant_suppliers_are_not_promoted_as_places_to_eat(self):
        status, types, _, reason = self.decide(
            'H3D Equipamentos Hoteleiros', 'restaurant_equipment_and_supply')
        self.assertEqual(status, 'rejected')
        self.assertEqual(types, ())
        self.assertEqual(reason, 'rejected category: restaurant_equipment_and_supply')

    def test_fondue_is_written_as_a_restaurant_food_subtype(self):
        status, types, attributes, _ = self.decide('O Fondue', 'fondue_restaurant')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types, ('restaurant',))
        self.assertIn(('food_cuisine', 'fondue'), attributes)

    def test_gluten_free_source_category_stays_pending_for_name_review(self):
        # CHOC' ME is a bakery, despite Overture filing it as a restaurant.
        # Never publish a source category as restaurant until it is reviewed.
        status, types, attributes, _ = self.decide("CHOC' ME", 'gluten_free_restaurant')
        self.assertEqual(status, 'pending')
        self.assertEqual(types, ())
        self.assertEqual(attributes, ())

    def test_a_housing_development_is_not_a_landmark(self):
        status, _, _, reason = self.decide(
            'Urbanização da Quinta Nova', 'landmark_and_historical_building')
        self.assertEqual(status, 'rejected')
        self.assertEqual(reason, 'housing development, not a place')

    def test_a_venue_inside_a_development_is_kept(self):
        # The prefix match is what makes this safe: here the word locates a
        # real café rather than naming the estate itself.
        status, types, _, _ = self.decide('Café da Urbanização Nova', 'cafe')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'cafe')

    def test_a_store_that_has_a_subtype_still_promotes(self):
        status, types, attributes, _ = self.decide('Movel Forte', 'hardware_store')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'store')
        self.assertIn(('store_kind', 'hardware'), attributes)

    def test_a_name_replaces_a_bare_store_with_a_specific_type(self):
        mapping = {**self.mapping, 'generic_store': {'poi_type': 'store'}}
        status, types, attributes, reason = self.promote.decide(
            _row('Pizzaria Angelus', 'generic_store'), mapping, self.reachable, self.brands)
        self.assertEqual(status, 'promoted')
        self.assertEqual(types, ('restaurant',))
        self.assertNotIn(('store_kind', 'pizza'), attributes)
        self.assertEqual(reason, 'name replaces generic store: restaurant')

    def test_a_restaurant_name_recovers_a_missing_cuisine(self):
        status, types, attributes, _ = self.decide('Noori Sushi', 'restaurant')
        self.assertEqual(status, 'promoted')
        self.assertIn('restaurant', types)
        self.assertIn(('food_cuisine', 'sushi'), attributes)

    def test_official_multibanco_source_owns_generic_overture_atms(self):
        status, types, attributes, reason = self.decide('ATM Multibanco', 'atms')
        self.assertEqual(status, 'rejected')
        self.assertEqual(types, ())
        self.assertEqual(attributes, ())
        self.assertEqual(reason, 'ATM reserved for official Multibanco source')

    def test_explicit_non_multibanco_operator_remains_an_atm(self):
        status, types, _, _ = self.decide('Euronet ATM', 'atms')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types, ('atm',))

    def test_operator_name_must_be_a_complete_token(self):
        status, types, _, reason = self.decide('Euronetwork ATM', 'atms')
        self.assertEqual(status, 'rejected')
        self.assertEqual(types, ())
        self.assertEqual(reason, 'ATM reserved for official Multibanco source')

    def test_financial_name_rules_apply_to_overture_rows(self):
        status, types, attributes, _ = self.decide('Western Union - Faro', 'banks')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'money_transfer')
        self.assertNotIn('bank', types)
        self.assertEqual(attributes, ())

    def test_an_unnamed_row_is_rejected(self):
        status, types, _, reason = self.decide('   ', 'pharmacy')
        self.assertEqual(status, 'rejected')
        self.assertEqual(types, ())
        self.assertEqual(reason, 'unnamed')

    def test_the_name_can_be_the_sole_basis_when_no_category_maps(self):
        # Departs from types_from_name's own "never the sole basis" rule.
        # That rule protects OSM, where the alternative is admitting an
        # element nothing identified as a place. An Overture candidate is
        # already a known place; only its type is open.
        # A category Overture does not have, so only the name can answer.
        # Not a real food category: those are all mapped now, one to one.
        status, types, _, reason = self.decide('Talho Halal Barakah', 'unmapped_category_xyz')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'butcher')
        self.assertEqual(reason, 'name: butcher')

    def test_brand_supplies_a_kind_only_for_a_shopping_shrug(self):
        status, types, attributes, reason = self.decide('Zara Chiado', 'shopping')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types, ('store',))
        self.assertIn(('store_kind', 'clothing'), attributes)
        self.assertEqual(reason, 'brand: store/clothing')

    def test_brand_does_not_rescue_a_non_shop_category(self):
        status, types, _, _ = self.decide('IKEA Parking', 'parking')
        self.assertEqual(status, 'pending')
        self.assertEqual(types, ())

    def test_the_name_adds_to_a_mapped_category_but_never_outranks_it(self):
        # The category mapped, so it stays rank 0 — rank 0 becomes
        # primary_poi_type, which is what the app shows.
        status, types, _, reason = self.decide('Pastelaria Gomes', 'cafe')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'cafe')
        self.assertIn('bakery', types)
        self.assertEqual(reason, 'category: cafe')

    def test_the_name_outranks_the_hair_and_beauty_shrug(self):
        # Of 401 Odivelas rows filed `spas`, 86 were named "Cabeleireiro".
        # These are four distinct errands (KAN-401) and the category cannot
        # tell them apart, so here the name goes FIRST rather than joining.
        status, types, _, reason = self.decide('Barbearia do Zé', 'spas')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'barber')
        self.assertEqual(reason, 'name over category spas: barber')

    def test_the_override_does_not_lose_the_category_type(self):
        # Outranking re-ranks; it must not drop what the category said.
        _, types, _, _ = self.decide('Cabeleireiro Ana', 'beauty_salon')
        self.assertEqual(types[0], 'hairdresser')
        self.assertIn('salon', types)

    def test_the_override_is_narrow(self):
        """Everywhere outside the hair/beauty bucket the category wins.

        If this fails, someone widened NAME_OUTRANKS_CATEGORY, and a name
        keyword can now demote a category the source was confident about.
        """
        self.assertEqual(
            self.promote.NAME_OUTRANKS_CATEGORY,
            frozenset({'spas', 'beauty_salon', 'hair_salon', 'barber',
                       'personal_or_beauty_service', 'personal_care_services'}))
        _, types, _, _ = self.decide('Pastelaria Gomes', 'pharmacy')
        self.assertEqual(types[0], 'pharmacy')


class HairKindTest(DecideBase):
    """KAN-475 — the name settles barber vs hairdresser; both only when it says both."""

    def test_a_cabeleireiro_filed_under_barber_is_a_hairdresser_only(self):
        _, types, _, reason = self.decide('Taveira Cabeleireiros', 'barber')
        self.assertIn('hairdresser', types)
        self.assertNotIn('barber', types)
        self.assertEqual(reason, 'name decides hair: hairdresser')

    def test_a_barbearia_filed_under_hairdresser_is_a_barber_only(self):
        _, types, _, _ = self.decide('Barbearia Ritz', 'hairdresser')
        self.assertEqual(types[0], 'barber')
        self.assertNotIn('hairdresser', types)

    def test_a_name_that_says_both_keeps_both(self):
        _, types, _, _ = self.decide('Cabeleireiro barbeiro renascer de novo', 'hair_salon')
        self.assertIn('barber', types)
        self.assertIn('hairdresser', types)

    def test_a_mens_cabeleireiro_is_a_barbershop(self):
        _, types, _, _ = self.decide('Gusbarber Cabeleireiro de Homens Barbear', 'barber')
        self.assertEqual([t for t in types if t in ('barber', 'hairdresser')], ['barber'])

    def test_a_unisex_cabeleireiro_stays_a_hairdresser(self):
        _, types, _, _ = self.decide('Cabeleireiro Unissexo Homens e Senhoras', 'hair_salon')
        self.assertEqual([t for t in types if t in ('barber', 'hairdresser')], ['hairdresser'])

    def test_a_silent_name_leaves_the_category(self):
        _, types, _, _ = self.decide('Studio 21', 'barber')
        self.assertEqual(types[0], 'barber')
        self.assertNotIn('hairdresser', types)

    def test_a_unissex_cabeleireiro_for_men_stays_a_hairdresser(self):
        _, types, _, _ = self.decide('Cabeleireiro Unissex Homens', 'hair_salon')
        self.assertEqual([t for t in types if t in ('barber', 'hairdresser')], ['hairdresser'])

    def test_the_replacement_takes_the_contradicted_kinds_place(self):
        # The name only settles the hair kind; whatever ranked first stays first.
        mapping = {**self.mapping, 'tattoo_and_hair': {'poi_type': 'tattoo', 'also_types': ['hairdresser']}}
        _, types, _, _ = self.promote.decide(
            _row('Barbearia Tinta', 'tattoo_and_hair'), mapping, self.reachable, self.brands)
        self.assertEqual(list(types), ['tattoo', 'barber'])


class LocksmithTest(DecideBase):
    """KAN-476 — keys and locks have a type; the counter chains carry both."""

    def test_a_keys_and_locks_shop_in_generic_shopping_is_a_locksmith(self):
        status, types, _, _ = self.decide('Casa das Fechaduras de Mem Martins', 'shopping')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types, ('locksmith',))

    def test_a_counter_chain_is_both_shoe_repair_and_locksmith(self):
        _, types, _, _ = self.decide('Mister Minit', 'shoe_repair')
        self.assertEqual(types, ('shoe_repair', 'locksmith'))

    def test_the_chain_replaces_a_wrong_category(self):
        # Overture's own categories for real branches in production.
        for name, category, expected in (
                ('Chaviarte Caldas da Rainha', 'grocery_store', ('locksmith',)),
                ('Botaminuto Lagoa- Serviços rápidos de conveniência', 'convenience_store',
                 ('shoe_repair', 'locksmith')),
                ('Bota Minuto, Atrium Saldanha', 'shoe_store', ('shoe_repair', 'locksmith')),
                ('Mister Minit', 'hardware_store', ('shoe_repair', 'locksmith'))):
            with self.subTest(name=name):
                status, types, attributes, _ = self.decide(name, category)
                self.assertEqual(status, 'promoted')
                self.assertEqual(types, expected)
                self.assertNotIn('store_kind', [d for d, _ in attributes])

    def test_a_hardware_store_that_cuts_keys_keeps_its_category_first(self):
        _, types, _, _ = self.decide('Locksmith Pro', 'hardware_store')
        self.assertEqual(types[0], 'store')
        self.assertIn('locksmith', types)

    def test_the_overture_category_maps_to_locksmith(self):
        _, types, _, _ = self.decide('Serviço 24h', 'key_and_locksmith')
        self.assertEqual(types, ('locksmith',))

    def test_the_town_the_surname_and_the_singular_are_not_locksmiths(self):
        for name, category in (('Chaves Termas e Spa', 'hot_springs'),
                               ('Café Fechadura', 'coffee_shop'),
                               ('Deomilio Francisco Chaveiro', 'shopping'),
                               ('Chaves e Casanova', 'pharmacy')):
            with self.subTest(name=name):
                _, types, _, _ = self.decide(name, category)
                self.assertNotIn('locksmith', types)


class VanDeskTest(DecideBase):
    """KAN-478 — a store's van-hire desk is not a car rental, and not served."""

    def test_a_desk_named_after_its_host_store_is_rejected(self):
        for name in ('Braga - Leroy Merlin', 'Loures - IKEA', 'Setubal, AKI',
                     'Vila Nova de Gaia - Bricot Depot Gaia', 'Barreiro - ALLMAT - Coina',
                     'Guimaraes - Intermarche de Urgeses'):
            with self.subTest(name=name):
                status, types, _, reason = self.decide(name, 'car_rental_agency')
                self.assertEqual(status, 'rejected')
                self.assertEqual(reason, 'van desk inside a store; the store is held on its own')

    def test_a_real_rental_business_keeps_its_type(self):
        for name in ('AKI Rent a Car', 'Europcar Lisboa', 'Oporto - Rua de Santa Catarina 899'):
            with self.subTest(name=name):
                status, types, _, _ = self.decide(name, 'car_rental_agency')
                self.assertEqual(status, 'promoted')
                self.assertEqual(types[0], 'car_rental')

    def test_the_store_itself_is_untouched(self):
        status, types, _, _ = self.decide('Leroy Merlin Braga', 'hardware_store')
        self.assertEqual(status, 'promoted')
        self.assertEqual(types[0], 'store')


class RetiredBrandTest(unittest.TestCase):
    """KAN-479 — a retired name carries its successor's brand, within its own type."""

    def test_jumbo_is_auchan_and_aki_is_leroy_merlin(self):
        from classify_and_load import find_brand, load_brand_dictionary
        brands = load_brand_dictionary('PT')
        self.assertEqual(find_brand('Jumbo Sintra', ['supermarket'], brands), 'Auchan')
        self.assertEqual(find_brand('Jumbo Vila Real', ['gas'], brands), 'Auchan')
        self.assertEqual(find_brand('Aki, Cascais', ['store'], brands), 'Leroy Merlin')
        self.assertIsNone(find_brand('Jumbo Cascais', ['bar'], brands))
        self.assertEqual(find_brand('Minipreço Carvoeiro', ['supermarket'], brands), 'Auchan')
        self.assertEqual(find_brand("McDonald's CC Jumbo M", ['restaurant'], brands), "McDonald's")

    def test_rebrands_live_in_the_import_not_in_the_app_dictionary(self):
        import json, os
        import classify_and_load as c
        app = json.load(open(os.path.join(c.REPO_ROOT, 'src', 'constants', 'brandDictionary.json')))
        auchan = next(b for b in app['supermarket'] if b['name'] == 'Auchan')
        self.assertNotIn('Jumbo', auchan['aliases'])
        merged = c.with_rebrands(app, 'PT')
        self.assertIn('Minipreço', next(b for b in merged['supermarket'] if b['name'] == 'Auchan')['aliases'])
        self.assertNotIn('Minipreço', auchan['aliases'])  # the app's copy is untouched

    def test_a_rename_is_local(self):
        """KAN-553: Jumbo is still Jumbo in the Netherlands."""
        from classify_and_load import find_brand, load_brand_dictionary
        for country in (None, 'NL', 'ES'):
            brands = load_brand_dictionary(country)
            self.assertIsNone(find_brand('Jumbo Utrecht', ['supermarket'], brands))
            self.assertIsNone(find_brand('MediaMarkt Sevilla', ['store'], brands))
            self.assertIsNone(find_brand('Barclays', ['bank'], brands))
        portugal = load_brand_dictionary('PT')
        for name, poi_type, brand in (('Cepsa Alverca', 'gas', 'Moeve'), ('BES Sintra', 'bank', 'Novo Banco'),
                                      ('TMN', 'store', 'MEO'), ('Feira Nova', 'supermarket', 'Pingo Doce')):
            self.assertEqual(find_brand(name, [poi_type], portugal), brand)

    def test_a_row_is_branded_by_its_own_country(self):
        import promote_overture_candidates as promote
        for country, brand in (('PT', "'Moeve'"), ('NL', 'NULL')):
            values = promote.poi_values(_row('Cepsa Faro', 'gas_station', country_code=country), 'gas',
                                        promote.load_brand_dictionary(), '2026-12-29')
            self.assertIn(f"'gas',{brand},", values)


class BrandTypeSetTest(DecideBase):
    """KAN-480 — a chain carries one type set, and store kinds, in every branch."""

    def test_nespresso_is_a_coffee_supplies_store_whatever_the_category(self):
        for category in ('coffee_shop', 'cafe', 'shopping', 'restaurant'):
            with self.subTest(category=category):
                status, types, attributes, _ = self.decide('Nespresso', category)
                self.assertEqual(status, 'promoted')
                self.assertEqual(types, ('store',))
                self.assertEqual([v for d, v in attributes if d == 'store_kind'], ['coffee_supplies'])

    def test_a_multi_type_brand_gets_both_types_everywhere(self):
        _, types, _, _ = self.decide('Padaria do Bairro', 'bakery')
        self.assertEqual(types, ('bakery', 'cafe'))

    def test_phone_repair_on_every_branch_that_repairs_and_none_that_do_not(self):
        _, types, attributes, _ = self.decide('Worten Colombo', 'electronics')
        self.assertEqual(types, ('store', 'phone_repair'))
        self.assertEqual(sorted(v for d, v in attributes if d == 'store_kind'), ['electronics', 'phone'])
        _, types, _, _ = self.decide('MEO', 'mobile_phone_store')
        self.assertEqual(types, ('store',))

    def test_a_pickup_point_is_post_not_its_host(self):
        _, types, _, _ = self.decide('Ponto CTT', 'cafe')
        self.assertEqual(types, ('post',))

    def test_a_bank_counter_stays_where_the_source_says_so_and_is_never_added(self):
        sets = self.promote.load_brand_type_sets(brand_dictionary=self.brands)
        new = self.promote.apply_brand_type_set('Loja CTT', 'loja ctt', ['bank'], [], self.reachable, self.brands, sets)
        self.assertEqual(new[0], ['post', 'bank'])
        new = self.promote.apply_brand_type_set('Loja CTT', 'loja ctt', ['store'], [('store_kind', 'any')], self.reachable, self.brands, sets)
        self.assertEqual(new[0], ['post'])

    def test_acp_is_motoring_services_and_keeps_its_insurance(self):
        # KAN-502. Every ACP branch: motoring first, then the insurance it sells.
        sets = self.promote.load_brand_type_sets(brand_dictionary=self.brands)
        new = self.promote.apply_brand_type_set(
            'ACP', 'acp', ['store'],
            [('store_kind', 'auto_parts_and_supply'), ('financial_service_kind', 'insurance')],
            self.reachable, self.brands, sets)
        self.assertEqual(new, (['motoring_services', 'financial_service'], [('financial_service_kind', 'insurance')]))
        # A barber that shares the letters is not a branch.
        self.assertIsNone(self.promote.apply_brand_type_set(
            'Acp Barbearia', 'acp barbearia', ['barber'], [], self.reachable, self.brands, sets))

    def test_a_brand_must_lead_the_name(self):
        # The table does not turn a café into a Worten store. (The KAN-411
        # name keyword still adds phone_repair; that rule is not this one.)
        _, types, attributes, _ = self.decide('Café Worten', 'coffee_shop')
        self.assertEqual(types[0], 'cafe')
        self.assertNotIn('store', types)

    def test_every_type_and_kind_in_the_table_is_real(self):
        import json
        table = json.load(open(self.promote.BRAND_TYPE_SETS_PATH))
        store_kinds = set(json.load(open(os.path.join(self.promote.CLOUDFLARE_DIR, 'src', 'storeSubtypeCategories.json'))))
        for section in ('brand', 'name'):
            for key, entry in table[section].items():
                with self.subTest(key=key):
                    self.assertTrue(all(t in self.reachable for t in entry['types']))
                    self.assertTrue(set(entry.get('store_kinds', ())) <= store_kinds)
                    self.assertEqual(bool(entry.get('store_kinds')), 'store' in entry['types'])


class PetSittingTest(DecideBase):
    """KAN-510 - a name that says daycare or pet hotel is somewhere to leave a pet."""

    def test_a_pet_hotel_is_promoted_whatever_generic_category_it_has(self):
        for name, category in (('Merrylegs PET HOTEL', 'pet_services'),
                               ('Dog Zone - Creche Canina', 'pet_boarding'),
                               ('Hotel para cães e gatos da Quinta Andorinha', 'pet_services')):
            with self.subTest(name=name):
                status, types, _, _ = self.decide(name, category)
                self.assertEqual((status, types), ('promoted', ('pet_sitting',)))

    def test_a_vet_with_a_creche_stays_a_vet_first(self):
        _, types, _, _ = self.decide('Ativa Pet - Creche Canina', 'veterinarian')
        self.assertEqual(types, ('veterinary_care', 'pet_sitting'))

    def test_dogs_care_needs_a_hotel_or_daycare(self):
        _, types, _, _ = self.decide("Dog's care Hotel", 'pet_services')
        self.assertEqual(types, ('pet_sitting',))
        _, types, _, _ = self.decide("Dog's Care", 'pet_services')
        self.assertNotIn('pet_sitting', types)

    def test_the_category_alone_types_nothing(self):
        # Overture's own rows under these categories.
        for name, category in (('Balcao Santander', 'pet_boarding'),
                               ('Mercure Lisboa Hotel', 'pet_boarding'),
                               ('Canil Municipal da Madalena', 'pet_boarding'),
                               ('Pet Sitting Leiria - Casa da Joana', 'pet_sitting'),
                               ('DoggyRade', 'pet_services')):
            with self.subTest(name=name):
                _, types, _, _ = self.decide(name, category)
                self.assertNotIn('pet_sitting', types)


class EstateAgencyTest(DecideBase):
    """KAN-511 - an agency office, read from its name."""

    def test_an_office_replaces_whatever_category_it_was_guessed_as(self):
        for name, category in (('Remax', 'convenience_store'),
                               ('Century21 Munduskasa', 'parking'),
                               ('ERA Expo Sul', 'mediator'),
                               ('Imobiliária Passarinho', 'appraisal_services'),
                               ('Tabamanos Imobiliária', 'tobacco_shop')):
            with self.subTest(name=name):
                status, types, attributes, _ = self.decide(name, category)
                self.assertEqual((status, types, tuple(attributes)),
                                 ('promoted', ('real_estate_agency',), ()))

    def test_a_seller_is_not_served_whatever_the_source_guessed(self):
        for name, category in (('Arlete Fraga Remax Praia', 'beach'),
                               ('Sónia Marreiros - Consultora Imobiliária RE/MAX', 'bakery'),
                               ('Pedro Espada Consultor Imobiliário RE/MAX SIGA', 'grocery_store'),
                               ('Claudia Faria - Licensed Real Estate Agent', 'music_venue'),
                               ('Consultor Imobiliário KW', 'restaurant')):
            with self.subTest(name=name):
                status, types, _, _ = self.decide(name, category)
                self.assertEqual((status, types), ('rejected', ()))

    def test_the_seller_rule_leaves_other_places_alone(self):
        for name, category in (('Iremax', 'mobile_phone_store'),
                               ('Violets Decorações Imobiliárias', 'home_goods_store'),
                               ('ESAI - Escola Superior de Actividades Imobiliárias', 'college_university'),
                               ('Ana Fachada - Consultora de Beleza Mary Kay', 'beauty_salon'),
                               ('Remax Golden Line', 'appraisal_services'),
                               ('Agência RE/MAX Centro', 'appraisal_services')):
            with self.subTest(name=name):
                status, _, _, _ = self.decide(name, category)
                self.assertNotEqual(status, 'rejected')

    def test_an_agency_or_shop_named_before_the_chain_is_an_office(self):
        for name in ('Agência RE/MAX Centro', 'Loja Century 21 Porto', 'Agência ERA Cascais'):
            with self.subTest(name=name):
                status, types, _, _ = self.decide(name, 'appraisal_services')
                self.assertEqual((status, types), ('promoted', ('real_estate_agency',)))
        _, types, _, _ = self.decide('Loja Era Uma Vez', 'childrens_clothing_store')
        self.assertNotIn('real_estate_agency', types)

    def test_people_and_look_alike_firms_are_not_offices(self):
        for name, category in (('Sara Leite Remax ExpoGroup Moita', 'appraisal_services'),
                               ('Helena Silva, Consultora Imobiliária', 'appraisal_services'),
                               ('Quadrar - Construção e Promoção Imobiliária', 'construction_services'),
                               ('UCI - União de Créditos Imobiliários', 'financial_service'),
                               ('Ana Santos Real Estate', 'appraisal_services'),
                               ('ERA Arqueologia', 'shopping'),
                               ('Era uma vez um sonho', 'arts_and_crafts'),
                               ('ERA UMA VEZ', 'childrens_clothing_store')):
            with self.subTest(name=name):
                _, types, _, _ = self.decide(name, category)
                self.assertNotIn('real_estate_agency', types)


class HairTypesFromNameTest(unittest.TestCase):
    def setUp(self):
        import promote_overture_candidates as promote
        self.hair = promote.hair_types_from_name

    def test_edge_cases(self):
        cases = {
            'barbearia do ze': {'barber'},
            'barber shop lisboa': {'barber'},
            'gusbarber': set(),              # not a word on its own
            'cabeleireira rita': {'hairdresser'},
            'hair studio 21': {'hairdresser'},
            'cabeleireiro de homens': {'barber'},
            'cabeleireiro masculino': {'barber'},
            'cabeleireiro barbeiro': {'barber', 'hairdresser'},
            'cabeleireiro unissexo homens': {'hairdresser'},
            'cabeleireiro unissex homens': {'hairdresser'},
            'cabeleireiro de homem casablanca': {'barber'},  # singular homem
            '19 men s hair studio': {'barber'},
            'cabeleireiro women': {'hairdresser'},
            'women s hair studio men': {'hairdresser'},
            'estetica e unhas': set(),
            '': set(),
        }
        for name, expected in cases.items():
            with self.subTest(name=name):
                self.assertEqual(set(self.hair(name)), expected)


class ViewpointTest(DecideBase):
    """KAN-431 — a miradouro is recovered by name, but only on an outdoor host."""

    def test_a_landmark_named_miradouro_gains_viewpoint(self):
        _, types, _, _ = self.decide(
            'Miradouro da Senhora do Monte', 'landmark_and_historical_building')
        self.assertEqual(types[0], 'historical_landmark')
        self.assertIn('viewpoint', types)

    def test_a_cafe_named_miradouro_does_not(self):
        # The kiosk AT the viewpoint is not the viewpoint. Someone looking
        # for a view must not be sent to a coffee counter.
        _, types, _, _ = self.decide('Quiosque do Miradouro', 'coffee_shop')
        self.assertEqual(types[0], 'cafe')
        self.assertNotIn('viewpoint', types)

    def test_a_bar_named_miradouro_does_not(self):
        _, types, _, _ = self.decide('Bar Miradouro', 'bar')
        self.assertNotIn('viewpoint', types)


class BackfillTest(unittest.TestCase):
    def test_backfill_query_requires_an_explicit_pilot_cutoff(self):
        import backfill_overture_classification as backfill
        original = backfill.run_d1_query
        captured = []
        backfill.run_d1_query = captured.append
        try:
            backfill.rows_for_backfill('2026-09-04T00:00:00Z')
        finally:
            backfill.run_d1_query = original
        self.assertIn("WHERE p.imported_at < '2026-09-04T00:00:00Z'", captured[0])

    def test_generic_overture_atms_are_suppressed_without_deleting_the_row(self):
        import backfill_overture_classification as backfill
        import analyse_poi_candidates as analyse

        original_pairs = analyse._type_relation_pairs
        analyse._type_relation_pairs = lambda: []
        try:
            sql = ''.join(backfill.statements([{
                'overture_id': 'gers-atm', 'name': 'ATM Multibanco', 'category': 'atms',
                'primary_poi_type': 'atm', 'types': 'atm', 'max_rank': 0, 'attributes': None,
            }]))
        finally:
            analyse._type_relation_pairs = original_pairs
        self.assertIn("INSERT INTO poi_source_correction", sql)
        self.assertIn("'overture','gers-atm',0", sql)
        self.assertNotIn('DELETE FROM overture_poi;', sql)

    def test_store_with_an_existing_kind_is_not_replaced(self):
        import backfill_overture_classification as backfill
        import analyse_poi_candidates as analyse
        original_pairs = analyse._type_relation_pairs
        analyse._type_relation_pairs = lambda: []
        try:
            sql = ''.join(backfill.statements([{
                'overture_id': 'gers-store', 'name': 'Pizzaria Angelus', 'category': 'generic_store',
                'primary_poi_type': 'store', 'types': 'store', 'max_rank': 0,
                'attributes': 'store_kind:hardware',
            }]))
        finally:
            analyse._type_relation_pairs = original_pairs
        self.assertNotIn('DELETE FROM overture_poi_type', sql)


class ChainPlaceNameTest(DecideBase):
    """KAN-553: a Wash.ME laundry is named just that, on rows no correction
    has ever seen."""

    def value(self, name, poi_type='laundry', country='ES'):
        row = _row(name, 'laundry_services', overture_id='gers-new', country_code=country,
                   name_local=name, names_json='{"es": "x"}')
        return self.promote.poi_values(row, poi_type, self.brands, '2026-12-29')

    def test_the_host_site_is_taken_off_a_new_branch(self):
        value = self.value('Wash.ME - Lidl')
        self.assertIn("('gers-new','Wash.ME',NULL,NULL,NULL,'ES','wash me',", value)
        self.assertIn(",'laundry','Wash.ME',", value)

    def test_the_bare_spelling_takes_the_chain_name(self):
        self.assertIn("('gers-new','Wash.ME',", self.value('Wash Me'))

    def test_another_laundry_that_says_wash_me_keeps_its_name(self):
        self.assertIn("('gers-new','Wash Me Laundrette',", self.value('Wash Me Laundrette'))

    def test_in_portugal_every_spelling_is_the_chain(self):
        for name in ('Lavandaria Wash Me Almada', 'Lavandaria Wash ME', 'WashMe - Lidl', 'Wash-Me Prio'):
            self.assertIn("('gers-new','Wash.ME',", self.value(name, country='PT'), name)

    def test_only_laundries_are_renamed(self):
        self.assertIn("('gers-new','Wash.me Detailing',", self.value('Wash.me Detailing', 'car_wash'))


if __name__ == '__main__':
    unittest.main()
