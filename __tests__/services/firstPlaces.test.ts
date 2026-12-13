jest.mock('expo-sqlite', () => {
  let row: { town_json: string } | null = null;
  return {
    openDatabaseSync: () => ({
      execSync: () => {},
      runSync: (sql: string, params?: string[]) => { row = sql.startsWith('DELETE') ? null : { town_json: params![0] }; },
      getFirstSync: () => row,
    }),
  };
});

import { forgetTown, keepTown, loadTown, townPlacesAround } from '../../src/services/firstPlaces';

const HERE = { lat: 38.889, lng: -3.712 };
/** About `metres` north of the first position. */
const north = (metres: number) => HERE.lat + metres / 111_320;
const cafe = (id: string, metres: number) => ({ id, name: `Café ${id}`, lat: north(metres), lng: HERE.lng });

beforeEach(() => { forgetTown(); jest.restoreAllMocks(); });

describe('firstPlaces', () => {
  it('keeps the town and re-measures from where the user is', () => {
    keepTown('town-1', HERE.lat, HERE.lng, { cafe: [cafe('a', 50), cafe('b', 300)] });
    const town = loadTown(north(300), HERE.lng)!;

    const near = townPlacesAround(town, 'cafe', north(300), HERE.lng, 400, 20);
    expect(near.map(p => p.placeId)).toEqual(['google:b', 'google:a']);
    expect(Math.round(near[0].distanceMeters)).toBe(0);
  });

  it('adds a later type and keeps where it was first asked from', () => {
    keepTown('town-1', HERE.lat, HERE.lng, { cafe: [cafe('a', 50)] });
    const town = keepTown('town-1', north(900), HERE.lng, { atm: [cafe('c', 900)] });

    expect(Object.keys(town.places).sort()).toEqual(['atm', 'cafe']);
    expect(town.lat).toBe(HERE.lat);
  });

  it('drops the previous town', () => {
    keepTown('town-1', HERE.lat, HERE.lng, { cafe: [cafe('a', 50)] });
    const town = keepTown('town-2', HERE.lat, HERE.lng, { atm: [cafe('c', 10)] });

    expect(Object.keys(town.places)).toEqual(['atm']);
  });

  it('says nothing far from the town', () => {
    keepTown('town-1', HERE.lat, HERE.lng, { cafe: [cafe('a', 50)] });

    expect(loadTown(north(6_000), HERE.lng)).toBeNull();
    expect(loadTown(HERE.lat, HERE.lng)).not.toBeNull();
  });

  it('forgets after 30 days', () => {
    const start = Date.now();
    keepTown('town-1', HERE.lat, HERE.lng, { cafe: [cafe('a', 50)] });
    jest.spyOn(Date, 'now').mockReturnValue(start + 31 * 24 * 60 * 60 * 1_000);

    expect(loadTown(HERE.lat, HERE.lng)).toBeNull();
  });
});
