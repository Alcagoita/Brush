import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DAILY_TOWN_CAP, MONTHLY_CALL_CAP, TownPlaces, type TownPlacesEnv } from '../townPlaces';

const HERE = { lat: 38.889, lng: -3.712 };
/** About `metres` north of the first position. */
const north = (metres: number) => HERE.lat + metres / 111_320;

function fakeState() {
  const data = new Map<string, unknown>();
  let alarm: number | null = null;
  const storage = {
    get: async (key: string) => data.get(key),
    put: async (key: string, value: unknown) => { data.set(key, value); },
    deleteAll: async () => { data.clear(); },
    list: async ({ prefix }: { prefix: string }) => new Map([...data].filter(([key]) => key.startsWith(prefix))),
    getAlarm: async () => alarm,
    setAlarm: async (at: number) => { alarm = at; },
    deleteAlarm: async () => { alarm = null; },
  };
  return { state: { storage } as unknown as DurableObjectState, data };
}

function town() {
  const budget = { reserve: vi.fn(async (wanted: number, _newTown: boolean, _town?: string) => wanted), refuse: vi.fn(async () => {}) };
  const env = { GOOGLE_PLACES_API_KEY: 'k', TOWN_PLACES: { getByName: () => budget } } as unknown as TownPlacesEnv;
  const { state, data } = fakeState();
  return { places: new TownPlaces(state, env), budget, data };
}

/** Google answering with `count` places, the furthest `metres` away. */
function google(count: number, metres = 100) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({
    places: Array.from({ length: count }, (_, i) => ({
      id: `p${i}`, displayName: { text: `Place ${i}` },
      location: { latitude: north((metres * (i + 1)) / count), longitude: HERE.lng },
    })),
  }), { status: 200 }));
}

beforeEach(() => { vi.restoreAllMocks(); });

