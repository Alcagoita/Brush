/**
 * lantern.ts — KAN-301 state resolver + home hysteresis.
 *
 * Covers all states (incl. the unset no-home path and the `locating` held state
 * for home-set-but-no-fix), the mall > trip > home/outside priority, the
 * off-grid-trip exclusion, the online/offline label rule, and the enter-fast /
 * leave-slow home buffer (AC9).
 */
import {
  resolveLanternState,
  showDayOut,
  resolveHomeProximity,
  resolveAreaNotice,
  resolveLanternNotice,
  isLanternCall,
  HOME_ENTER_M,
  HOME_LEAVE_M,
} from '../../src/utils/lantern';
import { COPY, getCopyLanguage, setCopyLanguage } from '../../src/constants/copy';
import type { PlaceContext } from '../../src/services/proximity';

const mallCtx = (name: string): PlaceContext =>
  ({ kind: 'mall', snapshot: { name } } as unknown as PlaceContext);

const tripCtx = (
  destination: string,
  extra: { kind?: string; startDate?: string; endDate?: string } = {},
): PlaceContext =>
  ({ kind: 'trip', trip: { destination, kind: 'trip', ...extra } } as unknown as PlaceContext);

const TODAY = '2026-07-25';
const base = {
  placeContext: null as PlaceContext,
  todayIso: TODAY,
  homeSet: true,
  located: true,
  homeDistanceM: null as number | null,
  wasHome: false,
  cityName: null as string | null,
};

describe('resolveLanternState — states (KAN-301 AC1)', () => {
  it('Home when within the buffer and a home is set', () => {
    expect(resolveLanternState({ ...base, homeDistanceM: 40 })).toEqual({ kind: 'home' });
  });

  it('Outside (city name) when away and online', () => {
    expect(resolveLanternState({ ...base, homeDistanceM: 4000, cityName: 'Porto' }))
      .toEqual({ kind: 'outside', cityName: 'Porto' });
  });

  it('Outside shows whatever name the caller could stand behind — including offline (KAN-377)', () => {
    // The resolver no longer blanks the name when offline. Supplying only an
    // honest name (a live geocode, or the settlement stored with the POIs
    // cached at this position) is the hook's job; a null still reads "Outside".
    expect(resolveLanternState({ ...base, homeDistanceM: 4000, cityName: 'Porto' }))
      .toEqual({ kind: 'outside', cityName: 'Porto' });
    expect(resolveLanternState({ ...base, homeDistanceM: 4000, cityName: null }))
      .toEqual({ kind: 'outside', cityName: null });
  });

  it('Mall, with the centre name, when inside a centre outline (KAN-513)', () => {
    const centre = { kind: 'centre', venueId: 'centro-comercial-colombo', name: 'Centro Comercial Colombo' } as PlaceContext;
    expect(resolveLanternState({ ...base, placeContext: centre, homeDistanceM: 4000 }))
      .toEqual({ kind: 'mall', name: 'Centro Comercial Colombo' });
  });

  it('Mall when placeContext is a mall', () => {
    expect(resolveLanternState({ ...base, placeContext: mallCtx('Colombo'), homeDistanceM: 4000 }))
      .toEqual({ kind: 'mall', name: 'Colombo' });
  });

  it('Trip when today is within the trip dates', () => {
    expect(resolveLanternState({ ...base, placeContext: tripCtx('Faro', { startDate: '2026-07-20', endDate: '2026-07-30' }), homeSet: false }))
      .toEqual({ kind: 'trip', destination: 'Faro' });
  });

  it('works without a home: the area, or "locating" until there is a position (KAN-678)', () => {
    const noHome = { ...base, homeSet: false };
    expect(resolveLanternState({ ...noHome, cityName: 'Odivelas' })).toEqual({ kind: 'outside', cityName: 'Odivelas' });
    expect(resolveLanternState(noHome)).toEqual({ kind: 'outside', cityName: null });
    expect(resolveLanternState({ ...noHome, located: false })).toEqual({ kind: 'locating' });
  });

  it('never says home without one, even just after it was removed (KAN-678)', () => {
    expect(resolveLanternState({ ...base, homeSet: false, wasHome: true }).kind).toBe('outside');
  });

  it('a centre still leads without a home (KAN-678)', () => {
    expect(resolveLanternState({ ...base, homeSet: false, placeContext: mallCtx('Colombo') }).kind).toBe('mall');
  });

  it('locating when home is set but the position is not known yet (no Outside flash)', () => {
    expect(resolveLanternState({ ...base, homeSet: true, located: false })).toEqual({ kind: 'locating' });
  });
});

