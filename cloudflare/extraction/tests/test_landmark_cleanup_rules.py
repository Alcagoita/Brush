"""KAN-571. The reviewed landmark rules: aliases, misplaced pins, non-landmark patterns, and the 'reviewed' emit."""
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import landmark_cleanup_job as job  # noqa: E402
import landmark_cleanup_rules as rules  # noqa: E402
from test_landmark_cleanup_job import FakeD1, FakeR2, FakeWorker  # noqa: E402

RULES = {
    'approved': {'alias': True, 'misplaced': True, 'event': False, 'commerce': True, 'promo': True, 'foreign': True},
    'anchors': [{'id': 'torre', 'keeper': 'keep', 'radius_m': 150, 'names': ['Tour de Belém', 'Belém Tower', 'Torre de Belém']}],
    'non_landmark': [
        {'id': 'exd13', 'cat': 'event', 'why': 'a 2013 exhibition', 'regex': "\\bexd['’]?\\s?13\\b"},
        {'id': 'rental', 'cat': 'commerce', 'why': 'a rental business', 'regex': '\\brental\\b'},
        {'id': 'foreign-script', 'cat': 'foreign', 'why': 'letters Portuguese does not use', 'case_sensitive': True,
         'regex': '[\\u0110\\u1ea0-\\u1ef9ığşİĞŞ]'},
    ],
}


def load(data):
    path = os.path.join(tempfile.mkdtemp(), 'rules.json')
    json.dump(data, open(path, 'w', encoding='utf-8'))
    return rules.load_rules(path)


R = load(RULES)


def row(rid, name, lat, lng, type_='historical_landmark', **extra):
    return {'id': rid, 'name': name, 'lat': lat, 'lng': lng, 'type': type_, 'source': 'overture', **extra}


KEEP = row('keep', 'Torre de Belém', 38.69155, -9.21600)


class AnchorTest(unittest.TestCase):
    def decide(self, rows):
        return rules.anchor_decisions(rows, rules.keeper_index([KEEP] + rows, R), R)

    def test_another_language_beside_the_keeper_is_an_alias(self):
        [(r, cat, why, keep)] = self.decide([row('a', 'Tour de Belém', 38.69160, -9.21610)])
        self.assertEqual((r['id'], cat, keep), ('a', 'alias', 'keep'))
        self.assertIn('same landmark', why)

    def test_the_same_names_far_away_are_misplaced(self):
        [(_, cat, why, _)] = self.decide([row('b', 'Belém Tower', 38.7101, -9.1265)])
        self.assertEqual(cat, 'misplaced')
        self.assertIn('km from it', why)

    def test_the_keeper_itself_and_other_names_are_never_touched(self):
        rows = [row('c', 'Torre de Belém', 38.69155, -9.21600), row('d', 'Largo da Torre de Belém', 38.7, -9.1),
                row('keep', 'Torre de Belém', 38.69155, -9.21600)]
        self.assertEqual([x for x in self.decide(rows) if x[0]['id'] in ('keep', 'd')], [])

    def test_no_keeper_in_the_data_removes_nothing(self):
        self.assertEqual(rules.anchor_decisions([row('e', 'Belém Tower', 38.7, -9.1)], rules.keeper_index([], R), R), [])

    def test_the_name_is_compared_folded(self):
        self.assertTrue(self.decide([row('f', 'BELEM  TOWER', 38.7, -9.1)]))


