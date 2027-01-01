import os
import sys
import tempfile
import types
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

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

    def test_a_town_on_a_region_edge_takes_the_file_around_all_of_it(self):
        # Centre inside 'madrid', north-east corner outside it: 'mancha' does not
        # hold the corner either, so the smallest file holding all of it is Spain.
        edge = (40.0, 41.3, -3.2, -2.9)
        self.assertEqual(osm_region.pick(INDEX, edge), ('spain', 'https://x/spain.pbf'))

    def test_a_border_bending_into_the_town_between_its_corners_is_seen(self):
        # An L-shaped region: all four corners and the centre are inside it, but
        # a notch cut from the middle of the north edge is not. Spain holds it all.
        notched = {'type': 'Polygon', 'coordinates': [[
            [-3.5, 38.9], [-3.3, 38.9], [-3.3, 39.1], [-3.36, 39.1], [-3.36, 39.015],
            [-3.38, 39.015], [-3.38, 39.1], [-3.5, 39.1]]]}
        index = {'features': [*INDEX['features'][:2], feature('notched', notched)]}
        self.assertEqual(osm_region.pick(index, BBOX), ('spain', 'https://x/spain.pbf'))

    def test_a_town_reaching_out_to_sea_takes_the_file_holding_its_centre(self):
        # Corners beyond every file: the centre's smallest file still serves.
        self.assertEqual(osm_region.pick(INDEX, (38.98, 39.02, -3.40, 50)),
                         ('europe', 'https://x/europe.pbf'))

    def test_a_town_no_file_covers_is_an_error(self):
        with self.assertRaises(RuntimeError):
            osm_region.pick(INDEX, (0, 0.1, 100, 100.1))


class RegionFileTest(unittest.TestCase):
    def fetch(self, in_r2, upload_error=None):
        calls = []

        def from_r2(key, path):
            calls.append(('r2', key))
            if not in_r2:
                raise osm_region.r2_client.R2Error('404')

        def from_geofabrik(url, path):
            calls.append(('download', url))
            open(path, 'wb').close()

        def to_r2(path, key):
            calls.append(('keep', key))
            if upload_error:
                raise upload_error

        with tempfile.TemporaryDirectory() as folder, \
                mock.patch.object(osm_region.extract, 'BUILD_DIR', folder), \
                mock.patch.object(osm_region.requests, 'get', lambda *a, **k: mock.Mock(json=lambda: INDEX)), \
                mock.patch.object(osm_region.r2_client, 'download_file', from_r2), \
                mock.patch.object(osm_region.r2_client, 'upload_file', to_r2), \
                mock.patch.object(osm_region, '_download', from_geofabrik):
            osm_region.region_file(BBOX)
        return [c[0] for c in calls]

    def test_the_first_town_downloads_and_keeps_the_file(self):
        self.assertEqual(self.fetch(in_r2=False), ['r2', 'download', 'keep'])

    def test_a_later_town_reads_the_copy_and_asks_nobody(self):
        self.assertEqual(self.fetch(in_r2=True), ['r2'])

    def test_a_copy_that_cannot_be_kept_does_not_stop_the_town(self):
        error = osm_region.r2_client.R2Error('too big')
        self.assertEqual(self.fetch(in_r2=False, upload_error=error), ['r2', 'download', 'keep'])


class Obj:
    def __init__(self, tags, lat=None, lon=None, ring=None, way=True, oid=1, line=None):
        self.tags = [types.SimpleNamespace(k=k, v=v) for k, v in tags.items()]
        self.lat, self.lon, self.id, self._ring, self._way, self._oid = lat, lon, oid, ring, way, oid
        self._line = line
        self.nodes = [types.SimpleNamespace(lat=a, lon=b) for a, b in line or []]

    def is_node(self):
        return self._ring is None and self._line is None

    def is_area(self):
        return self._ring is not None

    def is_way(self):
        return self._line is not None

    def is_closed(self):
        return bool(self._line) and self._line[0] == self._line[-1]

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
            # An open way: a river through the town is a place to visit.
            Obj({'waterway': 'river', 'name': 'Río Azuer'}, line=[(38.99, -3.38), (39.01, -3.36)], oid=6),
            Obj({'amenity': 'place_of_worship', 'name': 'Monasterio de Calatrava'}, 39.0, -3.37, oid=7),
            Obj({'amenity': 'place_of_worship'}, 39.0, -3.37, oid=8),
        ]
        chain = mock.MagicMock()
        chain.with_locations.return_value.with_areas.return_value.with_filter.return_value = objects
        fake = types.SimpleNamespace(FileProcessor=lambda path: chain, InvalidLocationError=ValueError,
                                     filter=types.SimpleNamespace(KeyFilter=lambda *keys: keys))
        with mock.patch.dict(sys.modules, {'osmium': fake}), \
                mock.patch.object(osm_region, 'region_file', lambda bbox: 'region.osm.pbf'):
            food, money, outings, malls, worship = osm_town.fetch(BBOX)
        self.assertEqual([r['id'] for r in food], ['node/1'])
        self.assertEqual([m['venue_id'] for m in malls], ['osm-way-4'])
        self.assertEqual(money, [])
        self.assertEqual([(o['id'], o['lat'], o['lng']) for o in outings], [('way/6', 39.0, -3.37)])
        # A place of worship is read, but is not a place to import.
        self.assertEqual([r['id'] for r in worship], ['node/7'])
        # A piece of a longer line, so the steps keep one per Place.
        self.assertTrue(outings[0]['line'])
        self.assertNotIn('line', food[0])


if __name__ == '__main__':
    unittest.main()
