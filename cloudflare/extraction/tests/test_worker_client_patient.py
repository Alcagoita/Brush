import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _stubs import stub_missing_dependencies  # noqa: E402

stub_missing_dependencies()
import worker_client  # noqa: E402


class FakeHTTPError(Exception):
    def __init__(self, message='', response=None):
        super().__init__(message)
        self.response = response


class FakeResponse:
    def __init__(self, status):
        self.status_code = status
        self.text = ''

    def raise_for_status(self):
        if self.status_code >= 400:
            raise FakeHTTPError(f'{self.status_code}', response=self)

    def json(self):
        return {}


def response(status):
    return FakeResponse(status)


class PostPatientTest(unittest.TestCase):
    def setUp(self):
        patches = [mock.patch.object(worker_client, '_base_url', return_value='https://w.test'),
                   mock.patch.object(worker_client, '_headers', return_value={}),
                   mock.patch.object(worker_client.time, 'sleep'),
                   mock.patch.object(worker_client.requests, 'HTTPError', FakeHTTPError, create=True),
                   mock.patch.object(worker_client.requests, 'RequestException', Exception, create=True)]
        for p in patches:
            p.start()
            self.addCleanup(p.stop)

    def test_a_429_stops_at_once(self):
        with mock.patch.object(worker_client.requests, 'post', return_value=response(429)) as post:
            with self.assertRaises(FakeHTTPError):
                worker_client._post_patient('/x', {})
        self.assertEqual(post.call_count, 1)

    def test_a_server_error_is_retried_three_times_at_most(self):
        with mock.patch.object(worker_client.requests, 'post', return_value=response(500)) as post:
            with self.assertRaises(FakeHTTPError):
                worker_client._post_patient('/x', {})
        self.assertEqual(post.call_count, 4)  # the call and three retries

    def test_a_transient_failure_then_success_returns_the_answer(self):
        with mock.patch.object(worker_client.requests, 'post', side_effect=[response(503), response(200)]):
            self.assertEqual(worker_client._post_patient('/x', {}), {})


if __name__ == '__main__':
    unittest.main()
