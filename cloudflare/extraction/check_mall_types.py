"""
KAN-523. A centre's type table must agree with the person's rulings.

`mall_lists/<centre>_types.tsv` is derived by resolve_mall_types.py, which puts
a ruling in `tenant_type_overrides.json` above every other row of evidence. A
table written before a ruling existed keeps the old answer: UBBO's, from
October, held twelve lines that contradicted a ruling, and the same had been
found and fixed by hand for three other centres (KAN-517). This is the check
that makes it a failing test instead of an audit.

  check_mall_types.py                      every table; exit 1 on a contradiction
  check_mall_types.py --fix                rewrite the contradicting lines from
                                           the rulings, as resolve would have
  check_mall_types.py --fix --list ubbo_stores.txt --slug ubbo
                                           also add a listed unit a ruling covers
                                           that the table has no line for

Offline and read-only without --fix: no D1, no OSM, no API.
"""
from __future__ import annotations

import argparse
import glob
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import mall_tenants  # noqa: E402
from resolve_mall_types import LISTS_DIR, fold, load_overrides  # noqa: E402

COLUMNS = ('name', 'poi_type', 'store_kind', 'extra_types', 'evidence')
RULED = 'ruled by a person'


def read_table(path):
    """(header lines, rows). A row is a dict keyed by COLUMNS."""
    header, rows = [], []
    with open(path, encoding='utf-8') as handle:
        for line in handle:
            line = line.rstrip('\n')
            if line.startswith('#') or line.startswith('name\t'):
                header.append(line)
                continue
            rows.append(dict(zip(COLUMNS, line.split('\t'))))
    return header, rows


def write_table(path, header, rows):
    with open(path, 'w', encoding='utf-8') as handle:
        for line in header:
            handle.write(line + '\n')
        for row in rows:
            handle.write('\t'.join(row[c] for c in COLUMNS) + '\n')


def held(row):
    """What a row says, in the shape a ruling has: (types, store_kind)."""
    types = (row['poi_type'],) + tuple(t for t in row['extra_types'].split(',') if t)
    return types, (row['store_kind'] or None)


def ruled_row(name, ruling):
    """The line resolve_mall_types.write_table writes for a ruled unit."""
    (types, kind) = ruling
    return {'name': name, 'poi_type': types[0], 'store_kind': kind or '',
            'extra_types': ','.join(types[1:]), 'evidence': RULED}


def contradictions(rows, overrides):
    """Rows whose types differ from the ruling on the same name."""
    out = []
    for row in rows:
        ruling = overrides.get(fold(row['name']))
        if ruling is not None and held(row) != (tuple(ruling[0]), ruling[1]):
            out.append((row, ruling))
    return out


def fix_rows(rows, overrides, tenants=None):
    """Rows with every contradiction rewritten from its ruling and, given the
    operator's list, a line for each listed unit a ruling covers but the table
    lacks, placed by the list's order."""
    fixed = []
    for row in rows:
        ruling = overrides.get(fold(row['name']))
        fixed.append(ruled_row(row['name'], ruling)
                     if ruling is not None and held(row) != (tuple(ruling[0]), ruling[1]) else row)
    if tenants is None:
        return fixed
    # Existing lines keep their place. A ruled unit the table lacks goes after
    # the line of the unit before it in the operator's list, so the diff holds
    # only what changed. A table line the list no longer names stays: removing
    # a unit is a person's call (decisions.md), not this tool's.
    present = {}
    for index, row in enumerate(fixed):
        present.setdefault(fold(row['name']), []).append(index)
    seen = {}
    after = -1
    inserts = []
    for name in tenants:
        key = fold(name)
        nth = seen.get(key, 0)
        seen[key] = nth + 1
        if nth < len(present.get(key, [])):
            after = present[key][nth]
        elif key in overrides:
            inserts.append((after, ruled_row(name, overrides[key])))
    # Highest position first, so one insert never shifts another's target; the
    # list is reversed before the stable sort so additions that share a position
    # end up in the list's order.
    for after, new_row in sorted(reversed(inserts), key=lambda pair: -pair[0]):
        fixed.insert(after + 1, new_row)
    return fixed


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument('--fix', action='store_true', help='rewrite contradicting lines from the rulings')
    parser.add_argument('--list', help='operator list in mall_lists/, to add ruled units the table lacks')
    parser.add_argument('--slug', help='the table to fix with --list (mall_lists/<slug>_types.tsv)')
    args = parser.parse_args(argv)
    if bool(args.list) != bool(args.slug):
        parser.error('--list and --slug go together')

    overrides = load_overrides()
    left = 0
    for path in sorted(glob.glob(os.path.join(LISTS_DIR, '*_types.tsv'))):
        slug = os.path.basename(path)[:-len('_types.tsv')]
        header, rows = read_table(path)
        bad = contradictions(rows, overrides)
        tenants = None
        if args.list and slug == args.slug:
            tenants = [n for n, _ in mall_tenants.read_tenant_list(os.path.join(LISTS_DIR, args.list))]
        if args.fix and (bad or tenants is not None):
            write_table(path, header, fix_rows(rows, overrides, tenants))
            print(f'{slug}: fixed {len(bad)} line(s)')
            continue
        for row, ruling in bad:
            print(f'{slug}: {row["name"]}: table {held(row)}, ruling {(tuple(ruling[0]), ruling[1])}')
        left += len(bad)
    if left:
        print(f'{left} line(s) contradict a ruling. Run with --fix.')
    return 1 if left else 0


if __name__ == '__main__':
    raise SystemExit(main())