class NonLandmarkTest(unittest.TestCase):
    def test_reviewed_patterns_match_with_their_category(self):
        self.assertEqual(rules.non_landmark(row('a', "EXD'13 Headquarters", 0, 0), R)[:3:2], ('event', 'exd13'))
        self.assertEqual(rules.non_landmark(row('b', 'Gay Short Rental Lisbon', 0, 0), R)[0], 'commerce')
        self.assertEqual(rules.non_landmark(row('c', 'Kerem Aktürkoğlu Bankı', 0, 0), R)[0], 'foreign')

    def test_a_plain_portuguese_name_is_never_matched(self):
        for name in ('Tour de Belém', 'Igreja de São Roque', 'Fajã do Ouvidor', 'Estátua de Dom José I', 'Luís de Camões'):
            self.assertIsNone(rules.non_landmark(row('x', name, 0, 0), R), name)

    def test_only_landmark_and_viewpoint_rows_are_judged(self):
        self.assertIsNone(rules.non_landmark(row('y', 'Bike Rental', 0, 0, type_='bike_rental'), R))
        self.assertTrue(rules.non_landmark(row('z', 'Bike Rental', 0, 0, type_='viewpoint'), R))

    def test_only_approved_categories_pass(self):
        self.assertTrue(rules.approved('alias', R))
        self.assertFalse(rules.approved('event', R))
        self.assertFalse(rules.approved(None, R))

    def test_the_shipped_file_approves_the_six_reviewed_groups_and_not_the_old_rule(self):
        shipped = rules.load_rules()
        self.assertTrue(shipped['anchors'] and shipped['patterns'])
        self.assertEqual(shipped['approved'], {'alias', 'misplaced', 'event', 'commerce', 'promo', 'foreign',
                                               'housing', 'parish', 'business', 'civic', 'second-type',
                                               'neighbourhood', 'private-house', 'shop-club', 'odd-name', 'place-name'})  # owner, 2026-12-06 and 12-07


class DecideTest(unittest.TestCase):
    def setUp(self):
        self.terms = job.li.load_terms()
        self._rules = (rules.RULES, job.k571.RULES)

    def decide(self, rows):
        keepers = rules.keeper_index([KEEP] + rows, R)
        original = rules.RULES
        rules.RULES = R
        try:
            return job.decide_area_kan571(rows, self.terms, keepers)
        finally:
            rules.RULES = original

    def test_each_row_is_judged_once_with_its_category(self):
        rows = [row('a', 'Tour de Belém', 38.69160, -9.21610), row('b', "EXD'13 NEOASTERISMS", 38.7, -9.14),
                row('c', 'Rua das Canastras', 38.7110, -9.1310)]
        remove, held = self.decide(rows)
        by_id = {r['id']: cat for r, _, _, cat in remove}
        self.assertEqual(by_id['a'], 'alias')
        self.assertEqual(by_id['b'], 'event')
        self.assertEqual(by_id['c'], 'kan461-safe')       # the KAN-461 rule still speaks first
        self.assertEqual(len(remove), 3)
        self.assertIsNotNone(held)                        # 3 of 3 is over the hold share

    def test_a_contributors_row_is_never_removed(self):
        remove, _ = self.decide([row('m', 'Belém Tower', 38.7, -9.1, curated_source='manual'),
                                 *[row(f'ok{i}', f'Igreja de Santa Maria {i}', 38.7 + i * .01, -9.1) for i in range(9)]])
        self.assertEqual(remove, [])


