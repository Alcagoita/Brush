"""KAN-609. The local-language name for a place a new town names in English.

A town's language is its region's where a country has several, else the
country's one language (owner, 2026-12-15). A name already in that language is
left alone. For an English one: the recorded name (OpenStreetMap, then
Wikidata), else a translation of the descriptive word, only where the rest of
the name cannot be English. Any doubt keeps the name as it came.
"""
from __future__ import annotations

import json
import os
import re

import wikidata_native_names as wikidata
from detect_english_names import HERITAGE_TYPES, PLACE_WORDS, english_place_words, looks_like_a_business
from translate_place_names import ADJECTIVES

SRC = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src')
MATCH_M = 100

# Only words with one plain rendering. A language not listed here gets
# recorded names and no translation.
WORDS = {
    'es': {
        'church': 'Iglesia', 'chapel': 'Capilla', 'hermitage': 'Ermita', 'monastery': 'Monasterio',
        'convent': 'Convento', 'sanctuary': 'Santuario', 'basilica': 'Basílica', 'cathedral': 'Catedral',
        'castle': 'Castillo', 'fortress': 'Fortaleza', 'tower': 'Torre', 'palace': 'Palacio',
        'bridge': 'Puente', 'museum': 'Museo', 'fountain': 'Fuente', 'square': 'Plaza',
        'viewpoint': 'Mirador', 'cemetery': 'Cementerio', 'park': 'Parque', 'garden': 'Jardín',
        'beach': 'Playa', 'monument': 'Monumento', 'lighthouse': 'Faro',
    },
    'pt': {
        'church': 'Igreja', 'chapel': 'Capela', 'hermitage': 'Ermida', 'monastery': 'Mosteiro',
        'convent': 'Convento', 'sanctuary': 'Santuário', 'cathedral': 'Sé',
    },
}
# What the rest of a name must start with to be certainly not English.
SAINTS = {
    'es': ('san ', 'santa ', 'santo ', 'santiago', 'nuestra senora'),
    'pt': ('sao ', 'santa ', 'santo ', 'nossa senhora'),
}
# Spanish takes a bare "de" before a town's name; Portuguese often does not
# ("do Porto"), so there the town's name is not an anchor.
TOWN_ANCHORS = frozenset({'es'})
NOT_IN_A_NAME = frozenset({'of', 'the', 'and', 'parish', 'royal', 'stone', 'ruins', *ADJECTIVES,
                           *(word for phrase in PLACE_WORDS for word in phrase.split())})
# After the saint: one name, at most joined by "de" and the like. More words
# than that may be an English description, so the name stays as it is.
ONE_NAME = re.compile(
    r'^(?:(?:(?:de|del|da|do|das|dos|la|las|los) )*[a-z0-9]+(?: (?:de|del|da|do) (?:(?:la|las|los) )?[a-z0-9]+)?)?$')


def _load(name):
    with open(os.path.join(SRC, name), encoding='utf-8') as handle:
        return json.load(handle)


def language_of(country_code, region):
    by_region = _load('regionLanguages.json').get(region or '')
    if by_region:
        return by_region
    languages = _load('countryLanguages.json').get(country_code or '') or []
    return languages[0] if len(languages) == 1 else None


def in_english(row):
    return (row['type'] in HERITAGE_TYPES and bool(english_place_words(row['name'])[0])
            and not looks_like_a_business(row['name']))


def translate(name, language, town_name):
    words = WORDS.get(language)
    if not words:
        return None
    for pattern in (r'^(?P<word>\w+) (?:of )?(?P<rest>.+)$', r'^(?P<rest>.+) (?P<word>\w+)$'):
        found = re.match(pattern, name.strip(), re.IGNORECASE)
        if not found or found['word'].lower() not in words:
            continue
        rest = found['rest'].strip()
        folded = wikidata.fold(rest)
        saint = next((s for s in SAINTS.get(language, ()) if folded.startswith(s)), None)
        anchored = (language in TOWN_ANCHORS and folded == wikidata.fold(town_name)) or (
            saint is not None and bool(ONE_NAME.match(folded[len(saint):].strip())))
        if anchored and not (set(folded.split()) & (NOT_IN_A_NAME | set(words))) and "'s" not in rest:
            return f"{words[found['word'].lower()]} de {rest}"
    return None


def from_osm(row, outings, language):
    """The one local name OpenStreetMap records for this very place, or None."""
    wanted = wikidata.fold(row['name'])
    answers = set()
    for item in outings:
        tags = item['tags']
        if wikidata.metres(row['lat'], row['lng'], item['lat'], item['lng']) > MATCH_M:
            continue
        if wanted not in (wikidata.fold(tags.get('name')), wikidata.fold(tags.get('name:en'))):
            continue
        local = tags.get(f'name:{language}')
        if not local and wanted == wikidata.fold(tags.get('name:en')):
            local = tags.get('name')   # OpenStreetMap's `name` is the name on the ground
        local = (local or '').strip()
        if local and wikidata.fold(local) != wanted and not english_place_words(local)[0]:
            answers.add(local)
    return answers.pop() if len(answers) == 1 else None


def from_wikidata(rows, language, cache_dir):
    """{row id: local name} for the rows Wikidata records, by exact name."""
    try:
        cells = {cell for row in rows for cell in wikidata.cells_near(row['lat'], row['lng'])}
        boxes = {cell: wikidata.fetch_cell(*cell, cache_dir, lang=language) for cell in sorted(cells)}
    except SystemExit as stop:   # its 429: the step fails and runs again later
        raise RuntimeError(str(stop)) from stop
    out = {}
    for row in rows:
        items = [i for cell in wikidata.cells_near(row['lat'], row['lng']) for i in boxes[cell]]
        item, _ = wikidata.match(row, items)
        if item:
            out[row['id']] = item['pt']
    return out
