"""
KAN-546. A cuisine for every restaurant inside a shopping centre.

A task like "eat sushi" finds a restaurant by `food_cuisine`. The 156 restaurants
inside the reconciled centres (curated rows, `origin_source = 'mall_directory'`)
had none, so no cuisine task ever reached them.

THE ORDER OF EVIDENCE, STRONGEST FIRST — nothing is guessed

  1. THE CHAIN        the same name is already served elsewhere with a cuisine.
                      Taken only when at least MIN_ROWS of those rows carry one
                      and one value holds at least TWO_THIRDS of them, so a
                      homonym ("Lusitania", "The Cut") or a split chain
                      ("Portugália": portuguese and tapas) is not answered.
  2. THE SAME BRAND   a name that starts with an answered chain's name
                      ("Pizza Hut Delivery" after "Pizza Hut").
  3. A NAME WORD      the dish or style is in the name: poke, kebab, burger,
                      pizza, sushi, ramen… A short, reviewed list (NAME_WORDS).
                      A name that states two different cuisines is not answered.
  4. THE OWNER        everything else is listed in the report and left alone.

Values come from the vocabulary Overture already serves (SERVED_CUISINES), so a
cuisine task and the KAN-344 groups match them like any other row. Normalising
the name first (`classify_and_load.normalize_text`) means "VITAMINAS" and
"Vitaminas", "Poké House" and "Poke House" are one decision.

  python3 cloudflare/extraction/mall_restaurant_cuisine.py \\
      --report docs/kan-546/mall-restaurant-cuisine.md > cloudflare/migrations/0118_kan546_mall_cuisine.sql

Read-only against D1. The SQL is `INSERT OR IGNORE` on the attribute's primary
key, so a second run adds nothing and a cuisine set by hand is never replaced.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

MIN_ROWS = 3
TWO_THIRDS = 2 / 3
BATCH = 100

SERVED_CUISINES = frozenset((
    'african', 'american', 'argentine', 'asian', 'asian_fusion', 'barbecue', 'bbq', 'brazilian',
    'breakfast_and_brunch', 'burger', 'chicken', 'chinese', 'delicatessen', 'doner_kebab', 'empanadas',
    'european', 'french', 'greek', 'halal', 'hawaiian', 'healthy', 'hot_dog', 'indian', 'italian',
    'japanese', 'korean', 'latin_american', 'lebanese', 'mediterranean', 'mexican', 'middle_eastern',
    'noodles', 'pancake', 'peruvian', 'pizza', 'poke', 'portuguese', 'salad', 'sandwich', 'seafood',
    'soup', 'spanish', 'steak', 'sushi', 'taco', 'tapas', 'texmex', 'thai', 'turkish', 'vegan',
    'vegetarian', 'vietnamese',
))

# Reviewed. Each pattern runs on the plain, accent-free name.
NAME_WORDS = (
    (r'\bpok[eé]\b', 'poke'),
    (r'kebab|shoarma|shawarma|gyros|d[oö]ner', 'doner_kebab'),
    (r'burger|hamburg', 'burger'),
    (r'pizza|pizzaria|pizzeria', 'pizza'),
    (r'sushi', 'sushi'),
    (r'ramen|noodle', 'noodles'),
    (r'\bsopas?\b|\bsoup\b', 'soup'),
    (r'francesinha', 'portuguese'),
    (r'\bfrango\b', 'chicken'),
    (r'empanadas', 'empanadas'),
    (r'\boriental\b|\basiatico\b', 'asian'),
    (r'bitoque|bifana|leitao|bacalhau', 'portuguese'),
)


def plain(name: str) -> str:
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFKD', (name or '').lower())
                   if not unicodedata.combining(c))


def key_of(name: str) -> str:
    from classify_and_load import normalize_text
    return normalize_text(name) or name.strip().lower()


def chain_cuisine(counts):
    """(cuisine, evidence) from a name's served cuisines, or None.
    `counts` maps cuisine -> rows carrying it."""
    counts = {c: n for c, n in counts.items() if c in SERVED_CUISINES}
    total = sum(counts.values())
    if total < MIN_ROWS:
        return None
    cuisine, top = max(counts.items(), key=lambda kv: (kv[1], kv[0]))
    if top / total < TWO_THIRDS:
        return None
    return cuisine, f'served elsewhere: {cuisine} on {top} of {total} rows with a cuisine'


def name_word(name: str):
    """A cuisine the name states, or None. A name that states two different
    ones ("Panela da Sopa / Dom Bacalhau": soup and cod) is the owner's."""
    text = plain(name)
    found = {}
    for pattern, cuisine in NAME_WORDS:
        if re.search(pattern, text):
            found.setdefault(cuisine, pattern)
    if len(found) != 1:
        return None
    cuisine, pattern = next(iter(found.items()))
    return cuisine, f'name word /{pattern}/'