class SoftEmitTest(unittest.TestCase):
    def setUp(self):
        self.d1, self.tmp = FakeD1(), tempfile.mkdtemp()
        for column in ('removed_at TEXT', 'removed_by TEXT', 'removal_reason TEXT'):
            self.d1.db.execute(f'ALTER TABLE curated_poi ADD COLUMN {column}')
        self.d1.db.executescript("""
          INSERT INTO overture_poi VALUES ('o1', 'Belém Tower', 38.7, -9.1, 'historical_landmark', NULL);
          INSERT INTO overture_poi_type VALUES ('o1', 'historical_landmark');
          INSERT INTO curated_poi (poi_id, source, name, lat, lng, primary_poi_type, status, origin_source, origin_id)
            VALUES ('fsq:1', 'community', 'EXD''13 Lounging Space', 38.7, -9.1, 'historical_landmark', 'active', 'foursquare_os_places', '1');
          INSERT INTO curated_poi (poi_id, source, name, lat, lng, primary_poi_type, status)
            VALUES ('man:1', 'manual', 'Mine', 38.7, -9.1, 'historical_landmark', 'active');""")
        self.r2 = FakeR2()
        decisions = {'area': 'relation/1', 'name': 'Lisboa', 'held': None, 'rows': 40, 'remove': [
            {'id': 'o1', 'source': 'overture', 'name': 'Belém Tower', 'why': 'named for x', 'keeper': 'k', 'cat': 'misplaced'},
            {'id': 'fsq:1', 'source': 'curated', 'name': "EXD'13", 'why': 'a 2013 exhibition', 'keeper': None, 'cat': 'event'},
            {'id': 'man:1', 'source': 'curated', 'name': 'Mine', 'why': 'w', 'keeper': None, 'cat': 'misplaced'}]}
        self.r2.upload_bytes(json.dumps(decisions), 'reviews/kan-461/landmark-cleanup/dry/areas/relation/1.json')
        self.scope = {'areaKey': 'relation/1', 'name': 'Lisboa', 'seq': 1, 'minLat': 0, 'maxLat': 90, 'minLng': -90, 'maxLng': 0}
        self.original = rules.RULES

    def tearDown(self):
        rules.RULES = self.original

    def emit(self, approved):
        rules.RULES = {**R, 'approved': set(approved)}
        worker = FakeWorker([self.scope], mode='emit', source='dry', emit_filter='reviewed')
        job.run_batch('e', self.d1, self.r2, worker, self.tmp)
        return worker.results['relation/1']

    def test_only_approved_categories_are_hidden_and_nothing_is_deleted(self):
        result = self.emit({'misplaced'})
        self.assertEqual(result['removed'], 1)
        self.assertEqual(self.d1.select("SELECT visible FROM poi_source_correction WHERE source_id = 'o1'")[0]['visible'], 0)
        self.assertEqual(self.d1.select("SELECT COUNT(*) n FROM overture_poi")[0]['n'], 1)     # still there
        self.assertEqual(self.d1.select("SELECT status FROM curated_poi WHERE poi_id = 'fsq:1'")[0]['status'], 'active')  # event not approved

    def test_a_curated_row_is_marked_removed_with_its_audit_and_its_origin_rejected(self):
        self.emit({'event'})
        row_ = self.d1.select("SELECT status, removed_by, removal_reason FROM curated_poi WHERE poi_id = 'fsq:1'")[0]
        self.assertEqual((row_['status'], row_['removed_by']), ('removed', 'kan-571'))
        self.assertIn('KAN-571', row_['removal_reason'])
        self.assertEqual(self.d1.select("SELECT visible FROM poi_source_correction WHERE source_id = '1'")[0]['visible'], 0)
        self.assertEqual(self.d1.select("SELECT COUNT(*) n FROM curated_poi")[0]['n'], 2)      # nothing deleted

    def test_a_contributors_row_survives_even_when_its_category_is_approved(self):
        self.emit({'misplaced', 'event'})
        self.assertEqual(self.d1.select("SELECT status FROM curated_poi WHERE poi_id = 'man:1'")[0]['status'], 'active')

    def test_nothing_approved_changes_nothing_and_a_rerun_is_a_no_op(self):
        self.assertEqual(self.emit(set())['removed'], 0)
        self.emit({'misplaced', 'event'})
        self.assertEqual(self.emit({'misplaced', 'event'})['removed'], 0)


SHIPPED = rules.load_rules()


