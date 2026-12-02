import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * KAN-544 — "Any gym" saves a gym task with no poiBrand. If the rules still
 * demanded one, every such save would be refused by Firestore in production.
 * validTaskBrand is hand-written (outside the generated allowlist), so this
 * reads its text: a bank task needs a validated brand, a gym and a store may
 * omit it, and any brand they do carry is still validated.
 */
const rules = readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8');
const start = rules.indexOf('function validTaskBrand(data)');
const body = rules.slice(start, rules.indexOf('\n    }\n', start));

describe('firestore.rules validTaskBrand (KAN-544)', () => {
  it('requires a validated brand on a bank task, and only on a bank task', () => {
    expect(body).toContain("data.poi == 'bank')");
    expect(body).toMatch(/'poiBrand' in data\.keys\(\) && validPoiBrand\(data\.poi, data\.poiBrand\)\)/);
  });

  it('lets a gym task omit its brand, like a store, but validates one that is given', () => {
    expect(body).toContain("data.poi in ['gym', 'store']");
    expect(body).toMatch(/!\('poiBrand' in data\.keys\(\)\) \|\| validPoiBrand\(data\.poi, data\.poiBrand\)/);
  });

  it('no longer lists gym beside bank as brand-required', () => {
    expect(body).not.toContain("data.poi in ['gym', 'bank']");
  });

  it('allows a typed gym name only on a gym task, never beside a brand, and bounded (KAN-544)', () => {
    const task = rules.slice(rules.indexOf('function validTaskData(data)'), rules.indexOf('function validTaskData(data)') + 6000);
    expect(task).toContain("'poiNameQuery',");
    expect(task).toMatch(/!\('poiNameQuery' in data\.keys\(\)\) \|\|\s*\(data\.poi == 'gym' && !\('poiBrand' in data\.keys\(\)\) && validNonEmptyString\(data\.poiNameQuery, 60\)\)/);
  });

  it('still refuses a brand on any other type', () => {
    expect(body).toMatch(/: !\('poiBrand' in data\.keys\(\)\)\);/);
  });
});
