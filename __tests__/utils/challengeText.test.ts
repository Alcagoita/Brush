/** KAN-651 — what a challenge says about itself. */
import { setCopyLanguage } from '../../src/constants/copy';
import type { Challenge } from '../../src/types';
import { challengeState, challengeTitle, countsLine, isRunning, peopleIn } from '../../src/utils/challengeText';

const NOW = new Date(2026, 11, 27, 15, 0).getTime();
const HOUR = 3_600_000;
const at = (ms: number) => ({ toMillis: () => ms });
const person = (username: string, completedCount = 0, joinedAt: number | null = 1) => ({
  username, photoURL: null, completedCount, status: joinedAt === null ? 'pending' : 'accepted',
  ...(joinedAt === null ? {} : { joinedAt: at(joinedAt) }),
});
const make = (more: object = {}) => ({
  id: 'c1', type: 'goal', goalCount: 5, createdBy: 'ana', status: 'active', members: [],
  participants: { ana: person('ana', 4, 1), me: person('olly', 1, 3), rui: person('rui', 2, 2), eva: person('eva', 0, null) },
  ...more,
}) as unknown as Challenge;

beforeEach(() => { jest.useFakeTimers({ now: NOW }); setCopyLanguage('en'); });
afterEach(() => { jest.useRealTimers(); setCopyLanguage('en'); });

it('names both kinds in both languages', () => {
  expect(challengeTitle({ type: 'goal', goalCount: 5 })).toBe('First to 5 tasks');
  expect(challengeTitle({ type: 'time', until: '2027-01-04' })).toBe('Most tasks by 4 January');
  setCopyLanguage('pt-PT');
  expect(challengeTitle({ type: 'time', until: '2027-01-04' })).toBe('Mais tarefas até 4 de janeiro');
});

it('puts the user first, then who joined first, whatever the counts', () => {
  expect(peopleIn(make(), 'me').map(([uid]) => uid)).toEqual(['me', 'ana', 'rui', 'eva']);
  expect(countsLine(make(), 'me')).toBe('you 1 · @ana 4 · @rui 2');
});

describe('before it starts', () => {
  const waiting = (more: object) => make({ status: 'waiting', ...more });

  it('says when a group starts, by the day', () => {
    expect(challengeState(waiting({ startsAt: at(NOW + 24 * HOUR) }), 'me')).toMatch(/^Starts tomorrow at /);
    expect(challengeState(waiting({ startsAt: at(NOW + HOUR) }), 'me')).toMatch(/^Starts today at /);
  });

  it('gives the date when 24 hours end two days on', () => {
    // As when the clocks change: 24 hours from 23:30 is 00:30, two days on.
    expect(challengeState(waiting({ startsAt: at(new Date(2026, 11, 29, 0, 30).getTime()) }), 'me')).toMatch(/^Starts on 29 December at /);
  });

  it('says the day is over when nobody ever answered', () => {
    const alone = { type: 'time', endsAt: at(NOW), participants: { me: person('olly'), ana: person('ana', 0, null) } };
    expect(challengeState(waiting(alone), 'me')).toMatch(/^The day is over/);
  });

  it('says who it waits for', () => {
    const two = { participants: { me: person('olly'), ana: person('ana', 0, null) } };
    expect(challengeState(waiting(two), 'me')).toBe('Waiting for @ana');
    const three = { participants: { ...two.participants, rui: person('rui', 0, null) }, startsAt: at(NOW - 1) };
    expect(challengeState(waiting(three), 'me')).toBe('Waiting for someone to accept');
  });

  it('runs from its start, before the server has said so', () => {
    expect(isRunning(waiting({ startsAt: at(NOW - 1) }))).toBe(true);
    expect(challengeState(waiting({ startsAt: at(NOW - 1) }), 'me')).toBeNull();
  });
});

it('says the result is to come once the day is over', () => {
  expect(challengeState(make({ type: 'time', endsAt: at(NOW) }), 'me')).toMatch(/as soon as I have it/);
});

it.each([
  [{ result: 'won', top: ['me'] }, 'You got to 5 first. The challenge is yours.'],
  [{ result: 'won', top: ['ana'] }, '@ana got to 5 first.'],
  [{ result: 'won', top: ['me'], type: 'time' }, 'You brushed the most. The challenge is yours.'],
  [{ result: 'won', top: ['ana'], type: 'time' }, '@ana brushed the most.'],
  [{ result: 'tie', top: ['me', 'ana', 'rui'] }, 'You tied with @ana and @rui. Nobody wins this one.'],
  [{ result: 'tie', top: ['ana', 'rui'] }, '@ana and @rui tied. Nobody wins this one.'],
  [{ result: 'none', top: [] }, 'The challenge has ended. Nobody wins this one.'],
  [{ result: 'not_started' }, 'It didn\'t start. It needs at least two people.'],
  [{ result: 'cancelled' }, 'This challenge was cancelled.'],
])('ended with %j', (more, line) => {
  expect(challengeState(make({ status: 'ended', ...more }), 'me')).toBe(line);
});
