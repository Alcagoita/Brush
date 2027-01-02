jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflarePoiAllProxy: jest.fn(),
  cloudflareRequestCoverageProxy: jest.fn(),
  cloudflareCoverageProxy: jest.fn(),
}));
jest.mock('../../src/services/reverseGeocodeCache', () => ({
  getCachedReverseGeocode: jest.fn(),
  cacheReverseGeocode: jest.fn(),
}));
jest.mock('../../src/services/firstPlaces', () => ({
  loadTown: jest.fn(),
  keepTown: jest.fn(),
  forgetTown: jest.fn(),
  townPlacesAround: jest.fn(() => [{ placeId: 'google:a', name: 'Held', distanceMeters: 10 }]),
}));

import { searchNearbyPlaces } from '../../src/services/maps';
import { cloudflareCoverageProxy, cloudflarePoiAllProxy, cloudflareRequestCoverageProxy } from '../../src/services/cloudflarePoiFunctions';
import { forgetTown, keepTown, loadTown, townPlacesAround } from '../../src/services/firstPlaces';

const mockPoiAll = cloudflarePoiAllProxy as jest.Mock;
const mockCoverage = cloudflareRequestCoverageProxy as jest.Mock;
const mockLoad = loadTown as jest.Mock;
const mockKeep = keepTown as jest.Mock;
const mockReady = cloudflareCoverageProxy as jest.Mock;
const mockAround = townPlacesAround as jest.Mock;
const HELD = [{ placeId: 'google:a', name: 'Held', lat: 1, lng: 1, distanceMeters: 10 }];

const PLACES = { cafe: [{ id: 'a', name: 'Held', lat: 1, lng: 1 }] };
const TOWN = { placeId: 'town-1', lat: 1, lng: 1, savedAt: 0, places: PLACES };

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ address: { city: 'Town', country_code: 'es' } }) } as Response);
  mockPoiAll.mockResolvedValue({ results: { cafe: [] } });
  mockLoad.mockReturnValue(null);
  mockReady.mockResolvedValue({ status: 'none', placeId: null });
  mockAround.mockReturnValue(HELD);
});

