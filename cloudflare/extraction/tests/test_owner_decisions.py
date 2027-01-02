"""KAN-590. The owner's own place decisions, as one scored set.

`fixtures/owner_decisions.json` holds places the owner decided on, each with
where the decision is recorded. This test runs today's rules over every one of
them, fails when an answer changes, and prints the counts per source.

To score anything else the same way, call `score(cases, answer)` with a
function that takes a case's `step` and `input` and returns a dict with any of
`decision`, `types`, `store_kinds`, `brand`, `name` and `same_place`.
"""
import collections
import json
import math
import os
import re
import sqlite3
import sys
import unittest
from unittest import mock

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))
os.environ.setdefault('BRUSH_TYPE_RELATION', 'sql')

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

import import_landmarks  # noqa: E402
import import_mall_tenants  # noqa: E402
import import_osm_archive  # noqa: E402
import landmark_cleanup_job as cleanup  # noqa: E402
import landmark_cleanup_rules  # noqa: E402
import landmark_identity as li  # noqa: E402
import monasteries  # noqa: E402
import preflight_foursquare_archive as preflight  # noqa: E402
import promote_overture_candidates as promote  # noqa: E402
import resolve_mall_types  # noqa: E402
from classify_and_load import chain_place_name, find_brand, normalize_text, with_rebrands  # noqa: E402
from test_chain_brands import Fixture  # noqa: E402

REPO_DIR = os.path.dirname(os.path.dirname(EXTRACTION_DIR))
FIXTURES_DIR = os.path.join(EXTRACTION_DIR, 'tests', 'fixtures')
FIXTURE_PATH = os.path.join(FIXTURES_DIR, 'owner_decisions.json')
# A street in Lisbon with no shopping centre around it.
STREET = (38.7, -9.1)
EXPECTATIONS = {'decision', 'types', 'types_include', 'not_types', 'store_kinds', 'brand', 'not_brand', 'name', 'same_place'}


def load():
    with open(FIXTURE_PATH, encoding='utf-8') as handle:
        return json.load(handle)


# ---------------------------------------------------------------- today's rules

def answer_overture(place):
    """A new Overture row: what the promotion writes for it."""
    row = {'overture_id': 'x', 'name': place['name'], 'lat': place.get('lat', STREET[0]), 'lng': place.get('lng', STREET[1]),
           'address': None, 'category': place['category'], 'category_path': None, 'confidence': 0.9,
           'source_datasets': None, 'country_code': place['country']}
    status, types, attributes, _ = promote.decide(row, Fixture.mapping, Fixture.reachable, Fixture.brands, Fixture.kinds,
                                                  Fixture.cuisines, Fixture.financial, Fixture.store_brands, {})
    if status != 'promoted':
        return {'decision': 'skip', 'types': [], 'store_kinds': [], 'brand': None}
    name = chain_place_name(row['name'], types[0] == 'laundry', row['country_code'])
    return {'decision': 'keep', 'types': list(types), 'name': name,
            'store_kinds': [value for dimension, value in attributes if dimension == 'store_kind'],
            'brand': find_brand(name, [types[0]], with_rebrands(Fixture.brands, row['country_code']))}


def answer_osm(place):
    """An OpenStreetMap row beside places already served."""
    served = [{**other, 'id': str(i), 'source': 'overture', 'dedupe_name': normalize_text(other['name'])}
              for i, other in enumerate(place['beside'])]
    record = {**place, 'dedupe_name': normalize_text(place['name']), 'locality': ''}
    decided = import_osm_archive.decide(record, preflight.grid_index(served), {})
    return {'decision': 'keep' if decided == 'import' else 'skip'}


def _removed(rows):
    terms = li.load_terms()
    return {row['id'] for row, *_ in cleanup.decide_area(rows, terms)[0]}


def answer_landmark_area(place):
    """One landmark among all the landmarks around it, as a city build treats it: the
    import weighs it against the places that stay, then the cleanup reads the whole area."""
    with open(os.path.join(FIXTURES_DIR, place['area']), encoding='utf-8') as handle:
        rows = json.load(handle)['rows']
    stay = [row for row in rows if not row['hidden'] and row['id'] != place['id']]
    imported, _ = import_landmarks.plan([{**place, 'tags': {}}], stay, li.load_terms())
    return {'decision': 'keep' if imported and place['id'] not in _removed(rows) else 'skip'}


