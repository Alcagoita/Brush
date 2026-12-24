import * as SQLite from 'expo-sqlite';
import { cloudflareTypeOrder } from '../../src/services/cloudflarePoiFunctions';
import {
  __resetTypeOrderDbForTests, DEFAULT_TYPE_ORDER, getTypeOrder, inOrder,
} from '../../src/services/typeOrder';
import { refreshTypeOrder } from '../../src/services/typeOrderRefresh';
import { listRestaurantFoodTypes } from '../../src/services/restaurantFoodTypes';
import { listStoreSubtypes } from '../../src/services/storeSubtypes';

jest.mock('expo-sqlite', () => ({ openDatabaseSync: jest.fn() }));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({ cloudflareTypeOrder: jest.fn() }));

const ask = cloudflareTypeOrder as jest.Mock;
const MADRID = { lat: 40.41678, lng: -3.70379 };
const PARIS = { lat: 48.8566, lng: 2.3522 };

let held: string | null;

beforeEach(() => {
  jest.clearAllMocks();
  held = null;
  (SQLite.openDatabaseSync as jest.Mock).mockReturnValue({
    execSync: jest.fn(),
    getFirstSync: () => (held ? { json: held } : null),
    runSync: (_sql: string, [json]: [string]) => { held = json; },
  });
  __resetTypeOrderDbForTests();
  ask.mockResolvedValue({ countryCode: 'ES', food_cuisine: ['mediterranean'], store_kind: ['shoes'] });
});

afterEach(() => jest.restoreAllMocks());

describe('typeOrder (KAN-647)', () => {
  it('has a default place for every cuisine and shop kind the app offers', () => {
    expect([...DEFAULT_TYPE_ORDER.food_cuisine].sort()).toEqual([...listRestaurantFoodTypes()].sort());
    expect([...DEFAULT_TYPE_ORDER.store_kind].sort())
      .toEqual(listStoreSubtypes().filter(type => type !== 'any').sort());
  });

  it('uses the default until the API has answered, then the country order', async () => {
    expect(getTypeOrder()).toEqual(DEFAULT_TYPE_ORDER);
    await refreshTypeOrder(MADRID);
    expect(ask).toHaveBeenCalledWith(40.42, -3.7);
    expect(getTypeOrder()).toEqual({ food_cuisine: ['mediterranean'], store_kind: ['shoes'] });
  });

  it('asks again only after a day or far away', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    await refreshTypeOrder(MADRID);
    await refreshTypeOrder(MADRID);
    expect(ask).toHaveBeenCalledTimes(1);

    await refreshTypeOrder(PARIS);
    expect(ask).toHaveBeenCalledTimes(2);

    now.mockReturnValue(1_000 + 25 * 60 * 60 * 1000);
    await refreshTypeOrder(PARIS);
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it('asks once when two searches arrive together', async () => {
    await Promise.all([refreshTypeOrder(MADRID), refreshTypeOrder(MADRID)]);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('keeps what it holds when the API cannot be reached', async () => {
    await refreshTypeOrder(MADRID);
    ask.mockRejectedValue(new Error('offline'));
    await refreshTypeOrder(PARIS);
    expect(getTypeOrder().store_kind).toEqual(['shoes']);
  });

  it('falls back to the default where the country has no order', async () => {
    ask.mockResolvedValue({ countryCode: null, food_cuisine: [], store_kind: [] });
    await refreshTypeOrder(MADRID);
    expect(getTypeOrder()).toEqual(DEFAULT_TYPE_ORDER);
  });

  it('keeps anything unranked at the end, in its own order', () => {
    expect(inOrder(['a', 'b', 'c', 'd'], ['c', 'a'])).toEqual(['c', 'a', 'b', 'd']);
  });
});
