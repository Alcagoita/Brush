"""KAN-668: which OpenStreetMap centres become outlines the Worker holds."""
import os
import sys
import unittest

EXTRACTION_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, EXTRACTION_DIR)
sys.path.insert(0, os.path.join(EXTRACTION_DIR, 'tests'))

from _stubs import stub_missing_dependencies  # noqa: E402
stub_missing_dependencies()

from fetch_mall_outlines import outlines  # noqa: E402


def centre(osm_id, side):
    ring = [(38.0, -9.0), (38.0, -9.0 + side), (38.0 + side, -9.0 + side), (38.0 + side, -9.0), (38.0, -9.0)]
    return {'type': 'way', 'id': osm_id, 'tags': {'name': f'Centro {osm_id}', 'shop': 'mall'},
            'bounds': {'minlat': 38.0, 'maxlat': 38.0 + side, 'minlon': -9.0, 'maxlon': -9.0 + side},
            'geometry': [{'lat': lat, 'lon': lng} for lat, lng in ring]}


class OutlinesTest(unittest.TestCase):
    def test_keeps_big_centres_we_do_not_hold_yet(self):
        found = outlines([centre(3, 0.003), centre(1, 0.003), centre(2, 0.0005), centre(4, 0.003)], {'way/4'})
        self.assertEqual(list(found), ['way/1', 'way/3'])
        self.assertEqual(found['way/1']['name'], 'Centro 1')
        self.assertEqual(found['way/1']['rings'][0][0], [38.0, -9.0])


if __name__ == '__main__':
    unittest.main()
