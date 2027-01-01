/** KAN-711: two copies become one, whatever the order. */
import { contentOf, fits, friendSeenPatch, hasStrays, merge, patchTo, seenOf, withFriendSeen } from '../sharedContent';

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

describe('one takes the task to another place while the other adds something', () => {
  const was = list({ a: line('Milk', 1) });
  const added = list({ a: line('Milk', 1), t: line('Tea', 2) });
  it.each([true, false])('the old list ends whole, whoever is newer (%s)', newer => {
    const moved = contentOf({ title: 'Shop', poi: 'bakery', list: { m: line('Rolls', 3) } });
    expect(merge(was, moved, added, newer, NOW)).toEqual(moved);
    expect(merge(was, added, moved, newer, NOW)).toEqual(moved);
  });
  it('the two markets share one list, so it stays', () => {
    const moved = contentOf({ title: 'Shop', poi: 'mini_market', list: { a: line('Milk', 1) } });
    expect(merge(was, moved, added, true, NOW)).toEqual({ ...moved, list: added.list });
  });
});

it('corrected by one after the other took it out: still out', () => {
  const was = list({ a: line('Milk', 1), b: line('Rice', 2) });
  const out = list({ a: line('Milk', 1) });
  const late = contentOf({ ...out, list: { ...out.list, b: { text: 'Brown rice' } } });
  expect(merge(out, late, out, true, NOW)).toEqual(out);
  expect(merge(was, contentOf({ ...was, list: { ...was.list, b: line('Brown rice', 2) } }), was, true, NOW).list!.b.text).toBe('Brown rice');
});

it('written for the place before: it does not cross, and goes from the copy it was written on', () => {
  const task = { title: 'Shop', poi: 'bakery', list: { r: line('Rolls', 1), m: { ...line('Cough medicine', 2), for: 'pharmacy' }, b: { ...line('Bread', 3), for: 'bakery' } } };
  const content = contentOf(task);
  expect(Object.keys(content.list!)).toEqual(['r', 'b']);
  expect(hasStrays(task)).toBe(true);
  expect(patchTo(task, content)).toEqual({ list: content.list });
  // The two markets share one list.
  expect(hasStrays({ poi: 'mini_market', list: { a: { ...line('Milk', 1), for: 'supermarket' } } })).toBe(false);
});

it.each([[40, true], [41, false]])('%d things may cross: %s', (n, may) => {
  expect(fits({ list: Object.fromEntries(Array.from({ length: n }, (_, i) => [`l${i}`, line('x', i)])) })).toBe(may);
});

describe('what was seen on a walk (KAN-708)', () => {
  const seen = (marks: Record<string, unknown>) => ({ title: 'See landmarks', poi: 'church', asYouGo: true, seen: marks });
  const good = { name: 'Sé', at: 1 };

  it('that a task stays open crosses with the place, and nothing but true does', () => {
    expect(contentOf(seen({}))).toEqual({ title: 'See landmarks', poi: 'church', asYouGo: true });
    expect(contentOf({ title: 'x', poi: 'church', asYouGo: 'yes' })).not.toHaveProperty('asYouGo');
  });

  it('never sends marks outside the same eligible walk', () => {
    const source = seen({ a: good });
    expect(seenOf({ ...source, poi: 'supermarket' })).toEqual({});
    expect(seenOf({ ...source, asYouGo: false })).toEqual({});
    expect(friendSeenPatch({ ...seen({}), poi: 'park' }, source)).toBeNull();
    expect(withFriendSeen({ title: 'Buy milk' }, source)).toEqual({ title: 'Buy milk' });
  });

  it('a mark crosses as a name and a time, never where', () => {
    expect(seenOf(seen({ a: { ...good, lat: 38, lng: -9 }, b: { name: { evil: 1 }, at: 1 }, c: 'x', d: { name: 'x'.repeat(201), at: 1 } })))
      .toEqual({ a: good });
    expect(seenOf({ seen: 'x' })).toEqual({});
  });

  it('writes the other one\'s marks only when they are new, and takes them off when none is left', () => {
    const mine = seen({});
    expect(friendSeenPatch(mine, seen({ a: good }))).toEqual({ friendSeen: { a: good } });
    expect(friendSeenPatch({ ...mine, friendSeen: { a: good } }, seen({ a: good }))).toBeNull();
    expect(friendSeenPatch(mine, mine)).toBeNull();
    expect(friendSeenPatch({ ...mine, friendSeen: { a: good } }, seen({}))).toEqual({ friendSeen: expect.anything() });
    expect(withFriendSeen({ ...mine, friendSeen: { a: good } }, seen({}))).toEqual(mine);
  });
});
