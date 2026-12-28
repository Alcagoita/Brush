import { describe, expect, it } from 'vitest';
import { servedCloseMin } from '../brandHours';

describe('servedCloseMin (KAN-683)', () => {
  it('moves a FNAC closing time to 22:00', () => {
    expect(servedCloseMin('Fnac', 1140)).toBe(1320);
  });

  it('never brings a later closing time forward', () => {
    expect(servedCloseMin('Fnac', 1380)).toBe(1380);
  });

  it('adds no window to a place without one', () => {
    expect(servedCloseMin('Fnac', null)).toBeNull();
  });

  it('leaves other brands and unbranded places alone', () => {
    expect(servedCloseMin('Bertrand', 1140)).toBe(1140);
    expect(servedCloseMin(null, 1140)).toBe(1140);
  });
});
