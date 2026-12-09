/** KAN-507 — a trip that starts soon: when Today's quiet row shows it. */
import { comingUpWinner, resolveTripSoon, TRIP_SOON_DAYS } from '../../src/services/tripSoon';
import type { Trip } from '../../src/types';

const trip = (id: string, over: Partial<Trip> = {}): Trip => ({
  id, destination: id, placeRef: '', centerLat: 0, centerLng: 0,
  areaRadius: 5_000, cacheAreaId: `area-${id}`, expiresAt: 0,
  createdAt: { toMillis: () => 0 } as Trip['createdAt'],
  ...over,
});
const onPhone = () => true;
const TODAY = '2026-12-09';

describe('resolveTripSoon', () => {
  it('is three days', () => { expect(TRIP_SOON_DAYS).toBe(3); });

  it('shows a trip starting in three days', () => {
    expect(resolveTripSoon([trip('faro', { startDate: '2026-12-12' })], TODAY, onPhone)?.id).toBe('faro');
  });

  it('shows nothing four days out', () => {
    expect(resolveTripSoon([trip('faro', { startDate: '2026-12-13' })], TODAY, onPhone)).toBeNull();
  });

  it('shows nothing on the start date: the Lantern takes over', () => {
    expect(resolveTripSoon([trip('faro', { startDate: TODAY })], TODAY, onPhone)).toBeNull();
  });

  it('shows nothing once the trip has started', () => {
    expect(resolveTripSoon([trip('faro', { startDate: '2026-12-07', endDate: '2026-12-12' })], TODAY, onPhone)).toBeNull();
  });

  it('shows nothing for a trip without dates', () => {
    expect(resolveTripSoon([trip('faro')], TODAY, onPhone)).toBeNull();
  });

  it('shows nothing for an off-grid window', () => {
    expect(resolveTripSoon([trip('hike', { kind: 'offgrid', startDate: '2026-12-10' })], TODAY, onPhone)).toBeNull();
  });

  it('picks the one starting first', () => {
    const trips = [trip('porto', { startDate: '2026-12-12' }), trip('faro', { startDate: '2026-12-10' })];
    expect(resolveTripSoon(trips, TODAY, onPhone)?.id).toBe('faro');
  });

  it('shows nothing when the area is not on the phone', () => {
    const areaOnPhone = jest.fn(() => false);
    expect(resolveTripSoon([trip('faro', { startDate: '2026-12-10' })], TODAY, areaOnPhone)).toBeNull();
    expect(areaOnPhone).toHaveBeenCalledWith('area-faro');
  });

  it('falls back to a later trip whose area is on the phone', () => {
    const trips = [trip('faro', { startDate: '2026-12-10' }), trip('porto', { startDate: '2026-12-11' })];
    expect(resolveTripSoon(trips, TODAY, area => area === 'area-porto')?.id).toBe('porto');
  });

  it('follows the day: it appears, then leaves on the start date', () => {
    const trips = [trip('faro', { startDate: '2026-12-12' })];
    expect(resolveTripSoon(trips, '2026-12-08', onPhone)).toBeNull();
    expect(resolveTripSoon(trips, '2026-12-09', onPhone)?.id).toBe('faro');
    expect(resolveTripSoon(trips, '2026-12-11', onPhone)?.id).toBe('faro');
    expect(resolveTripSoon(trips, '2026-12-12', onPhone)).toBeNull();
  });
});

describe('comingUpWinner — a day out and a trip share one level', () => {
  it('shows the one starting first', () => {
    expect(comingUpWinner('2026-12-12', '2026-12-10')).toBe('trip');
    expect(comingUpWinner('2026-12-10', '2026-12-12')).toBe('dayOut');
  });

  it('shows the day out on the same date', () => {
    expect(comingUpWinner('2026-12-11', '2026-12-11')).toBe('dayOut');
  });

  it('shows whichever is there alone, or nothing', () => {
    expect(comingUpWinner(null, '2026-12-11')).toBe('trip');
    expect(comingUpWinner('2026-12-11', null)).toBe('dayOut');
    expect(comingUpWinner(null, null)).toBeNull();
  });
});
