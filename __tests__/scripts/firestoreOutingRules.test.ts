import { readFileSync } from 'fs';
import { join } from 'path';

// KAN-418: the repo has no rules emulator, so this reads the rule itself.
const rules = readFileSync(join(__dirname, '../../firestore.rules'), 'utf8');
const outing = rules.slice(
  rules.indexOf('function validOutingData'),
  rules.indexOf('function validTripData'),
);

describe('outing rules (KAN-418)', () => {
  it('allows leisureDismissed in the field allowlist', () => {
    expect(outing).toMatch(/hasOnly\(\[[\s\S]*'leisureDismissed'[\s\S]*\]\)/);
  });

  it('accepts it only as a boolean, and leaves it optional so older outings stay valid', () => {
    expect(outing).toContain("(!('leisureDismissed' in data.keys()) || data.leisureDismissed is bool)");
  });
});
