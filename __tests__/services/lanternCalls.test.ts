/**
 * lanternCalls — KAN-509: the two news the Lantern may call about.
 */
import {
  brandFavourites,
  favouriteKinds,
  foldUsualNews,
  placeIsFavourite,
  resolveFavouriteNear,
  usualCallLive,
  usualNewsTapped,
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
  shownOn: {},
  activeKey: null,
  today: '2026-12-09',
  now: NOON,
};
const MARES_KEY = brandKey('cafe', 'Café Marés');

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

  it('already in Nearby, nothing', () => {
    expect(resolveFavouriteNear({ ...base, nearby: { cafe: [place('Café Marés', 90)] } })).toBeNull();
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

describe('foldUsualNews', () => {
  const MARES_U = { poiType: 'cafe', name: 'Café Marés' };
  const LIDL = { poiType: 'supermarket', name: 'Lidl' };

  it('first run seeds silently: existing usuals are never announced', () => {
    const { state, changed } = foldUsualNews(undefined, [MARES_U, LIDL], '2026-12-09', null);
    expect(changed).toBe(true);
    expect(state.pending).toBeNull();
    expect(state.told.sort()).toEqual([brandKey('cafe', 'Café Marés'), brandKey('supermarket', 'Lidl')].sort());
  });

  it('first run with no usuals still records the start', () => {
    expect(foldUsualNews(undefined, [], '2026-12-09', null).state).toEqual({ told: [], pending: null });
  });

  it('a later promotion is announced once, and recorded at once', () => {
    const seeded = foldUsualNews(undefined, [LIDL], '2026-12-08', null).state;
    const { state, changed } = foldUsualNews(seeded, [LIDL, MARES_U], '2026-12-09', null);
    expect(changed).toBe(true);
    expect(state.pending).toEqual({ key: brandKey('cafe', 'Café Marés'), poiType: 'cafe', name: 'Café Marés', since: '2026-12-09' });
    expect(state.told).toContain(brandKey('cafe', 'Café Marés'));
    // The next recount changes nothing: it is not announced twice.
    expect(foldUsualNews(state, [LIDL, MARES_U], '2026-12-09', null)).toEqual({ state, changed: false });
  });

  it('expires after the next local day', () => {
    expect(usualCallLive('2026-12-09', '2026-12-09')).toBe(true);
    expect(usualCallLive('2026-12-09', '2026-12-10')).toBe(true);
    expect(usualCallLive('2026-12-09', '2026-12-11')).toBe(false);
    const state = { told: [brandKey('cafe', 'Café Marés')], pending: { key: brandKey('cafe', 'Café Marés'), poiType: 'cafe', name: 'Café Marés', since: '2026-12-09' } };
    const later = foldUsualNews(state, [MARES_U], '2026-12-11', null);
    expect(later.changed).toBe(true);
    expect(later.state.pending).toBeNull();
    expect(later.state.told).toContain(brandKey('cafe', 'Café Marés'));
  });

  it('a tap clears it, and it never comes back', () => {
    const state = { told: [brandKey('cafe', 'Café Marés')], pending: { key: brandKey('cafe', 'Café Marés'), poiType: 'cafe', name: 'Café Marés', since: '2026-12-09' } };
    const heard = usualNewsTapped(state);
    expect(heard.pending).toBeNull();
    expect(foldUsualNews(heard, [MARES_U], '2026-12-09', null).state.pending).toBeNull();
  });

  it('two promotions at once: the last brushed is shown, both are recorded', () => {
    const seeded = { told: [], pending: null };
    const { state } = foldUsualNews(seeded, [LIDL, MARES_U], '2026-12-09', brandKey('cafe', 'Café Marés'));
    expect(state.pending?.name).toBe('Café Marés');
    expect(state.told).toHaveLength(2);
  });

  it('a brand that stops being a usual drops its call, without being told again later', () => {
    const state = { told: [brandKey('cafe', 'Café Marés')], pending: { key: brandKey('cafe', 'Café Marés'), poiType: 'cafe', name: 'Café Marés', since: '2026-12-09' } };
    const demoted = foldUsualNews(state, [], '2026-12-09', null).state;
    expect(demoted.pending).toBeNull();
    expect(foldUsualNews(demoted, [MARES_U], '2026-12-09', null).state.pending).toBeNull();
  });
});

describe('placeIsFavourite — by the served brand, the name only without one', () => {
  const CONTINENTE = { poiType: 'supermarket', name: 'Continente' };

  it('a branch named for its street still matches by its brand', () => {
    expect(placeIsFavourite({ name: 'Continente Bom Dia Odivelas', brand: 'Continente' }, CONTINENTE)).toBe(true);
  });

  it('a row with a different brand never matches, whatever its name says', () => {
    expect(placeIsFavourite({ name: 'Continente', brand: 'Pingo Doce' }, CONTINENTE)).toBe(false);
  });

  it('a row with no brand matches on its exact name only', () => {
    expect(placeIsFavourite({ name: 'Continente', brand: null }, CONTINENTE)).toBe(true);
    expect(placeIsFavourite({ name: 'Continente Bom Dia', brand: undefined }, CONTINENTE)).toBe(false);
  });

  it('a branded branch already in Nearby keeps the call quiet', () => {
    expect(resolveFavouriteNear({
      ...base,
      favourites: [CONTINENTE],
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
