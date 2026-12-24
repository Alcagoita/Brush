/**
 * achievements.test.ts — the achievement definitions the app shows.
 * Who earns what is the server's (functions/src/__tests__/rewards.test.ts).
 */

import { ACHIEVEMENT_DEFS } from '../../src/services/achievements';
import { COPY } from '../../src/constants/copy';

// ─── ACHIEVEMENT_DEFS ─────────────────────────────────────────────────────────

describe('ACHIEVEMENT_DEFS', () => {
  const TIN_IDS  = ['first_task', 'first_brush', 'right_place', 'worth_wait', 'custom_cat', 'out_about'];
  const V1_IDS   = ['first_brush', 'early_bird', 'day_complete', 'on_a_roll', 'explorer', 'centurion'];
  const ALL_IDS  = [...new Set([...TIN_IDS, ...V1_IDS])];

  it('defines all Tin-tier achievement types', () => {
    for (const id of TIN_IDS) {
      expect(ACHIEVEMENT_DEFS[id]).toBeDefined();
    }
  });

  it('defines all legacy v1 achievement types', () => {
    for (const id of V1_IDS) {
      expect(ACHIEVEMENT_DEFS[id]).toBeDefined();
    }
  });

  it('Tin-tier total is exactly 50 pts (= Bronze threshold)', () => {
    const tinTotal = TIN_IDS.reduce((sum, id) => sum + ACHIEVEMENT_DEFS[id].points, 0);
    expect(tinTotal).toBe(50);
  });

  it('each def has id, label, desc, icon, points, target, repeatable', () => {
    const c = COPY.achievements.catalogue;
    const expectedCopy = {
      first_task:   { label: c.firstTaskLabel,   desc: c.firstTaskCondition },
      first_brush:  { label: c.firstBrushLabel,  desc: c.firstBrushCondition },
      right_place:  { label: c.rightPlaceLabel,  desc: c.rightPlaceCondition },
      worth_wait:   { label: c.worthWaitLabel,   desc: c.worthWaitCondition },
      custom_cat:   { label: c.customCatLabel,   desc: c.customCatCondition },
      out_about:    { label: c.outAboutLabel,    desc: c.outAboutCondition },
      early_bird:   { label: c.earlyBirdLabel,   desc: c.earlyBirdCondition },
      day_complete: { label: c.dayCompleteLabel, desc: c.dayCompleteCondition },
      on_a_roll:    { label: c.onARollLabel,     desc: c.onARollCondition },
      explorer:     { label: c.explorerLabel,    desc: c.explorerCondition },
      centurion:    { label: c.centurionLabel,   desc: c.centurionCondition },
    } as const;

    for (const id of ALL_IDS) {
      const def = ACHIEVEMENT_DEFS[id];
      expect(typeof def.id).toBe('string');
      expect(def.label).toBe(expectedCopy[id as keyof typeof expectedCopy].label);
      expect(def.desc).toBe(expectedCopy[id as keyof typeof expectedCopy].desc);
      expect(typeof def.icon).toBe('string');
      expect(typeof def.points).toBe('number');
      expect(def.points).toBeGreaterThan(0);
      expect(typeof def.target).toBe('number');
      expect(def.target).toBeGreaterThanOrEqual(1);
      expect(typeof def.repeatable).toBe('boolean');
    }
  });

  it('first_brush is non-repeatable', () => {
    expect(ACHIEVEMENT_DEFS['first_brush'].repeatable).toBe(false);
  });

  it('early_bird and day_complete are repeatable', () => {
    expect(ACHIEVEMENT_DEFS['early_bird'].repeatable).toBe(true);
    expect(ACHIEVEMENT_DEFS['day_complete'].repeatable).toBe(true);
  });
});
