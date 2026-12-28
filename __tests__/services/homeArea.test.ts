/** KAN-678 — the places around home: fetched whole once, then only kept fresh. */
const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => { mockStore.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { mockStore.delete(key); }),
  },
}));
const mockRefresh = jest.fn();
jest.mock('../../src/services/habitatCache', () => ({
  refreshHabitatCacheIfStale: (...args: unknown[]) => mockRefresh(...args),
}));
jest.mock('../../src/services/tripDownload', () => ({ getAreaDownloadPoiTypes: () => ['cafe', 'park'] }));

import { forgetHomeArea, refreshHomeArea } from '../../src/services/homeArea';

const HOME = { lat: 38.72, lng: -9.14 };
const whole = () => mockRefresh.mock.calls.map(call => call[3]);

beforeEach(() => { mockStore.clear(); mockRefresh.mockReset(); mockRefresh.mockResolvedValue(true); });

it('asks for the whole area at every start until it was fetched', async () => {
  mockRefresh.mockResolvedValueOnce(false);
  await refreshHomeArea(HOME, true); // saved with no signal
  await refreshHomeArea(HOME);
  await refreshHomeArea(HOME);
  expect(whole()).toEqual([true, true, false]);
  expect(mockRefresh.mock.calls[0].slice(0, 2)).toEqual([HOME.lat, HOME.lng]);
  expect(mockRefresh.mock.calls[0][2]).toEqual(expect.arrayContaining(['cafe', 'museum']));
});

it('starts over for another home, and after it was removed', async () => {
  await refreshHomeArea(HOME, true);
  await refreshHomeArea({ lat: 41.15, lng: -8.61 });
  await forgetHomeArea();
  await refreshHomeArea({ lat: 41.15, lng: -8.61 });
  expect(whole()).toEqual([true, true, true]);
});

it('keeps no exact position', async () => {
  await refreshHomeArea({ lat: 38.7223456, lng: -9.1393654 }, true);
  expect([...mockStore.values()]).toEqual(['38.722,-9.139']);
});
