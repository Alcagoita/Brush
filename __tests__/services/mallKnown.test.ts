/**
 * KAN-668 — how many of a trip's tasks we know a place for in each mall:
 * asked of our API one mall at a time, counted from the phone's stored store
 * list when there is no answer, and never assumed.
 */

jest.mock('../../src/services/habitatCache', () => ({ queryHabitatCache: jest.fn(() => ({})) }));
jest.mock('../../src/services/maps', () => ({ getDistanceMeters: jest.fn(() => 0) }));

const mockPost = jest.fn();
jest.mock('../../src/services/poiApi', () => ({
  poiApiGet: jest.fn(),
  poiApiGetBinary: jest.fn(),
  poiApiPost: (...args: unknown[]) => mockPost(...args),
  PoiApiError: class PoiApiError extends Error {
    status: number;
    constructor(httpStatus: number, message: string) { super(message); this.status = httpStatus; }
  },
}));

const mockStoredVenues = jest.fn();
const mockVenueInventory = jest.fn();
const mockSearchVenueUnits = jest.fn();
jest.mock('../../src/services/venueInventory', () => ({
  listStoredVenues: () => mockStoredVenues(),
  getVenueInventory: (...args: unknown[]) => mockVenueInventory(...args),
  searchVenueUnits: (...args: unknown[]) => mockSearchVenueUnits(...args),
}));

import { createMallCounter, type MallOption } from '../../src/services/mallRoute';
import { PoiApiError } from '../../src/services/poiApi';
import type { Task } from '../../src/types';

const task = (id: string, poi: string, extra: Partial<Task> = {}) =>
  ({ id, title: id, poi, done: false, category: 'errands', ...extra }) as Task;
const mall = (name: string, distanceMeters: number, osmId: string | undefined = `way/${distanceMeters}`): MallOption =>
  ({ placeId: name, name, osmId, lat: 38.7, lng: -9.1, distanceMeters });

/** The API's answer per mall: the keys it knows a place for. */
function apiKnows(byOsmId: Record<string, string[]>) {
  mockPost.mockImplementation(async (path: string, body: { requests: Array<{ key: string }> }) => {
    const known = byOsmId[path.replace(/^\/malls\/|\/known$/g, '')];
    return { known: Object.fromEntries(body.requests.map(({ key }) => [key, known.includes(key)])) };
  });
}

const sushi = task('sushi', 'restaurant', { restaurantFoodType: 'sushi' });
const shirt = task('shirt', 'store', { storeSubtype: 'clothing' });
const cash = task('cash', 'atm');
const SUSHI = 'restaurant:food_cuisine:sushi';
const CLOTHING = 'store:store_kind:clothing';

beforeEach(() => {
  jest.clearAllMocks();
  mockStoredVenues.mockReturnValue([]);
  mockVenueInventory.mockReturnValue(null);
  mockSearchVenueUnits.mockReturnValue([]);
});

