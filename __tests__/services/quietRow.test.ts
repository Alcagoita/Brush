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
    expect(pickQuietRow(all)).toEqual(c('update'));
  });

  it('gives the slot to a friend over every other row but the update (KAN-505, KAN-682)', () => {
    for (const kind of QUIET_ROW_ORDER.filter(k => k !== 'friend' && k !== 'update')) {
      expect(pickQuietRow([c(kind), c('friend')])?.kind).toBe('friend');
    }
  });

  it('keeps the order agreed for the slot', () => {
    expect(QUIET_ROW_ORDER).toEqual([
      'update', 'friend', 'location', 'tripOffer', 'comingUp', 'unplannedDay', 'favourite', 'notifications', 'cluster',
    ]);
  });

  it('shows the cluster row only when nothing above it wants the slot', () => {
    for (const kind of QUIET_ROW_ORDER.filter(k => k !== 'cluster')) {
      expect(pickQuietRow([c('cluster'), c(kind)])?.kind).toBe(kind);
    }
    expect(pickQuietRow([c('cluster')])?.kind).toBe('cluster');
  });
});

describe('quietSlotFreeFor', () => {
  it('is free when nothing above wants the slot', () => {
    expect(quietSlotFreeFor('favourite', [])).toBe(true);
    expect(quietSlotFreeFor('favourite', [c('cluster')])).toBe(true);
  });

  it('is taken when a row above wants it', () => {
    expect(quietSlotFreeFor('favourite', [c('comingUp')])).toBe(false);
    expect(quietSlotFreeFor('favourite', [null, c('unplannedDay')])).toBe(false);
  });
});
