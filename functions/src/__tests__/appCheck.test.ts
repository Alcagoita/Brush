/** KAN-645: App Check is off only on the test project. */
const enforcedOn = (project: string | undefined): boolean => {
  const before = process.env.GCLOUD_PROJECT;
  if (project === undefined) { delete process.env.GCLOUD_PROJECT; } else { process.env.GCLOUD_PROJECT = project; }
  let enforced = false;
  jest.isolateModules(() => { enforced = require('../appCheck').ENFORCE_APP_CHECK; });
  if (before === undefined) { delete process.env.GCLOUD_PROJECT; } else { process.env.GCLOUD_PROJECT = before; }
  return enforced;
};

it.each([['brush-away', true], ['brush-away-dev', false], ['another', true], [undefined, true]])(
  'on %s: enforced is %s', (project, expected) => {
    expect(enforcedOn(project)).toBe(expected);
  },
);
