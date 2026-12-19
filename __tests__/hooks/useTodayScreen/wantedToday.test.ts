/**
 * splitWantedToday — KAN-506: tasks set for today sit together on top.
 */
import { splitWantedToday } from '../../../src/hooks/useTodayScreen/wantedToday';
import type { Task } from '../../../src/types';

const TODAY = '2026-12-09';
const task = (id: string, over: Partial<Task> = {}): Task =>
  ({ id, title: id, category: 'errands', done: false, createdAt: {}, ...over } as unknown as Task);
const ids = (tasks: Task[]) => tasks.map(t => t.id);

describe('splitWantedToday', () => {
  it('leaves the list as it is when nothing is set for today', () => {
    const list = [task('a'), task('b', { scheduledDate: '2026-12-10' }), task('c')];
    const { wantedToday, rest } = splitWantedToday(list, TODAY);
    expect(wantedToday).toEqual([]);
    expect(rest).toEqual(list);
  });

  it('moves today\'s tasks out: timed first, earliest first, then the list\'s order', () => {
    const list = [
      task('plain', { scheduledDate: TODAY }),
      task('other'),
      task('late', { scheduledDate: TODAY, time: '16:00' }),
      task('early', { scheduledDate: TODAY, time: '09:30' }),
      task('plain2', { scheduledDate: TODAY }),
    ];
    const { wantedToday, rest } = splitWantedToday(list, TODAY);
    expect(ids(wantedToday)).toEqual(['early', 'late', 'plain', 'plain2']);
    expect(ids(rest)).toEqual(['other']);
  });

  it('keeps a brushed task where the list puts done tasks', () => {
    const list = [task('open'), task('brushed', { scheduledDate: TODAY, done: true })];
    const { wantedToday, rest } = splitWantedToday(list, TODAY);
    expect(wantedToday).toEqual([]);
    expect(ids(rest)).toEqual(['open', 'brushed']);
  });

  it('keeps future-dated tasks in the list', () => {
    expect(splitWantedToday([task('f', { scheduledDate: '2026-12-11' })], TODAY).wantedToday).toEqual([]);
  });

  it('after midnight, yesterday\'s task leaves the group', () => {
    const list = [task('d', { scheduledDate: TODAY })];
    expect(ids(splitWantedToday(list, TODAY).wantedToday)).toEqual(['d']);
    expect(splitWantedToday(list, '2026-12-10').wantedToday).toEqual([]);
  });
});