class KAN572PatternTest(unittest.TestCase):
    def cat(self, name):
        hit = rules.non_landmark(row('x', name, 38.7, -9.1), SHIPPED)
        return hit[0] if hit else None

    def test_the_four_reviewed_groups_hide_what_the_owner_saw(self):
        for name, cat in [('Condomínio Villa Amélia', 'housing'), ('Ideal Condomínios', 'housing'),
                          ('Residencial Leitão', 'housing'), ('Residência Universitária de Gandra', 'housing'),
                          ('Freguesia de Marvila', 'parish'), ('União das Freguesias de Almada, Cova da Piedade', 'parish'),
                          ('Master Póvoa, Lda', 'business'), ('Clay-Arqueologia Unipessoal', 'business'),
                          ('Dgarv Condomínios Limitada', 'housing'),
                          ('Junta de Freguesia do Bonfim', 'civic'), ('Tribunal do Trabalho de Viseu', 'civic'),
                          ('Embaixada da República Federal da Alemanha', 'civic'), ('Posto de Correio CTT', 'civic')]:
            self.assertEqual(self.cat(name), cat, name)

    def test_real_places_with_the_same_words_stay(self):
        for name in ['Embaixada dos Vinhos', 'Antigos Paços do Concelho', 'Paços do Concelho no Porto',
                     'Regaleira Palace and Gardens', 'Residência de Eça de Queirós', 'Aldeia Histórica do Piodão',
                     'Palace Hotel do Bussaco', 'Casa Grande de Sá', 'Esquadrão Presidencial/GNR/Palácio Nacional de Belém',
                     'Praia das Maçãs - Sintra, Portugal']:
            self.assertIsNone(self.cat(name), name)

    def test_only_landmark_and_viewpoint_rows_are_judged(self):
        self.assertIsNone(rules.non_landmark(row('x', 'Condomínio Sereno', 38.7, -9.1, type_='church'), SHIPPED))


class KAN572NamesTest(unittest.TestCase):
    def cat(self, name, **extra):
        hit = rules.non_landmark(row('x', name, 38.7, -9.1, **extra), SHIPPED)
        return hit[0] if hit else None

    def test_the_reviewed_names_hide_with_their_category(self):
        for name, cat in [('Bairro da Covina', 'neighbourhood'), ('Alameda Santo André', 'neighbourhood'),
                          ('Moradia Alves Soares', 'private-house'), ('Marilu Cabeleireiro', 'shop-club'),
                          ('Casa do Futebol Clube do Porto', 'shop-club'), ('GIL', 'odd-name'), ('Sr. Vinho', 'odd-name'),
                          ('Coimbra', 'place-name'), ('coimbra', 'place-name'), ('Queluz', 'place-name')]:
            self.assertEqual(self.cat(name), cat, name)

    def test_names_the_owner_held_or_left_out_stay(self):
        for name in ['Bairro Alto', 'Bairro da Lapa', 'Alameda - Fonte Luminosa', 'Monsaraz', 'Sortelha', 'Cruzeiro', 'Vale do Côa',
                     'Santo André', 'Palace Hotel do Bussaco', 'Antigo Clube Inglês', 'Doutor António Granja', 'Cabo da Roca']:
            self.assertIsNone(self.cat(name), name)

    def test_a_name_matches_whole_not_a_part(self):
        self.assertIsNone(self.cat('Castelo de Coimbra'))
        self.assertIsNone(self.cat('Quinta de Queluz'))

    def test_only_landmark_and_viewpoint_rows_are_judged(self):
        self.assertIsNone(self.cat('Coimbra', type_='church'))
        self.assertEqual(self.cat('Coimbra', type_='viewpoint'), 'place-name')

    def test_every_reviewed_category_is_approved_in_the_shipped_file(self):
        names = {b['cat'] for b in json.load(open(rules.RULES_PATH, encoding='utf-8'))['non_landmark_names']}
        self.assertTrue(names <= SHIPPED['approved'])


