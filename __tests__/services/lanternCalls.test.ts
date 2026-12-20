/**
 * lanternCalls — KAN-509: the favourite the Lantern may call about.
 */
import {
  brandFavourites,
  favouriteKinds,
  resolveFavouriteNear,
  type FavouriteNearInput,
} from '../../src/services/lanternCalls';
import { brandKey } from '../../src/services/places';
import type { NearbyPlace } from '../../src/services/maps';

const place = (name: string, distanceMeters: number, extra: Partial<NearbyPlace> = {}) =>
  ({ placeId: `${name}-${distanceMeters}`, name, lat: 0, lng: 0, distanceMeters, ...extra } as NearbyPlace);

const MARES = { poiType: 'cafe', name: 'Café Marés' };
const NOON = new Date(2026, 11, 9, 12, 0);
const base: FavouriteNearInput = {
  lantern: 'outside',
  areaNotice: null,
  favourites: [MARES],
  inReach: { cafe: [place('Café Marés', 250)] },
  nearby: {},
  tasks: [],
  shownOn: {},
  activeKey: null,
  today: '2026-12-09',
  now: NOON,
};
const MARES_KEY = brandKey('cafe', 'Café Marés');

const openTask = (poi: string, over: object = {}) => ({ id: poi, title: poi, category: 'errands', done: false, poi, createdAt: {}, ...over }) as never;

