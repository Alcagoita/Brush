"""KAN-592. A model proposes what a doubtful place is; the owner decides.

Offline only. Nothing here writes to D1, and the app and the Worker never call
it. A proposal is a line in a review file until the owner approves it.

    score    the model against the owner's own decisions (KAN-590)
    propose  a review file for a CSV of places (the Overture extract columns)
    accept   the approved lines of a review file become cases of the test set

Every answer is kept in a run file, so a run that stopped goes on where it was
and no place is paid for twice. The run files also hold what each call used:
together they are the count for the daily cap.

Needs a Cloudflare login (`npx wrangler login`), or CLOUDFLARE_API_TOKEN.
"""
import argparse
import csv
import datetime
import glob
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

EXTRACTION_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_DIR = os.path.dirname(os.path.dirname(EXTRACTION_DIR))
RUNS_DIR = os.path.join(REPO_DIR, 'docs', 'kan-592')
FIXTURE_PATH = os.path.join(EXTRACTION_DIR, 'tests', 'fixtures', 'owner_decisions.json')

API = 'https://api.cloudflare.com/client/v4/accounts'
MODEL = '@cf/zai-org/glm-4.7-flash'
# $0.0605 and $0.40 per million tokens, at $0.011 per 1,000 neurons.
NEURONS_PER_INPUT_TOKEN = 0.0055
NEURONS_PER_OUTPUT_TOKEN = 0.03637
# The account has 10,000 free neurons a day, and the surprise paintings (KAN-685)
# may use 9,795 of them. This is what is always left.
DAILY_CAP = 200
BATCH = 10
AT_ONCE = 4
MAX_OUTPUT_TOKENS = 1500

CONFIDENCE = ('low', 'medium', 'high')
SKIP, UNSURE = 'skip', 'unsure'
# What the import writes that no search is named after, and what is a search only.
IMPORT_ONLY_TYPES = {'beauty_salon', 'spa', 'bus_station', 'car_repair', 'local_government_office'}
SEARCH_ONLY_TYPES = {'haircut', 'salon', 'bus'}
# The parts of the test set that are decided from a name and a category.
SCORED_STEPS = ('overture', 'mall_unit')
# Portugal's places are done (owner). This tool proposes nothing for them.
FINISHED_COUNTRIES = {'PT'}
REVIEW_COLUMNS = ('verdict', 'id', 'name', 'category', 'country', 'type', 'brand', 'confidence', 'reason')


class CapReached(Exception):
    pass


class CallFailed(Exception):
    pass


# ---------------------------------------------------------------- what may be answered

def poi_types():
    with open(os.path.join(REPO_DIR, 'src', 'types', 'index.ts'), encoding='utf-8') as handle:
        union = re.search(r'export type PoiType =(.*?);', re.sub(r'//[^\n]*', '', handle.read()), re.S).group(1)
    return (set(re.findall(r"'(\w+)'", union)) | IMPORT_ONLY_TYPES) - SEARCH_ONLY_TYPES


def store_kinds():
    with open(os.path.join(EXTRACTION_DIR, '..', 'src', 'storeSubtypeCategories.json'), encoding='utf-8') as handle:
        return set(json.load(handle)) - {'any'}


def allowed_types():
    """A shop is always `store:<kind>`: without a kind no search finds it."""
    return (poi_types() - {'store'}) | {f'store:{kind}' for kind in store_kinds()} | {SKIP, UNSURE}


def validate(item, allowed):
    """The proposal, or None when it does not have the agreed shape."""
    if not isinstance(item, dict) or set(item) != {'n', 'type', 'brand', 'confidence', 'reason'}:
        return None
    types, brand = item['type'], item['brand']
    if not isinstance(types, list) or not 1 <= len(types) <= 4 or not all(isinstance(t, str) for t in types):
        return None
    if not set(types) <= allowed or len(set(types)) != len(types):
        return None
    if len(types) > 1 and {SKIP, UNSURE} & set(types):
        return None
    if brand is not None and not (isinstance(brand, str) and 0 < len(brand.strip()) <= 60):
        return None
    if item['confidence'] not in CONFIDENCE:
        return None
    if not isinstance(item['reason'], str) or not 0 < len(item['reason'].strip()) <= 300:
        return None
    return {key: item[key] for key in ('type', 'brand', 'confidence', 'reason')}


