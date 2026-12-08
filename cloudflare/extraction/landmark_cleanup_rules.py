"""
KAN-571. What the KAN-461 identity rule does not see in the landmark rows already in D1.

Three groups, each decided from reviewed data in `docs/kan-571/landmark-cleanup-rules.json`,
never from a guess:

  * alias / misplaced: one real landmark under other names (other languages, typos) is a
    duplicate when it is near the kept row; the same names far from it are a pin in the wrong
    place. The kept row's own coordinates are read from the data (the context snapshot), so
    the file holds no coordinates. No kept row in the data → nothing is removed;
  * non-landmarks: name patterns, each with a category and a reason. Applied only to
    historical_landmark and viewpoint rows.

A decision carries its category (`cat`). The owner approves categories in the rules file; the
emit filter 'reviewed' applies only the approved ones. Nothing here deletes a row.
"""
from __future__ import annotations

import json
import os
import re

import landmark_identity as li

RULES_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
                          'docs', 'kan-571', 'landmark-cleanup-rules.json')
NON_LANDMARK_TYPES = {'historical_landmark', 'viewpoint'}
# Decisions of the KAN-461 rule keep their own category, so 'reviewed' can tell them apart.
LEGACY_SAFE, LEGACY_OTHER = 'kan461-safe', 'kan461-other'


def folded(name):
    return ' '.join(li.fold(name))


def load_rules(path=RULES_PATH):
    data = json.load(open(path, encoding='utf-8'))
    anchors = []
    for a in data['anchors']:
        anchors.append({**a, 'variants': {folded(n) for n in a['names']} - {''}})
    patterns = [{**p, 'compiled': re.compile(p['regex'], 0 if p.get('case_sensitive') else re.I)} for p in data['non_landmark']]
    names = {}
    for block in data.get('non_landmark_names') or []:
        for n in block['names']:
            names.setdefault(folded(n), (block['cat'], block['why'], block['id']))
    st = data.get('second_types') or {}
    second = {'lead': {w: kind for kind, words in (st.get('lead') or {}).items() for w in words},
              'skip_prefix': tuple(st.get('skip_prefix') or ()), 'hold_names': set(st.get('hold_names') or ()),
              'hold_prefix': tuple(st.get('hold_prefix') or ()), 'hold_exact': set(st.get('hold_exact') or ())}
    return {'approved': {k for k, v in data['approved'].items() if v}, 'anchors': anchors, 'patterns': patterns,
            'second': second, 'names': names}


RULES = load_rules()


def keeper_index(rows, rules=None):
    rules = rules or RULES
    """{anchor id: its kept row, or None} over every row of the snapshot."""
    by_id = {r['id']: r for r in rows}
    return {a['id']: by_id.get(a['keeper']) for a in rules['anchors']}


def anchor_decisions(rows, keepers, rules=None):
    """[(row, cat, why, keeper_id)] for rows named as one of an anchor's variants."""
    rules = rules or RULES
    out = []
    for row in rows:
        name = folded(row['name'])
        for a in rules['anchors']:
            keep = keepers.get(a['id'])
            if keep is None or row['id'] == keep['id'] or name not in a['variants']:
                continue
            away = li.metres(row, keep)
            if away <= a['radius_m']:
                out.append((row, 'alias', f'same landmark as "{keep["name"]}" ({away:.0f} m)', keep['id']))
            else:
                out.append((row, 'misplaced', f'named for "{keep["name"]}" but {away / 1000:.1f} km from it', keep['id']))
            break
    return out


def non_landmark(row, rules=None):
    """(cat, why, pattern id) of the first reviewed pattern the name matches, else None."""
    rules = rules or RULES
    if row.get('type') not in NON_LANDMARK_TYPES:
        return None
    name = row['name'] or ''
    text = folded(name)
    for p in rules['patterns']:
        if p['compiled'].search(text if p.get('folded') else name):
            return p['cat'], p['why'], p['id']
    return (rules.get('names') or {}).get(text)


def second_type(row, rules=None):
    """KAN-572: (type, held) for a landmark row whose name starts with another type's word, else None.

    The row keeps landmark as its primary type; the answer is the second type to add. `held` is True for
    a name that looks like the word but is a town or another kind of place: it gets nothing (doubt means skip)."""
    second = (rules or RULES)['second']
    if row.get('type') != 'historical_landmark':
        return None
    text = folded(row['name'] or '')
    kind = second['lead'].get(text.split(' ')[0]) if text else None
    if kind is None or text.startswith(second['skip_prefix']):
        return None
    # A held name holds as a whole leading phrase: "Ponte de Lima - Portugal" is the town too,
    # "Ponte Romana" is not (a plain `startswith` would also catch "Ponte de Limassol").
    held_name = any(text == h or text.startswith(h + ' ') for h in second['hold_names'])
    return kind, held_name or text in second['hold_exact'] or text.startswith(second['hold_prefix'])


def approved(cat, rules=None):
    return cat in (rules or RULES)['approved']
