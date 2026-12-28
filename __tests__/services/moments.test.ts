/** KAN-684 — the line after a brush: true, one a day, and never beside its achievement. */
const mockHeld = new Map<string, unknown>();
let mockHere: { lat: number; lng: number } | null = null;
jest.mock('../../src/services/dayPrompts', () => ({
  readPrompt: (key: string, otherwise: unknown) => mockHeld.get(key) ?? otherwise,
  writePrompt: (key: string, value: unknown) => mockHeld.set(key, value),
}));
jest.mock('../../src/services/proximity', () => ({ getLastSearchCoords: () => mockHere }));
// One degree is 100 km here, so the distances are easy to read.
jest.mock('../../src/services/maps', () => ({
  getDistanceMeters: (a: number, b: number, c: number, d: number) => (Math.abs(a - c) + Math.abs(b - d)) * 100_000,
}));

jest.mock('../../src/services/firestore/points', () => ({ getAchievementsOnPhone: () => mockAchievements() }));
jest.mock('../../src/services/firebase', () => ({ authService: { get currentUser() { return mockUser; } } }));
const mockAchievements = jest.fn();
let mockUser: { uid: string } | null = { uid: 'u1' };

import { setCopyLanguage } from '../../src/constants/copy';
import { setHomeLocation } from '../../src/services/home';
import { hideMoment, showMoment, takeMoment, type Brushed } from '../../src/services/moments';
import { noteStroke as note, strokesThisHour } from '../../src/services/strokeFacts';
import { ACHIEVEMENTS } from '../../src/services/achievements';
import { useToastStore } from '../../src/store/toastStore';
import type { AchievementsMap, Task } from '../../src/types';

const DAY = 86_400_000;
const noteStroke = (...args: Parameters<typeof note>) => note(...args).facts;
const all = Object.fromEntries(Object.keys(ACHIEVEMENTS).map(id => [id, { earnCount: 1 }])) as unknown as AchievementsMap;
const without = (...ids: string[]) => Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id))) as AchievementsMap;
const taskFrom = (daysAgo: number) => ({ id: 't1', createdAt: { toMillis: () => Date.now() - daysAgo * DAY } }) as unknown as Task;
const brush = (more: Partial<Brushed> = {}): Brushed => ({ task: taskFrom(0), facts: {}, near: false, strokesThisHour: 1, ...more });
const say = (more: Partial<Brushed>, held = all) => { mockHeld.clear(); return takeMoment('u1', brush(more), held); };

beforeEach(() => {
  mockUser = { uid: 'u1' }; mockAchievements.mockResolvedValue(all); useToastStore.getState().hideToast();
  mockHeld.clear(); mockHere = null; setHomeLocation(null); setCopyLanguage('en');
});

it('says what is known about a brush', () => {
  expect(say({ near: true, food: 'sushi', facts: { fromHomeM: 3_200 } })).toMatch(/Sushi.*3 km|3 km.*Sushi/);
  expect(say({ facts: { fromFirstM: 8_100 } })).toContain('8 km');
  expect(say({ near: true, facts: { fromHomeM: 12_000 } })).toContain('12 km from home');
  expect(say({ task: taskFrom(21) })).toContain('21 days');
  expect(say({ strokesThisHour: 3 })).toMatch(/^Three/);
});

it('says nothing when there is nothing to say', () => {
  expect(say({})).toBeNull();
  expect(say({ food: 'sushi', facts: { fromHomeM: 3_200 } })).toBeNull(); // not near one
  expect(say({ near: true, food: 'sushi', facts: { fromHomeM: 900 } })).toBeNull();
  expect(say({ strokesThisHour: 4 })).toBeNull();
});