def same_brand(key: str, answered: dict):
    """The answered chain whose name this one starts with, longest first."""
    for other in sorted(answered, key=len, reverse=True):
        if other != key and key.startswith(other + ' '):
            cuisine, _ = answered[other]
            return cuisine, f'same brand as "{other}"'
    return None


def resolve(keys, served):
    """{key: (cuisine, evidence)} for what the evidence settles; the rest is
    the owner's. `served` maps key -> Counter of cuisine -> rows."""
    answered = {}
    for key in keys:
        found = chain_cuisine(served.get(key, {}))
        if found:
            answered[key] = found
    out = dict(answered)
    for key in keys:
        if key in out:
            continue
        found = same_brand(key, answered) or name_word(key)
        if found:
            out[key] = found
    return out


def statements(rows, resolved, date):
    """INSERT OR IGNORE per mall row whose name is resolved."""
    out = []
    for row in rows:
        found = resolved.get(key_of(row['name']))
        if found:
            cuisine, _ = found
            out.append(f"INSERT OR IGNORE INTO curated_poi_attribute (poi_id, dimension, value) "
                       f"VALUES ('{row['poi_id']}', 'food_cuisine', '{cuisine}');"
                       f"  -- {' '.join(row['name'].split())}")
    return out


def report(rows, resolved):
    by_key = defaultdict(list)
    for row in rows:
        by_key[key_of(row['name'])].append(row)
    lines = ['# KAN-546 — cuisine for mall restaurants', '',
             f'{len(rows)} restaurants in {len(by_key)} distinct names; '
             f'{sum(len(by_key[k]) for k in resolved)} rows in {len(resolved)} names answered by evidence.', '',
             '## Answered', '', '| name | rows | cuisine | evidence |', '|---|---:|---|---|']
    for key in sorted(resolved):
        cuisine, evidence = resolved[key]
        lines.append(f'| {by_key[key][0]["name"]} | {len(by_key[key])} | {cuisine} | {evidence} |')
    left = sorted(k for k in by_key if k not in resolved)
    lines += ['', '## For the owner — nothing guessed', '',
              f'{sum(len(by_key[k]) for k in left)} rows in {len(left)} names. Tell me the cuisine '
              '(from the served list) and I add it.', '', '| name | rows |', '|---|---:|']
    lines += [f'| {by_key[k][0]["name"]} | {len(by_key[k])} |' for k in left]
    return '\n'.join(lines) + '\n'


def load(query):
    rows = query(
        "SELECT c.poi_id, c.name FROM curated_poi c WHERE c.status = 'active' AND c.origin_source = 'mall_directory' "
        "AND (c.primary_poi_type = 'restaurant' OR EXISTS (SELECT 1 FROM curated_poi_attribute x "
        "WHERE x.poi_id = c.poi_id AND x.dimension = 'poi_type' AND x.value = 'restaurant')) "
        "AND NOT EXISTS (SELECT 1 FROM curated_poi_attribute f WHERE f.poi_id = c.poi_id AND f.dimension = 'food_cuisine') "
        "ORDER BY c.name")
    keys = sorted({key_of(r['name']) for r in rows})
    served = defaultdict(Counter)

    def esc(s):
        return s.replace("'", "''")

    for i in range(0, len(keys), BATCH):
        inlist = ','.join("'" + esc(k) + "'" for k in keys[i:i + BATCH])
        for table, attr, ident, extra in (
            ('overture_poi', 'overture_poi_attribute', 'overture_id', ''),
            ('curated_poi', 'curated_poi_attribute', 'poi_id',
             "AND p.status = 'active' AND COALESCE(p.origin_source, '') != 'mall_directory'"),
        ):
            for r in query(
                f"SELECT p.dedupe_name AS k, a.value AS v, count(*) AS n FROM {table} p "
                f"JOIN {attr} a ON a.{ident} = p.{ident} AND a.dimension = 'food_cuisine' "
                f"WHERE p.dedupe_name IN ({inlist}) {extra} GROUP BY 1, 2"):
                served[r['k']][r['v']] += r['n']
    return rows, keys, served


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument('--date', default=None)
    parser.add_argument('--report', help='write the review report here')
    args = parser.parse_args(argv)

    from analyse_poi_candidates import query
    rows, keys, served = load(query)
    resolved = resolve(keys, served)
    sql = statements(rows, resolved, args.date)
    print(f'-- KAN-546. food_cuisine for {len(sql)} restaurants inside shopping centres, from evidence only.')
    print('-- Rule: extraction/mall_restaurant_cuisine.py. INSERT OR IGNORE: idempotent, never replaces a cuisine.')
    print('\n'.join(sql))
    if args.report:
        with open(args.report, 'w', encoding='utf-8') as handle:
            handle.write(report(rows, resolved))
    print(f'{len(rows)} rows; {len(sql)} answered; {len(rows) - len(sql)} left for the owner', file=sys.stderr)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