describe('resolveLanternState — priority & filtering', () => {
  it('mall beats trip', () => {
    expect(resolveLanternState({ ...base, placeContext: mallCtx('Colombo'), homeDistanceM: 4000 }).kind).toBe('mall');
  });

  it('trip beats home/outside', () => {
    expect(resolveLanternState({ ...base, placeContext: tripCtx('Faro'), homeDistanceM: 10, wasHome: true }).kind).toBe('trip');
  });

  it('off-grid "trips" are not a trip state — fall through to home/outside', () => {
    expect(resolveLanternState({ ...base, placeContext: tripCtx('Hike', { kind: 'offgrid' }), homeDistanceM: 4000, cityName: 'Sintra' }))
      .toEqual({ kind: 'outside', cityName: 'Sintra' });
  });

  it('a trip whose dates are in the past does not fire', () => {
    expect(resolveLanternState({ ...base, placeContext: tripCtx('Faro', { startDate: '2026-01-01', endDate: '2026-01-10' }), homeDistanceM: 4000, cityName: 'Porto' }))
      .toEqual({ kind: 'outside', cityName: 'Porto' });
  });
});

describe('resolveAreaNotice — which line the zone owes (KAN-349 AC1/AC2)', () => {
  it('building when we are on the fallback source and the area is being prepared', () => {
    expect(resolveAreaNotice({ source: 'osm', coverageStatus: 'building' })).toBe('building');
  });

  it('degraded when we are on the fallback source for any other reason', () => {
    expect(resolveAreaNotice({ source: 'osm', coverageStatus: 'none' })).toBe('degraded');
    expect(resolveAreaNotice({ source: 'osm', coverageStatus: 'ready' })).toBe('degraded');
    // No coverage answer has landed yet — still a fault, not progress.
    expect(resolveAreaNotice({ source: 'osm', coverageStatus: undefined })).toBe('degraded');
  });

  it('nothing on a normal empty result — an empty answer is an answer (AC2)', () => {
    // A covered area that genuinely has no places nearby answers from
    // Cloudflare. It must never produce a line.
    expect(resolveAreaNotice({ source: 'cloudflare', coverageStatus: 'ready' })).toBeNull();
  });

  it('nothing offline, and nothing before the first search', () => {
    expect(resolveAreaNotice({ source: 'cache', coverageStatus: undefined })).toBeNull();
    expect(resolveAreaNotice({ source: null, coverageStatus: undefined })).toBeNull();
  });
});

describe('resolveHomeProximity — hysteresis buffer (KAN-301 AC9, KAN-342 follow-up)', () => {
  it('enters Home at ≤1000 m, leaves only past 1200 m', () => {
    expect(resolveHomeProximity(HOME_ENTER_M, false)).toBe(true);   // 1000 → enter
    expect(resolveHomeProximity(1001, false)).toBe(false);          // 1001 → stay out
    expect(resolveHomeProximity(HOME_LEAVE_M, true)).toBe(true);    // 1200 → still home
    expect(resolveHomeProximity(1201, true)).toBe(false);           // 1201 → leave
  });

  it('a position oscillating between 950 m and 1150 m produces no change after the first entry', () => {
    const samples = [1200, 950, 1150, 950, 1150, 950]; // starts outside, enters, then jitters across the boundary
    let wasHome = false;
    const kinds: string[] = [];
    for (const d of samples) {
      const state = resolveLanternState({ ...base, homeDistanceM: d, wasHome });
      wasHome = state.kind === 'home';
      kinds.push(state.kind);
    }
    // 1200 = outside; entry at the first 950; every later 1150/950 stays Home
    // because leaving needs >1200. One transition, total.
    expect(kinds).toEqual(['outside', 'home', 'home', 'home', 'home', 'home']);
  });
});

