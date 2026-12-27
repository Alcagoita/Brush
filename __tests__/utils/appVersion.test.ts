import minimumVersions from '../../src/constants/minimumVersions.json';
import { isTooOld } from '../../src/utils/appVersion';

/** KAN-682 */
it.each([
  ['0.26.0', '0.27.0', true],
  ['0.9.0', '0.10.0', true],
  ['0.26.0', '0.26.1', true],
  ['0.99.99', '1.0.0', true],
  ['0.27.0', '0.27.0', false],
  ['0.27.1', '0.27.0', false],
  ['0.10.0', '0.9.0', false],
  ['1.0.0', '0.99.0', false],
])('%s where %s is needed: too old is %s', (version, minimum, tooOld) => {
  expect(isTooOld(version, minimum)).toBe(tooOld);
});

it.each([[undefined], [null], [''], ['latest'], ['0.27'], [27]])('an app saying %p is the oldest', version => {
  expect(isTooOld(version, '0.1.0')).toBe(true);
});

it('takes every version where nothing is asked, or where our own list has a mistake', () => {
  expect(isTooOld(undefined, undefined)).toBe(false);
  expect(isTooOld('0.1.0', 'v0.27')).toBe(false);
});

it('lists only real versions', () => {
  const listed = [...Object.values(minimumVersions.places), ...Object.values(minimumVersions.friends)] as string[];
  expect(listed.filter(version => !/^\d+\.\d+\.\d+$/.test(version))).toEqual([]);
});
