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
it.each(['en', 'pt-PT'] as const)('never says what it took when tapping alone can bring it, in %s', language => {
  setCopyLanguage(language);
  const { catalogue } = COPY.achievements;
  setCopyLanguage('en');
  const byTapping = [
    'worth_wait', 'long_wait', 'never_forgotten', 'custom_cat', 'out_about', 'ten_kinds', 'twenty_kinds',
    'before_birds', 'night_owl', 'three_in_one', 'trip_task', 'day_out', 'task_shared', 'friend_task', 'friends_3',
    'strokes_10', 'strokes_50', 'strokes_100', 'strokes_250',
  ] as const;
  for (const id of byTapping) {
    expect(catalogue[id].line).not.toMatch(/\d|brushed|tasks?\b|strokes?\b|Trataste|tarefa|pincelada/i);
  }
  for (const id of ['the_usual', 'full_cupboards'] as const) {
    expect(catalogue[id].line).not.toMatch(/\d|five|cinco/i);
  }
});
