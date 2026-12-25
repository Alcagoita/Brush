#!/usr/bin/env python3
"""KAN-668. Portugal's big shopping centre outlines, from OpenStreetMap.

The "One trip" card asks the Worker what we know inside one centre, and
"inside" is the centre's outline. `mall_lists/footprints.json` holds the
centres whose store list we keep by hand; this writes the others that are big
enough for the card to `src/mallOutlines.json`, by OpenStreetMap id. It adds
no place and changes none.

One Overpass request. Run it again only when a centre is missing:

    python3 fetch_mall_outlines.py
"""
import json
import math
import os
import sys
import urllib.parse
import urllib.request

from osm_town import mall_from

HERE = os.path.dirname(os.path.abspath(__file__))
FOOTPRINTS = os.path.join(HERE, 'mall_lists', 'footprints.json')
OUT = os.path.join(HERE, '..', 'src', 'mallOutlines.json')
# The app's own size gate (src/services/mallRoute.ts), on the same box.
MIN_FOOTPRINT_M2 = 25_000
QUERY = ('[out:json][timeout:90];area["ISO3166-1"="PT"][admin_level=2]->.a;'
         'wr["shop"="mall"]["name"](area.a);out body geom;')


def box_area_m2(bounds):
    height = (bounds['maxlat'] - bounds['minlat']) * 111_320
    middle = math.radians((bounds['maxlat'] + bounds['minlat']) / 2)
    return height * (bounds['maxlon'] - bounds['minlon']) * 111_320 * math.cos(middle)


def outlines(elements, held):
    """{osm id: {name, rings}} of the big centres that are not in `held`."""
    out = {}
    for element in elements:
        if f"{element['type']}/{element['id']}" in held or box_area_m2(element['bounds']) < MIN_FOOTPRINT_M2:
            continue
        mall = mall_from(element)
        if mall:
            out[mall['osm']] = {'name': mall['name'],
                                'rings': [[[round(lat, 6), round(lng, 6)] for lat, lng in ring] for ring in mall['rings']]}
    return dict(sorted(out.items()))


def main():
    request = urllib.request.Request(
        'https://overpass-api.de/api/interpreter',
        data=urllib.parse.urlencode({'data': QUERY}).encode(),
        headers={'User-Agent': 'poi-registry-tools'})
    with urllib.request.urlopen(request, timeout=120) as response:
        elements = json.load(response)['elements']
    with open(FOOTPRINTS, encoding='utf-8') as handle:
        held = {row['osm'] for row in json.load(handle).values()}
    found = outlines(elements, held)
    if not found:
        sys.exit('no outline found: nothing written')
    with open(OUT, 'w', encoding='utf-8') as handle:
        handle.write('{\n' + ',\n'.join(
            f'{json.dumps(osm)}: {json.dumps(row, ensure_ascii=False, separators=(",", ":"))}'
            for osm, row in found.items()) + '\n}\n')
    print(f'{len(elements)} centres in OpenStreetMap, {len(found)} written')


if __name__ == '__main__':
    main()
