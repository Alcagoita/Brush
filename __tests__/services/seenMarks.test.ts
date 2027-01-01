/** KAN-708 — marking, undoing, the count, and what crosses to a friend. */
const mockKeep = jest.fn();
const mockDrop = jest.fn();
jest.mock('../../src/services/firestore/seen', () => ({
  keepOnSharedSeen: (...a: unknown[]) => mockKeep(...a), dropFromSharedSeen: (...a: unknown[]) => mockDrop(...a),
}));

import { setCopyLanguage } from '../../src/constants/copy';
import { onTaskListChanged } from '../../src/services/brushSignal';
import type { NearbyPlace } from '../../src/services/maps';
import { countLine, markSeen, seeIt, seenLines, seenRowLine, shareEarlierMarks, takeBackSeen } from '../../src/services/seenMarks';
import { __resetSeenPlacesForTests, seenPlaces } from '../../src/services/seenPlaces';
import { useAppStore } from '../../src/store/appStore';
import { useToastStore } from '../../src/store/toastStore';
import type { Task } from '../../src/types';

const place = (name: string, distanceMeters = 50, placeId = `ovt:${name}`) =>
  ({ placeId, name, lat: 38.69 + name.length / 100, lng: -9.2, distanceMeters }) as NearbyPlace;
const walk = (extra: Partial<Task> = {}) =>
  ({ id: 't', title: 'See landmarks', poi: 'historical_landmark', asYouGo: true, done: false, ...extra }) as Task;
const see = (name: string, task = walk()) => {
  jest.advanceTimersByTime(1);
  return markSeen('u', task, place(name), name)!;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date(2026, 11, 31, 10) });
  __resetSeenPlacesForTests();
  setCopyLanguage('en');
  useToastStore.getState().hideToast();
  useAppStore.setState({ bootData: { userData: { username: 'joao' } } as never });
});
afterEach(() => { jest.useRealTimers(); setCopyLanguage('en'); });

describe('the count', () => {
  it('says nothing at zero, then words, then digits from ten', () => {
    expect(countLine(walk())).toBeNull();
    see('A');
    expect(countLine(walk())).toBe("You've seen one landmark today");
    ['BB', 'CCC'].forEach(name => see(name));
    expect(countLine(walk())).toBe("You've seen three landmarks today");
    setCopyLanguage('pt-PT');
    expect(countLine(walk())).toBe('Hoje já viste três pontos de interesse');
    [4, 5, 6, 7, 8, 9, 10].forEach(n => see('x'.repeat(n)));
    expect(countLine(walk())).toBe('Hoje já viste 10 pontos de interesse');
  });

  it('drops "today" from the second day on', () => {
    see('A');
    jest.setSystemTime(new Date(2027, 0, 1, 9));
    expect(countLine(walk())).toBe("You've seen one landmark");
    see('BB');
    expect(countLine(walk())).toBe("You've seen two landmarks");
    setCopyLanguage('pt-PT');
    expect(countLine(walk())).toBe('Já viste dois pontos de interesse');
  });

  it('follows the gender of the place in Portuguese', () => {
    setCopyLanguage('pt-PT');
    const churches = walk({ poi: 'church' });
    see('A', churches);
    expect(countLine(churches)).toBe('Hoje já viste uma igreja');
    see('BB', churches);
    expect(countLine(churches)).toBe('Hoje já viste duas igrejas');
  });
});

it('"Seen it" says the name, the count and what comes next, and Undo takes it back', () => {
  const told = jest.fn();
  const stop = onTaskListChanged(told);
  seeIt('u', walk(), place('Jerónimos'), () => place('Fonte da Boneca', 85));
  const { message, more, action } = useToastStore.getState();
  expect([message, more!.detail, action!.label]).toEqual(['Jerónimos', "You've seen one landmark today", 'Undo']);
  expect(more!.announce).toContain('Fonte da Boneca, 85 m');
  // Today looks at the task again: the card, the row and the watch follow.
  expect(told).toHaveBeenCalledWith({ id: 't' });
  action!.onPress();
  expect(seenPlaces('t')).toEqual([]);
  stop();
});

it('a done task names a few of what was seen, each once', () => {
  ['Mosteiro', 'Padrão dos Descobrimentos', 'Torre'].forEach(name => see(name));
  const done = walk({ done: true, sharedFrom: { uid: 'a', username: 'ana', taskId: 'x' }, friendSeen: { f: { name: 'mosteiro', at: 1 } } });
  expect(seenRowLine(done)).toBe('Mosteiro, Padrão dos Descobrimentos and one more');
  setCopyLanguage('pt-PT');
  expect(seenRowLine(done)).toBe('Mosteiro, Padrão dos Descobrimentos e mais um');
  expect(seenRowLine(walk({ id: 'none', done: true }))).toBeNull();
});

describe('a shared task', () => {
  const shared = walk({ sharedWith: { uid: 'a', username: 'ana', state: 'accepted' }, friendSeen: { f: { name: 'Jerónimos', at: 1 } } });

  it('lists both, each with its handle, and counts only mine', () => {
    expect(seenRowLine(shared)).toBe('');
    see('Jerónimos', shared);
    expect(seenLines(shared).map(({ name, username, mine }) => [name, username, !!mine]))
      .toEqual([['Jerónimos', 'ana', false], ['Jerónimos', 'joao', true]]);
    expect(countLine(shared)).toBe("You've seen one landmark today");
  });

  it('sends the name and the time, never where, and takes it back there too', () => {
    const seen = see('Jerónimos', shared);
    expect(mockKeep).toHaveBeenCalledWith('u', 't', [{ id: seen.id, name: 'Jerónimos', at: seen.at }]);
    takeBackSeen('u', shared, seen);
    expect(mockDrop).toHaveBeenCalledWith('u', 't', seen.id);
  });

  it('a mark on a task nobody shares, or a temporary place, never leaves the phone', () => {
    see('A');
    expect(seenLines(walk())[0].username).toBeUndefined();
    const temporary = markSeen('u', shared, place('G', 10, 'google:1'), 'G')!;
    takeBackSeen('u', shared, temporary);
    expect(mockKeep).not.toHaveBeenCalled();
    expect(mockDrop).not.toHaveBeenCalled();
  });

  it('a stale Today row does not resend either earlier or live marks', () => {
    see('A');
    const accepted = shareEarlierMarks('u', [shared]);
    see('B', shared);
    const stillShared = shareEarlierMarks('u', [{ ...shared }], accepted);
    expect(mockKeep).toHaveBeenCalledTimes(2);
    const unshared = shareEarlierMarks('u', [walk()], stillShared);
    shareEarlierMarks('u', [shared], unshared);
    expect(mockKeep).toHaveBeenCalledTimes(3);
  });

  it('marks from before the yes are sent once', () => {
    const seen = see('A');
    shareEarlierMarks('u', [walk(), shared]);
    expect(mockKeep).toHaveBeenCalledTimes(1);
    shareEarlierMarks('u', [{ ...shared, seen: { [seen.id]: { name: 'A', at: seen.at } } }]);
    expect(mockKeep).toHaveBeenCalledTimes(1);
  });
});
