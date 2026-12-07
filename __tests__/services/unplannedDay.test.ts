/**
 * unplannedDay — KAN-532 part 2: the memory of a day nobody set up.
 */
import {
  UNPLANNED_GAP_DAYS, unplannedBlocked, unplannedDates, unplannedFind, type BrushSpot,
} from '../../src/services/unplannedDay';
import { getDistanceMeters } from '../../src/services/geoDistance';
import type { Outing } from '../../src/types';
import { addLocalDays } from '../../src/utils/date';

const HOME = { lat: 38.7223, lng: -9.1393 }; // Lisbon
const SINTRA = { lat: 38.8029, lng: -9.3817 }; // about 22 km away
const east = (at: { lat: number; lng: number }, metres: number) => ({ lat: at.lat, lng: at.lng + metres / (111_320 * Math.cos(at.lat * Math.PI / 180)) });
const fromHome = (at: { lat: number; lng: number }) => getDistanceMeters(HOME.lat, HOME.lng, at.lat, at.lng);
const spot = (taskId: string, at: { lat: number; lng: number }, inCentre = false, ms = 1): BrushSpot => ({ taskId, ...at, inCentre, at: ms });
const outing = (id: string, date: string, over: Partial<Outing> = {}): Outing =>
  ({ id, destination: id, centerLat: 0, centerLng: 0, date, createdAt: {}, ...over } as unknown as Outing);

describe('unplannedFind', () => {
  it('three brushes 6 km or more from home, within 3 km: a memory, centred on them, ended at the last', () => {
    const found = unplannedFind([
      spot('a', SINTRA, false, 10), spot('b', east(SINTRA, 1_000), false, 30), spot('c', east(SINTRA, 2_000), false, 20),
    ], fromHome);
    expect(found?.taskIds).toEqual(['a', 'b', 'c']);
    expect(found?.endedAt).toBe(30);
    expect(getDistanceMeters(found!.center.lat, found!.center.lng, east(SINTRA, 1_000).lat, east(SINTRA, 1_000).lng)).toBeLessThan(5);
  });

  it('two brushes: none', () => {
    expect(unplannedFind([spot('a', SINTRA), spot('b', east(SINTRA, 500))], fromHome)).toBeNull();
  });

  it('three near home: none', () => {
    expect(unplannedFind([spot('a', HOME), spot('b', east(HOME, 500)), spot('c', east(HOME, 1_000))], fromHome)).toBeNull();
  });

  it('three brushes far apart: none', () => {
    expect(unplannedFind([spot('a', SINTRA), spot('b', east(SINTRA, 1_000)), spot('c', east(SINTRA, 3_500))], fromHome)).toBeNull();
  });

  it('three inside one centre: none', () => {
    expect(unplannedFind([spot('a', SINTRA, true), spot('b', SINTRA, true), spot('c', SINTRA, true)], fromHome)).toBeNull();
  });

  it('brushes near home that morning do not count, and do not stop it', () => {
    const found = unplannedFind([spot('home', HOME), spot('a', SINTRA), spot('b', SINTRA), spot('c', SINTRA)], fromHome);
    expect(found?.taskIds).toEqual(['a', 'b', 'c']);
  });

  it('finds the centre across the antimeridian (review)', () => {
    const found = unplannedFind([
      spot('a', { lat: 0, lng: 179.99 }), spot('b', { lat: 0, lng: -179.99 }), spot('c', { lat: 0, lng: 179.99 }),
    ], () => 10_000);
    expect(Math.abs(Math.abs(found!.center.lng) - 180)).toBeLessThan(0.02);
  });

  it('no home set: none', () => {
    expect(unplannedFind([spot('a', SINTRA), spot('b', SINTRA), spot('c', SINTRA)], () => null)).toBeNull();
  });
});

describe('unplannedBlocked', () => {
  const DATE = '2026-12-06';

  it('is open for a user with no days at all', () => {
    expect(unplannedBlocked([], DATE)).toBe(false);
  });

  it('never fires again once the user has created a day', () => {
    expect(unplannedBlocked([outing('mine', '2026-01-03', { endedAt: {} as never })], DATE)).toBe(true);
  });

  it('a previous unplanned memory 20 days ago: none; 30 days ago: open', () => {
    expect(unplannedBlocked([outing('u', addLocalDays(DATE, -20)!, { unplanned: true })], DATE)).toBe(true);
    expect(unplannedBlocked([outing('u', addLocalDays(DATE, -UNPLANNED_GAP_DAYS)!, { unplanned: true })], DATE)).toBe(false);
  });

  it('a memory forgotten in Places still counts for the gap', () => {
    expect(unplannedBlocked([], DATE, addLocalDays(DATE, -20)!)).toBe(true);
  });

  it("a later memory blocks too: yesterday is looked at after today's was made (review)", () => {
    expect(unplannedBlocked([outing('u', '2026-12-07', { unplanned: true })], DATE)).toBe(true);
    expect(unplannedBlocked([], DATE, addLocalDays(DATE, 20)!)).toBe(true);
    expect(unplannedBlocked([outing('u', addLocalDays(DATE, UNPLANNED_GAP_DAYS)!, { unplanned: true })], DATE)).toBe(false);
  });

  it('one memory per date', () => {
    expect(unplannedBlocked([outing('unplanned-2026-12-06', DATE, { unplanned: true })], DATE)).toBe(true);
  });
});

describe('unplannedDates', () => {
  it('looks at yesterday any time, and today from 20:00', () => {
    expect(unplannedDates(new Date(2026, 11, 7, 9, 0))).toEqual(['2026-12-06']);
    expect(unplannedDates(new Date(2026, 11, 7, 20, 0))).toEqual(['2026-12-06', '2026-12-07']);
  });
});