describe('createMallCounter', () => {
  it('puts the mall that solves most first, however far, with one request each', async () => {
    apiKnows({ 'way/500': [CLOTHING, 'atm'], 'way/4000': [SUSHI, CLOTHING, 'atm'] });
    const { malls, noneKnown } = await createMallCounter([sushi, shirt, cash])([mall('Strada', 500), mall('LoureShopping', 4000)]);

    expect(malls.map(({ name, known }) => [name, known])).toEqual([['LoureShopping', 3], ['Strada', 2]]);
    expect(noneKnown).toBe(false);
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(mockPost).toHaveBeenCalledWith('/malls/way/500/known', { requests: [
      { key: SUSHI, type: 'restaurant', attribute: { dimension: 'food_cuisine', values: ['sushi'] } },
      { key: CLOTHING, type: 'store', attribute: { dimension: 'store_kind', values: ['clothing'] } },
      { key: 'atm', type: 'atm' },
    ] });
  });

  it('puts the nearer first when two solve as many', async () => {
    apiKnows({ 'way/900': ['atm'], 'way/300': [CLOTHING] });
    const { malls } = await createMallCounter([shirt, cash])([mall('Far', 900), mall('Near', 300)]);
    expect(malls.map(({ name }) => name)).toEqual(['Near', 'Far']);
  });

  it('counts tasks: two that need the same thing are two', async () => {
    apiKnows({ 'way/300': ['atm'] });
    const { malls } = await createMallCounter([cash, task('more cash', 'atm'), sushi])([mall('Near', 300)]);
    expect(malls[0].known).toBe(2);
  });

  it('never offers a mall that solves none beside one that solves some', async () => {
    apiKnows({ 'way/300': [], 'way/900': ['atm'] });
    const { malls, noneKnown } = await createMallCounter([cash])([mall('Near', 300), mall('Far', 900)]);
    expect(malls.map(({ name }) => name)).toEqual(['Far']);
    expect(noneKnown).toBe(false);
  });

  it('says none is known only when a mall was looked into and none solves anything', async () => {
    apiKnows({ 'way/300': [] });
    expect(await createMallCounter([cash])([mall('Near', 300)])).toEqual({ malls: [], noneKnown: true });
    expect(await createMallCounter([cash])([])).toEqual({ malls: [], noneKnown: false });
  });

  it('asks only for the malls a later search adds', async () => {
    apiKnows({ 'way/300': ['atm'], 'way/900': ['atm'] });
    const count = createMallCounter([cash]);
    await count([mall('Near', 300)]);
    await count([mall('Near', 300), mall('Far', 900)]);
    expect(mockPost.mock.calls.map(([path]) => path)).toEqual(['/malls/way/300/known', '/malls/way/900/known']);
  });

  it('leaves out a mall our API has no outline for, without counting it from anywhere else', async () => {
    mockPost.mockRejectedValue(new PoiApiError(404, ''));
    expect(await createMallCounter([cash])([mall('Unknown', 300)])).toEqual({ malls: [], noneKnown: false });
    expect(mockStoredVenues).not.toHaveBeenCalled();
  });
});

describe('createMallCounter — no answer from the API', () => {
  const ring: [number, number][] = [[38.69, -9.11], [38.69, -9.09], [38.71, -9.09], [38.71, -9.11], [38.69, -9.11]];
  const atmUnit = { key: 'u1', name: 'MULTIBANCO', poiType: 'atm', brand: null, floor: '0', attributes: {} };

  beforeEach(() => { mockPost.mockRejectedValue(new Error('offline')); });

  it('counts from the store list on the phone', async () => {
    mockStoredVenues.mockReturnValue([{ id: 'strada-outlet', rings: [ring] }]);
    mockVenueInventory.mockReturnValue({ complete: true });
    mockSearchVenueUnits.mockImplementation((_id, { poiType }) => (poiType === 'atm' ? [atmUnit] : []));
    const { malls } = await createMallCounter([cash, sushi])([mall('Strada', 300)]);
    expect(malls).toEqual([{ ...mall('Strada', 300), known: 1 }]);
  });

  it('leaves out a mall with no complete list, and does not say none is known', async () => {
    const count = createMallCounter([cash]);
    expect(await count([mall('Near', 300)])).toEqual({ malls: [], noneKnown: false });
    mockStoredVenues.mockReturnValue([{ id: 'strada-outlet', rings: [ring] }]);
    mockVenueInventory.mockReturnValue({ complete: false });
    expect(await count([mall('Near', 300)])).toEqual({ malls: [], noneKnown: false });
  });

  it('does not say none is known when only some malls answered', async () => {
    mockPost.mockResolvedValueOnce({ known: { atm: false } });
    expect(await createMallCounter([cash])([mall('Near', 300), mall('Far', 900)])).toEqual({ malls: [], noneKnown: false });
  });

  it('asks again for a mall that got no answer', async () => {
    const count = createMallCounter([cash]);
    await count([mall('Near', 300)]);
    apiKnows({ 'way/300': ['atm'] });
    expect((await count([mall('Near', 300)])).malls).toHaveLength(1);
  });
});
