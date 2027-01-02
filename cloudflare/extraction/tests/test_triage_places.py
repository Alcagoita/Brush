"""KAN-592. The model is never called here: `send` is a stand-in."""
import csv
import json
import os
import re
import sys
import tempfile
import unittest

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
os.environ.setdefault('BRUSH_TYPE_RELATION', 'sql')

import triage_places as triage  # noqa: E402

ALLOWED = triage.allowed_types()


def item(n=1, **changes):
    return {'n': n, 'type': ['cafe'], 'brand': None, 'confidence': 'high', 'reason': 'a café', **changes}


def places(count):
    return [{'id': f'p{i}', 'name': f'Café {i}', 'category': 'cafe', 'country': 'ES'} for i in range(count)]


def asked(body):
    return body['messages'][1]['content'].count('\n') + 1


def answers(used=5):
    def send(body):
        send.calls += 1
        return json.dumps({'places': [item(n) for n in range(1, asked(body) + 1)]}), used
    send.calls = 0
    return send


class ShapeTest(unittest.TestCase):
    def test_a_good_proposal_is_kept(self):
        self.assertEqual(triage.validate(item(type=['store:watch', 'cafe'], brand='Zara'), ALLOWED),
                         {'type': ['store:watch', 'cafe'], 'brand': 'Zara', 'confidence': 'high', 'reason': 'a café'})

    def test_anything_else_is_thrown_away(self):
        for bad in (None, [], item(type='cafe'), item(type=[]), item(type=['castle']), item(type=['store']), item(type=['store:any']),
                    item(type=['cafe', 'cafe']), item(type=['skip', 'cafe']), item(type=[['cafe']]), item(brand=''), item(brand=3),
                    item(confidence='sure'), item(confidence=0.9), item(reason=''), item(reason='x' * 301), item(extra=1),
                    {'n': 1, 'type': ['cafe']}):
            with self.subTest(bad):
                self.assertIsNone(triage.validate(bad, ALLOWED))

    def test_answers_go_to_the_place_they_are_for(self):
        text = json.dumps({'places': [item(3), item(1, type=['castle']), item(9), item(True)]})
        got = triage.read_answer(text, places(3), ALLOWED)
        self.assertEqual([p and p['type'] for p in got], [None, None, ['cafe']])

    def test_two_answers_for_one_place_are_none(self):
        self.assertEqual(triage.read_answer(json.dumps({'places': [item(), item(type=['bar'])]}), places(1), ALLOWED), [None])

    def test_a_cut_off_answer_answers_nothing(self):
        for text in ('', '{"places": [{"n": 1', '[]', '{"places": 3}', 'null'):
            with self.subTest(text):
                self.assertEqual(triage.read_answer(text, places(2), ALLOWED), [None, None])

    def test_only_a_sure_answer_is_an_answer(self):
        self.assertFalse(triage.doubtful(item()))
        for proposal in (None, item(type=['unsure']), item(confidence='medium'), item(confidence='low')):
            self.assertTrue(triage.doubtful(proposal))


class RunTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder, self.path = folder.name, os.path.join(folder.name, 'a.jsonl')

    def test_a_place_is_asked_for_once(self):
        send = answers()
        first = triage.run(places(12), self.path, send, cap=10000)
        self.assertEqual(send.calls, 2)
        self.assertEqual(triage.run(places(12), self.path, send, cap=10000), first)
        self.assertEqual(send.calls, 2)
        triage.run(places(13), self.path, send, cap=10000)
        self.assertEqual(send.calls, 3)

    def test_it_stops_before_the_cap_and_goes_on_later(self):
        send = answers(used=60)
        most = triage.most_it_can_use(triage.request_body(places(10), ALLOWED))
        with self.assertRaises(triage.CapReached):
            triage.run(places(40), self.path, send, cap=2 * most)
        self.assertEqual(send.calls, 2)
        self.assertAlmostEqual(triage.used_today(self.folder), 120)
        self.assertEqual(len(triage.run(places(40), self.path, send, cap=10000)), 40)
        self.assertEqual(send.calls, 4)

    def test_the_cap_is_shared_by_every_run(self):
        triage.run(places(10), os.path.join(self.folder, 'other.jsonl'), answers(used=150), cap=10000)
        with self.assertRaises(triage.CapReached):
            triage.run(places(10), self.path, answers(), cap=200)

    def test_a_failed_call_counts_in_full_and_answers_nothing(self):
        def send(body):
            raise triage.CallFailed('429')
        with self.assertRaises(triage.CallFailed):
            triage.run(places(10), self.path, send, cap=10000)
        self.assertEqual(triage.used_today(self.folder), triage.most_it_can_use(triage.request_body(places(10), ALLOWED)))
        self.assertEqual(len(triage.run(places(10), self.path, answers(), cap=10000)), 10)

    def test_one_failed_call_does_not_lose_the_others(self):
        def send(body):
            if 'Café 15' in body['messages'][1]['content']:
                raise triage.CallFailed('500')
            return json.dumps({'places': [item(n) for n in range(1, asked(body) + 1)]}), 5
        with self.assertRaises(triage.CallFailed):
            triage.run(places(40), self.path, send, cap=10000)
        self.assertEqual(sum('id' in line for line in triage.read_lines(self.path)), 30)

    def test_yesterday_does_not_count(self):
        with open(self.path, 'w') as handle:
            handle.write('{"day": "2026-01-01", "neurons": 9000}\n')
        self.assertEqual(triage.used_today(self.folder), 0)

    def test_the_cap_leaves_the_paintings_their_share_and_lets_a_batch_through(self):
        self.assertLessEqual(triage.DAILY_CAP, 10000 - 94 * 104.2)
        long_names = [{**place, 'name': 'x' * 120} for place in places(triage.BATCH)]
        self.assertLess(triage.most_it_can_use(triage.request_body(long_names, ALLOWED)), triage.DAILY_CAP)