describe('resolveLanternNotice — one line, first wins (KAN-519)', () => {
  const quiet = { areaNotice: null, batterySaver: false, nothingInCentre: false, nothingNear: false };

  it('says nothing when there is nothing to say', () => {
    expect(resolveLanternNotice(quiet)).toBeNull();
  });

  it('says a centre solves nothing on the list', () => {
    expect(resolveLanternNotice({ ...quiet, nothingInCentre: true })).toBe('nothingInCentre');
  });

  it.each(['building', 'degraded'] as const)('lets %s win over the centre line', areaNotice => {
    expect(resolveLanternNotice({ ...quiet, areaNotice, nothingInCentre: true })).toBe(areaNotice);
  });

  it('an update it needs comes before every other line (KAN-682)', () => {
    expect(resolveLanternNotice({
      ...quiet, updateNeeded: true, areaNotice: 'degraded', batterySaver: true, favouriteNear: true, nothingNear: true,
    })).toBe('updateNeeded');
  });

  it.each(['looking', 'noAnswer'] as const)('"%s" comes before saving battery and the hint, after a favourite, an update and the coverage line (KAN-720)', lookingLine => {
    expect(resolveLanternNotice({ ...quiet, lookingLine, batterySaver: true, firstDaysHint: true, nothingNear: true })).toBe(lookingLine);
    expect(resolveLanternNotice({ ...quiet, lookingLine, favouriteNear: true })).toBe('favouriteNear');
    expect(resolveLanternNotice({ ...quiet, lookingLine, updateNeeded: true })).toBe('updateNeeded');
    expect(resolveLanternNotice({ ...quiet, lookingLine, areaNotice: 'nearestOnly' })).toBe('nearestOnly');
  });

  it('says nothing on the list is close by (KAN-504)', () => {
    expect(resolveLanternNotice({ ...quiet, nothingNear: true })).toBe('nothingNear');
  });

  it('says what is close by is probably closed, instead of nothing (KAN-616)', () => {
    expect(resolveLanternNotice({ ...quiet, nothingNear: true, closedNear: true })).toBe('closedNear');
  });

  it('a closed place alone says nothing while Nearby is not silent (KAN-616)', () => {
    expect(resolveLanternNotice({ ...quiet, nothingNear: false, closedNear: true })).toBeNull();
  });

  it('the closed line yields like the nothing line', () => {
    expect(resolveLanternNotice({ ...quiet, batterySaver: true, nothingNear: true, closedNear: true })).toBe('saving');
    expect(resolveLanternNotice({ ...quiet, areaNotice: 'degraded', nothingNear: true, closedNear: true })).toBe('degraded');
  });

  it.each(['building', 'degraded'] as const)('never claims nothing is close by while %s', areaNotice => {
    expect(resolveLanternNotice({ ...quiet, areaNotice, nothingNear: true })).toBe(areaNotice);
  });

  it('puts saving battery above nothing close by', () => {
    expect(resolveLanternNotice({ ...quiet, batterySaver: true, nothingNear: true })).toBe('saving');
  });

  // KAN-508 — the first-days hint: below saving and the coverage lines, above
  // the "nothing" lines (owner, 2026-12-08).
  it('shows the first-days hint when nothing above it speaks', () => {
    expect(resolveLanternNotice({ ...quiet, firstDaysHint: true })).toBe('firstDaysHint');
  });

  it('never shows the hint while saving battery', () => {
    expect(resolveLanternNotice({ ...quiet, batterySaver: true, firstDaysHint: true })).toBe('saving');
  });

  it.each(['building', 'degraded'] as const)('lets %s win over the hint', areaNotice => {
    expect(resolveLanternNotice({ ...quiet, areaNotice, firstDaysHint: true })).toBe(areaNotice);
  });

  it('puts the hint above nothing close by and nothing in here', () => {
    expect(resolveLanternNotice({ ...quiet, firstDaysHint: true, nothingNear: true })).toBe('firstDaysHint');
    expect(resolveLanternNotice({ ...quiet, firstDaysHint: true, nothingInCentre: true })).toBe('firstDaysHint');
  });

  it('puts saving battery first', () => {
    expect(resolveLanternNotice({ areaNotice: 'building', batterySaver: true, nothingInCentre: true, nothingNear: false })).toBe('saving');
  });
});

