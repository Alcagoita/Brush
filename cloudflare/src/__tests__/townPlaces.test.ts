import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MONTHLY_CALL_CAP, TownPlaces, type TownPlacesEnv } from '../townPlaces';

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
    getAlarm: async () => alarm,
    setAlarm: async (at: number) => { alarm = at; },
    deleteAlarm: async () => { alarm = null; },
  };
  return { state: { storage } as unknown as DurableObjectState, data };
}

function town() {
  const budget = { spend: vi.fn(async () => true) };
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
    const answers = await Promise.all(Array.from({ length: 10 }, () => places.forTypes(['cafe'], HERE.lat, HERE.lng)));

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(answers.every(a => a.cafe.length === 3)).toBe(true);
  });

  it('calls once per type, sending the Google type', async () => {
    const fetch = google(1);
    const { places } = town();
    await places.forTypes(['gas', 'cafe'], HERE.lat, HERE.lng);
    await places.forTypes(['gas'], HERE.lat, HERE.lng);

    const sent = fetch.mock.calls.map(([, init]) => JSON.parse(String(init!.body)).includedTypes[0]);
    expect(sent.sort()).toEqual(['cafe', 'gas_station']);
  });

  it('does not ask again when fewer than 20 came back: zero is true', async () => {
    const fetch = google(4);
    const { places } = town();
    await places.forTypes(['atm'], HERE.lat, HERE.lng);
    await places.forTypes(['atm'], north(2_000), HERE.lng);

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('asks again for a full type once the user sees none and has left what was covered', async () => {
    const fetch = google(20, 200);
    const { places } = town();
    await places.forTypes(['restaurant'], HERE.lat, HERE.lng);
    await places.forTypes(['restaurant'], north(500), HERE.lng);
    expect(fetch).toHaveBeenCalledTimes(1);

    await places.forTypes(['restaurant'], north(900), HERE.lng);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('keeps nothing from a failed call, so the next request tries again', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('no', { status: 500 }));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { places, data } = town();

    await expect(places.forTypes(['cafe'], HERE.lat, HERE.lng)).resolves.toEqual({});
    await places.forTypes(['cafe'], HERE.lat, HERE.lng);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(data.size).toBe(0);
  });

  it('makes no call once the month is used up', async () => {
    const fetch = google(1);
    const { places, budget } = town();
    budget.spend.mockResolvedValue(false);

    await expect(places.forTypes(['cafe'], HERE.lat, HERE.lng)).resolves.toEqual({});
    expect(fetch).not.toHaveBeenCalled();
  });

  it('stops counting at the monthly cap', async () => {
    const { places, data } = town();
    data.set(`calls:${new Date().toISOString().slice(0, 7)}`, MONTHLY_CALL_CAP - 1);

    await expect(places.spend()).resolves.toBe(true);
    await expect(places.spend()).resolves.toBe(false);
  });

  it('forgets everything on clear', async () => {
    google(2);
    const { places, data } = town();
    await places.forTypes(['cafe'], HERE.lat, HERE.lng);
    await places.clear();

    expect(data.size).toBe(0);
  });
});