class KAN572SecondTypeTest(unittest.TestCase):
    def kind(self, name, **extra):
        return rules.second_type(row('x', name, 38.7, -9.1, **extra), SHIPPED)

    def test_a_name_led_by_a_type_word_gets_that_type(self):
        for name, kind in [('Igreja do Carmo', 'church'), ('Sé de Elvas', 'church'), ('Ermida de São João', 'church'),
                           ('Praça da Ribeira', 'plaza'), ('Largo da Sé - Lisboa', 'plaza'), ('Ponte Romana', 'bridge'),
                           ('Jardins de Birre', 'park'), ('Farol de Peniche', 'lighthouse'), ('Lagoa do Fogo', 'lake'),
                           ('Praia da Consolação', 'beach'), ('Miradouro do Bom Jesus.', 'viewpoint'),
                           ('Museu do Molde', 'museum'), ('Teatro Romano de Lisboa', 'theatre')]:
            self.assertEqual(self.kind(name), (kind, False), name)

    def test_a_town_or_another_kind_of_place_is_held_not_typed(self):
        for name in ['Ponte de Lima', 'Ponte De Peniche', 'Ponte da Barca', 'Lagoa de Albufeira',
                     'Parque Infantil do Sobralinho', 'Parque de merendas do Areeiro']:
            self.assertEqual(self.kind(name)[1], True, name)

    def test_a_held_name_holds_with_a_qualifier_but_not_as_a_part_of_another_word(self):
        for name in ['Ponte de Lima - Portugal', 'Ponte da Barca, Minho', 'Lagoa de Albufeira Norte']:
            self.assertEqual(self.kind(name), ('bridge' if name.startswith('Ponte') else 'lake', True), name)
        for name in ['Ponte de Limassol', 'Ponte Romana', 'Ponte Romana de Lima', 'Lagoa de Albufeiras']:
            self.assertEqual(self.kind(name)[1], False, name)

    def test_no_lead_word_or_not_a_landmark_row_gets_nothing(self):
        self.assertIsNone(self.kind('Parque Nacional da Peneda-Gerês'))
        self.assertIsNone(self.kind('Cruzeiro de São Jorge'))
        self.assertIsNone(self.kind('Igreja do Carmo', type_='viewpoint'))

    def test_a_removed_row_a_typed_row_and_a_contributors_row_are_left_alone(self):
        rows = [row('a', 'Igreja A', 38.7, -9.1), row('b', 'Igreja B', 38.7, -9.1, types=['historical_landmark', 'church']),
                row('c', 'Igreja C', 38.7, -9.1, curated_source='manual'), row('d', 'Igreja D', 38.7, -9.1),
                row('e', 'Ponte de Lima', 38.7, -9.1)]
        gone = [(rows[3], 'w', None, 'event')]
        original = rules.RULES
        rules.RULES = SHIPPED
        try:
            got = job.second_type_decisions(rows, gone)
        finally:
            rules.RULES = original
        self.assertEqual([(r['id'], kind, hold) for r, kind, hold in got], [('a', 'church', False), ('e', 'bridge', True)])