# ---------------------------------------------------------------- the question

def instructions(allowed):
    types = sorted(t for t in allowed if not t.startswith('store:') and t not in (SKIP, UNSURE))
    kinds = sorted(t[len('store:'):] for t in allowed if t.startswith('store:'))
    return f"""You sort places for an app that reminds people of an errand when they pass somewhere they can do it.
For each place you get a name, sometimes a category from a map source that is often wrong, and sometimes a country.
Say what the place is for someone walking in.

type: a list. Usually one value. More than one only when the place really offers each of them.
  Places: {', '.join(types)}
  Shops are written store:<kind>. Kinds: {', '.join(kinds)}
  ["{SKIP}"] when it is not somewhere a person goes for an errand or a visit: a company office, an agent, a desk or a machine inside another shop, a housing development.
  ["{UNSURE}"] when the name and category do not tell you. A wrong answer is worse than no answer.
brand: the chain it belongs to, under the name that chain uses in that country today, or null when it is not a chain. A shop that only stands next to or inside a chain's shop is not that chain.
confidence: low, medium or high. high only when you would bet on it.
reason: at most 12 words.

Answer with JSON only: {{"places": [{{"n": 1, "type": ["..."], "brand": null, "confidence": "high", "reason": "..."}}]}}, one entry for each place."""


def request_body(places, allowed):
    lines = [json.dumps({'n': n, 'name': place['name'], 'category': place.get('category') or None,
                         'country': place.get('country') or None}, ensure_ascii=False) for n, place in enumerate(places, 1)]
    return {'messages': [{'role': 'system', 'content': instructions(allowed)},
                         {'role': 'user', 'content': '\n'.join(lines)}],
            'temperature': 0, 'seed': 592, 'max_completion_tokens': MAX_OUTPUT_TOKENS,
            'chat_template_kwargs': {'enable_thinking': False}, 'response_format': {'type': 'json_object'}}


def read_answer(text, places, allowed):
    """One proposal or None for each place, in order. Anything malformed is None."""
    found = {}
    try:
        items = json.loads(text)['places']
    except (ValueError, KeyError, TypeError):
        items = []
    for item in items if isinstance(items, list) else []:
        n = item.get('n') if isinstance(item, dict) else None
        if type(n) is int and 1 <= n <= len(places):
            # Two answers for one place: neither can be trusted.
            found[n] = None if n in found else validate(item, allowed)
    return [found.get(n) for n in range(1, len(places) + 1)]


# ---------------------------------------------------------------- Cloudflare

def neurons(input_tokens, output_tokens):
    return round(input_tokens * NEURONS_PER_INPUT_TOKEN + output_tokens * NEURONS_PER_OUTPUT_TOKEN, 2)


def most_it_can_use(body):
    # Two characters a token is more tokens than any of this text takes.
    return neurons(sum(len(m['content']) for m in body['messages']) / 2, MAX_OUTPUT_TOKENS)


def _fetch(request):
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise CallFailed(f'{error.code}: {error.read().decode("utf-8", "replace")[:300]}') from None
    except (OSError, ValueError) as error:
        raise CallFailed(str(error)) from None


