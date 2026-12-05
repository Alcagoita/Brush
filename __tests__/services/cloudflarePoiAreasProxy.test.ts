/**
 * KAN-529 — the app's call to POST /poi/areas sends the field names the Worker
 * reads (`lat`, `lng`, `reach`, `types`, `limit`) and hands the answer back as is.
 */
const mockPost = jest.fn();
jest.mock('../../src/services/poiApi', () => ({
  poiApiGet: jest.fn(),
  poiApiGetBinary: jest.fn(),
  poiApiPost: (...args: unknown[]) => mockPost(...args),
}));

import { cloudflarePoiAreasProxy } from '../../src/services/cloudflarePoiFunctions';

describe('cloudflarePoiAreasProxy', () => {
  beforeEach(() => mockPost.mockReset());

  it('posts the Worker field names', async () => {
    mockPost.mockResolvedValue({ areas: [] });
    await cloudflarePoiAreasProxy(38.72, -9.14, 15000, ['cafe', 'playground'], 2);
    expect(mockPost).toHaveBeenCalledWith('/poi/areas', {
      lat: 38.72, lng: -9.14, reach: 15000, types: ['cafe', 'playground'], limit: 2,
    });
  });

  it('asks for three areas unless told otherwise', async () => {
    mockPost.mockResolvedValue({ areas: [] });
    await cloudflarePoiAreasProxy(38.72, -9.14, 15000, ['cafe']);
    expect(mockPost.mock.calls[0][1]).toMatchObject({ limit: 3 });
  });

  it('returns the areas as served, and an empty list as an answer', async () => {
    const area = { name: 'Belém', lat: 38.697, lng: -9.206, distance: 6100, found: ['cafe'], missing: [], span: 420 };
    mockPost.mockResolvedValueOnce({ areas: [area] }).mockResolvedValueOnce({ areas: [] });
    expect(await cloudflarePoiAreasProxy(38.72, -9.14, 15000, ['cafe'])).toEqual({ areas: [area] });
    expect(await cloudflarePoiAreasProxy(28, -16.7, 15000, ['cafe'])).toEqual({ areas: [] });
  });
});