it('leaves it to the achievement when the same brush brings one', () => {
  expect(say({ near: true, food: 'sushi', facts: { fromHomeM: 3_200 } }, without('sushi'))).toBeNull();
  expect(say({ facts: { fromFirstM: 8_100, apartM: 8_100 } }, without('all_over'))).toBeNull();
  expect(say({ near: true, facts: { fromHomeM: 12_000 } }, without('far_10'))).toBeNull();
  expect(say({ task: taskFrom(31) }, without('long_wait'))).toBeNull();
  expect(say({ strokesThisHour: 3 }, without('three_in_one'))).toBeNull();
});

it('speaks once a day', () => {
  expect(takeMoment('u1', brush({ strokesThisHour: 3 }), all)).not.toBeNull();
  expect(takeMoment('u1', brush({ task: taskFrom(21) }), all)).toBeNull();
});

it('measures from home and from the first brush of the day, and forgets an undone one', () => {
  mockHere = { lat: 1, lng: 1 };
  setHomeLocation({ address: '', lat: 1, lng: 1.03 });
  expect(noteStroke('u1', 'a', true)).toEqual({ fromHomeM: 3_000 });
  mockHere = { lat: 1, lng: 1.1 };
  expect(noteStroke('u1', 'b', true)).toEqual({ fromHomeM: 7_000, fromFirstM: 10_000, apartM: 10_000 });
  expect(strokesThisHour('u1')).toBe(2);
  expect(noteStroke('u1', 'a', false)).toEqual({});
  expect(strokesThisHour('u1')).toBe(1);
  expect(strokesThisHour('u2')).toBe(0);
});

it('without a position or a home, knows no distance', () => {
  expect(noteStroke('u1', 'a', true)).toEqual({});
  mockHere = { lat: 1, lng: 1 };
  expect(noteStroke('u1', 'b', true)).toEqual({});
});

it('measures the farthest two of the day, and never calls a later brush the first', () => {
  noteStroke('u1', 'nowhere', true);
  mockHere = { lat: 1, lng: 1 };
  noteStroke('u1', 'middle', true);
  mockHere = { lat: 1, lng: 0.95 };
  expect(noteStroke('u1', 'west', true)).toEqual({ apartM: 5_000 });
  mockHere = { lat: 1, lng: 1.05 };
  expect(noteStroke('u1', 'east', true)).toEqual({ apartM: 10_000 });
});

it('puts back a brush or an undo that did not hold, unless there is a newer one', () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 28, 12) });
  const brushed = note('u1', 'a', true);
  brushed.putBack();
  expect(strokesThisHour('u1')).toBe(0);

  note('u1', 'a', true);
  note('u1', 'a', false).putBack();
  expect(strokesThisHour('u1')).toBe(1);

  const old = note('u1', 'a', true);
  jest.advanceTimersByTime(1000);
  note('u1', 'a', true);
  old.putBack();
  expect(strokesThisHour('u1')).toBe(1);
  jest.useRealTimers();
});

it('keeps one a day for each account on the phone, and none when it cannot be kept', () => {
  const three = brush({ strokesThisHour: 3 });
  expect(takeMoment('u1', three, all)).not.toBeNull();
  expect(takeMoment('u2', three, all)).not.toBeNull();
  expect(takeMoment('u1', three, all)).toBeNull();

  mockHeld.clear();
  const set = jest.spyOn(mockHeld, 'set').mockReturnValue(mockHeld);
  expect(takeMoment('u1', three, all)).toBeNull();
  set.mockRestore();
});

describe('on screen', () => {
  const three = brush({ strokesThisHour: 3 });
  const toast = () => useToastStore.getState().message;

  it('shows, and leaves with its brush or with the account', async () => {
    note('u1', 't1', true);
    await showMoment('u1', three);
    expect(toast()).toMatch(/^Three/);
    hideMoment('t2');
    expect(toast()).toMatch(/^Three/);
    hideMoment();
    expect(toast()).toBeNull();
  });

  it('says nothing once undone anywhere, or signed out', async () => {
    await showMoment('u1', three);
    expect(toast()).toBeNull();
    note('u1', 't1', true);
    mockUser = null;
    await showMoment('u1', three);
    expect(toast()).toBeNull();
  });
});