describe('resolveFavouriteNear', () => {
  it('calls about an open favourite within 400 m, outside home', () => {
    expect(resolveFavouriteNear(base)).toEqual({ key: MARES_KEY, name: 'Café Marés', poiType: 'cafe', lat: 0, lng: 0, closeMin: null });
  });

  it('calls on a trip too', () => {
    expect(resolveFavouriteNear({ ...base, lantern: 'trip' })).not.toBeNull();
  });

  it.each(['home', 'mall', 'unset', 'locating', 'unavailable'] as const)('never calls in %s', lantern => {
    expect(resolveFavouriteNear({ ...base, lantern })).toBeNull();
    expect(favouriteKinds({ ...base, lantern })).toEqual([]);
  });

  it.each(['building', 'degraded'] as const)('never calls while the area is %s', areaNotice => {
    expect(resolveFavouriteNear({ ...base, areaNotice })).toBeNull();
    expect(favouriteKinds({ ...base, areaNotice })).toEqual([]);
  });

  it('only starred favourites: with none, nothing', () => {
    expect(resolveFavouriteNear({ ...base, favourites: [] })).toBeNull();
  });

  it('ignores food-type and store-type favourites', () => {
    const kinds = [{ poiType: 'restaurant', name: '__food_type__:sushi' }, { poiType: 'store', name: '__store_subtype__:books' }];
    expect(brandFavourites(kinds)).toEqual([]);
    expect(resolveFavouriteNear({
      ...base, favourites: kinds, inReach: { restaurant: [place('__food_type__:sushi', 50)], store: [place('__store_subtype__:books', 50)] },
    })).toBeNull();
  });

  it('beyond 400 m, nothing', () => {
    expect(resolveFavouriteNear({ ...base, inReach: { cafe: [place('Café Marés', 401)] } })).toBeNull();
  });

  it('closed, nothing', () => {
    const closed = place('Café Marés', 100, { openMin: 13 * 60, closeMin: 20 * 60 });
    expect(resolveFavouriteNear({ ...base, inReach: { cafe: [closed] } })).toBeNull();
  });

  it('nothing when Nearby already shows it', () => {
    expect(resolveFavouriteNear({ ...base, tasks: [openTask('cafe')], nearby: { cafe: [place('Café Marés', 90)] } })).toBeNull();
  });

  // KAN-628 — in the results is not the same as on screen.
  it('calls when Nearby shows another place and the favourite is behind it', () => {
    const nearby = { cafe: [place('Outro', 20), place('Café Marés', 90)] };
    expect(resolveFavouriteNear({ ...base, tasks: [openTask('cafe')], nearby })?.name).toBe('Café Marés');
  });

  it('calls when the task of that kind is already brushed', () => {
    const nearby = { cafe: [place('Café Marés', 90)] };
    expect(resolveFavouriteNear({ ...base, tasks: [openTask('cafe', { done: true })], nearby })).not.toBeNull();
  });

  it('nothing when Nearby shows a branch of the brand under its own name', () => {
    const branch = place('Café Marés Baixa', 90, { brand: 'Café Marés' });
    expect(resolveFavouriteNear({ ...base, tasks: [openTask('cafe')], inReach: { cafe: [branch] }, nearby: { cafe: [branch] } })).toBeNull();
  });

  it('reads what Nearby shows for the task, not the first result of the kind', () => {
    const favourites = [{ poiType: 'store', name: 'Zara' }];
    const zara = place('Zara Chiado', 90, { brand: 'Zara', storeSubtypes: ['clothes'] });
    const books = place('Livraria', 20, { storeSubtypes: ['books'] });
    const input = { ...base, favourites, inReach: { store: [zara] }, nearby: { store: [books, zara] } };
    // A clothes task puts Zara on screen; a books task puts the bookshop there.
    expect(resolveFavouriteNear({ ...input, tasks: [openTask('store', { storeSubtype: 'clothes' })] })).toBeNull();
    expect(resolveFavouriteNear({ ...input, tasks: [openTask('store', { storeSubtype: 'books' })] })?.name).toBe('Zara');
  });

  // Nearby shows one place per kind near the user, and hides that kind's other rows.
  it('calls when another store holds the card and hides the favourite\'s row', () => {
    const favourites = [{ poiType: 'store', name: 'Zara' }];
    const books = place('Livraria', 20, { storeSubtypes: ['books'] });
    const zara = place('Zara Chiado', 200, { brand: 'Zara', storeSubtypes: ['clothes'] });
    const clothes = openTask('store', { id: 'clothes', storeSubtype: 'clothes' });
    const input = { ...base, favourites, inReach: { store: [zara] } };

    expect(resolveFavouriteNear({
      ...input, tasks: [openTask('store', { id: 'books', storeSubtype: 'books' }), clothes], nearby: { store: [books, zara] },
    })?.name).toBe('Zara');
    // With no store holding the card, the favourite is a grey row: the user sees it.
    expect(resolveFavouriteNear({ ...input, tasks: [clothes], nearby: { store: [books, zara] } })).toBeNull();
  });

  it('another café in Nearby does not hide the favourite', () => {
    expect(resolveFavouriteNear({ ...base, nearby: { cafe: [place('Pastelaria Sol', 40)] } })).not.toBeNull();
  });

  it('a different brand is not the favourite', () => {
    expect(resolveFavouriteNear({ ...base, inReach: { cafe: [place('Café Sol', 50)] } })).toBeNull();
  });

  it('shown today: not again today; tomorrow: shown again', () => {
    const shownOn = { [MARES_KEY]: '2026-12-09' };
    expect(resolveFavouriteNear({ ...base, shownOn })).toBeNull();
    expect(resolveFavouriteNear({ ...base, shownOn, today: '2026-12-10' })).not.toBeNull();
  });

  it('keeps showing the call that is showing now', () => {
    expect(resolveFavouriteNear({ ...base, shownOn: { [MARES_KEY]: '2026-12-09' }, activeKey: MARES_KEY })).not.toBeNull();
  });

  it('two qualify: the closest', () => {
    const got = resolveFavouriteNear({
      ...base,
      favourites: [MARES, { poiType: 'pharmacy', name: 'Farmácia Avenida' }],
      inReach: { cafe: [place('Café Marés', 300)], pharmacy: [place('Farmácia Avenida', 120)] },
    });
    expect(got?.name).toBe('Farmácia Avenida');
  });

  it('any branch of the brand matches, the nearest one decides the distance', () => {
    const got = resolveFavouriteNear({
      ...base,
      favourites: [MARES, { poiType: 'pharmacy', name: 'Farmácia Avenida' }],
      inReach: { cafe: [place('Café Marés', 380), place('Café Marés', 60)], pharmacy: [place('Farmácia Avenida', 120)] },
    });
    expect(got?.name).toBe('Café Marés');
  });

  it('asks the cache only for the favourites\' kinds', () => {
    expect(favouriteKinds({ ...base, favourites: [MARES, MARES, { poiType: 'gym', name: 'Fitness Hut' }] })).toEqual(['cafe', 'gym']);
  });
});

describe('resolveFavouriteNear — a brand favourite', () => {
  const CONTINENTE = { poiType: 'supermarket', name: 'Continente' };

  it('a branded branch already in Nearby keeps the call quiet', () => {
    expect(resolveFavouriteNear({
      ...base,
      favourites: [CONTINENTE],
      tasks: [openTask('supermarket')],
      inReach: { supermarket: [place('Continente Modelo', 200, { brand: 'Continente' })] },
      nearby: { supermarket: [place('Continente Bom Dia', 60, { brand: 'Continente' })] },
    })).toBeNull();
    expect(resolveFavouriteNear({
      ...base,
      favourites: [CONTINENTE],
      inReach: { supermarket: [place('Continente Modelo', 200, { brand: 'Continente' })] },
    })?.name).toBe('Continente');
  });
});