def cloudflare():
    """A function that sends one request and returns (text, neurons used)."""
    token = os.environ.get('CLOUDFLARE_API_TOKEN')
    if not token:
        token = subprocess.run(['npx', 'wrangler', 'auth', 'token'], cwd=os.path.join(EXTRACTION_DIR, '..'),
                               capture_output=True, text=True, check=True).stdout.strip().splitlines()[-1].strip()
    headers = {'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'}
    account = os.environ.get('CLOUDFLARE_ACCOUNT_ID')
    if not account:
        accounts = _fetch(urllib.request.Request(API, headers=headers))['result']
        if len(accounts) != 1:
            raise SystemExit('This login sees more than one account: set CLOUDFLARE_ACCOUNT_ID.')
        account = accounts[0]['id']

    def send(body):
        answer = _fetch(urllib.request.Request(f'{API}/{account}/ai/run/{MODEL}', headers=headers,
                                               data=json.dumps(body).encode('utf-8')))
        result = answer.get('result') or {}
        usage = result.get('usage') or {}
        used = neurons(usage['prompt_tokens'], usage['completion_tokens']) if {'prompt_tokens', 'completion_tokens'} <= set(usage) \
            else most_it_can_use(body)
        choices = result.get('choices')
        return (choices[0]['message'].get('content') if choices else result.get('response')) or '', used
    return send


# ---------------------------------------------------------------- a run

def today():
    # Cloudflare's day, which starts at 00:00 UTC.
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')


def read_lines(path):
    if not os.path.exists(path):
        return []
    with open(path, encoding='utf-8') as handle:
        return [json.loads(line) for line in handle if line.strip()]


def used_today(runs_dir):
    return sum(line['neurons'] for path in glob.glob(os.path.join(runs_dir, '*.jsonl'))
               for line in read_lines(path) if line.get('day') == today() and 'neurons' in line)


def run(places, path, send, cap=DAILY_CAP, allowed=None):
    """{id: proposal or None} for every place, asking only for those `path` does not hold.

    Raises CapReached before a call that could pass the cap. A call is written
    down at the most it can use before it is made, and corrected afterwards, so
    one that fails or is cut off still counts."""
    allowed = allowed or allowed_types()
    runs_dir = os.path.dirname(path)
    os.makedirs(runs_dir, exist_ok=True)
    held = {line['id']: line['proposal'] for line in read_lines(path) if 'id' in line}
    todo = [place for place in places if place['id'] not in held]
    batches = [todo[start:start + BATCH] for start in range(0, len(todo), BATCH)]
    with open(path, 'a', encoding='utf-8') as handle, ThreadPoolExecutor(AT_ONCE) as pool:
        def write(**line):
            handle.write(json.dumps(line, ensure_ascii=False) + '\n')
            handle.flush()
        while batches:
            used, sent = used_today(runs_dir), []
            while batches and len(sent) < AT_ONCE:
                body = request_body(batches[0], allowed)
                most = most_it_can_use(body)
                if used + most > cap:
                    break
                used += most
                write(day=today(), model=MODEL, neurons=most)
                sent.append((batches.pop(0), most, pool.submit(send, body)))
            if not sent:
                raise CapReached(f'{sum(map(len, batches))} places left: {used:.0f} neurons used today, the cap is {cap:.0f}')
            failed = None
            for batch, most, answer in sent:
                try:
                    text, really = answer.result()
                except CallFailed as error:
                    failed = error
                    continue
                write(day=today(), model=MODEL, neurons=round(really - most, 2), places=len(batch))
                for place, proposal in zip(batch, read_answer(text, batch, allowed)):
                    held[place['id']] = proposal
                    write(id=place['id'], name=place['name'], proposal=proposal)
            if failed:
                raise failed
    return {place['id']: held[place['id']] for place in places}


def doubtful(proposal):
    """Doubt means no answer: missing is better than wrong."""
    return proposal is None or proposal['type'] == [UNSURE] or proposal['confidence'] != 'high'


# ---------------------------------------------------------------- score

def as_answer(proposal):
    """A proposal in the words the test set scores."""
    if proposal['type'] == [SKIP]:
        return {'decision': 'skip', 'types': [], 'store_kinds': [], 'brand': None}
    types, kinds = [], []
    for value in proposal['type']:
        name, _, kind = value.partition(':')
        if name not in types:
            types.append(name)
        if kind:
            kinds.append(kind)
    return {'decision': 'keep', 'types': types, 'store_kinds': kinds, 'brand': proposal['brand']}


