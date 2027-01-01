"""KAN-714. A monastery is a place to visit, not only a church.

Overture files most monasteries as `church_cathedral` or `religious_organization`,
which we map to `church` alone, so Alcobaça was missing from Landmarks. The owner's
rule (2027-01-01): every old monastery is a Landmark and a Historic site, and stays a
church. A community of today (nuns, a Buddhist temple) is a church only.

The name says it is a monastery. What OpenStreetMap records about the same monastery,
close by and under one of its names, decides its age when it says anything; without it, a name that points to a community
of today gets nothing: no type is better than a wrong one.
"""
from __future__ import annotations

import re

import landmark_identity as li
from classify_and_load import normalize_text

TYPES = ('historical_landmark', 'heritage_landmark')
# What a monastery is saved as. A hotel, a street or a shop named after one is none of these.
FROM_TYPES = frozenset({'church', 'museum', *TYPES})
OLD_BEFORE = 1900
SAME_PLACE_M = 150

WORD = r'(?:mosteiro|monasterio|monastero|monastere|monastery|monestir|abadia|abbazia|abbaye|abbey|abtei|kloster|klooster)'
# "Igreja do Mosteiro de Grijó" is the monastery's church. "Igreja de Mosteiro" is the
# church of a village called Mosteiro, so a bare "de" does not lead to the word.
LEAD = (r'(?:(?:real|royal|antigo|antiguo|antigua|ancien|ancienne|old|former|ruinas|ruines|ruins|igreja|iglesia|'
        r'eglise|chiesa|church|capela|capilla|chapelle|cappella|claustro|cloitre|e|y|et|and|do|del|de la|de l|du|of|of the|the|l) )*')
STARTS = re.compile(rf'^{LEAD}{WORD} \S')
ENDS = re.compile(r'\S (?:monastery|abbey|kloster|klooster|abtei)$')
OF_TODAY = re.compile(r'\b(?:budista|buddhist|bouddhiste|buddista|zen|hindu|krishna|ortodox\w*|orthodox\w*|orthodoxe|'
                      r'templario\w*|clarissas|clarisas|clarisses|clarisse|carmel\w*|irmas|hermanas|soeurs|suore|sisters|'
                      r'concepcionistas|conceptionists|visitacao|visitacion|visitation|visitandines|pio x\w*|pius x\w*|'
                      r'monjas|comunidade|comunidad|communaute)\b')
NOT_OLD = frozenset({'no', 'memorial', 'wayside_cross', 'wayside_shrine'})


def named(name):
    """Whether the name is a monastery's own, not a place called after one."""
    text = normalize_text(name or '')
    return bool(STARTS.search(text) or ENDS.search(text))


def own_words(name):
    """What tells one monastery from another: its name without "mosteiro", "igreja", "de"…"""
    return {w for w in normalize_text(name or '').split()
            if len(w) > 1 and w not in li.KIND_WORDS and w not in li.FILLER and not re.fullmatch(WORD, w)}


def same_name(name, row):
    """Whether an OpenStreetMap row has this name, in any of the names it records.
    Two monasteries can stand side by side, so distance alone links nothing."""
    text, mine = normalize_text(name or ''), own_words(name)
    tags = row.get('tags') or {}
    others = [row['name']] + [part for key, value in tags.items()
                              if key in ('alt_name', 'official_name', 'old_name') or key.startswith('name:')
                              for part in value.split(';')]
    for other in others:
        theirs = own_words(other)
        # "Mosteiro de Alcobaça" is "Mosteiro de Santa Maria de Alcobaça".
        if normalize_text(other or '') == text or (mine and theirs and (mine <= theirs or theirs <= mine)):
            return True
    return False


def built(tags):
    """The year OpenStreetMap gives, as the start of it ("C12" is 1100), or None."""
    text = tags.get('start_date') or ''
    year = re.search(r'\d{4}', text)
    if year:
        return int(year[0])
    century = re.search(r'\bC(\d{1,2})\b', text)
    return (int(century[1]) - 1) * 100 if century else None


def age(tags):
    """'old', 'new' or None when OpenStreetMap does not say. A date beats every other tag."""
    year = built(tags)
    if year is not None:
        return 'old' if year < OLD_BEFORE else 'new'
    if tags.get('historic', 'no') not in NOT_OLD or tags.get('heritage', 'no') != 'no':
        return 'old'
    return None


def types_to_add(place, osm_rows, metres):
    """The types a served place lacks, [] when it is not an old monastery.

    `osm_rows` are the town's OpenStreetMap places with their `tags`; `metres` measures two rows."""
    if place['type'] not in FROM_TYPES or not named(place['name']):
        return []
    beside = sorted((r for r in osm_rows if named(r['name']) and metres(place, r) <= SAME_PLACE_M
                     and same_name(place['name'], r)),
                    key=lambda r: metres(place, r))
    known = next((a for r in beside if (a := age(r.get('tags') or {}))), None)
    if known == 'new' or (known is None and OF_TODAY.search(normalize_text(place['name']))):
        return []
    return [t for t in TYPES if t != place['type']]
