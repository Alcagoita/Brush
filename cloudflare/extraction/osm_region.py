"""KAN-609. A town's OpenStreetMap places, read from its region's file.

The public query servers refuse or fail our requests, so the town build reads
the file Geofabrik publishes for the region, as Portugal's imports did. It is
downloaded once, kept in R2 and read from there by every later town in the
region (owner, 2026-12-16).
"""
from __future__ import annotations

import os

import requests

import extract
import r2_client

INDEX_URL = 'https://download.geofabrik.de/index-v1.json'
R2_PREFIX = 'osm-regions/'
HEADERS = {'User-Agent': 'BrushPoiBackend/1.0'}
CHUNK = 1 << 20


def _rings(geometry):
    polygons = geometry['coordinates'] if geometry['type'] == 'MultiPolygon' else [geometry['coordinates']]
    return [polygon[0] for polygon in polygons], [hole for polygon in polygons for hole in polygon[1:]]


def _inside(lng, lat, ring):
    inside = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > lat) != (y2 > lat) and lng < x1 + (lat - y1) * (x2 - x1) / (y2 - y1):
            inside = not inside
    return inside


def _area(ring):
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]))) / 2


GRID = 7   # points a side checked across the town's box


def pick(index, bbox):
    """(region id, file address): the smallest file that holds the whole town.
    A grid of points across the town's box is checked, edges included, so a
    file whose border bends into the town (or has a hole in it) is passed over
    for the larger one around it. If no file holds every point (a box reaching
    out to sea, where there are no places), the file holding the most of them,
    then the smallest."""
    min_lat, max_lat, min_lng, max_lng = bbox
    lat, lng = (min_lat + max_lat) / 2, (min_lng + max_lng) / 2
    points = [(min_lng + (max_lng - min_lng) * x / (GRID - 1), min_lat + (max_lat - min_lat) * y / (GRID - 1))
              for x in range(GRID) for y in range(GRID)]
    found = []
    for feature in index['features']:
        properties, geometry = feature['properties'], feature.get('geometry')
        url = (properties.get('urls') or {}).get('pbf')
        if not url or not geometry:
            continue
        outer, holes = _rings(geometry)

        def holds(x, y):
            return any(_inside(x, y, r) for r in outer) and not any(_inside(x, y, r) for r in holes)

        if not holds(lng, lat):
            continue
        found.append((-sum(holds(x, y) for x, y in points), sum(map(_area, outer)), properties['id'], url))
    if not found:
        raise RuntimeError(f'no OpenStreetMap region file covers {lat:.3f},{lng:.3f}')
    return min(found)[2:]


def _download(url, path):
    with requests.get(url, headers=HEADERS, stream=True, timeout=120) as answer:
        answer.raise_for_status()
        with open(path + '.part', 'wb') as out:
            for chunk in answer.iter_content(CHUNK):
                out.write(chunk)
        expected = answer.headers.get('content-length')
    size = os.path.getsize(path + '.part')
    if expected and size != int(expected):
        raise RuntimeError(f'{url}: {size} of {expected} bytes arrived')
    os.replace(path + '.part', path)


def region_file(bbox):
    """The region's file on this container: from R2, else from Geofabrik."""
    index = requests.get(INDEX_URL, headers=HEADERS, timeout=120)
    index.raise_for_status()
    region, url = pick(index.json(), bbox)
    key = f'{R2_PREFIX}{region}.osm.pbf'
    os.makedirs(extract.BUILD_DIR, exist_ok=True)
    path = os.path.join(extract.BUILD_DIR, region.replace('/', '-') + '.osm.pbf')
    try:
        r2_client.download_file(key, path)
        print(f'[osm_region] {region} read from R2')
        return path
    except r2_client.R2Error as error:
        print(f'[osm_region] {region} not taken from R2: {error}')
    _download(url, path)
    print(f'[osm_region] {region} downloaded, {os.path.getsize(path) >> 20} MB')
    try:
        r2_client.upload_file(path, key)
    except (r2_client.R2Error, requests.RequestException) as error:
        # This town still has the file; the next one downloads it again.
        print(f'[osm_region] {region} not kept in R2: {error}')
    return path


def read(path, bbox, wanted, keys):
    """The wanted elements inside `bbox`, shaped as `osm_town.parse` reads them."""
    import osmium
    min_lat, max_lat, min_lng, max_lng = bbox

    def within(lat, lng):
        return min_lat <= lat <= max_lat and min_lng <= lng <= max_lng

    processor = (osmium.FileProcessor(path).with_locations()
                 .with_areas(osmium.filter.KeyFilter(*keys)).with_filter(osmium.filter.KeyFilter(*keys)))
    elements = []
    for obj in processor:
        # A closed way comes again as an area; an open one (a river) only as a way.
        open_way = obj.is_way() and not obj.is_closed()
        if not (obj.is_node() or obj.is_area() or open_way):
            continue
        tags = {t.k: t.v for t in obj.tags}
        if not wanted(tags):
            continue
        try:
            if obj.is_node():
                if within(obj.lat, obj.lon):
                    elements.append({'type': 'node', 'id': obj.id, 'lat': obj.lat, 'lon': obj.lon, 'tags': tags})
                continue
            if open_way:
                rings = [[{'lat': n.lat, 'lon': n.lon} for n in obj.nodes]]
            else:
                rings = [[{'lat': n.lat, 'lon': n.lon} for n in ring] for ring in obj.outer_rings()]
        except osmium.InvalidLocationError:
            continue
        points = [p for ring in rings for p in ring]
        if not points:
            continue
        lat = sum(p['lat'] for p in points) / len(points)
        lng = sum(p['lon'] for p in points) / len(points)
        if not within(lat, lng):
            continue
        element = {'type': 'way' if open_way or obj.from_way() else 'relation',
                   'id': obj.id if open_way else obj.orig_id(),
                   'center': {'lat': lat, 'lon': lng}, 'tags': tags}
        if open_way:
            # One piece of a longer line: the steps keep one per Place.
            element['line'] = True
        if tags.get('shop') == 'mall':
            if element['type'] == 'way':
                element['geometry'] = rings[0]
            else:
                element['members'] = [{'type': 'way', 'geometry': ring} for ring in rings]
        elements.append(element)
    return elements
