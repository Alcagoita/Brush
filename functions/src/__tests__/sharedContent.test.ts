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

describe('what may cross to another account', () => {
  const good = { title: 'Shop', poi: 'store', storeSubtype: 'discount_store', description: 'Blue', list: { a: { text: 'Milk', at: 1 } } };

  it.each<[string, Record<string, unknown>]>([
    ['a title that is not words', { title: { evil: 1 } }],
    ['a title longer than the app writes', { title: 'x'.repeat(201) }],
    ['no title', { title: ' ' }],
    ['notes that are not words', { description: ['x'] }],
    ['a kind of shop there is none of', { storeSubtype: 'constructor' }],
    ['a brand that is not words', { poiBrand: { a: 1 } }],
    ['a list that is not one', { list: ['Milk'] }],
    ['a line that is not words', { list: { a: { text: { evil: 1 }, at: 1 } } }],
    ['a line too long', { list: { a: { text: 'x'.repeat(201), at: 1 } } }],
    ['too many lines', { list: Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`l${i}`, { text: 'x', at: i }])) }],
    ['too much in the list', { list: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`l${i}`, { text: 'x'.repeat(190), at: i }])) }],
  ])('%s: neither passed on nor taken as a change', (_, bad) => {
    const synced = contentOf(good);
    const task = { ...good, ...bad };
    const agreed = merge(synced, contentOf(task, synced), synced, true, NOW);
    expect(agreed).toEqual(synced);
    // What its owner wrote stays theirs.
    expect(patchTo(task, agreed)).toBeNull();
  });

  it('a line whose id could not be the app\'s stays where it is', () => {
    expect(contentOf({ title: 'Shop', list: { 'a.b': { text: 'x', at: 1 }, constructor: { text: 'x', at: 1 } } })).toEqual({ title: 'Shop' });
  });
});

describe('another place, sent again', () => {
  const move = readChange({ changeId: 'c1', place: { poi: 'bakery' }, add: { m: { text: 'Rolls', at: 1 } } })!;
  it('keeps what was added there since, and takes the newer words', () => {
    const there = changed(list({ a: line('Milk', 1) }), move);
    expect(there).toEqual({ title: 'Shop', poi: 'bakery', list: { m: line('Rolls', 1) } });
    const since = { ...there, list: { ...there.list, t: line('Tea', 2) } };
    expect(changed(since, { ...move, id: 'c2', add: { m: line('Six rolls', 1) } }).list).toEqual({ m: line('Six rolls', 1), t: line('Tea', 2) });
  });
});