it('has the centre line in both languages, naming no centre and no count (KAN-519)', () => {
  const original = getCopyLanguage();
  try {
    setCopyLanguage('en');
    expect(COPY.lantern.nothingInCentre).toBe('Nothing on your list in here.');
    setCopyLanguage('pt-PT');
    expect(COPY.lantern.nothingInCentre).toBe('Nada da tua lista aqui dentro.');
  } finally {
    setCopyLanguage(original);
  }
});

// KAN-509 — the two calls, in the owner's order (2026-12-08): favourite close
// by > saving > building/degraded > hint > nothing lines.
describe('resolveLanternNotice — the Lantern calls (KAN-509)', () => {
  const quiet = { areaNotice: null, batterySaver: false, nothingInCentre: false, nothingNear: false };

  it('puts a favourite close by first, even while saving battery', () => {
    expect(resolveLanternNotice({ ...quiet, favouriteNear: true, firstDaysHint: true, nothingNear: true })).toBe('favouriteNear');
    expect(resolveLanternNotice({ ...quiet, batterySaver: true, favouriteNear: true })).toBe('favouriteNear');
  });

  it.each(['building', 'degraded'] as const)('never calls about a favourite while %s', areaNotice => {
    expect(resolveLanternNotice({ ...quiet, areaNotice, favouriteNear: true })).toBe(areaNotice);
  });

  it('gives the dot to the call and nothing else', () => {
    expect(isLanternCall('favouriteNear')).toBe(true);
    for (const n of ['saving', 'building', 'degraded', 'firstDaysHint', 'nothingInCentre', 'nothingNear', null] as const) {
      expect(isLanternCall(n)).toBe(false);
    }
  });

  it('no dot while saving unless the favourite line shows', () => {
    expect(isLanternCall(resolveLanternNotice({ ...quiet, batterySaver: true }))).toBe(false);
    expect(isLanternCall(resolveLanternNotice({ ...quiet, batterySaver: true, favouriteNear: true }))).toBe(true);
  });
});

describe('showDayOut (KAN-595)', () => {
  it('shows a live day over every state but a shopping centre', () => {
    const states = [
      { kind: 'home' }, { kind: 'outside', cityName: 'Viseu' }, { kind: 'trip', destination: 'Faro' },
      { kind: 'locating' }, { kind: 'unavailable' },
    ] as const;
    states.forEach(state => expect(showDayOut(state, 'Viseu')).toEqual({ kind: 'day', name: 'Viseu' }));
  });

  it('leaves the centre leading inside one', () => {
    expect(showDayOut({ kind: 'mall', name: 'Colombo' }, 'Viseu')).toEqual({ kind: 'mall', name: 'Colombo' });
  });

  it('changes nothing without a live day', () => {
    expect(showDayOut({ kind: 'home' }, null)).toEqual({ kind: 'home' });
  });
});