describe('TownPlaces', () => {
  it('asks once when users arrive together and gives them all the places', async () => {
    const fetch = google(3);
    const { places } = town();
    const answers = await Promise.all(Array.from({ length: 10 }, () => places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1')));

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(answers.every(a => a.cafe.length === 3)).toBe(true);
  });

  it('calls once per type, sending the Google type', async () => {
    const fetch = google(1);
    const { places } = town();
    await places.forTypes(['gas', 'cafe'], HERE.lat, HERE.lng, 'u1');
    await places.forTypes(['gas'], HERE.lat, HERE.lng, 'u1');

    const sent = fetch.mock.calls.map(([, init]) => JSON.parse(String(init!.body)).includedTypes[0]);
    expect(sent.sort()).toEqual(['cafe', 'gas_station']);
  });

  it('does not ask again when fewer than 20 came back: zero is true', async () => {
    const fetch = google(4);
    const { places } = town();
    await places.forTypes(['atm'], HERE.lat, HERE.lng, 'u1');
    await places.forTypes(['atm'], north(2_000), HERE.lng, 'u1');

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('asks again for a full type once the user sees none and has left what was covered', async () => {
    const fetch = google(20, 200);
    const { places } = town();
    await places.forTypes(['restaurant'], HERE.lat, HERE.lng, 'u1');
    await places.forTypes(['restaurant'], north(500), HERE.lng, 'u1');
    expect(fetch).toHaveBeenCalledTimes(1);

    await places.forTypes(['restaurant'], north(900), HERE.lng, 'u1');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  /** Google answering every call with this status. */
  function failing(status: number, body = 'no') {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(body, { status }));
  }

  it('keeps nothing from a failed call, and waits an hour before trying that type again', async () => {
    const fetch = failing(500);
    const { places, budget, data } = town();
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);

    await expect(places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1')).resolves.toEqual({});
    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u2');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect([...data.keys()].filter(key => key.startsWith('type:'))).toEqual([]);
    expect(budget.refuse).not.toHaveBeenCalled();

    clock.mockReturnValue(now + 60 * 60 * 1_000 + 1);
    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u2');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    [429, 'slow down'], [403, 'denied'], [401, 'who'], [400, '{"reason":"API_KEY_INVALID"}'],
  ])('stops every call for the day when Google refuses with %i', async (status, body) => {
    failing(status, body);
    const { places, budget } = town();
    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1');

    expect(budget.refuse).toHaveBeenCalled();
  });

  it('does not stop the day for one request Google cannot read', async () => {
    failing(400, '{"status":"INVALID_ARGUMENT"}');
    const { places, budget } = town();
    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1');

    expect(budget.refuse).not.toHaveBeenCalled();
  });

  it('grants nothing on the day of a refusal, and again the next', async () => {
    const { places, data } = town();
    await places.refuse();
    await expect(places.reserve(1, true)).resolves.toBe(0);

    data.set('refused', '2000-01-01');
    await expect(places.reserve(1, true)).resolves.toBe(1);
  });

  it('remembers an empty answer for its own type only, never closing the area to others', async () => {
    const fetch = google(0);
    const { places } = town();
    await places.forTypes(['aquarium'], HERE.lat, HERE.lng, 'u1');
    await places.forTypes(['aquarium'], north(4_900), HERE.lng, 'u2');
    expect(fetch).toHaveBeenCalledTimes(1);

    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u2');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('makes no call once the month is used up', async () => {
    const fetch = google(1);
    const { places, budget } = town();
    budget.reserve.mockResolvedValue(0);

    await expect(places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1')).resolves.toEqual({});
    expect(fetch).not.toHaveBeenCalled();
  });

  it('counts the calls of each town apart, for the admin page (KAN-610)', async () => {
    const { places } = town();
    await places.reserve(3, true, 'osm-relation-1');
    await places.reserve(2, true, 'osm-relation-2');
    await places.reserve(1, false, 'osm-relation-1');
    await expect(places.usage()).resolves.toMatchObject({
      calls: 6, townsToday: 2, byTown: { 'osm-relation-1': 4, 'osm-relation-2': 2 },
    });
  });

  it('asks the budget for this town by name', async () => {
    google(1);
    const { places, budget } = town();
    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1', 'osm-relation-9');
    expect(budget.reserve).toHaveBeenCalledWith(1, true, 'osm-relation-9');
  });

  it('grants no more than the month has left', async () => {
    const { places, data } = town();
    data.set(`calls:${new Date().toISOString().slice(0, 7)}`, MONTHLY_CALL_CAP - 2);

    await expect(places.reserve(7, false)).resolves.toBe(2);
    await expect(places.reserve(1, false)).resolves.toBe(0);
  });

  it('does not count a town for a day on which the month gave it nothing', async () => {
    const { places, data } = town();
    data.set(`calls:${new Date().toISOString().slice(0, 7)}`, MONTHLY_CALL_CAP);

    await expect(places.reserve(1, true)).resolves.toBe(0);
    expect([...data.keys()].filter(key => key.startsWith('towns:'))).toEqual([]);
  });

  it('holds no places when every answer it kept was empty (KAN-609)', async () => {
    google(0);
    const { places } = town();
    await places.forTypes(['aquarium'], HERE.lat, HERE.lng, 'u1');
    await expect(places.holdsPlaces()).resolves.toBe(false);
  });

  it('gives what it holds without ever asking Google (KAN-609)', async () => {
    const fetch = google(3);
    const { places } = town();
    await expect(places.holdsPlaces()).resolves.toBe(false);
    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1');

    const held = await places.held(['cafe', 'bank']);
    expect(Object.keys(held)).toEqual(['cafe']);
    await expect(places.holdsPlaces()).resolves.toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('leaves nothing behind when cleared while a call is in flight', async () => {
    let answer: (response: Response) => void = () => {};
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(resolve => { answer = resolve; }));
    const { places, data } = town();

    const asking = places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1');
    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    const clearing = places.clear();
    answer(new Response(JSON.stringify({
      places: [{ id: 'p', displayName: { text: 'P' }, location: { latitude: HERE.lat, longitude: HERE.lng } }],
    }), { status: 200 }));
    await Promise.all([asking, clearing]);

    expect(data.size).toBe(0);
  });

  const NINE = ['cafe', 'atm', 'gym', 'bank', 'park', 'bar', 'bakery', 'post', 'florist'];

  it('calls for seven types on a first ask, then one type at a time, twice', async () => {
    const fetch = google(1);
    const { places } = town();
    const ask = () => places.forTypes(NINE, HERE.lat, HERE.lng, 'u1');

    expect(Object.keys(await ask())).toEqual(NINE.slice(0, 7));
    expect(Object.keys(await ask())).toEqual(NINE.slice(0, 8));
    expect(Object.keys(await ask())).toEqual(NINE);
    await places.forTypes(['library'], HERE.lat, HERE.lng, 'u1');

    expect(fetch).toHaveBeenCalledTimes(9);
  });

  it('gives what the town holds to a user with no share left, and a new user their own', async () => {
    const fetch = google(1);
    const { places } = town();
    for (const type of ['cafe', 'atm', 'gym']) await places.forTypes([type], HERE.lat, HERE.lng, 'u1');

    await expect(places.forTypes(['cafe', 'bar'], HERE.lat, HERE.lng, 'u1')).resolves.toHaveProperty('cafe');
    expect(fetch).toHaveBeenCalledTimes(3);

    await expect(places.forTypes(['bar'], HERE.lat, HERE.lng, 'u2')).resolves.toHaveProperty('bar');
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('makes no call for a town once the day is full', async () => {
    const fetch = google(1);
    const { places, budget } = town();
    budget.reserve.mockResolvedValue(0);

    await expect(places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1')).resolves.toEqual({});
    expect(fetch).not.toHaveBeenCalled();
  });

  it('counts a town once, however many ask in it', async () => {
    google(1);
    const { places, budget } = town();
    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1');
    await places.forTypes(['atm'], HERE.lat, HERE.lng, 'u2');

    expect(budget.reserve.mock.calls.map(([, newTown]) => newTown)).toEqual([true, false]);
  });

  it('opens only so many towns in a day', async () => {
    const { places } = town();
    for (let i = 0; i < DAILY_TOWN_CAP; i++) await expect(places.reserve(1, true)).resolves.toBe(1);

    await expect(places.reserve(1, true)).resolves.toBe(0);
  });

  it('forgets everything on clear', async () => {
    google(2);
    const { places, data } = town();
    await places.forTypes(['cafe'], HERE.lat, HERE.lng, 'u1');
    await places.clear();

    expect(data.size).toBe(0);
  });
});
