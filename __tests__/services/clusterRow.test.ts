/**
 * clusterRow — KAN-504: when Nearby is silent, the Lantern's line and the one
 * quiet row (cluster form, nearest form, or none).
 */
jest.mock('expo-sqlite', () => ({ openDatabaseSync: jest.fn() }));
// maps.ts pulls native Firebase modules in; only its haversine is needed here.
jest.mock('../../src/services/placesFunctions', () => ({
  searchNearbyPlacesProxy: jest.fn(),
  placesAutocompleteProxy: jest.fn(),
  getPlaceDetailsProxy:    jest.fn(),
}));
jest.mock('../../src/services/cloudflarePoiFunctions', () => ({
  cloudflareCoverageProxy: jest.fn(),
  cloudflarePoiAllProxy:   jest.fn(),
}));

import {
  closedNearTaskIds, nextHoursChange, clusterRowCoversFooter, clusterRowKinds, resolveClusterRow, type ClusterRowInput,
} from '../../src/services/clusterRow';
import { __resetSeenPlacesForTests, addSeen } from '../../src/services/seenPlaces';
import type { NearbyPlace } from '../../src/services/maps';
import type { Task } from '../../src/types';

const HERE = { lat: 38.7, lng: -9.14 };
const NOON = new Date(2026, 11, 8, 12, 0);

const task = (id: string, poi: string, over: Partial<Task> = {}): Task =>
  ({ id, title: id, category: 'errands', done: false, poi, createdAt: {}, ...over } as unknown as Task);
/** A place `dLat` degrees north of HERE (≈111 m per 0.001). */
const place = (id: string, dLat: number, over: Partial<NearbyPlace> = {}): NearbyPlace => ({
  placeId: id, name: id, lat: HERE.lat + dLat, lng: HERE.lng,
  distanceMeters: Math.round(dLat * 111_195), ...over,
} as NearbyPlace);

const base = (over: Partial<ClusterRowInput> = {}): ClusterRowInput => ({
  coords: HERE,
  nearbyReady: true,
  lantern: 'home',
  areaNotice: false,
  tasks: [task('cash', 'atm'), task('meds', 'pharmacy')],
  nearbySilent: true,
  inReach: { atm: [place('atm-1', 0.008)], pharmacy: [place('ph-1', 0.0085)] },
  favourites: [],
  now: NOON,
  ...over,
});

describe('resolveClusterRow — when anything shows', () => {
  const NOTHING = { sentence: false, row: null };

  it('shows nothing without a settled position', () => {
    expect(resolveClusterRow(base({ coords: null }))).toEqual(NOTHING);
  });

  it('shows nothing before the engine has searched here', () => {
    expect(resolveClusterRow(base({ nearbyReady: false }))).toEqual(NOTHING);
  });

  it.each(['mall', 'locating', 'unavailable'] as const)('shows nothing in the %s state', lantern => {
    expect(resolveClusterRow(base({ lantern }))).toEqual(NOTHING);
  });

  it.each(['home', 'outside', 'trip'] as const)('speaks in the %s state', lantern => {
    expect(resolveClusterRow(base({ lantern })).sentence).toBe(true);
  });

  it('shows nothing while the area is still being learned or degraded', () => {
    expect(resolveClusterRow(base({ areaNotice: true }))).toEqual(NOTHING);
  });

  it('shows nothing without an open task tied to a place', () => {
    expect(resolveClusterRow(base({ tasks: [task('call', '', { poi: undefined })] }))).toEqual(NOTHING);
    expect(resolveClusterRow(base({ tasks: [task('done', 'atm', { done: true })] }))).toEqual(NOTHING);
    expect(resolveClusterRow(base({ tasks: [task('bday', 'gift_shop', { kind: 'birthday' } as Partial<Task>)] }))).toEqual(NOTHING);
  });

  it('shows nothing while Nearby has something', () => {
    expect(resolveClusterRow(base({ nearbySilent: false }))).toEqual(NOTHING);
  });
});