describe('searchNearbyPlaces — a town still being built (KAN-605)', () => {
  it('classifies a settled cell once per missing type set, including overlapping searches', async () => {
    mockCoverage.mockResolvedValue({ coverageStatus: 'ready' });
    const check = (lat: number, type: string) => searchNearbyPlaces(lat, 18, [type], 400, undefined, 20, true);
    await Promise.all([check(18, 'cafe'), check(18.001, 'cafe')]);
    await check(18.002, 'cafe');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(mockCoverage).toHaveBeenCalledTimes(1);
    await check(18, 'atm');
    await check(18.01, 'cafe');
    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(mockCoverage).toHaveBeenCalledTimes(3);
  });

  it('remembers a confirmed absence of a town across types, only in that cell', async () => {
    mockCoverage.mockResolvedValue({ coverageStatus: 'ready' });
    (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: async () => ({ address: { country_code: 'pt' } }) });
    await searchNearbyPlaces(17, 17, ['cafe'], 400, undefined, 20, true);
    await searchNearbyPlaces(17.002, 17, ['atm'], 400, undefined, 20, true);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(mockCoverage).not.toHaveBeenCalled();
    await searchNearbyPlaces(17.01, 17, ['cafe'], 400, undefined, 20, true);
    expect(mockCoverage).toHaveBeenCalledTimes(1);
  });

  it('does not remember a failed or malformed lookup as an empty area', async () => {
    mockCoverage.mockResolvedValue({ coverageStatus: 'ready' });
    (global.fetch as jest.Mock)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ error: 'unavailable' }) });
    await searchNearbyPlaces(19, 19, ['cafe'], 400, undefined, 20, true);
    await searchNearbyPlaces(19, 19, ['cafe'], 400, undefined, 20, true);
    await searchNearbyPlaces(19.001, 19, ['cafe'], 400, undefined, 20, true);
    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(mockCoverage).toHaveBeenCalledTimes(1);
  });

  it('asks for the plain types only and answers with what came back', async () => {
    mockCoverage.mockResolvedValue({ coverageStatus: 'building', placeId: 'town-1', places: PLACES });
    mockKeep.mockReturnValue(TOWN);

    const answer = await searchNearbyPlaces(20, 20, ['cafe', 'gym'], 400, [
      { key: 'cafe', type: 'cafe' },
      { key: 'gym:brand:X', type: 'gym', brand: 'X' },
    ], 20, true);

    expect(mockCoverage).toHaveBeenCalledWith(20, 20, ['cafe']);
    expect(mockKeep).toHaveBeenCalledWith('town-1', 20, 20, PLACES);
    expect(answer).toMatchObject({ firstPlaces: true, coverageStatus: 'building' });
    expect(answer.results.cafe[0].name).toBe('Held');
  });

  it('shows our places and the held ones together', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockPoiAll.mockResolvedValue({ results: { cafe: [
      { poi_id: 'o', name: 'Ours', lat: 1, lng: 1, primary_poi_type: 'cafe', brand: null, distanceMeters: 5, attributes: {} },
    ] } });
    mockCoverage.mockResolvedValue({ coverageStatus: 'building', placeId: 'town-1' });

    const answer = await searchNearbyPlaces(1, 1, ['cafe'], 400, undefined, 20, true);

    expect(answer.results.cafe.map(p => p.name).sort()).toEqual(['Held', 'Ours']);
  });

  it('keeps showing them with no connection', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockPoiAll.mockRejectedValue(new Error('offline'));
    mockReady.mockRejectedValue(new Error('offline'));

    await expect(searchNearbyPlaces(1, 1, ['cafe'], 400, undefined, 20, true)).resolves.toMatchObject({ firstPlaces: true });
  });

  it('looks nothing up while every type on the list is showing', async () => {
    mockLoad.mockReturnValue(TOWN);

    await searchNearbyPlaces(2, 2, ['cafe'], 400, undefined, 20, true);

    expect(mockReady).toHaveBeenCalledWith(2, 2, 'town-1');
    expect(mockCoverage).not.toHaveBeenCalled();
  });

  it('asks only for the type showing nothing, and stops after three empty answers', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockAround.mockImplementation((_town, type) => (type === 'cafe' ? HELD : []));
    mockCoverage.mockResolvedValue({ coverageStatus: 'building', placeId: 'town-1' });

    for (let i = 0; i < 5; i++) {
      const answer = await searchNearbyPlaces(3, 3, ['cafe', 'atm'], 400, undefined, 20, true);
      expect(answer.results.cafe.map(p => p.name)).toEqual(['Held']);
    }

    expect(mockCoverage).toHaveBeenCalledTimes(3);
    expect(mockCoverage).toHaveBeenCalledWith(3, 3, ['atm']);
  });

  it('asks once from a spot when the answer brought places', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockKeep.mockReturnValue(TOWN);
    mockAround.mockImplementation((_town, type) => (type === 'cafe' ? HELD : []));
    mockCoverage.mockResolvedValue({ coverageStatus: 'building', placeId: 'town-1', places: PLACES });

    await searchNearbyPlaces(4, 4, ['cafe', 'atm'], 400, undefined, 20, true);
    await searchNearbyPlaces(4, 4, ['cafe', 'atm'], 400, undefined, 20, true);

    expect(mockCoverage).toHaveBeenCalledTimes(1);
  });

  it('does not let a request for no places block the first one that wants them', async () => {
    mockCoverage.mockResolvedValue({ coverageStatus: 'building', placeId: 'town-1', places: PLACES });
    mockKeep.mockReturnValue(TOWN);

    await searchNearbyPlaces(40, 40, ['cafe'], 400);
    await new Promise(resolve => setImmediate(resolve));
    await searchNearbyPlaces(40, 40, ['cafe'], 400, undefined, 20, true);

    expect(mockCoverage.mock.calls.map(call => call[2])).toEqual([[], ['cafe']]);
  });

  it('keeps our brand match beside the temporary places', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockPoiAll.mockResolvedValue({ results: { 'store:brand:Lidl': [
      { poi_id: 'l', name: 'Lidl', lat: 1, lng: 1, primary_poi_type: 'store', brand: 'Lidl', category_label: null, address: null, distanceMeters: 50, attributes: {} },
    ] } });

    const answer = await searchNearbyPlaces(5, 5, ['store'], 400, [{ key: 'store:brand:Lidl', type: 'store', brand: 'Lidl' }], 20, true);

    expect(answer.results.store.map(p => p.name)).toEqual(['Lidl']);
  });

  it('forgets them once the town is ready, and answers from a fresh search', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockReady.mockResolvedValue({ status: 'ready', placeId: 'town-1' });
    mockPoiAll
      .mockResolvedValueOnce({ results: { cafe: [] } })
      .mockResolvedValue({ results: { cafe: [
        { poi_id: 'o', name: 'Ours', lat: 1, lng: 1, primary_poi_type: 'cafe', brand: null, category_label: null, address: null, distanceMeters: 5, attributes: {} },
      ] } });

    const answer = await searchNearbyPlaces(1, 1, ['cafe'], 400, undefined, 20, true);

    expect(forgetTown).toHaveBeenCalled();
    expect(answer).toMatchObject({ townReady: true, coverageStatus: 'ready' });
    expect(answer.results.cafe.map(p => p.name)).toEqual(['Ours']);
    expect(answer.firstPlaces).toBeUndefined();
  });

  it('leaves them alone, unused, away from the town where we have our own', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockAround.mockReturnValue([]);
    mockCoverage.mockResolvedValue({ coverageStatus: 'ready', placeId: 'other' });
    mockPoiAll.mockResolvedValue({ results: { cafe: [
      { poi_id: 'o', name: 'Ours', lat: 1, lng: 1, primary_poi_type: 'cafe', brand: null, category_label: null, address: null, distanceMeters: 5, attributes: {} },
    ] } });

    const answer = await searchNearbyPlaces(6, 6, ['cafe'], 400, undefined, 20, true);

    expect(forgetTown).not.toHaveBeenCalled();
    expect(answer.results.cafe.map(p => p.name)).toEqual(['Ours']);
    expect(answer.firstPlaces).toBeUndefined();
  });

  const OURS_ATM = { poi_id: 'o', name: 'Our ATM', lat: 1, lng: 1, primary_poi_type: 'atm', brand: null, category_label: null, address: null, distanceMeters: 5, attributes: {} };

  it('asks only for what our partial answer lacks, and keeps what it has', async () => {
    mockPoiAll.mockResolvedValue({ results: { atm: [OURS_ATM], cafe: [] } });
    mockCoverage.mockResolvedValue({ coverageStatus: 'building', placeId: 'town-1', places: PLACES });
    mockKeep.mockReturnValue(TOWN);
    mockAround.mockImplementation((_town, type) => (type === 'cafe' ? HELD : []));

    const answer = await searchNearbyPlaces(50, 50, ['atm', 'cafe'], 400, undefined, 20, true);

    expect(mockCoverage).toHaveBeenCalledWith(50, 50, ['cafe']);
    expect(answer.results.atm.map(p => p.name)).toEqual(['Our ATM']);
    expect(answer.results.cafe.map(p => p.name)).toEqual(['Held']);
  });

  it('never pays for a type we show ourselves while holding a town', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockPoiAll.mockResolvedValue({ results: { atm: [OURS_ATM], cafe: [] } });
    mockAround.mockImplementation((_town, type) => (type === 'cafe' ? HELD : []));

    await searchNearbyPlaces(51, 51, ['atm', 'cafe'], 400, undefined, 20, true);

    expect(mockCoverage).not.toHaveBeenCalled();
  });

  it('gives them to no other caller, which might store them', async () => {
    mockLoad.mockReturnValue(TOWN);

    const answer = await searchNearbyPlaces(30, 30, ['cafe'], 400);

    expect(answer.results.cafe).toEqual([]);
    expect(answer.firstPlaces).toBeUndefined();
  });
});
