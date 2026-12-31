/** KAN-711: two copies become one, whatever the order. */
import { changed, contentOf, merge, patchTo, readChange } from '../sharedContent';

const line = (text: string, at: number, paintedAt?: number, painted = true) =>
  ({ text, at, ...(paintedAt === undefined ? {} : { painted, paintedAt }) });
const list = (lines: Record<string, unknown>) => contentOf({ title: 'Shop', poi: 'supermarket', list: lines });
const NOW = 1000;

it('paint on different things: all of it stays', () => {
  const was = list({ a: line('Milk', 1), b: line('Eggs', 2) });
  const both = merge(was, list({ a: line('Milk', 1, 10), b: line('Eggs', 2) }), list({ a: line('Milk', 1), b: line('Eggs', 2, 20) }), true, NOW);
  expect(both.list).toEqual({ a: line('Milk', 1, 10), b: line('Eggs', 2, 20) });
});

it.each([[10, 20, false], [20, 10, true]])('painted at %d, taken back at %d: painted is %s, whoever arrived last', (paint, back, painted) => {
  const was = list({ a: line('Milk', 1) });
  const [one, other] = [list({ a: line('Milk', 1, paint) }), list({ a: line('Milk', 1, back, false) })];
  for (const newer of [true, false]) {
    expect(merge(was, one, other, newer, NOW).list!.a.painted).toBe(painted);
    expect(merge(was, other, one, newer, NOW).list!.a.painted).toBe(painted);
  }
});

it('an old paint that arrives late does not undo a newer one already agreed', () => {
  const agreed = list({ a: line('Milk', 1, 50) });
  expect(merge(agreed, list({ a: line('Milk', 1, 40, false) }), agreed, true, NOW)).toEqual(agreed);
});

it('a phone whose clock is ahead does not win for ever', () => {
  const was = list({ a: line('Milk', 1) });
  const ahead = merge(was, list({ a: line('Milk', 1, 9_999) }), was, true, NOW);
  expect(ahead.list!.a.paintedAt).toBe(NOW);
  expect(merge(ahead, ahead, list({ a: line('Milk', 1, NOW + 1, false) }), true, NOW + 2).list!.a.painted).toBe(false);
});

it('taken out by one and painted by the other: out, and nothing brings it back', () => {
  const was = list({ a: line('Milk', 1), b: line('Eggs', 2) });
  const out = list({ a: line('Milk', 1) });
  expect(merge(was, out, list({ a: line('Milk', 1), b: line('Eggs', 2, 30) }), false, NOW)).toEqual(out);
  expect(merge(out, contentOf({ ...out, list: { ...out.list, b: { painted: true, paintedAt: 30 } } }), out, true, NOW)).toEqual(out);
});

it('one changes the title and the other the place: both hold; the place moves whole', () => {
  const was = contentOf({ title: 'Shoes', poi: 'store', storeSubtype: 'shoes' });
  const both = merge(was, contentOf({ title: 'Boots', poi: 'store', storeSubtype: 'shoes' }), contentOf({ title: 'Shoes', poi: 'cafe' }), true, NOW);
  expect(both).toEqual({ title: 'Boots', poi: 'cafe' });
});

it('nothing to write when the copy already has it, own fields left alone', () => {
  const task = { title: 'Shop', poi: 'supermarket', category: 'errands', time: '10:00', list: { a: { text: 'Milk', at: 1 } } };
  expect(patchTo(task, contentOf(task))).toBeNull();
  expect(patchTo(task, { ...contentOf(task), title: 'Market' })).toEqual({ title: 'Market' });
});

it('the same change twice is one', () => {
  const change = readChange({ add: { n: { text: ' Butter ', at: 5 } }, edit: { a: 'Oat milk' }, remove: ['b'] })!;
  const once = changed(list({ a: line('Milk', 1, 10), b: line('Eggs', 2) }), change);
  expect(once.list).toEqual({ a: line('Oat milk', 1, 10), n: { text: 'Butter', at: 5 } });
  expect(changed(once, change)).toEqual(once);
});

it.each([
  ['words missing', { add: { n: { at: 1 } } }], ['empty words', { edit: { a: ' ' } }], ['an id that is a path', { remove: ['a.b'] }],
  ['an id of the language', { remove: ['__proto__'] }], ['not a map', { add: ['x'] }], ['a place that is not words', { place: { poi: { a: 1 } } }],
  ['too many', { remove: Array.from({ length: 501 }, (_, i) => `l${i}`) }],
])('refuses %s', (_, data) => expect(readChange(data as never)).toBeNull());
