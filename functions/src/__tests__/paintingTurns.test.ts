import { Timestamp } from 'firebase-admin/firestore';
import { hasPlace, openPlaces, placesADay } from '../paintingTurns';

/** KAN-685: whose turn it is to write an idea, over one day. */
const DAY = 24 * 3_600_000;
const START = Date.UTC(2027, 0, 5);
const at = (hour: number) => START + hour * 3_600_000;
const wrote = (daysAgo: number) => ({ ownAt: Timestamp.fromMillis(at(12) - daysAgo * DAY) });

describe('the places of a day', () => {
  it('open bit by bit, all of them by the end', () => {
    expect([0, 6, 12, 18, 23.99].map(hour => openPlaces(60, at(hour)))).toEqual([1, 16, 31, 46, 60]);
    expect([0, 12, 23.99].map(hour => openPlaces(10, at(hour)))).toEqual([1, 6, 10]);
  });

  it('what the morning did not use is there in the evening', () => {
    expect(hasPlace({ used: 0 }, {}, 'ana', at(0), 60)).toBe(true);
    expect(hasPlace({ used: 1 }, {}, 'ana', at(0), 60)).toBe(false);
    expect(hasPlace({ used: 20 }, {}, 'ana', at(20), 60)).toBe(true);
  });

  it('the first 30 are for anyone, the rest for whoever has not written one in 30 days', () => {
    const late = at(23.9);
    expect(hasPlace({ used: 29 }, wrote(1), 'ana', late, 60)).toBe(true);
    expect(hasPlace({ used: 30 }, wrote(1), 'ana', late, 60)).toBe(false);
    expect(hasPlace({ used: 30 }, wrote(29), 'ana', at(13), 60)).toBe(false);
    expect(hasPlace({ used: 30 }, wrote(30), 'ana', late, 60)).toBe(true);
    // Someone new.
    expect(hasPlace({ used: 30 }, {}, 'ana', late, 60)).toBe(true);
    expect(hasPlace({ used: 60 }, {}, 'ana', late, 60)).toBe(false);
  });

  it('a held place counts as used for the others, until it runs out', () => {
    const now = at(0);
    const day = { used: 0, holds: { ana: now + 1000 } };
    expect(hasPlace(day, {}, 'ana', now, 60)).toBe(true);
    expect(hasPlace(day, {}, 'bob', now, 60)).toBe(false);
    expect(hasPlace(day, {}, 'bob', now + 1000, 60)).toBe(true);
  });

  it('Dev has its own small day', () => {
    const before = process.env.GCLOUD_PROJECT;
    process.env.GCLOUD_PROJECT = 'brush-away-dev';
    expect(placesADay()).toBe(10);
    process.env.GCLOUD_PROJECT = 'brush-away';
    expect(placesADay()).toBe(60);
    process.env.GCLOUD_PROJECT = before;
  });
});
