import { describe, it, expect } from 'vitest';
import { BLOCK_MS, DAILY_NEW_TOWNS, PhoneGuard, isImpossibleTravel, phoneKey, validAndroidId } from '../phoneGuard';

function guard() {
  const data = new Map<string, unknown>();
  const storage = {
    get: async (key: string) => data.get(key),
    put: async (key: string, value: unknown) => { data.set(key, value); },
  };
  return new PhoneGuard({ storage } as unknown as DurableObjectState, {});
}

const LISBON = { lat: 38.72, lng: -9.14 };
const PORTO = { lat: 41.15, lng: -8.61 };   // ~275 km from Lisbon
const PARIS = { lat: 48.86, lng: 2.35 };
const T0 = Date.UTC(2026, 11, 19, 8, 0);
const HOUR = 3_600_000;

describe('isImpossibleTravel', () => {
  it('Lisbon to Paris in five minutes is impossible', () => {
    expect(isImpossibleTravel({ ...LISBON, at: T0 }, { ...PARIS, at: T0 + 5 * 60_000 })).toBe(true);
  });

  it('Lisbon to Porto in two hours is a road trip', () => {
    expect(isImpossibleTravel({ ...LISBON, at: T0 }, { ...PORTO, at: T0 + 2 * HOUR })).toBe(false);
  });

  it('neighbouring places never count, however fast', () => {
    expect(isImpossibleTravel({ ...LISBON, at: T0 }, { lat: 38.9, lng: -9.14, at: T0 })).toBe(false);
  });
});

describe('PhoneGuard', () => {
  it('a jump faster than anyone can travel blocks the phone for 7 days, then lifts', async () => {
    const phone = guard();
    expect(await phone.admit(LISBON.lat, LISBON.lng, 'town', T0)).toBe(true);
    expect(await phone.admit(PARIS.lat, PARIS.lng, 'town', T0 + 10 * 60_000)).toBe(false);
    expect(await phone.blocked(T0 + BLOCK_MS - HOUR)).toBe(true);
    expect(await phone.admit(PARIS.lat, PARIS.lng, 'town', T0 + BLOCK_MS - HOUR)).toBe(false);
    expect(await phone.blocked(T0 + 10 * 60_000 + BLOCK_MS + 1)).toBe(false);
    expect(await phone.admit(PARIS.lat, PARIS.lng, 'town', T0 + 10 * 60_000 + BLOCK_MS + 1)).toBe(true);
  });

  it('a road trip is not blocked', async () => {
    const phone = guard();
    expect(await phone.admit(LISBON.lat, LISBON.lng, 'town', T0)).toBe(true);
    expect(await phone.admit(PORTO.lat, PORTO.lng, 'town', T0 + 2 * HOUR)).toBe(true);
    expect(await phone.blocked(T0 + 2 * HOUR)).toBe(false);
  });

  it(`starts at most ${DAILY_NEW_TOWNS} new towns a day, and more the next day`, async () => {
    const phone = guard();
    const results = [];
    for (let i = 0; i < DAILY_NEW_TOWNS + 1; i++) {
      results.push(await phone.admit(LISBON.lat + i * 0.05, LISBON.lng, 'town', T0 + i * HOUR));
    }
    expect(results).toEqual([...Array(DAILY_NEW_TOWNS).fill(true), false]);
    expect(await phone.blocked(T0 + 5 * HOUR)).toBe(false);
    expect(await phone.admit(LISBON.lat, LISBON.lng, 'town', T0 + 24 * HOUR)).toBe(true);
  });
});

describe('PhoneGuard.mayAsk', () => {
  it("over today's cap, only today's own towns still get their first answer", async () => {
    const phone = guard();
    for (let i = 0; i < DAILY_NEW_TOWNS; i++) {
      await phone.admit(LISBON.lat + i * 0.05, LISBON.lng, `town-${i}`, T0 + i * HOUR);
    }
    expect(await phone.mayAsk('town-2', T0 + 4 * HOUR)).toBe(true);
    expect(await phone.mayAsk('someone-elses', T0 + 4 * HOUR)).toBe(false);
    expect(await phone.mayAsk('someone-elses', T0 + 24 * HOUR)).toBe(true);
  });

  it('under the cap, any town; blocked, none', async () => {
    const phone = guard();
    expect(await phone.mayAsk('any', T0)).toBe(true);
    await phone.admit(LISBON.lat, LISBON.lng, 'a', T0);
    await phone.admit(PARIS.lat, PARIS.lng, 'b', T0 + 60_000);
    expect(await phone.mayAsk('a', T0 + HOUR)).toBe(false);
  });
});

describe('phone ids', () => {
  it('keys a phone by a one-way hash, the same every time', async () => {
    const key = await phoneKey('9774d56d682e549c');
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain('9774d56d682e549c');
    expect(await phoneKey('9774d56d682e549c')).toBe(key);
  });

  it('takes only a 16-digit hex ANDROID_ID', () => {
    expect(validAndroidId('9774d56d682e549c')).toBe(true);
    expect(validAndroidId('')).toBe(false);
    expect(validAndroidId('not-an-id')).toBe(false);
    expect(validAndroidId(42)).toBe(false);
  });
});
