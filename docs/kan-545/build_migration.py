"""
KAN-545. Independent OSM restaurants (tiers A + B, 112 rows) into curated_poi.

Owner, 2026-12-02: all 112 are valid unless already in the DB (none is: no
osm id in curated_poi, none on the rejection list). The one exception is a
restaurant without a cuisine: owner, same day, write it with the type its
name states, else portuguese.

Cuisine comes from the OSM `cuisine` tag only. Every value the app already
serves (SERVED_CUISINES of KAN-546) is written; the rest (pasta, crepe,
coffee_shop...) is dropped. Two spellings are mapped to the served value:
kebab -> doner_kebab, italian_pizza -> pizza, and OSM's `regional` (in
Portugal, regional Portuguese food) -> portuguese.

    python3 docs/kan-545/build_migration.py > cloudflare/migrations/0119_kan545_osm_restaurants.sql
    python3 docs/kan-545/build_migration.py fastfood > cloudflare/migrations/0120_kan545_osm_fastfood.sql
    python3 docs/kan-545/build_migration.py tierd > cloudflare/migrations/0121_kan545_osm_tier_d.sql

Writes the batch's no-cuisine doc alongside. 0120/0121 as applied predate the
fix below (they wrote 9 rows as portuguese, withdrawn by 0122); rerunning
fastfood/tierd today prints the post-fix result, not those files.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'cloudflare', 'extraction'))

import import_foursquare_tourism as fsq  # noqa: E402
import import_osm_archive as ia  # noqa: E402
from classify_and_load import normalize_text, sql_escape  # noqa: E402
from mall_restaurant_cuisine import SERVED_CUISINES  # noqa: E402

ia.ACTOR = 'kan-545'
RUN_ID = 'kan545-osm-restaurants-20261202'
IMPORTED_AT = '2026-12-02T12:00:00Z'
MAP = {'kebab': 'doner_kebab', 'italian_pizza': 'pizza', 'regional': 'portuguese'}
# The owner's name for the place (OSM only has "D'Aldeia").
NAME_FIX = {'node/11263445399': "Pizzaria D'Aldeia"}
# Owner, 2026-12-02: no cuisine tag -> the type the name states (KAN-546 name
# words, plus churrasqueira/wok/tapas/taqueria), else portuguese.
NAME_TYPE = {'churras': 'barbecue', 'wok': 'asian', 'tappas': 'tapas', 'taqueria': 'mexican',
             'francesinha': 'portuguese'}
# "portuguese" for the leftovers was the owner's decision for the 'ab' batch only.
# Any other batch: a row without a cuisine is held and decided case by case.
# (0120/0121 were built before this fix; 0122 withdraws the 9 rows it affected.)
LEFTOVER_CUISINE = {'ab': 'portuguese'}
# Written with a guessed cuisine by 0120/0121 before the fix; withdrawn by 0122.
WITHDRAWN_0122 = {'node/10577983382': 'portuguese', 'node/12962330984': 'portuguese',
                  'node/5773067742': 'portuguese', 'way/208553430': 'portuguese',
                  'node/11278183508': 'portuguese', 'relation/11842901': 'portuguese',
                  'node/3686195757': 'spanish', 'node/5250314934': 'spanish', 'node/8063469669': 'spanish'}


def from_name(name, batch):
    import re
    from mall_restaurant_cuisine import NAME_WORDS
    t = normalize_text(name)
    hits = {v for p, v in NAME_WORDS if re.search(p, t)}
    hits |= {v for w, v in NAME_TYPE.items() if w in t}
    return sorted(hits) or ([LEFTOVER_CUISINE[batch]] if batch in LEFTOVER_CUISINE else [])


def cuisines(tag):
    out = []
    for v in (tag or '').lower().split(';'):
        v = MAP.get(v.strip(), v.strip())
        if v in SERVED_CUISINES and v not in out:
            out.append(v)
    return out


BATCHES = {
    # name: (candidates file, run id, imported at, header, no-cuisine doc)
    'ab': ('candidates.json', RUN_ID, IMPORTED_AT,
           'independent OSM restaurants, each with a cuisine (tiers A + B of docs/kan-545/osm-restaurants-evidence.md)',
           'no-cuisine-tag.md'),
    'fastfood': ('candidates-fastfood.json', 'kan545-osm-fastfood-20261202', '2026-12-02T22:22:00Z',
                 'OSM fast food (amenity=fast_food, served as restaurant), tiers A + B, each with a cuisine',
                 'no-cuisine-tag-fastfood.md'),
    'tierd': ('candidates-tier-d.json', 'kan545-osm-tier-d-20261202', '2026-12-02T23:00:00Z',
              'OSM restaurants from tier D (old edit, contact details) whose website is live and names the place',
              'no-cuisine-tag-tier-d.md'),
}


def main():
    batch = sys.argv[1] if len(sys.argv) > 1 else 'ab'
    src, run_id, imported_at, header, doc = BATCHES[batch]
    rows = json.load(open(os.path.join(HERE, src)))
    write, held = [], []
    for r in rows:
        r = dict(r, name=NAME_FIX.get(r['osm_id'], r['name']), type='restaurant')
        r['dedupe_name'] = normalize_text(r['name'])
        r['cuisines'] = cuisines(r['cuisine_tag'])
        if not r['cuisines']:
            r['cuisines'] = from_name(r['name'], batch)
            held.append(r)
        if r['cuisines']:
            write.append(r)

    unwritten = [r for r in held if not r['cuisines']]
    print(f'-- KAN-545. {len(write)} {header}.')
    if batch in LEFTOVER_CUISINE:
        print(f'-- Owner, 2026-12-02: all {len(write)} valid unless already in the DB (none is); '
              f'{len(held)} without a cuisine tag take the type in the name, else portuguese '
              f'(docs/kan-545/{doc}).')
    else:
        print(f'-- Owner, 2026-12-02: none already in the DB. {len(write)} written; {len(unwritten)} without a cuisine '
              f'tag or a type in the name are held, not written (docs/kan-545/{doc}).')
    print('-- Built by docs/kan-545/build_migration.py. Rejection guard inside the SQL.')
    print(f"-- Withdraw with: UPDATE curated_poi SET status = 'removed' WHERE import_run_id = '{run_id}';")
    for s in ia.statements(write, imported_at, run_id):
        print(s)
    attrs = [f"({sql_escape(ia.POI_ID_PREFIX + r['osm_id'])}, 'food_cuisine', {sql_escape(c)})"
             for r in write for c in r['cuisines']]
    for s in fsq.batched(attrs, fsq.ATTRIBUTE_INSERT_PREFIX, fsq.ATTRIBUTE_INSERT_SUFFIX):
        print(s)

    if batch in LEFTOVER_CUISINE:
        intro = (f'{len(held)} of the {len(write)} have no usable `cuisine` tag. Owner, 2026-12-02: written with the '
                 'type the name states, else portuguese.')
    else:
        intro = (f'{len(held)} of the {len(rows)} have no usable `cuisine` tag. A type stated in the name is written; '
                 f'otherwise the row is held, not written ({len(unwritten)}). Rows marked "withdrawn by 0122" were '
                 'written with a guessed cuisine by the first run (0120/0121), before the portuguese default was '
                 'scoped to the 112, and withdrawn.')
    lines = ['# KAN-545 — no cuisine in OSM', '', intro, '',
             '| OSM | name | cuisine tag | written as | map |', '|---|---|---|---|---|']
    for r in held:
        written = ', '.join(r['cuisines']) or 'held, not written'
        if r['osm_id'] in WITHDRAWN_0122:
            written = f"{WITHDRAWN_0122[r['osm_id']]}, withdrawn by 0122"
        lines.append(f"| [{r['osm_id']}](https://www.openstreetmap.org/{r['osm_id']}) | {r['name']} "
                     f"| {r['cuisine_tag'] or ''} | {written} | [map](https://www.google.com/maps?q={r['lat']},{r['lng']}) |")
    open(os.path.join(HERE, doc), 'w').write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    main()