def harness():
    """KAN-590's scoring, so there is one way to say an answer is right."""
    sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))
    import test_owner_decisions
    return test_owner_decisions


def scored_cases(cases):
    """The cases a name and a category can answer. What the model is not asked for
    (the cleaned-up name) is not compared."""
    chosen = []
    for case in cases:
        expect = {key: value for key, value in case['expect'].items() if key != 'name'}
        if case['step'] in SCORED_STEPS and expect:
            chosen.append({**case, 'expect': expect})
    return chosen


def score_text(cases, proposals, sources):
    """The report: right, wrong and no answer, and every answer that differs."""
    tests = harness()
    counts, sure, wrong_lines = defaultdict(Counter), Counter(), []
    for case in cases:
        proposal = proposals[case['id']]
        wrong = tests.differences(case['expect'], as_answer(proposal)) if proposal and proposal['type'] != [UNSURE] else None
        right = 'no answer' if wrong is None else 'wrong' if wrong else 'right'
        if proposal and wrong is not None:
            sure[proposal['confidence'], right] += 1
        result = 'no answer' if doubtful(proposal) else right
        for key in (case['source'], 'all'):
            counts[key][result] += 1
        if result == 'wrong':
            wrong_lines.append(f"| {case['id']} | {cell(case['input']['name'])} | {cell('; '.join(wrong))} | {cell(proposal['reason'])} |")
    lines = ['| Source | Group | Right | Wrong | No answer |', '|---|---|---:|---:|---:|']
    for source, c in sorted(counts.items(), key=lambda item: (item[0] == 'all', item[0])):
        group = '' if source == 'all' else sources[source]['group']
        lines.append(f"| {source} | {group} | {c['right']} | {c['wrong']} | {c['no answer']} |")
    lines += ['', '| The model said | Right | Wrong |', '|---|---:|---:|']
    lines += [f"| {level} | {sure[level, 'right']} | {sure[level, 'wrong']} |" for level in reversed(CONFIDENCE)]
    lines += ['', '| Case | Name | Difference | Its reason |', '|---|---|---|---|', *wrong_lines]
    return '\n'.join(lines) + '\n'


def cell(text):
    return ' '.join(str(text).split()).replace('|', '\\|')


# ---------------------------------------------------------------- propose and accept

def read_places(path):
    with open(path, encoding='utf-8', newline='') as handle:
        places = [{'id': row['overture_id'], 'name': row['name'], 'category': row['category'], 'country': row['country_code']}
                  for row in csv.DictReader(handle)]
    done = sorted({place['country'] for place in places} & FINISHED_COUNTRIES)
    if done or not all(place['country'] for place in places):
        raise SystemExit(f'{", ".join(done) or "A place without a country"}: these places are finished, or nobody can tell. Nothing was asked.')
    return places


def write_review(places, proposals, path):
    """A line for each proposal worth reading, its verdict empty. Returns how many."""
    rows = [(place, proposals[place['id']]) for place in places if not doubtful(proposals[place['id']])]
    # A review the owner has started on is never written over.
    with open(path, 'x', encoding='utf-8', newline='') as handle:
        writer = csv.writer(handle, delimiter='\t')
        writer.writerow(REVIEW_COLUMNS)
        for place, p in rows:
            writer.writerow(('', place['id'], cell(place['name']), place['category'], place['country'],
                             ' '.join(p['type']), p['brand'] or '', p['confidence'], cell(p['reason'])))
    return len(rows)