class KAN578HeritageTest(unittest.TestCase):
    """KAN-578: Historic landmarks are a second type, named by the first word of the name."""

    def kind(self, name, **extra):
        return rules.second_type(row('x', name, 38.7, -9.1, **extra), SHIPPED)

    def test_the_named_words_get_heritage_landmark(self):
        for name in ['Castelo de São Jorge', 'Forte de São Julião da Barra', 'Fortaleza de Sagres', 'Palácio Nacional de Queluz',
                     'Mosteiro da Batalha', 'Convento de Cristo', 'Muralha de Viseu', 'Muralhas de Évora', 'Aqueduto da Amoreira',
                     'Palacio de Estoi', 'CASTELO DE ÓBIDOS']:
            self.assertEqual(self.kind(name), ('heritage_landmark', False), name)

    def test_paco_torre_and_castro_are_not_judged_by_word(self):
        for name in ['Paço dos Duques', 'Torre de Belém', 'Torre Vasco da Gama', 'Castro Daire', 'Castro Marim', 'Castro de Santa Luzia']:
            self.assertIsNone(self.kind(name), name)

    def test_a_town_or_an_odd_name_is_held_not_typed(self):
        for name in ['Castelo Branco', 'Castelo Branco - Açores', 'Castelo de Paiva', 'Castelo de Vide', 'Castelo Novo', 'Castelo Rodrigo',
                     'Forte da Casa', 'Palácio da Justiça', 'Palácio da Justiça (Tribunal de Trabalho)', 'Mosteiró (Vila do Conde)', 'Aqueduto']:
            self.assertEqual(self.kind(name), ('heritage_landmark', True), name)

    def test_the_castle_of_a_town_is_not_the_town(self):
        for name in ['Castelo de Castelo Branco', 'Castelo de Castelo de Vide', 'Castelo de Paiva - ruínas']:
            self.assertEqual(self.kind(name)[1], name == 'Castelo de Paiva - ruínas', name)

    def test_a_held_exact_name_holds_only_as_a_whole(self):
        self.assertEqual(self.kind('Aqueduto da Amoreira'), ('heritage_landmark', False))
        self.assertEqual(self.kind('Forte de Santo António da Pedra da Galé'), ('heritage_landmark', False))
        self.assertEqual(self.kind('Palácio Fonte da Pipa'), ('heritage_landmark', False))
        self.assertEqual(self.kind('Forte de Santo'), ('heritage_landmark', True))
        self.assertEqual(self.kind('Palácio-Fonte'), ('heritage_landmark', True))

    def test_only_landmark_rows_are_typed_and_the_primary_type_is_never_swapped(self):
        self.assertIsNone(self.kind('Castelo de Leiria', type_='viewpoint'))
        self.assertIsNone(self.kind('Castelo Pizzaria', type_='restaurant'))

    def test_a_row_that_already_has_it_a_removed_row_and_a_contributors_row_get_nothing(self):
        rows = [row('a', 'Castelo A', 38.7, -9.1), row('b', 'Castelo B', 38.7, -9.1, types=['historical_landmark', 'heritage_landmark']),
                row('c', 'Castelo C', 38.7, -9.1, curated_source='manual'), row('d', 'Castelo D', 38.7, -9.1),
                row('e', 'Igreja E', 38.7, -9.1)]
        gone = [(rows[3], 'w', None, 'event')]
        original = rules.RULES
        rules.RULES = SHIPPED
        try:
            got = job.second_type_decisions(rows, gone)
        finally:
            rules.RULES = original
        self.assertEqual([(r['id'], kind, hold) for r, kind, hold in got], [('a', 'heritage_landmark', False), ('e', 'church', False)])

    def test_a_row_can_take_a_museum_too_but_this_rule_adds_only_its_own_kind(self):
        self.assertEqual(self.kind('Museu do Castelo'), ('museum', False))

    def test_the_id_cannot_be_mistaken_for_the_broad_type(self):
        kinds = set(SHIPPED['second']['lead'].values())
        self.assertIn('heritage_landmark', kinds)
        self.assertNotIn('historic_landmark', kinds)
        self.assertNotEqual('heritage_landmark', 'historical_landmark')


