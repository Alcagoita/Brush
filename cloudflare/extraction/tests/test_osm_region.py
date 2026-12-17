import os
import sys
import tempfile
import types
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

import osm_region  # noqa: E402
import osm_town  # noqa: E402

BBOX = (38.98, 39.02, -3.40, -3.34)


def square(west, south, east, north):
    return {'type': 'Polygon', 'coordinates': [[[west, south], [east, south], [east, north], [west, north]]]}


def feature(region, geometry, url=True):
    return {'properties': {'id': region, 'urls': {'pbf': f'https://x/{region}.pbf'} if url else {}},
            'geometry': geometry}


INDEX = {'features': [feature('europe', square(-30, 30, 40, 70)), feature('spain', square(-10, 36, 4, 44)),
                      feature('mancha', square(-5.5, 38, -1, 41)), feature('madrid', square(-4.6, 39.9, -3, 41.2)),
                      feature('no-file', square(-4, 38.9, -3, 39.1), url=False)]}


class PickTest(unittest.TestCase):
    def test_the_smallest_file_holding_the_centre_wins(self):
        self.assertEqual(osm_region.pick(INDEX, BBOX), ('mancha', 'https://x/mancha.pbf'))

    def test_a_town_no_file_covers_is_an_error(self):
        with self.assertRaises(RuntimeError):
            osm_region.pick(INDEX, (0, 0.1, 100, 100.1))


class RegionFileTest(unittest.TestCase):
    def test_the_file_comes_from_geofabrik_each_time_and_is_not_kept(self):
        asked = []

        def from_geofabrik(url, path):
            asked.append(url)
            open(path, 'wb').close()

        with tempfile.TemporaryDirectory() as folder, \
                mock.patch.object(osm_region.extract, 'BUILD_DIR', folder), \
                mock.patch.object(osm_region.requests, 'get', lambda *a, **k: mock.Mock(json=lambda: INDEX)), \
                mock.patch.object(osm_region, '_download', from_geofabrik):
            osm_region.region_file(BBOX)
            osm_region.region_file(BBOX)
        self.assertEqual(asked, ['https://x/mancha.pbf'] * 2)


class Obj:
    def __init__(self, tags, lat=None, lon=None, ring=None, way=True, oid=1):
        self.tags = [types.SimpleNamespace(k=k, v=v) for k, v in tags.items()]
        self.lat, self.lon, self.id, self._ring, self._way, self._oid = lat, lon, oid, ring, way, oid

    def is_node(self):
        return self._ring is None

    def is_area(self):
        return self._ring is not None

    def outer_rings(self):
        return [[types.SimpleNamespace(lat=a, lon=b) for a, b in self._ring]]

    def from_way(self):
        return self._way

    def orig_id(self):
        return self._oid


class ReadTest(unittest.TestCase):
    def test_only_wanted_places_inside_the_town_reach_the_steps(self):
        ring = [(38.999, -3.371), (38.999, -3.369), (39.001, -3.369), (39.001, -3.371), (38.999, -3.371)]
        objects = [
            Obj({'amenity': 'cafe', 'name': 'La Espiga'}, 39.0, -3.37, oid=1),
            Obj({'amenity': 'cafe', 'name': 'Far away'}, 40.0, -3.37, oid=2),
            Obj({'amenity': 'bench'}, 39.0, -3.37, oid=3),
            Obj({'shop': 'mall', 'name': 'El Centro'}, ring=ring, oid=4),
            Obj({'shop': 'mall'}, ring=ring, oid=5),
        ]
        chain = mock.MagicMock()
        chain.with_locations.return_value.with_areas.return_value.with_filter.return_value = objects
        fake = types.SimpleNamespace(FileProcessor=lambda path: chain, InvalidLocationError=ValueError,
                                     filter=types.SimpleNamespace(KeyFilter=lambda *keys: keys))
        with mock.patch.dict(sys.modules, {'osmium': fake}), \
                mock.patch.object(osm_region, 'region_file', lambda bbox: 'region.osm.pbf'):
            food, money, outings, malls = osm_town.fetch(BBOX)
        self.assertEqual([r['id'] for r in food], ['node/1'])
        self.assertEqual([m['venue_id'] for m in malls], ['osm-way-4'])
        self.assertEqual((money, outings), ([], []))


if __name__ == '__main__':
    unittest.main()