def accept(review_path, ticket, decided, fixture_path=FIXTURE_PATH):
    """Add the approved lines to the test set as the owner's decisions. Returns how many."""
    with open(review_path, encoding='utf-8', newline='') as handle:
        rows = list(csv.DictReader(handle, delimiter='\t'))
    odd = {row['verdict'] for row in rows} - {'', 'approve', 'reject'}
    if odd:
        raise SystemExit(f'A verdict is approve, reject or empty, not {sorted(odd)}')
    source = re.sub(r'[^a-z0-9]+', '-', os.path.splitext(os.path.basename(review_path))[0].lower()).strip('-')
    with open(fixture_path, encoding='utf-8') as handle:
        data = json.load(handle)
    if source in data['sources']:
        raise SystemExit(f'{source} is already in the test set')
    cases = []
    for row in rows:
        if row['verdict'] != 'approve':
            continue
        answer = as_answer({'type': row['type'].split(), 'brand': row['brand'] or None})
        expect = {'decision': 'skip'} if answer['decision'] == 'skip' else \
            {key: value for key, value in answer.items() if value}
        case = {'id': f'{source}-{len(cases) + 1:02}', 'source': source, 'step': 'overture',
                'input': {'name': row['name'], 'category': row['category'], 'country': row['country'],
                          'id_source': 'overture', 'source_id': row['id']}, 'expect': expect}
        tests = harness()
        if tests.differences(expect, tests.todays_rules('overture', case['input'])):
            case['known_gap'] = 'approved from a proposal; the import rules do not give this answer'
        cases.append(case)
    if cases:
        data['sources'][source] = {'group': 'confirmed', 'ticket': ticket, 'decided': decided,
                                   'ref': os.path.relpath(os.path.abspath(review_path), REPO_DIR),
                                   'says': 'Proposals of a model that the owner approved one by one'}
        data['cases'] += cases
        save_fixture(data, fixture_path)
    return len(cases)


def fixture_text(data):
    """The fixture as it is kept: one source and one case a line."""
    def line(value):
        return json.dumps(value, ensure_ascii=False)
    comment = ',\n'.join(f'  {line(text)}' for text in data['_comment'])
    sources = ',\n'.join(f'  {line(key)}: {line(value)}' for key, value in data['sources'].items())
    cases = ',\n'.join(f'  {line(case)}' for case in data['cases'])
    return f'{{\n "_comment": [\n{comment}\n ],\n "sources": {{\n{sources}\n }},\n "cases": [\n{cases}\n ]\n}}\n'


def save_fixture(data, path):
    with open(path, 'w', encoding='utf-8') as handle:
        handle.write(fixture_text(data))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    for name in ('score', 'propose'):
        command = commands.add_parser(name)
        command.add_argument('run', help='name of the run; the same name goes on with it')
        command.add_argument('--cap', type=float, default=DAILY_CAP, help='neurons a day, over all runs')
        if name == 'propose':
            command.add_argument('csv', help='places, with the columns of the Overture extract')
    command = commands.add_parser('accept')
    command.add_argument('review')
    command.add_argument('--ticket', required=True)
    command.add_argument('--decided', required=True, help='the day the owner approved them, YYYY-MM-DD')
    args = parser.parse_args(argv)
    if args.command == 'accept':
        print(accept(args.review, args.ticket, args.decided), 'cases added')
        return
    out = os.path.join(RUNS_DIR, args.run)
    try:
        if args.command == 'score':
            with open(FIXTURE_PATH, encoding='utf-8') as handle:
                data = json.load(handle)
            cases = scored_cases(data['cases'])
            places = [{'id': case['id'], **{k: case['input'].get(k) for k in ('name', 'category', 'country')}} for case in cases]
            text = score_text(cases, run(places, f'{out}.jsonl', cloudflare(), args.cap), data['sources'])
            with open(f'{out}.md', 'w', encoding='utf-8') as handle:
                handle.write(f'# {args.run}: {MODEL} against the owner\'s decisions\n\n{text}')
            print(text)
        else:
            places = read_places(args.csv)
            kept = write_review(places, run(places, f'{out}.jsonl', cloudflare(), args.cap), f'{out}.tsv')
            print(f'{kept} proposals of {len(places)} places to review in {out}.tsv')
    except CapReached as stop:
        raise SystemExit(f'Stopped. {stop}. Run the same command tomorrow to go on.') from None
    except CallFailed as error:
        raise SystemExit(f'Cloudflare refused: {error}. What was answered is kept; run the same command to go on.') from None
    print(f'{used_today(RUNS_DIR):.0f} neurons used today')


if __name__ == '__main__':
    main()
