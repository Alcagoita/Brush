"""KAN-609. What a town build takes from OpenStreetMap.

Everything the town's steps need is read in one pass of the region's file:
cafés and bakeries, ATMs
and banks, places to visit, places of worship, and the outlines of its shopping centres. What a
tag means is decided by the code Portugal's imports already use
(`osm_food_candidates`, `supplement_osm_pois`).
"""
from __future__ import annotations

import osm_region
from osm_food_candidates import BAKERY_SHOPS, OUTING_TYPES, closed, outing_types, types_for as food_types
from supplement_osm_pois import TAG_TYPES

# Read only for what they say about a place we serve (a monastery's age), never imported:
# most are tagged this way alone, with no building or historic tag.
WORSHIP = {('amenity', 'place_of_worship'), ('amenity', 'monastery'), ('building', 'monastery')}


def selectors():
    """{key: values} of everything the town's steps read."""
    pairs = {('amenity', 'cafe'), ('amenity', 'atm'), ('amenity', 'bank')}
    pairs |= {('shop', value) for value in BAKERY_SHOPS}
    pairs |= {('shop', 'mall')}
    pairs |= {(rule[0], rule[1]) for rule in TAG_TYPES if rule[2] in OUTING_TYPES}
    pairs |= WORSHIP
    by_key = {}
    for key, value in pairs:
        by_key.setdefault(key, set()).add(value)
    return by_key


def stitch(segments):
    """Closed rings from a relation's member ways, joined end to end. A chain
    that never closes is dropped: half an outline is no outline."""
    rings, pending = [], [list(s) for s in segments if len(s) > 1]
    while pending:
        ring = pending.pop()
        while ring[0] != ring[-1]:
            for index, segment in enumerate(pending):
                if segment[0] == ring[-1]:
                    ring += segment[1:]
                elif segment[-1] == ring[-1]:
                    ring += segment[::-1][1:]
                else:
                    continue
                pending.pop(index)
                break
            else:
                break
        if ring[0] == ring[-1] and len(ring) > 3:
            rings.append(ring)
    return rings


def mall_from(element):
    """{'venue_id', 'name', 'osm', 'lat', 'lng', 'rings'} or None."""
    def points(geometry):
        return [[p['lat'], p['lon']] for p in geometry or [] if p]

    if element['type'] == 'way':
        rings = stitch([points(element.get('geometry'))])
    else:
        rings = stitch([points(m.get('geometry')) for m in element.get('members', []) if m.get('type') == 'way'])
    if not rings:
        return None
    every = [p for ring in rings for p in ring]
    return {'venue_id': f'osm-{element["type"]}-{element["id"]}', 'name': element['tags']['name'].strip(),
            'osm': f'{element["type"]}/{element["id"]}',
            'lat': sum(p[0] for p in every) / len(every), 'lng': sum(p[1] for p in every) / len(every),
            'rings': rings}


def parse(elements):
    """(food, money, outings, malls, worship) from the answer's elements."""
    food, money, outings, malls, worship = [], [], [], [], []
    seen = set()
    for element in elements:
        tags = element.get('tags') or {}
        if tags.get('shop') == 'mall':
            # The outline arrives in the second half of the answer.
            if element.get('geometry') or element.get('members'):
                mall = mall_from(element)
                if mall:
                    malls.append(mall)
            continue
        key = (element.get('type'), element.get('id'))
        at = element if 'lat' in element else element.get('center')
        if key in seen or not at or closed(tags):
            continue
        seen.add(key)
        name = (tags.get('name') or '').strip()
        address = ', '.join(v for v in (tags.get('addr:street'), tags.get('addr:housenumber'),
                                        tags.get('addr:city')) if v)
        row = {'id': f'{key[0]}/{key[1]}', 'name': name, 'lat': at['lat'], 'lng': at['lon'],
               'address': address, 'tags': tags}
        if element.get('line'):
            row['line'] = True
        amenity = tags.get('amenity')
        if amenity in ('atm', 'bank'):
            # A cash machine is often only named by who runs it.
            row['name'] = name or (tags.get('operator') or tags.get('brand') or '').strip()
            if row['name']:
                money.append({**row, 'types': [amenity]})
        elif not name:
            continue
        elif food_types(tags):
            food.append({**row, 'types': food_types(tags)})
        elif outing_types(tags):
            outings.append({**row, 'types': outing_types(tags)})
        elif any(tags.get(key) == value for key, value in WORSHIP):
            worship.append(row)
    return food, money, outings, malls, worship


def fetch(bbox):
    by_key = selectors()

    def wanted(tags):
        if not any(tags.get(key) in values for key, values in by_key.items()):
            return False
        # A shopping centre is listed by its name; an unnamed one is skipped.
        return tags.get('shop') != 'mall' or bool((tags.get('name') or '').strip())

    path = osm_region.region_file(bbox)
    return parse(osm_region.read(path, bbox, wanted, sorted(by_key)))
