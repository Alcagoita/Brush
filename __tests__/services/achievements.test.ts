/** KAN-684 — what the app shows of each achievement. Who earns what is tested in functions/. */
import { ACHIEVEMENT_DEFS } from '../../functions/src/achievementDefs';
import { ACHIEVEMENTS } from '../../src/services/achievements';
import { TIERS } from '../../src/constants/tiers';
import { COPY, setCopyLanguage } from '../../src/constants/copy';

const points = (defs: Record<string, { points: number }>) =>
  Object.fromEntries(Object.entries(defs).map(([id, def]) => [id, def.points]));

it('knows the same achievements as the server, with the same points', () => {
  expect(points(ACHIEVEMENTS)).toEqual(points(ACHIEVEMENT_DEFS));
});

it('every level can be reached with the achievements there are', () => {
  const all = Object.values(ACHIEVEMENTS).reduce((sum, def) => sum + def.points, 0);
  expect(all).toBeGreaterThan(TIERS[TIERS.length - 1].at);
});

it.each(['en', 'pt-PT'] as const)('has a short name and line for each, in %s', language => {
  setCopyLanguage(language);
  const { catalogue } = COPY.achievements;
  setCopyLanguage('en');
  expect(Object.keys(catalogue).sort()).toEqual(Object.keys(ACHIEVEMENTS).sort());
  for (const { label, line } of Object.values(catalogue)) {
    expect(label.length).toBeLessThanOrEqual(30);
    expect(line.length).toBeLessThanOrEqual(75);
  }
});

// Owner: someone who knows it takes three in an hour will mark three done.
it.each(['en', 'pt-PT'] as const)('says how to get each one, except the secret ones, in %s', language => {
  setCopyLanguage(language);
  const { catalogue } = COPY.achievements;
  setCopyLanguage('en');
  const withGoal = Object.entries(catalogue).filter(([, texts]) => 'goal' in texts).map(([id]) => id);
  const open = Object.entries(ACHIEVEMENTS).filter(([, def]) => !def.secret).map(([id]) => id);
  expect(withGoal.sort()).toEqual(open.sort());
});
