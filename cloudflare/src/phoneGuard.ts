/**
 * phoneGuard.ts — KAN-624: how many new towns one phone may start.
 *
 * One Durable Object per phone, keyed by a hash of the phone's ANDROID_ID
 * (never the raw value). It only ever answers for requests that would start
 * a town build; everything we already hold is served whatever it says.
 *
 * Two rules (owner, 2026-12-19):
 *   - Impossible travel: two new places farther apart than anyone can travel
 *     in the time between them block the phone for 7 days. Places under
 *     MIN_JUMP_KM apart never count, so GPS noise and neighbouring towns
 *     can't trip it; the daily cap covers those.
 *   - A daily cap: at most DAILY_NEW_TOWNS new towns a day (UTC day).
 */
import { DurableObject } from 'cloudflare:workers';

export const MAX_SPEED_KMH = 300;
export const MIN_JUMP_KM = 50;
export const BLOCK_MS = 7 * 24 * 60 * 60 * 1_000;
export const DAILY_NEW_TOWNS = 3;

interface Last { lat: number; lng: number; at: number }
/** The UTC day's admissions: how many, and which places, so those keep their first answer. */
interface Day { day: string; count: number; places?: string[] }

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371 * Math.asin(Math.sqrt(h));
}

/** True when going from `from` to `to` in the time between them is not possible. */
export function isImpossibleTravel(from: Last, to: Last): boolean {
  const km = distanceKm(from, to);
  if (km < MIN_JUMP_KM) return false;
  const hours = Math.max(to.at - from.at, 0) / 3_600_000;
  return hours === 0 || km / hours > MAX_SPEED_KMH;
}

export class PhoneGuard extends DurableObject {
  /** True while this phone may not start builds or get Google first answers. */
  async blocked(now: number = Date.now()): Promise<boolean> {
    const until = await this.ctx.storage.get<number>('blockedUntil');
    return until != null && until > now;
  }

  /**
   * Whether this phone may get Google's first answer in `placeId`: not
   * blocked, and either under today's cap or this is one of today's own new
   * towns. Reads only; never spends an admission.
   */
  async mayAsk(placeId: string, now: number = Date.now()): Promise<boolean> {
    if (await this.blocked(now)) return false;
    const day = await this.ctx.storage.get<Day>('day');
    if (day?.day !== new Date(now).toISOString().slice(0, 10)) return true;
    return day.count < DAILY_NEW_TOWNS || (day.places ?? []).includes(placeId);
  }

  /**
   * Called only when this phone's request would start a new town. True lets
   * the build start; false starts nothing (blocked, too fast, or over the cap).
   */
  async admit(lat: number, lng: number, placeId: string, now: number = Date.now()): Promise<boolean> {
    if (await this.blocked(now)) return false;
    const here: Last = { lat, lng, at: now };
    const last = await this.ctx.storage.get<Last>('last');
    await this.ctx.storage.put('last', here);
    if (last && isImpossibleTravel(last, here)) {
      await this.ctx.storage.put('blockedUntil', now + BLOCK_MS);
      console.warn('[phoneGuard] impossible travel, phone blocked for 7 days');
      return false;
    }
    const today = new Date(now).toISOString().slice(0, 10);
    const day = await this.ctx.storage.get<Day>('day');
    const count = day?.day === today ? day.count : 0;
    if (count >= DAILY_NEW_TOWNS) return false;
    const places = day?.day === today ? day.places ?? [] : [];
    await this.ctx.storage.put('day', { day: today, count: count + 1, places: [...places, placeId] });
    return true;
  }
}

/** A stable, one-way key for a phone: the raw ANDROID_ID never leaves this function. */
export async function phoneKey(androidId: string): Promise<string> {
  const bytes = new TextEncoder().encode(`brush-phone:${androidId}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** ANDROID_ID is 16 hex digits; anything else is not a phone we can know. */
export function validAndroidId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{16}$/i.test(value);
}
