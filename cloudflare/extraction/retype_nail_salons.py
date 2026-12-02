"""
KAN-543. Nail places filed as generic `salon` -> `nail_salon`.

Overture files most nail studios under `beauty_salon`, which
overtureCategories.json maps to `salon`, so a nail-salon task never found them
(1,041 salon rows with a nail word in the name against 317 filed correctly).

THE RULE (owner, 2026-11-28, and the ticket)

  A row typed `salon` whose NAME says nails — "nail(s)", "unha(s)", "manicure",
  as a word or inside a compound like "RakeNails" — gets `nail_salon`.
  "Estética" or "beauty" alone never does: those stay `salon`, and
  "barbearia" is a barber, not this. Only the name decides; nothing is guessed
  from the category.

  * primary `salon`, name has no hair word  -> nail_salon replaces salon
  * primary `salon`, name also says hair    -> nail_salon first, salon kept
                                               (a genuine two-service place)
  * another primary (hairdresser, tattoo)   -> its own type stays first;
                                               nail_salon replaces the salon type
  * nail_salon already the primary          -> the redundant salon type goes,
                                               unless the name says hair

Not matched, on purpose: `Cunha` (a surname that contains "unha"), `Comunhas`,
`Barunhas`, and "Pedicure" alone, which is podology as often as nails.

  python3 cloudflare/extraction/retype_nail_salons.py > cloudflare/migrations/0117_kan543_nail_salons.sql
  (cd cloudflare && npx wrangler d1 execute brush-poi-registry --remote --file=migrations/0117_kan543_nail_salons.sql)

Read-only against D1. The SQL it prints replaces a row's types by id and is
idempotent: a second run finds nothing left to change. No row is created or
deleted.
"""
from __future__ import annotations

import argparse
import datetime
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

PAGE = 400

NAIL = re.compile(r'nail|(?<![a-z])unhas?(?![a-z])|manicur')
HAIR = re.compile(r'cabeleir|hair|cabelo|barbearia|barbeiro|barber')


def plain(name: str) -> str:
    """Lower case, accents off, everything else left where it is: the word
    boundaries in NAIL need the real neighbouring characters."""
    return ''.join(c for c in unicodedata.normalize('NFKD', (name or '').lower())
                   if not unicodedata.combining(c))


def says_nails(name: str) -> bool:
    return bool(NAIL.search(plain(name)))


def says_hair(name: str) -> bool:
    return bool(HAIR.search(plain(name)))


def classify(name: str, types: list[str]):
    """The row's types after the retype, primary first, or None for no change.
    `types` is the current list in rank order."""
    if 'salon' not in types or not says_nails(name):
        return None
    hair = says_hair(name)
    primary = types[0]
    rest = [t for t in types if t not in ('salon', 'nail_salon', primary)]
    if primary == 'salon':
        return ['nail_salon'] + (['salon'] if hair else []) + rest
    if primary == 'nail_salon':
        if hair:
            return None
        return ['nail_salon'] + rest
    return [primary, 'nail_salon'] + rest


def statements(overture_id: str, name: str, types: list[str], date: str):
    """The SQL for one row, or [] when nothing changes."""
    final = classify(name, types)
    if final is None or final == types:
        return []
    out = []
    if final[0] != types[0]:
        out.append(f"UPDATE overture_poi SET primary_poi_type = '{final[0]}', updated_at = '{date}' "
                   f"WHERE overture_id = '{overture_id}';  -- {' '.join(name.split())}")
    out.append(f"DELETE FROM overture_poi_type WHERE overture_id = '{overture_id}';")
    values = ', '.join(f"('{overture_id}', '{t}', {rank})" for rank, t in enumerate(final))
    out.append(f"INSERT INTO overture_poi_type (overture_id, poi_type, rank) VALUES {values};")
    return out


def parse_types(joined: str) -> list[str]:
    """'hairdresser:0,salon:1' -> ['hairdresser', 'salon'], in rank order."""
    pairs = [part.rsplit(':', 1) for part in (joined or '').split(',') if part]
    return [t for t, _ in sorted(pairs, key=lambda p: int(p[1]))]


def candidates(query):
    """Overture rows typed salon whose name could say nails, paged by id."""
    where = ("(LOWER(p.name) LIKE '%nail%' OR LOWER(p.name) LIKE '%unha%' OR LOWER(p.name) LIKE '%manicur%') "
             "AND EXISTS (SELECT 1 FROM overture_poi_type s WHERE s.overture_id = p.overture_id AND s.poi_type = 'salon')")
    last = ''
    while True:
        rows = query(
            "SELECT p.overture_id AS id, p.name AS name, "
            "(SELECT group_concat(t.poi_type || ':' || t.rank) FROM overture_poi_type t "
            "WHERE t.overture_id = p.overture_id) AS types "
            f"FROM overture_poi p WHERE {where} AND p.overture_id > '{last}' "
            f"ORDER BY p.overture_id LIMIT {PAGE}")
        yield from rows
        if len(rows) < PAGE:
            return
        last = rows[-1]['id']


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument('--date', default=datetime.date.today().isoformat())
    args = parser.parse_args(argv)

    from analyse_poi_candidates import query
    body, changed, seen = [], 0, 0
    for row in candidates(query):
        seen += 1
        sql = statements(row['id'], row['name'], parse_types(row['types']), args.date)
        if sql:
            changed += 1
            body.extend(sql)
    print(f'-- KAN-543. {changed} Overture rows typed `salon` whose name says nails become `nail_salon`.')
    print('-- Rule and exclusions: extraction/retype_nail_salons.py. Idempotent; nothing created or deleted.')
    print('\n'.join(body))
    print(f'read {seen} candidate rows, retyped {changed}', file=sys.stderr)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
