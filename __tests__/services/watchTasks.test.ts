/** KAN-661 — what the watch is told about the list and about what is close by. */

import { watchTasks, type WatchNearby } from '../../src/services/watchTasks';
import { joined } from '../../src/services/joinTasks';
import { newLines } from '../../src/services/taskList';
import { __resetSeenPlacesForTests, addSeen } from '../../src/services/seenPlaces';
import type { NearbyPlace } from '../../src/services/maps';
import type { Task } from '../../src/types';

jest.mock('@react-native-firebase/firestore', () => () => ({}));

const task = (id: string, extra: Partial<Task> = {}): Task =>
  ({ id, title: id, category: 'errands', done: false, ...extra }) as Task;

const place = (name: string, distanceMeters: number, extra: Partial<NearbyPlace> = {}): NearbyPlace =>
  ({ placeId: `ovt:${name}`, name, lat: 0, lng: 0, distanceMeters, ...extra }) as NearbyPlace;

const near = (poiPlaces: WatchNearby['poiPlaces'] = {}, extra: Partial<WatchNearby> = {}): WatchNearby =>
  ({ poiPlaces, placeContext: null, locationUnavailable: false, foundAt: 42, ...extra });

const pharmacy = { pharmacy: [place('Farmácia Sá', 40), place('Farmácia Central', 300)] };

it('sends open tasks only, with nothing the watch does not use', () => {
  const sent = watchTasks([task('a'), task('b', { done: true })], near());
  expect(JSON.parse(JSON.stringify(sent))).toEqual([{ id: 'a', title: 'a', done: false }]);
});

it('keeps the watch receipt, so a phone undo reaches the watch', () => {
  expect(watchTasks([task('a', { lastWatchBrushAt: 123 })], near())[0].lastWatchBrushAt).toBe(123);
});

it('puts the nearest first, with distances, and leaves the rest in order', () => {
  const tasks = [task('call'), task('pill', { poi: 'pharmacy' }), task('gym', { poi: 'gym' }), task('milk', { poi: 'supermarket' })];
  const sent = watchTasks(tasks, near({ ...pharmacy, supermarket: [place('Pingo Doce', 20)], gym: [place('Solinca', 250)] }));
  expect(sent.map(t => t.id)).toEqual(['milk', 'pill', 'gym', 'call']);
  expect(sent[1]).toMatchObject({
    icon: 'pharmacy', near: true, nearAt: 42,
    places: [{ name: 'Farmácia Sá', distance: '40 m' }, { name: 'Farmácia Central', distance: '300 m' }],
  });
  // Close, but not at the user's feet: the phone's "also close".
  expect(sent[2]).toMatchObject({ near: false, places: [{ name: 'Solinca', distance: '250 m' }] });
  expect(sent[3].places).toBeUndefined();
});

it.each([
  ['inside a shopping centre', near(pharmacy, { placeContext: { kind: 'centre', venueId: 'v', name: 'Colombo' } })],
  ['when the position is unknown', near(pharmacy, { locationUnavailable: true })],
])('claims nothing is close by %s', (_, where) => {
  const [sent] = watchTasks([task('pill', { poi: 'pharmacy' })], where);
  expect(sent.places).toBeUndefined();
  expect(sent.icon).toBe('pharmacy');
});

it('never sends a place borrowed from Google', () => {
  const borrowed = place('Farmácia G', 10, { placeId: 'google:abc' });
  const pill = [task('pill', { poi: 'pharmacy' })];
  expect(watchTasks(pill, near({ pharmacy: [borrowed] }))[0].places).toBeUndefined();
  expect(watchTasks(pill, near({ pharmacy: [borrowed, ...pharmacy.pharmacy] }))[0].places?.map(p => p.name))
    .toEqual(['Farmácia Sá', 'Farmácia Central']);
});

it('names each place once and stops at five', () => {
  const atms = ['A', 'A', 'B', 'C', 'D', 'E', 'F'].map((name, i) => place(name, 10 + i));
  expect(watchTasks([task('cash', { poi: 'atm' })], near({ atm: atms }))[0].places?.map(p => p.name)).toEqual(['A', 'B', 'C', 'D', 'E']);
});

it('says what kind of place it is, with a barber and a hairdresser both a haircut', () => {
  const kinds = watchTasks([task('a', { poi: 'pharmacy' }), task('b', { poi: 'barber' }), task('c')], near()).map(t => t.kind);
  expect(kinds).toEqual(['pharmacy', 'haircut', undefined]);
});

