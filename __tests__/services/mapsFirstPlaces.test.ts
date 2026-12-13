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
const HELD = [{ placeId: 'google:a', name: 'Held', distanceMeters: 10 }];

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

  it('keeps showing the held places over a partial answer of ours', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockPoiAll.mockResolvedValue({ results: { cafe: [
      { poi_id: 'o', name: 'Ours', lat: 1, lng: 1, primary_poi_type: 'cafe', brand: null, distanceMeters: 5, attributes: {} },
    ] } });
    mockCoverage.mockResolvedValue({ coverageStatus: 'building', placeId: 'town-1' });

    const answer = await searchNearbyPlaces(1, 1, ['cafe'], 400, undefined, 20, true);

    expect(answer.results.cafe.map(p => p.name)).toEqual(['Held']);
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

    expect(mockReady).toHaveBeenCalledWith(2, 2);
    expect(mockCoverage).not.toHaveBeenCalled();
  });

  it('asks only for the type showing nothing, once from the same spot', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockAround.mockImplementation((_town, type) => (type === 'cafe' ? HELD : []));
    mockCoverage.mockResolvedValue({ coverageStatus: 'building', placeId: 'town-1' });

    await searchNearbyPlaces(3, 3, ['cafe', 'atm'], 400, undefined, 20, true);
    await searchNearbyPlaces(3, 3, ['cafe', 'atm'], 400, undefined, 20, true);

    expect(mockCoverage).toHaveBeenCalledTimes(1);
    expect(mockCoverage).toHaveBeenCalledWith(3, 3, ['atm']);
  });

  it('forgets them once the town is ready', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockReady.mockResolvedValue({ status: 'ready', placeId: 'town-1' });

    const answer = await searchNearbyPlaces(1, 1, ['cafe'], 400, undefined, 20, true);

    expect(forgetTown).toHaveBeenCalled();
    expect(answer).toMatchObject({ townReady: true, coverageStatus: 'ready' });
    expect(answer.firstPlaces).toBeUndefined();
  });

  it('leaves them alone, unused, in the town next door', async () => {
    mockLoad.mockReturnValue(TOWN);
    mockReady.mockResolvedValue({ status: 'ready', placeId: 'other' });

    const answer = await searchNearbyPlaces(1, 1, ['cafe'], 400, undefined, 20, true);

    expect(forgetTown).not.toHaveBeenCalled();
    expect(answer.firstPlaces).toBeUndefined();
  });

  it('gives them to no other caller, which might store them', async () => {
    mockLoad.mockReturnValue(TOWN);

    const answer = await searchNearbyPlaces(30, 30, ['cafe'], 400);

    expect(answer.results.cafe).toEqual([]);
    expect(answer.firstPlaces).toBeUndefined();
  });
});