describe('resolveClusterRow — which row', () => {
  it('offers the cluster when two tasks have places close together', () => {
    const { sentence, row } = resolveClusterRow(base());
    expect(sentence).toBe(true);
    expect(row?.kind).toBe('cluster');
    if (row?.kind !== 'cluster') { return; }
    expect(row.tasks.map(t => t.id).sort()).toEqual(['cash', 'meds']);
    // Measured from here to the cluster's anchor, one of its own places.
    expect([890, 945]).toContain(Math.round(row.distanceM / 5) * 5);
  });

  it('falls back to the nearest place when no two places sit together', () => {
    const { row } = resolveClusterRow(base({
      inReach: { atm: [place('atm-1', 0.006)], pharmacy: [place('ph-1', 0.017)] },
    }));
    expect(row).toMatchObject({ kind: 'nearest', task: { id: 'cash' }, place: { placeId: 'atm-1' } });
  });

  it('counts a pair only within One trip\'s ruler: 600 m apart is the nearest form', () => {
    const { row } = resolveClusterRow(base({
      inReach: { atm: [place('atm-1', 0.008)], pharmacy: [place('ph-1', 0.0134)] },
    }));
    expect(row).toMatchObject({ kind: 'nearest', task: { id: 'cash' } });
  });

  it('keeps the cluster for a pair within One trip\'s ruler', () => {
    const { row } = resolveClusterRow(base({
      inReach: { atm: [place('atm-1', 0.008)], pharmacy: [place('ph-1', 0.0096)] },
    }));
    expect(row?.kind).toBe('cluster');
  });

  it('counts each task only by a place that solves it, brand included', () => {
    const { row } = resolveClusterRow(base({
      tasks: [
        task('cash', 'atm'),
        task('cgd', 'bank', { poiBrand: 'CGD' } as Partial<Task>),
        task('bpi', 'bank', { poiBrand: 'BPI' } as Partial<Task>),
      ],
      inReach: {
        atm: [place('atm-1', 0.008)],
        bank: [place('bpi-1', 0.0082, { brand: 'BPI' }), place('cgd-1', 0.016, { brand: 'CGD' })],
      },
    }));
    expect(row?.kind).toBe('cluster');
    if (row?.kind !== 'cluster') { return; }
    expect(row.tasks.map(t => t.id).sort()).toEqual(['bpi', 'cash']);
  });

  it('is not crowded out by many places inside Nearby\'s 400 m', () => {
    const crowd = Array.from({ length: 60 }, (_, i) => place(`near-${i}`, 0.002));
    const { row } = resolveClusterRow(base({
      tasks: [task('meds', 'pharmacy')],
      inReach: { pharmacy: [...crowd, place('ph-far', 0.009)] },
    }));
    expect(row).toMatchObject({ kind: 'nearest', place: { placeId: 'ph-far' } });
  });

  it('gives the nearest form when only one task has a place', () => {
    const { row } = resolveClusterRow(base({ inReach: { pharmacy: [place('ph-1', 0.0085)] } }));
    expect(row).toMatchObject({ kind: 'nearest', task: { id: 'meds' } });
  });

  it('never offers a place inside Nearby\'s 400 m', () => {
    const result = resolveClusterRow(base({ inReach: { atm: [place('atm-1', 0.003)], pharmacy: [place('ph-1', 0.0033)] } }));
    expect(result).toEqual({ sentence: true, row: null });
  });

  it('never offers a place beyond the reach of an offer', () => {
    expect(resolveClusterRow(base({ inReach: { atm: [place('atm-1', 0.019)] } })).row).toBeNull();
  });

  it('keeps the sentence when the phone knows no place', () => {
    expect(resolveClusterRow(base({ inReach: {} }))).toEqual({ sentence: true, row: null });
  });

  it('leaves out a place that is closed right now', () => {
    const closed = place('ph-1', 0.0085, { openMin: 9 * 60, closeMin: 11 * 60 });
    const { row } = resolveClusterRow(base({ inReach: { atm: [place('atm-1', 0.008)], pharmacy: [closed] } }));
    expect(row).toMatchObject({ kind: 'nearest', task: { id: 'cash' } });
  });

  it('respects the brand a task asks for', () => {
    const { row } = resolveClusterRow(base({
      tasks: [task('bank', 'bank', { poiBrand: 'CGD' } as Partial<Task>)],
      inReach: { bank: [place('other', 0.006, { brand: 'BPI' }), place('cgd', 0.009, { brand: 'CGD' })] },
    }));
    expect(row).toMatchObject({ kind: 'nearest', place: { placeId: 'cgd' } });
  });

  it('lets the user\'s favourite brand stand for its kind over a nearer place', () => {
    const { row } = resolveClusterRow(base({
      tasks: [task('coffee', 'cafe')],
      inReach: { cafe: [place('Other', 0.006), place('Delta', 0.009)] },
      favourites: [{ poiType: 'cafe', name: 'Delta' }],
    }));
    expect(row).toMatchObject({ kind: 'nearest', place: { name: 'Delta' } });
    expect(row?.distanceM).toBe(Math.round(0.009 * 111_195));
  });
});

describe('clusterRowKinds', () => {
  it('lists each open kind once', () => {
    expect(clusterRowKinds([task('a', 'atm'), task('b', 'atm'), task('c', 'pharmacy', { done: true })])).toEqual(['atm']);
  });
});