def answer_landmark_beside(place):
    """A landmark with one other landmark so many metres north of it."""
    other, = place['beside']
    rows = [{'id': 'place', 'source': 'overture', 'name': place['name'], 'type': place['type'], 'lat': STREET[0], 'lng': STREET[1]},
            {'id': 'other', 'source': 'overture', 'name': other['name'], 'type': other['type'],
             'lat': STREET[0] + other['metres'] / 111320, 'lng': STREET[1]}]
    removed = _removed(rows)
    return {'decision': 'skip' if 'place' in removed else 'keep', 'same_place': bool(removed)}


def answer_landmark_name(place):
    hit = landmark_cleanup_rules.non_landmark(place)
    return {'decision': 'skip' if hit and landmark_cleanup_rules.approved(hit[0]) else 'keep'}


def answer_monastery(place):
    """What is known is the name, type and position; OpenStreetMap says nothing here."""
    return {'decision': 'keep', 'types': [place['type'], *monasteries.types_to_add(place, [], li.metres)]}


def answer_mall_unit(place):
    if 'centre' in place:
        # A ruling for one centre only: it is in that centre's own table.
        table = import_mall_tenants.read_types(os.path.join(resolve_mall_types.LISTS_DIR, f"{place['centre']}_types.tsv"))
        primary, kind, extra, _ = table[resolve_mall_types.fold(place['name'])]
        return {'types': [primary, *extra], 'store_kinds': [kind] if kind else []}
    types, kind = MALL_RULINGS.get(resolve_mall_types.fold(place['name']), ((), None))
    return {'types': list(types), 'store_kinds': [kind] if kind else []}


def answer_rejected_id(place):
    return {'decision': 'skip' if (place['id_source'], place['source_id']) in REJECTED_IDS else 'keep'}


def rejected_ids():
    """(source, id) of every rejection the migrations leave in place."""
    connection = sqlite3.connect(':memory:')
    connection.execute('CREATE TABLE poi_source_correction (source, source_id, visible, name_override, dedupe_name_override, '
                       'name_source, name_updated_at, review_note, created_at, PRIMARY KEY (source, source_id))')
    migrations = os.path.join(os.path.dirname(EXTRACTION_DIR), 'migrations')
    for filename in sorted(os.listdir(migrations)):
        if filename.endswith('.sql'):
            with open(os.path.join(migrations, filename), encoding='utf-8') as handle:
                for statement in _statements(handle):
                    if re.match(r'(INSERT( OR \w+)? INTO|UPDATE|DELETE FROM) poi_source_correction\b', statement, re.I):
                        try:
                            connection.execute(statement)
                        except sqlite3.OperationalError as error:
                            # It reads tables only D1 has. An id it would reject is then
                            # missing here, and its case fails.
                            if 'no such table' not in str(error):
                                raise
    return set(connection.execute('SELECT source, source_id FROM poi_source_correction WHERE visible = 0'))


def _statements(lines):
    held = ''
    for line in lines:
        if not held and (not line.strip() or line.lstrip().startswith('--')):
            continue
        held += line
        if sqlite3.complete_statement(held):
            yield held.strip()
            held = ''


PLACE_NAMES = li.load_place_names()
MALL_RULINGS = resolve_mall_types.load_overrides()
REJECTED_IDS = rejected_ids()
STEPS = {'overture': answer_overture, 'osm': answer_osm, 'landmark_area': answer_landmark_area,
         'landmark_beside': answer_landmark_beside, 'landmark_name': answer_landmark_name,
         'monastery': answer_monastery, 'mall_unit': answer_mall_unit, 'rejected_id': answer_rejected_id}


def todays_rules(step, place):
    # A town run teaches the landmark rule its own place names and common words.
    # Here it knows only what the repo holds, whatever ran before.
    with (mock.patch.object(li, 'PLACE_NAMES', PLACE_NAMES), mock.patch.dict(li.COMMON, clear=True),
          mock.patch.dict(li._DESCRIBED, clear=True)):
        return STEPS[step](place)