class ScoreTest(unittest.TestCase):
    def setUp(self):
        with open(triage.FIXTURE_PATH, encoding='utf-8') as handle:
            self.text = handle.read()
        self.data = json.loads(self.text)

    def test_the_answers_are_never_in_the_question(self):
        cases = triage.scored_cases(self.data['cases'])
        self.assertGreater(len(cases), 250)
        question = triage.instructions(ALLOWED).lower()
        for case in cases:
            for name in (case['input']['name'], case['expect'].get('brand')):
                if name:
                    self.assertIsNone(re.search(rf'\b{re.escape(name.lower())}\b', question), name)

    def test_every_type_the_owner_used_can_be_answered(self):
        for case in triage.scored_cases(self.data['cases']):
            for name in {*case['expect'].get('types', ()), *case['expect'].get('types_include', ())} - {'store'}:
                self.assertIn(name, ALLOWED)
            for kind in case['expect'].get('store_kinds', ()):
                self.assertIn(f'store:{kind}', ALLOWED)

    def test_right_wrong_and_no_answer_are_counted_apart(self):
        cases = [{'id': str(i), 'source': 'seeds', 'step': 'mall_unit', 'input': {'name': 'A|B'}, 'expect': {'types': ['florist']}}
                 for i in range(4)]
        proposals = {'0': item(type=['florist']), '1': item(), '2': item(confidence='medium'), '3': None}
        text = triage.score_text(cases, proposals, self.data['sources'])
        self.assertIn('| all |  | 1 | 1 | 2 |', text)
        self.assertIn('| medium | 0 | 1 |', text)
        self.assertIn('| 1 | A\\|B |', text)

    def test_a_shop_is_scored_as_a_store_and_its_kind(self):
        self.assertEqual(triage.as_answer(item(type=['store:watch', 'store:jewelry', 'cafe'], brand='X')),
                         {'decision': 'keep', 'types': ['store', 'cafe'], 'store_kinds': ['watch', 'jewelry'], 'brand': 'X'})
        self.assertEqual(triage.as_answer(item(type=['skip']))['decision'], 'skip')

    def test_the_fixture_is_written_back_as_it_was(self):
        self.assertEqual(triage.fixture_text(self.data), self.text)


class ReviewTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = folder.name
        self.review = os.path.join(folder.name, 'Spain 1.tsv')
        self.fixture = os.path.join(folder.name, 'cases.json')
        with open(self.fixture, 'w', encoding='utf-8') as handle:
            handle.write(triage.fixture_text({'_comment': ['x'], 'sources': {}, 'cases': []}))

    def places_csv(self, *countries):
        path = os.path.join(self.folder, 'places.csv')
        with open(path, 'w', newline='') as handle:
            writer = csv.writer(handle)
            writer.writerow(('overture_id', 'name', 'category', 'country_code'))
            writer.writerows((str(i), 'Café', 'cafe', country) for i, country in enumerate(countries))
        return path

    def test_portugal_is_refused(self):
        self.assertEqual(len(triage.read_places(self.places_csv('ES', 'ES'))), 2)
        for countries in (('ES', 'PT'), ('ES', '')):
            with self.assertRaises(SystemExit):
                triage.read_places(self.places_csv(*countries))

    def write(self, verdicts):
        found = places(len(verdicts))
        proposals = {place['id']: item() for place in found}
        proposals['p1'] = item(type=['skip'])
        self.assertEqual(triage.write_review(found, proposals, self.review), len(verdicts))
        with open(self.review, encoding='utf-8', newline='') as handle:
            rows = list(csv.DictReader(handle, delimiter='\t'))
        self.assertEqual({row['verdict'] for row in rows}, {''})
        with open(self.review, 'w', encoding='utf-8', newline='') as handle:
            writer = csv.DictWriter(handle, triage.REVIEW_COLUMNS, delimiter='\t')
            writer.writeheader()
            writer.writerows({**row, 'verdict': verdict} for row, verdict in zip(rows, verdicts))

    def cases(self):
        with open(self.fixture, encoding='utf-8') as handle:
            return json.load(handle)['cases']

    def test_doubt_is_left_out_of_the_review(self):
        self.assertEqual(triage.write_review(places(2), {'p0': item(confidence='low'), 'p1': None}, self.review), 0)

    def test_a_started_review_is_never_written_over(self):
        self.write(['approve', ''])
        with self.assertRaises(FileExistsError):
            triage.write_review(places(1), {'p0': item()}, self.review)

    def test_only_what_the_owner_approved_becomes_a_case(self):
        self.write(['approve', 'approve', 'reject', ''])
        self.assertEqual(triage.accept(self.review, 'KAN-592', '2027-01-02', self.fixture), 2)
        cafe, skipped = self.cases()
        self.assertEqual(cafe, {'id': 'spain-1-01', 'source': 'spain-1', 'step': 'overture',
                                'input': {'name': 'Café 0', 'category': 'cafe', 'country': 'ES', 'id_source': 'overture', 'source_id': 'p0'},
                                'expect': {'decision': 'keep', 'types': ['cafe']}})
        self.assertEqual(skipped['expect'], {'decision': 'skip'})
        self.assertIn('known_gap', skipped)
        with self.assertRaises(SystemExit):
            triage.accept(self.review, 'KAN-592', '2027-01-02', self.fixture)

    def test_an_unknown_verdict_adds_nothing(self):
        self.write(['approve', 'yes'])
        with self.assertRaises(SystemExit):
            triage.accept(self.review, 'KAN-592', '2027-01-02', self.fixture)
        self.assertEqual(self.cases(), [])


if __name__ == '__main__':
    unittest.main()