class KAN572EmitTest(unittest.TestCase):
    def setUp(self):
        self.d1, self.tmp = FakeD1(), tempfile.mkdtemp()
        self.d1.db.executescript("""
          DROP TABLE overture_poi_type; DROP TABLE curated_poi_attribute;
          CREATE TABLE overture_poi_type (overture_id TEXT NOT NULL, poi_type TEXT NOT NULL, rank INTEGER NOT NULL, PRIMARY KEY (overture_id, poi_type));
          CREATE TABLE curated_poi_attribute (poi_id TEXT NOT NULL, dimension TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (poi_id, dimension, value));
          INSERT INTO overture_poi VALUES ('o1', 'Igreja do Carmo', 38.7, -9.1, 'historical_landmark', NULL);
          INSERT INTO overture_poi_type VALUES ('o1', 'historical_landmark', 0);
          INSERT INTO curated_poi (poi_id, source, name, lat, lng, primary_poi_type, status)
            VALUES ('c1', 'community', 'Ponte Romana', 38.7, -9.1, 'historical_landmark', 'active');""")
        self.r2 = FakeR2()
        decisions = {'area': 'relation/1', 'name': 'Lisboa', 'held': None, 'rows': 40, 'remove': [], 'add_types': [
            {'id': 'o1', 'source': 'overture', 'name': 'Igreja do Carmo', 'type': 'church'},
            {'id': 'c1', 'source': 'curated', 'name': 'Ponte Romana', 'type': 'bridge'}]}
        self.r2.upload_bytes(json.dumps(decisions), 'reviews/kan-461/landmark-cleanup/dry/areas/relation/1.json')
        self.scope = {'areaKey': 'relation/1', 'name': 'Lisboa', 'seq': 1, 'minLat': 0, 'maxLat': 90, 'minLng': -90, 'maxLng': 0}
        self.original = rules.RULES

    def tearDown(self):
        rules.RULES = self.original

    def emit(self, approved):
        rules.RULES = {**R, 'approved': set(approved)}
        worker = FakeWorker([self.scope], mode='emit', source='dry', emit_filter='reviewed')
        job.run_batch('e', self.d1, self.r2, worker, self.tmp)

    def types(self):
        return (sorted(r['poi_type'] for r in self.d1.select("SELECT poi_type FROM overture_poi_type WHERE overture_id = 'o1'")),
                sorted(r['value'] for r in self.d1.select("SELECT value FROM curated_poi_attribute WHERE poi_id = 'c1'")))

    def test_the_second_type_is_added_beside_the_primary_one(self):
        self.emit({'second-type'})
        self.assertEqual(self.types(), (['church', 'historical_landmark'], ['bridge']))
        self.assertEqual(self.d1.select("SELECT rank FROM overture_poi_type WHERE poi_type = 'church'")[0]['rank'], 1)
        self.assertEqual(self.d1.select("SELECT primary_poi_type p FROM overture_poi WHERE overture_id = 'o1'")[0]['p'], 'historical_landmark')

    def test_a_rerun_adds_nothing_more(self):
        self.emit({'second-type'})
        self.emit({'second-type'})
        self.assertEqual(self.types(), (['church', 'historical_landmark'], ['bridge']))

    def test_without_the_owners_switch_nothing_is_added(self):
        self.emit(set())
        self.assertEqual(self.types(), (['historical_landmark'], []))


class KAN572DryRunTest(unittest.TestCase):
    def test_the_dry_run_lists_second_types_and_the_held_names_apart(self):
        r2, original = FakeR2(), rules.RULES
        rules.RULES = SHIPPED
        try:
            rows = [row('a', 'Igreja do Carmo', 38.7, -9.1, area='relation/1', types=['historical_landmark']),
                    row('b', 'Ponte de Lima', 38.8, -9.1, area='relation/1', types=['historical_landmark']),
                    row('c', 'Cruzeiro de São Jorge', 38.9, -9.1, area='relation/1', types=['historical_landmark']),
                    *[row(f'k{i}', f'Moinho {i}', 38.5 + i / 100, -9.1, area='relation/1', types=['historical_landmark']) for i in range(7)]]
            scope = {'areaKey': 'relation/1', 'name': 'Lisboa'}
            job.dry_run_area(scope, {'rows': rows}, job.li.load_terms(), 'dry', r2, {})
        finally:
            rules.RULES = original
        out = json.loads(r2.objects['reviews/kan-461/landmark-cleanup/dry/areas/relation/1.json'])
        self.assertEqual([(x['id'], x['type']) for x in out['add_types']], [('a', 'church')])
        self.assertEqual([(x['id'], x['type']) for x in out['held_types']], [('b', 'bridge')])
        self.assertEqual(out['remove'], [])


if __name__ == '__main__':
    unittest.main()