# ---------------------------------------------------------------- scoring

def differences(expect, got):
    """What `got` gets wrong, in words. Only what the owner decided is compared."""
    wrong = []
    for key, wanted in expect.items():
        field = {'types_include': 'types', 'not_types': 'types', 'not_brand': 'brand'}.get(key, key)
        have = got.get(field)
        if key == 'types_include':
            right = set(wanted) <= set(have or ())
        elif key == 'not_types':
            right = not set(wanted) & set(have or ())
        elif key == 'not_brand':
            right = have != wanted
        elif key in ('types', 'store_kinds'):
            right = set(have or ()) == set(wanted)
        else:
            right = have == wanted
        if not right:
            wrong.append(f'{key} should be {wanted!r}, got {have!r}')
    return wrong


def score(cases, answer):
    """[(case, what is wrong)] in order; a right answer has an empty list."""
    return [(case, differences(case['expect'], answer(case['step'], case['input']))) for case in cases]


def report(scored, sources):
    """The pass and fail counts per source, as text."""
    counts = collections.defaultdict(collections.Counter)
    for case, wrong in scored:
        result = 'pass' if not wrong else 'known gap' if case.get('known_gap') else 'fail'
        counts[sources[case['source']]['group'], case['source']][result] += 1
        counts['all', ''][result] += 1
    lines = [f'{"owner decisions":34}{"pass":>6}{"fail":>6}{"known gap":>11}']
    for (group, source), c in sorted(counts.items(), key=lambda item: (item[0][0] == 'all', item[0])):
        lines.append(f'{group + " " + source:34}{c["pass"]:>6}{c["fail"]:>6}{c["known gap"]:>11}')
    return '\n'.join(lines)


class OwnerDecisionsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = load()
        cls.sources, cls.cases = data['sources'], data['cases']
        cls.scored = score(cls.cases, todays_rules)
        print('\n' + report(cls.scored, cls.sources), file=sys.stderr)

    def test_todays_rules_agree_with_every_decision(self):
        for case, wrong in self.scored:
            if not case.get('known_gap'):
                with self.subTest(case['id'], name=case['input']['name']):
                    self.assertEqual(wrong, [], self.sources[case['source']])

    def test_a_known_gap_that_is_fixed_loses_its_mark(self):
        for case, wrong in self.scored:
            if case.get('known_gap'):
                with self.subTest(case['id'], name=case['input']['name']):
                    self.assertTrue(wrong, 'the rules get this one right now: remove its "known_gap"')


    def test_a_row_only_its_id_keeps_out_is_still_rejected(self):
        for case in self.cases:
            if case.get('known_gap') and 'source_id' in case['input']:
                with self.subTest(case['id'], name=case['input']['name']):
                    self.assertEqual(answer_rejected_id(case['input']), {'decision': 'skip'})


class FixtureTest(unittest.TestCase):
    """Every case can be traced, and says something."""
    @classmethod
    def setUpClass(cls):
        data = load()
        cls.sources, cls.cases = data['sources'], data['cases']

    def test_every_source_is_dated_and_in_the_repo(self):
        for key, source in self.sources.items():
            with self.subTest(key):
                self.assertIn(source['group'], ('rebrand', 'skip', 'confirmed', 'type'))
                self.assertRegex(source['decided'], r'^20\d\d-\d\d-\d\d$')
                self.assertRegex(source['ticket'], r'^(KAN-\d+|none)$')
                self.assertTrue(source['says'])
                self.assertTrue(os.path.exists(os.path.join(REPO_DIR, source['ref'])), source['ref'])

    def test_every_case_has_a_source_a_step_and_an_answer(self):
        self.assertEqual({case['source'] for case in self.cases}, set(self.sources))
        self.assertEqual(len({case['id'] for case in self.cases}), len(self.cases))
        for case in self.cases:
            with self.subTest(case['id']):
                self.assertIn(case['step'], STEPS)
                self.assertTrue(case['expect'])
                self.assertLessEqual(set(case['expect']), EXPECTATIONS)


if __name__ == '__main__':
    unittest.main()
