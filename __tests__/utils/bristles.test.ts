/** KAN-703 — the bristles of a brush stroke, the same shape as on the watch. */

import fs from 'fs';
import path from 'path';
import { bristlePaths, ROW_OVERRUN, TITLE_OVERRUN } from '../../src/utils/bristles';

/** Every curve as [x0, y0, cx, cy, x1, y1]. */
const curves = (d: string) => d.split('M').filter(Boolean).map(c => c.split(/[Q ]/).map(Number));

describe('a row', () => {
  const { body, streaks, thickness } = bristlePaths(360, 68, 'row');
  const bristles = curves(body);

  it('is 22 bristles from before its left edge to past its right one', () => {
    expect(bristles).toHaveLength(22);
    for (const [x0, , , , x1] of bristles) {
      expect(x0).toBeLessThan(0);
      expect(x1).toBeGreaterThan(360);
      expect(x1).toBeLessThanOrEqual(360 + ROW_OVERRUN);
    }
  });

  it('has a ragged front', () => {
    const ends = bristles.map(b => b[4]);
    expect(new Set(ends).size).toBeGreaterThan(15);
    expect(Math.max(...ends) - Math.min(...ends)).toBeGreaterThan(20);
  });

  it('leaves no gap between bristles', () => {
    bristles.slice(1).forEach((b, i) => expect(b[1] - bristles[i][1]).toBeLessThan(thickness));
  });

  it('has wet lines along both edges, none ahead of the paint', () => {
    const lines = curves(streaks);
    expect(lines.filter(l => l[1] < 34).length).toBeGreaterThan(4);
    expect(lines.filter(l => l[1] > 34).length).toBeGreaterThan(4);
    lines.forEach(([x0, , , , x1]) => {
      expect(x0).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThan(360 + ROW_OVERRUN);
    });
  });

  it('is the same every time', () => {
    expect(bristlePaths(360, 68, 'row').body).toBe(body);
  });
});

describe('a title', () => {
  it.each([[24, 20], [120, 20], [260, 40]])('of %i by %i is covered, and the paint ends just after it', (width, height) => {
    const { body, thickness } = bristlePaths(width, height, 'title');
    const bristles = curves(body);
    expect(bristles).toHaveLength(22);
    expect(Math.min(...bristles.map(b => b[1])) - thickness / 2).toBeLessThanOrEqual(2);
    expect(Math.max(...bristles.map(b => b[1])) + thickness / 2).toBeGreaterThanOrEqual(height);
    for (const [x0, y0, , , x1] of bristles) {
      expect(x0).toBeLessThan(0);
      expect(x1).toBeGreaterThan(width - 8);
      expect(x1).toBeLessThanOrEqual(width + TITLE_OVERRUN);
      expect(y0).toBeGreaterThanOrEqual(0);
      expect(y0).toBeLessThanOrEqual(height + 3);
    }
  });
});

it('draws nothing before the size is known', () => {
  for (const [w, h] of [[0, 0], [100, 0], [0, 20], [100, -8]]) {
    expect(bristlePaths(w, h, 'row').body).toBe('');
  }
});

it("has the watch's own bristles", () => {
  const watch = fs.readFileSync(path.join(__dirname, '../../wear/src/main/java/com/brush/wear/ui/Faces.kt'), 'utf8');
  expect(watch).toContain('sin(i * 91.7 + 4.3) * 43758.5');
  expect(watch).toContain('BRISTLES = 22');
});