describe('clusterRowCoversFooter — "One trip for all of these" steps aside only for the same offer', () => {
  const cash = task('cash', 'atm');
  const meds = task('meds', 'pharmacy');
  const bread = task('bread', 'bakery');
  const cluster = { kind: 'cluster' as const, tasks: [cash, meds], distanceM: 900 };

  it('hides the footer when it would carry the same tasks', () => {
    expect(clusterRowCoversFooter(cluster, [meds, cash])).toBe(true);
  });

  it('keeps the footer when it covers more tasks', () => {
    expect(clusterRowCoversFooter(cluster, [cash, meds, bread])).toBe(false);
  });

  it('keeps the footer for the nearest form or no row', () => {
    expect(clusterRowCoversFooter(null, [cash, meds])).toBe(false);
    expect(clusterRowCoversFooter({ kind: 'nearest', task: cash, place: place('a', 0.008), distanceM: 890 }, [cash])).toBe(false);
  });
});

describe('closedNearTaskIds (KAN-616)', () => {
  // Open 09:00-13:00; at 20:00 it is closed.
  const EVENING = new Date(2026, 11, 8, 20, 0);
  const hours = { openMin: 540, closeMin: 780 };

  it('marks a task whose matching place is close by and closed', () => {
    const ids = closedNearTaskIds([task('meds', 'pharmacy')], { pharmacy: [place('p', 0.001, hours)] }, EVENING);
    expect([...ids]).toEqual(['meds']);
  });

  it('not when the place is open', () => {
    expect(closedNearTaskIds([task('meds', 'pharmacy')], { pharmacy: [place('p', 0.001, hours)] }, NOON).size).toBe(0);
  });

  it("not when the closed place is beyond Nearby's radius", () => {
    expect(closedNearTaskIds([task('meds', 'pharmacy')], { pharmacy: [place('p', 0.005, hours)] }, EVENING).size).toBe(0);
  });

  it('not when the closed place does not serve the task (another brand)', () => {
    const tasks = [task('bank', 'bank', { poiBrand: 'CGD' } as Partial<Task>)];
    expect(closedNearTaskIds(tasks, { bank: [place('bpi', 0.001, { ...hours, brand: 'BPI' })] }, EVENING).size).toBe(0);
    expect([...closedNearTaskIds(tasks, { bank: [place('cgd', 0.001, { ...hours, brand: 'CGD' })] }, EVENING)]).toEqual(['bank']);
  });

  it('a place with no hours is never closed', () => {
    expect(closedNearTaskIds([task('meds', 'pharmacy')], { pharmacy: [place('p', 0.001)] }, EVENING).size).toBe(0);
  });

  it('done tasks and birthdays are left out', () => {
    const tasks = [task('meds', 'pharmacy', { done: true }), task('bday', 'pharmacy', { kind: 'birthday' })];
    expect(closedNearTaskIds(tasks, { pharmacy: [place('p', 0.001, hours)] }, EVENING).size).toBe(0);
  });
});

describe('nextHoursChange (KAN-616)', () => {
  const hours = { openMin: 540, closeMin: 780 }; // 09:00-13:00
  const at = (h: number, m = 0) => new Date(2026, 11, 8, h, m);

  it('the closing time when the place is open', () => {
    expect(nextHoursChange([task('meds', 'pharmacy')], { pharmacy: [place('p', 0.001, hours)] }, at(10))).toEqual(at(13));
  });

  it('the opening time before it opens', () => {
    expect(nextHoursChange([task('meds', 'pharmacy')], { pharmacy: [place('p', 0.001, hours)] }, at(7))).toEqual(at(9));
  });

  it("tomorrow's opening once it has closed", () => {
    expect(nextHoursChange([task('meds', 'pharmacy')], { pharmacy: [place('p', 0.001, hours)] }, at(20)))
      .toEqual(new Date(2026, 11, 9, 9, 0));
  });

  it('the earliest change among places close by, ignoring far ones and places with no hours', () => {
    const inReach = { pharmacy: [place('a', 0.001, hours), place('b', 0.002, { openMin: 600, closeMin: 660 }), place('far', 0.005, { openMin: 600, closeMin: 610 }), place('c', 0.001)] };
    expect(nextHoursChange([task('meds', 'pharmacy')], inReach, at(10, 30))).toEqual(at(11));
  });

  it('null with no hours to wait for', () => {
    expect(nextHoursChange([task('meds', 'pharmacy')], { pharmacy: [place('p', 0.001)] }, at(10))).toBeNull();
    expect(nextHoursChange([], { pharmacy: [place('p', 0.001, hours)] }, at(10))).toBeNull();
  });
});

it('a place already seen on a walk is not somewhere to go (KAN-708)', () => {
  __resetSeenPlacesForTests();
  const walk = task('walk', 'church', { asYouGo: true });
  const church = place('sé', 0.008);
  const input = base({ tasks: [walk], inReach: { church: [church] } });
  expect(resolveClusterRow(input).row).not.toBeNull();
  addSeen('walk', church, 'Sé');
  expect(resolveClusterRow(input).row).toBeNull();
});
