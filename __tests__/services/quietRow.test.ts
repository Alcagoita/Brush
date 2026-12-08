/**
 * quietRow — KAN-504: Today's quiet-row slot shows at most one row.
 */
import { QUIET_ROW_ORDER, pickQuietRow, quietSlotFreeFor, type QuietRowKind } from '../../src/services/quietRow';

const c = (kind: QuietRowKind) => ({ kind });

describe('pickQuietRow', () => {
  it('returns null when no row wants the slot', () => {
    expect(pickQuietRow([])).toBeNull();
    expect(pickQuietRow([null, undefined])).toBeNull();
  });

  it('returns exactly one row, the highest in the order', () => {
    const all = [...QUIET_ROW_ORDER].reverse().map(c);
    expect(pickQuietRow(all)).toEqual(c('friend'));
  });

  it('gives the slot to a friend over every other row (KAN-505)', () => {
    for (const kind of QUIET_ROW_ORDER.filter(k => k !== 'friend')) {
      expect(pickQuietRow([c(kind), c('friend')])?.kind).toBe('friend');
    }
  });

  it('keeps the order agreed for the slot', () => {
    expect(QUIET_ROW_ORDER).toEqual([
      'friend', 'tripOffer', 'comingUp', 'unplannedDay', 'aroundHere', 'favourite', 'cluster',
    ]);
  });

  it('shows the cluster row only when nothing above it wants the slot', () => {
    for (const kind of QUIET_ROW_ORDER.filter(k => k !== 'cluster')) {
      expect(pickQuietRow([c('cluster'), c(kind)])?.kind).toBe(kind);
    }
    expect(pickQuietRow([c('cluster')])?.kind).toBe('cluster');
  });

  // The chain this replaced: upcoming day → unplanned day → around here.
  it('picks the same row the old chain did, for every combination of the three existing rows', () => {
    for (const upcoming of [false, true]) {
      for (const unplanned of [false, true]) {
        for (const away of [false, true]) {
          const old = upcoming ? 'comingUp' : unplanned ? 'unplannedDay' : away ? 'aroundHere' : null;
          const picked = pickQuietRow([
            upcoming ? c('comingUp') : null,
            unplanned ? c('unplannedDay') : null,
            away ? c('aroundHere') : null,
          ]);
          expect(picked?.kind ?? null).toBe(old);
        }
      }
    }
  });
});

describe('quietSlotFreeFor', () => {
  it('is free when nothing above wants the slot', () => {
    expect(quietSlotFreeFor('aroundHere', [])).toBe(true);
    expect(quietSlotFreeFor('aroundHere', [c('cluster')])).toBe(true);
  });

  it('is taken when a row above wants it', () => {
    expect(quietSlotFreeFor('aroundHere', [c('comingUp')])).toBe(false);
    expect(quietSlotFreeFor('aroundHere', [null, c('unplannedDay')])).toBe(false);
  });
});