it('resolves a borrowed icon the way the phone does', () => {
  expect(watchTasks([task('x', { poi: 'coffee_shop' })], near())[0].icon).toBe('cafe');
});

it('sends a joined task as one task with one list, and no notes (KAN-707)', () => {
  const pills = task('t', { title: 'Fill a prescription', poi: 'pharmacy', list: { a: { text: 'Pills', at: 1, painted: true, paintedAt: 2 } } });
  const { title, things, notes, place: where } = joined(pills, 'Grab cough medicine');
  const sent = watchTasks([{ ...pills, ...where, title, description: notes, list: { ...pills.list, ...newLines(things) } }], near(pharmacy));
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ id: 't', title: 'Pharmacy', icon: 'pharmacy', kind: 'pharmacy', near: true });
  expect(sent[0].list?.map(({ text, painted }) => [text, !!painted])).toEqual([['Pills', true], ['Grab cough medicine', false]]);
  expect(JSON.stringify(sent)).not.toContain('Fill a prescription');
});

describe('the list inside a task (KAN-710)', () => {
  const list = { b: { text: 'Eggs', at: 2, painted: true, paintedAt: 9 }, a: { text: 'Milk', at: 1 }, gone: { painted: true, paintedAt: 3 } };

  it('goes in the order it was written, with only what the watch uses', () => {
    const [sent, plain] = watchTasks([task('shop', { list } as unknown as Partial<Task>), task('call')], near());
    expect(JSON.parse(JSON.stringify(sent.list))).toEqual([{ id: 'a', text: 'Milk' }, { id: 'b', text: 'Eggs', painted: true, paintedAt: 9 }]);
    expect(plain.list).toBeUndefined();
  });

  it('never makes the message too big for the watch: the nearest tasks keep theirs, the rest say so', () => {
    // Two bytes a letter: counting letters would let twice as much through.
    const long = Object.fromEntries(Array.from({ length: 180 }, (_, i) => [`l${i}`, { text: 'ã'.repeat(150), at: i }]));
    const tasks = ['far', 'one', 'two'].map(id => task(id, { list: long, ...(id === 'far' ? {} : { poi: 'pharmacy' as const }) }));
    const sent = watchTasks([...tasks, task('plain')], near(pharmacy));
    expect(sent.map(t => [t.id, t.list?.length, t.listOmitted])).toEqual([
      ['one', 180, undefined], ['two', undefined, true], ['far', undefined, true], ['plain', undefined, undefined],
    ]);
    expect(Buffer.byteLength(JSON.stringify(sent))).toBeLessThan(100_000);
  });

  it('counts the tasks themselves too', () => {
    const largeList = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`l${i}`, { text: '日'.repeat(100), at: i }]));
    const sent = watchTasks([task('shop', { list: largeList }), ...Array.from({ length: 300 }, (_, i) => task(`t${i}`, { title: '日'.repeat(80) }))], near());
    expect(sent[0].listOmitted).toBe(true);
    expect(Buffer.byteLength(JSON.stringify(sent))).toBeLessThan(100_000);
  });
});

describe('what was seen on a walk (KAN-708)', () => {
  const walk = task('walk', { poi: 'historical_landmark', asYouGo: true });
  beforeEach(() => __resetSeenPlacesForTests());

  afterEach(() => { jest.restoreAllMocks(); });

  it('keeps insertion order even when two marks have the same timestamp', () => {
    jest.spyOn(Date, 'now').mockReturnValue(100);
    jest.spyOn(Math, 'random').mockReturnValueOnce(0.9).mockReturnValueOnce(0.1);
    expect(watchTasks([walk], near())[0]).not.toHaveProperty('seen');
    addSeen('walk', place('Jerónimos', 0), 'Jerónimos');
    addSeen('walk', place('Torre', 0, { lat: 1 }), 'Torre');
    expect(watchTasks([walk], near())[0].seen).toEqual(['Jerónimos', 'Torre']);
  });

  it('says whose each is on a shared task, and never sends a place borrowed from Google', () => {
    addSeen('walk', place('G', 0, { placeId: 'google:1' }), 'G');
    const shared = task('walk', {
      ...walk, sharedWith: { uid: 'a', username: 'ana', state: 'accepted' }, friendSeen: { f: { name: 'Fonte da Boneca', at: 1 } },
    });
    expect(watchTasks([shared], near())[0].seen).toEqual(['Fonte da Boneca @ana']);
  });
});
