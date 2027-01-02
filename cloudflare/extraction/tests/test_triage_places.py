"""KAN-592. The model is never called here: `send` is a stand-in."""
import csv
import json
import os
import re
import sys
import tempfile
import threading
import unittest
from unittest import mock

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
os.environ.setdefault('BRUSH_TYPE_RELATION', 'sql')

import triage_places as triage  # noqa: E402

ALLOWED = triage.allowed_types()
OTHER_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'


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
        self.assertAlmostEqual(triage.used_on(triage.today(), self.folder), 120)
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
        self.assertEqual(triage.used_on(triage.today(), self.folder), triage.most_it_can_use(triage.request_body(places(10), ALLOWED)))
        self.assertEqual(len(triage.run(places(10), self.path, answers(), cap=10000)), 10)

    def test_one_failed_call_does_not_lose_the_others(self):
        def send(body):
            if 'Café 15' in body['messages'][1]['content']:
                raise triage.CallFailed('500')
            return json.dumps({'places': [item(n) for n in range(1, asked(body) + 1)]}), 5
        with self.assertRaises(triage.CallFailed):
            triage.run(places(40), self.path, send, cap=10000)
        self.assertEqual(sum('id' in line for line in triage.read_lines(self.path)), 30)

    def test_a_changed_place_or_question_is_asked_again(self):
        send = answers()
        triage.run(places(1), self.path, send, cap=10000)
        for changed in ({'name': 'Talho'}, {'category': 'butcher'}, {'country': 'FR'}):
            before = send.calls
            triage.run([{**places(1)[0], **changed}], self.path, send, cap=10000)
            self.assertEqual(send.calls, before + 1, changed)
        before = send.calls
        triage.run(places(1), self.path, send, cap=10000, model=OTHER_MODEL)
        self.assertEqual(send.calls, before + 1)
        with mock.patch.object(triage, 'instructions', lambda allowed: 'another question'):
            triage.run(places(1), self.path, send, cap=10000)
        self.assertEqual(send.calls, before + 2)

    def test_a_dearer_model_is_counted_at_its_own_price(self):
        body = triage.request_body(places(10), ALLOWED, OTHER_MODEL)
        most = triage.most_it_can_use(body, OTHER_MODEL)
        self.assertGreater(most, 4 * triage.most_it_can_use(body))
        with self.assertRaises(triage.CapReached):
            triage.run(places(10), self.path, answers(), cap=most - 1, model=OTHER_MODEL)
        for model in triage.MODELS.values():
            self.assertIn(triage.MAX_OUTPUT_TOKENS, model['options'].values())

    def test_runs_at_the_same_time_share_the_cap(self):
        most = triage.most_it_can_use(triage.request_body(places(10), ALLOWED))
        ready, stopped, read = threading.Barrier(2), [], triage.used_on

        def slowly(*args):
            used = read(*args)
            # Long enough for the other run to read the same amount, if it could.
            threading.Event().wait(0.2)
            return used

        def start(name):
            ready.wait()
            try:
                triage.run(places(10), os.path.join(self.folder, name), answers(used=most), cap=most * 1.5)
            except triage.CapReached:
                stopped.append(name)

        with mock.patch.object(triage, 'used_on', slowly):
            threads = [threading.Thread(target=start, args=(name,)) for name in ('a.jsonl', 'b.jsonl')]
            for thread in threads:
                thread.start()
            for thread in threads:
                thread.join()
        self.assertEqual(len(stopped), 1)
        self.assertAlmostEqual(triage.used_on(triage.today(), self.folder), most)

    def test_one_run_is_not_started_twice(self):
        def send(body):
            with self.assertRaises(SystemExit):
                triage.run(places(1), self.path, answers(), cap=10000)
            return answers()(body)
        self.assertEqual(len(triage.run(places(1), self.path, send, cap=10000)), 1)

    def test_a_call_over_midnight_belongs_to_the_day_it_was_made(self):
        with mock.patch.object(triage, 'today', return_value='2027-01-01') as today:
            def send(body):
                today.return_value = '2027-01-02'
                return answers(used=5)(body)
            triage.run(places(1), self.path, send, cap=10000)
        self.assertAlmostEqual(triage.used_on('2027-01-01', self.folder), 5)
        self.assertEqual(triage.used_on('2027-01-02', self.folder), 0)

    def test_yesterday_does_not_count(self):
        with open(self.path, 'w') as handle:
            handle.write('{"day": "2026-01-01", "neurons": 9000}\n')
        self.assertEqual(triage.used_on(triage.today(), self.folder), 0)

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

    def test_portugal_is_refused_however_it_is_written(self):
        self.assertEqual([place['country'] for place in triage.read_places(self.places_csv('ES', ' es '))], ['ES', 'ES'])
        for country in ('PT', 'pt', ' PT ', 'Pt\t', 'Portugal', 'PRT', '', 'P1'):
            with self.subTest(country), self.assertRaises(SystemExit):
                triage.read_places(self.places_csv('ES', country))

    def propose(self, found, proposals):
        """A run and its review file, as `propose` leaves them."""
        def send(body):
            return json.dumps({'places': [{**p, 'n': n} for n, p in enumerate(proposals, 1)]}), 5
        got = triage.run(found, self.review.replace('.tsv', '.jsonl'), send, cap=10000)
        return triage.write_review(found, got, self.review)

    def rows(self):
        with open(self.review, encoding='utf-8', newline='') as handle:
            return list(csv.DictReader(handle, delimiter='\t'))

    def decide(self, *verdicts, **changes):
        rows = self.rows()
        with open(self.review, 'w', encoding='utf-8', newline='') as handle:
            writer = csv.DictWriter(handle, triage.REVIEW_COLUMNS, delimiter='\t')
            writer.writeheader()
            writer.writerows({**row, 'verdict': verdict, **changes} for row, verdict in zip(rows, verdicts))

    def accept(self):
        return triage.accept(self.review, 'KAN-592', '2027-01-02', self.fixture)

    def data(self):
        with open(self.fixture, encoding='utf-8') as handle:
            return json.load(handle)

    def test_doubt_is_left_out_of_the_review(self):
        self.assertEqual(self.propose(places(2), [item(confidence='low'), item(type=['castle'])]), 0)

    def test_a_started_review_is_never_written_over(self):
        self.propose(places(1), [item()])
        with self.assertRaises(FileExistsError):
            triage.write_review(places(1), {'p0': item()}, self.review)

    def test_only_what_the_owner_approved_becomes_a_case(self):
        self.assertEqual(self.propose(places(4), [item(), item(type=['skip']), item(), item()]), 4)
        self.assertEqual({row['verdict'] for row in self.rows()}, {''})
        self.decide('approve', 'approve', 'reject', '')
        self.assertEqual(self.accept(), 2)
        cafe, skipped = self.data()['cases']
        self.assertEqual(cafe, {'id': 'spain-1-01', 'source': 'spain-1', 'step': 'overture',
                                'input': {'name': 'Café 0', 'category': 'cafe', 'country': 'ES', 'overture_id': 'p0'},
                                'expect': {'decision': 'keep', 'types': ['cafe']}})
        self.assertEqual(skipped['expect'], {'decision': 'skip'})
        self.assertIn('known_gap', skipped)
        with self.assertRaises(SystemExit):
            self.accept()

    def test_approved_cases_pass_the_checks_of_the_test_set(self):
        self.propose(places(3), [item(), item(type=['skip']), item(type=['store:watch', 'cafe'], brand='Zara')])
        self.decide('approve', 'approve', 'approve')
        self.assertEqual(self.accept(), 3)
        tests, data = triage.harness(), self.data()
        suite = unittest.TestSuite(unittest.defaultTestLoader.loadTestsFromTestCase(case)
                                   for case in (tests.OwnerDecisionsTest, tests.FixtureTest))
        result = unittest.TestResult()
        with mock.patch.object(tests, 'load', return_value=data), mock.patch.object(sys, 'stderr'):
            suite.run(result)
        self.assertGreaterEqual(result.testsRun, 5)
        self.assertEqual([text for _, text in result.failures + result.errors], [])

    def test_nothing_in_the_review_runs_in_a_spreadsheet(self):
        names = ['=HYPERLINK("x")', '+351 Bar', '-Bar', '@Bar', '\t=1+1', '\r\n=1+1', "'Tasca", 'Bar = Café']
        found = [{**place, 'name': name, 'category': '=cmd'} for place, name in zip(places(len(names)), names)]
        self.propose(found, [item(brand='=B', reason='@SUM(1)') for _ in names])
        for row, name in zip(self.rows(), names):
            for key, value in row.items():
                self.assertFalse(value.startswith(('=', '+', '-', '@', '\t', '\r')), (key, value))
            self.assertIn(name.strip(), row['name'])

    def test_a_case_keeps_the_name_as_it_was(self):
        names = ['=1+1', "'Tasca", 'A|B  Café']
        self.propose([{**place, 'name': name} for place, name in zip(places(3), names)], [item(brand='-X')] * 3)
        rows = self.rows()
        self.decide('approve', 'approve', 'approve')
        self.accept()
        self.assertEqual([case['input']['name'] for case in self.data()['cases']], names)
        self.assertEqual({case['expect']['brand'] for case in self.data()['cases']}, {'-X'})
        self.assertEqual(rows[2]['name'], 'A|B Café')

    def test_a_line_that_was_changed_is_not_an_approval(self):
        for changes in ({'type': 'bar'}, {'brand': 'Zara'}, {'name': 'Bar'}, {'id': 'p9'}):
            with self.subTest(changes):
                if os.path.exists(self.review):
                    os.remove(self.review)
                self.propose(places(1), [item()])
                self.decide('approve', **changes)
                with self.assertRaises(SystemExit):
                    self.accept()
                self.assertEqual(self.data()['cases'], [])

    def test_what_the_test_set_would_refuse_adds_nothing(self):
        self.propose(places(2), [item(), item()])
        self.decide('approve', 'yes')
        with self.assertRaises(SystemExit):
            self.accept()
        self.decide('approve', 'approve')
        for ticket, decided in (('592', '2027-01-02'), ('KAN-592', 'today')):
            with self.assertRaises(SystemExit):
                triage.accept(self.review, ticket, decided, self.fixture)
        self.assertEqual(self.data()['cases'], [])


if __name__ == '__main__':
    unittest.main()
